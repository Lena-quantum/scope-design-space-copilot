/* ================================================================== files out */
const enc=new TextEncoder();
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zipStore(files){                                     // files: [[name, Uint8Array]]; stored without compression
  const parts=[],cen=[];let off=0;const now=new Date(),dt=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate(),tm=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  for(const[name,data]of files){const nb=enc.encode(name),crc=crc32(data),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nb.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nb,data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,tm,true);c.setUint16(14,dt,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nb.length,true);c.setUint32(42,off,true);
    cen.push(new Uint8Array(c.buffer),nb);off+=30+nb.length+data.length}
  const cs=cen.reduce((s,p)=>s+p.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:"application/zip"})}
async function offerFile(name,data){
  if(S.downloads){try{await S.downloads.save({filename:name,data});toast("Saved "+name);return true}catch(e){if(e&&e.code==="declined")return false}}
  if(!IN_ARTIFACT){try{const blob=data instanceof Blob?data:new Blob([data]),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Downloaded "+name);return true}catch(_){}}
  if(typeof data==="string"){const pre=$("#expPreview");pre.hidden=false;pre.textContent=data.slice(0,20000);
    if(await copyText(data))toast("Copied "+name+" to the clipboard");else toast("Saving is not available here. The content is shown under Evolve, Exports.");return true}
  toast("Saving files is not available in this view.");return false}
const fileName=(base,ext)=>base+"."+(IN_ARTIFACT&&!["html","json","txt","png","zip","svg","csv","md"].includes(ext)?ext+".txt":ext);
const schemeLine=d=>`${paramsText(d.v)}; ${S.obj.map(id=>KPIS[K[id]].short.toLowerCase()+" "+fmtK(KPIS[K[id]],d.k[K[id]])).join(", ")}`;
function buildPairs(){const lines=[],ctxLine=(obj,cons)=>`Early-stage housing design in Munich on a 2.4 ha site with a road to the north and a park to the south. Goals: ${obj.join(", ")}. Limits: GFZ ${cons.farMin} to ${cons.farMax}${cons.noHighRise?", no high-rise":""}${cons.minHomes?", at least "+cons.minHomes+" homes":""}${cons.minAff?", at least "+cons.minAff+" affordable homes":""}. Recommend one scheme and explain the trade-off.`;
  S.shortlist.forEach(s=>{const ch=DATA[s.id],prompt=ctxLine(s.obj,s.cons);
    s.rejected.forEach(r=>lines.push(JSON.stringify({prompt,chosen:schemeLine(ch)+(s.reasons.length?` Reasons: ${s.reasons.join(", ")}.`:"")+(s.note?` Note: ${s.note}`:""),rejected:schemeLine(DATA[r]),meta:{source:"shortlist",chosen_id:s.id,rejected_id:r,t:s.t}})))});
  S.compares.forEach(c=>lines.push(JSON.stringify({prompt:ctxLine(c.obj,c.cons),chosen:schemeLine(DATA[c.chosen]),rejected:schemeLine(DATA[c.other]),meta:{source:"compare",chosen_id:c.chosen,rejected_id:c.other,system_probability_of_choice:c.p,t:c.t}})));
  return lines.join("\n")}
const buildLog=()=>JSON.stringify({case:"Quartier am Park",guide:{mode:S.guide,initiative:S.init,tone:S.tone},trials:S.trials,shortlist:S.shortlist,comparisons:S.compares,events:S.log},null,2);
const buildModel=()=>JSON.stringify({note:"What the system learned in this browser. Weights refer to standardised values oriented so that higher is better.",priorities:FEAT.map((ki,i)=>({value:KPIS[ki].id,label:KPIS[ki].label,weight:+PREF.w[i].toFixed(4),sd:+prefSd()[i].toFixed(4)})),score:prefScore(),guideStyles:ARMS.map((a,i)=>({style:ARM_NAME(i),...banditStat(i)})),probeFocus:FOCUS,state:learnState()},null,2);
function buildScheme(){const k=curKPI(),M=k.M;return JSON.stringify({case:"Quartier am Park, Munich",site:{width_m:SITE.W,depth_m:SITE.D,latitude:SITE.LAT,axes:"x east, y south, origin at the north-west corner; angle_deg turns the long axis from east towards south"},
  variables:{...S.cur,typology:TYP[S.cur.typ].name,structure:MAT[S.cur.mat].name},coverage_reached:+M.cov.toFixed(3),values:Object.fromEntries(KPIS.map((kp,i)=>[kp.id,{label:kp.label,unit:kp.unit,value:k[i]}])),
  buildings:M.boxes.map(b=>({centre_x:+b.cx.toFixed(2),centre_y:+b.cy.toFixed(2),length_m:+b.L.toFixed(2),depth_m:+b.D.toFixed(2),angle_deg:+(b.ang/deg).toFixed(1),height_m:+b.h.toFixed(1),storeys:S.cur.storeys}))},null,2)}
function buildOBJ(){const M=curKPI().M;let s="# SCOPE Design Space Copilot, massing of the current scheme\n# units: metres; x east, y north, z up; origin at the south-west corner of the site\n",n=0;
  M.boxes.forEach((b,i)=>{const cs=corners(b).map(c=>[c[0],SITE.D-c[1]]);s+=`o building_${i+1}\n`;
    for(const z of[0,b.h])for(const c of cs)s+=`v ${c[0].toFixed(3)} ${c[1].toFixed(3)} ${z.toFixed(3)}\n`;
    const f=(a,b2,c,d)=>s+=`f ${n+a} ${n+b2} ${n+c} ${n+d}\n`;f(1,2,3,4);f(8,7,6,5);f(1,5,6,2);f(2,6,7,3);f(3,7,8,4);f(4,8,5,1);n+=8});return s}
function svgStr(view){const k=curKPI(),r=VIEWS[view].fn(S.cur,k.M,PAL_LIGHT);return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r.vb}" role="img" aria-label="${VIEWS[view].name}">${r.svg}</svg>`}
function buildSheet(){const k=curKPI(),M=k.M,f=curFamily(),sl=S.shortlist.filter(s=>{const d=DATA[s.id];return JSON.stringify(d.v)===JSON.stringify(S.cur)}).pop();
  const pct=i=>{let c=0;DATA.forEach(d=>{if((d.k[i]-k[i])*KPIS[i].dir<0)c++});return Math.round(c/DATA.length*100)};
  return`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SCOPE design sheet</title><style>
body{font-family:Archivo,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#13202D;background:#fff;margin:0;padding:28px;line-height:1.5}main{max-width:1100px;margin:0 auto}h1{font-size:26px;margin:0 0 2px}h2{font-size:15px;margin:22px 0 8px}
.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.c{border:1px solid #D2DAE0;border-radius:10px;padding:12px}.c svg,.c img{width:100%;height:auto;display:block;border-radius:6px}.e{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#7A8896;margin-bottom:6px}
table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #D2DAE0;padding:5px 6px;text-align:left}td.n{text-align:right;font-family:ui-monospace,Menlo,Consolas,monospace}.m{color:#4B5A69;font-size:13px}.wide{grid-column:1/-1}@media (max-width:760px){.g{grid-template-columns:minmax(0,1fr)}}@media print{body{padding:0}}
</style></head><body><main><div class="e">SCOPE Design Space Copilot · Quartier am Park, Munich · ${new Date().toISOString().slice(0,10)}</div>
<h1>${esc(TYP[S.cur.typ].name)}, ${S.cur.storeys} storeys, ${esc(MAT[S.cur.mat].name.toLowerCase())}</h1><p class="m">Family: ${esc(FAM[f].name)}. Site of 240 by 100 m with a road on the north edge and a park on the south edge. Sun and shadows are shown for 21 March.</p>
<div class="g">${S.render?`<div class="c wide"><div class="e">Perspective</div><img alt="Perspective view of the scheme" src="${S.render}"></div>`:""}
<div class="c"><div class="e">Volume</div>${svgStr("axo")}</div><div class="c"><div class="e">Site plan</div>${svgStr("plan")}</div><div class="c"><div class="e">Section A–A</div>${svgStr("section")}</div><div class="c"><div class="e">Typical floor</div>${svgStr("floor")}</div></div>
<div class="g"><div><h2>Design variables</h2><table>${VARS.map(vr=>`<tr><td>${vr.label.replace(", target","")}</td><td class="n">${vr.type==="cat"?vr.opts[S.cur[vr.id]]:(vr.id==="ori"&&!ORIENTED(S.cur)?"follows the site":vr.fmt(S.cur[vr.id]))}</td></tr>`).join("")}<tr><td>Coverage reached</td><td class="n">${M.cov.toFixed(2)}</td></tr><tr><td>Buildings</td><td class="n">${M.boxes.length}</td></tr></table></div>
<div><h2>Performance values</h2><table><tr><th>Value</th><th style="text-align:right">This scheme</th><th style="text-align:right">Better than</th></tr>${KPIS.map((kp,i)=>`<tr><td>${kp.label}</td><td class="n">${fmtK(kp,k[i])}</td><td class="n">${pct(i)}% of schemes</td></tr>`).join("")}</table></div></div>
${sl?`<h2>Decision journal</h2><p class="m">Chosen over ${sl.rejected.length} other options. Reasons: ${sl.reasons.length?esc(sl.reasons.join(", ")):"none noted"}. ${sl.note?"What would change the decision: "+esc(sl.note):""}</p>`:""}
<h2>Learning summary of the session</h2><div class="m">${resumeHTML()}</div>
<p class="m" style="margin-top:22px;font-size:12px">The values come from simplified models that read the geometry shown above. They illustrate trade-offs and are not calibrated for planning or approval. The massing is exported separately as an OBJ file and as JSON for use in CAD and parametric tools.</p></main></body></html>`}
async function exportZip(){const files=[["design-sheet.html",enc.encode(buildSheet())],["scheme.json",enc.encode(buildScheme())],["massing.obj",enc.encode(buildOBJ())],["preference-pairs.jsonl",enc.encode(buildPairs()||"")],["session-log.json",enc.encode(buildLog())],["learned-model.json",enc.encode(buildModel())],["image-prompt.txt",enc.encode(imagePrompt())],
    ["README.txt",enc.encode("SCOPE Design Space Copilot, export of one session\n\ndesign-sheet.html      drawings, variables and values of the current scheme (open in a browser, print to PDF)\nscheme.json            variables, values and building geometry\nmassing.obj            3D massing in metres (x east, y north, z up) for Rhino, Blender or SketchUp\npreference-pairs.jsonl one line per choice: prompt, chosen, rejected (format for preference fine-tuning)\nsession-log.json       all logged events, Probe trials, shortlist and comparisons\nlearned-model.json     learned priorities, guide-style estimates and question focus\nimage-prompt.txt       text prompt for an image generator, to turn the 3D view into a photorealistic picture\n"+(S.render?"perspective.jpg        rendered view\n":""))]];
  if(S.render){const b=atob(S.render.split(",")[1]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);files.push(["perspective.jpg",u])}
  logEv("export",{kind:"zip"});return offerFile("scope-export.zip",zipStore(files))}
$("#btnExpZip").addEventListener("click",exportZip);
$("#btnExpSheet").addEventListener("click",()=>{logEv("export",{kind:"sheet"});offerFile("scope-design-sheet.html",buildSheet())});
$("#btnExpPairs").addEventListener("click",()=>{logEv("export",{kind:"pairs"});const t=buildPairs();if(!t){toast("There are no choices yet. Compare pairs or shortlist a scheme under Curate.");return}offerFile(fileName("scope-preference-pairs","jsonl"),t)});
$("#btnExpLog").addEventListener("click",()=>{logEv("export",{kind:"log"});offerFile("scope-session-log.json",buildLog())});

/* ================================================================== design board */
function imagePrompt(){const k=curKPI(),M=k.M,v=S.cur,form={perimeter:"closed perimeter blocks around green courtyards",courts:"U-shaped courtyard buildings that open to the south",rows:"parallel slab buildings",points:"free-standing point blocks",hybrid:"a long building along the street with free-standing point blocks behind it"}[TYP[v.typ].id];
  return`Architectural visualisation, eye-level photograph taken from a public park looking north at a new residential quarter in Munich. ${M.boxes.length} buildings arranged as ${form}, each ${v.storeys} storeys and about ${M.H.toFixed(0)} m high. ${{concrete:"Light exposed-concrete and render façades",hybrid:"Timber-hybrid construction with light timber cladding and render",timber:"Mass-timber construction with natural timber cladding"}[MAT[v.mat].id]}, about ${Math.round(v.wwr*100)}% glazing in regular window bands${v.green>=0.5?", planted green roofs":""}. Mature trees in the foreground, people walking, soft afternoon sun in late March with long shadows, clear sky. Realistic materials, natural colours, 35 mm lens, no text.`}
function openBoard(){$("#board").hidden=false;renderBoard(true);logEv("board",{});$("#bClose").focus()}
function closeBoard(){$("#board").hidden=true;r3Stop()}
function renderBoard(full){const k=curKPI(),M=k.M,P=pal(),f=curFamily();
  if(full){$("#boardInner").innerHTML=`<div class="bh"><div><div class="eyebrow">Design board</div><h2 id="boardTitle"></h2><div class="muted small" id="boardSub"></div></div>
    <div class="acts" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="bZip" type="button">Download everything (.zip)</button><button class="btn sec" id="bSheet" type="button">Design sheet (.html)</button><button class="ghost" id="bClose" type="button">Close</button></div></div>
    <div class="bgrid"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">
      <div class="bcell"><div class="eyebrow">Perspective</div><div class="r3d" id="r3d"><div class="ph3" id="r3dPh"><span>A lit 3D view of this scheme with façades drawn from the structure and the window-to-wall ratio.</span><button class="btn" id="bRender" type="button">Render the view</button></div></div>
        <div class="vtabs" style="margin:8px 0 0" id="camBar" hidden><button type="button" data-cam="park" aria-selected="true">From the park</button><button type="button" data-cam="road" aria-selected="false">From the road</button><button type="button" data-cam="bird" aria-selected="false">From above</button><span class="sp"></span><button type="button" id="bPng">Save image</button></div>
        <p class="note" id="r3dNote" style="margin:6px 0 0">Drag to turn the view and scroll to zoom. The pale buildings across the road are indicative context and are not part of the calculation.</p></div>
      <div class="bcell"><div class="eyebrow">Volume</div><svg id="bAxo"></svg></div></div>
     <div style="display:flex;flex-direction:column;gap:14px;min-width:0">
      <div class="bcell"><div class="eyebrow">Site plan</div><svg id="bPlan"></svg></div><div class="bcell"><div class="eyebrow">Section A–A</div><svg id="bSection"></svg></div>
      <div class="bcell"><div class="eyebrow">Typical floor</div><svg id="bFloor"></svg></div><div class="bcell"><div class="eyebrow">Values</div><dl class="kv" id="bKpi"></dl></div>
      <div class="bcell"><div class="eyebrow">Prompt for an image generator</div><p class="small" id="bPromptText" style="margin:0 0 8px"></p><button class="btn sec" type="button" id="bPrompt">Copy the prompt</button><p class="note" style="margin:8px 0 0">The 3D view is a lit massing model. For a photorealistic picture, paste this text into an image generator together with the saved image of the 3D view. The text follows the scheme and changes with it.</p></div></div></div>`;
    $("#bClose").onclick=closeBoard;$("#bZip").onclick=exportZip;$("#bSheet").onclick=()=>offerFile("scope-design-sheet.html",buildSheet());
    $("#bRender").onclick=()=>r3Start();
    $("#camBar").addEventListener("click",e=>{const b=e.target.closest("[data-cam]");if(b){r3Cam(b.dataset.cam);$$("#camBar [data-cam]").forEach(x=>x.setAttribute("aria-selected",String(x===b)))}});
    $("#bPng").onclick=()=>{if(!R3.renderer)return;r3Draw();R3.renderer.domElement.toBlob(b=>{if(b)offerFile("scope-perspective.png",b)},"image/png")};
    $("#bPrompt").onclick=async()=>{const t=imagePrompt(),b=$("#bPrompt");
      if(await copyText(t)){b.textContent="Copied";clearTimeout(b._t);b._t=setTimeout(()=>{b.textContent="Copy the prompt"},2000);toast("Prompt copied. Paste it into an image generator together with the saved image.")}
      else{const r=document.createRange();r.selectNodeContents($("#bPromptText"));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);$("#bPromptText").scrollIntoView({block:"center"});
        toast("This view does not allow copying. The prompt is selected: press Cmd+C or Ctrl+C.")}}}
  $("#boardTitle").textContent=`${TYP[S.cur.typ].name}, ${S.cur.storeys} storeys, ${MAT[S.cur.mat].name.toLowerCase()}`;
  $("#boardSub").textContent=`${FAM[f].name}. ${M.boxes.length} buildings, coverage ${M.cov.toFixed(2)}, ${fmtK(KPIS[K.homes],k[K.homes])} homes.`;
  drawInto($("#bAxo"),"axo",S.cur,M,P);drawInto($("#bPlan"),"plan",S.cur,M,P);drawInto($("#bSection"),"section",S.cur,M,P);drawInto($("#bFloor"),"floor",S.cur,M,P);
  $("#bKpi").innerHTML=KPIS.map((kp,i)=>`<dt>${kp.label}</dt><dd>${fmtK(kp,k[i])}</dd>`).join("");$("#bPromptText").textContent=imagePrompt();
  if(R3.active)r3Build()}
$("#btnBoard").addEventListener("click",openBoard);$("#btnBoard2").addEventListener("click",openBoard);

/* ================================================================== 3D view (three.js, loaded from the CDN) */
const R3={active:false,renderer:null,scene:null,camera:null,group:null,cam:null,texCache:{}};
const camFor=name=>{const H=curKPI().M.H,ty=Math.max(7,H*0.6),eye=d=>Math.asin((1.7-ty)/d)/deg;return{park:{t:[-8,ty,10],az:200,el:eye(96),dist:96},road:{t:[0,ty,0],az:18,el:eye(77),dist:77},bird:{t:[0,0,10],az:150,el:38,dist:300}}[name]};
function r3Stop(){R3.active=false}
function r3Start(){
  const T=window.THREE,box=$("#r3d"),ph=$("#r3dPh");
  if(!T){ph.querySelector("span").textContent="The 3D library could not be loaded in this view. The volume drawing below shows the same geometry.";$("#bRender").hidden=true;return}
  try{if(!R3.renderer){R3.renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R3.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));R3.renderer.shadowMap.enabled=true;R3.renderer.shadowMap.type=T.PCFSoftShadowMap;
      R3.renderer.outputEncoding=T.sRGBEncoding;
      const cv=R3.renderer.domElement;cv.style.touchAction="none";let drag=null;
      cv.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)});
      cv.addEventListener("pointermove",e=>{if(!drag)return;R3.cam.az-=(e.clientX-drag[0])*0.35;R3.cam.el=clamp(R3.cam.el+(e.clientY-drag[1])*0.25,-8,85);drag=[e.clientX,e.clientY];r3Draw()});
      cv.addEventListener("pointerup",()=>{drag=null;r3Keep()});cv.addEventListener("pointercancel",()=>drag=null);
      cv.addEventListener("wheel",e=>{e.preventDefault();R3.cam.dist=clamp(R3.cam.dist*(1+Math.sign(e.deltaY)*0.08),40,520);r3Draw();clearTimeout(R3.kt);R3.kt=setTimeout(r3Keep,300)},{passive:false})}
    box.appendChild(R3.renderer.domElement);ph.hidden=true;$("#camBar").hidden=false;R3.active=true;if(!R3.cam)R3.cam=camFor("park");r3Build();logEv("render3d",{})}
  catch(err){ph.hidden=false;ph.querySelector("span").textContent="This browser could not start the 3D view. The volume drawing below shows the same geometry.";$("#bRender").hidden=true;R3.active=false}}
function r3Cam(name){R3.cam=camFor(name);r3Draw();r3Keep()}
function r3Keep(){try{S.render=R3.renderer.domElement.toDataURL("image/jpeg",0.86)}catch(_){}}
function facadeTex(mat,wwr,dark){const T=THREE,key=mat+"-"+wwr;if(R3.texCache[key])return R3.texCache[key];
  const c=document.createElement("canvas");c.width=144;c.height=124;const g=c.getContext("2d"),wall=PAL_LIGHT.m[mat];
  g.fillStyle=wall;g.fillRect(0,0,144,124);
  if(mat>0){g.strokeStyle=mix(wall,"#6B4A22",mat===2?.28:.14);g.lineWidth=1;for(let x=4;x<144;x+=mat===2?6:12){g.beginPath();g.moveTo(x,0);g.lineTo(x,124);g.stroke()}}
  g.fillStyle=mix(wall,"#000000",.16);g.fillRect(0,118,144,6);                                   // floor slab edge
  const hf=clamp(wwr/0.72,0.42,0.84),wf=Math.min(0.94,wwr/hf),ww=144*wf,wh=124*hf,x0=(144-ww)/2,y0=Math.max(6,84.5-wh);   // sill at 0.9 m unless the window is taller
  const gr=g.createLinearGradient(0,y0,0,y0+wh);gr.addColorStop(0,"#2E4257");gr.addColorStop(1,"#587088");g.fillStyle=gr;g.fillRect(x0,y0,ww,wh);
  g.strokeStyle="#E8ECEF";g.lineWidth=2;g.strokeRect(x0,y0,ww,wh);g.beginPath();g.moveTo(x0+ww/2,y0);g.lineTo(x0+ww/2,y0+wh);g.stroke();
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=4;return R3.texCache[key]=t}
function r3Build(){
  const T=THREE,k=curKPI(),M=k.M,v=S.cur,su=sunAt(14);
  if(!R3.scene){R3.scene=new T.Scene();const sk=document.createElement("canvas");sk.width=8;sk.height=256;const g=sk.getContext("2d"),gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,"#5E94CC");gr.addColorStop(.5,"#B4D0E8");gr.addColorStop(1,"#E6EDEF");g.fillStyle=gr;g.fillRect(0,0,8,256);
    const st=new T.CanvasTexture(sk);st.encoding=T.sRGBEncoding;R3.scene.background=st;R3.scene.fog=new T.Fog(0xDDE6EA,380,1300);
    R3.scene.add(new T.HemisphereLight(0xCFE0F2,0x6F7A5E,0.62));
    const sun=new T.DirectionalLight(0xFFEBCF,0.86),e=su.alt;sun.position.set(su.sx*Math.cos(e)*320,Math.sin(e)*320,su.sy*Math.cos(e)*320);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    const sc=sun.shadow.camera;sc.left=-210;sc.right=210;sc.top=190;sc.bottom=-190;sc.near=20;sc.far=700;sun.shadow.bias=-0.0006;sun.shadow.normalBias=0.4;R3.scene.add(sun);
    const flat=(w,d,col,x,z,y)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:col,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;R3.scene.add(m);return m};
    flat(2600,2600,0xB9C2B0,0,0,-0.05);flat(240,100,0xD8D2C0,0,0,0.02);{const gc=document.createElement("canvas");gc.width=gc.height=128;const gx=gc.getContext("2d"),gr2=rng(8);gx.fillStyle="#7FAE68";gx.fillRect(0,0,128,128);for(let i=0;i<900;i++){gx.fillStyle=gr2()<.5?"rgba(60,110,50,.10)":"rgba(170,205,130,.10)";gx.fillRect(gr2()*128,gr2()*128,2+gr2()*3,2+gr2()*3)}const gt=new T.CanvasTexture(gc);gt.wrapS=gt.wrapT=T.RepeatWrapping;gt.repeat.set(240,36);gt.encoding=T.sRGBEncoding;const lawn=flat(1200,180,0xFFFFFF,0,140,0.03);lawn.material.map=gt;lawn.material.needsUpdate=true}flat(1200,3,0xD9CFB4,0,72,0.05);flat(1200,14,0x6F767D,0,-63,0.03);flat(1200,6,0xBFC3C2,0,-53,0.035);flat(1200,6,0xBFC3C2,0,-73,0.035);
    for(let i=-40;i<40;i++){const d=new T.Mesh(new T.PlaneGeometry(4,0.25),new T.MeshBasicMaterial({color:0xF2F2F2}));d.rotation.x=-Math.PI/2;d.position.set(i*10,0.05,-63);R3.scene.add(d)}
    const cm=new T.MeshStandardMaterial({color:0xE9E6DF,roughness:1}),cr=rng(3);                 // indicative context north of the road
    for(let x=-250;x<260;x+=64){const w=44+cr()*12,h=13+cr()*7,b=new T.Mesh(new T.BoxGeometry(w,h,16),cm);b.position.set(x+cr()*6,h/2,-92);b.castShadow=true;b.receiveShadow=true;R3.scene.add(b)}
    R3.camera=new T.PerspectiveCamera(50,16/9,0.5,2500)}
  if(R3.group){R3.scene.remove(R3.group);R3.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>{if(m.map)m.map.dispose();m.dispose()})})}
  const G=R3.group=new T.Group(),tex=facadeTex(v.mat,v.wwr),roofCol=mix(PAL_LIGHT.roof,"#6FA06B",v.green*0.85),roofM=new T.MeshStandardMaterial({color:roofCol,roughness:1}),none=new T.MeshBasicMaterial({visible:false});
  const side=len=>{const t=tex.clone();t.needsUpdate=true;t.repeat.set(Math.max(1,Math.round(len/3.6)),v.storeys);return new T.MeshStandardMaterial({map:t,roughness:.9})};
  for(const b of M.boxes){const mL=side(b.L),mD=side(b.D),m=new T.Mesh(new T.BoxGeometry(b.L,b.h,b.D),[mD,mD,roofM,none,mL,mL]);
    m.position.set(b.cx-120,b.h/2,b.cy-50);m.rotation.y=-b.ang;m.castShadow=true;m.receiveShadow=true;G.add(m);
    const p=new T.Mesh(new T.BoxGeometry(b.L+0.3,0.5,b.D+0.3),new T.MeshStandardMaterial({color:mix(PAL_LIGHT.m[v.mat],"#000000",.12),roughness:1}));p.position.set(b.cx-120,b.h+0.25,b.cy-50);p.rotation.y=-b.ang;p.castShadow=true;G.add(p)}
  const trunkM=new T.MeshStandardMaterial({color:0x5E4E40,roughness:1}),crownM=new T.MeshStandardMaterial({color:0x4F8A4B,roughness:1}),crownM2=new T.MeshStandardMaterial({color:0x6FA35C,roughness:1}),tr=rng(21);
  const more=[];for(let i=0;i<70;i++){const p=[-190+tr()*620,126+tr()*150];if(Math.hypot(p[0]-82,p[1]-166)>34)more.push(p)}
  siteTrees(M).concat(ROAD_TREES,PARK_TREES,more).forEach((t,i)=>{const s=0.75+tr()*0.55,tk=new T.Mesh(new T.CylinderGeometry(.2,.28,3.2*s,6),trunkM),mat=i%3?crownM:crownM2,cr=new T.Mesh(new T.SphereGeometry(2.5*s,12,9),mat),c2=new T.Mesh(new T.SphereGeometry(1.7*s,10,8),mat);
    tk.position.set(t[0]-120,1.6*s,t[1]-50);cr.position.set(t[0]-120,3.2*s+1.7*s,t[1]-50);cr.scale.y=1.12;c2.position.set(t[0]-120+1.3*s,3.2*s+2.9*s,t[1]-50-0.8*s);tk.castShadow=cr.castShadow=c2.castShadow=true;G.add(tk,cr,c2)});
  const pm=[0x3B4A5A,0x7A4B3A,0x4F5D4A,0x8A7A5C].map(c=>new T.MeshStandardMaterial({color:c,roughness:1}));                       // people for scale
  for(let i=0;i<22;i++){const x=-110+tr()*230,z=i<14?60+tr()*14:-52-tr()*2,b=new T.Mesh(new T.CylinderGeometry(.2,.24,1.3,8),pm[i%4]),h=new T.Mesh(new T.SphereGeometry(.14,8,6),pm[i%4]);
    b.position.set(x,0.67,z);h.position.set(x,1.55,z);b.castShadow=true;G.add(b,h)}
  R3.scene.add(G);r3Draw();r3Keep()}
function r3Draw(){if(!R3.renderer||!R3.scene)return;const box=$("#r3d");if(!box)return;const w=box.clientWidth,h=box.clientHeight||w*9/16;R3.renderer.setSize(w,h,false);R3.camera.aspect=w/h;R3.camera.updateProjectionMatrix();
  const c=R3.cam,az=c.az*deg,el=c.el*deg;R3.camera.position.set(c.t[0]+c.dist*Math.cos(el)*Math.sin(az),Math.max(1.6,c.t[1]+c.dist*Math.sin(el)),c.t[2]-c.dist*Math.cos(el)*Math.cos(az));
  R3.camera.lookAt(c.t[0],c.t[1],c.t[2]);R3.renderer.render(R3.scene,R3.camera)}
