/* ================================================================== left panel: the scheme, its drawings, values and controls */
const VARS=[
 {id:"typ",label:"Typology",type:"cat",opts:TYP.map(t=>t.name)},
 {id:"storeys",label:"Storeys",min:3,max:14,step:1,fmt:v=>v+" storeys, "+(v*FLOOR).toFixed(0)+" m"},
 {id:"cov",label:"Site coverage (GRZ), target",min:0.20,max:0.55,step:0.01,fmt:v=>v.toFixed(2)},
 {id:"ori",label:"Main façade orientation",min:0,max:90,step:5,fmt:v=>v===0?"south":v===90?"east and west":v+"° from south"},
 {id:"wwr",label:"Window-to-wall ratio",min:0.20,max:0.60,step:0.05,fmt:v=>Math.round(v*100)+"%"},
 {id:"mat",label:"Structure",type:"cat",opts:MAT.map(m=>m.name)},
 {id:"aff",label:"Affordable share",min:0,max:0.5,step:0.05,fmt:v=>Math.round(v*100)+"%"},
 {id:"park",label:"Parking spaces per home",min:0.2,max:1.0,step:0.05,fmt:v=>v.toFixed(2)},
 {id:"green",label:"Green roofs",min:0,max:1,step:0.1,fmt:v=>Math.round(v*100)+"%"}];
function renderControls(){
  const box=$("#controls");box.innerHTML="";
  VARS.forEach(vr=>{const f=document.createElement("div");f.className="field";
    if(vr.type==="cat")f.innerHTML=`<label id="lbl-${vr.id}">${vr.label}</label><output id="out-${vr.id}"></output><div class="seg" role="group" aria-labelledby="lbl-${vr.id}">${vr.opts.map((o,i)=>`<button type="button" data-var="${vr.id}" data-i="${i}" aria-pressed="false">${o}</button>`).join("")}</div>`;
    else f.innerHTML=`<label for="in-${vr.id}">${vr.label}</label><output id="out-${vr.id}" for="in-${vr.id}"></output><input type="range" id="in-${vr.id}" min="${vr.min}" max="${vr.max}" step="${vr.step}">`;
    box.appendChild(f)});
  box.addEventListener("click",e=>{const b=e.target.closest("button[data-var]");if(!b)return;S.cur[b.dataset.var]=+b.dataset.i;if(!ORIENTED(S.cur))S.cur.ori=0;changed("edit")});
  VARS.filter(v=>!v.type).forEach(vr=>{const el=$("#in-"+vr.id);el.addEventListener("input",()=>{S.cur[vr.id]=+el.value;changed("slide")});el.addEventListener("change",()=>changed("edit"))});
}
function syncControls(){
  VARS.forEach(vr=>{const val=S.cur[vr.id];
    if(vr.type==="cat"){$$(`button[data-var="${vr.id}"]`).forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.i===val)));$("#out-"+vr.id).textContent=""}
    else{$("#in-"+vr.id).value=val;$("#out-"+vr.id).textContent=vr.fmt(val)}});
  const o=$("#in-ori"),on=ORIENTED(S.cur);o.disabled=!on;if(!on)$("#out-ori").textContent="follows the site edges";
}
function renderView(){const k=curKPI(),P=pal();drawInto($("#designView"),S.view,S.cur,k.M,P);$("#viewCaption").textContent=VIEWS[S.view].cap;
  $$(".vtabs [data-view]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.view===S.view)))}
function renderScheme(){
  const k=curKPI(),M=k.M;renderView();
  const f=curFamily();$("#schemeFam").innerHTML=`<i class="dot" style="background:${famColor(f)}"></i>${esc(FAM[f].name)}`;
  const rn=$("#reachNote");
  if(!M.reached){rn.hidden=false;rn.textContent=`This typology reaches a coverage of ${M.cov.toFixed(2)} at ${S.cur.storeys} storeys, not the target of ${S.cur.cov.toFixed(2)}, because buildings keep a clear distance of ${M.gmin.toFixed(0)} m (0.4 of their height).`}else rn.hidden=true;
  $("#kpiList").innerHTML=KPIS.map((kp,i)=>{const p=clamp((k[i]-kmin[i])/(kmax[i]-kmin[i]||1)*100,0,100),low=(kp.dir>0?p<20:p>80);
    return`<div class="kpi${low?" bad":""}"><span class="n">${kp.label}</span><span class="v">${fmtK(kp,k[i])}</span><span class="bar"><b style="width:${p.toFixed(0)}%;opacity:.5"></b><i style="left:calc(${p.toFixed(1)}% - 1px)"></i></span></div>`}).join("");
}
let changeT=null;
function changed(kind){S.curK=null;syncControls();renderScheme();drawMaps();if(!$("#board").hidden)renderBoard(false);
  if(kind==="edit"||kind==="load"){clearTimeout(changeT);changeT=setTimeout(()=>{logEv("scheme_change",{v:{...S.cur},k:Array.from(curKPI())});const nb=nearest(S.cur);S.visited.add(nb.id);renderCoverage();checkTriggers("change")},250)}}
$$(".vtabs [data-view]").forEach(b=>b.addEventListener("click",()=>{S.view=b.dataset.view;S.viewPinned=true;renderView();logEv("view",{view:S.view})}));
function loadVariant(d,src){S.cur={...d.v};S.visited.add(d.id);logEv("inspect",{id:d.id,src,fam:d.fam});changed("load");renderFamilies();renderCoverage();toast("Opened: "+paramsText(d.v))}

/* ================================================================== maps */
const MAPS={};
function setupMap(id,tipId,mode){const cv=$("#"+id),m={cv,tip:$("#"+tipId),mode,hover:null};MAPS[id]=m;
  cv.addEventListener("mousemove",e=>{const d=pick(m,e);m.hover=d;showTip(m,d,e);drawMap(m)});
  cv.addEventListener("mouseleave",()=>{m.hover=null;m.tip.hidden=true;drawMap(m)});
  cv.addEventListener("click",e=>{const d=pick(m,e);if(d)loadVariant(d,"map_"+mode)})}
let bounds=null;
function calcBounds(){let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;DATA.forEach(d=>{x0=Math.min(x0,d.x);x1=Math.max(x1,d.x);y0=Math.min(y0,d.y);y1=Math.max(y1,d.y)});bounds={x0,x1,y0,y1}}
function proj(m,x,y){const W=m.w,H=m.h,p=18;return[p+(x-bounds.x0)/(bounds.x1-bounds.x0)*(W-2*p),H-p-(y-bounds.y0)/(bounds.y1-bounds.y0)*(H-2*p)]}
function pick(m,e){const r=m.cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;let b=null,bd=100;
  const pool=m.mode==="C"?(CUR.feasible.length?CUR.feasible:DATA):DATA;
  pool.forEach(d=>{const[x,y]=proj(m,d.x,d.y),dd=(x-mx)**2+(y-my)**2;if(dd<bd){bd=dd;b=d}});return b}
function showTip(m,d,e){if(!d){m.tip.hidden=true;return}const r=m.cv.getBoundingClientRect();
  m.tip.innerHTML=`<b>${esc(paramsText(d.v))}</b><div class="muted" style="margin-top:2px"><span class="dot" style="background:${famColor(d.fam)}"></span> ${esc(FAM[d.fam].name)}</div><div class="mono" style="margin-top:4px;font-size:11px">${S.obj.slice(0,4).map(id=>KPIS[K[id]].short+": "+fmtK(KPIS[K[id]],d.k[K[id]])).join("<br>")}</div>`;
  m.tip.hidden=false;let x=e.clientX-r.left+14,y=e.clientY-r.top+10;if(x>r.width-250)x=e.clientX-r.left-250;if(y>r.height-120)y=e.clientY-r.top-120;m.tip.style.left=Math.max(4,x)+"px";m.tip.style.top=Math.max(4,y)+"px"}
function drawMap(m){const cv=m.cv,dpr=window.devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w)return;m.w=w;m.h=h;
  if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const c=cv.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  c.strokeStyle=css("--line");c.lineWidth=1;c.beginPath();for(let i=1;i<6;i++){c.moveTo(w*i/6,0);c.lineTo(w*i/6,h);c.moveTo(0,h*i/6);c.lineTo(w,h*i/6)}c.stroke();
  const cols=[0,1,2,3,4].map(famColor);
  if(m.mode==="S"){
    DATA.forEach(d=>{const[x,y]=proj(m,d.x,d.y);c.fillStyle=cols[d.fam];c.globalAlpha=S.visited.has(d.id)?1:.55;c.beginPath();c.arc(x,y,S.visited.has(d.id)?3.4:2.2,0,7);c.fill()});
    c.globalAlpha=1;DATA.filter(d=>S.visited.has(d.id)).forEach(d=>{const[x,y]=proj(m,d.x,d.y);c.strokeStyle=css("--ink");c.lineWidth=1;c.beginPath();c.arc(x,y,4.6,0,7);c.stroke()});
  }else{
    const fe=new Set(CUR.feasible.map(d=>d.id)),fr=new Set(CUR.front.map(d=>d.id)),bd=new Set(CUR.band.map(d=>d.id));
    DATA.forEach(d=>{if(fe.has(d.id))return;const[x,y]=proj(m,d.x,d.y);c.fillStyle=css("--ink-3");c.globalAlpha=.18;c.beginPath();c.arc(x,y,1.6,0,7);c.fill()});
    CUR.feasible.forEach(d=>{if(bd.has(d.id)||fr.has(d.id))return;const[x,y]=proj(m,d.x,d.y);c.fillStyle=css("--ink-2");c.globalAlpha=.45;c.beginPath();c.arc(x,y,2,0,7);c.fill()});
    c.globalAlpha=1;CUR.band.forEach(d=>{if(fr.has(d.id))return;const[x,y]=proj(m,d.x,d.y);c.strokeStyle=cols[d.fam];c.lineWidth=1.2;c.beginPath();c.arc(x,y,3,0,7);c.stroke()});
    CUR.front.forEach(d=>{const[x,y]=proj(m,d.x,d.y);c.fillStyle=cols[d.fam];c.beginPath();c.arc(x,y,4,0,7);c.fill();c.strokeStyle=css("--surface");c.lineWidth=1;c.stroke()});
    CUR.options.forEach(d=>{const[x,y]=proj(m,d.x,d.y);c.strokeStyle=css("--you");c.lineWidth=2;c.beginPath();c.arc(x,y,7,0,7);c.stroke()});
  }
  c.globalAlpha=1;const[cx0,cy0]=xyOf(curZ()),[cx,cy]=proj(m,cx0,cy0);c.strokeStyle=css("--ink");c.lineWidth=2.4;c.beginPath();c.moveTo(cx-6,cy-6);c.lineTo(cx+6,cy+6);c.moveTo(cx+6,cy-6);c.lineTo(cx-6,cy+6);c.stroke();
  if(m.hover){const[x,y]=proj(m,m.hover.x,m.hover.y);c.strokeStyle=css("--accent");c.lineWidth=2;c.beginPath();c.arc(x,y,7,0,7);c.stroke()}
}
function drawMaps(){Object.values(MAPS).forEach(m=>{if(!m.cv.closest(".view").hidden)drawMap(m)})}

/* ================================================================== Structure */
function renderFamilies(){
  const cur=curFamily();
  $("#famList").innerHTML=FAM.map(f=>{const vis=DATA.filter(d=>d.fam===f.j&&S.visited.has(d.id)).length;
    return`<button class="fam" type="button" data-f="${f.j}" ${f.j===cur?'style="border-color:var(--accent)"':""}><h3><span class="dot" style="background:${famColor(f.j)}"></span>${esc(f.name)}</h3>
      <div class="row"><span>Schemes</span><span>${f.n}</span></div>
      <div class="row"><span>Most common typology</span><span>${TYP[f.topT].name} ${Math.round(f.tShare*100)}%</span></div>
      <div class="row"><span>Median storeys</span><span>${f.storeys}</span></div>
      <div class="row"><span>Median homes</span><span>${fmtK(KPIS[K.homes],f.med(K.homes))}</span></div>
      <div class="row"><span>Median embodied carbon</span><span>${Math.round(f.med(K.ec))}</span></div>
      <div class="row"><span>Weak point</span><span style="font-family:var(--sans)">${f.weak}</span></div>
      <div class="row"><span>Opened by you</span><span>${vis}</span></div></button>`}).join("");
  $("#sStats").textContent=`${NFAM} families, ${DATA.length.toLocaleString("en-GB")} schemes`;
}
$("#famList").addEventListener("click",e=>{const b=e.target.closest(".fam");if(!b)return;const j=+b.dataset.f,m=DATA.filter(d=>d.fam===j),c=KM.C[j];
  let best=m[0],bd=Infinity;m.forEach(d=>{const dd=d.z.reduce((s,x,i)=>s+(x-c[i])**2,0);if(dd<bd){bd=dd;best=d}});loadVariant(best,"family")});
