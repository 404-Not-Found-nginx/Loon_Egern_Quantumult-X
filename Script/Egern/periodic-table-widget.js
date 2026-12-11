/**
 * Egern 随机元素周期表小组件（118 号全元素 + 动态 SVG 波尔电子层模型）
 *
 * 展示：名称（中/英）· 符号 · 序数 · 元素类别 · 族/周期/区 · 标准原子质量 ·
 *       电子排布与各层电子 · 常见离子型 · 晶体结构 · 磁序 · 发现历史 + 波尔电子模型
 * 默认每 5 分钟随机切换一个元素（数据首次拉取后永久缓存在本地）。
 */

const STORE_DATA = 'eg_periodic_table_v4';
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

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function handleHttpRequest(ctx) {
  const elements = await loadElements(ctx);
  if (!elements.length) {
    return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<h3>元素数据未加载</h3>' });
  }
  const rawUrl = String(ctx.request?.url || '');
  const qIdx = rawUrl.indexOf('?');
  const path = (qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl).replace(/^https?:\/\/[^/]+(?:\/element)?/i, '') || '/';
  let qNum = null;
  if (qIdx >= 0) {
    for (const pair of rawUrl.slice(qIdx + 1).split('&')) {
      const i = pair.indexOf('=');
      if (i > 0 && decodeURIComponent(pair.slice(0, i)) === 'n') {
        qNum = decodeURIComponent(pair.slice(i + 1));
      }
    }
  }
  let el = null;
  if (!path.startsWith('/random') && qNum) {
    const key = String(qNum).trim().toLowerCase();
    el = elements.find(e => String(e.n) === key || e.s.toLowerCase() === key || e.zh === key || e.en.toLowerCase() === key);
  }
  if (!el) el = elements[Math.floor(Math.random() * elements.length)];
  const accent = categoryColor(el.cat);
  const posStr = `第${el.grp === '-' ? '副' : el.grp}族 · ${el.per}周期 · ${el.blk}区`;

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(el.n)} ${esc(el.s)} ${esc(el.zh)} · 3D元素周期表</title>
<style>
  body{margin:0;padding:16px;background:#0d1117;color:#e6edf3;font-family:-apple-system,sans-serif}
  .wrap{max-width:480px;margin:0 auto}
  .search{display:flex;gap:8px;margin-bottom:12px}
  input{flex:1;background:#161b22;border:1px solid #30363d;border-radius:10px;padding:9px 12px;color:#e6edf3;font-size:14px;outline:none}
  .btn{background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:10px;padding:9px 12px;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer;white-space:nowrap}
  .pri{background:#1f6feb33;color:#58a6ff;border-color:#58a6ff66}
  .card{background:#161b22;border:1px solid #30363d;border-radius:18px;padding:16px}
  .hdr{display:flex;align-items:center;gap:12px;margin-bottom:10px}
  .tile{width:52px;height:52px;border-radius:12px;background:#0d1117;border:1px solid ${accent}66;display:flex;flex-direction:column;align-items:center;justify-content:center}
  canvas{width:100%;height:260px;background:#0d1117;border:1px solid #21262d;border-radius:14px;touch-action:none;display:block;margin-bottom:10px}
  .ctrl{display:flex;gap:8px;margin-bottom:12px}
  .kv{font-size:13px;line-height:1.7;color:#cbd5e1}
  .k{color:#8b949e;display:inline-block;width:72px}
</style></head><body><div class="wrap">
  <form class="search" action="https://example.com/element/" method="get">
    <input name="n" placeholder="输入序号/符号/中文名，如 92、U、铀" value="">
    <button class="btn" type="submit">查找</button>
    <a class="btn pri" href="https://example.com/element/random">🎲 随机</a>
  </form>
  <div class="card">
    <div class="hdr">
      <div class="tile"><span style="font-size:10px;color:${accent};font-weight:700">${el.n}</span><span style="font-size:20px;font-weight:800">${esc(el.s)}</span></div>
      <div><div style="font-size:20px;font-weight:800">${esc(el.zh)} (${esc(el.en)})</div><div style="font-size:12px;color:${accent};font-weight:600">${esc(el.cat)} · ${esc(posStr)}</div></div>
    </div>
    <canvas id="atom" width="440" height="260"></canvas>
    <div class="ctrl">
      <button class="btn pri" style="flex:1" id="gyroBtn" onclick="enableGyro()">🧭 开启陀螺仪重力感应</button>
      <span style="font-size:11px;color:#8b949e;align-self:center">支持单指拖动旋转 3D 轨道</span>
    </div>
    <div class="kv">
      <div><span class="k">原子质量</span>${esc(el.mass)}</div>
      <div><span class="k">第一电离</span>${esc(el.ie1)}</div>
      <div><span class="k">电子排布</span><span style="color:${accent}">${esc(el.ec)} (${esc((el.sh||[]).join(', '))})</span></div>
      <div><span class="k">常见离子</span><span style="color:${accent}">${esc(el.ions)}</span></div>
      <div><span class="k">稳态构型</span>${esc(el.stable)}</div>
      <div><span class="k">典型激发</span><span style="color:${accent}">${esc(el.exc)}</span></div>
      <div><span class="k">晶体/磁序</span>${esc(el.cry)} · ${esc(el.mag)}</div>
      ${el.disc ? `<div><span class="k">发现历史</span>${esc(el.disc)}</div>` : ''}
      ${el.iso ? `<div><span class="k">首次分离</span>${esc(el.iso)}</div>` : ''}
    </div>
  </div>
</div>
<script>
const SHELLS=${JSON.stringify(el.sh || [1])}, ACCENT='${accent}', SYM='${esc(el.s)}';
const cv=document.getElementById('atom'), c=cv.getContext('2d');
let rx=0.45, ry=0.2, drag=null, gyroActive=false, t=0;
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,rx,ry};};
window.onpointerup=()=>{drag=null;};
window.onpointermove=e=>{if(!drag)return;ry=drag.ry+(e.clientX-drag.x)*0.01;rx=drag.rx+(e.clientY-drag.y)*0.01;};
function onOrient(e){if(e.beta==null||e.gamma==null)return;rx=Math.max(-1.4,Math.min(1.4,(e.beta-40)*Math.PI/180));ry=(e.gamma)*Math.PI/180;}
async function enableGyro(){
  const btn=document.getElementById('gyroBtn');
  try{
    if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){
      const res=await DeviceOrientationEvent.requestPermission();
      if(res!=='granted'){btn.textContent='未授予传感器权限';return;}
    }
    window.addEventListener('deviceorientation',onOrient);
    gyroActive=true; btn.textContent='🧭 陀螺仪已开启（倾斜手机试试）';
  }catch(err){btn.textContent='当前浏览器不支持陀螺仪';}
}
function proj(x,y,z){
  const cy=Math.cos(ry), sy=Math.sin(ry), cx=Math.cos(rx), sx=Math.sin(rx);
  const x1=x*cy+z*sy, z1=-x*sy+z*cy;
  const y2=y*cx-z1*sx, z2=y*sx+z1*cx;
  const sc=320/(320-z2);
  return {x:cv.width/2+x1*sc, y:cv.height/2+y2*sc, z:z2, s:sc};
}
function frame(){
  t+=0.018; c.clearRect(0,0,cv.width,cv.height);
  const maxR=Math.min(cv.width,cv.height)*0.42, minR=26, n=SHELLS.length;
  const items=[];
  SHELLS.forEach((cnt,si)=>{
    const r=n===1?(minR+maxR)/2:minR+(maxR-minR)*(si/(n-1));
    const tiltA=(si%3)*0.55-0.55, tiltB=((si+1)%3)*0.45-0.45;
    c.beginPath();
    for(let k=0;k<=48;k++){
      const a=k/48*Math.PI*2;
      const x0=r*Math.cos(a), y0=r*Math.sin(a)*Math.cos(tiltA), z0=r*Math.sin(a)*Math.sin(tiltA);
      const p=proj(x0*Math.cos(tiltB)-z0*Math.sin(tiltB), y0, x0*Math.sin(tiltB)+z0*Math.cos(tiltB));
      if(k===0)c.moveTo(p.x,p.y); else c.lineTo(p.x,p.y);
    }
    c.strokeStyle=si===n-1?ACCENT+'88':'#8b949e44'; c.lineWidth=si===n-1?1.4:1; c.stroke();
    for(let j=0;j<cnt;j++){
      const a=j/cnt*Math.PI*2+t*(si%2?1:-1)*(1.2/(si*0.4+1));
      const x0=r*Math.cos(a), y0=r*Math.sin(a)*Math.cos(tiltA), z0=r*Math.sin(a)*Math.sin(tiltA);
      const p=proj(x0*Math.cos(tiltB)-z0*Math.sin(tiltB), y0, x0*Math.sin(tiltB)+z0*Math.cos(tiltB));
      items.push({p, col:si===n-1?ACCENT:'#cbd5e1', r:(si===n-1?3.6:2.6)*p.s});
    }
  });
  items.push({nuc:true, p:proj(0,0,0)});
  items.sort((a,b)=>a.p.z-b.p.z);
  for(const it of items){
    if(it.nuc){
      c.beginPath(); c.arc(it.p.x,it.p.y,15,0,Math.PI*2); c.fillStyle=ACCENT+'44'; c.fill();
      c.strokeStyle=ACCENT; c.lineWidth=1.6; c.stroke();
      c.fillStyle=ACCENT; c.font='bold 13px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
      c.fillText(SYM,it.p.x,it.p.y);
    }else{
      c.beginPath(); c.arc(it.p.x,it.p.y,Math.max(1.5,it.r),0,Math.PI*2); c.fillStyle=it.col; c.fill();
    }
  }
  requestAnimationFrame(frame);
}
frame();
</script></body></html>`;
  return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html });
}

export default async function (ctx) {
  if (ctx && ctx.request) return handleHttpRequest(ctx);
  return handleWidget(ctx);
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
  const renderModelSvg = (sz) => bohrSvg(el, sz, accent);

  if (isLock) {
    return {
      type: 'widget', refreshAfter,
      children: [{ type: 'text', text: `${el.n} ${el.s} ${el.zh} · ${el.mass} · ${el.ions}`, font: { size: 'caption1', weight: 'semibold' }, maxLines: 1, minScale: 0.7 }],
    };
  }

  const mkKv = (k, v, valColor = C.text, maxLines = 1) => ({
    type: 'stack', direction: 'row', alignItems: maxLines > 1 ? 'start' : 'center', gap: 4,
    children: [
      { type: 'text', text: k, font: { size: 10, weight: 'semibold' }, textColor: C.sub, maxLines: 1 },
      { type: 'text', text: v || '—', font: { size: 10, weight: 'medium' }, textColor: valColor, maxLines, minScale: 0.72, flex: 1 },
    ],
  });

  const elUrl = `https://example.com/element/?n=${el.n}`;
  if (isSmall) {
    const svg = renderModelSvg(62);
    return {
      type: 'widget', padding: 12, gap: 4, ...rootBg, refreshAfter, url: elUrl,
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
      type: 'widget', padding: 16, gap: 8, ...rootBg, refreshAfter, url: elUrl,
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
                ...(el.disc ? [mkKv('发现历史', el.disc, C.sub, 2)] : []),
                ...(el.iso ? [mkKv('首次分离', el.iso, C.sub, 2)] : []),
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
    type: 'widget', padding: [11, 13], gap: 6, ...rootBg, refreshAfter, url: elUrl,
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
