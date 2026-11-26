/* ================================================================== utils (DOM) */
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function toast(t){const el=$("#toast");el.textContent=t;el.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>el.hidden=true,t.length>70?4200:2600)}
/* Copies text to the clipboard. The asynchronous clipboard interface is refused in some views (file previews, pages opened
   from disk in some browsers), so a hidden text field and the older copy command serve as a second attempt. Returns true on success. */
async function copyText(t){
  try{if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(t);return true}}catch(_){}
  try{const ta=document.createElement("textarea");ta.value=t;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
    document.body.appendChild(ta);ta.focus();ta.select();ta.setSelectionRange(0,t.length);const ok=document.execCommand("copy");ta.remove();if(ok)return true}catch(_){}
  return false}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmtK=(k,v)=>{if(v==null||isNaN(v))return"n/a";const s=k.d===0?Math.round(v).toLocaleString("en-GB"):v.toFixed(k.d);return s+(k.unit?(k.unit==="%"?"%":" "+k.unit):"")};
const hex2=h=>{h=h.replace("#","");if(h.length===3)h=h.split("").map(c=>c+c).join("");return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const mix=(a,b,t)=>{const A=hex2(a),B=hex2(b);return"#"+A.map((x,i)=>Math.round(x+(B[i]-x)*t).toString(16).padStart(2,"0")).join("")};
const f1=x=>(+x).toFixed(1);
const sigmoid=x=>1/(1+Math.exp(-x));
const IN_ARTIFACT=!!(window.claude&&window.claude.use);
const store={get(k){try{const s=localStorage.getItem("scope3."+k);return s?JSON.parse(s):null}catch(_){return null}},
  set(k,v){try{localStorage.setItem("scope3."+k,JSON.stringify(v))}catch(_){}},del(k){try{localStorage.removeItem("scope3."+k)}catch(_){}}};
let SRND=rng((window.__SCOPE_TEST__&&window.__SCOPE_TEST__.seed)||((Date.now()^0x9E3779B9)>>>0));   // session randomness

/* ================================================================== data
   The 2,600 schemes are stored with the page (variables and values) so that it opens at once.
   "Models and sources" can recompute all of them in the browser to prove they match. */
function b64bytes(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
const DATA=[];
{const vb=b64bytes(EMB.v),kb=new Int32Array(b64bytes(EMB.k).buffer);
 for(let i=0;i<N_SCHEMES;i++){const k=[];for(let j=0;j<nK;j++)k.push(kb[i*nK+j]/100);
  DATA.push({id:i,v:unpackV(Array.from(vb.subarray(i*9,i*9+9))),k,fam:0,x:0,y:0})}}
const kmin=Array(nK).fill(Infinity),kmax=Array(nK).fill(-Infinity),mean=Array(nK).fill(0),sd=Array(nK).fill(0);
DATA.forEach(d=>d.k.forEach((x,i)=>{kmin[i]=Math.min(kmin[i],x);kmax[i]=Math.max(kmax[i],x);mean[i]+=x}));
mean.forEach((m,i)=>mean[i]=m/DATA.length);
DATA.forEach(d=>d.k.forEach((x,i)=>sd[i]+=(x-mean[i])**2));sd.forEach((s,i)=>sd[i]=Math.sqrt(s/DATA.length)||1);
const zOf=k=>k.map((x,i)=>(x-mean[i])/sd[i]*KPIS[i].dir);          // oriented: higher is better
DATA.forEach(d=>d.z=zOf(d.k));

/* principal components by power iteration with deflation */
function pca(rows,dims){const n=rows.length,C=Array.from({length:dims},()=>Array(dims).fill(0));
  rows.forEach(r=>{for(let i=0;i<dims;i++)for(let j=0;j<dims;j++)C[i][j]+=r[i]*r[j]/n});
  const comps=[],vals=[];for(let c=0;c<2;c++){let v=Array(dims).fill(0).map((_,i)=>1+i*0.1);
    for(let it=0;it<300;it++){let w=Array(dims).fill(0);for(let i=0;i<dims;i++)for(let j=0;j<dims;j++)w[i]+=C[i][j]*v[j];
      comps.forEach(p=>{const dp=w.reduce((s,x,i)=>s+x*p[i],0);w=w.map((x,i)=>x-dp*p[i])});
      const nrm=Math.hypot(...w)||1;v=w.map(x=>x/nrm)}
    let lam=0;for(let i=0;i<dims;i++)for(let j=0;j<dims;j++)lam+=v[i]*C[i][j]*v[j];comps.push(v);vals.push(lam)}
  let tr=0;for(let i=0;i<dims;i++)tr+=C[i][i];return{comps,share:vals.map(l=>l/tr)}}
const PCA=pca(DATA.map(d=>d.z),nK),PC=PCA.comps;
const xyOf=z=>[z.reduce((s,x,i)=>s+x*PC[0][i],0),z.reduce((s,x,i)=>s+x*PC[1][i],0)];
DATA.forEach(d=>{const p=xyOf(d.z);d.x=p[0];d.y=p[1]});
const pcLabel=p=>p.map((x,i)=>[Math.abs(x),i,x]).sort((a,b)=>b[0]-a[0]).slice(0,2).map(([_,i,x])=>(x>0?"more ":"less ")+KPIS[i].short.toLowerCase()).join(", ");

/* k-means++ with a fixed seed */
function kmeans(rows,k,seed){const r=rng(seed),n=rows.length,dim=rows[0].length;const dist=(a,b)=>{let s=0;for(let i=0;i<dim;i++)s+=(a[i]-b[i])**2;return s};
  const C=[rows[Math.floor(r()*n)].slice()];
  while(C.length<k){const D=rows.map(x=>Math.min(...C.map(c=>dist(x,c))));const tot=D.reduce((a,b)=>a+b,0);let u=r()*tot,i=0;while(u>D[i]&&i<n-1){u-=D[i];i++}C.push(rows[i].slice())}
  let lab=Array(n).fill(0);
  for(let it=0;it<60;it++){const nl=rows.map(x=>{let b=0,bd=Infinity;C.forEach((c,j)=>{const d=dist(x,c);if(d<bd){bd=d;b=j}});return b});
    const same=nl.every((x,i)=>x===lab[i]);lab=nl;if(same&&it>0)break;
    for(let j=0;j<k;j++){const m=rows.filter((_,i)=>lab[i]===j);if(!m.length)continue;for(let q=0;q<dim;q++)C[j][q]=m.reduce((s,x)=>s+x[q],0)/m.length}}
  return{lab,C}}
const NFAM=4,KM=kmeans(DATA.map(d=>d.z),NFAM,7);
DATA.forEach((d,i)=>d.fam=KM.lab[i]);
const TRAIT={far:["dense","low density"],homes:["many homes","few homes"],aff:["many affordable homes","few affordable homes"],sun:["sunny open space","shaded open space"],day:["well daylit","poorly daylit"],heat:["low heating demand","high heating demand"],ec:["low carbon","high carbon"],cost:["economical","costly"],open:["generous open space","little open space"],soil:["much unsealed ground","sealed ground"],quiet:["shielded from the road","exposed to the road"]};
const FAM=KM.C.map((c,j)=>{const m=DATA.filter(d=>d.fam===j),idx=c.map((x,i)=>[x,i]).filter(a=>a[1]!==K.far);
  const best=idx.slice().sort((a,b)=>b[0]-a[0]).slice(0,2).map(([_,i])=>TRAIT[KPIS[i].id][0]);
  const worst=idx.slice().sort((a,b)=>a[0]-b[0])[0];
  const tc=Array(5).fill(0);m.forEach(d=>tc[d.v.typ]++);const topT=tc.indexOf(Math.max(...tc));
  const med=i=>{const a=m.map(d=>d.k[i]).sort((x,y)=>x-y);return a[Math.floor(a.length/2)]};
  const st=m.map(d=>d.v.storeys).sort((a,b)=>a-b);
  return{j,n:m.length,name:best[0][0].toUpperCase()+best[0].slice(1)+", "+best[1],weak:TRAIT[KPIS[worst[1]].id][1],topT,tShare:tc[topT]/m.length,storeys:st[Math.floor(st.length/2)],med}});
{const seen={};FAM.forEach(f=>{if(seen[f.name])f.name+=" ("+TYP[f.topT].name.toLowerCase()+")";seen[f.name]=1})}
const famColor=j=>css("--f"+(j+1));
const famOfZ=z=>{let b=0,bd=Infinity;KM.C.forEach((c,j)=>{const d=c.reduce((s,x,i)=>s+(x-z[i])**2,0);if(d<bd){bd=d;b=j}});return b};

/* ================================================================== state */
const TAB_VIEW={S:"plan",C:"axo",O:"section",P:"floor",E:"axo"};
const S={tab:"S",cur:{typ:0,storeys:6,cov:0.40,ori:0,wwr:0.40,mat:0,aff:0.30,park:0.60,green:0.3},curK:null,
  view:"plan",viewPinned:false,probeView:"axo",
  obj:["homes","sun","ec","cost"],cons:{farMin:1.6,farMax:3.0,noHighRise:false,minAff:0,minHomes:0},eps:0.06,rank:"balance",
  visited:new Set(),log:[],trials:[],shortlist:[],compares:[],shown:[],
  init:"proactive",tone:"neutral",guide:"manual",turns:[],pendingHints:[],hintCount:0,hintMark:0,probe:null,
  sample:null,downloads:null,lastNudge:{},duel:null,brief:null,render:null};
function logEv(type,payload){S.log.push({t:new Date().toISOString(),type,payload})}
function curKPI(){if(!S.curK)S.curK=evaluate(S.cur);return S.curK}
function nearest(v){let b=null,bd=Infinity;DATA.forEach(d=>{const dd=d.v.typ===v.typ&&d.v.mat===v.mat?0:3;const s=dd+Math.abs(d.v.storeys-v.storeys)/11+Math.abs(d.v.cov-v.cov)/0.35+Math.abs(d.v.ori-v.ori)/90*0.5+Math.abs(d.v.wwr-v.wwr)/0.4*0.3+Math.abs(d.v.park-v.park)/0.8*0.3;if(s<bd){bd=s;b=d}});return b}
const curZ=()=>zOf(Array.from(curKPI()));
const curFamily=()=>famOfZ(curZ());
const paramsText=v=>`${TYP[v.typ].name}, ${v.storeys} storeys, GRZ ${v.cov.toFixed(2)}, ${MAT[v.mat].name.toLowerCase()}`;
