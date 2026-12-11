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

const BOND_LEN_TBL = {
  'C-C:1': 1.54, 'C-C:2': 1.34, 'C-C:3': 1.20,
  'C-O:1': 1.43, 'C-O:2': 1.23,
  'C-N:1': 1.47, 'C-N:2': 1.29, 'C-N:3': 1.16,
  'C-S:1': 1.82, 'C-S:2': 1.61,
  'C-F:1': 1.35, 'C-Cl:1': 1.77, 'C-Br:1': 1.94, 'C-I:1': 2.14,
  'N-O:1': 1.40, 'N-O:2': 1.21, 'N-N:1': 1.45, 'N-N:2': 1.25,
  'O-O:1': 1.48, 'C-P:1': 1.84, 'O-P:1': 1.63, 'O-P:2': 1.50, 'O-S:2': 1.49,
};

function getBondLen(e1, e2, ord = 1) {
  const pair = [e1, e2].sort().join('-');
  return BOND_LEN_TBL[`${pair}:${ord}`] || BOND_LEN_TBL[`${pair}:1`] || null;
}

function summarizeBondLengths(mol) {
  const atoms = mol.a || [], bonds = mol.b || [];
  const map = new Map();
  for (const [i, j, ord] of bonds) {
    const a1 = atoms[i]?.[0], a2 = atoms[j]?.[0];
    if (!a1 || !a2) continue;
    const v = getBondLen(a1, a2, ord || 1);
    if (!v) continue;
    const sym = ord === 2 ? '=' : (ord === 3 ? '≡' : '−');
    const lbl = [a1, a2].sort().join(sym);
    if (!map.has(lbl)) map.set(lbl, `${lbl} ${v}Å`);
  }
  return Array.from(map.values()).slice(0, 4).join(' · ');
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

  const sharedOrbJs = `
const EN={C:2.55,H:2.20,N:3.04,O:3.44,S:2.58,P:2.19,F:3.98,Cl:3.16,Br:2.96,I:2.66};
const BLEN=${JSON.stringify(BOND_LEN_TBL)};
function bLen(e1,e2,o){const k=[e1,e2].sort().join('-');return BLEN[k+':'+(o||1)]||BLEN[k+':1']||null;}
function analyzeAtom(atoms, bonds, idx){
  const a=atoms[idx], conns=[];
  let maxOrd=1, sumOrd=0;
  bonds.forEach(b=>{
    const o=b.o||1;
    if(b.a===idx){conns.push({to:b.b,o});maxOrd=Math.max(maxOrd,o);sumOrd+=o;}
    else if(b.b===idx){conns.push({to:b.a,o});maxOrd=Math.max(maxOrd,o);sumOrd+=o;}
  });
  const dblCnt=conns.filter(c=>c.o===2).length;
  let hyb='sp³', desc='四面体构型';
  if(a.e==='C'){
    if(maxOrd===3||dblCnt>=2){hyb='sp';desc='直线构型 · 2σ + 2π 键';}
    else if(maxOrd===2){hyb='sp²';desc='平面三角 · 3σ + 1π 键';}
    else{hyb='sp³';desc='正四面体 · 4σ 键';}
  }else if(a.e==='N'){
    if(maxOrd===3){hyb='sp';desc='1σ + 2π + 1对孤对电子';}
    else if(maxOrd===2){hyb='sp²';desc='2σ + 1π + 1对孤对电子';}
    else{hyb='sp³';desc='三角锥 · 3σ + 1对孤对电子';}
  }else if(a.e==='O'||a.e==='S'){
    if(maxOrd===2){hyb='sp²';desc='1σ + 1π + 2对孤对电子';}
    else{hyb='sp³';desc='V型 · 2σ + 2对孤对电子';}
  }else{
    hyb='sp³';desc='端基卤素 · 1σ + 3对孤对电子';
  }
  const dirs=conns.map(c=>{
    const nb=atoms[c.to];
    return {ang:Math.atan2(nb.y-a.y,nb.x-a.x), o:c.o, e:nb.e, enDiff:(EN[nb.e]||2.5)-(EN[a.e]||2.5)};
  });
  return {el:a.e, hyb, desc, dirs, sumOrd, en:(EN[a.e]||2.5)};
}
function renderOrbitalCloud(canvasId, infoId, atoms, bonds, selInput){
  const cv=document.getElementById(canvasId), box=document.getElementById(infoId);
  const selList=(Array.isArray(selInput)?selInput:[selInput]).filter(i=>i>=0&&atoms[i]);
  if(!cv||!box||!selList.length)return;
  if(selList.length===1){
    const idx=selList[0], st=analyzeAtom(atoms, bonds, idx);
    box.style.display='block';
    const c=cv.getContext('2d'), W=cv.width, H=cv.height;
    const gw=140, gh=96, off=document.createElement('canvas');
    off.width=gw; off.height=gh;
    const octx=off.getContext('2d'), img=octx.createImageData(gw,gh), d=img.data;

    let avgX=0, avgY=0;
    st.dirs.forEach(dr=>{avgX+=Math.cos(dr.ang); avgY+=Math.sin(dr.ang);});
    const baseBack=st.dirs.length?Math.atan2(-avgY,-avgX):0;
    const loneDirs=[];
    if(st.el==='N' && st.dirs.length<=3) loneDirs.push(baseBack);
    if((st.el==='O'||st.el==='S') && st.dirs.length<=2){
      loneDirs.push(baseBack-0.5, baseBack+0.5);
    }
    const hasPi=st.dirs.some(dr=>dr.o>=2);
    const piAng=hasPi?st.dirs.find(dr=>dr.o>=2).ang+Math.PI/2:Math.PI/2;

    for(let py=0;py<gh;py++){
      for(let px=0;px<gw;px++){
        const x=((px+0.5)/gw-0.5)*2.5, y=((py+0.5)/gh-0.5)*1.75;
        const r2=x*x+y*y;
        let rho=0.85*Math.exp(-4.2*r2);
        for(const dr of st.dirs){
          const shift=0.52+Math.max(-0.14,Math.min(0.18,dr.enDiff*0.1));
          const bx=shift*Math.cos(dr.ang), by=shift*Math.sin(dr.ang);
          const dx=x-bx, dy=y-by;
          rho+=0.75*Math.exp(-5.0*(dx*dx+dy*dy));
        }
        for(const la of loneDirs){
          const bx=0.46*Math.cos(la), by=0.46*Math.sin(la);
          const dx=x-bx, dy=y-by;
          rho+=0.85*Math.exp(-6.0*(dx*dx+dy*dy));
        }
        let psiPi=0;
        if(hasPi){
          const ux=Math.cos(piAng), uy=Math.sin(piAng);
          psiPi=(x*ux+y*uy)*Math.exp(-3.8*r2)*2.2;
        }
        const p=(py*gw+px)*4;
        const dens=Math.min(1, rho*0.85);
        if(hasPi && Math.abs(psiPi)>0.16){
          const a=Math.min(235, Math.round(Math.abs(psiPi)*230));
          if(psiPi>=0){d[p]=88;d[p+1]=166;d[p+2]=255;d[p+3]=a;}
          else{d[p]=255;d[p+1]=69;d[p+2]=58;d[p+3]=a;}
        }else if(dens>0.07){
          d[p]=Math.round(35+dens*215); d[p+1]=Math.round(180+dens*55); d[p+2]=Math.round(220-dens*120); d[p+3]=Math.round(dens*215);
        }
      }
    }
    octx.putImageData(img,0,0);
    c.clearRect(0,0,W,H); c.imageSmoothingEnabled=true; c.drawImage(off,0,0,W,H);

    const cx=W/2, cy=H/2, sc=W/2.5;
    c.strokeStyle='rgba(255,255,255,0.45)'; c.lineWidth=1.5;
    const blNotes=[];
    st.dirs.forEach(dr=>{
      const tx=cx+Math.cos(dr.ang)*sc*0.88, ty=cy+Math.sin(dr.ang)*sc*0.88;
      c.beginPath(); c.moveTo(cx,cy); c.lineTo(tx,ty); c.stroke();
      const lv=bLen(st.el,dr.e,dr.o);
      if(lv){
        const mx=cx+Math.cos(dr.ang)*sc*0.46, my=cy+Math.sin(dr.ang)*sc*0.46;
        c.fillStyle='#ffd60a'; c.font='bold 9.5px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
        c.fillText(lv+'Å', mx, my-7);
        const sym=dr.o===2?'=':(dr.o===3?'≡':'−');
        blNotes.push(st.el+sym+dr.e+' '+lv+'Å');
      }
      c.fillStyle='#cbd5e1'; c.font='bold 11px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
      c.fillText(dr.e, tx+Math.cos(dr.ang)*11, ty+Math.sin(dr.ang)*11);
    });
    loneDirs.forEach(la=>{
      const tx=cx+Math.cos(la)*sc*0.58, ty=cy+Math.sin(la)*sc*0.58;
      c.fillStyle='#ffd60a'; c.font='bold 10px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
      c.fillText('孤对', tx, ty);
    });
    c.beginPath(); c.arc(cx,cy,13,0,Math.PI*2); c.fillStyle='#0d1117dd'; c.fill();
    c.strokeStyle='#58a6ff'; c.lineWidth=1.6; c.stroke();
    c.fillStyle='#ffffff'; c.font='bold 13px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    c.fillText(st.el, cx, cy);
    const blLine=blNotes.length?('<br><b>邻接键长：</b>'+Array.from(new Set(blNotes)).join(' · ')):'';
    document.getElementById(infoId+'Txt').innerHTML='<b>选中原子：</b>'+st.el+'（#'+(idx+1)+'） · <b>杂化：</b><span style="color:#58a6ff">'+st.hyb+'</span><br><b>成键与轨道：</b>'+st.desc+' · 电负性 '+st.en+blLine+'<br><span style="color:#8b949e;font-size:11px">继续点其他原子可多选拼成官能团（再点已选原子可取消）</span>';
    return;
  }

  // 多原子（官能团 / 共轭体系）联合高斯电子云叠加
  box.style.display='block';
  const c=cv.getContext('2d'), W=cv.width, H=cv.height;
  const selSet=new Set(selList);
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  selList.forEach(i=>{const a=atoms[i];if(a.x<minX)minX=a.x;if(a.x>maxX)maxX=a.x;if(a.y<minY)minY=a.y;if(a.y>maxY)maxY=a.y;});
  const pad=34, spanX=Math.max(20,maxX-minX), spanY=Math.max(20,maxY-minY);
  const sc=Math.min((W-pad*2)/spanX,(H-pad*2)/spanY);
  const ox=(W-spanX*sc)/2-minX*sc, oy=(H-spanY*sc)/2-minY*sc;
  const pts=selList.map(i=>({i, e:atoms[i].e, x:ox+atoms[i].x*sc, y:oy+atoms[i].y*sc, en:EN[atoms[i].e]||2.55, st:analyzeAtom(atoms,bonds,i)}));
  const ptByIdx={}; pts.forEach(p=>ptByIdx[p.i]=p);

  const gw=150, gh=96, off=document.createElement('canvas');
  off.width=gw; off.height=gh;
  const octx=off.getContext('2d'), img=octx.createImageData(gw,gh), d=img.data;
  const sig2=Math.max(180, Math.min(700, (sc*22)*(sc*22) || 360));
  const piPairs=[];
  bonds.forEach(b=>{if(selSet.has(b.a)&&selSet.has(b.b)&&(b.o||1)>=2) piPairs.push([ptByIdx[b.a],ptByIdx[b.b]]);});

  for(let py=0;py<gh;py++){
    for(let px=0;px<gw;px++){
      const wx=((px+0.5)/gw)*W, wy=((py+0.5)/gh)*H;
      let rho=0, piVal=0;
      for(const pt of pts){
        const dx=wx-pt.x, dy=wy-pt.y, r2=dx*dx+dy*dy;
        const w=(pt.en/2.55)*0.9;
        rho+=w*Math.exp(-r2/sig2);
      }
      for(const [p1,p2] of piPairs){
        const mx=(p1.x+p2.x)/2, my=(p1.y+p2.y)/2, dx=p2.x-p1.x, dy=p2.y-p1.y, l=Math.hypot(dx,dy)||1;
        const nx=-dy/l, ny=dx/l;
        const u=(wx-mx)*(dx/l)+(wy-my)*(dy/l), v=(wx-mx)*nx+(wy-my)*ny;
        piVal+=(v/18)*Math.exp(-(u*u/(l*l*0.45)+v*v/260));
      }
      const p=(py*gw+px)*4, dens=Math.min(1, rho*0.85);
      if(piPairs.length && Math.abs(piVal)>0.16){
        const a=Math.min(220, Math.round(Math.abs(piVal)*220));
        if(piVal>=0){d[p]=88;d[p+1]=166;d[p+2]=255;d[p+3]=a;}
        else{d[p]=255;d[p+1]=69;d[p+2]=58;d[p+3]=a;}
      }else if(dens>0.06){
        // 低电负性偏青蓝，高电负性富电子区偏暖橙红
        d[p]=Math.round(40+dens*215); d[p+1]=Math.round(160+dens*50-Math.max(0,dens-0.65)*180); d[p+2]=Math.round(230-dens*180); d[p+3]=Math.round(dens*225);
      }
    }
  }
  octx.putImageData(img,0,0);
  c.clearRect(0,0,W,H); c.imageSmoothingEnabled=true; c.drawImage(off,0,0,W,H);

  // 叠加所选官能团骨架
  const grpLens=[];
  bonds.forEach(b=>{
    if(!selSet.has(b.a)||!selSet.has(b.b))return;
    const p=ptByIdx[b.a], q=ptByIdx[b.b], dx=q.x-p.x, dy=q.y-p.y, l=Math.hypot(dx,dy)||1, nx=-dy/l*3, ny=dx/l*3;
    c.strokeStyle='rgba(255,255,255,0.75)'; c.lineWidth=1.8;
    const dl=(ox1,oy1)=>{c.beginPath();c.moveTo(p.x+ox1,p.y+oy1);c.lineTo(q.x+ox1,q.y+oy1);c.stroke();};
    if((b.o||1)===2){dl(nx,ny);dl(-nx,-ny);} else if((b.o||1)===3){dl(0,0);dl(nx*1.3,ny*1.3);dl(-nx*1.3,-ny*1.3);} else dl(0,0);
    const lv=bLen(p.e,q.e,b.o||1);
    if(lv){
      c.fillStyle='#ffd60a'; c.font='bold 9px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
      c.fillText(lv+'Å', (p.x+q.x)/2, (p.y+q.y)/2-7);
      const sym=(b.o||1)===2?'=':((b.o||1)===3?'≡':'−');
      grpLens.push([p.e,q.e].sort().join(sym)+' '+lv+'Å');
    }
  });
  pts.forEach(pt=>{
    c.beginPath(); c.arc(pt.x,pt.y,10,0,Math.PI*2); c.fillStyle='#0d1117cc'; c.fill();
    c.strokeStyle='#58a6ff'; c.lineWidth=1.2; c.stroke();
    c.fillStyle='#ffffff'; c.font='bold 11px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    c.fillText(pt.e, pt.x, pt.y);
  });
  const summary=pts.map(pt=>pt.e+'('+pt.st.hyb+')').join(' · ');
  const glLine=grpLens.length?('<br><b>组内键长：</b>'+Array.from(new Set(grpLens)).slice(0,4).join(' · ')):'';
  document.getElementById(infoId+'Txt').innerHTML='<b>已选 '+pts.length+' 原子官能团联合电子云：</b><span style="color:#58a6ff">'+summary+'</span>'+glLine+'<br><span style="color:#8b949e;font-size:11px">暖黄/红为高电负性富电子区，青蓝为骨架电子分布'+(piPairs.length?'；蓝/红波瓣为共轭 π 轨道相位':'')+'</span>';
}
`;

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
  canvas{width:100%;background:#161b22;border:1px solid #30363d;border-radius:16px;touch-action:none;display:block}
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
    <button id="inspectBtn" onclick="toggleInspect()">🔍 多选看官能团</button>
    <button onclick="inspectAll()">全选电子云</button>
    <button onclick="randMol()">🎲 随机生成</button>
    <button onclick="clearAll()">清空</button>
  </div>
  <canvas id="cv" width="480" height="270" style="height:270px"></canvas>
  <div class="info" id="info">点击画布放原子；先点一个原子再点另一个原子连键</div>
  <div class="info" id="orbBox" style="display:none">
    <canvas id="orbCv" width="420" height="210" style="height:175px;margin-bottom:8px;background:#0d1117"></canvas>
    <div id="orbBoxTxt"></div>
  </div>
</div>
<script>
${sharedOrbJs}
const VAL={C:4,N:3,O:2,S:2,F:1,Cl:1}, MASS={C:12.011,H:1.008,N:14.007,O:15.999,S:32.06,F:18.998,Cl:35.45}, COL={C:'#e6edf3',N:'#58a6ff',O:'#ff453a',S:'#ff9f0a',F:'#30d158',Cl:'#30d158'};
let curE='C', order=1, sel=-1, inspectMode=false, inspectList=[], atoms=[], bonds=[];
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
document.getElementById('elems').onclick=e=>{if(e.target.dataset.e){curE=e.target.dataset.e;inspectMode=false;document.getElementById('inspectBtn').classList.remove('act');document.querySelectorAll('#elems button').forEach(b=>b.classList.toggle('act',b.dataset.e===curE));}};
function setOrder(o){order=o;inspectMode=false;document.getElementById('inspectBtn').classList.remove('act');[1,2,3].forEach(i=>document.getElementById('b'+i).classList.toggle('act',i===o));}
function toggleInspect(){inspectMode=!inspectMode;document.getElementById('inspectBtn').classList.toggle('act',inspectMode);sel=-1;draw();}
function inspectAll(){if(!atoms.length)return;inspectMode=true;document.getElementById('inspectBtn').classList.add('act');inspectList=atoms.map((_,i)=>i);draw();renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);}
function clearAll(){atoms=[];bonds=[];sel=-1;inspectList=[];document.getElementById('orbBox').style.display='none';draw();}
function randMol(){
  atoms=[];bonds=[];sel=-1;inspectList=[];
  const n=3+Math.floor(Math.random()*5);
  let x=100,y=135;
  for(let i=0;i<n;i++){
    const pool=i===n-1?['C','O','N','Cl']:['C','C','C','N','O'];
    const e=pool[Math.floor(Math.random()*pool.length)];
    atoms.push({e,x:x+i*56,y:y+(i%2? -24:24)});
    if(i>0) bonds.push({a:i-1,b:i,o:(e==='O'&&i===n-1&&Math.random()>0.4)?2:1});
  }
  if(atoms.length) inspectList=[atoms.length-1];
  draw();
  if(inspectList.length) renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);
}
cv.onclick=ev=>{
  const r=cv.getBoundingClientRect(), x=(ev.clientX-r.left)*(cv.width/r.width), y=(ev.clientY-r.top)*(cv.height/r.height);
  const hit=atoms.findIndex(a=>Math.hypot(a.x-x,a.y-y)<22);
  if(inspectMode){
    if(hit>=0){
      const p=inspectList.indexOf(hit);
      if(p>=0) inspectList.splice(p,1); else inspectList.push(hit);
      draw();
      if(inspectList.length) renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);
      else document.getElementById('orbBox').style.display='none';
    }
    return;
  }
  if(hit>=0){
    if(sel===-1){sel=hit;inspectList=[hit];renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);}
    else if(sel===hit){sel=-1;}
    else{
      const ex=bonds.find(b=>(b.a===sel&&b.b===hit)||(b.a===hit&&b.b===sel));
      if(ex) ex.o=order; else bonds.push({a:sel,b:hit,o:order});
      inspectList=[hit]; sel=-1; renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);
    }
  }else{
    atoms.push({e:curE,x,y});
    const ni=atoms.length-1;
    if(sel>=0){bonds.push({a:sel,b:ni,o:order});sel=-1;}
    inspectList=[ni]; renderOrbitalCloud('orbCv','orbBox',atoms,bonds,inspectList);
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
    if(i===sel||inspectList.includes(i)){ctx.strokeStyle=inspectList.includes(i)?'#30d158':'#58a6ff';ctx.lineWidth=2;ctx.stroke();}
    ctx.fillStyle=COL[a.e]; ctx.font='bold 14px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(a.e+(h>0?(h===1?'H':'H'+h):''),a.x,a.y);
  });
  if(hTot>0) counts.H=hTot;
  const orderKeys=['C','H',...Object.keys(counts).filter(k=>k!=='C'&&k!=='H').sort()];
  const formula=orderKeys.filter(k=>counts[k]).map(k=>k+(counts[k]>1?counts[k]:'')).join('');
  const mw=Object.entries(counts).reduce((s,[k,v])=>s+(MASS[k]||0)*v,0);
  document.getElementById('info').innerHTML=atoms.length?('<b>分子式：</b>'+(formula||'—')+'<br><b>计算分子量：</b>'+mw.toFixed(2)+' g/mol<br><span class="sub">'+(inspectMode?'当前为「🔍 查看轨道」模式：点任意原子查看杂化与电子云':'提示：点击原子即可查看下方电子云，再点另一原子连键')+'</span>'):'点击画布放置第一个原子，或点「🎲 随机生成」';
}
randMol();
</script></body></html>`;
    return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: builderHtml });
  }

  const list = await loadMolecules(ctx);
  const mol = pickMolecule(list, ctx.env, 5, true);
  if (!mol) {
    return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<h3>分子库为空</h3>' });
  }
  const molAtoms = (mol.a || []).map(([e, x, y]) => ({ e, x, y: -y }));
  const molBonds = (mol.b || []).map(([a, b, o]) => ({ a, b, o }));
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
  canvas{width:100%;background:#0d1117;border:1px solid #21262d;border-radius:14px;display:block;margin-bottom:10px;touch-action:none}
  .kv{font-size:13px;line-height:1.65;color:#cbd5e1}
  .orb{margin-top:12px;background:#0d1117;border:1px solid #21262d;border-radius:14px;padding:12px;font-size:12.5px;line-height:1.6}
  .btns{display:flex;gap:10px;margin-top:14px}
  .btn{flex:1;text-align:center;text-decoration:none;padding:11px 0;border-radius:12px;font-weight:700;font-size:14px;background:#21262d;color:#e6edf3;border:1px solid #30363d}
  .pri{background:#1f6feb33;color:#58a6ff;border-color:#58a6ff55}
</style></head><body><div class="wrap"><div class="card">
  <span class="tag">${esc(mol.cat)}</span>
  <div class="title">${esc(mol.zh)} <span style="font-size:16px;color:#8b949e">${esc(mol.en)}</span></div>
  <div class="sub">${esc(fmtFormula(mol.f))} · ${esc(mol.mw)} g/mol · <span style="color:#58a6ff">点选单个或多个原子组成官能团</span></div>
  <canvas id="molCv" width="420" height="240" style="height:210px"></canvas>
  <div style="display:flex;gap:8px;margin-bottom:10px">
    <button style="flex:1;background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:6px;font-size:12px;font-weight:700" onclick="selectAllAtoms()">全选整分子电子云</button>
    <button style="flex:1;background:#21262d;color:#8b949e;border:1px solid #30363d;border-radius:8px;padding:6px;font-size:12px;font-weight:700" onclick="clearSelAtoms()">清空重选</button>
  </div>
  <div class="kv">
    <b>官能团：</b>${esc(mol.grp)}<br>
    ${summarizeBondLengths(mol) ? `<b>典型键长：</b>${esc(summarizeBondLengths(mol))}<br>` : ''}
    <b>物化参数：</b>XLogP ${mol.logp ?? '—'} · TPSA ${mol.tpsa ?? '—'} Å² · ${esc(mol.bp)}<br>
    <b>简介：</b>${esc(mol.note)}
  </div>
  <div class="orb" id="orbBox" style="display:none">
    <canvas id="orbCv" width="400" height="200" style="height:170px;margin-bottom:8px;border:none"></canvas>
    <div id="orbBoxTxt"></div>
  </div>
  <div class="btns">
    <a class="btn pri" href="http://example.com/molecule/random">🎲 随机下一个</a>
    <a class="btn" href="http://example.com/molecule/builder">🧪 手捏分子</a>
  </div>
</div></div>
<script>
${sharedOrbJs}
const ATOMS=${JSON.stringify(molAtoms)}, BONDS=${JSON.stringify(molBonds)};
const COL={C:'#94a3b8',N:'#58a6ff',O:'#ff453a',S:'#ff9f0a',P:'#bf5af2',F:'#30d158',Cl:'#30d158',Br:'#30d158',I:'#30d158'};
const cv=document.getElementById('molCv'), ctx=cv.getContext('2d');
let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
ATOMS.forEach(a=>{if(a.x<minX)minX=a.x;if(a.x>maxX)maxX=a.x;if(a.y<minY)minY=a.y;if(a.y>maxY)maxY=a.y;});
const pad=30, sc=Math.min((cv.width-pad*2)/Math.max(0.5,maxX-minX),(cv.height-pad*2)/Math.max(0.5,maxY-minY));
const ox=(cv.width-(maxX-minX)*sc)/2-minX*sc, oy=(cv.height-(maxY-minY)*sc)/2-minY*sc;
const pts=ATOMS.map(a=>({e:a.e,x:ox+a.x*sc,y:oy+a.y*sc}));
let firstIdx=ATOMS.findIndex(a=>a.e!=='C'); if(firstIdx<0) firstIdx=0;
let selList=[firstIdx];
function drawMol(){
  const selSet=new Set(selList);
  ctx.clearRect(0,0,cv.width,cv.height);
  BONDS.forEach(b=>{
    const p=pts[b.a], q=pts[b.b], dx=q.x-p.x, dy=q.y-p.y, l=Math.hypot(dx,dy)||1, nx=-dy/l*3.2, ny=dx/l*3.2;
    ctx.strokeStyle=(selSet.has(b.a)&&selSet.has(b.b))?'#58a6ff':'#cbd5e1'; ctx.lineWidth=(selSet.has(b.a)&&selSet.has(b.b))?2.6:2;
    const dl=(px,py)=>{ctx.beginPath();ctx.moveTo(p.x+px,p.y+py);ctx.lineTo(q.x+px,q.y+py);ctx.stroke();};
    if(b.o===2){dl(nx,ny);dl(-nx,-ny);} else if(b.o===3){dl(0,0);dl(nx*1.3,ny*1.3);dl(-nx*1.3,-ny*1.3);} else dl(0,0);
  });
  pts.forEach((p,i)=>{
    const isSel=selSet.has(i);
    if(isSel){ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fillStyle='#1f6feb44';ctx.fill();ctx.strokeStyle='#58a6ff';ctx.lineWidth=1.8;ctx.stroke();}
    if(p.e!=='C'){
      ctx.beginPath();ctx.arc(p.x,p.y,9,0,Math.PI*2);ctx.fillStyle='#0d1117';ctx.fill();
      ctx.fillStyle=COL[p.e]||'#e6edf3';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(p.e,p.x,p.y);
    }else if(isSel){
      ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle='#58a6ff';ctx.fill();
    }
  });
}
function selectAllAtoms(){selList=pts.map((_,i)=>i);drawMol();renderOrbitalCloud('orbCv','orbBox',pts,BONDS,selList);}
function clearSelAtoms(){selList=[];drawMol();document.getElementById('orbBox').style.display='none';}
cv.onclick=ev=>{
  const r=cv.getBoundingClientRect(), x=(ev.clientX-r.left)*(cv.width/r.width), y=(ev.clientY-r.top)*(cv.height/r.height);
  let best=-1, bestD=26;
  pts.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<bestD){bestD=d;best=i;}});
  if(best>=0){
    const pos=selList.indexOf(best);
    if(pos>=0) selList.splice(pos,1); else selList.push(best);
    drawMol();
    if(selList.length) renderOrbitalCloud('orbCv','orbBox',pts,BONDS,selList);
    else document.getElementById('orbBox').style.display='none';
  }
};
drawMol();
if(pts.length) renderOrbitalCloud('orbCv','orbBox',pts,BONDS,selList);
</script></body></html>`;
  return ctx.respond({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: html });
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
            ...(summarizeBondLengths(mol) ? [{ type: 'text', text: `键长：${summarizeBondLengths(mol)}`, font: { size: 9.5 }, textColor: C.sub, maxLines: 1, minScale: 0.72 }] : []),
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
