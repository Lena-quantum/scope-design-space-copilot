/* ================================================================== brief intake */
const EXAMPLE_BRIEF=`Quartier am Park: example brief

The city wants at least 450 homes on the site, and 40 % of them must be subsidised. The density should stay between GFZ 1.8 and 2.8. No building may count as a high-rise.

Priorities, in this order: low embodied carbon, good daylight in the homes, sunny courtyards and protection from the noise of the main road. Construction cost has to stay moderate.

The brief also asks for a kindergarten on a ground floor and for a mobility hub at the north-east corner.`;
const GOAL_WORDS={ec:/carbon|co2|co₂|climate|klima|graue energie/,cost:/cost|budget|kosten|afford to build|economical/,day:/daylight|tageslicht/,sun:/sun|besonn|sonnig/,quiet:/noise|quiet|lärm|ruhig/,soil:/unsealed|soil|versiegel|infiltrat/,open:/open space|freiraum|freifläche/,heat:/heating|energy demand|heizw|energiebedarf/,homes:/as many homes|maximi[sz]e homes|möglichst viele wohnungen/,aff:/affordable|subsidi|gefördert|sozial/};
function parseBriefRules(t){const s=t.toLowerCase().replace(/,(\d)/g,".$1"),r={farMin:null,farMax:null,minHomes:null,minAffordableHomes:null,affordableSharePct:null,noHighRise:null,goals:[],unsupported:[]};let m;
  if((m=s.match(/(?:gfz|far|density)[^.\d]{0,40}(\d(?:\.\d+)?)\s*(?:and|to|bis|und|–|-)\s*(\d(?:\.\d+)?)/))){r.farMin=+m[1];r.farMax=+m[2]}
  else{if((m=s.match(/(?:gfz|far)[^.\d]{0,25}(?:at least|min\w*|mindestens)[^.\d]{0,10}(\d(?:\.\d+)?)/)))r.farMin=+m[1];if((m=s.match(/(?:gfz|far)[^.\d]{0,25}(?:at most|max\w*|höchstens)[^.\d]{0,10}(\d(?:\.\d+)?)/)))r.farMax=+m[1]}
  if((m=s.match(/(\d{2,4})\s*(?:homes|dwellings|units|apartments|flats|wohnungen|wohneinheiten)/)))r.minHomes=+m[1];
  if((m=s.match(/(\d{1,2})\s*%[^.]{0,40}(?:subsidi|affordable|gefördert|sozial)/))||(m=s.match(/(?:subsidi|affordable|gefördert|sozial)[^.]{0,40}?(\d{1,2})\s*%/)))r.affordableSharePct=+m[1];
  if(/no (?:building may count as a )?high-?rise|kein hochhaus|keine hochhäuser|below the high-?rise/.test(s))r.noHighRise=true;
  const pos=Object.entries(GOAL_WORDS).map(([id,re])=>[id,s.search(re)]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1]);r.goals=pos.map(x=>x[0]).slice(0,6);
  [["kindergarten|kita|nursery","a kindergarten"],["mobility hub|mobilitätsstation","a mobility hub"],["retail|shops|einzelhandel|gewerbe","commercial uses"],["school|schule","a school"],["tree preservation|bestandsbäume","existing trees"]].forEach(([re,name])=>{if(new RegExp(re).test(s))r.unsupported.push(name)});
  return r}
async function parseBrief(t){
  if(S.sample){try{const r=await S.sample.json(`Extract the requirements of this architectural design brief for a housing site. Answer with one JSON object only, with these keys: "farMin" and "farMax" (floor area ratio / GFZ limits, numbers or null), "minHomes" (number or null), "minAffordableHomes" (number or null), "affordableSharePct" (number 0-100 or null), "noHighRise" (true, false or null), "goals" (array of at most 6 ids, most important first, chosen only from: homes = many homes, aff = many affordable homes, sun = sunlit open space, day = daylight in the homes, heat = low heating demand, ec = low embodied carbon, cost = low construction cost, open = open space per resident, soil = unsealed ground, quiet = protection from road noise), "unsupported" (array of short phrases naming requirements that none of these keys can express). Use null when the brief says nothing. Do not invent requirements.\n\nBRIEF:\n${t.slice(0,6000)}`,{modelTier:"default"});
      if(r&&typeof r==="object"){r.goals=(r.goals||[]).filter(g=>g in K&&g!=="far").slice(0,6);r.unsupported=(r.unsupported||[]).map(String).slice(0,8);r.by="Claude";return r}}catch(e){}}
  const r=parseBriefRules(t);r.by="keyword rules";return r}
function briefItems(r){const it=[];
  if(r.farMin!=null||r.farMax!=null)it.push(["Density",`GFZ ${r.farMin!=null?r.farMin:"any"} to ${r.farMax!=null?r.farMax:"any"}`]);
  if(r.minHomes!=null)it.push(["Homes",`at least ${r.minHomes}`]);
  if(r.affordableSharePct!=null)it.push(["Affordable share",`${r.affordableSharePct}%${r.minHomes?", which is at least "+Math.round(r.minHomes*r.affordableSharePct/100)+" homes":""}`]);
  else if(r.minAffordableHomes!=null)it.push(["Affordable homes",`at least ${r.minAffordableHomes}`]);
  if(r.noHighRise)it.push(["Height","no high-rise, top floor at most 22 m above ground"]);
  if(r.goals&&r.goals.length)it.push(["Goals",r.goals.map(g=>KPIS[K[g]].short.toLowerCase()).join(", ")]);
  return it}
function applyBrief(r,text){
  if(r.farMin!=null)S.cons.farMin=clamp(+r.farMin,0.8,3.5);if(r.farMax!=null)S.cons.farMax=clamp(+r.farMax,1.2,4.2);
  if(r.minHomes!=null)S.cons.minHomes=clamp(Math.round(r.minHomes/25)*25,0,900);
  const affN=r.affordableSharePct!=null&&r.minHomes?r.minHomes*r.affordableSharePct/100:r.minAffordableHomes;if(affN!=null)S.cons.minAff=clamp(Math.round(affN/10)*10,0,300);
  if(r.affordableSharePct!=null){S.cur.aff=clamp(Math.round(r.affordableSharePct/5)*5/100,0,0.5)}
  if(r.noHighRise!=null)S.cons.noHighRise=!!r.noHighRise;
  if(r.goals&&r.goals.length>=2)S.obj=r.goals.slice(0,6);else if(r.goals&&r.goals.length===1&&!S.obj.includes(r.goals[0]))S.obj=[r.goals[0],...S.obj].slice(0,6);
  S.brief={text,read:r};logEv("brief_applied",{read:r});$("#drawer").hidden=true;renderObjChips();changed("edit");curate();setTab("C");toast("The brief now sets the limits and goals under Curate.")}
function openBrief(){
  openDrawer(`<h2 id="drawerTitle">Load a brief</h2><p>Paste the text of a brief or open a text file. The tool reads the requirements it can represent, shows you what it understood, and applies them as limits and goals only after you confirm. The site stays Quartier am Park.</p>
  <textarea class="brief" id="briefText" aria-label="Brief text" placeholder="Paste the brief here">${S.brief?esc(S.brief.text):""}</textarea>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" type="button" id="briefRead">Read the brief</button><button class="btn sec" type="button" id="briefExample">Use the example brief</button><label class="btn sec" style="cursor:pointer">Open a text file<input type="file" id="briefFile" accept=".txt,.md,.text,text/plain" hidden></label></div>
  <p class="note">Text and Markdown files can be opened directly. For a PDF or Word file, copy the text in. ${S.sample?"Claude reads the brief when you allow it.":"In this view the brief is read with keyword rules, which catch numbers and common terms in English and German."}</p>
  <div id="briefOut"></div>`);
  $("#briefExample").onclick=()=>{$("#briefText").value=EXAMPLE_BRIEF};
  $("#briefFile").onchange=e=>{const f=e.target.files[0];if(!f)return;const rd=new FileReader();rd.onload=()=>{$("#briefText").value=String(rd.result).slice(0,20000)};rd.readAsText(f)};
  $("#briefRead").onclick=async()=>{const t=$("#briefText").value.trim(),out=$("#briefOut");if(!t){toast("Paste a brief first.");return}
    out.innerHTML=`<p class="muted">Reading…</p>`;const r=await parseBrief(t),it=briefItems(r);
    out.innerHTML=`<h3>What the tool understood</h3>${it.length?`<ul class="under">${it.map(i=>`<li><b>${i[0]}</b><span>${esc(i[1])}</span></li>`).join("")}</ul>`:`<p>No requirement was recognised that this tool can represent.</p>`}
      ${r.unsupported&&r.unsupported.length?`<p class="note warn">Not represented in this tool: ${esc(r.unsupported.join(", "))}.</p>`:""}<p class="note">Read by ${r.by}. Check it against the brief before you apply it.</p>
      ${it.length?`<button class="btn" type="button" id="briefApply">Apply as limits and goals</button>`:""}`;
    const ap=$("#briefApply");if(ap)ap.onclick=()=>applyBrief(r,t);logEv("brief_read",{by:r.by,items:it.length})}}
$("#btnBrief").addEventListener("click",openBrief);

/* ================================================================== tabs, drawers */
function setTab(t){S.tab=t;$$(".step").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===t)));$$(".view").forEach(v=>v.hidden=v.id!=="view-"+t);
  if(!S.viewPinned&&S.view!==TAB_VIEW[t]){S.view=TAB_VIEW[t];renderView()}
  if(t==="S")renderFamilies();if(t==="C")renderCurate();if(t==="P"&&!S.probe)nextProbe();if(t==="E"||t==="O"){renderEvolve();drawCycle()}
  if(t==="O"&&window.innerWidth<1260)$("#agent").scrollIntoView({behavior:"smooth",block:"start"});
  requestAnimationFrame(drawMaps);logEv("tab",{t})}
$$(".step").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
function openDrawer(html){$("#drawerInner").innerHTML=`<div style="display:flex;justify-content:flex-end"><button class="ghost" type="button" id="closeDrawer">Close</button></div>`+html;$("#drawer").hidden=false;$("#closeDrawer").focus();$("#closeDrawer").onclick=()=>$("#drawer").hidden=true}
$("#drawer").addEventListener("click",e=>{if(e.target.id==="drawer")$("#drawer").hidden=true});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!$("#drawer").hidden)$("#drawer").hidden=true;else if(!$("#board").hidden)closeBoard()}});
function verifyAll(){const out=$("#verifyOut"),it=sampler(SEED);let i=0,bad=0,maxd=0;const t0=performance.now();$("#btnVerify").disabled=true;
  (function step(){const end=Math.min(N_SCHEMES,i+60);
    for(;i<end;i++){const{v,M}=it.next(),k=evaluate(v,M),d=DATA[i];let ok=JSON.stringify(v)===JSON.stringify(d.v);for(let j=0;j<nK;j++){const df=Math.abs(k[j]-d.k[j]);if(df>maxd)maxd=df;if(df>1e-9)ok=false}if(!ok)bad++}
    out.textContent=`Recomputed ${i.toLocaleString("en-GB")} of ${N_SCHEMES.toLocaleString("en-GB")} schemes…`;
    if(i<N_SCHEMES&&$("#verifyOut"))setTimeout(step,0);
    else{out.textContent=`${(N_SCHEMES-bad).toLocaleString("en-GB")} of ${N_SCHEMES.toLocaleString("en-GB")} schemes were reproduced in this browser from seed ${SEED} (${it.draws.toLocaleString("en-GB")} random draws, largest deviation ${maxd.toFixed(4)}, ${((performance.now()-t0)/1000).toFixed(1)} s).`;logEv("verify",{bad,maxd,draws:it.draws})}})()}
$("#btnMethod").addEventListener("click",()=>{openDrawer(METHOD_HTML());$("#btnVerify").onclick=verifyAll});
$("#btnAbout").addEventListener("click",()=>openDrawer(ABOUT_HTML));

/* ================================================================== boot */
if(window.__SCOPE_TEST__)Object.assign(window.__SCOPE_TEST__,{S,DATA,K,KPIS,CUR,PREF,BANDIT,FOCUS,FAM,PCA,evaluate,massing,curate,setTab,nextProbe,prefScore,resumeFacts,r3Start,R3,openBoard,parseBriefRules,buildSheet,buildOBJ,buildPairs,zipStore,enc,sampler,SEED,VIEWS,pal,PAL_LIGHT,drawInto,learnReset,ask,checkTriggers,nextDuel,imagePrompt,applyBrief,parseBrief,exportZip,r3Cam,r3Draw,TYP,MAT,kmin,kmax});
$("#nVariants").innerHTML="<b>"+DATA.length.toLocaleString("en-GB")+"</b> schemes, 9 variables, 11 values";
$("#axisS").textContent="to the right: "+pcLabel(PC[0])+"; upwards: "+pcLabel(PC[1])+"; the map keeps "+Math.round((PCA.share[0]+PCA.share[1])*100)+"% of the variation";
const restored=learnRestore(store.get("learn"));
renderControls();syncControls();renderScheme();
setupMap("mapS","tipS","S");setupMap("mapC","tipC","C");calcBounds();
renderObjChips();curate();renderFamilies();renderCoverage();renderJournal();renderProbeStats();updateFade();setDials();renderEvolve();drawCycle();
{const el=addMsg("assistant","I am your guide to this design space, and I keep each message to one idea. You can set my initiative and tone above, or let me adapt to you.");finishMsg(el,null,false)}
if(restored&&PREF.pairs.length){const el=addMsg("assistant",`I still have what I learned from your ${PREF.pairs.length} earlier choices in this browser. You can reset it under Evolve.`);finishMsg(el,null,false)}
{const dm=dominance();if(dm){S.lastNudge.dom=dm.d.id;const el=addMsg("assistant",`A starting point: with the four goals selected, your scheme is beaten on every one by ${dm.by}. The Curate tab shows both.`,{nudge:true});finishMsg(el,armOf(S.init,S.tone),false)}}
let rT;window.addEventListener("resize",()=>{clearTimeout(rT);rT=setTimeout(()=>{drawMaps();if(R3.active)r3Draw()},120)});
const rerender=()=>{renderScheme();drawMaps();renderEvolve();drawCycle();if(!$("#view-C").hidden)renderCurate();renderProbeView();if(!$("#board").hidden)renderBoard(false)};
try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",rerender)}catch(_){}
new MutationObserver(rerender).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
requestAnimationFrame(drawMaps);
(async()=>{try{if(!IN_ARTIFACT)return;const s=await window.claude.use("sample");if(s){S.sample=s;$("#agentMode").textContent="Claude";setStatus("The guide can answer with Claude. Your first question asks for your permission.")}
  const dl=await window.claude.use("downloads");if(dl)S.downloads=dl}catch(_){}})();
