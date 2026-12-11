/**
 * Egern 分子间作用与过渡态小组件 + 交互沙盒
 *
 * 1. 桌面小组件（默认入口）：轮播「多分子非键相互作用」与「经典反应过渡态」SVG 图鉴
 * 2. 点击直达 https://example.com/md/：
 *    - Tab 1：2~3 个无键合分子实时力场沙盒（拖拽 + 范德华力 + 静电力 + 氢键虚线 + 温度）
 *    - Tab 2：反应过渡态交互演示（SN2 / 亲核加成 / Diels-Alder，滑块看构型翻转与势能峰）
 */

const CASES = [
  {
    kind: 'nonbond',
    title: '水···水 氢键二聚体',
    sub: 'H₂O ··· H₂O · 氢键 + 偶极作用',
    energy: '结合能 ≈ −21 kJ/mol · O···H 1.98 Å',
    note: '供体 O−H 的 δ⁺ 氢原子指向另一分子氧原子孤对电子（δ⁻）',
    atoms: [
      { e: 'O', x: 55, y: 55, q: 'δ⁻' }, { e: 'H', x: 30, y: 74, q: '' }, { e: 'H', x: 86, y: 55, q: 'δ⁺' },
      { e: 'O', x: 145, y: 55, q: 'δ⁻' }, { e: 'H', x: 168, y: 34, q: '' }, { e: 'H', x: 168, y: 76, q: '' },
    ],
    bonds: [[0, 1, 1], [0, 2, 1], [3, 4, 1], [3, 5, 1]],
    dashed: [[2, 3, 'H-bond']],
  },
  {
    kind: 'nonbond',
    title: '乙酸···水 双氢键络合',
    sub: 'CH₃COOH ··· H₂O · 强极性氢键',
    energy: '结合能 ≈ −32 kJ/mol · 双重供/受体',
    note: '羧基既作氢键供体（−OH）又作受体（C=O），与水形成环状双氢键',
    atoms: [
      { e: 'C', x: 32, y: 55 }, { e: 'C', x: 72, y: 55 }, { e: 'O', x: 94, y: 26, q: 'δ⁻' }, { e: 'O', x: 96, y: 84, q: 'δ⁻' },
      { e: 'H', x: 124, y: 84, q: 'δ⁺' }, { e: 'O', x: 166, y: 55, q: 'δ⁻' }, { e: 'H', x: 146, y: 32, q: 'δ⁺' }, { e: 'H', x: 192, y: 66 },
    ],
    bonds: [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1], [5, 6, 1], [5, 7, 1]],
    dashed: [[4, 5, 'H-bond'], [2, 6, 'H-bond']],
  },
  {
    kind: 'nonbond',
    title: '苯···苯 T型 π-π 堆积',
    sub: 'C₆H₆ ··· C₆H₆ · 芳香四极矩吸引',
    energy: '结合能 ≈ −11 kJ/mol · 质心距 4.9 Å',
    note: '一个苯环边缘略带正电的 H 指向另一苯环富电子 π 云中心',
    atoms: [
      { e: 'C', x: 34, y: 40 }, { e: 'C', x: 58, y: 26 }, { e: 'C', x: 82, y: 40 }, { e: 'C', x: 82, y: 68 }, { e: 'C', x: 58, y: 82 }, { e: 'C', x: 34, y: 68 },
      { e: 'C', x: 144, y: 42 }, { e: 'C', x: 170, y: 30 }, { e: 'C', x: 194, y: 44 }, { e: 'C', x: 192, y: 72 }, { e: 'C', x: 166, y: 82 }, { e: 'C', x: 142, y: 68 },
    ],
    bonds: [[0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1], [6, 7, 2], [7, 8, 1], [8, 9, 2], [9, 10, 1], [10, 11, 2], [11, 6, 1]],
    dashed: [[2, 6, 'π···H'], [3, 11, 'π-π']],
  },
  {
    kind: 'ts',
    title: 'SN2 过渡态 [HO···CH₃···Cl]⁻‡',
    sub: 'Walden 构型翻转 · 五配位平面碳',
    energy: '活化能 Ea ≈ +75 kJ/mol · 虚频 480i',
    note: 'OH⁻ 从背面 180° 进攻，中心碳由四面体展平为平面三角，C−Cl 键拉长断裂',
    atoms: [
      { e: 'O', x: 34, y: 55, q: 'δ⁻' }, { e: 'C', x: 105, y: 55, q: 'δ⁺' }, { e: 'H', x: 105, y: 22 }, { e: 'H', x: 92, y: 86 }, { e: 'H', x: 118, y: 86 }, { e: 'Cl', x: 176, y: 55, q: 'δ⁻' },
    ],
    bonds: [[1, 2, 1], [1, 3, 1], [1, 4, 1]],
    dashed: [[0, 1, '成键'], [1, 5, '断键']],
  },
  {
    kind: 'ts',
    title: '亲核加成过渡态 [H₃N···CH₂=O]‡',
    sub: '伯胺进攻羰基碳 · 四面体过渡态',
    energy: '活化能 Ea ≈ +62 kJ/mol · π 键极化',
    note: '氮孤对电子沿 Burgi-Dunitz 107° 角进攻羰基碳，C=O 电子向氧偏移',
    atoms: [
      { e: 'N', x: 46, y: 76, q: 'δ⁺' }, { e: 'C', x: 106, y: 55, q: 'δ⁺' }, { e: 'O', x: 158, y: 34, q: 'δ⁻' }, { e: 'H', x: 96, y: 22 }, { e: 'H', x: 122, y: 86 },
    ],
    bonds: [[1, 2, 2], [1, 3, 1], [1, 4, 1]],
    dashed: [[0, 1, '107°进攻']],
  },
  {
    kind: 'ts',
    title: 'E2 反式共平面消除过渡态',
    sub: 'HO⁻ + CH₃CH₂Br → CH₂=CH₂ + H₂O + Br⁻',
    energy: '活化能 Ea ≈ +88 kJ/mol · 协同一步消除',
    note: '碱在反式共平面 (180°) 夺取 β-H，C-H 断裂、C=C π 键形成与 C-Br 离去同步进行',
    atoms: [
      { e: 'O', x: 40, y: 32, q: 'δ⁻' }, { e: 'H', x: 74, y: 44, q: 'δ⁺' }, { e: 'C', x: 98, y: 62 }, { e: 'C', x: 134, y: 62 }, { e: 'Br', x: 168, y: 86, q: 'δ⁻' },
    ],
    bonds: [[2, 3, 1]],
    dashed: [[0, 1, 'O···H'], [1, 2, 'H···C'], [3, 4, 'C···Br']],
  },
  {
    kind: 'ts',
    title: 'Diels-Alder [4+2] 周环过渡态',
    sub: '1,3-丁二烯 + 乙烯 → 环己烯',
    energy: '活化能 Ea ≈ +105 kJ/mol · 6π 芳香性过渡态',
    note: '4π 双烯体与 2π 亲双烯体经六元环状过渡态协同闭环，符合轨道对称守恒',
    atoms: [
      { e: 'C', x: 76, y: 28 }, { e: 'C', x: 48, y: 50 }, { e: 'C', x: 48, y: 78 }, { e: 'C', x: 76, y: 96 }, { e: 'C', x: 148, y: 40 }, { e: 'C', x: 148, y: 84 },
    ],
    bonds: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [4, 5, 1]],
    dashed: [[0, 4, 'σ成键'], [3, 5, 'σ成键']],
  },
  {
    kind: 'ts',
    title: '芳环亲电取代 SEAr 过渡态',
    sub: 'C₆H₆ + NO₂⁺ → [C₆H₆···NO₂]⁺‡ → C₆H₅NO₂ + H⁺',
    energy: '活化能 Ea ≈ +72 kJ/mol · Wheland σ-络合物',
    note: '亲电试剂 NO₂⁺ 进攻苯环 π 体系，经去芳构化 σ-络合物过渡态后脱质子恢复芳香性',
    atoms: [
      { e: 'C', x: 76, y: 32 }, { e: 'C', x: 108, y: 32 }, { e: 'C', x: 124, y: 58, q: 'δ⁺' }, { e: 'C', x: 108, y: 84 }, { e: 'C', x: 76, y: 84 }, { e: 'C', x: 60, y: 58 }, { e: 'N', x: 164, y: 40, q: '+' }, { e: 'H', x: 158, y: 78 },
    ],
    bonds: [[0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 0, 1]],
    dashed: [[2, 6, 'C···N'], [2, 7, 'C···H']],
  },
  {
    kind: 'ts',
    title: 'Claisen [3,3]-σ 迁移过渡态',
    sub: '烯丙基乙烯基醚 → γ,δ-不饱和羰基化合物',
    energy: '活化能 Ea ≈ +128 kJ/mol · 椅式六元环 TS',
    note: 'C1-C6 成键与 C3-O4 断键经椅式六元环协同完成，同步构建 C=O 双键',
    atoms: [
      { e: 'O', x: 74, y: 34, q: 'δ⁻' }, { e: 'C', x: 118, y: 30 }, { e: 'C', x: 150, y: 56 }, { e: 'C', x: 128, y: 86 }, { e: 'C', x: 82, y: 86 }, { e: 'C', x: 54, y: 58 },
    ],
    bonds: [[0, 1, 1], [1, 2, 1], [3, 4, 1], [4, 5, 1]],
    dashed: [[2, 3, 'C···C成键'], [0, 5, 'O···C断键']],
  },
];

function atomCol(e) {
  if (e === 'O') return '#FF453A';
  if (e === 'N') return '#58A6FF';
  if (e === 'Cl' || e === 'F' || e === 'Br') return '#30D158';
  if (e === 'H') return '#CBD5E1';
  return '#94A3B8';
}

function caseSvg(c, w, h, bondCol = '#CBD5E1') {
  const sx = w / 210;
  const sy = h / 110;
  const sc = Math.min(sx, sy);
  const ox = (w - 210 * sc) / 2;
  const oy = (h - 110 * sc) / 2;
  const pt = (a) => [ox + a.x * sc, oy + a.y * sc];
  const parts = [];

  for (const [i, j, ord] of c.bonds) {
    const [x1, y1] = pt(c.atoms[i]);
    const [x2, y2] = pt(c.atoms[j]);
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 2.2, ny = dx / l * 2.2;
    if (ord === 2) {
      parts.push(`<line x1="${(x1 + nx).toFixed(1)}" y1="${(y1 + ny).toFixed(1)}" x2="${(x2 + nx).toFixed(1)}" y2="${(y2 + ny).toFixed(1)}" stroke="${bondCol}" stroke-width="1.6"/>`);
      parts.push(`<line x1="${(x1 - nx).toFixed(1)}" y1="${(y1 - ny).toFixed(1)}" x2="${(x2 - nx).toFixed(1)}" y2="${(y2 - ny).toFixed(1)}" stroke="${bondCol}" stroke-width="1.6"/>`);
    } else {
      parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${bondCol}" stroke-width="1.7"/>`);
    }
  }

  for (const [i, j, lbl] of (c.dashed || [])) {
    const [x1, y1] = pt(c.atoms[i]);
    const [x2, y2] = pt(c.atoms[j]);
    parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#FFD60A" stroke-width="1.8" stroke-dasharray="3.5,2.5"/>`);
    if (lbl) {
      parts.push(`<text x="${((x1 + x2) / 2).toFixed(1)}" y="${((y1 + y2) / 2 - 5).toFixed(1)}" text-anchor="middle" font-family="-apple-system,sans-serif" font-weight="700" font-size="8" fill="#FFD60A">${lbl}</text>`);
    }
  }

  for (const a of c.atoms) {
    const [x, y] = pt(a);
    const col = atomCol(a.e);
    parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="#161B22" fill-opacity="0.9"/>`);
    parts.push(`<text x="${x.toFixed(1)}" y="${(y + 3.2).toFixed(1)}" text-anchor="middle" font-family="-apple-system,sans-serif" font-weight="800" font-size="9.5" fill="${col}">${a.e}</text>`);
    if (a.q) {
      parts.push(`<text x="${(x + 8).toFixed(1)}" y="${(y - 5).toFixed(1)}" font-family="-apple-system,sans-serif" font-weight="700" font-size="7" fill="#58A6FF">${a.q}</text>`);
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${parts.join('')}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function handleHttpRequest(ctx) {
  const rawUrl = String(ctx.request?.url || '');
  const initTab = rawUrl.includes('tab=ts') ? 'ts' : 'md';
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>分子动力学与过渡态沙盒</title>
<style>
  body{margin:0;padding:14px;background:#0d1117;color:#e6edf3;font-family:-apple-system,sans-serif}
  .wrap{max-width:480px;margin:0 auto}
  .tabs{display:flex;gap:8px;margin-bottom:10px}
  .tab{flex:1;text-align:center;padding:9px;border-radius:10px;background:#161b22;border:1px solid #30363d;color:#8b949e;font-weight:700;font-size:13px;cursor:pointer}
  .tab.act{background:#1f6feb33;border-color:#58a6ff;color:#58a6ff}
  .bar{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;align-items:center}
  button,select{background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:700}
  canvas{width:100%;background:#161b22;border:1px solid #30363d;border-radius:14px;touch-action:none;display:block}
  .box{margin-top:8px;background:#161b22;border:1px solid #30363d;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.6}
  .row{display:flex;align-items:center;gap:8px;margin-top:6px}
  input[type=range]{flex:1}
</style></head><body><div class="wrap">
  <div class="tabs">
    <div class="tab ${initTab === 'md' ? 'act' : ''}" id="tMd" onclick="setTab('md')">🧪 多分子非键相互作用</div>
    <div class="tab ${initTab === 'ts' ? 'act' : ''}" id="tTs" onclick="setTab('ts')">⚡ 反应过渡态</div>
  </div>

  <div id="paneMd" style="display:${initTab === 'md' ? 'block' : 'none'}">
    <div class="bar">
      <select id="m1"><option value="water">水 H₂O</option><option value="ethanol">乙醇</option><option value="acetic" selected>乙酸</option><option value="acetone">丙酮</option><option value="benzene">苯</option></select>
      <select id="m2"><option value="water" selected>水 H₂O</option><option value="ethanol">乙醇</option><option value="acetic">乙酸</option><option value="acetone">丙酮</option><option value="benzene">苯</option></select>
      <select id="m3"><option value="none">无第3分子</option><option value="water" selected>水 H₂O</option><option value="ethanol">乙醇</option><option value="acetone">丙酮</option></select>
      <button onclick="initMd()">重置</button>
    </div>
    <canvas id="cvMd" width="450" height="280" style="height:260px"></canvas>
    <div class="box">
      <div class="row"><span>温度 <b id="tempTxt">300</b> K</span><input type="range" id="temp" min="50" max="700" value="300" oninput="document.getElementById('tempTxt').textContent=this.value"></div>
      <div id="mdStats" style="margin-top:6px;color:#cbd5e1">手指拖动任意分子靠近，观察氢键(黄虚线)与范德华/静电吸引</div>
    </div>
  </div>

  <div id="paneTs" style="display:${initTab === 'ts' ? 'block' : 'none'}">
    <div class="bar">
      <select id="rxn" onchange="drawTs()">
        <option value="sn2">SN2 亲核取代：HO⁻ + CH₃Cl → CH₃OH + Cl⁻</option>
        <option value="add">亲核加成：NH₃ + CH₂=O → H₃N⁺-CH₂-O⁻</option>
        <option value="e2">E2 反式消除：HO⁻ + CH₃CH₂Br → CH₂=CH₂ + H₂O + Br⁻</option>
        <option value="da">Diels-Alder [4+2]：1,3-丁二烯 + 乙烯 → 环己烯</option>
        <option value="sear">芳环亲电取代 SEAr：C₆H₆ + NO₂⁺ → C₆H₅NO₂ + H⁺</option>
        <option value="claisen">Claisen [3,3]-σ 重排：烯丙基乙烯基醚 → 戊烯醛</option>
      </select>
      <button onclick="togglePlay()" id="playBtn">▶ 自动演示</button>
    </div>
    <canvas id="cvTs" width="450" height="220" style="height:205px"></canvas>
    <canvas id="cvE" width="450" height="100" style="height:95px;margin-top:8px"></canvas>
    <div class="box">
      <div class="row"><span>反应坐标 ξ: <b id="xiTxt">0.50</b></span><input type="range" id="xi" min="0" max="100" value="50" oninput="drawTs()"></div>
      <div id="tsDesc" style="margin-top:4px;color:#cbd5e1"></div>
    </div>
  </div>
</div>
<script>
const TEMPL={
  water:{name:'H₂O',atoms:[{e:'O',dx:0,dy:0,q:-0.7,hb:1},{e:'H',dx:-14,dy:12,q:0.35,hbd:1},{e:'H',dx:14,dy:12,q:0.35,hbd:1}],bonds:[[0,1],[0,2]]},
  ethanol:{name:'EtOH',atoms:[{e:'C',dx:-22,dy:6,q:0},{e:'C',dx:0,dy:-6,q:0.1},{e:'O',dx:20,dy:6,q:-0.65,hb:1},{e:'H',dx:34,dy:-4,q:0.38,hbd:1}],bonds:[[0,1],[1,2],[2,3]]},
  acetic:{name:'AcOH',atoms:[{e:'C',dx:-24,dy:0,q:0},{e:'C',dx:0,dy:0,q:0.45},{e:'O',dx:14,dy:-18,q:-0.55,hb:1},{e:'O',dx:14,dy:18,q:-0.6,hb:1},{e:'H',dx:32,dy:18,q:0.42,hbd:1}],bonds:[[0,1],[1,2],[1,3],[3,4]]},
  acetone:{name:'丙酮',atoms:[{e:'C',dx:-20,dy:10,q:0},{e:'C',dx:0,dy:0,q:0.45},{e:'C',dx:20,dy:10,q:0},{e:'O',dx:0,dy:-20,q:-0.55,hb:1}],bonds:[[0,1],[1,2],[1,3]]},
  benzene:{name:'苯',atoms:[0,1,2,3,4,5].map(k=>({e:'C',dx:22*Math.cos(k*Math.PI/3),dy:22*Math.sin(k*Math.PI/3),q:k%2?0.08:-0.08})),bonds:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0]]}
};
const ACOL={O:'#ff453a',N:'#58a6ff',C:'#94a3b8',H:'#e6edf3',Cl:'#30d158'};
let tab='${initTab}', mols=[], dragMol=-1, dragOff={x:0,y:0}, playing=false, playDir=1;
function setTab(t){tab=t;document.getElementById('tMd').classList.toggle('act',t==='md');document.getElementById('tTs').classList.toggle('act',t==='ts');document.getElementById('paneMd').style.display=t==='md'?'block':'none';document.getElementById('paneTs').style.display=t==='ts'?'block':'none';if(t==='ts')drawTs();}

function makeMol(key,x,y){
  const tp=TEMPL[key]; if(!tp)return null;
  return {key,x,y,vx:(Math.random()-0.5)*1.2,vy:(Math.random()-0.5)*1.2,ang:Math.random()*Math.PI*2,va:(Math.random()-0.5)*0.02,tp};
}
function initMd(){
  mols=[];
  const k1=document.getElementById('m1').value, k2=document.getElementById('m2').value, k3=document.getElementById('m3').value;
  mols.push(makeMol(k1,130,140), makeMol(k2,300,140));
  if(k3!=='none') mols.push(makeMol(k3,215,75));
}
function worldAtoms(m){
  const ca=Math.cos(m.ang), sa=Math.sin(m.ang);
  return m.tp.atoms.map(a=>({...a, wx:m.x+a.dx*ca-a.dy*sa, wy:m.y+a.dx*sa+a.dy*ca}));
}

const cvMd=document.getElementById('cvMd'), ctxMd=cvMd.getContext('2d');
cvMd.onpointerdown=e=>{
  const r=cvMd.getBoundingClientRect(), x=(e.clientX-r.left)*(cvMd.width/r.width), y=(e.clientY-r.top)*(cvMd.height/r.height);
  mols.forEach((m,i)=>{if(Math.hypot(m.x-x,m.y-y)<42){dragMol=i;dragOff={x:m.x-x,y:m.y-y};}});
};
window.onpointerup=()=>{dragMol=-1;};
window.onpointermove=e=>{
  if(dragMol<0)return;
  const r=cvMd.getBoundingClientRect(), x=(e.clientX-r.left)*(cvMd.width/r.width), y=(e.clientY-r.top)*(cvMd.height/r.height);
  mols[dragMol].x=Math.max(35,Math.min(415,x+dragOff.x));
  mols[dragMol].y=Math.max(35,Math.min(245,y+dragOff.y));
  mols[dragMol].vx=0; mols[dragMol].vy=0;
};

function stepMd(){
  if(tab==='md' && mols.length){
    const T=Number(document.getElementById('temp').value)||300;
    const wList=mols.map(worldAtoms);
    const hbonds=[]; let eElec=0, eLj=0;
    const forces=mols.map(()=>({fx:0,fy:0,tau:0}));
    for(let i=0;i<mols.length;i++){
      for(let j=i+1;j<mols.length;j++){
        for(const a of wList[i]){
          for(const b of wList[j]){
            const dx=b.wx-a.wx, dy=b.wy-a.wy, r=Math.max(16,Math.hypot(dx,dy)), ux=dx/r, uy=dy/r;
            // LJ + 静电 + 氢键简化力场
            const sig=26, sr=sig/r, sr6=Math.pow(sr,6);
            const fLj=Math.max(-2.5,Math.min(1.5, 0.8*(2*sr6*sr6-sr6)/(r/25)));
            const fEl=Math.max(-1.2,Math.min(1.2, -160*a.q*b.q/(r*r)));
            const isHb=((a.hbd&&b.hb)||(b.hbd&&a.hb)) && r<58;
            if(isHb) hbonds.push([a,b,r]);
            const fTot=fLj+fEl+(isHb&&r>28?0.18:0);
            // fTot > 0 表示互相吸引
            forces[i].fx+=fTot*ux; forces[i].fy+=fTot*uy;
            forces[j].fx-=fTot*ux; forces[j].fy-=fTot*uy;
            forces[i].tau+=((a.wx-mols[i].x)*fTot*uy - (a.wy-mols[i].y)*fTot*ux)*0.002;
            forces[j].tau+=((b.wx-mols[j].x)*(-fTot*uy) - (b.wy-mols[j].y)*(-fTot*ux))*0.002;
            eElec+=180*a.q*b.q/r; eLj+=4*(sr6*sr6-sr6);
          }
        }
      }
    }
    const damp=0.92, kT=Math.sqrt(T/300)*0.18;
    mols.forEach((m,i)=>{
      if(i===dragMol)return;
      m.vx=(m.vx+forces[i].fx*0.25+(Math.random()-0.5)*kT)*damp;
      m.vy=(m.vy+forces[i].fy*0.25+(Math.random()-0.5)*kT)*damp;
      m.va=(m.va+forces[i].tau+(Math.random()-0.5)*kT*0.04)*0.88;
      m.x+=m.vx; m.y+=m.vy; m.ang+=m.va;
      if(m.x<38||m.x>412){m.vx*=-0.8;m.x=Math.max(38,Math.min(412,m.x));}
      if(m.y<38||m.y>242){m.vy*=-0.8;m.y=Math.max(38,Math.min(242,m.y));}
    });

    ctxMd.clearRect(0,0,cvMd.width,cvMd.height);
    hbonds.forEach(([a,b])=>{
      ctxMd.strokeStyle='#ffd60a'; ctxMd.lineWidth=2; ctxMd.setLineDash([4,4]);
      ctxMd.beginPath(); ctxMd.moveTo(a.wx,a.wy); ctxMd.lineTo(b.wx,b.wy); ctxMd.stroke(); ctxMd.setLineDash([]);
    });
    wList.forEach((wa,mi)=>{
      mols[mi].tp.bonds.forEach(([p,q])=>{
        ctxMd.strokeStyle='#cbd5e1'; ctxMd.lineWidth=2.2;
        ctxMd.beginPath(); ctxMd.moveTo(wa[p].wx,wa[p].wy); ctxMd.lineTo(wa[q].wx,wa[q].wy); ctxMd.stroke();
      });
      wa.forEach(a=>{
        ctxMd.beginPath(); ctxMd.arc(a.wx,a.wy,8,0,Math.PI*2); ctxMd.fillStyle='#161b22'; ctxMd.fill();
        ctxMd.fillStyle=ACOL[a.e]||'#cbd5e1'; ctxMd.font='bold 10px sans-serif'; ctxMd.textAlign='center'; ctxMd.textBaseline='middle';
        ctxMd.fillText(a.e,a.wx,a.wy);
      });
    });
    document.getElementById('mdStats').innerHTML='<b>氢键数：</b><span style="color:#ffd60a">'+hbonds.length+'</span> · <b>静电势：</b>'+eElec.toFixed(1)+' · <b>范德华势：</b>'+eLj.toFixed(1)+' kJ/mol';
  }
  if(playing && tab==='ts'){
    const el=document.getElementById('xi');
    let v=Number(el.value)+playDir*1.1;
    if(v>=100){v=100;playDir=-1;} else if(v<=0){v=0;playDir=1;}
    el.value=v; drawTs();
  }
  requestAnimationFrame(stepMd);
}

const cvTs=document.getElementById('cvTs'), ctxTs=cvTs.getContext('2d'), cvE=document.getElementById('cvE'), ctxE=cvE.getContext('2d');
function togglePlay(){playing=!playing;document.getElementById('playBtn').textContent=playing?'⏸ 暂停':'▶ 自动演示';}
function drawTs(){
  const xi=Number(document.getElementById('xi').value)/100;
  document.getElementById('xiTxt').textContent=xi.toFixed(2);
  const rxn=document.getElementById('rxn').value;
  ctxTs.clearRect(0,0,cvTs.width,cvTs.height);
  const cx=225, cy=115;

  if(rxn==='sn2'){
    const ox=cx-125+xi*70, clx=cx+55+xi*80, hShift=(xi-0.5)*34;
    const pts=[{e:'HO⁻',x:ox,y:cy,c:'#ff453a'},{e:'C',x:cx,y:cy,c:'#94a3b8'},{e:'H',x:cx+hShift,y:cy-48,c:'#e6edf3'},{e:'H',x:cx+hShift*0.7,y:cy+46,c:'#e6edf3'},{e:'Cl',x:clx,y:cy,c:'#30d158'}];
    // 氢键/成断键
    const drawBond=(p,q,dashed,alpha)=>{
      ctxTs.save(); ctxTs.globalAlpha=alpha; ctxTs.strokeStyle=dashed?'#ffd60a':'#cbd5e1'; ctxTs.lineWidth=2.5;
      if(dashed) ctxTs.setLineDash([5,4]);
      ctxTs.beginPath(); ctxTs.moveTo(p.x,p.y); ctxTs.lineTo(q.x,q.y); ctxTs.stroke(); ctxTs.restore();
    };
    drawBond(pts[1],pts[2],false,1); drawBond(pts[1],pts[3],false,1);
    drawBond(pts[0],pts[1],xi<0.75, Math.min(1,0.2+xi*0.9));
    drawBond(pts[1],pts[4],xi>0.25, Math.min(1,1.1-xi*0.9));
    pts.forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,15,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.8;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 12px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.fillText('[HO···CH₃···Cl]⁻ ‡ 过渡态（平面翻转）',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：HO⁻ 从背面靠近 CH₃Cl':(xi>0.65?'产物阶段：CH₃OH 生成，Cl⁻ 离去，构型完成翻转':'过渡态峰值：中心碳呈五配位平面三角，C-O 半成键、C-Cl 半断裂');
  }else{
    const nx=cx-110+xi*58, oy=cy-24-xi*14, coOrder=2-xi;
    const pts=[{e:'NH₃',x:nx,y:cy+18,c:'#58a6ff'},{e:'C',x:cx,y:cy,c:'#94a3b8'},{e:'O',x:cx+62,y:oy,c:'#ff453a'},{e:'H',x:cx-16,y:cy-44,c:'#e6edf3'},{e:'H',x:cx+16,y:cy+46,c:'#e6edf3'}];
    ctxTs.strokeStyle='#cbd5e1'; ctxTs.lineWidth=2.4;
    [[1,3],[1,4]].forEach(([a,b])=>{ctxTs.beginPath();ctxTs.moveTo(pts[a].x,pts[a].y);ctxTs.lineTo(pts[b].x,pts[b].y);ctxTs.stroke();});
    ctxTs.beginPath();ctxTs.moveTo(pts[1].x,pts[1].y-3);ctxTs.lineTo(pts[2].x,pts[2].y-3);ctxTs.stroke();
    if(coOrder>1.15){ctxTs.save();ctxTs.globalAlpha=coOrder-1;ctxTs.beginPath();ctxTs.moveTo(pts[1].x,pts[1].y+3);ctxTs.lineTo(pts[2].x,pts[2].y+3);ctxTs.stroke();ctxTs.restore();}
    ctxTs.save();ctxTs.strokeStyle='#ffd60a';ctxTs.lineWidth=2.2;if(xi<0.75)ctxTs.setLineDash([5,4]);ctxTs.globalAlpha=0.25+xi*0.75;ctxTs.beginPath();ctxTs.moveTo(pts[0].x,pts[0].y);ctxTs.lineTo(pts[1].x,pts[1].y);ctxTs.stroke();ctxTs.restore();
    pts.forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,15,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.8;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 12px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.fillText('[H₃N···CH₂=O] ‡ 过渡态（π键打开）',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：NH₃ 孤对电子沿 107° 角逼近羰基碳':(xi>0.65?'产物阶段：C=O 双键打开为 C−O⁻，形成四面体加成物':'过渡态峰值：C=O π 键部分打开，C−N 键部分形成');
  }

  if(rxn==='e2'){
    const hx=cx-54-xi*24, hy=cy-42-xi*14, ox=cx-125+xi*36, oy=cy-58+xi*4, brx=cx+66+xi*66, bry=cy+34+xi*30;
    const pts=[{e:'HO⁻',x:ox,y:oy,c:'#ff453a'},{e:'H',x:hx,y:hy,c:'#e6edf3'},{e:'Cβ',x:cx-26,y:cy,c:'#94a3b8'},{e:'Cα',x:cx+32,y:cy,c:'#94a3b8'},{e:'Br',x:brx,y:bry,c:'#30d158'}];
    const dB=(p,q,dash,a,off=0)=>{ctxTs.save();ctxTs.globalAlpha=a;ctxTs.strokeStyle=dash?'#ffd60a':'#cbd5e1';ctxTs.lineWidth=2.4;if(dash)ctxTs.setLineDash([5,4]);ctxTs.beginPath();ctxTs.moveTo(p.x,p.y+off);ctxTs.lineTo(q.x,q.y+off);ctxTs.stroke();ctxTs.restore();};
    dB(pts[2],pts[3],false,1,-3);
    if(xi>0.15) dB(pts[2],pts[3],xi<0.7,Math.min(1,xi*1.2),4);
    dB(pts[0],pts[1],xi<0.75,Math.min(1,0.2+xi*0.9));
    dB(pts[1],pts[2],xi>0.25,Math.min(1,1.1-xi*0.9));
    dB(pts[3],pts[4],xi>0.25,Math.min(1,1.1-xi*0.9));
    pts.forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,15,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.8;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 12px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.textAlign='center';ctxTs.fillText('[HO···H···CH₂=CH₂···Br]⁻ ‡（反式共平面）',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：HO⁻ 从反式共平面 (180°) 接近 β-H':(xi>0.65?'产物阶段：生成 CH₂=CH₂ 双键，H₂O 与 Br⁻ 离去':'过渡态峰值：C-H 与 C-Br 同步半断裂，C=C π 键部分生成');
  }else if(rxn==='da'){
    const dx=xi*28, rx=cx+96-xi*46;
    const pts=[{e:'C1',x:cx-36+dx*0.3,y:cy-44,c:'#94a3b8'},{e:'C2',x:cx-82+dx*0.4,y:cy-22,c:'#94a3b8'},{e:'C3',x:cx-82+dx*0.4,y:cy+22,c:'#94a3b8'},{e:'C4',x:cx-36+dx*0.3,y:cy+44,c:'#94a3b8'},{e:'C5',x:rx,y:cy-30,c:'#58a6ff'},{e:'C6',x:rx,y:cy+30,c:'#58a6ff'}];
    const dB=(p,q,dash,a,ox=0,oy=0)=>{ctxTs.save();ctxTs.globalAlpha=a;ctxTs.strokeStyle=dash?'#ffd60a':'#cbd5e1';ctxTs.lineWidth=2.3;if(dash)ctxTs.setLineDash([5,4]);ctxTs.beginPath();ctxTs.moveTo(p.x+ox,p.y+oy);ctxTs.lineTo(q.x+ox,q.y+oy);ctxTs.stroke();ctxTs.restore();};
    dB(pts[0],pts[1],false,1); dB(pts[1],pts[2],false,1); dB(pts[2],pts[3],false,1); dB(pts[4],pts[5],false,1);
    if(xi<0.85){dB(pts[0],pts[1],false,1-xi,2,4); dB(pts[2],pts[3],false,1-xi,2,-4); dB(pts[4],pts[5],false,1-xi,5,0);}
    if(xi>0.2) dB(pts[1],pts[2],xi<0.75,xi,4,0);
    dB(pts[0],pts[4],xi<0.75,Math.min(1,0.18+xi*0.95));
    dB(pts[3],pts[5],xi<0.75,Math.min(1,0.18+xi*0.95));
    pts.forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,14,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.8;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 11px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.textAlign='center';ctxTs.fillText('[4+2] 6π 芳香性环状过渡态 ‡（协同闭环）',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：4π 顺式丁二烯与 2π 乙烯同面逼近':(xi>0.65?'产物阶段：两条新 σ 键形成，环己烯关环完成':'过渡态峰值：6 个 π 电子在六元环内离域，符合芳香性过渡态');
  }else if(rxn==='sear'){
    const bx=cx-48, r=44, nx=bx+r+95-xi*58, ny=cy-28+xi*10, hx=bx+r+34+xi*66, hy=cy+24+xi*26;
    const ring=[]; for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3; ring.push({e:i===1?'C⁺':'C',x:bx+r*Math.cos(a),y:cy+r*Math.sin(a),c:i===1?'#ffd60a':'#94a3b8'});}
    ring.forEach((p,i)=>{const q=ring[(i+1)%6];ctxTs.strokeStyle='#cbd5e1';ctxTs.lineWidth=2.2;ctxTs.beginPath();ctxTs.moveTo(p.x,p.y);ctxTs.lineTo(q.x,q.y);ctxTs.stroke();});
    const aromAlpha=Math.max(0.25,Math.abs(xi-0.5)*2);
    ctxTs.save();ctxTs.globalAlpha=aromAlpha;ctxTs.strokeStyle='#58a6ff';ctxTs.lineWidth=2;ctxTs.setLineDash([4,4]);ctxTs.beginPath();ctxTs.arc(bx,cy,r*0.58,0,Math.PI*2);ctxTs.stroke();ctxTs.restore();
    const atk=ring[1], nPt={e:'NO₂',x:nx,y:ny,c:'#58a6ff'}, hPt={e:'H',x:hx,y:hy,c:'#e6edf3'};
    const dB=(p,q,dash,a)=>{ctxTs.save();ctxTs.globalAlpha=a;ctxTs.strokeStyle=dash?'#ffd60a':'#cbd5e1';ctxTs.lineWidth=2.3;if(dash)ctxTs.setLineDash([5,4]);ctxTs.beginPath();ctxTs.moveTo(p.x,p.y);ctxTs.lineTo(q.x,q.y);ctxTs.stroke();ctxTs.restore();};
    dB(atk,nPt,xi<0.7,Math.min(1,0.2+xi*0.9));
    dB(atk,hPt,xi>0.35,Math.min(1,1.15-xi*0.95));
    [...ring,nPt,hPt].forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,13,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.7;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 11px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.textAlign='center';ctxTs.fillText('[C₆H₆···NO₂]⁺ ‡ Wheland σ-络合物过渡态',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：亲电试剂 NO₂⁺ 进攻苯环富电子 π 体系':(xi>0.65?'产物阶段：脱除质子 H⁺，芳环恢复 6π 芳香性，生成硝基苯':'过渡态峰值：亲电碳变为 sp³ 杂化，形成缺电子 Wheland σ-络合物');
  }else if(rxn==='claisen'){
    const pts=[{e:'O4',x:cx-46,y:cy-42,c:'#ff453a'},{e:'C5',x:cx+24,y:cy-48,c:'#94a3b8'},{e:'C6',x:cx+78,y:cy-8,c:'#94a3b8'},{e:'C1',x:cx+44,y:cy+46,c:'#94a3b8'},{e:'C2',x:cx-28,y:cy+46,c:'#94a3b8'},{e:'C3',x:cx-76,y:cy+2,c:'#94a3b8'}];
    const dB=(p,q,dash,a,ox=0,oy=0)=>{ctxTs.save();ctxTs.globalAlpha=a;ctxTs.strokeStyle=dash?'#ffd60a':'#cbd5e1';ctxTs.lineWidth=2.3;if(dash)ctxTs.setLineDash([5,4]);ctxTs.beginPath();ctxTs.moveTo(p.x+ox,p.y+oy);ctxTs.lineTo(q.x+ox,q.y+oy);ctxTs.stroke();ctxTs.restore();};
    dB(pts[0],pts[1],false,1); dB(pts[1],pts[2],false,1); dB(pts[3],pts[4],false,1); dB(pts[4],pts[5],false,1);
    if(xi<0.85){dB(pts[1],pts[2],false,1-xi,-3,4); dB(pts[3],pts[4],false,1-xi,0,-5);}
    if(xi>0.15){dB(pts[0],pts[1],xi<0.7,xi,0,5); dB(pts[4],pts[5],xi<0.7,xi,4,-3);}
    dB(pts[2],pts[3],xi<0.75,Math.min(1,0.2+xi*0.9));
    dB(pts[0],pts[5],xi>0.25,Math.min(1,1.1-xi*0.9));
    pts.forEach(p=>{ctxTs.beginPath();ctxTs.arc(p.x,p.y,14,0,Math.PI*2);ctxTs.fillStyle='#161b22';ctxTs.fill();ctxTs.strokeStyle=p.c;ctxTs.lineWidth=1.8;ctxTs.stroke();ctxTs.fillStyle=p.c;ctxTs.font='bold 11px sans-serif';ctxTs.textAlign='center';ctxTs.textBaseline='middle';ctxTs.fillText(p.e,p.x,p.y);});
    if(xi>0.38&&xi<0.62){ctxTs.fillStyle='#ffd60a';ctxTs.font='bold 13px sans-serif';ctxTs.textAlign='center';ctxTs.fillText('Claisen [3,3]-σ 椅式六元环过渡态 ‡',cx,24);}
    document.getElementById('tsDesc').textContent=xi<0.35?'反应物阶段：烯丙基乙烯基醚折叠为椅式构象':(xi>0.65?'产物阶段：C1-C6 成键完成，O4=C5 形成羰基双键':'过渡态峰值：C1-C6 形成与 O4-C3 断裂经 6 电子协同重排同步发生');
  }

  // 反应势能剖面曲线
  ctxE.clearRect(0,0,cvE.width,cvE.height);
  const E = x => Math.exp(-Math.pow((x-0.5)/0.18,2))*62 + (1-x)*12;
  ctxE.beginPath();
  for(let i=0;i<=80;i++){const x=i/80, px=24+x*402, py=86-E(x); if(i===0)ctxE.moveTo(px,py);else ctxE.lineTo(px,py);}
  ctxE.strokeStyle='#58a6ff'; ctxE.lineWidth=2.2; ctxE.stroke();
  const curX=24+xi*402, curY=86-E(xi);
  ctxE.beginPath(); ctxE.arc(curX,curY,5.5,0,Math.PI*2); ctxE.fillStyle='#ff453a'; ctxE.fill();
  ctxE.fillStyle='#8b949e'; ctxE.font='10px sans-serif'; ctxE.fillText('反应物',18,96); ctxE.fillText('过渡态 Ea‡',200,14); ctxE.fillText('产物',410,96);
}
initMd(); drawTs(); stepMd();
</script></body></html>`;
  return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html });
}

export default async function (ctx) {
  if (ctx && ctx.request) return handleHttpRequest(ctx);

  const env = ctx.env || {};
  const family = (ctx.widgetFamily || 'systemMedium').toLowerCase();
  const isSmall = family.includes('small');
  const isLarge = family.includes('large');
  const isLock = family.startsWith('accessory');
  const glassMode = String(env.WIDGET_STYLE || 'glass').trim().toLowerCase() !== 'classic';
  const mode = String(env.MODE || 'all').trim().toLowerCase();
  const refreshMin = Math.max(1, Math.min(1440, parseInt(env.REFRESH_MINUTES || '5', 10) || 5));
  const refreshAfter = new Date(Date.now() + refreshMin * 60000).toISOString();

  const pool = mode === 'all' ? CASES : CASES.filter(c => c.kind === mode);
  const list = pool.length ? pool : CASES;
  const slot = Math.floor(Date.now() / (refreshMin * 60000));
  const item = list[slot % list.length];
  const isTs = item.kind === 'ts';
  const accent = isTs ? '#FF9F0A' : '#30D158';
  const mdUrl = 'https://example.com/md/?tab=md';
  const tsUrl = 'https://example.com/md/?tab=ts';
  const targetUrl = isTs ? tsUrl : mdUrl;

  const C = glassMode
    ? { bg: undefined, card: { light: '#FFFFFFB8', dark: '#1C1C1EB8' }, text: { light: '#111827', dark: '#F3F4F6' }, sub: { light: '#4B5563', dark: '#9CA3AF' }, bond: '#94A3B8' }
    : { bg: { type: 'linear', colors: ['#0D1117', '#161B22'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }, card: '#21262D', text: '#E6EDF3', sub: '#8B949E', bond: '#CBD5E1' };
  const rootBg = C.bg ? { backgroundGradient: C.bg } : {};

  if (isLock) {
    return { type: 'widget', refreshAfter, children: [{ type: 'text', text: `${item.title} · ${item.energy}`, font: { size: 'caption1', weight: 'semibold' }, maxLines: 1, minScale: 0.7 }] };
  }

  if (isSmall) {
    const svg = caseSvg(item, 130, 68, C.bond);
    return {
      type: 'widget', padding: 11, gap: 3, ...rootBg, refreshAfter, url: targetUrl,
      children: [
        { type: 'text', text: isTs ? '⚡ 反应过渡态' : '🧪 非键相互作用', font: { size: 9, weight: 'bold' }, textColor: accent },
        { type: 'text', text: item.title, font: { size: 12, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
        { type: 'image', src: svg, width: 130, height: 68 },
        { type: 'text', text: item.energy, font: { size: 8.5 }, textColor: C.sub, maxLines: 1, minScale: 0.7 },
      ],
    };
  }

  const mkPill = (txt, col, url) => ({
    type: 'stack', direction: 'row', alignItems: 'center', justifyContent: 'center',
    padding: [4, 9], borderRadius: 8, backgroundColor: C.card, url,
    children: [{ type: 'text', text: txt, font: { size: 9, weight: 'bold' }, textColor: col, maxLines: 1 }],
  });

  if (isLarge) {
    const svg = caseSvg(item, 290, 146, C.bond);
    return {
      type: 'widget', padding: 16, gap: 7, ...rootBg, refreshAfter, url: targetUrl,
      children: [
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
          children: [
            { type: 'text', text: item.title, font: { size: 16, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
            { type: 'spacer' },
            { type: 'text', text: isTs ? '过渡态' : '非键作用', font: { size: 10, weight: 'bold' }, textColor: accent },
          ],
        },
        {
          type: 'stack', alignItems: 'center', justifyContent: 'center', padding: [6, 8], borderRadius: 14, backgroundColor: C.card,
          children: [{ type: 'image', src: svg, width: 290, height: 146 }],
        },
        {
          type: 'stack', direction: 'column', gap: 3, padding: [9, 12], borderRadius: 12, backgroundColor: C.card, flex: 1,
          children: [
            { type: 'text', text: item.sub, font: { size: 11, weight: 'bold' }, textColor: accent, maxLines: 1, minScale: 0.75 },
            { type: 'text', text: item.energy, font: { size: 10, weight: 'medium' }, textColor: C.text, maxLines: 1, minScale: 0.75 },
            { type: 'text', text: item.note, font: { size: 10 }, textColor: C.sub, maxLines: 3 },
          ],
        },
        {
          type: 'stack', direction: 'row', alignItems: 'center', gap: 6,
          children: [
            { type: 'text', text: `每 ${refreshMin} 分钟切换`, font: { size: 9 }, textColor: C.sub },
            { type: 'spacer' },
            mkPill('非键沙盒 🧪', '#30D158', mdUrl),
            mkPill('过渡态演示 ⚡', '#FF9F0A', tsUrl),
          ],
        },
      ],
    };
  }

  // systemMedium
  const svg = caseSvg(item, 134, 92, C.bond);
  return {
    type: 'widget', padding: [11, 13], gap: 5, ...rootBg, refreshAfter, url: targetUrl,
    children: [
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 5,
        children: [
          { type: 'text', text: item.title, font: { size: 13, weight: 'heavy' }, textColor: C.text, maxLines: 1, minScale: 0.7 },
          { type: 'spacer' },
          { type: 'text', text: isTs ? '过渡态' : '非键作用', font: { size: 9, weight: 'bold' }, textColor: accent },
        ],
      },
      {
        type: 'stack', direction: 'row', alignItems: 'center', gap: 8, padding: [7, 10], borderRadius: 12, backgroundColor: C.card, flex: 1,
        children: [
          {
            type: 'stack', direction: 'column', gap: 2.5, flex: 1,
            children: [
              { type: 'text', text: item.sub, font: { size: 9.5, weight: 'bold' }, textColor: accent, maxLines: 2 },
              { type: 'text', text: item.energy, font: { size: 9, weight: 'medium' }, textColor: C.text, maxLines: 1, minScale: 0.72 },
              { type: 'text', text: item.note, font: { size: 9 }, textColor: C.sub, maxLines: 3 },
            ],
          },
          { type: 'image', src: svg, width: 134, height: 92 },
        ],
      },
    ],
  };
}
