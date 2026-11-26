/* ================================================================== model
   Pure functions, no DOM. Geometry first: every performance value is
   computed from the same boxes that the drawings show.
   Coordinates: x east (0..240 m), y south (0..100 m). Road north of y=0,
   park south of y=100. All angles in radians unless named *Deg.          */
const deg=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const SITE={W:240,D:100,A:24000,LAT:48.1,ROAD_Y:-7};
const BUILD={x0:6,x1:234,y0:8,y1:94};            // buildable area inside setbacks
const FLOOR=3.1, NET=0.78, HOME=72, PERSONS=2.0, CELL=4;
const TYP=[
 {id:"perimeter",name:"Perimeter block",de:"Blockrand"},
 {id:"courts",name:"Courtyard cluster",de:"Hofgruppen"},
 {id:"rows",name:"Rows",de:"Zeilen"},
 {id:"points",name:"Point blocks",de:"Punkthäuser"},
 {id:"hybrid",name:"Edge + points",de:"Rand + Punkte"}];
const MAT=[
 {id:"concrete",name:"Concrete",ec:380,cost:2600},
 {id:"hybrid",name:"Timber hybrid",ec:300,cost:2750},
 {id:"timber",name:"Mass timber",ec:240,cost:2900}];
const ORIENTED=v=>v.typ>=2;                       // orientation only turns bars and points

const KPIS=[
 {id:"far",label:"Density (GFZ / FAR)",short:"Density",unit:"",dir:1,d:2},
 {id:"homes",label:"Homes",short:"Homes",unit:"",dir:1,d:0},
 {id:"aff",label:"Affordable homes",short:"Affordable homes",unit:"",dir:1,d:0},
 {id:"sun",label:"Open space with 2 h sun (21 March)",short:"Sunlit open space",unit:"%",dir:1,d:0},
 {id:"day",label:"Façade passing the 25° daylight test",short:"Daylight",unit:"%",dir:1,d:0},
 {id:"heat",label:"Heating demand",short:"Heating demand",unit:"kWh/m²a",dir:-1,d:0},
 {id:"ec",label:"Embodied carbon",short:"Embodied carbon",unit:"kgCO₂e/m²",dir:-1,d:0},
 {id:"cost",label:"Construction cost",short:"Cost",unit:"€/m²",dir:-1,d:0},
 {id:"open",label:"Open space per resident",short:"Open space",unit:"m²",dir:1,d:1},
 {id:"soil",label:"Unsealed soil",short:"Unsealed soil",unit:"%",dir:1,d:0},
 {id:"quiet",label:"Façade shielded from the road",short:"Noise shielding",unit:"%",dir:1,d:0}];
const K=Object.fromEntries(KPIS.map((k,i)=>[k.id,i]));
const nK=KPIS.length;

/* ---- sun positions on 21 March (declination 0), solar time 8..16 h ---- */
const SUN=[];
{const lat=SITE.LAT*deg;
 for(let h=8;h<=16;h++){const ha=(h-12)*15*deg;
  const alt=Math.asin(Math.cos(lat)*Math.cos(ha));
  const az=Math.atan2(Math.sin(ha),Math.sin(lat)*Math.cos(ha));   // from south, west positive
  SUN.push({h,alt,az,sx:-Math.sin(az),sy:Math.cos(az),len:1/Math.tan(alt)});}}
const SUN_ORDER=[4,3,5,2,6,1,7,0,8];              // noon first: short shadows decide most cells early
const sunAt=h=>SUN[h-8];
const T25=Math.tan(25*deg);

/* ---- boxes ---- */
function mkBox(cx,cy,L,D,ang,h,part){
  if(L<D){const t=L;L=D;D=t;ang+=Math.PI/2}
  const c=Math.cos(ang),s=Math.sin(ang);
  return {cx,cy,L,D,ang,h,c,s,hl:L/2,hd:D/2,part:part||""};
}
function corners(b){const ux=b.c*b.hl,uy=b.s*b.hl,vx=-b.s*b.hd,vy=b.c*b.hd;
  return [[b.cx-ux-vx,b.cy-uy-vy],[b.cx+ux-vx,b.cy+uy-vy],[b.cx+ux+vx,b.cy+uy+vy],[b.cx-ux+vx,b.cy-uy+vy]];}
const inBox=(b,x,y)=>{const dx=x-b.cx,dy=y-b.cy;return Math.abs(dx*b.c+dy*b.s)<=b.hl&&Math.abs(-dx*b.s+dy*b.c)<=b.hd};
/* first hit of segment p -> p + t*(dx,dy), t in [0,1], with box b; returns t or -1 */
function segHit(b,px,py,dx,dy){
  const ox=px-b.cx,oy=py-b.cy;
  const lx=ox*b.c+oy*b.s,ly=-ox*b.s+oy*b.c,ex=dx*b.c+dy*b.s,ey=-dx*b.s+dy*b.c;
  let t0=0,t1=1;
  if(Math.abs(ex)<1e-12){if(Math.abs(lx)>b.hl)return -1}
  else{let a=(-b.hl-lx)/ex,c=(b.hl-lx)/ex;if(a>c){const q=a;a=c;c=q}if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1)return -1}
  if(Math.abs(ey)<1e-12){if(Math.abs(ly)>b.hd)return -1}
  else{let a=(-b.hd-ly)/ey,c=(b.hd-ly)/ey;if(a>c){const q=a;a=c;c=q}if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1)return -1}
  segExit=t1;return t0;
}
let segExit=1;

/* ---- layouts ---- */
function clipLine(px,py,ux,uy,r){let t0=-1e9,t1=1e9;
  const ax=[[px,ux,r.x0,r.x1],[py,uy,r.y0,r.y1]];
  for(let i=0;i<2;i++){const p=ax[i][0],d=ax[i][1],lo=ax[i][2],hi=ax[i][3];
    if(Math.abs(d)<1e-9){if(p<lo||p>hi)return null}
    else{let a=(lo-p)/d,b=(hi-p)/d;if(a>b){const q=a;a=b;b=q}if(a>t0)t0=a;if(b<t1)t1=b}}
  return t1>t0?[t0,t1]:null}
function barSegs(rect,o,dd,pitch,off,gap){
  const ux=Math.cos(o),uy=Math.sin(o),nx=-uy,ny=ux,maxLen=64,minLen=14;
  const I={x0:rect.x0+dd/2,x1:rect.x1-dd/2,y0:rect.y0+dd/2,y1:rect.y1-dd/2};if(I.x1<=I.x0||I.y1<=I.y0)return[];
  const cx=(rect.x0+rect.x1)/2,cy=(rect.y0+rect.y1)/2,R=Math.hypot(rect.x1-rect.x0,rect.y1-rect.y0)/2,Kn=Math.ceil(R/pitch)+1,segs=[];
  for(let k=-Kn;k<=Kn;k++){const c=(k+off)*pitch,px=cx+nx*c,py=cy+ny*c,cl=clipLine(px,py,ux,uy,I);if(!cl)continue;
    const len=cl[1]-cl[0];if(len<minLen)continue;const m=Math.ceil(len/maxLen),sl=(len-(m-1)*gap)/m;if(sl<minLen)continue;
    for(let j=0;j<m;j++){const tm=cl[0]+j*(sl+gap)+sl/2;segs.push([px+ux*tm,py+uy*tm,sl])}}
  return segs}
function latticePts(rect,o,a,P,ox,oy){
  const ux=Math.cos(o),uy=Math.sin(o),nx=-uy,ny=ux,r=a/2*(Math.abs(ux)+Math.abs(uy));
  const I={x0:rect.x0+r,x1:rect.x1-r,y0:rect.y0+r,y1:rect.y1-r};if(I.x1<I.x0||I.y1<I.y0)return[];
  const cx=(rect.x0+rect.x1)/2,cy=(rect.y0+rect.y1)/2,R=Math.hypot(rect.x1-rect.x0,rect.y1-rect.y0)/2,Kn=Math.ceil(R/P)+1,pts=[];
  for(let i=-Kn;i<=Kn;i++)for(let j=-Kn;j<=Kn;j++){const x=cx+(i+ox)*P*ux+(j+oy)*P*nx,y=cy+(i+ox)*P*uy+(j+oy)*P*ny;
    if(x>=I.x0-1e-9&&x<=I.x1+1e-9&&y>=I.y0-1e-9&&y<=I.y1+1e-9)pts.push([x,y,Math.hypot(x-cx,y-cy)])}
  return pts}
function pointsLayout(rect,o,a0,target,gmin){
  const n0=Math.max(1,Math.round(target/(a0*a0)));let best=null;
  const offs=[[0,0],[.5,0],[0,.5],[.5,.5]];
  const P0=Math.sqrt((rect.x1-rect.x0)*(rect.y1-rect.y0)/n0),Pa=Math.max(a0+gmin,Math.floor(P0*0.55)),Pb=Math.min(130,P0*2.2+10);
  for(let P=Pa;P<=Pb;P+=0.5)for(let q=0;q<4;q++){
    const pts=latticePts(rect,o,a0,P,offs[q][0],offs[q][1]);if(!pts.length)continue;
    const diff=pts.length-n0;const sc=(diff<0?-diff*3:diff)*1000-P;    // exact count, then widest pitch
    if(!best||sc<best.sc)best={sc,pts,P}}
  if(!best)return{boxes:[],a:a0};
  let pts=best.pts;if(pts.length>n0){pts=pts.slice().sort((p,q)=>p[2]-q[2]||p[0]-q[0]||p[1]-q[1]).slice(0,n0)}
  const a=clamp(Math.sqrt(target/pts.length),14,Math.min(26,best.P-gmin));
  return{pts,a}}

function massing(v){
  const At=SITE.A*v.cov,H=v.storeys*FLOOR,boxes=[],bw=BUILD.x1-BUILD.x0,bd=BUILD.y1-BUILD.y0;
  const rect=(x,y,w,d,part)=>boxes.push(mkBox(x+w/2,y+d/2,w,d,0,H,part));
  const o=ORIENTED(v)?v.ori*deg:0;
  const gmin=Math.max(6,0.4*H),gable=Math.max(7,0.2*H);      // generator spacing rule: clear gap of 0.4 H, at least 6 m
  if(v.typ===0){                                   // closed perimeter rings
    let best=null;
    for(const n of[2,3,4]){const g=Math.max(14,gmin),w=(bw-(n-1)*g)/n,h=bd,per=At/n,disc=(w+h)*(w+h)-4*per;
      let d=disc>=0?((w+h)-Math.sqrt(disc))/4:1e9,f=1;
      if(d<12){d=12;f=(per+4*d*d)/(2*d*(w+h))}
      const dmax=(Math.min(w,h)*f-Math.max(10,gmin))/2;let pen=0;if(d>dmax){d=dmax;pen=50}
      const sc=Math.abs(d-13.5)+(1-f)*10+pen;if(!best||sc<best.sc)best={sc,n,g,w,h,d,f}}
    const{n,g,w,h,d,f}=best,ww=w*f,hh=h*f;
    for(let i=0;i<n;i++){const x=BUILD.x0+i*(w+g)+(w-ww)/2,y=BUILD.y0+(h-hh)/2;
      rect(x,y,ww,d,"N");rect(x,y+hh-d,ww,d,"S");rect(x,y+d,d,hh-2*d,"W");rect(x+ww-d,y+d,d,hh-2*d,"E")}
  }else if(v.typ===1){                             // U-shaped courts, open to the south, two rows
    let best=null;
    for(const cols of[2,3,4]){const g=Math.max(12,gmin),w=(bw-(cols-1)*g)/cols,h=(bd-g)/2,per=At/(2*cols),disc=(w+2*h)*(w+2*h)-8*per;
      let d=disc>=0?((w+2*h)-Math.sqrt(disc))/4:1e9,f=1;
      if(d<11){d=11;f=(per+2*d*d)/(d*(w+2*h))}
      const dmax=Math.min((w*f-Math.max(8,gmin))/2,h*f-Math.max(8,gmin*0.75));let pen=0;if(d>dmax){d=dmax;pen=50}
      const sc=Math.abs(d-12.5)+(1-f)*10+pen;if(!best||sc<best.sc)best={sc,cols,g,w,h,d,f}}
    const{cols,g,w,h,d,f}=best,ww=w*f,hh=h*f;
    for(let r=0;r<2;r++)for(let c=0;c<cols;c++){const x=BUILD.x0+c*(w+g)+(w-ww)/2,y=BUILD.y0+r*(h+g)+(h-hh)/2;
      rect(x,y,ww,d,"N");rect(x,y+d,d,hh-d,"W");rect(x+ww-d,y+d,d,hh-d,"E")}
  }else if(v.typ===2){                             // parallel bars
    const dd=12;let best=null;
    for(let p=dd+gmin;p<=110;p+=0.5)for(const off of[0,.5]){const segs=barSegs(BUILD,o,dd,p,off,gable);if(!segs.length)continue;
      let Lt=0;for(const s of segs)Lt+=s[2];const err=Math.abs(Lt*dd-At)-p*1e-3;if(!best||err<best.err)best={err,segs,p,Lt}}
    if(best){let d2=clamp(At/best.Lt,10.5,Math.min(15,best.p-gmin));const f=clamp(At/(best.Lt*d2),0.8,1);
      for(const s of best.segs)boxes.push(mkBox(s[0],s[1],s[2]*f,d2,o,H,"bar"))}
  }else if(v.typ===3){                             // point blocks on a turned lattice
    const r=pointsLayout(BUILD,o,22,At,gmin);if(r.pts)for(const p of r.pts)boxes.push(mkBox(p[0],p[1],r.a,r.a,o,H,"point"));
  }else{                                           // edge bar along the road + points behind it
    const d=14,gapE=Math.max(8,gable),segL=(bw-2*gapE)/3,full=3*segL*d,edgeA=Math.min(0.5*At,full),fl=edgeA/full;
    for(let i=0;i<3;i++){const x=BUILD.x0+i*(segL+gapE)+segL*(1-fl)/2;rect(x,BUILD.y0,segL*fl,d,"edge")}
    const r=pointsLayout({x0:BUILD.x0,x1:BUILD.x1,y0:BUILD.y0+d+Math.max(12,gmin),y1:BUILD.y1},o,20,At-edgeA,gmin);
    if(r.pts)for(const p of r.pts)boxes.push(mkBox(p[0],p[1],r.a,r.a,o,H,"point"));
  }
  let area=0,perim=0;for(const b of boxes){area+=b.L*b.D;perim+=2*(b.L+b.D)}
  return{boxes,H,area,perim,cov:area/SITE.A,target:At,gmin,reached:Math.abs(area-At)<=0.02*At};
}

/* ---- façade samples: [x,y,nx,ny,len] every ~step m, skipping party walls ---- */
function facadeSamples(M,step){
  const out=[],B=M.boxes;
  for(let bi=0;bi<B.length;bi++){const b=B[bi],cs=corners(b);
    for(let e=0;e<4;e++){const p=cs[e],q=cs[(e+1)%4],ex=q[0]-p[0],ey=q[1]-p[1],len=Math.hypot(ex,ey);
      const nx=ey/len,ny=-ex/len;                  // outward for this corner order
      const m=Math.max(1,Math.round(len/step)),sl=len/m;
      for(let j=0;j<m;j++){const t=(j+.5)/m,x=p[0]+ex*t,y=p[1]+ey*t;let party=false;
        for(let k=0;k<B.length;k++)if(k!==bi&&inBox(B[k],x+nx*0.4,y+ny*0.4)){party=true;break}
        if(!party)out.push({x,y,nx,ny,len:sl,bi,e})}}}
  return out}

/* ---- sunlight on the ground: hours of sun per open cell on 21 March ---- */
function sunGrid(M){
  const B=M.boxes,nb=B.length,nx=SITE.W/CELL,ny=SITE.D/CELL,hours=new Int8Array(nx*ny).fill(-1);
  const bbs=[];                                    // per sun, per box: bounding box of footprint + shadow
  for(let s=0;s<SUN.length;s++){const su=SUN[s],row=[];
    for(let i=0;i<nb;i++){const b=B[i],cs=corners(b),sh=b.h*su.len,vx=-su.sx*sh,vy=-su.sy*sh;
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const c of cs){x0=Math.min(x0,c[0],c[0]+vx);x1=Math.max(x1,c[0],c[0]+vx);y0=Math.min(y0,c[1],c[1]+vy);y1=Math.max(y1,c[1],c[1]+vy)}
      row.push([x0,x1,y0,y1,su.sx*sh,su.sy*sh])}bbs.push(row)}
  let open=0,pass=0;
  for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){const x=ix*CELL+CELL/2,y=iy*CELL+CELL/2;let built=false;
    for(let i=0;i<nb;i++)if(inBox(B[i],x,y)){built=true;break}
    if(built)continue;open++;let h=0;
    for(let s=0;s<SUN.length;s++){const row=bbs[s];let shaded=false;
      for(let i=0;i<nb;i++){const r=row[i];if(x<r[0]||x>r[1]||y<r[2]||y>r[3])continue;
        if(segHit(B[i],x,y,r[4],r[5])>=0){shaded=true;break}}
      if(!shaded)h++}
    hours[iy*nx+ix]=h;if(h>=2)pass++}
  return{hours,nx,ny,open,pass}}
function sunShare(M){                              // same result as sunGrid, with early exit
  const B=M.boxes,nb=B.length,nx=SITE.W/CELL,ny=SITE.D/CELL,bbs=[];
  for(let s=0;s<SUN.length;s++){const su=SUN[s],row=new Float64Array(nb*6);
    for(let i=0;i<nb;i++){const b=B[i],cs=corners(b),sh=b.h*su.len,vx=-su.sx*sh,vy=-su.sy*sh;
      let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const c of cs){x0=Math.min(x0,c[0],c[0]+vx);x1=Math.max(x1,c[0],c[0]+vx);y0=Math.min(y0,c[1],c[1]+vy);y1=Math.max(y1,c[1],c[1]+vy)}
      row[i*6]=x0;row[i*6+1]=x1;row[i*6+2]=y0;row[i*6+3]=y1;row[i*6+4]=su.sx*sh;row[i*6+5]=su.sy*sh}bbs.push(row)}
  let open=0,pass=0;
  for(let iy=0;iy<ny;iy++)for(let ix=0;ix<nx;ix++){const x=ix*CELL+CELL/2,y=iy*CELL+CELL/2;let built=false;
    for(let i=0;i<nb;i++)if(inBox(B[i],x,y)){built=true;break}
    if(built)continue;open++;let h=0;
    for(let q=0;q<9&&h<2;q++){const row=bbs[SUN_ORDER[q]];let shaded=false;
      for(let i=0;i<nb;i++){const o6=i*6;if(x<row[o6]||x>row[o6+1]||y<row[o6+2]||y>row[o6+3])continue;
        if(segHit(B[i],x,y,row[o6+4],row[o6+5])>=0){shaded=true;break}}
      if(!shaded)h++}
    if(h>=2)pass++}
  return open?pass/open*100:0}

/* ---- daylight: 25° test per façade sample and floor (after BRE BR 209) ---- */
function daylight(M,samples){
  const B=M.boxes,n=Math.round(M.H/FLOOR);let tot=0,ok=0,south=0,flen=0;
  for(const s of samples){let best=1e9,ho=0;
    for(let k=0;k<B.length;k++){if(k===s.bi)continue;const t=segHit(B[k],s.x+s.nx*0.05,s.y+s.ny*0.05,s.nx*200,s.ny*200);
      if(t>=0&&t*200<best){best=t*200;ho=B[k].h}}
    let passF=n;
    if(best<1e8){const thr=ho-best*T25;passF=0;for(let i=0;i<n;i++)if((i+.5)*FLOOR>=thr)passF++}
    s.clear=passF/n;s.gap=best<1e8?best:null;s.ho=ho;
    tot+=s.len*n;ok+=s.len*passF;flen+=s.len;south+=s.len*Math.max(0,s.ny)*s.clear}   // +y is south
  return{share:tot?ok/tot*100:100,southGain:flen?south/flen:0,flen}}

/* ---- quiet side: line of sight from the road to both sides of each home ---- */
const ROAD_SRC=[];for(let x=-20;x<=260;x+=28)ROAD_SRC.push(x);
function exposeHeight(M,bi,x,y,nx,ny){             // lowest height from which the road is visible; Infinity = never
  const B=M.boxes;let zmin=Infinity;
  for(const sx of ROAD_SRC){const dx=sx-x,dy=SITE.ROAD_Y-y,R=Math.hypot(dx,dy);
    if((dx*nx+dy*ny)<=0.17*R)continue;             // road point is behind or grazing this façade
    let zray=0;
    for(let k=0;k<B.length;k++){if(k===bi)continue;const t=segHit(B[k],x,y,dx,dy);
      if(t>=0){const te=Math.min(segExit,0.98),z=(B[k].h-0.5*te)/(1-te);if(z>zray)zray=z}}   // sight line must clear the far edge
    if(zray<zmin)zmin=zray;if(zmin===0)break}
  return zmin}
function shielded(M,samples){                       // share of façade area with no line of sight to the road
  const n=Math.round(M.H/FLOOR);let tot=0,q=0;
  for(const s of samples){const z=exposeHeight(M,s.bi,s.x+s.nx*0.3,s.y+s.ny*0.3,s.nx,s.ny);let fl=0;
    for(let i=0;i<n;i++)if((i+.5)*FLOOR<z)fl++;
    s.quietFloors=fl;tot+=s.len*n;q+=s.len*fl}
  return tot?q/tot*100:0}

/* ---- all eleven values ---- */
function evaluate(v,M){
  M=M||massing(v);const m=MAT[v.mat],st=v.storeys,H=M.H;
  const highRise=(st-1)*FLOOR>22;
  const GFA=M.area*st,far=GFA/SITE.A;
  const homes=Math.round(GFA*NET/HOME),aff=Math.round(homes*v.aff);
  const sun=sunShare(M);
  const fs=facadeSamples(M,8),dl=daylight(M,fs);
  const AV=M.perim/M.area+2/H;                                   // envelope / volume, 1/m
  const heat=Math.max(10,8+60*AV*(0.8+v.wwr)-22*v.wwr*dl.southGain);
  const facPerGFA=dl.flen*H/GFA;                                  // m² façade per m² floor area
  const spaces=homes*v.park;
  const ec=m.ec*(1+0.012*Math.max(0,st-6))+(highRise?25:0)+facPerGFA*(50+50*v.wwr)+spaces*9000/GFA+M.area*v.green*25/GFA;
  const cost=m.cost*(1+0.008*Math.max(0,st-5))*(highRise?1.10:1)+facPerGFA*(300+600*v.wwr)+spaces*38000/GFA+M.area*v.green*80/GFA;
  const openA=SITE.A-M.area,open=homes?openA/(homes*PERSONS):0;
  const soil=clamp((openA*0.75-Math.max(0,spaces*30-M.area))/SITE.A*100,0,100);
  const k=[far,homes,aff,sun,dl.share,heat,ec,cost,open,soil,shielded(M,fs)].map(x=>Math.round(x*100)/100);   // 2 decimals: stored and live values are identical
  k.M=M;k.fs=fs;k.AV=AV;k.south=dl.southGain;k.fac=facPerGFA;k.highRise=highRise;
  return k;
}

/* ---- seeded sample of the design space ----
   Draws variables at random; a draw is kept when the layout reaches its target
   coverage under the spacing rule and the density lies between GFZ 0.8 and 4.2. */
const SEED=20250916,N_SCHEMES=2600;
function sampler(seed){
  const R=rng(seed);let draws=0;
  return{get draws(){return draws},next(){
    for(;;){draws++;
      const v={typ:Math.floor(R()*5),storeys:3+Math.floor(R()*12),cov:+(0.2+R()*0.35).toFixed(2),ori:Math.round(R()*18)*5,
        wwr:+(0.2+Math.round(R()*8)*0.05).toFixed(2),mat:Math.floor(R()*3),aff:+(Math.round(R()*10)*0.05).toFixed(2),
        park:+(0.2+Math.round(R()*16)*0.05).toFixed(2),green:+(Math.round(R()*10)*0.1).toFixed(1)};
      if(!ORIENTED(v))v.ori=0;
      const M=massing(v),far=M.area*v.storeys/SITE.A;
      if(M.reached&&far>=0.8&&far<=4.2)return{v,M}}}}}
function sampleSpace(n,seed){const it=sampler(seed),out=[];
  while(out.length<n){const{v,M}=it.next();out.push({id:out.length,v,k:Array.from(evaluate(v,M)),fam:0,x:0,y:0})}
  sampleSpace.draws=it.draws;return out}
/* compact encoding of the sample: 9 bytes of variables and 11 Int32 (value x 100) per scheme */
const packV=v=>[v.typ,v.storeys,Math.round(v.cov*100),v.ori/5,Math.round(v.wwr*100),v.mat,Math.round(v.aff*100),Math.round(v.park*100),Math.round(v.green*10)];
const unpackV=a=>({typ:a[0],storeys:a[1],cov:a[2]/100,ori:a[3]*5,wwr:a[4]/100,mat:a[5],aff:a[6]/100,park:a[7]/100,green:a[8]/10});
