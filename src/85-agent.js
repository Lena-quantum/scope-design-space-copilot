/* ================================================================== Orient: the guide */
const RULES=`You are the guide inside SCOPE, a decision-support tool for early-stage urban housing design (Munich, 48.1°N; a 2.4 ha site of 240 by 100 m with a main road on the north edge and a park on the south edge). Your job is to help the designer understand trade-offs and learn the design space. You do not decide for them.
Rules, taken from a user study with four guide styles:
1. One idea per message, at most two short sentences (about 45 words). Never list steps.
2. Use concrete numbers from the CONTEXT. Do not invent data.
3. Do not tell the designer which scheme to choose. Help them compare, predict and reason.
4. STYLE.tone "neutral" means calm, factual and courteous, never commanding or curt. "supportive" means warm and encouraging, brief, no emojis.
5. STYLE.initiative "proactive" means you may end with one short question. "reactive" means you answer only what was asked and ask nothing.
6. All numbers come from simplified models. Say so briefly if the designer treats them as exact.
7. CONTEXT.learnedPriorities is what the system has inferred from the designer's choices. You may refer to it as an observation, never as a rule.
Plain text only, no markdown, no bullet points.`;
const MAXT=8;
const armOf=(init,tone)=>ARMS.findIndex(a=>a[0]===init&&a[1]===tone);
function setDials(){$$("#dialInit button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.v===S.init)));$$("#dialTone button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.v===S.tone)));
  $("#dials").classList.toggle("auto",S.guide==="adaptive");$$(".modebar button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.g===S.guide)))}
function styleNow(){if(S.guide==="adaptive"){const a=banditPick(SRND);S.init=ARMS[a][0];S.tone=ARMS[a][1];setDials();logEv("style_sampled",{arm:ARM_NAME(a)});return a}return armOf(S.init,S.tone)}
function ctx(extra){const k=curKPI(),f=curFamily(),real=S.trials,rf=resumeFacts();
  return JSON.stringify({scheme:{typology:TYP[S.cur.typ].name,storeys:S.cur.storeys,height_m:+k.M.H.toFixed(1),coverage_target:S.cur.cov,coverage_reached:+k.M.cov.toFixed(2),facade_orientation_deg_from_south:ORIENTED(S.cur)?S.cur.ori:"follows site",window_to_wall:S.cur.wwr,structure:MAT[S.cur.mat].name,affordable_share:S.cur.aff,parking_per_home:S.cur.park,green_roofs:S.cur.green,min_gap_between_buildings_m:+k.M.gmin.toFixed(1)},
    values:Object.fromEntries(KPIS.map((kp,i)=>[kp.label+(kp.unit?" ["+kp.unit+"]":""),+k[i].toFixed(kp.d||0)])),
    value_ranges_across_all_schemes:Object.fromEntries(KPIS.map((kp,i)=>[kp.id,[+kmin[i].toFixed(1),+kmax[i].toFixed(1)]])),
    family:FAM[f].name,families:FAM.map(x=>({name:x.name,schemes:x.n,weak_point:x.weak,typical:TYP[x.topT].name})),
    goals:S.obj,limits:S.cons,curate:{feasible:CUR.feasible.length,front:CUR.front.length,near_optimal_band:CUR.band.length},
    beatenBy:dominance()?.by||null,familiesOpened:famCounts(),
    probe:{trials:real.length,mean_error_last5_pct:real.length?+mean_(real.slice(-5).map(t=>t.err)).toFixed(1):null},
    learnedPriorities:rf.choices>=3?{from_choices:rf.choices,favours:rf.top.map(x=>x.kpi)}:null,...extra})}
function dominance(){const k=curKPI(),idx=S.obj.map(id=>K[id]);let best=null,margin=0;
  CUR.feasible.forEach(d=>{let all=true,sum=0;idx.forEach(i=>{const diff=(d.k[i]-k[i])*KPIS[i].dir/((kmax[i]-kmin[i])||1);if(diff<0)all=false;sum+=diff});if(all&&sum>margin){margin=sum;best=d}});
  return best&&margin>0.04?{by:paramsText(best.v),d:best,gains:idx.map(i=>KPIS[i].short.toLowerCase()+" from "+fmtK(KPIS[i],k[i])+" to "+fmtK(KPIS[i],best.k[i]))}:null}
function addMsg(role,text,opt={}){const c=$("#chat"),el=document.createElement("div");el.className="msg "+(role==="user"?"u":opt.nudge?"n":"a");
  el.innerHTML=`<small>${role==="user"?"you":opt.nudge?"guide, unprompted":"guide"}${opt.arm!=null&&S.guide==="adaptive"?" · "+ARM_NAME(opt.arm):""}</small><span></span>`;el.querySelector("span").textContent=text;
  c.appendChild(el);c.scrollTop=c.scrollHeight;return el}
function finishMsg(el,arm,more){
  if(more){const b=document.createElement("button");b.className="more";b.type="button";b.textContent="Next step";b.onclick=()=>{b.remove();ask("Give me the next step, one idea only.",true)};el.appendChild(b)}
  if(arm!=null&&arm>=0){const fb=document.createElement("div");fb.className="fb";fb.innerHTML=`<button type="button" data-r="1" aria-pressed="false">Helpful</button><button type="button" data-r="0" aria-pressed="false">Not helpful</button>`;
    fb.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||fb.dataset.done)return;fb.dataset.done="1";b.setAttribute("aria-pressed","true");banditReward(arm,b.dataset.r==="1");saveLearn();logEv("guide_rating",{arm:ARM_NAME(arm),helpful:b.dataset.r==="1"});renderEvolve()});el.appendChild(fb)}
  $("#chat").scrollTop=$("#chat").scrollHeight}
function setStatus(t){$("#agentStatus").textContent=t||""}
async function ask(q,silentUser){
  if(!q.trim())return;S.hintCount++;const arm=styleNow();
  if(!silentUser)addMsg("user",q);logEv("ask",{q});S.turns.push({role:"user",content:q});
  if(!S.sample){const a=ruleAnswer(q),el=addMsg("assistant",a,{arm});S.turns.push({role:"assistant",content:a});finishMsg(el,arm,true);renderEvolve();return}
  const el=addMsg("assistant","Thinking…",{arm}),span=el.querySelector("span");setStatus("asking Claude");$("#askBtn").disabled=true;
  const hist=S.turns.slice(-MAXT,-1),turns=[{role:"user",content:RULES},...(hist.length&&hist[0].role==="assistant"?[{role:"user",content:"(continuing)"}]:[]),...hist];
  const last={role:"user",content:`STYLE: ${JSON.stringify({initiative:S.init,tone:S.tone})}\nCONTEXT:\n${ctx()}\n\nDESIGNER: ${q}`},merged=[];
  [...turns,last].forEach(t=>{if(merged.length&&merged[merged.length-1].role===t.role)merged[merged.length-1].content+="\n\n"+t.content;else merged.push({...t})});
  try{const{text}=await S.sample(merged,{modelTier:"quick",cache:false,onText:({text})=>{span.textContent=text}});span.textContent=text;S.turns.push({role:"assistant",content:text});setStatus("")}
  catch(e){handleSampleErr(e,span,q)}
  finally{$("#askBtn").disabled=false;finishMsg(el,arm,true);renderEvolve()}}
function handleSampleErr(e,span,q){const code=e&&e.code;
  if(["not_granted","sampling_disabled","not_declared","capability_disabled","capability_removed"].includes(code)){S.sample=null;$("#agentMode").textContent="rule-based";span.textContent=ruleAnswer(q||"");setStatus("Claude is not available on this page, so the guide answers from rules.")}
  else if(code==="rate_limited"){span.textContent=e.text||"Too many requests right now. Please try again in a moment.";setStatus("rate limited")}
  else{span.textContent=e&&e.text?e.text:ruleAnswer(q||"");setStatus("Connection problem. This answer comes from rules.")}}
function ruleAnswer(q){const k=curKPI(),s=q.toLowerCase(),sup=S.tone==="supportive",pro=S.init==="proactive",M=k.M;
  const end=(t,qq)=>(sup?"Good question. ":"")+t+(pro&&qq?" "+qq:"");
  if(s.includes("beaten")||s.includes("dominat")){const dm=dominance();return dm?end(`Yes. With your goals, ${dm.by} is at least as good on every goal, for example ${dm.gains.slice(0,2).join(" and ")}.`,"Which goal would you give up to keep your scheme?"):end("No feasible scheme beats yours on every goal you selected, so it lies on or close to the Pareto front.","Would you like to test a tighter limit?")}
  if(s.includes("carbon")){const sp=k[K.homes]*S.cur.park;return end(`Structure comes first: ${MAT[S.cur.mat].name.toLowerCase()} starts at ${MAT[S.cur.mat].ec} kgCO₂e/m², and ${S.cur.park.toFixed(2)} underground parking spaces per home add about ${Math.round(sp*9000/(M.area*S.cur.storeys))}.`,"What do you expect if parking drops to 0.4 per home?")}
  if(s.includes("family")||s.includes("not looked")||s.includes("haven")){const cnt=famCounts(),j=cnt.indexOf(Math.min(...cnt));return end(`You have opened the fewest schemes in the family "${FAM[j].name}". It is mostly ${TYP[FAM[j].topT].name.toLowerCase()}, and its weak point is ${FAM[j].weak}.`,"Shall we open one from the Structure tab?")}
  if(s.includes("sun")||s.includes("shadow")){return end(`At ${M.H.toFixed(0)} m height the noon shadow on 21 March is about ${(M.H*sunAt(12).len).toFixed(0)} m long, and ${Math.round(k[K.sun])}% of the open space gets two hours of sun.`,"Would lower buildings or less coverage help more?")}
  if(s.includes("daylight")||s.includes("25")){return end(`${Math.round(k[K.day])}% of the façade passes the 25° test. At this height the ground floor needs about ${((M.H-1.55)/T25).toFixed(0)} m to the building opposite.`,"Where in the section is the gap too narrow?")}
  if(s.includes("noise")||s.includes("quiet")||s.includes("road")){return end(`${Math.round(k[K.quiet])}% of the façade has no line of sight to the road. Closed blocks shield their courtyards and free-standing buildings do not.`,"Which typology would you expect to shield best?")}
  if(s.includes("cost")){return end(`This scheme costs about ${fmtK(KPIS[K.cost],k[K.cost])}. Structure, glazing share and underground parking are the three largest levers.`,"Which of the three would you change first?")}
  if(s.includes("priorit")||s.includes("learn")){const f=resumeFacts();return end(f.choices>=3&&f.top.length?`From your ${f.choices} choices the system reads that you favour schemes that are ${f.top.map(x=>x.trait).join(" and ")}.`:"The system has seen too few of your choices to name a priority.","Does that match your own view?")}
  if(s.includes("next step")){const dm=dominance();return dm?end("Open the Curate tab and compare your scheme with the one that beats it. Look at which goal you would give up.",""):end("Try one trial in Probe and estimate a value before you see it.","")}
  return end(`Your scheme gives ${fmtK(KPIS[K.homes],k[K.homes])} homes at ${fmtK(KPIS[K.ec],k[K.ec])}, and ${Math.round(k[K.sun])}% of its open space gets two hours of sun. In this mode I can answer questions about being beaten, carbon, sun, daylight, noise, cost and unexplored families.`,"Which of these matters most to you?")}

/* hints are triggered by what happens in the session, never by a timer */
function fadeLevel(){const real=S.trials;if(real.length<3)return 0;return clamp((25-mean_(real.slice(-5).map(t=>t.err)))/17,0,1)}
function updateFade(){const f=fadeLevel();$("#fadeBar").style.width=Math.round(f*100)+"%";$("#fadeTxt").textContent=Math.round(f*100)+"%"}
function checkTriggers(src,info){
  let trig=null;
  if(src==="change"||src==="shortlist"){const dm=dominance();if(dm&&S.lastNudge.dom!==dm.d.id)trig={type:"dominated",detail:`The current scheme is beaten on every goal by: ${dm.by}. Gains: ${dm.gains.join("; ")}`,short:`Another feasible scheme is at least as good on all your goals: ${dm.gains.slice(0,2).join(" and ")}.`,key:["dom",dm.d.id]}}
  if(!trig&&src==="change"){const cnt=famCounts(),tot=cnt.reduce((a,b)=>a+b,0),mx=Math.max(...cnt);
    if(tot>=6&&mx/tot>0.8&&!S.lastNudge.narrow){const j=cnt.indexOf(Math.min(...cnt));trig={type:"narrow",detail:`The designer opened ${tot} schemes, ${mx} of them in one family. Least explored: "${FAM[j].name}".`,short:`You have mostly stayed in one family. The least explored one is "${FAM[j].name}".`,key:["narrow",1]}}}
  if(!trig&&src==="probe"){const real=S.trials,l=real.slice(-3);if(l.length===3&&l.every(t=>t.err>22)&&S.lastNudge.err!==real.length)trig={type:"errors",detail:`Last three prediction errors: ${l.map(t=>t.kpi+" "+t.err.toFixed(0)+"%").join(", ")}.`,short:`Your last three estimates were off by more than a fifth of the range. I can name the one factor that drives ${KPIS[K[l[2].kpi]].short.toLowerCase()} most.`,key:["err",real.length]}}
  if(!trig&&src==="curate"&&!CUR.feasible.length&&!S.lastNudge.empty)trig={type:"empty",detail:`No scheme meets the limits ${JSON.stringify(S.cons)}.`,short:"No scheme meets all limits. Density and the number of homes are probably pulling against each other.",key:["empty",1]};
  if(!trig)return;
  S.lastNudge[trig.key[0]]=trig.key[1];
  const f=fadeLevel();if(trig.type!=="empty"&&f>0.6&&SRND()<f){logEv("hint_suppressed_fading",{type:trig.type,fade:+f.toFixed(2)});return}
  const arm=styleNow();trig.arm=arm;logEv("hint",{type:trig.type,style:ARM_NAME(arm)});
  if(S.init==="reactive"){S.pendingHints.push(trig);renderHintBadge();return}
  deliverNudge(trig);
}
function renderHintBadge(){const slot=$("#hintSlot");if(!S.pendingHints.length){slot.innerHTML="";return}
  slot.innerHTML=`<div class="hintbadge"><span>${S.pendingHints.length} hint${S.pendingHints.length>1?"s":""} available, shown only if you ask</span><button class="btn sec" type="button" id="showHint">Show</button></div>`;
  $("#showHint").onclick=()=>{const t=S.pendingHints.shift();S.hintCount++;renderHintBadge();deliverNudge(t,true)}}
async function deliverNudge(trig,requested){
  const arm=trig.arm!=null?trig.arm:armOf(S.init,S.tone),sup=ARMS[arm][1]==="supportive",fallback=trig.short+(sup?" This is exactly where the trade-offs show.":"");
  if(!S.sample){const el=addMsg("assistant",fallback,{nudge:true,arm});S.turns.push({role:"assistant",content:fallback});finishMsg(el,arm,false);renderEvolve();return}
  const el=addMsg("assistant","…",{nudge:true,arm}),span=el.querySelector("span");
  try{const{text}=await S.sample([{role:"user",content:RULES+`\n\nSTYLE: ${JSON.stringify({initiative:ARMS[arm][0],tone:ARMS[arm][1]})}\nCONTEXT:\n${ctx()}\n\nTRIGGER (the tool noticed this; the designer did ${requested?"":"not "}ask): ${trig.type}. ${trig.detail}\nWrite the hint.`}],{modelTier:"quick",cache:false,onText:({text})=>{span.textContent=text}});span.textContent=text;S.turns.push({role:"assistant",content:text})}
  catch(e){handleSampleErr(e,span,"");span.textContent=fallback}
  finishMsg(el,arm,false);renderEvolve()}
$("#askForm").addEventListener("submit",e=>{e.preventDefault();const q=$("#askIn").value;$("#askIn").value="";ask(q)});
$("#quickAsk").addEventListener("click",e=>{const b=e.target.closest(".chip");if(b)ask(b.textContent)});
function dialSetup(id,key){$("#"+id).addEventListener("click",e=>{const b=e.target.closest("button");if(!b||S.guide==="adaptive")return;S[key]=b.dataset.v;setDials();logEv("dial",{[key]:S[key]});
  if(key==="init"&&S.init==="proactive"&&S.pendingHints.length){const t=S.pendingHints.shift();renderHintBadge();deliverNudge(t)}})}
dialSetup("dialInit","init");dialSetup("dialTone","tone");
$$(".modebar button").forEach(b=>b.addEventListener("click",()=>{S.guide=b.dataset.g;setDials();logEv("guide_mode",{mode:S.guide});
  toast(S.guide==="adaptive"?"The guide now picks a style for each message and learns from your ratings.":"You set initiative and tone yourself.")}));
