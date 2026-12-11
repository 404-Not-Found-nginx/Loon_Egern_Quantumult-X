/**
 * Egern 艾宾浩斯单词本 · 自定义词卡 + 字典补全 + 本地交互打卡
 *
 * 支持：
 *   1. WORD_SOURCE：GitHub Raw / Gist JSON 或 TXT 链接（支持 | 分隔多个），或直接填单词（逗号/换行分隔）
 *   2. 自定义词卡字段（word / note / tag / meaning / phonetic / example）+ 自动查字典补全并永久缓存
 *   3. CURVE_DAYS：自定义艾宾浩斯记忆曲线（天数，支持小数如 0.5），默认 1,2,4,7,15,30
 *   4. 桌面小组件（小/中/大/锁屏）+ http://example.com/vocab/ 本地拦截打卡翻卡页
 */

const STORE_VOCAB_CACHE = 'eb_vocab_source_cache_v1';
const STORE_PROGRESS = 'eb_vocab_progress_v1';
const STORE_DAILY = 'eb_vocab_daily_v1';
const STORE_NOTIFY = 'eb_vocab_notify_v1';
const DICT_PREFIX = 'eb_dict_v1_';

function parseCurve(raw) {
  const arr = String(raw || '1,2,4,7,15,30')
    .split(/[,，\s]+/)
    .map(s => Number(s.trim()))
    .filter(n => Number.isFinite(n) && n > 0);
  return arr.length ? arr : [1, 2, 4, 7, 15, 30];
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeEntry(item) {
  if (typeof item === 'string') {
    const w = item.trim();
    if (!w) return null;
    return { word: w, note: '', tag: '', meaning: '', phonetic: '', example: '' };
  }
  if (item && typeof item === 'object' && item.word) {
    const w = String(item.word).trim();
    if (!w) return null;
    return {
      word: w,
      note: String(item.note || '').trim(),
      tag: String(item.tag || '').trim(),
      meaning: String(item.meaning || '').trim(),
      phonetic: String(item.phonetic || '').trim(),
      example: String(item.example || '').trim(),
    };
  }
  return null;
}

function parseVocabText(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.words) ? parsed.words : []);
      return list.map(normalizeEntry).filter(Boolean);
    } catch (_) {}
  }
  return trimmed
    .split(/[\r\n,，]+/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      // 支持简单 "word | 助记 | 标签 | 释义 | 例句" 文本行格式
      const parts = line.split('|').map(p => p.trim());
      return normalizeEntry({
        word: parts[0],
        note: parts[1] || '',
        tag: parts[2] || '',
        meaning: parts[3] || '',
        example: parts[4] || '',
      });
    })
    .filter(Boolean);
}

async function loadVocabList(ctx, forceRemote = false) {
  const rawSource = String(ctx.env?.WORD_SOURCE || '').trim()
    || 'https://raw.githubusercontent.com/404-Not-Found-nginx/Loon_Egern_Quantumult-X/main/Data/Egern/Modules/ebbinghaus-vocab.json';

  const parts = rawSource.split(/[|\n]+/).map(s => s.trim()).filter(Boolean);
  const urls = parts.filter(p => /^https?:\/\//i.test(p));
  const inlineParts = parts.filter(p => !/^https?:\/\//i.test(p));

  const inlineEntries = inlineParts.length ? parseVocabText(inlineParts.join('\n')) : [];
  let remoteEntries = [];

  if (urls.length) {
    let cached = null;
    try { cached = ctx.storage.getJSON(STORE_VOCAB_CACHE); } catch (_) {}
    const cacheKey = urls.join('|');
    const cacheValid = !forceRemote && cached && cached.key === cacheKey && Array.isArray(cached.items) && (Date.now() - (cached.ts || 0) < 6 * 3600 * 1000);

    if (cacheValid) {
      remoteEntries = cached.items;
    } else {
      const fetchedAll = [];
      for (const u of urls) {
        try {
          const resp = await ctx.http.get(u, { headers: { 'User-Agent': 'Egern-Vocab/1.0' }, timeout: 10000 });
          const txt = await resp.text();
          fetchedAll.push(...parseVocabText(txt));
        } catch (_) {}
      }
      if (fetchedAll.length) {
        remoteEntries = fetchedAll;
        try { ctx.storage.setJSON(STORE_VOCAB_CACHE, { key: cacheKey, ts: Date.now(), items: fetchedAll }); } catch (_) {}
      } else if (cached && Array.isArray(cached.items)) {
        remoteEntries = cached.items;
      }
    }
  }

  const map = new Map();
  for (const e of [...remoteEntries, ...inlineEntries]) {
    const k = e.word.toLowerCase();
    if (!map.has(k)) map.set(k, e);
  }
  return Array.from(map.values());
}

async function lookupDict(ctx, word) {
  const shanbayCookie = String(ctx.env?.SHANBAY_COOKIE || '').trim();
  const cacheKey = DICT_PREFIX + (shanbayCookie ? 'sb_' : 'df_') + word.toLowerCase();
  try {
    const cached = ctx.storage.getJSON(cacheKey);
    if (cached && (cached.meaning || cached.phonetic || cached.example)) return cached;
  } catch (_) {}

  const dictMode = String(ctx.env?.DICT_SOURCE || 'auto').trim().toLowerCase();
  const out = { meaning: '', phonetic: '', example: '' };

  if (shanbayCookie) {
    try {
      const r = await ctx.http.get(
        `https://apiv3.shanbay.com/abc/words/senses?vocabulary_content=${encodeURIComponent(word)}`,
        {
          headers: {
            'Cookie': shanbayCookie,
            'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
            'Referer': 'https://web.shanbay.com/',
          },
          timeout: 7000,
        }
      );
      if (r.status === 200) {
        const j = await r.json();
        const data = j?.data || j || {};
        const pron = data.pronunciations || data.pronunciation || {};
        const us = pron.us || pron.ipa || '';
        if (us) out.phonetic = us.startsWith('/') ? us : `/${us}/`;
        const defsCn = data.definitions?.cn || data.cn_definition || [];
        if (Array.isArray(defsCn) && defsCn.length) {
          out.meaning = defsCn.map(d => `${d.pos ? d.pos + ' ' : ''}${d.def || d.definition || ''}`.trim()).filter(Boolean).join('；');
        } else if (typeof defsCn === 'string') {
          out.meaning = defsCn.trim();
        } else if (data.definition) {
          out.meaning = String(data.definition).trim();
        }
        const ex = (data.examples && data.examples[0]) || (data.examples_v2 && data.examples_v2[0]);
        if (ex) {
          const en = ex.content_en || ex.sentence || ex.en || '';
          const cn = ex.content_cn || ex.translation || ex.cn || '';
          if (en) out.example = cn ? `${en} (${cn})` : en;
        }
      }
    } catch (_) {}
  }

  if (!out.meaning && (dictMode === 'auto' || dictMode === 'youdao')) {
    try {
      const r = await ctx.http.get(
        `https://dict.youdao.com/suggest?num=1&doctype=json&q=${encodeURIComponent(word)}`,
        { timeout: 6000 }
      );
      const j = await r.json();
      const entry = j?.data?.entries?.[0];
      if (entry && entry.explain) out.meaning = String(entry.explain).trim();
    } catch (_) {}
  }

  if ((!out.meaning || !out.phonetic || !out.example) && (dictMode === 'auto' || dictMode === 'freedict')) {
    try {
      const r = await ctx.http.get(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
        { timeout: 6000 }
      );
      if (r.status === 200) {
        const arr = await r.json();
        const first = Array.isArray(arr) ? arr[0] : null;
        if (first) {
          out.phonetic = first.phonetic || (first.phonetics || []).find(p => p.text)?.text || '';
          const meanings = first.meanings || [];
          for (const m of meanings) {
            const def = (m.definitions || []).find(d => d.example || d.definition);
            if (def) {
              if (!out.meaning) out.meaning = `${m.partOfSpeech ? m.partOfSpeech + '. ' : ''}${def.definition}`;
              if (!out.example && def.example) out.example = def.example;
              if (out.meaning && out.example) break;
            }
          }
        }
      }
    } catch (_) {}
  }

  if (out.meaning || out.phonetic || out.example) {
    try { ctx.storage.setJSON(cacheKey, out); } catch (_) {}
  }
  return out;
}

async function enrichEntry(ctx, entry) {
  if (!entry) return null;
  const needDict = !entry.meaning || !entry.phonetic || !entry.example;
  const dict = needDict ? await lookupDict(ctx, entry.word) : { meaning: '', phonetic: '', example: '' };
  return {
    word: entry.word,
    tag: entry.tag,
    note: entry.note,
    meaning: entry.meaning || dict.meaning || '暂无释义',
    phonetic: entry.phonetic || dict.phonetic || '',
    example: entry.example || dict.example || '',
  };
}

function getProgressMap(ctx) {
  try { return ctx.storage.getJSON(STORE_PROGRESS) || {}; } catch (_) { return {}; }
}

function saveProgressMap(ctx, map) {
  try { ctx.storage.setJSON(STORE_PROGRESS, map); } catch (_) {}
}

function getDailyState(ctx) {
  const tk = todayKey();
  try {
    const s = ctx.storage.getJSON(STORE_DAILY);
    if (s && s.date === tk) return s;
  } catch (_) {}
  return { date: tk, newWords: [], reviewed: [] };
}

function saveDailyState(ctx, state) {
  try { ctx.storage.setJSON(STORE_DAILY, state); } catch (_) {}
}

function buildQueue(ctx, vocab) {
  const curve = parseCurve(ctx.env?.CURVE_DAYS);
  const dailyNewMax = Math.max(1, parseInt(ctx.env?.DAILY_NEW || '5', 10) || 5);
  const progress = getProgressMap(ctx);
  const daily = getDailyState(ctx);
  const now = Date.now();

  const dueList = [];
  const unseenList = [];
  let masteredCount = 0;

  for (const item of vocab) {
    const k = item.word.toLowerCase();
    const st = progress[k];
    if (!st) {
      unseenList.push({ item, state: null, kind: 'new' });
    } else if (st.mastered) {
      masteredCount += 1;
    } else if ((st.nextReviewAt || 0) <= now) {
      dueList.push({ item, state: st, kind: 'due' });
    }
  }

  dueList.sort((a, b) => (a.state.nextReviewAt || 0) - (b.state.nextReviewAt || 0));

  const remainingNewQuota = Math.max(0, dailyNewMax - daily.newWords.length);
  const newToday = [];
  for (const u of unseenList) {
    if (newToday.length < remainingNewQuota) newToday.push(u);
  }

  const activeQueue = [...dueList, ...newToday];
  return {
    curve,
    progress,
    daily,
    dueCount: dueList.length,
    newCount: newToday.length,
    masteredCount,
    totalCount: vocab.length,
    activeQueue,
  };
}

function applyReviewResult(ctx, word, result) {
  const curve = parseCurve(ctx.env?.CURVE_DAYS);
  const progress = getProgressMap(ctx);
  const daily = getDailyState(ctx);
  const k = String(word || '').trim().toLowerCase();
  if (!k) return null;

  const now = Date.now();
  const prev = progress[k] || { stage: 0, wrongCount: 0, mastered: false };
  const isNew = !progress[k];

  if (result === 'ok') {
    const nextStage = prev.stage + 1;
    if (nextStage > curve.length) {
      progress[k] = {
        stage: curve.length,
        nextReviewAt: now + 365 * 86400000,
        lastReviewedAt: now,
        wrongCount: prev.wrongCount || 0,
        mastered: true,
      };
    } else {
      const days = curve[nextStage - 1];
      progress[k] = {
        stage: nextStage,
        nextReviewAt: now + days * 86400000,
        lastReviewedAt: now,
        wrongCount: prev.wrongCount || 0,
        mastered: false,
      };
    }
  } else {
    // 忘记：重置回第 1 阶段（或最短曲线间隔）
    const days = Math.min(curve[0] || 1, 1);
    progress[k] = {
      stage: 0,
      nextReviewAt: now + Math.max(0.25, days * 0.5) * 86400000,
      lastReviewedAt: now,
      wrongCount: (prev.wrongCount || 0) + 1,
      mastered: false,
    };
  }

  if (isNew && !daily.newWords.includes(k)) daily.newWords.push(k);
  if (!daily.reviewed.includes(k)) daily.reviewed.push(k);

  saveProgressMap(ctx, progress);
  saveDailyState(ctx, daily);
  return progress[k];
}

function jumpReviewStage(ctx, word, targetStage) {
  const curve = parseCurve(ctx.env?.CURVE_DAYS);
  const progress = getProgressMap(ctx);
  const daily = getDailyState(ctx);
  const k = String(word || '').trim().toLowerCase();
  if (!k) return null;

  const now = Date.now();
  const prev = progress[k] || { stage: 0, wrongCount: 0, mastered: false };
  const isNew = !progress[k];
  const stNum = Math.max(1, Math.min(curve.length, parseInt(targetStage, 10) || 1));
  const days = curve[stNum - 1] || 1;

  progress[k] = {
    stage: stNum,
    nextReviewAt: now + days * 86400000,
    lastReviewedAt: now,
    wrongCount: prev.wrongCount || 0,
    mastered: stNum >= curve.length,
  };

  if (isNew && !daily.newWords.includes(k)) daily.newWords.push(k);
  if (!daily.reviewed.includes(k)) daily.reviewed.push(k);

  saveProgressMap(ctx, progress);
  saveDailyState(ctx, daily);
  return { state: progress[k], days };
}

function formatStageLabel(state, curve) {
  if (!state) return '新词';
  if (state.mastered) return '已掌握';
  return `L${state.stage}/${curve.length}`;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function handleHttpRequest(ctx) {
  const rawUrl = String(ctx.request?.url || '');
  const qIndex = rawUrl.indexOf('?');
  const path = (qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl).replace(/^https?:\/\/[^/]+(?:\/vocab)?/i, '') || '/';
  const params = {};
  if (qIndex >= 0) {
    for (const pair of rawUrl.slice(qIndex + 1).split('&')) {
      const idx = pair.indexOf('=');
      if (idx > 0) {
        params[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
      }
    }
  }

  let banner = '';
  if (path.startsWith('/review') && params.word && params.res) {
    const st = applyReviewResult(ctx, params.word, params.res);
    if (st) {
      banner = params.res === 'ok'
        ? `已打卡「${params.word}」：记住 ✓（${st.mastered ? '已掌握' : `推进至 L${st.stage}`}）`
        : `已标记「${params.word}」：忘记 ↻（已安排近期重学）`;
    }
  } else if (path.startsWith('/jump') && params.word && params.stage) {
    const res = jumpReviewStage(ctx, params.word, params.stage);
    if (res) {
      banner = `已将「${params.word}」跳转至 L${res.state.stage}/${parseCurve(ctx.env?.CURVE_DAYS).length}（${res.days}天后复习）`;
    }
  }

  const forceSync = path.startsWith('/sync');
  const vocab = await loadVocabList(ctx, forceSync);
  if (forceSync) banner = `已刷新云端词库，共 ${vocab.length} 词`;

  const q = buildQueue(ctx, vocab);
  const currentItem = q.activeQueue[0] || (vocab[0] ? { item: vocab[0], state: q.progress[vocab[0].word.toLowerCase()] || null, kind: 'review' } : null);
  const card = currentItem ? await enrichEntry(ctx, currentItem.item) : null;
  const stageTxt = currentItem ? formatStageLabel(currentItem.state, q.curve) : '';

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>艾宾浩斯单词本</title>
<style>
  body{margin:0;padding:20px 16px;background:#0d1117;color:#e6edf3;font-family:-apple-system,BlinkMacSystemFont,sans-serif}
  .wrap{max-width:460px;margin:0 auto}
  .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;font-size:13px;color:#8b949e}
  .banner{background:#122d22;border:1px solid #2ea04366;color:#3fb950;padding:10px 12px;border-radius:12px;font-size:13px;margin-bottom:14px}
  .card{background:#161b22;border:1px solid #30363d;border-radius:18px;padding:20px;box-shadow:0 8px 24px rgba(0,0,0,.35)}
  .meta{display:flex;gap:8px;align-items:center;margin-bottom:8px}
  .badge{font-size:11px;padding:2px 8px;border-radius:999px;background:#1f6feb33;color:#58a6ff;font-weight:600}
  .tag{font-size:11px;padding:2px 8px;border-radius:999px;background:#d2992233;color:#d29922}
  .word{font-size:30px;font-weight:800;letter-spacing:.3px;margin:6px 0 4px}
  .phonetic{font-size:14px;color:#8b949e;margin-bottom:14px}
  .box{background:#0d1117;border:1px solid #21262d;border-radius:12px;padding:12px;margin-bottom:12px;font-size:14px;line-height:1.55}
  .lbl{font-size:11px;color:#8b949e;margin-bottom:4px}
  .btns{display:flex;gap:10px;margin-top:16px}
  .btn{flex:1;text-align:center;text-decoration:none;padding:13px 0;border-radius:12px;font-weight:700;font-size:15px}
  .miss{background:#3d1f24;color:#ff7b72;border:1px solid #f8514955}
  .ok{background:#143624;color:#3fb950;border:1px solid #2ea04355}
  .curve{display:flex;gap:6px;margin-top:14px}
  .seg{flex:1;text-align:center;text-decoration:none;padding:6px 0;border-radius:8px;font-size:12px;font-weight:700;background:#21262d;color:#8b949e}
  .seg.done{background:#143624;color:#3fb950}
  .seg.act{background:#1f6feb44;color:#58a6ff;border:1px solid #58a6ff66}
  .foot{margin-top:14px;display:flex;justify-content:space-between;font-size:12px;color:#8b949e}
  .link{color:#58a6ff;text-decoration:none}
</style></head><body><div class="wrap">
  <div class="top"><span>艾宾浩斯单词本</span><span>待复习 ${q.dueCount} · 今日新词 ${q.newCount} · 已掌握 ${q.masteredCount}/${q.totalCount}</span></div>
  ${banner ? `<div class="banner">${escapeHtml(banner)}</div>` : ''}
  ${card ? `<div class="card">
    <div class="meta"><span class="badge">${escapeHtml(stageTxt)}</span>${card.tag ? `<span class="tag">${escapeHtml(card.tag)}</span>` : ''}</div>
    <div class="word">${escapeHtml(card.word)}</div>
    <div class="phonetic">${escapeHtml(card.phonetic || ' ')}</div>
    <div class="box"><div class="lbl">字典释义</div>${escapeHtml(card.meaning)}</div>
    ${card.note ? `<div class="box"><div class="lbl">自定义词卡笔记</div>${escapeHtml(card.note)}</div>` : ''}
    ${card.example ? `<div class="box"><div class="lbl">例句</div>${escapeHtml(card.example)}</div>` : ''}
    <div class="curve">${q.curve.map((days, idx) => {
      const curIdx = currentItem?.state?.mastered ? q.curve.length : (currentItem?.state?.stage || 0);
      const cls = idx < curIdx ? 'seg done' : (idx === curIdx && !currentItem?.state?.mastered ? 'seg act' : 'seg');
      return `<a class="${cls}" href="http://example.com/vocab/jump?word=${encodeURIComponent(card.word)}&stage=${idx + 1}">${days}d</a>`;
    }).join('')}</div>
    <div class="btns">
      <a class="btn miss" href="http://example.com/vocab/review?word=${encodeURIComponent(card.word)}&res=miss">忘记了 ↻</a>
      <a class="btn ok" href="http://example.com/vocab/review?word=${encodeURIComponent(card.word)}&res=ok">记住了 ✓</a>
    </div>
  </div>` : `<div class="card">今日任务已清空，共 ${q.totalCount} 词</div>`}
  <div class="foot"><span>曲线：${escapeHtml(q.curve.join(' / '))} 天</span><a class="link" href="http://example.com/vocab/sync">同步云端词库 ↻</a></div>
</div></body></html>`;

  return {
    response: {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      body: html,
    },
  };
}

async function handleWidget(ctx) {
  const family = (ctx.widgetFamily || 'systemMedium').toLowerCase();
  const isSmall = family.includes('small');
  const isLarge = family.includes('large');
  const isLock = family.startsWith('accessory');
  const glassMode = String(ctx.env?.WIDGET_STYLE || 'glass').trim().toLowerCase() !== 'classic';
  const maskMeaning = String(ctx.env?.SHOW_MEANING || 'full').trim().toLowerCase() === 'mask';
  const notifyEnabled = String(ctx.env?.NOTIFY_REVIEW || 'true').trim().toLowerCase() !== 'false';
  const refreshMin = Math.max(5, Math.min(720, parseInt(ctx.env?.REFRESH_MINUTES || '30', 10) || 30));

  const vocab = await loadVocabList(ctx, false);
  const q = buildQueue(ctx, vocab);

  if (notifyEnabled && q.dueCount > 0 && typeof ctx.notify === 'function') {
    const tk = todayKey();
    let lastN = null;
    try { lastN = ctx.storage.getJSON(STORE_NOTIFY); } catch (_) {}
    if (!lastN || lastN.date !== tk || lastN.due < q.dueCount) {
      const topWord = q.activeQueue[0]?.item?.word || '';
      ctx.notify({
        title: `艾宾浩斯复习提醒（待复习 ${q.dueCount} 词）`,
        body: topWord ? `优先复习：${topWord}，点击小组件即可打卡` : '点击小组件开始今日复习',
      });
      try { ctx.storage.setJSON(STORE_NOTIFY, { date: tk, due: q.dueCount }); } catch (_) {}
    }
  }

  // 根据当前时间槽在待学队列中轮播，不点击也能持续看不同词
  const slot = Math.floor(Date.now() / (refreshMin * 60000));
  const pool = q.activeQueue.length ? q.activeQueue : vocab.map(item => ({ item, state: q.progress[item.word.toLowerCase()] || null, kind: 'done' }));
  const pick = pool.length ? pool[slot % pool.length] : null;
  const card = pick ? await enrichEntry(ctx, pick.item) : null;
  const stageTxt = pick ? formatStageLabel(pick.state, q.curve) : '';

  const C = glassMode
    ? {
        bg: undefined,
        card: { light: '#FFFFFFB8', dark: '#1C1C1EB8' },
        text: { light: '#111827', dark: '#F3F4F6' },
        sub: { light: '#4B5563', dark: '#9CA3AF' },
        accent: '#0A84FF',
        ok: '#30D158',
        miss: '#FF453A',
        gold: '#FF9F0A',
      }
    : {
        bg: { type: 'linear', colors: ['#0D1117', '#161B22'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } },
        card: '#21262D',
        text: '#E6EDF3',
        sub: '#8B949E',
        accent: '#58A6FF',
        ok: '#3FB950',
        miss: '#FF7B72',
        gold: '#D29922',
      };

  const rootBg = C.bg ? { backgroundGradient: C.bg } : {};
  const refreshAfter = new Date(Date.now() + refreshMin * 60000).toISOString();

  if (isLock) {
    const txt = card ? `${card.word} · 待复习${q.dueCount}` : '词库为空';
    return { type: 'widget', refreshAfter, children: [{ type: 'text', text: txt, font: { size: 'caption1', weight: 'semibold' }, maxLines: 1, minScale: 0.7 }] };
  }

  if (!card) {
    return {
      type: 'widget', padding: 14, ...rootBg, refreshAfter,
      children: [
        { type: 'text', text: '艾宾浩斯单词本', font: { size: 14, weight: 'bold' }, textColor: C.text },
        { type: 'spacer', length: 6 },
        { type: 'text', text: '词库为空，请在模块环境变量 WORD_SOURCE 填入词库链接或单词', font: { size: 11 }, textColor: C.sub, maxLines: 3 },
      ],
    };
  }

  const okUrl = `http://example.com/vocab/review?word=${encodeURIComponent(card.word)}&res=ok`;
  const missUrl = `http://example.com/vocab/review?word=${encodeURIComponent(card.word)}&res=miss`;
  const panelUrl = 'http://example.com/vocab/panel';
  const meaningShown = maskMeaning ? '点击查看释义（遮罩自测中）' : card.meaning;

  const mkPill = (label, color, url) => ({
    type: 'stack', direction: 'row', alignItems: 'center', justifyContent: 'center',
    padding: [4, 10], borderRadius: 8, backgroundColor: C.card, url,
    children: [{ type: 'text', text: label, font: { size: 10, weight: 'bold' }, textColor: color, maxLines: 1 }],
  });

  const stageIdx = pick?.state?.mastered ? q.curve.length : (pick?.state?.stage || 0);
  const nextDays = q.curve[Math.min(stageIdx, q.curve.length - 1)] || 1;
  const curveSummary = pick?.state?.mastered
    ? `已掌握 ✓ · 曲线 ${q.curve.join('/')}天`
    : `曲线 ${q.curve.join('/')}天 · 记后 ${nextDays}d`;

  const buildCurveBar = (compact = false, interactive = true) => ({
    type: 'stack', direction: 'column', gap: compact ? 2 : 4,
    children: [
      {
        type: 'stack', direction: 'row', gap: 3,
        children: q.curve.map((days, idx) => {
          const done = idx < stageIdx;
          const active = idx === stageIdx && !pick?.state?.mastered;
          const color = done ? C.ok : (active ? C.accent : '#8E8E9344');
          const jumpUrl = `http://example.com/vocab/jump?word=${encodeURIComponent(card.word)}&stage=${idx + 1}`;
          if (!interactive) {
            return {
              type: 'stack', flex: 1, height: 3, borderRadius: 2, backgroundColor: color, children: [],
            };
          }
          return {
            type: 'stack', flex: 1, height: compact ? 14 : 16, borderRadius: 4,
            backgroundColor: color, alignItems: 'center', justifyContent: 'center',
            url: jumpUrl,
            children: [
              {
                type: 'text',
                text: `${days}d`,
                font: { size: compact ? 8 : 9, weight: 'bold' },
                textColor: (done || active) ? '#FFFFFF' : C.text,
                maxLines: 1,
                minScale: 0.7,
              },
            ],
          };
        }),
      },
      ...(!compact ? [{
        type: 'stack', direction: 'row', alignItems: 'center',
        children: [
          { type: 'text', text: `${curveSummary} · 点胶囊快速跳转`, font: { size: 9, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.75 },
          { type: 'spacer' },
          { type: 'text', text: stageTxt, font: { size: 9, weight: 'bold' }, textColor: C.accent },
        ],
      }] : []),
    ],
  });

  if (isSmall) {
    return {
      type: 'widget', padding: 12, gap: 4, ...rootBg, refreshAfter, url: panelUrl,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 4,
          children: [
            { type: 'text', text: pick?.state?.mastered ? stageTxt : `${stageTxt}→${nextDays}d`, font: { size: 9, weight: 'bold' }, textColor: C.accent },
            { type: 'spacer' },
            { type: 'text', text: `待${q.dueCount}+新${q.newCount}`, font: { size: 9, weight: 'medium' }, textColor: C.sub },
          ],
        },
        buildCurveBar(true, false),
        { type: 'spacer' },
        { type: 'text', text: card.word, font: { size: 18, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.65 },
        ...(card.phonetic ? [{ type: 'text', text: card.phonetic, font: { size: 10 }, textColor: C.sub, maxLines: 1 }] : []),
        { type: 'text', text: card.note || meaningShown, font: { size: 10, weight: 'medium' }, textColor: C.sub, maxLines: 2 },
        { type: 'spacer' },
        { type: 'stack', direction: 'row', gap: 6, children: [mkPill('忘', C.miss, missUrl), mkPill('记住', C.ok, okUrl)] },
      ],
    };
  }

  if (isLarge) {
    const upNext = pool.slice(1, 4).map(x => `${x.item.word} (${formatStageLabel(x.state, q.curve)})`).join(' · ');
    return {
      type: 'widget', padding: 16, gap: 8, ...rootBg, refreshAfter, url: panelUrl,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
          children: [
            { type: 'image', src: 'sf-symbol:book.closed.fill', color: C.accent, width: 14, height: 14 },
            { type: 'text', text: '艾宾浩斯单词本', font: { size: 13, weight: 'bold' }, textColor: C.text },
            { type: 'spacer' },
            { type: 'text', text: `待复习 ${q.dueCount} · 新词 ${q.newCount} · 掌握 ${q.masteredCount}/${q.totalCount}`, font: { size: 10, weight: 'medium' }, textColor: C.sub },
          ],
        },
        {
          type: 'stack', direction: 'column', gap: 6, padding: [12, 14], borderRadius: 14, backgroundColor: C.card, flex: 1,
          children: [
            {
              type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
              children: [
                { type: 'text', text: stageTxt, font: { size: 10, weight: 'bold' }, textColor: C.accent },
                ...(card.tag ? [{ type: 'text', text: `#${card.tag}`, font: { size: 10, weight: 'semibold' }, textColor: C.gold }] : []),
                { type: 'spacer' },
                { type: 'text', text: card.phonetic || '', font: { size: 11 }, textColor: C.sub },
              ],
            },
            { type: 'text', text: card.word, font: { size: 26, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
            { type: 'text', text: meaningShown, font: { size: 12, weight: 'medium' }, textColor: C.text, maxLines: 3 },
            ...(card.note ? [{ type: 'text', text: `助记：${card.note}`, font: { size: 11, weight: 'medium' }, textColor: C.gold, maxLines: 2 }] : []),
            ...(card.example ? [{ type: 'text', text: `例句：${card.example}`, font: { size: 10 }, textColor: C.sub, maxLines: 2 }] : []),
            { type: 'spacer' },
            buildCurveBar(false),
            ...(upNext ? [{ type: 'text', text: `队列：${upNext}`, font: { size: 9 }, textColor: C.sub, maxLines: 1 }] : []),
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 8,
          children: [
            mkPill('忘记了 ↻', C.miss, missUrl),
            mkPill('记住了 ✓', C.ok, okUrl),
            { type: 'spacer' },
            mkPill('打开词卡页', C.accent, panelUrl),
          ],
        },
      ],
    };
  }

  // systemMedium
  return {
    type: 'widget', padding: [12, 14], gap: 5, ...rootBg, refreshAfter, url: panelUrl,
    children: [
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 5,
        children: [
          { type: 'image', src: 'sf-symbol:book.closed.fill', color: C.accent, width: 12, height: 12 },
          { type: 'text', text: card.word, font: { size: 18, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
          ...(card.phonetic ? [{ type: 'text', text: card.phonetic, font: { size: 10 }, textColor: C.sub, maxLines: 1 }] : []),
          { type: 'spacer' },
          ...(card.tag ? [{ type: 'text', text: card.tag, font: { size: 9, weight: 'semibold' }, textColor: C.gold }] : []),
          { type: 'text', text: pick?.state?.mastered ? stageTxt : `${stageTxt}→${nextDays}d`, font: { size: 10, weight: 'bold' }, textColor: C.accent },
        ],
      },
      {
        type: 'stack', direction: 'column', gap: 3, padding: [7, 10], borderRadius: 12, backgroundColor: C.card, flex: 1,
        children: [
          { type: 'text', text: meaningShown, font: { size: 11, weight: 'medium' }, textColor: C.text, maxLines: 2 },
          ...(card.note ? [{ type: 'text', text: `助记：${card.note}`, font: { size: 10 }, textColor: C.gold, maxLines: 1 }] : []),
        ],
      },
      buildCurveBar(true),
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
        children: [
          { type: 'text', text: `待${q.dueCount} · 新${q.newCount} · ${q.curve.join('/')}`, font: { size: 9, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.75 },
          { type: 'spacer' },
          mkPill('忘记 ↻', C.miss, missUrl),
          mkPill('记住 ✓', C.ok, okUrl),
        ],
      },
    ],
  };
}

export default async function (ctx) {
  if (ctx && ctx.request) return handleHttpRequest(ctx);
  return handleWidget(ctx);
}
