const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../src/10-model.js','utf8');
const M=new Function(src+';return {packV,unpackV,sampler,SEED,N_SCHEMES,SITE,BUILD,TYP,MAT,KPIS,K,SUN,massing,evaluate,sampleSpace,corners,inBox,sunGrid,sunShare,facadeSamples,daylight,shielded,segHit,FLOOR,deg};')();
module.exports=M;
if(require.main===module){
  console.log('sun',M.SUN.map(s=>s.h+':'+(s.alt/M.deg).toFixed(1)+'/'+(s.az/M.deg).toFixed(1)).join(' '));
  let t=Date.now();const D=M.sampleSpace(2600,20250916);console.log('gen+eval ms',Date.now()-t,'n',D.length,'draws',M.sampleSpace.draws);
  // geometry checks
  let maxErr=0,short=0,overlap=0,outside=0,nb=0,maxnb=0;const byT=[0,0,0,0,0],shortT=[0,0,0,0,0];
  for(const d of D){const m=M.massing(d.v);byT[d.v.typ]++;nb+=m.boxes.length;maxnb=Math.max(maxnb,m.boxes.length);
    const e=Math.abs(m.area-m.target)/m.target;if(e>0.01){short++;shortT[d.v.typ]++}maxErr=Math.max(maxErr,e);
    for(const b of m.boxes)for(const c of M.corners(b))if(c[0]<-1e-6||c[0]>240+1e-6||c[1]<-1e-6||c[1]>100+1e-6)outside++;
    for(let i=0;i<m.boxes.length;i++)for(let j=i+1;j<m.boxes.length;j++){const a=m.boxes[i],b=m.boxes[j];
      for(const c of M.corners(a)){const x=c[0]+(a.cx-c[0])*0.02,y=c[1]+(a.cy-c[1])*0.02;if(M.inBox(b,x,y)){overlap++;break}}
      if(M.inBox(b,a.cx,a.cy)||M.inBox(a,b.cx,b.cy))overlap++}}
  console.log('typ counts',byT,'area off >1%:',short,shortT,'max rel err',maxErr.toFixed(3),'outside',outside,'overlap',overlap,'avg boxes',(nb/D.length).toFixed(1),'max',maxnb);
  // sunGrid vs sunShare
  let md=0;for(let i=0;i<60;i++){const m=M.massing(D[i*40].v),g=M.sunGrid(m);md=Math.max(md,Math.abs(g.pass/g.open*100-M.sunShare(m)))}console.log('sunGrid vs sunShare max diff',md);
  for(let i=0;i<M.KPIS.length;i++){const a=D.map(d=>d.k[i]).sort((x,y)=>x-y);const q=p=>a[Math.floor(p*(a.length-1))];
    console.log(M.KPIS[i].id.padEnd(6),[0,.05,.25,.5,.75,.95,1].map(p=>q(p).toFixed(2).padStart(9)).join(''))}
  for(let t=0;t<5;t++){const s=D.filter(d=>d.v.typ===t);const mean=i=>(s.reduce((a,d)=>a+d.k[i],0)/s.length).toFixed(1);
    console.log(M.TYP[t].id.padEnd(10),'n',s.length,'sun',mean(3),'day',mean(4),'heat',mean(5),'ec',mean(6),'cost',mean(7),'quiet',mean(10),'far',mean(0),'n',s.length)}
}
