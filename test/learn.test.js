const fs=require('fs');
const model=fs.readFileSync(__dirname+'/../src/10-model.js','utf8'),learn=fs.readFileSync(__dirname+'/../src/55-learn.js','utf8');
const L=new Function(model+';const sigmoid=x=>1/(1+Math.exp(-x));'+learn+';return {PREF,prefObserve,prefPredict,prefScore,prefSd,FEAT,NF,rng,banditPick,banditReward,banditStat,BANDIT,focusNext,focusObserve,FOCUS,learnState,learnRestore,learnReset,sigmoid,dot,nK,K};')();
const r=L.rng(42);const nrm=()=>{let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())};
const wstar=[1.2,0.2,0.0,0.6,0.0,-0.0,1.0,0.8,0,0.3,0.0]; // over 11 kpis (far ignored)
const z=()=>Array.from({length:11},nrm);
let t=Date.now();
for(let i=0;i<120;i++){const a=z(),b=z();const ua=L.dot(wstar,a),ub=L.dot(wstar,b);const pa=L.sigmoid(1.5*(ua-ub));const pickA=r()<pa;L.prefObserve(pickA?a:b,pickA?b:a,'sim');
  if([5,10,20,40,80,120].includes(i+1)){const w=L.PREF.w,ws=L.FEAT.map(i=>wstar[i]);const cos=L.dot(w,ws)/Math.hypot(...w)/Math.hypot(...ws);const s=L.prefScore();console.log(i+1,'cos',cos.toFixed(3),'acc',s.acc.toFixed(2),'last10',s.accLast.toFixed(2),'ll',s.logloss.toFixed(3))}}
console.log('ms',Date.now()-t,'w',L.PREF.w.map(x=>x.toFixed(2)).join(' '),'sd',L.prefSd().map(x=>x.toFixed(2)).join(' '));
// bandit
const truth=[.3,.45,.6,.8];let picks=[0,0,0,0];for(let i=0;i<200;i++){const a=L.banditPick(r);picks[a]++;L.banditReward(a,r()<truth[a])}
console.log('bandit picks',picks,[0,1,2,3].map(i=>L.banditStat(i).mean.toFixed(2)));
// focus
for(let i=0;i<30;i++){const k=L.focusNext();L.focusObserve(k,k==='sun'?35:k==='ec'?8:15)}console.log(Object.entries(L.FOCUS).map(([k,v])=>k+':'+v.n).join(' '));
const st=JSON.parse(JSON.stringify(L.learnState()));const w0=L.PREF.w.slice();L.learnReset();L.learnRestore(st);console.log('restore diff',Math.max(...w0.map((x,i)=>Math.abs(x-L.PREF.w[i]))).toExponential(2));
