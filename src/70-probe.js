/* ================================================================== Probe */
const realTrials=()=>S.trials;
function nextProbe(){
  const famCount=Array(NFAM).fill(0);DATA.forEach(d=>{if(S.visited.has(d.id))famCount[d.fam]++});
  const minF=famCount.indexOf(Math.min(...famCount)),fam=SRND()<0.6?minF:Math.floor(SRND()*NFAM),pool=DATA.filter(d=>d.fam===fam);
  const d=pool[Math.floor(SRND()*pool.length)],kid=focusNext(),ki=K[kid],kp=KPIS[ki];
  S.probe={d,ki,conf:"mid",revealed:false,start:performance.now()};
  renderProbeView();
  $("#probeParams").innerHTML=VARS.map(vr=>`<dt>${vr.label.replace(", target","")}</dt><dd>${vr.type==="cat"?vr.opts[d.v[vr.id]]:(vr.id==="ori"&&!ORIENTED(d.v)?"follows the site":vr.fmt(d.v[vr.id]))}</dd>`).join("");
  $("#probeCount").textContent="Trial "+(S.trials.length+1);$("#probeQ").textContent="Estimate: "+kp.label.toLowerCase();
  const ck=curKPI()[ki];$("#probeAnchor").textContent="For reference, your current scheme has "+fmtK(kp,ck)+".";
  const sl=$("#probeSlider"),lo=kmin[ki],hi=kmax[ki];sl.min=lo;sl.max=hi;sl.step=(hi-lo)/200;sl.value=clamp(ck,lo,hi);$("#probeVal").textContent=fmtK(kp,+sl.value);
  $("#probeReveal").hidden=true;$("#btnReveal").disabled=false;$$("#probeConf button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.c==="mid")));
  S.visited.add(d.id);renderCoverage();logEv("probe_start",{id:d.id,kpi:kp.id});
}
function renderProbeView(){if(!S.probe)return;drawInto($("#probeView"),S.probeView,S.probe.d.v);$$("[data-pv]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.pv===S.probeView)))}
$$("[data-pv]").forEach(b=>b.addEventListener("click",()=>{S.probeView=b.dataset.pv;renderProbeView()}));
$("#probeSlider").addEventListener("input",e=>{if(S.probe)$("#probeVal").textContent=fmtK(KPIS[S.probe.ki],+e.target.value)});
$("#probeConf").addEventListener("click",e=>{const b=e.target.closest("button");if(!b||!S.probe)return;S.probe.conf=b.dataset.c;$$("#probeConf button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
$("#btnReveal").addEventListener("click",()=>{const p=S.probe;if(!p||p.revealed)return;p.revealed=true;
  const kp=KPIS[p.ki],pred=+$("#probeSlider").value,act=p.d.k[p.ki],err=Math.abs(pred-act)/(kmax[p.ki]-kmin[p.ki])*100;
  const tr={n:S.trials.length+1,kpi:kp.id,pred:+pred.toFixed(2),act,err:+err.toFixed(2),conf:p.conf,hints:S.hintCount-S.hintMark,ms:Math.round(performance.now()-p.start),id:p.d.id};
  S.trials.push(tr);S.hintMark=S.hintCount;focusObserve(kp.id,err);saveLearn();logEv("probe_reveal",tr);
  const verdict=err<8?"Very close":err<18?"Close":"Far off";
  $("#probeReveal").innerHTML=`<div class="eyebrow">${verdict}: off by ${err.toFixed(0)}% of the range</div><div class="bigval" style="font-size:20px">${fmtK(kp,act)} <span class="muted small">you said ${fmtK(kp,pred)}</span></div><p class="small" style="margin:6px 0 0">${esc(explainKPI(kp.id,p.d))}</p>`;
  $("#probeReveal").hidden=false;$("#btnReveal").disabled=true;updateFade();renderEvolve();renderProbeStats();checkTriggers("probe",{tr})});
$("#btnNextProbe").addEventListener("click",nextProbe);
$("#btnLoadProbe").addEventListener("click",()=>{if(S.probe)loadVariant(S.probe.d,"probe")});
function explainKPI(id,d){const v=d.v,k=evaluate(v),M=k.M,H=M.H,GFA=M.area*v.storeys,homes=k[K.homes],spaces=homes*v.park,m=MAT[v.mat];
  switch(id){
    case"ec":return`The structure sets the base: ${m.name.toLowerCase()} starts at ${m.ec} kgCO₂e/m². The façade adds about ${Math.round(k.fac*(50+50*v.wwr))} and the ${Math.round(spaces)} underground parking spaces add about ${Math.round(spaces*9000/GFA)}${k.highRise?", plus a surcharge above the high-rise limit":""}.`;
    case"sun":return`The buildings are ${H.toFixed(0)} m high, so at noon on 21 March they cast a shadow about ${(H*sunAt(12).len).toFixed(0)} m long, and longer ones in the morning and afternoon. Open ground counts when it gets at least two hours of sun that day.`;
    case"heat":return`Compactness matters most. This scheme has ${k.AV.toFixed(2)} m² of envelope per m³ of volume, and ${Math.round(v.wwr*100)}% glazing adds losses. Unobstructed south-facing glazing gives some of that back as solar gain.`;
    case"homes":return`The footprint of ${Math.round(M.area).toLocaleString("en-GB")} m² times ${v.storeys} storeys gives ${Math.round(GFA).toLocaleString("en-GB")} m² of floor area. 78% of it is usable, at 72 m² per home.`;
    case"cost":return`${m.name} starts at ${m.cost.toLocaleString("en-GB")} €/m². The façade adds about ${Math.round(k.fac*(300+600*v.wwr))} €/m² at ${Math.round(v.wwr*100)}% glazing, and ${v.park.toFixed(2)} underground spaces per home add about ${Math.round(spaces*38000/GFA)} €/m²${k.highRise?", with 10% on top above the high-rise limit":""}.`;
    case"day":return`A window passes when the building opposite stays below a line that rises at 25° from it. At ${H.toFixed(0)} m height the ground floor needs a clear distance of about ${((H-1.55)/T25).toFixed(0)} m, while buildings here keep at least ${M.gmin.toFixed(0)} m.`;
    case"quiet":return`A piece of façade counts as shielded when no straight line reaches it from the road. Closed blocks shield their courtyards, while free-standing buildings let the noise pass between them.`;
    case"soil":return`${Math.round(SITE.A-M.area).toLocaleString("en-GB")} m² stay open and a quarter of that is paved. The garage for ${Math.round(spaces)} cars needs ${Math.round(spaces*30).toLocaleString("en-GB")} m²; it lies under the buildings first, and anything beyond their ${Math.round(M.area).toLocaleString("en-GB")} m² seals open ground.`;
    default:return""}}
function renderProbeStats(){const real=S.trials;if(!real.length){$("#pStats").textContent="no trials yet";return}
  const l=real.slice(-5);$("#pStats").textContent=`${real.length} trials, mean error of the last ${l.length}: ${(l.reduce((a,t)=>a+t.err,0)/l.length).toFixed(0)}%`}
function famCounts(){const cnt=Array(NFAM).fill(0);DATA.forEach(d=>{if(S.visited.has(d.id))cnt[d.fam]++});return cnt}
function renderCoverage(){
  const cnt=famCounts(),mx=Math.max(3,...cnt);
  $("#coverage").innerHTML=FAM.map(f=>`<div class="r"><span><span class="dot" style="background:${famColor(f.j)}"></span> ${esc(f.name)}</span><span class="track"><i style="width:${cnt[f.j]/mx*100}%;background:${famColor(f.j)}"></i></span><span class="mono">${cnt[f.j]}</span></div>`).join("");
  if(!$("#view-S").hidden)renderFamilies();
}
const JTAGS=["homes","sun","daylight","carbon","cost","quiet","open space","gut feeling"];
function renderJournal(){
  if(!S.shortlist.length){$("#journal").innerHTML="No shortlisted schemes yet. Shortlist one under Curate, then note here why you chose it.";return}
  $("#journal").innerHTML=S.shortlist.map((s,i)=>{const d=DATA[s.id];return`<div class="card" style="margin-top:8px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(paramsText(d.v))}</b><span class="mono small">chosen over ${s.rejected.length} others</span></div>
    <div class="small muted">Why did you choose it?</div><div class="chips">${JTAGS.map(t=>`<button class="chip" type="button" data-j="${i}" data-tag="${t}" aria-pressed="${s.reasons.includes(t)}">${t}</button>`).join("")}</div>
    <label class="small muted" for="jn-${i}">What would change your mind?</label><input id="jn-${i}" data-jn="${i}" type="text" value="${esc(s.note)}" style="border:1px solid var(--line);border-radius:6px;padding:6px 8px;background:var(--surface)">
    <div><button class="btn sec" type="button" data-jopen="${s.id}">Open on the design board</button></div></div>`}).join("");
}
$("#journal").addEventListener("click",e=>{const o=e.target.closest("[data-jopen]");if(o){loadVariant(DATA[+o.dataset.jopen],"journal");openBoard();return}
  const b=e.target.closest("[data-tag]");if(!b)return;const s=S.shortlist[+b.dataset.j],t=b.dataset.tag;
  s.reasons=s.reasons.includes(t)?s.reasons.filter(x=>x!==t):[...s.reasons,t];b.setAttribute("aria-pressed",String(s.reasons.includes(t)));logEv("journal_reason",{id:s.id,reasons:s.reasons})});
$("#journal").addEventListener("change",e=>{const i=e.target.dataset.jn;if(i==null)return;S.shortlist[+i].note=e.target.value;logEv("journal_note",{id:S.shortlist[+i].id,note:e.target.value})});
