/* ================================================================== Evolve: both learning curves */
const EX_TRIALS=[34,29,31,22,24,17,15,12,14,9].map((e,i)=>({n:i+1,err:e,hints:[2,2,1,2,1,1,0,1,0,0][i],conf:["low","low","mid","mid","mid","high","mid","high","high","high"][i],example:true}));
function olsSlope(ys){const n=ys.length;if(n<3)return 0;const mx=(n-1)/2,my=ys.reduce((a,b)=>a+b,0)/n;let a=0,b=0;ys.forEach((y,i)=>{a+=(i-mx)*(y-my);b+=(i-mx)**2});return a/b}
const mean_=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function grid(W,H,pl,pr,pt,pb,ticks,max,fmt){let s="";ticks.forEach(v=>{const y=pt+(1-v/max)*(H-pt-pb);s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="${css("--line")}"/><text x="${pl-6}" y="${y+3}" text-anchor="end">${fmt(v)}</text>`});return s}
function chartStyle(sel,W,H){const pl=34,pr=8,pt=10,pb=30,bw=(W-pl-pr)/4,Y=v=>pt+(1-v)*(H-pt-pb);let s=grid(W,H,pl,pr,pt,pb,[0,.5,1],1,v=>Math.round(v*100)+"%");
  for(let i=0;i<4;i++){const st=banditStat(i),x=pl+i*bw+bw*0.2,w=bw*0.6,cx=x+w/2;
    s+=`<rect x="${x}" y="${Y(st.mean)}" width="${w}" height="${Y(0)-Y(st.mean)}" fill="${css("--sys")}" opacity="${st.n?.9:.35}" rx="3"/><line x1="${cx}" x2="${cx}" y1="${Y(Math.min(1,st.mean+st.sd))}" y2="${Y(Math.max(0,st.mean-st.sd))}" stroke="${css("--ink")}" stroke-width="1.2"/>`;
    s+=`<text x="${cx}" y="${H-17}" text-anchor="middle">${ARMS[i][0]}</text><text x="${cx}" y="${H-6}" text-anchor="middle">${ARMS[i][1]}</text><text x="${x+w+3}" y="${Y(st.mean)+3}">${st.n}</text>`}
  $(sel).innerHTML=s}
function renderEvolve(){
  const real=S.trials,tr=real.length?real:EX_TRIALS,ex=!real.length,you=css("--you"),sys=css("--sys"),acc=css("--accent");
  $("#eMode").textContent=ex&&!PREF.preq.length?"example curve until your first trial":"your session";
  /* 1 prediction error */
  {const W=360,H=190,pl=34,pr=10,pt=14,pb=26,n=Math.max(tr.length,5),maxE=Math.max(40,...tr.map(t=>t.err)),X=i=>pl+i/Math.max(1,n-1)*(W-pl-pr),Y=e=>pt+(1-e/maxE)*(H-pt-pb);
    let s=grid(W,H,pl,pr,pt,pb,[0,10,20,30,40].filter(v=>v<=maxE),maxE,v=>v+"%");
    tr.forEach((t,i)=>{s+=`<circle cx="${X(i)}" cy="${Y(t.err)}" r="3" fill="${you}" opacity="${ex?.45:1}"/>`;if(i%2===0||tr.length<8)s+=`<text x="${X(i)}" y="${H-10}" text-anchor="middle">${i+1}</text>`});
    const ma=tr.map((t,i)=>mean_(tr.slice(Math.max(0,i-2),i+1).map(x=>x.err)));
    if(tr.length>1)s+=`<polyline points="${ma.map((e,i)=>X(i)+","+Y(e)).join(" ")}" fill="none" stroke="${you}" stroke-width="2" ${ex?'stroke-dasharray="4 3"':""}/>`;
    s+=`<text x="${W/2}" y="${H-1}" text-anchor="middle">trial</text>`;$("#chartErr").innerHTML=s;
    const sl=olsSlope(tr.map(t=>t.err));
    $("#errNote").textContent="Each dot is one estimate, as error in percent of the value's range; the line is the mean of three trials. "+(ex?"This is an example curve. Your own appears after the first trial in Probe.":tr.length>2?`The trend is ${sl<0?"falling":"rising"} by ${Math.abs(sl).toFixed(1)} points per trial (least-squares line over ${tr.length} trials).`:"A trend appears after three trials.")}
  /* 2 calibration */
  {const W=360,H=120,pl=34,pr=10,pt=10,pb=22,lv=[["low","Guessing"],["mid","Fairly sure"],["high","Confident"]],ms=lv.map(([c])=>tr.filter(t=>t.conf===c).map(t=>t.err)),mx=Math.max(30,...ms.map(a=>mean_(a)||0)),bw=(W-pl-pr)/3,Y=v=>pt+(1-v/mx)*(H-pt-pb);
    let s=grid(W,H,pl,pr,pt,pb,[0,Math.round(mx/2),Math.round(mx)],mx,v=>v+"%");
    lv.forEach(([c,name],i)=>{const m=mean_(ms[i]);if(m!=null)s+=`<rect x="${pl+i*bw+bw*.2}" y="${Y(m)}" width="${bw*.6}" height="${Y(0)-Y(m)}" fill="${you}" opacity="${ex?.45:.9}" rx="3"/>`;
      s+=`<text x="${pl+i*bw+bw/2}" y="${H-8}" text-anchor="middle">${name}, n=${ms[i].length}</text>`});$("#chartCal").innerHTML=s;
    const lo=mean_(ms[0]),hi=mean_(ms[2]);
    $("#calNote").textContent=ex?"":lo!=null&&hi!=null?(hi<lo?"Your confident answers were more accurate than your guesses, so your confidence carries information.":"Your confident answers were not more accurate than your guesses, so confidence is not yet a reliable signal."):"Use different confidence levels to see whether your confidence matches your accuracy."}
  /* 3 hints */
  {const W=360,H=120,pl=34,pr=10,pt=10,pb=22,blocks=[];for(let i=0;i<tr.length;i+=5)blocks.push(tr.slice(i,i+5).reduce((a,t)=>a+(t.hints||0),0));
    const bm=Math.max(4,...blocks),bw=(W-pl-pr)/Math.max(blocks.length,4);let s=grid(W,H,pl,pr,pt,pb,[0,Math.round(bm/2),bm],bm,v=>v);
    blocks.forEach((b,i)=>{const y=pt+(1-b/bm)*(H-pt-pb);s+=`<rect x="${pl+i*bw+6}" y="${y}" width="${bw-12}" height="${H-pb-y}" fill="${acc}" opacity="${ex?.4:.9}" rx="3"/><text x="${pl+i*bw+bw/2}" y="${H-8}" text-anchor="middle">${i*5+1} to ${i*5+5}</text>`});$("#chartHint").innerHTML=s}
  /* 4 system: probability given to the option actually chosen */
  {const W=360,H=190,pl=34,pr=10,pt=14,pb=26,pq=PREF.preq,n=Math.max(pq.length,10),X=i=>pl+i/Math.max(1,n-1)*(W-pl-pr),Y=p=>pt+(1-p)*(H-pt-pb);
    let s=grid(W,H,pl,pr,pt,pb,[0,.25,.5,.75,1],1,v=>Math.round(v*100)+"%");
    s+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(.5)}" y2="${Y(.5)}" stroke="${css("--ink-3")}" stroke-dasharray="4 3"/>`;
    pq.forEach((r,i)=>{s+=r.src==="teach"?`<circle cx="${X(i)}" cy="${Y(r.p)}" r="2.4" fill="none" stroke="${sys}" opacity=".6"/>`:`<circle cx="${X(i)}" cy="${Y(r.p)}" r="2.6" fill="${sys}" opacity=".7"/>`});
    const run=[];let seen=[];pq.forEach((r,i)=>{if(r.src!=="teach"){seen.push(hitOf(r.p));run.push([i,mean_(seen.slice(-10))])}});
    if(run.length>1)s+=`<polyline points="${run.map(e=>X(e[0])+","+Y(e[1])).join(" ")}" fill="none" stroke="${sys}" stroke-width="2"/>`;
    s+=`<text x="${W/2}" y="${H-1}" text-anchor="middle">choice</text>`;$("#chartPreq").innerHTML=s;
    const sc=prefScore();$("#preqNote").textContent="Each dot is the probability the system gave to the option you then chose. Filled dots are test choices and the line is the share of the last ten of them it got right; open dots are the pairs it asked because it was unsure. "+(sc.nLast?`${sc.n} choices so far. The system predicted ${Math.round(sc.accLast*100)}% of the last ${sc.nLast} test choices; guessing would give 50%. Each prediction was made before your answer.`:"Compare pairs or shortlist schemes under Curate to start.")}
  /* 5 learned priorities */
  {const W=360,H=230,pl=118,pr=14,pt=8,pb=18,sdv=prefSd(),ord=FEAT.map((ki,i)=>[PREF.w[i],sdv[i],ki]).sort((a,b)=>b[0]-a[0]),mx=Math.max(0.6,...ord.map(o=>Math.abs(o[0])+o[1])),rh=(H-pt-pb)/NF,X=v=>pl+(v+mx)/(2*mx)*(W-pl-pr);
    let s=`<line x1="${X(0)}" x2="${X(0)}" y1="${pt}" y2="${H-pb}" stroke="${css("--ink-3")}"/>`;
    ord.forEach((o,i)=>{const y=pt+i*rh+rh*.2,h=rh*.6,x0=Math.min(X(0),X(o[0])),w=Math.abs(X(o[0])-X(0));
      s+=`<text x="${pl-8}" y="${y+h*.75}" text-anchor="end" style="font-family:var(--sans);font-size:10.5px">${KPIS[o[2]].short}</text><rect x="${x0}" y="${y}" width="${Math.max(w,.5)}" height="${h}" fill="${sys}" opacity="${PREF.pairs.length?.85:.3}" rx="2"/><line x1="${X(o[0]-o[1])}" x2="${X(o[0]+o[1])}" y1="${y+h/2}" y2="${y+h/2}" stroke="${css("--ink")}" stroke-width="1"/>`});
    s+=`<text x="${X(0)+4}" y="${H-4}">matters more to you</text><text x="${X(0)-4}" y="${H-4}" text-anchor="end">matters less</text>`;$("#chartW").innerHTML=s;
    $("#wNote").textContent=PREF.pairs.length?`Bars are the learned weights and the lines show one standard deviation of uncertainty. A bar to the right means you tend to choose the scheme that is better on that value.`:"All weights start at zero with wide uncertainty."}
  chartStyle("#chartStyleE",360,120);chartStyle("#chartStyleO",520,150);
  {const fk=Object.entries(FOCUS).filter(e=>e[1].n).map(([k,v])=>[k,v.sum/v.n]).sort((a,b)=>b[1]-a[1]);
    $("#focusNote").textContent=(BANDIT.a.reduce((a,b)=>a+b,0)+BANDIT.b.reduce((a,b)=>a+b,0)>8?"":"Rate guide messages as helpful or not to teach the system your style. ")+(fk.length?`You misjudge ${KPIS[K[fk[0][0]]].short.toLowerCase()} most (${fk[0][1].toFixed(0)}% mean error); the next question is about ${KPIS[K[focusNext()]].short.toLowerCase()}.`:"")}
  $("#resume").innerHTML=resumeHTML();
  $("#eStats").innerHTML=`<span>Events logged <b>${S.log.length}</b></span><span>Probe trials <b>${real.length}</b></span><span>Schemes opened <b>${S.visited.size}</b></span><span>Shortlisted <b>${S.shortlist.length}</b></span><span>Choices learned from <b>${PREF.pairs.length}</b></span><span>Guide messages <b>${S.turns.filter(t=>t.role==="assistant").length}</b></span>`;
}
function resumeFacts(){const tr=S.trials,sc=prefScore(),k=Math.min(5,Math.floor(tr.length/2)),first=k?mean_(tr.slice(0,k).map(t=>t.err)):null,last=k?mean_(tr.slice(-k).map(t=>t.err)):null;
  const sdv=prefSd(),w=FEAT.map((ki,i)=>({kpi:KPIS[ki].short,trait:TRAIT[KPIS[ki].id][0],w:PREF.w[i],sd:sdv[i]})).sort((a,b)=>b.w-a.w),cnt=famCounts();
  let bestArm=null;for(let i=0;i<4;i++){const st=banditStat(i);if(st.n&&(!bestArm||st.mean>bestArm.mean))bestArm={...st,name:ARM_NAME(i)}}
  const fk=Object.entries(FOCUS).filter(e=>e[1].n).map(([kk,v])=>({kpi:KPIS[K[kk]].short,err:v.sum/v.n})).sort((a,b)=>b.err-a.err);
  return{trials:tr.length,k,first,last,slope:tr.length>2?olsSlope(tr.map(t=>t.err)):null,hints:S.hintCount,families:cnt.filter(c=>c>0).length,opened:S.visited.size,choices:sc.n,accLast:sc.accLast,nLast:sc.nLast,accFirst:sc.accFirst,
    top:w.filter(x=>x.w>x.sd).slice(0,3),low:w.filter(x=>x.w<-x.sd).slice(-2),ratings:BANDIT.a.reduce((a,b)=>a+b,0)+BANDIT.b.reduce((a,b)=>a+b,0)-8,bestArm,focus:fk.slice(0,2)}}
function resumeHTML(){const f=resumeFacts(),P=[];const list=a=>a.length>1?a.slice(0,-1).join(", ")+" and "+a[a.length-1]:a[0];
  if(!f.trials&&!f.choices)return"<p>Nothing has been learned yet. Estimate a few values under Probe and compare a few pairs under Curate, and this summary will describe what you and the system have learned about each other.</p>";
  let a="<b>What you learned.</b> ";
  if(f.trials){a+=`You made ${f.trials} prediction${f.trials>1?"s":""}. `;
    if(f.k)a+=`Your mean error was ${f.first.toFixed(0)}% of the range in the first ${f.k} and ${f.last.toFixed(0)}% in the last ${f.k}, which ${f.last<f.first-2?"shows that your intuition for this design space is improving":f.last>f.first+2?"means the recent questions were harder for you":"is about the same"}. `;
    if(f.focus.length)a+=`You are least sure about ${f.focus[0].kpi.toLowerCase()}. `}
  else a+="You have not made a prediction yet. ";
  a+=`You opened ${f.opened} scheme${f.opened===1?"":"s"} in ${f.families} of ${NFAM} families and asked for ${f.hints} hint${f.hints===1?"":"s"}.`;P.push(a);
  let b="<b>What the system learned.</b> ";
  if(f.choices){b+=`It has seen ${f.choices} choice${f.choices>1?"s":""}`+(f.nLast?` and predicted ${Math.round(f.accLast*100)}% of the last ${f.nLast} test choices, against 50% for guessing. `:". ");
    b+=f.top.length?`Your choices favour schemes that are ${list(f.top.map(x=>x.trait))}${f.low.length?", while being "+list(f.low.map(x=>x.trait))+" did not help a scheme":""}. `:"No priority stands out clearly yet. "}
  else b+="It has not seen a choice yet. ";
  b+=f.ratings>0&&f.bestArm?`You rated ${f.ratings} guide message${f.ratings>1?"s":""}; the ${f.bestArm.name} style is ahead.`:"You have not rated a guide message yet, so all four guide styles are still equally likely.";P.push(b);
  return P.map(p=>`<p>${p}</p>`).join("")}
function drawCycle(){const W=760,you=css("--you"),sys=css("--sys"),ink=css("--ink"),ink2=css("--ink-2");
  let s=`<defs><marker id="arY" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${you}"/></marker><marker id="arS" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${sys}"/></marker></defs>`;
  const row=(y,col,weak,mk,labels,back)=>{const bw=160,gap=(W-40-4*bw)/3;labels.forEach((l,i)=>{const x=20+i*(bw+gap);
      s+=`<rect x="${x}" y="${y}" width="${bw}" height="44" rx="8" fill="${weak}" stroke="${col}"/><text x="${x+bw/2}" y="${y+19}" text-anchor="middle" style="font-size:12px;font-weight:650;fill:${ink}">${l[0]}</text><text x="${x+bw/2}" y="${y+34}" text-anchor="middle" style="font-size:10.5px;fill:${ink2}">${l[1]}</text>`;
      if(i<3)s+=`<line x1="${x+bw+3}" y1="${y+22}" x2="${x+bw+gap-3}" y2="${y+22}" stroke="${col}" stroke-width="1.6" marker-end="url(#${mk})"/>`});
    s+=`<path d="M ${W-20-80} ${y+46} C ${W-100} ${y+70}, 100 ${y+70}, 100 ${y+48}" fill="none" stroke="${col}" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#${mk})"/><text x="${W/2}" y="${y+82}" text-anchor="middle" style="font-size:10.5px;fill:${col};font-weight:600">${back}</text>`};
  row(8,you,css("--you-weak"),"arY",[["Designer estimates","a value of an unseen scheme"],["Tool reveals it","with the reason"],["Error is recorded","per value and trial"],["Guidance fades","questions shift to weak spots"]],"the designer's predictions about the design space improve");
  row(108,sys,css("--sys-weak"),"arS",[["System predicts","which option will be chosen"],["Designer chooses","pair or shortlist"],["Model updates","priorities and guide style"],["Options are re-ranked","and the style adapts"]],"the system's predictions about the designer improve");
  s+=`<rect x="20" y="208" width="${W-40}" height="62" rx="8" fill="none" stroke="${css("--ink-3")}" stroke-dasharray="5 4"/><text x="34" y="227" style="font-size:11px;font-weight:650;fill:${ink}">Extension, not trained in this tool</text><text x="34" y="243" style="font-size:10.5px;fill:${ink2}">The exported preference pairs are in the format needed to fine-tune the guide's language model</text><text x="34" y="258" style="font-size:10.5px;fill:${ink2}">(a reward model, or DPO with a LoRA adapter). People would then test only the best one or two versions.</text>`;
  $("#cycle").innerHTML=s}
function sessionStats(){const real=S.trials,byK={};real.forEach(t=>{(byK[t.kpi]=byK[t.kpi]||[]).push(Math.round(t.err))});const f=resumeFacts();
  return{style:{mode:S.guide,initiative:S.init,tone:S.tone},goals:S.obj,limits:S.cons,trials:real.length,errorByValue:byK,meanErrorFirst:f.first,meanErrorLast:f.last,hintsUsed:S.hintCount,familiesOpened:famCounts(),
    shortlist:S.shortlist.map(s=>({scheme:paramsText(DATA[s.id].v),reasons:s.reasons,note:s.note})),learnedPriorities:f.top,choices:f.choices,systemAccuracyLast10:f.accLast,guideRatings:ARMS.map((a,i)=>({style:ARM_NAME(i),...banditStat(i)}))}}
function ruleRD(st){const worst=Object.entries(st.errorByValue).map(([k,a])=>[k,a.reduce((x,y)=>x+y,0)/a.length]).sort((a,b)=>b[1]-a[1])[0];
  const unexplored=st.familiesOpened.map((c,i)=>[c,i]).filter(x=>x[0]===0).map(x=>FAM[x[1]].name);
  return[`This user struggled most with ${worst?KPIS[K[worst[0]]].short.toLowerCase()+" (mean error "+worst[1].toFixed(0)+"%)":"nothing measurable yet, because there are no Probe trials"}.`,
    `For this user, ${unexplored.length?"show the unexplored families earlier ("+unexplored.join("; ")+")":"keep coverage hints off, because exploration is already broad"}${st.hintsUsed>6?", and shorten hints further, because reliance on them is high":""}.`,
    `Next, test whether fading unprompted hints after five accurate predictions changes the slope of the error curve.`].join(" ")}
$("#btnRD").addEventListener("click",async()=>{const out=$("#rdOut");out.hidden=false;const stats=sessionStats();
  if(!S.sample){out.textContent=ruleRD(stats);return}
  out.textContent="Thinking…";
  try{const{text}=await S.sample(`You summarise one designer's session in an AI design-space tool for the team that develops the tool's guidance. Write exactly three plain sentences: first what this user struggled with, then what to change in the guidance or interface for this user, then what to test next. Base every sentence on the data. No preamble, no lists, no markdown.\n\nSESSION DATA:\n${JSON.stringify(stats)}`,{modelTier:"default",onText:({text})=>{out.textContent=text}});out.textContent=text;logEv("rd_summary",{text})}
  catch(e){out.textContent=ruleRD(stats)}});
$("#btnReset").addEventListener("click",()=>{learnReset();store.del("learn");nextDuel.seen.clear();logEv("learn_reset",{});curate();renderEvolve();toast("The system has forgotten what it learned about you.")});
