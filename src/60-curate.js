/* ================================================================== Curate */
const CUR={feasible:[],front:[],band:[],options:[],archive:{},suggest:null};
const saveLearn=()=>store.set("learn",learnState());
function renderObjChips(){
  $("#objChips").innerHTML=KPIS.map(k=>`<button class="chip" type="button" data-k="${k.id}" aria-pressed="${S.obj.includes(k.id)}">${k.dir>0?"more":"less"}: ${k.short.toLowerCase()}</button>`).join("");
  const fld=(id,label,out,min,max,step,val)=>`<div class="field" style="margin:0"><label for="c-${id}">${label}</label><output id="o-${id}">${out}</output><input type="range" id="c-${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  $("#consBox").innerHTML=fld("farMin","Lowest density (GFZ)",S.cons.farMin.toFixed(1),0.8,3.5,0.1,S.cons.farMin)+fld("farMax","Highest density (GFZ)",S.cons.farMax.toFixed(1),1.2,4.2,0.1,S.cons.farMax)
   +fld("minHomes","At least this many homes",S.cons.minHomes,0,900,25,S.cons.minHomes)+fld("minAff","At least this many affordable homes",S.cons.minAff,0,300,10,S.cons.minAff)
   +fld("eps","Width of the near-optimal band",Math.round(S.eps*100)+"%",0,0.15,0.01,S.eps)
   +`<div class="field" style="margin:0"><label id="l-hr">No high-rise (top floor at most 22 m)</label><output></output><div class="seg" role="group" aria-labelledby="l-hr"><button type="button" id="c-hr" aria-pressed="${S.cons.noHighRise}">${S.cons.noHighRise?"On":"Off"}</button></div></div>`;
  ["farMin","farMax","minAff","minHomes"].forEach(id=>{const el=$("#c-"+id);el.addEventListener("input",()=>{S.cons[id]=+el.value;$("#o-"+id).textContent=id.startsWith("far")?(+el.value).toFixed(1):el.value;curate()});
    el.addEventListener("change",()=>{logEv("constraint",{...S.cons});checkTriggers("curate")})});
  const e=$("#c-eps");e.addEventListener("input",()=>{S.eps=+e.value;$("#o-eps").textContent=Math.round(S.eps*100)+"%";curate()});
  $("#c-hr").addEventListener("click",()=>{S.cons.noHighRise=!S.cons.noHighRise;renderObjChips();curate();logEv("constraint",{...S.cons});checkTriggers("curate")});
}
$("#objChips").addEventListener("click",e=>{const b=e.target.closest(".chip");if(!b)return;const id=b.dataset.k;
  if(S.obj.includes(id)){if(S.obj.length<=2){toast("Keep at least two goals");return}S.obj=S.obj.filter(x=>x!==id)}else{if(S.obj.length>=6){toast("With more than six goals almost every scheme is on the front");return}S.obj.push(id)}
  b.setAttribute("aria-pressed",String(S.obj.includes(id)));logEv("goals",{obj:[...S.obj]});curate()});
const isFeasible=d=>{const far=d.k[K.far];return far>=S.cons.farMin&&far<=S.cons.farMax&&!(S.cons.noHighRise&&(d.v.storeys-1)*FLOOR>22)&&d.k[K.aff]>=S.cons.minAff&&d.k[K.homes]>=S.cons.minHomes};
function curate(){
  const F=DATA.filter(isFeasible);CUR.feasible=F;const idx=S.obj.map(id=>K[id]);CUR.suggest=null;
  if(!F.length){CUR.front=[];CUR.band=[];CUR.options=[];CUR.archive={};renderCurate();return}
  const lo=idx.map(i=>Math.min(...F.map(d=>d.k[i]))),hi=idx.map(i=>Math.max(...F.map(d=>d.k[i])));
  F.forEach(d=>{d.g=idx.map((i,q)=>{const n=(d.k[i]-lo[q])/((hi[q]-lo[q])||1);return KPIS[i].dir>0?n:1-n});d.score=d.g.reduce((a,b)=>a+b,0)/d.g.length});
  const front=F.filter(a=>!F.some(b=>b!==a&&b.g.every((x,q)=>x>=a.g[q])&&b.g.some((x,q)=>x>a.g[q])));
  const band=F.filter(a=>front.some(p=>Math.max(...p.g.map((x,q)=>x-a.g[q]))<=S.eps));
  CUR.front=front;CUR.band=band;
  const arch={};band.forEach(d=>{const key=d.v.typ+"-"+d.v.mat;if(!arch[key]||d.score>arch[key].score)arch[key]=d});CUR.archive=arch;
  const learned=PREF.pairs.length>=3;if(learned)band.forEach(d=>d.u=prefUtility(d.z));
  const byFit=S.rank==="fit"&&learned;
  let opts=Object.values(arch).sort((a,b)=>byFit?b.u-a.u:b.score-a.score).slice(0,6);
  if(PREF.pairs.length>=5){const have=new Set(opts.map(d=>d.id));let s=null;band.forEach(d=>{if(!have.has(d.id)&&(!s||d.u>s.u))s=d});
    if(s&&s.u>Math.min(...opts.map(d=>d.u))){CUR.suggest=s.id;opts=opts.slice(0,5).concat([s])}}
  CUR.options=opts;renderCurate();
}
function fitPct(d){const us=CUR.band.map(x=>x.u).sort((a,b)=>a-b);let r=0;while(r<us.length&&us[r]<=d.u)r++;return Math.round(r/us.length*100)}
const miniAxo=v=>{const r=axoSVG(v,massing(v),pal(),1);return`<svg class="mini" viewBox="${r.vb}" aria-hidden="true">${r.svg}</svg>`};
function renderCurate(){
  $("#cStats").innerHTML=`<span>Feasible <b>${CUR.feasible.length}</b></span><span>Pareto front <b>${CUR.front.length}</b></span><span>Near-optimal band <b>${CUR.band.length}</b></span><span>Niches filled <b>${Object.keys(CUR.archive).length} of 15</b></span>`;
  let t=`<table><thead><tr><th></th>${MAT.map(m=>`<th>${m.name}</th>`).join("")}</tr></thead><tbody>`;
  TYP.forEach((ty,i)=>{t+=`<tr><th>${ty.name}</th>`;MAT.forEach((m,j)=>{const d=CUR.archive[i+"-"+j];
    if(!d)t+=`<td><button class="empty" type="button" disabled aria-label="No near-optimal scheme in this niche">none</button></td>`;
    else{const a=0.18+0.8*d.score;t+=`<td><button type="button" data-id="${d.id}" style="background:color-mix(in srgb, var(--accent) ${Math.round(a*70)}%, var(--surface));color:${a>0.62?"var(--accent-ink)":"var(--ink)"}"><span>${(d.score*100).toFixed(0)}</span><span style="font-size:10px;opacity:.85">${d.v.storeys} storeys</span></button></td>`}});t+=`</tr>`});
  $("#archive").innerHTML=t+`</tbody></table>`;
  S.shown=CUR.options.map(d=>d.id);const learned=PREF.pairs.length>=3;
  $$("#rankSeg button").forEach(b=>{b.setAttribute("aria-pressed",String(b.dataset.r===S.rank));if(b.dataset.r==="fit")b.disabled=!learned});
  $("#rankNote").textContent=learned?"Fit is where a scheme ranks within the near-optimal band according to the priorities the system has learned from your choices. Shortlisting counts as a choice against the other options shown.":"Shortlisting a scheme tells the system that you prefer it to the other options shown. After three choices it can order the options by learned fit.";
  $("#cards").innerHTML=CUR.options.length?CUR.options.map(d=>{const sl=S.shortlist.some(s=>s.id===d.id),sug=d.id===CUR.suggest;
    return`<article class="card${sl?" short":""}"${sug?' style="border-color:var(--sys)"':""}><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><h3>${TYP[d.v.typ].name}, ${MAT[d.v.mat].name.toLowerCase()}</h3><span class="mono small" title="Balanced score">${(d.score*100).toFixed(0)}</span></div>
      ${miniAxo(d.v)}
      <div class="small muted"><span class="dot" style="background:${famColor(d.fam)}"></span> ${esc(FAM[d.fam].name)}, ${d.v.storeys} storeys, GRZ ${d.v.cov.toFixed(2)}</div>
      ${sug?`<div class="small" style="color:var(--sys);font-weight:600">Suggested from your earlier choices</div>`:""}
      <dl>${S.obj.map(id=>`<dt>${KPIS[K[id]].short}</dt><dd>${fmtK(KPIS[K[id]],d.k[K[id]])}</dd>`).join("")}${learned?`<dt style="color:var(--sys)">Learned fit</dt><dd style="color:var(--sys)">${fitPct(d)}</dd>`:""}</dl>
      <div class="acts"><button class="btn sec" type="button" data-open="${d.id}">Open</button><button class="btn" type="button" data-short="${d.id}" ${sl?"disabled":""}>${sl?"Shortlisted":"Shortlist"}</button></div></article>`}).join("")
    :`<p class="muted">No scheme meets these limits. Loosen the density or the number of homes, or ask the guide which limit is the tight one.</p>`;
  if(!S.duel||!isFeasible(S.duel.a)||!isFeasible(S.duel.b))nextDuel();else renderDuel();
  drawMaps();
}
$("#archive").addEventListener("click",e=>{const b=e.target.closest("button[data-id]");if(b)loadVariant(DATA[+b.dataset.id],"archive")});
$("#cards").addEventListener("click",e=>{const o=e.target.closest("[data-open]");if(o){loadVariant(DATA[+o.dataset.open],"option");return}
  const s=e.target.closest("[data-short]");if(s)shortlist(DATA[+s.dataset.short])});
$("#rankSeg").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.disabled)return;S.rank=b.dataset.r;logEv("rank",{rank:S.rank});curate()});
function shortlist(d){
  const others=S.shown.filter(id=>id!==d.id).map(id=>DATA[id]);
  const entry={id:d.id,t:new Date().toISOString(),obj:[...S.obj],cons:{...S.cons},rejected:others.map(o=>o.id),reasons:[],note:"",predicted:others.map(o=>+prefPredict(d.z,o.z).toFixed(3))};
  others.forEach(o=>prefObserve(d.z,o.z,"shortlist"));saveLearn();
  S.shortlist.push(entry);logEv("shortlist",{id:d.id,rejected:entry.rejected,predicted:entry.predicted});curate();renderJournal();renderEvolve();
  toast("Shortlisted. You can note your reasons in the decision journal under Probe.");checkTriggers("shortlist",{d});
}

/* ---- pairwise comparisons: the system predicts, the designer answers ---- */
function nextDuel(){
  const pool=CUR.band.length>=8?CUR.band:CUR.feasible.length>=2?CUR.feasible:DATA;let best=null,bs=-1e9;
  const kind=S.compares.length%2===0?"test":"teach";             // test pairs are random, teaching pairs are the most uncertain
  for(let i=0;i<60;i++){const a=pool[Math.floor(SRND()*pool.length)],b=pool[Math.floor(SRND()*pool.length)];
    if(a===b||(a.v.typ===b.v.typ&&a.v.mat===b.v.mat&&Math.abs(a.v.storeys-b.v.storeys)<2))continue;
    const key=Math.min(a.id,b.id)+"-"+Math.max(a.id,b.id);if(nextDuel.seen.has(key))continue;
    const p=prefPredict(a.z,b.z),sc=kind==="test"?SRND():-Math.abs(p-0.5)+0.01*SRND();if(sc>bs){bs=sc;best={a,b,p,key,kind}}}
  S.duel=best;if(best)nextDuel.seen.add(best.key);renderDuel();
}
nextDuel.seen=new Set();
function renderDuel(){
  const sc=prefScore();$("#duelStats").textContent=sc.n?`${sc.n} choices`+(sc.nLast?`, ${Math.round(sc.accLast*100)}% of the last ${sc.nLast} test choices predicted`:""):"no choices yet";
  const d=S.duel;if(!d){$("#duel").innerHTML=`<p class="muted small">Not enough different schemes within the current limits.</p>`;return}
  const diff=KPIS.map((k,i)=>[Math.abs(d.a.z[i]-d.b.z[i]),i]).filter(x=>x[1]!==K.far).sort((x,y)=>y[0]-x[0]).slice(0,5).map(x=>x[1]).sort((x,y)=>x-y);
  const card=(x,o,side)=>`<button class="card" type="button" data-side="${side}"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${side}: ${TYP[x.v.typ].name}, ${MAT[x.v.mat].name.toLowerCase()}</h3><span class="mono small">${x.v.storeys} storeys</span></div>${miniAxo(x.v)}
    <dl>${diff.map(i=>{const better=(x.k[i]-o.k[i])*KPIS[i].dir>0;return`<dt>${KPIS[i].short}</dt><dd style="${better?"font-weight:600;color:var(--good)":""}">${fmtK(KPIS[i],x.k[i])}</dd>`}).join("")}</dl></button>`;
  $("#duel").innerHTML=card(d.a,d.b,"A")+card(d.b,d.a,"B");
}
$("#duel").addEventListener("click",e=>{const c=e.target.closest("[data-side]");if(!c||!S.duel)return;const d=S.duel,pickA=c.dataset.side==="A",ch=pickA?d.a:d.b,ot=pickA?d.b:d.a;
  const p=prefObserve(ch.z,ot.z,d.kind);saveLearn();const sc=prefScore(),exp=d.p===0.5?null:(d.p>0.5?"A":"B"),conf=Math.round(Math.max(d.p,1-d.p)*100);
  S.compares.push({chosen:ch.id,other:ot.id,kind:d.kind,p:+p.toFixed(3),obj:[...S.obj],cons:{...S.cons},t:new Date().toISOString()});logEv("compare",{chosen:ch.id,other:ot.id,p_chosen:+p.toFixed(3)});
  const n=$("#duelNote");n.hidden=false;
  n.textContent=(exp?`The system expected ${exp} with ${conf}% confidence, which was ${p>0.5?"right":"wrong"}. `:"The system had no expectation yet. ")+(sc.nLast?`It has predicted ${Math.round(sc.accLast*100)}% of your last ${sc.nLast} test choices. `:"")+(d.kind==="teach"?"This was a pair it was unsure about, so your answer taught it a lot.":"This pair was drawn at random to test it.")+(sc.n===3?" It can now order the options by learned fit.":"");
  S.duel=null;curate();renderEvolve()});
$("#duelSkip").addEventListener("click",()=>{logEv("compare_skip",{});nextDuel()});
