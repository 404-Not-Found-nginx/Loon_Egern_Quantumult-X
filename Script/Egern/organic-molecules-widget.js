/**
 * Egern 随机有机小分子图鉴 · 2D 键线式 SVG + 本地手捏分子网页玩具
 *
 * 数据：Data/Egern/Modules/organic-molecules.json（PubChem 真实 2D 坐标与物化性质）
 * 交互：http://example.com/molecule/random（随机图鉴） & http://example.com/molecule/builder（手捏分子拼装器）
 */

const STORE_MOL = 'eg_organic_molecules_v1';
const DEFAULT_DATA_URL = 'https://raw.githubusercontent.com/404-Not-Found-nginx/Loon_Egern_Quantumult-X/main/Data/Egern/Modules/organic-molecules.json';
const SUB_DIGITS = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };

function fmtFormula(f) {
  return String(f || '').replace(/([A-Za-z])(\d+)/g, (_, el, num) => el + num.replace(/\d/g, d => SUB_DIGITS[d] || d));
}

function catColor(cat) {
  const s = String(cat || '');
  if (s.includes('药物')) return '#58A6FF';
  if (s.includes('神经')) return '#BF5AF2';
  if (s.includes('天然')) return '#30D158';
  if (s.includes('生物')) return '#FF9F0A';
  return '#64D2FF';
}

function atomColor(sym) {
  if (sym === 'O') return '#FF453A';
  if (sym === 'N') return '#58A6FF';
  if (sym === 'S') return '#FF9F0A';
  if (sym === 'P') return '#BF5AF2';
  if (sym === 'F' || sym === 'Cl' || sym === 'Br' || sym === 'I') return '#30D158';
  return '#AEB6C2';
}

function moleculeSvg(mol, w, h, bondColor = '#CBD5E1') {
  const atoms = mol.a || [];
  const bonds = mol.b || [];
  if (!atoms.length) return '';

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [, x, y] of atoms) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (-y < minY) minY = -y;
    if (-y > maxY) maxY = -y;
  }

  const pad = Math.max(12, Math.min(w, h) * 0.14);
  const spanX = Math.max(0.5, maxX - minX);
  const spanY = Math.max(0.5, maxY - minY);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const ox = (w - spanX * scale) / 2 - minX * scale;
  const oy = (h - spanY * scale) / 2 - minY * scale;

  const pts = atoms.map(([sym, x, y]) => [sym, ox + x * scale, oy + (-y) * scale]);
  const lines = [];
  const lw = Math.max(1.3, Math.min(2.1, w * 0.015));

  for (const [i1, i2, ord] of bonds) {
    const p1 = pts[i1], p2 = pts[i2];
    if (!p1 || !p2) continue;
    const [, x1, y1] = p1;
    const [, x2, y2] = p2;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;

    if (ord === 2) {
      const off = Math.max(1.8, lw * 1.15);
      lines.push(`<line x1="${(x1 + nx * off).toFixed(1)}" y1="${(y1 + ny * off).toFixed(1)}" x2="${(x2 + nx * off).toFixed(1)}" y2="${(y2 + ny * off).toFixed(1)}" stroke="${bondColor}" stroke-width="${lw.toFixed(1)}" stroke-linecap="round"/>`);
      lines.push(`<line x1="${(x1 - nx * off).toFixed(1)}" y1="${(y1 - ny * off).toFixed(1)}" x2="${(x2 - nx * off).toFixed(1)}" y2="${(y2 - ny * off).toFixed(1)}" stroke="${bondColor}" stroke-width="${lw.toFixed(1)}" stroke-linecap="round"/>`);
    } else if (ord === 3) {
      const off = Math.max(2.3, lw * 1.45);
      lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${bondColor}" stroke-width="${lw.toFixed(1)}" stroke-linecap="round"/>`);
      lines.push(`<line x1="${(x1 + nx * off).toFixed(1)}" y1="${(y1 + ny * off).toFixed(1)}" x2="${(x2 + nx * off).toFixed(1)}" y2="${(y2 + ny * off).toFixed(1)}" stroke="${bondColor}" stroke-width="${(lw * 0.85).toFixed(1)}" stroke-linecap="round"/>`);
      lines.push(`<line x1="${(x1 - nx * off).toFixed(1)}" y1="${(y1 - ny * off).toFixed(1)}" x2="${(x2 - nx * off).toFixed(1)}" y2="${(y2 - ny * off).toFixed(1)}" stroke="${bondColor}" stroke-width="${(lw * 0.85).toFixed(1)}" stroke-linecap="round"/>`);
    } else {
      lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${bondColor}" stroke-width="${lw.toFixed(1)}" stroke-linecap="round"/>`);
    }
  }

  const labels = [];
  const fz = Math.max(8, Math.min(12, Math.min(w, h) * 0.095));
  const bgR = fz * 0.68;
  for (const [sym, x, y] of pts) {
    if (sym === 'C') continue;
    const col = atomColor(sym);
    labels.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${bgR.toFixed(1)}" fill="#161B22" fill-opacity="0.88"/>`);
    labels.push(`<text x="${x.toFixed(1)}" y="${(y + fz * 0.35).toFixed(1)}" text-anchor="middle" font-family="-apple-system,Helvetica,sans-serif" font-weight="800" font-size="${fz.toFixed(1)}" fill="${col}">${sym}</text>`);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${lines.join('')}${labels.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function loadMolecules(ctx) {
  const dataUrl = String(ctx.env?.DATA_URL || '').trim() || DEFAULT_DATA_URL;
  try {
    const cached = ctx.storage.getJSON(STORE_MOL);
    if (cached && cached.url === dataUrl && Array.isArray(cached.items) && cached.items.length) {
      return cached.items;
    }
  } catch (_) {}

  const resp = await ctx.http.get(dataUrl, { timeout: 10000 });
  const items = await resp.json();
  if (Array.isArray(items) && items.length) {
    try { ctx.storage.setJSON(STORE_MOL, { url: dataUrl, ts: Date.now(), items }); } catch (_) {}
    return items;
  }
  return [];
}

function pickMolecule(list, env, refreshMin, forceRandom = false) {
  if (!list.length) return null;
  const cat = String(env?.CATEGORY || 'all').trim();
  const pool = cat && cat !== 'all' ? list.filter(m => m.cat === cat) : list;
  const arr = pool.length ? pool : list;
  if (forceRandom) return arr[Math.floor(Math.random() * arr.length)];

  const slot = Math.floor(Date.now() / (refreshMin * 60000));
  let h = (slot ^ 0x517cc1b7) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return arr[((h ^ (h >>> 16)) >>> 0) % arr.length];
}

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function handleHttpRequest(ctx) {
  const rawUrl = String(ctx.request?.url || '');
  const path = rawUrl.replace(/^https?:\/\/[^/]+(?:\/molecule)?/i, '').split('?')[0] || '/';

  if (path.startsWith('/builder')) {
    const builderHtml = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>手捏有机小分子</title>
<style>
  body{margin:0;padding:16px;background:#0d1117;color:#e6edf3;font-family:-apple-system,sans-serif}
  .wrap{max-width:480px;margin:0 auto}
  .bar{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
  button{background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:10px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer}
  button.act{background:#1f6feb44;border-color:#58a6ff;color:#58a6ff}
  canvas{width:100%;height:300px;background:#161b22;border:1px solid #30363d;border-radius:16px;touch-action:none;display:block}
  .info{margin-top:10px;background:#161b22;border:1px solid #30363d;border-radius:12px;padding:12px;font-size:13px;line-height:1.6}
  .sub{color:#8b949e;font-size:12px}
  a{color:#58a6ff;text-decoration:none}
</style></head><body><div class="wrap">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
    <strong>🧪 手捏有机小分子</strong><a href="http://example.com/molecule/random">← 随机图鉴</a>
  </div>
  <div class="bar" id="elems">
    <button class="act" data-e="C">C (4价)</button><button data-e="N">N (3价)</button>
    <button data-e="O">O (2价)</button><button data-e="S">S (2价)</button>
    <button data-e="F">F (1价)</button><button data-e="Cl">Cl (1价)</button>
  </div>
  <div class="bar">
    <button class="act" id="b1" onclick="setOrder(1)">单键 —</button>
    <button id="b2" onclick="setOrder(2)">双键 =</button>
    <button id="b3" onclick="setOrder(3)">三键 ≡</button>
    <button onclick="randMol()">🎲 随机生成</button>
    <button onclick="clearAll()">清空</button>
  </div>
  <canvas id="cv" width="480" height="300"></canvas>
  <div class="info" id="info">点击画布放原子；先点一个原子再点另一个原子连键</div>
</div>
<script>
const VAL={C:4,N:3,O:2,S:2,F:1,Cl:1}, MASS={C:12.011,H:1.008,N:14.007,O:15.999,S:32.06,F:18.998,Cl:35.45}, COL={C:'#e6edf3',N:'#58a6ff',O:'#ff453a',S:'#ff9f0a',F:'#30d158',Cl:'#30d158'};
let curE='C', order=1, sel=-1, atoms=[], bonds=[];
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
document.getElementById('elems').onclick=e=>{if(e.target.dataset.e){curE=e.target.dataset.e;document.querySelectorAll('#elems button').forEach(b=>b.classList.toggle('act',b.dataset.e===curE));}};
function setOrder(o){order=o;[1,2,3].forEach(i=>document.getElementById('b'+i).classList.toggle('act',i===o));}
function clearAll(){atoms=[];bonds=[];sel=-1;draw();}
function randMol(){
  atoms=[];bonds=[];sel=-1;
  const n=3+Math.floor(Math.random()*5);
  let x=120,y=150;
  for(let i=0;i<n;i++){
    const pool=i===n-1?['C','O','N','Cl']:['C','C','C','N','O'];
    const e=pool[Math.floor(Math.random()*pool.length)];
    atoms.push({e,x:x+i*56,y:y+(i%2? -24:24)});
    if(i>0) bonds.push({a:i-1,b:i,o:(e==='O'&&i===n-1&&Math.random()>0.4)?2:1});
  }
  draw();
}
cv.onclick=ev=>{
  const r=cv.getBoundingClientRect(), x=(ev.clientX-r.left)*(cv.width/r.width), y=(ev.clientY-r.top)*(cv.height/r.height);
  const hit=atoms.findIndex(a=>Math.hypot(a.x-x,a.y-y)<20);
  if(hit>=0){
    if(sel===-1){sel=hit;}
    else if(sel===hit){sel=-1;}
    else{
      const ex=bonds.find(b=>(b.a===sel&&b.b===hit)||(b.a===hit&&b.b===sel));
      if(ex) ex.o=order; else bonds.push({a:sel,b:hit,o:order});
      sel=-1;
    }
  }else{
    atoms.push({e:curE,x,y});
    if(sel>=0){bonds.push({a:sel,b:atoms.length-1,o:order});sel=-1;}
  }
  draw();
};
function draw(){
  ctx.clearRect(0,0,cv.width,cv.height);
  for(const b of bonds){
    const p=atoms[b.a], q=atoms[b.b], dx=q.x-p.x, dy=q.y-p.y, l=Math.hypot(dx,dy)||1, nx=-dy/l*4, ny=dx/l*4;
    ctx.strokeStyle='#cbd5e1'; ctx.lineWidth=2;
    const drawL=(ox,oy)=>{ctx.beginPath();ctx.moveTo(p.x+ox,p.y+oy);ctx.lineTo(q.x+ox,q.y+oy);ctx.stroke();};
    if(b.o===1) drawL(0,0); else if(b.o===2){drawL(nx,ny);drawL(-nx,-ny);} else {drawL(0,0);drawL(nx*1.3,ny*1.3);drawL(-nx*1.3,-ny*1.3);}
  }
  const counts={}; let hTot=0;
  atoms.forEach((a,i)=>{
    const used=bonds.filter(b=>b.a===i||b.b===i).reduce((s,b)=>s+b.o,0);
    const h=Math.max(0,(VAL[a.e]||0)-used); hTot+=h; counts[a.e]=(counts[a.e]||0)+1;
    ctx.fillStyle='#161b22'; ctx.beginPath(); ctx.arc(a.x,a.y,14,0,Math.PI*2); ctx.fill();
    if(i===sel){ctx.strokeStyle='#58a6ff';ctx.lineWidth=2;ctx.stroke();}
    ctx.fillStyle=COL[a.e]; ctx.font='bold 14px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(a.e+(h>0?(h===1?'H':'H'+h):''),a.x,a.y);
  });
  if(hTot>0) counts.H=hTot;
  const orderKeys=['C','H',...Object.keys(counts).filter(k=>k!=='C'&&k!=='H').sort()];
  const formula=orderKeys.filter(k=>counts[k]).map(k=>k+(counts[k]>1?counts[k]:'')).join('');
  const mw=Object.entries(counts).reduce((s,[k,v])=>s+(MASS[k]||0)*v,0);
  document.getElementById('info').innerHTML=atoms.length?('<b>分子式：</b>'+(formula||'—')+'<br><b>计算分子量：</b>'+mw.toFixed(2)+' g/mol<br><span class="sub">提示：点击原子再点另一原子连键，或点空白自动与选中原子成键</span>'):'点击画布放置第一个原子，或点「🎲 随机生成」';
}
randMol();
</script></body></html>`;
    return { response: { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: builderHtml } };
  }

  const list = await loadMolecules(ctx);
  const mol = pickMolecule(list, ctx.env, 5, true);
  if (!mol) {
    return { response: { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<h3>分子库为空</h3>' } };
  }
  const svgUri = moleculeSvg(mol, 340, 210);
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(mol.zh)} · 有机分子图鉴</title>
<style>
  body{margin:0;padding:18px 16px;background:#0d1117;color:#e6edf3;font-family:-apple-system,sans-serif}
  .wrap{max-width:460px;margin:0 auto}
  .card{background:#161b22;border:1px solid #30363d;border-radius:18px;padding:18px}
  .tag{display:inline-block;font-size:11px;padding:2px 8px;border-radius:999px;background:#1f6feb33;color:#58a6ff;font-weight:700}
  .title{font-size:26px;font-weight:800;margin:8px 0 2px}
  .sub{font-size:13px;color:#8b949e;margin-bottom:10px}
  .svgbox{background:#0d1117;border:1px solid #21262d;border-radius:14px;padding:8px;text-align:center;margin-bottom:12px}
  .kv{font-size:13px;line-height:1.65;color:#cbd5e1}
  .btns{display:flex;gap:10px;margin-top:14px}
  .btn{flex:1;text-align:center;text-decoration:none;padding:11px 0;border-radius:12px;font-weight:700;font-size:14px;background:#21262d;color:#e6edf3;border:1px solid #30363d}
  .pri{background:#1f6feb33;color:#58a6ff;border-color:#58a6ff55}
</style></head><body><div class="wrap"><div class="card">
  <span class="tag">${esc(mol.cat)}</span>
  <div class="title">${esc(mol.zh)} <span style="font-size:16px;color:#8b949e">${esc(mol.en)}</span></div>
  <div class="sub">${esc(fmtFormula(mol.f))} · ${esc(mol.mw)} g/mol</div>
  <div class="svgbox"><img src="${svgUri}" style="max-width:100%;height:auto"></div>
  <div class="kv">
    <b>官能团：</b>${esc(mol.grp)}<br>
    <b>物化参数：</b>XLogP ${mol.logp ?? '—'} · TPSA ${mol.tpsa ?? '—'} Å² · ${esc(mol.bp)}<br>
    <b>简介：</b>${esc(mol.note)}
  </div>
  <div class="btns">
    <a class="btn pri" href="http://example.com/molecule/random">🎲 随机下一个</a>
    <a class="btn" href="http://example.com/molecule/builder">🧪 手捏分子</a>
  </div>
</div></div></body></html>`;
  return { response: { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html } };
}

async function handleWidget(ctx) {
  const env = ctx.env || {};
  const family = (ctx.widgetFamily || 'systemMedium').toLowerCase();
  const isSmall = family.includes('small');
  const isLarge = family.includes('large');
  const isLock = family.startsWith('accessory');
  const glassMode = String(env.WIDGET_STYLE || 'glass').trim().toLowerCase() !== 'classic';
  const refreshMin = Math.max(1, Math.min(1440, parseInt(env.REFRESH_MINUTES || '5', 10) || 5));
  const refreshAfter = new Date(Date.now() + refreshMin * 60000).toISOString();

  let list = [];
  let err = '';
  try { list = await loadMolecules(ctx); } catch (e) { err = String(e?.message || e || '加载失败'); }

  const C = glassMode
    ? { bg: undefined, card: { light: '#FFFFFFB8', dark: '#1C1C1EB8' }, text: { light: '#111827', dark: '#F3F4F6' }, sub: { light: '#4B5563', dark: '#9CA3AF' }, bond: '#94A3B8' }
    : { bg: { type: 'linear', colors: ['#0D1117', '#161B22'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }, card: '#21262D', text: '#E6EDF3', sub: '#8B949E', bond: '#CBD5E1' };
  const rootBg = C.bg ? { backgroundGradient: C.bg } : {};

  const mol = pickMolecule(list, env, refreshMin, false);
  if (!mol) {
    return {
      type: 'widget', padding: 14, ...rootBg, refreshAfter,
      children: [
        { type: 'text', text: '有机小分子图鉴加载失败', font: { size: 13, weight: 'bold' }, textColor: C.text },
        { type: 'spacer', length: 6 },
        { type: 'text', text: err || '请检查网络后刷新', font: { size: 11 }, textColor: C.sub, maxLines: 3 },
      ],
    };
  }

  const accent = catColor(mol.cat);
  const fStr = fmtFormula(mol.f);
  const randUrl = 'http://example.com/molecule/random';
  const buildUrl = 'http://example.com/molecule/builder';

  if (isLock) {
    return {
      type: 'widget', refreshAfter,
      children: [{ type: 'text', text: `${mol.zh} (${fStr}) · ${mol.mw}`, font: { size: 'caption1', weight: 'semibold' }, maxLines: 1, minScale: 0.7 }],
    };
  }

  if (isSmall) {
    const svg = moleculeSvg(mol, 128, 72, C.bond);
    return {
      type: 'widget', padding: 11, gap: 3, ...rootBg, refreshAfter, url: randUrl,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 4,
          children: [
            { type: 'text', text: mol.zh, font: { size: 13, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
            { type: 'spacer' },
            { type: 'text', text: fStr, font: { size: 9, weight: 'bold' }, textColor: accent, maxLines: 1 },
          ],
        },
        { type: 'image', src: svg, width: 128, height: 72 },
        { type: 'text', text: mol.grp, font: { size: 9, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
      ],
    };
  }

  const mkPill = (txt, col, url) => ({
    type: 'stack', direction: 'row', alignItems: 'center', justifyContent: 'center',
    padding: [4, 9], borderRadius: 8, backgroundColor: C.card, url,
    children: [{ type: 'text', text: txt, font: { size: 9, weight: 'bold' }, textColor: col, maxLines: 1 }],
  });

  if (isLarge) {
    const svg = moleculeSvg(mol, 290, 146, C.bond);
    return {
      type: 'widget', padding: 16, gap: 7, ...rootBg, refreshAfter, url: randUrl,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
          children: [
            { type: 'text', text: mol.zh, font: { size: 18, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
            { type: 'text', text: mol.en, font: { size: 12, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
            { type: 'spacer' },
            { type: 'text', text: mol.cat, font: { size: 10, weight: 'bold' }, textColor: accent },
          ],
        },
        {
          type: 'stack', alignItems: 'center', justifyContent: 'center', padding: [6, 8], borderRadius: 14, backgroundColor: C.card,
          children: [{ type: 'image', src: svg, width: 290, height: 146 }],
        },
        {
          type: 'stack', direction: 'column', gap: 3, padding: [9, 12], borderRadius: 12, backgroundColor: C.card, flex: 1,
          children: [
            { type: 'text', text: `分子式 ${fStr} · 分子量 ${mol.mw} g/mol`, font: { size: 11, weight: 'bold' }, textColor: accent, maxLines: 1, minScale: 0.75 },
            { type: 'text', text: `官能团：${mol.grp}`, font: { size: 10, weight: 'medium' }, textColor: C.text, maxLines: 1, minScale: 0.75 },
            { type: 'text', text: `XLogP ${mol.logp ?? '—'} · TPSA ${mol.tpsa ?? '—'} Å² · ${mol.bp}`, font: { size: 10 }, textColor: C.sub, maxLines: 1, minScale: 0.75 },
            { type: 'text', text: mol.note, font: { size: 10 }, textColor: C.text, maxLines: 2 },
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
          children: [
            { type: 'text', text: `每 ${refreshMin} 分钟切换`, font: { size: 9 }, textColor: C.sub },
            { type: 'spacer' },
            mkPill('随机换一个 ↻', accent, randUrl),
            mkPill('手捏分子 🧪', '#30D158', buildUrl),
          ],
        },
      ],
    };
  }

  // systemMedium
  const svg = moleculeSvg(mol, 126, 98, C.bond);
  return {
    type: 'widget', padding: [11, 13], gap: 5, ...rootBg, refreshAfter, url: randUrl,
    children: [
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 5,
        children: [
          { type: 'text', text: mol.zh, font: { size: 15, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
          { type: 'text', text: mol.en, font: { size: 11, weight: 'medium' }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
          { type: 'spacer' },
          { type: 'text', text: fStr, font: { size: 10, weight: 'bold' }, textColor: accent },
        ],
      },
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 8, padding: [7, 10], borderRadius: 12, backgroundColor: C.card, flex: 1,
        children: [
          {
            type: 'stack', direction: 'column', gap: 2.5, flex: 1,
            children: [
              { type: 'text', text: `${mol.cat} · ${mol.mw}`, font: { size: 10, weight: 'bold' }, textColor: accent, maxLines: 1 },
              { type: 'text', text: mol.grp, font: { size: 10, weight: 'medium' }, textColor: C.text, maxLines: 1, minScale: 0.72 },
              { type: 'text', text: `LogP ${mol.logp ?? '—'} · ${mol.bp}`, font: { size: 9 }, textColor: C.sub, maxLines: 1 },
              { type: 'text', text: mol.note, font: { size: 9 }, textColor: C.sub, maxLines: 2 },
            ],
          },
          { type: 'image', src: svg, width: 126, height: 98 },
        ],
      },
    ],
  };
}

export default async function (ctx) {
  if (ctx && ctx.request) return handleHttpRequest(ctx);
  return handleWidget(ctx);
}
