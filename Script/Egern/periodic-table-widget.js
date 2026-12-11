/**
 * Egern 随机元素周期表小组件（118 号全元素 + 动态 SVG 波尔电子层模型）
 *
 * 展示：名称（中/英）· 符号 · 序数 · 元素类别 · 族/周期/区 · 标准原子质量 ·
 *       电子排布与各层电子 · 常见离子型 · 晶体结构 · 磁序 · 发现历史 + 波尔电子模型
 * 默认每 5 分钟随机切换一个元素（数据首次拉取后永久缓存在本地）。
 */

const STORE_DATA = 'eg_periodic_table_v3';
const DEFAULT_DATA_URL = 'https://raw.githubusercontent.com/404-Not-Found-nginx/Loon_Egern_Quantumult-X/main/Data/Egern/Modules/periodic-table.json';

function categoryColor(cat) {
  const s = String(cat || '');
  if (s.includes('碱金属')) return '#FF453A';
  if (s.includes('碱土')) return '#FF9F0A';
  if (s.includes('过渡')) return '#58A6FF';
  if (s.includes('贫金属')) return '#64D2FF';
  if (s.includes('类金属')) return '#30D158';
  if (s.includes('非金属')) return '#32D74B';
  if (s.includes('稀有气体')) return '#BF5AF2';
  if (s.includes('镧系')) return '#FF6482';
  if (s.includes('锕系')) return '#FF375F';
  return '#8E8E93';
}

function bohrSvg(el, size, accent) {
  const shells = Array.isArray(el.sh) && el.sh.length ? el.sh : [1];
  const count = shells.length;
  const cx = size / 2;
  const cy = size / 2;
  const nucR = Math.max(10, Math.min(18, size * 0.145));
  const maxR = size / 2 - 5;
  const minR = nucR + 6;
  const step = count > 1 ? (maxR - minR) / (count - 1) : 0;

  const parts = [];
  shells.forEach((electrons, idx) => {
    const r = count === 1 ? (minR + maxR) / 2 : minR + step * idx;
    const isValence = idx === count - 1;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${isValence ? accent : '#8E8E93'}" stroke-opacity="${isValence ? '0.65' : '0.38'}" stroke-width="${isValence ? '1.1' : '0.85'}"/>`);
    const eR = count >= 6 ? 1.8 : (count >= 4 ? 2.1 : 2.5);
    const eColor = isValence ? accent : '#AEB6C2';
    for (let j = 0; j < electrons; j += 1) {
      const angle = (2 * Math.PI * j) / electrons - Math.PI / 2 + idx * 0.35;
      const ex = cx + r * Math.cos(angle);
      const ey = cy + r * Math.sin(angle);
      parts.push(`<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${eR}" fill="${eColor}"/>`);
    }
  });

  // 原子核 + 元素符号
  const fontSize = el.s.length >= 2 ? (nucR * 0.92).toFixed(1) : (nucR * 1.1).toFixed(1);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${nucR.toFixed(1)}" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.3"/>`);
  parts.push(`<text x="${cx}" y="${(cy + Number(fontSize) * 0.35).toFixed(1)}" text-anchor="middle" font-family="-apple-system,Helvetica,sans-serif" font-weight="800" font-size="${fontSize}" fill="${accent}">${el.s}</text>`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// 高斯型基函数 (GTO) 2D 波函数切片：按 s / p / d / f 轨道对称性渲染正负波瓣
function orbitalSvg(el, size, accent) {
  const N = 26;
  const cell = size / N;
  const blk = String(el.blk || 's').toLowerCase();
  const parts = [];
  let maxAbs = 0.0001;
  const grid = [];

  for (let iy = 0; iy < N; iy += 1) {
    for (let ix = 0; ix < N; ix += 1) {
      const x = ((ix + 0.5) / N) * 2 - 1;
      const y = ((iy + 0.5) / N) * 2 - 1;
      const r2 = x * x + y * y;
      const r = Math.sqrt(r2);
      const env = Math.exp(-3.4 * r2);
      let psi = 0;
      if (blk === 's') {
        psi = (1 - 1.6 * r2) * Math.exp(-2.8 * r2);
      } else if (blk === 'p') {
        psi = x * env * 2.2;
      } else if (blk === 'd') {
        psi = (x * y) * Math.exp(-4.0 * r2) * 5.0;
      } else {
        // f 轨道三叶六瓣对称性: x*(x^2 - 3y^2)
        psi = x * (x * x - 3 * y * y) * Math.exp(-4.5 * r2) * 8.0;
      }
      if (r > 0.96) psi = 0;
      if (Math.abs(psi) > maxAbs) maxAbs = Math.abs(psi);
      grid.push({ ix, iy, psi });
    }
  }

  for (const g of grid) {
    const norm = Math.abs(g.psi) / maxAbs;
    if (norm < 0.08) continue;
    const color = g.psi >= 0 ? '#58A6FF' : '#FF453A';
    const op = Math.min(0.92, norm * 0.95).toFixed(2);
    parts.push(`<rect x="${(g.ix * cell).toFixed(1)}" y="${(g.iy * cell).toFixed(1)}" width="${(cell + 0.35).toFixed(1)}" height="${(cell + 0.35).toFixed(1)}" fill="${color}" fill-opacity="${op}"/>`);
  }

  const c = size / 2;
  parts.push(`<circle cx="${c}" cy="${c}" r="${(size * 0.47).toFixed(1)}" fill="none" stroke="#8E8E93" stroke-opacity="0.25" stroke-width="0.8"/>`);
  parts.push(`<text x="${(size - 4).toFixed(1)}" y="${(size - 4).toFixed(1)}" text-anchor="end" font-family="-apple-system,sans-serif" font-weight="700" font-size="${Math.max(8, size * 0.09).toFixed(1)}" fill="${accent}">${el.s} · ${blk}轨道</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${parts.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function loadElements(ctx) {
  const dataUrl = String(ctx.env?.DATA_URL || '').trim() || DEFAULT_DATA_URL;
  try {
    const cached = ctx.storage.getJSON(STORE_DATA);
    if (cached && cached.url === dataUrl && Array.isArray(cached.items) && cached.items.length >= 118) {
      return cached.items;
    }
  } catch (_) {}

  const resp = await ctx.http.get(dataUrl, { timeout: 10000 });
  const items = await resp.json();
  if (Array.isArray(items) && items.length) {
    try { ctx.storage.setJSON(STORE_DATA, { url: dataUrl, ts: Date.now(), items }); } catch (_) {}
    return items;
  }
  return [];
}

function pickElement(elements, env, refreshMin) {
  if (!elements.length) return null;
  const pin = String(env?.PIN_ELEMENT || '').trim().toLowerCase();
  if (pin) {
    const found = elements.find(e => String(e.n) === pin || e.s.toLowerCase() === pin || e.zh === pin || e.en.toLowerCase() === pin);
    if (found) return found;
  }

  const range = String(env?.RANGE || 'all').trim().toLowerCase();
  const pool = range === 'common' ? elements.filter(e => e.n <= 36) : elements;
  const list = pool.length ? pool : elements;

  const slot = Math.floor(Date.now() / (refreshMin * 60000));
  // 确定性哈希，保证同一 5 分钟窗口内小组件稳定，到点随机跳到下个元素
  let h = (slot ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return list[h % list.length];
}

export default async function (ctx) {
  const env = ctx.env || {};
  const family = (ctx.widgetFamily || 'systemMedium').toLowerCase();
  const isSmall = family.includes('small');
  const isLarge = family.includes('large');
  const isLock = family.startsWith('accessory');
  const glassMode = String(env.WIDGET_STYLE || 'glass').trim().toLowerCase() !== 'classic';
  const refreshMin = Math.max(1, Math.min(1440, parseInt(env.REFRESH_MINUTES || '5', 10) || 5));
  const refreshAfter = new Date(Date.now() + refreshMin * 60000).toISOString();

  let elements = [];
  let loadErr = '';
  try {
    elements = await loadElements(ctx);
  } catch (e) {
    loadErr = String(e?.message || e || '加载失败');
  }

  const C = glassMode
    ? {
        bg: undefined,
        card: { light: '#FFFFFFB8', dark: '#1C1C1EB8' },
        text: { light: '#111827', dark: '#F3F4F6' },
        sub: { light: '#4B5563', dark: '#9CA3AF' },
      }
    : {
        bg: { type: 'linear', colors: ['#0D1117', '#161B22'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } },
        card: '#21262D',
        text: '#E6EDF3',
        sub: '#8B949E',
      };
  const rootBg = C.bg ? { backgroundGradient: C.bg } : {};

  const el = pickElement(elements, env, refreshMin);
  if (!el) {
    return {
      type: 'widget', padding: 14, ...rootBg, refreshAfter,
      children: [
        { type: 'text', text: '元素周期表加载失败', font: { size: 13, weight: 'bold' }, textColor: C.text },
        { type: 'spacer', length: 6 },
        { type: 'text', text: loadErr || '请检查网络连接并刷新', font: { size: 11 }, textColor: C.sub, maxLines: 3 },
      ],
    };
  }

  const accent = categoryColor(el.cat);
  const shellsStr = (el.sh || []).join(', ');
  const posStr = `第${el.grp === '-' ? '副' : el.grp}族 · ${el.per}周期 · ${el.blk}区`;
  const useOrbital = String(env.MODEL_VIEW || 'bohr').trim().toLowerCase() === 'orbital';
  const renderModelSvg = (sz) => useOrbital ? orbitalSvg(el, sz, accent) : bohrSvg(el, sz, accent);

  if (isLock) {
    return {
      type: 'widget', refreshAfter,
      children: [{ type: 'text', text: `${el.n} ${el.s} ${el.zh} · ${el.mass} · ${el.ions}`, font: { size: 'caption1', weight: 'semibold' }, maxLines: 1, minScale: 0.7 }],
    };
  }

  const mkKv = (k, v, valColor = C.text, maxLines = 1) => ({
    type: 'stack', direction: 'row', alignItems: 'center', gap: 4,
    children: [
      { type: 'text', text: k, font: { size: 10, weight: 'semibold' }, textColor: C.sub, maxLines: 1 },
      { type: 'text', text: v || '—', font: { size: 10, weight: 'medium' }, textColor: valColor, maxLines, minScale: 0.72, flex: 1 },
    ],
  });

  if (isSmall) {
    const svg = renderModelSvg(62);
    return {
      type: 'widget', padding: 12, gap: 4, ...rootBg, refreshAfter,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 4,
          children: [
            { type: 'text', text: `#${el.n}`, font: { size: 11, weight: 'heavy' }, textColor: accent },
            { type: 'text', text: el.cat, font: { size: 9, weight: 'semibold' }, textColor: C.sub, maxLines: 1, minScale: 0.75 },
            { type: 'spacer' },
            { type: 'text', text: `${el.blk}区`, font: { size: 9, weight: 'bold' }, textColor: accent },
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6, flex: 1,
          children: [
            {
              type: 'stack', direction: 'column', gap: 2, flex: 1,
              children: [
                { type: 'text', text: el.zh, font: { size: 22, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
                { type: 'text', text: el.en, font: { size: 10, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
                { type: 'text', text: el.mass, font: { size: 10, weight: 'bold', family: 'Menlo' }, textColor: accent, maxLines: 1, minScale: 0.7 },
              ],
            },
            { type: 'image', src: svg, width: 62, height: 62 },
          ],
        },
        { type: 'text', text: `离子: ${el.ions} · ${el.cry}`, font: { size: 9, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
      ],
    };
  }

  if (isLarge) {
    const svg = renderModelSvg(134);
    return {
      type: 'widget', padding: 16, gap: 8, ...rootBg, refreshAfter,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 8,
          children: [
            {
              type: 'stack', width: 42, height: 42, borderRadius: 10, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center',
              children: [
                { type: 'text', text: String(el.n), font: { size: 9, weight: 'bold' }, textColor: accent },
                { type: 'text', text: el.s, font: { size: 18, weight: 'heavy' }, textColor: C.text, maxLines: 1 },
              ],
            },
            {
              type: 'stack', direction: 'column', gap: 2, flex: 1,
              children: [
                { type: 'text', text: `${el.zh} (${el.en})`, font: { size: 17, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
                { type: 'text', text: `${el.cat} · ${posStr}`, font: { size: 10, weight: 'semibold' }, textColor: accent, maxLines: 1, minScale: 0.75 },
              ],
            },
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 10, padding: [10, 12], borderRadius: 14, backgroundColor: C.card, flex: 1,
          children: [
            {
              type: 'stack', direction: 'column', gap: 4, flex: 1,
              children: [
                mkKv('原子质量', el.mass, C.text),
                mkKv('第一电离', el.ie1, C.text),
                mkKv('电子排布', `${el.ec} (${shellsStr})`, accent, 2),
                mkKv('常见离子', el.ions, accent),
                mkKv('稳态构型', el.stable, C.text, 2),
                mkKv('典型激发', el.exc, accent, 2),
                mkKv('晶体/磁', `${el.cry} · ${el.mag}`, C.text),
                ...(el.disc ? [mkKv('发现历史', el.disc, C.sub)] : []),
              ],
            },
            { type: 'image', src: svg, width: 134, height: 134 },
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center',
          children: [
            { type: 'text', text: `周期表 ${el.n}/118`, font: { size: 9, weight: 'semibold' }, textColor: C.sub },
            { type: 'spacer' },
            { type: 'text', text: `每 ${refreshMin} 分钟随机切换`, font: { size: 9 }, textColor: C.sub },
          ],
        },
      ],
    };
  }

  // systemMedium
  const svg = renderModelSvg(104);
  return {
    type: 'widget', padding: [11, 13], gap: 6, ...rootBg, refreshAfter,
    children: [
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
        children: [
          { type: 'text', text: `${el.n} · ${el.s}`, font: { size: 13, weight: 'heavy' }, textColor: accent },
          { type: 'text', text: `${el.zh} (${el.en})`, font: { size: 14, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
          { type: 'spacer' },
          { type: 'text', text: el.cat, font: { size: 9, weight: 'bold' }, textColor: accent, maxLines: 1 },
        ],
      },
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 10, padding: [8, 10], borderRadius: 12, backgroundColor: C.card, flex: 1,
        children: [
          {
            type: 'stack', direction: 'column', gap: 2, flex: 1,
            children: [
              mkKv('族周区', posStr, C.sub),
              mkKv('质量/电离', `${el.mass} · ${el.ie1}`, C.text),
              mkKv('排　布', `${el.ec} (${shellsStr})`, accent),
              mkKv('稳　态', el.stable || el.ions, accent),
              mkKv('激　发', el.exc, C.text),
              mkKv('晶/磁', `${el.cry} · ${el.mag}`, C.sub),
            ],
          },
          { type: 'image', src: svg, width: 104, height: 104 },
        ],
      },
    ],
  };
}
