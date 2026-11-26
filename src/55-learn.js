/* ================================================================== what the system learns (no DOM)
   1. PREF   the designer's priorities, from pairwise choices: Bayesian logistic regression on the
             difference of two schemes' standardised values (a Bradley-Terry model with linear utility),
             Gaussian prior, MAP by Newton steps, Laplace approximation for the uncertainty.
   2. BANDIT which of the four guide styles this person finds helpful: Beta-Bernoulli Thompson sampling.
   3. FOCUS  which values this person misjudges: the next Probe question maximises mean error plus an
             exploration bonus (upper confidence bound).
   The system is scored like the person: each prediction is recorded before the answer is known.      */
const FEAT=KPIS.map((k,i)=>i).filter(i=>i!==K.far);          // density is left out: it repeats "homes"
const NF=FEAT.length,TAU=1;
const phi=z=>FEAT.map(i=>z[i]);
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
function invert(A){const n=A.length,M=A.map((r,i)=>r.concat(Array.from({length:n},(_,j)=>i===j?1:0)));
  for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;const t=M[c];M[c]=M[p];M[p]=t;
    const d=M[c][c];for(let j=0;j<2*n;j++)M[c][j]/=d;
    for(let r=0;r<n;r++)if(r!==c){const f=M[r][c];if(f!==0)for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}}
  return M.map(r=>r.slice(n))}
const eye=s=>Array.from({length:NF},(_,i)=>Array.from({length:NF},(_,j)=>i===j?s:0));
const PREF={pairs:[],w:Array(NF).fill(0),cov:eye(TAU*TAU),preq:[]};
function prefHess(w){const Hm=eye(1/(TAU*TAU));
  for(const x of PREF.pairs){const s=sigmoid(dot(w,x)),q=s*(1-s);for(let i=0;i<NF;i++)for(let j=0;j<NF;j++)Hm[i][j]+=q*x[i]*x[j]}return Hm}
function prefFit(){let w=PREF.w.slice();
  for(let it=0;it<30;it++){const g=w.map(x=>-x/(TAU*TAU));
    for(const x of PREF.pairs){const r=1-sigmoid(dot(w,x));for(let i=0;i<NF;i++)g[i]+=r*x[i]}
    const Hi=invert(prefHess(w));let step=Hi.map(r=>dot(r,g));const nrm=Math.hypot(...step);if(nrm>4)step=step.map(x=>x*4/nrm);
    w=w.map((x,i)=>x+step[i]);if(nrm<1e-9)break}
  PREF.w=w;PREF.cov=invert(prefHess(w))}
/* probability that the scheme with oriented z-scores za is preferred to zb */
function prefPredict(za,zb){const a=phi(za),b=phi(zb),x=a.map((v,i)=>v-b[i]),mu=dot(PREF.w,x);let s2=0;
  for(let i=0;i<NF;i++)s2+=x[i]*dot(PREF.cov[i],x);return sigmoid(mu/Math.sqrt(1+Math.PI*s2/8))}
function prefObserve(zChosen,zOther,src){const p=prefPredict(zChosen,zOther),a=phi(zChosen),b=phi(zOther);
  PREF.preq.push({p:+p.toFixed(4),src});PREF.pairs.push(a.map((v,i)=>+(v-b[i]).toFixed(4)));prefFit();return p}
const prefUtility=z=>dot(PREF.w,phi(z));
const prefSd=()=>PREF.cov.map((r,i)=>Math.sqrt(Math.max(0,r[i])));
/* The score uses only test pairs (drawn at random) and shortlists. Teaching pairs are the ones the system
   is least sure of, so by construction it gets about half of them right and they would bias the score. */
const hitOf=p=>p>0.5?1:p===0.5?0.5:0;
function prefScore(){const n=PREF.preq.length,T=PREF.preq.filter(r=>r.src!=="teach");if(!T.length)return{n,nTest:0,accLast:null,nLast:0};
  const acc=a=>a.reduce((s,r)=>s+hitOf(r.p),0)/a.length,last=T.slice(-10),first=T.slice(0,Math.min(10,T.length));
  return{n,nTest:T.length,acc:acc(T),accLast:acc(last),accFirst:acc(first),nLast:last.length,logloss:-T.reduce((s,r)=>s+Math.log(Math.max(r.p,1e-6)),0)/T.length}}

const ARMS=[["reactive","neutral"],["reactive","supportive"],["proactive","neutral"],["proactive","supportive"]];
const ARM_NAME=a=>ARMS[a][0]+", "+ARMS[a][1];
const BANDIT={a:[1,1,1,1],b:[1,1,1,1]};
function normalRnd(r){let u=0;while(u===0)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r())}
function gammaRnd(k,r){const d=k-1/3,c=1/Math.sqrt(9*d);for(;;){let x,v;do{x=normalRnd(r);v=1+c*x}while(v<=0);v=v*v*v;const u=r();
  if(u<1-0.0331*x*x*x*x||Math.log(u)<0.5*x*x+d*(1-v+Math.log(v)))return d*v}}            // Marsaglia and Tsang, shape k >= 1
const betaRnd=(a,b,r)=>{const x=gammaRnd(a,r),y=gammaRnd(b,r);return x/(x+y)};
function banditPick(r){let best=0,bv=-1;for(let i=0;i<4;i++){const t=betaRnd(BANDIT.a[i],BANDIT.b[i],r);if(t>bv){bv=t;best=i}}return best}
function banditReward(i,good){if(good)BANDIT.a[i]++;else BANDIT.b[i]++}
const banditStat=i=>{const a=BANDIT.a[i],b=BANDIT.b[i];return{mean:a/(a+b),sd:Math.sqrt(a*b/((a+b)*(a+b)*(a+b+1))),n:a+b-2}};

const PROBE_KPIS=["ec","sun","heat","homes","cost","day","quiet","soil"];
const FOCUS=Object.fromEntries(PROBE_KPIS.map(k=>[k,{n:0,sum:0}]));
let focusLast=[];
function focusNext(){let N=0;for(const k of PROBE_KPIS)N+=FOCUS[k].n;
  for(const k of PROBE_KPIS)if(!FOCUS[k].n)return k;                                          // every value is asked once first
  const block=focusLast.length>=2&&focusLast[0]===focusLast[1]?focusLast[0]:null;let best=null,bs=-1;
  for(const k of PROBE_KPIS){if(k===block)continue;const st=FOCUS[k],sc=st.sum/st.n+15*Math.sqrt(Math.log(N+1)/st.n);if(sc>bs+1e-9){bs=sc;best=k}}return best}
function focusObserve(kid,err){if(FOCUS[kid]){FOCUS[kid].n++;FOCUS[kid].sum+=err;focusLast=[kid,focusLast[0]]}}
const learnState=()=>({v:3,pairs:PREF.pairs,preq:PREF.preq,bandit:BANDIT,focus:FOCUS});
function learnRestore(st){if(!st||st.v!==3)return false;PREF.pairs=(st.pairs||[]).filter(x=>Array.isArray(x)&&x.length===NF);PREF.preq=st.preq||[];PREF.w=Array(NF).fill(0);prefFit();
  if(st.bandit&&st.bandit.a&&st.bandit.a.length===4){BANDIT.a=st.bandit.a.slice();BANDIT.b=st.bandit.b.slice()}
  if(st.focus)for(const k of PROBE_KPIS)if(st.focus[k])FOCUS[k]={n:st.focus[k].n|0,sum:+st.focus[k].sum||0};return true}
function learnReset(){PREF.pairs=[];PREF.preq=[];PREF.w=Array(NF).fill(0);PREF.cov=eye(TAU*TAU);BANDIT.a=[1,1,1,1];BANDIT.b=[1,1,1,1];for(const k of PROBE_KPIS)FOCUS[k]={n:0,sum:0}}
