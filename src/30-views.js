/* ================================================================== drawings
   Four drawings of one scheme, all generated from massing(v):
   site plan, isometric volume, north-south section, typical floor plan.   */
function pal(){const g=css;return{site:g("--site"),road:g("--road"),park:g("--park"),ink:g("--ink"),ink2:g("--ink-2"),ink3:g("--ink-3"),line:g("--line"),
  bldg:g("--bldg"),bldg2:g("--bldg-2"),good:g("--good"),bad:g("--bad"),you:g("--you"),accent:g("--accent"),surface:g("--surface"),tree:g("--tree"),
  shade:g("--shade"),glass:g("--glass"),m:[g("--m0"),g("--m1"),g("--m2")],roof:g("--roof"),path:g("--path"),dark:document.documentElement.dataset.theme==="dark"||(document.documentElement.dataset.theme!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)}}
const PAL_LIGHT={site:"#F7F8F5",road:"#C9CFD4",park:"#CFE3CF",ink:"#13202D",ink2:"#4B5A69",ink3:"#7A8896",line:"#D2DAE0",bldg:"#35506E",bldg2:"#6E8CAD",good:"#2D7A4E",bad:"#B03E2B",you:"#B8690B",accent:"#2A63AB",surface:"#FFFFFF",tree:"#7FA884",shade:"#1B2A3A",glass:"#3F5F7F",m:["#C9CDD1","#DCCFB8","#D9B88A"],roof:"#E9ECEE",path:"#E8E2D2",dark:false};
const MONO='font-family="IBM Plex Mono, ui-monospace, monospace"';
const pts=a=>a.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
function hull(P){P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];
  for(const p of P){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
  return lo.slice(0,-1).concat(up.slice(0,-1))}
function shadowPoly(b,su){const cs=corners(b),sh=b.h*su.len,vx=-su.sx*sh,vy=-su.sy*sh;return hull(cs.concat(cs.map(c=>[c[0]+vx,c[1]+vy])))}
const ROAD_TREES=[];for(let x=12;x<=228;x+=24)ROAD_TREES.push([x,-3.2]);
const PARK_TREES=(()=>{const r=rng(9),a=[];for(let i=0;i<15;i++)a.push([6+r()*228,104.5+r()*15]);return a})();
const TREE_CAND=(()=>{const r=rng(5),a=[];for(let y=10;y<95;y+=15)for(let x=10;x<235;x+=15)a.push([x+(r()-.5)*7,y+(r()-.5)*7]);return a})();
function siteTrees(M){const out=[];
  for(const p of TREE_CAND){let ok=true;for(const b of M.boxes){const dx=p[0]-b.cx,dy=p[1]-b.cy;if(Math.abs(dx*b.c+dy*b.s)<=b.hl+4.5&&Math.abs(-dx*b.s+dy*b.c)<=b.hd+4.5){ok=false;break}}
    if(ok)out.push(p);if(out.length>=30)break}
  return out}
const compass=(vx,vy)=>["N","NE","E","SE","S","SW","W","NW"][Math.round(((Math.atan2(vx,-vy)/deg+360)%360)/45)%8];

/* ---------------------------------------------------------------- site plan */
function planSVG(v,M,P,detail){
  const ox=14,oy=24,W=268,Hh=146,noon=sunAt(12),shade=clamp((v.storeys-3)/11,0,1),fill=mix(P.bldg2,P.bldg,shade);
  let s=`<rect width="${W}" height="${Hh}" fill="${P.site}"/><g transform="translate(${ox},${oy})">`;
  s+=`<rect x="${-ox}" y="-20" width="${W}" height="14" fill="${P.road}"/><line x1="${-ox}" x2="${W}" y1="-13" y2="-13" stroke="${P.surface}" stroke-width=".8" stroke-dasharray="5 4"/>`;
  s+=`<rect x="${-ox}" y="100" width="${W}" height="${Hh-oy-100}" fill="${P.park}"/><path d="M-14 112 C 40 104, 90 120, 140 110 S 230 104, 256 114" fill="none" stroke="${P.path}" stroke-width="2.2"/>`;
  if(detail>0){const g=sunGrid(M);let c="";for(let iy=0;iy<g.ny;iy++)for(let ix=0;ix<g.nx;ix++){const h=g.hours[iy*g.nx+ix];if(h>=0&&h<2)c+=`<rect x="${ix*CELL}" y="${iy*CELL}" width="${CELL}" height="${CELL}"/>`}
    if(c)s+=`<g fill="${P.accent}" opacity=".16">${c}</g>`}
  s+=`<g fill="${P.shade}" opacity="${P.dark?.35:.13}">${M.boxes.map(b=>`<polygon points="${pts(shadowPoly(b,noon))}"/>`).join("")}</g>`;
  s+=`<rect x="0" y="0" width="${SITE.W}" height="${SITE.D}" fill="none" stroke="${P.ink3}" stroke-width=".6" stroke-dasharray="3 2"/>`;
  if(detail>0){const tr=siteTrees(M).concat(ROAD_TREES,PARK_TREES);s+=`<g fill="${P.tree}" opacity=".85">${tr.map(t=>`<circle cx="${t[0].toFixed(1)}" cy="${t[1].toFixed(1)}" r="2.7"/>`).join("")}</g>`}
  for(const b of M.boxes){const cs=corners(b);s+=`<polygon points="${pts(cs)}" fill="${fill}" stroke="${P.surface}" stroke-width=".4"/>`;
    if(v.green>0){const k=Math.sqrt(v.green)*0.84;s+=`<polygon points="${pts(cs.map(c=>[b.cx+(c[0]-b.cx)*k,b.cy+(c[1]-b.cy)*k]))}" fill="${P.good}" opacity=".5"/>`}}
  if(detail>0){const x0=cutX(M);s+=`<line x1="${x0}" x2="${x0}" y1="-5" y2="105" stroke="${P.you}" stroke-width=".7" stroke-dasharray="6 2 1 2"/><text x="${x0+2}" y="-1" font-size="6" fill="${P.you}" ${MONO}>A</text><text x="${x0+2}" y="107" font-size="6" fill="${P.you}" ${MONO}>A</text>`;
    s+=`<text x="2" y="-9.5" font-size="6" ${MONO} fill="${P.ink2}">ROAD</text><text x="2" y="108" font-size="6" ${MONO} fill="${P.ink2}">PARK</text>`;
    s+=`<g transform="translate(248,10)"><path d="M0 -8 L4 4 L0 1 L-4 4 Z" fill="${P.ink}"/><text x="0" y="12" font-size="6.5" text-anchor="middle" fill="${P.ink}" ${MONO}>N</text></g>`;
    s+=`<g transform="translate(190,116)"><rect width="50" height="1.6" fill="${P.ink}"/><text x="25" y="-2" font-size="6" text-anchor="middle" fill="${P.ink2}" ${MONO}>50 m</text></g>`}
  return{vb:`0 0 ${W} ${Hh}`,svg:s+"</g>"}}

/* ---------------------------------------------------------------- isometric volume (seen from the south-east) */
const ISOC=Math.cos(30*deg);
const iso=(x,y,z)=>[(x-y)*ISOC,(x+y)*0.5-z];
function axoSVG(v,M,P,detail){
  const su=sunAt(14),wall=P.m[v.mat],H=M.H,items=[];let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  const ext=a=>{for(const p of a){if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1]}return a};
  const quad=(xa,ya,xb,yb)=>ext([iso(xa,ya,0),iso(xb,ya,0),iso(xb,yb,0),iso(xa,yb,0)]);
  let g=`<polygon points="${pts(quad(-8,-20,248,-6))}" fill="${P.road}"/><polygon points="${pts(quad(-8,100,248,121))}" fill="${P.park}"/>`;
  g+=`<polygon points="${pts(quad(0,0,240,100))}" fill="${P.site}" stroke="${P.ink3}" stroke-width=".5" stroke-dasharray="3 2"/>`;
  g+=`<g fill="${P.shade}" opacity="${P.dark?.4:.16}">${M.boxes.map(b=>`<polygon points="${pts(shadowPoly(b,su).map(p=>iso(p[0],p[1],0)))}"/>`).join("")}</g>`;
  const glassLit=mix(P.glass,"#FFFFFF",P.dark?0:.28),roof=mix(P.roof,P.good,v.green*0.75),n=v.storeys;
  for(const b of M.boxes){const cs=corners(b);let o="";
    for(let e=0;e<4;e++){const p=cs[e],q=cs[(e+1)%4],ex=q[0]-p[0],ey=q[1]-p[1],len=Math.hypot(ex,ey),nx=ey/len,ny=-ex/len;
      if(nx+ny<=1e-6)continue;                                  // face turned away from the viewer
      const lam=nx*su.sx+ny*su.sy,col=lam>0?mix(wall,"#FFFFFF",.22*lam):mix(wall,P.shade,P.dark?.45:.3);
      o+=`<polygon points="${pts(ext([iso(p[0],p[1],0),iso(q[0],q[1],0),iso(q[0],q[1],H),iso(p[0],p[1],H)]))}" fill="${col}" stroke="${P.ink2}" stroke-width=".25"/>`;
      if(detail>=2&&len>4){const ins=Math.min(1.2,len*0.12)/len,hb=v.wwr*FLOOR,zs=Math.min(0.9,(FLOOR-hb)/2),gl=lam>0?glassLit:P.glass;let w="";
        const ax=p[0]+ex*ins,ay=p[1]+ey*ins,bx=p[0]+ex*(1-ins),by=p[1]+ey*(1-ins);
        for(let i=0;i<n;i++){const z0=i*FLOOR+zs,z1=z0+hb;w+=`<polygon points="${pts([iso(ax,ay,z0),iso(bx,by,z0),iso(bx,by,z1),iso(ax,ay,z1)])}"/>`}
        o+=`<g fill="${gl}" opacity=".9">${w}</g>`}
      else if(detail===1){let w="";for(let i=1;i<n;i++){const a=iso(p[0],p[1],i*FLOOR),c=iso(q[0],q[1],i*FLOOR);w+=`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${c[0].toFixed(1)} ${c[1].toFixed(1)}`}
        o+=`<path d="${w}" stroke="${P.ink2}" stroke-width=".2" fill="none" opacity=".6"/>`}}
    o+=`<polygon points="${pts(ext(cs.map(c=>iso(c[0],c[1],H))))}" fill="${roof}" stroke="${P.ink2}" stroke-width=".3"/>`;
    items.push([b.cx+b.cy,o])}
  if(detail>=1){const tree=(t,far)=>{const a=iso(t[0],t[1],0),c=iso(t[0],t[1],5.6);ext([[c[0]-4,c[1]-4],[c[0]+4,a[1]]]);
      return`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${c[0].toFixed(1)}" y2="${c[1].toFixed(1)}" stroke="${P.ink3}" stroke-width=".6"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="3.4" fill="${P.tree}"/><circle cx="${(c[0]-.9).toFixed(1)}" cy="${(c[1]-.9).toFixed(1)}" r="1.9" fill="${mix(P.tree,"#FFFFFF",P.dark?.12:.3)}"/>`};
    for(const t of siteTrees(M).concat(ROAD_TREES,PARK_TREES))items.push([t[0]+t[1],tree(t)])}
  items.sort((a,b)=>a[0]-b[0]);
  if(detail>=1){const a=iso(232,-13,0);g+=`<text x="${a[0].toFixed(1)}" y="${(a[1]+2).toFixed(1)}" font-size="6" ${MONO} fill="${P.ink2}" text-anchor="end">ROAD</text>`;
    const c=iso(8,113,0);g+=`<text x="${c[0].toFixed(1)}" y="${(c[1]+2).toFixed(1)}" font-size="6" ${MONO} fill="${P.ink2}">PARK</text>`;
    const nn=iso(252,-6,0),n2=iso(252,-22,0);g+=`<line x1="${nn[0]}" y1="${nn[1]}" x2="${n2[0]}" y2="${n2[1]}" stroke="${P.ink}" stroke-width="1"/><text x="${n2[0]+2}" y="${n2[1]}" font-size="6.5" ${MONO} fill="${P.ink}">N</text>`;ext([[n2[0]+8,n2[1]-6]])}
  const pad=4;return{vb:`${(x0-pad).toFixed(1)} ${(y0-pad).toFixed(1)} ${(x1-x0+2*pad).toFixed(1)} ${(y1-y0+2*pad).toFixed(1)}`,svg:`<rect x="${x0-pad}" y="${y0-pad}" width="${x1-x0+2*pad}" height="${y1-y0+2*pad}" fill="${P.site}"/>`+g+items.map(i=>i[1]).join("")}}

/* ---------------------------------------------------------------- section A-A (north on the left) */
function cutAt(M,x0){const iv=[];
  for(const b of M.boxes){const cs=corners(b),ys=[];for(let e=0;e<4;e++){const p=cs[e],q=cs[(e+1)%4];if((p[0]-x0)*(q[0]-x0)<=0&&p[0]!==q[0])ys.push(p[1]+(q[1]-p[1])*(x0-p[0])/(q[0]-p[0]))}
    if(ys.length>=2){const a=Math.min(...ys),c=Math.max(...ys);if(c-a>=3)iv.push([a,c])}}
  iv.sort((a,b)=>a[0]-b[0]);const out=[];for(const i of iv){const l=out[out.length-1];if(l&&i[0]-l[1]<0.3)l[1]=Math.max(l[1],i[1]);else out.push(i.slice())}return out}
function cutX(M){let best=120,bs=-1;for(let x=12;x<=228;x+=6){const iv=cutAt(M,x);if(!iv.length)continue;const gaps=iv.length-1,len=iv.reduce((s,i)=>s+i[1]-i[0],0);
    const sc=gaps*1000+Math.min(len,60)-Math.abs(x-120)*0.05;if(sc>bs){bs=sc;best=x}}return best}
function sectionSVG(v,M,P){
  const x0=cutX(M),iv=cutAt(M,x0),H=M.H,k=1.9,gy=118,X=y=>8+(y+24)*k,Z=z=>gy-z*k,noon=sunAt(12),ta=Math.tan(noon.alt);
  let s=`<rect width="300" height="150" fill="${P.site}"/>`;
  s+=`<rect x="${X(-24)}" y="${gy}" width="${150*k}" height="22" fill="${mix(P.site,P.ink3,.18)}"/><rect x="${X(-20)}" y="${gy}" width="${14*k}" height="2.4" fill="${P.road}"/><rect x="${X(100)}" y="${gy}" width="${24*k}" height="2.4" fill="${P.park}"/>`;
  for(const b of M.boxes){const cs=corners(b),ya=Math.min(...cs.map(c=>c[1])),yb=Math.max(...cs.map(c=>c[1]));s+=`<rect x="${X(ya).toFixed(1)}" y="${Z(H).toFixed(1)}" width="${((yb-ya)*k).toFixed(1)}" height="${(H*k).toFixed(1)}" fill="${P.surface}" stroke="${P.ink3}" stroke-width=".4" opacity=".55"/>`}
  const tree=(y,h)=>`<line x1="${X(y)}" x2="${X(y)}" y1="${gy}" y2="${Z(h)}" stroke="${P.ink3}" stroke-width=".7"/><circle cx="${X(y)}" cy="${Z(h+2)}" r="${3.2*k}" fill="${P.tree}" opacity=".9"/>`;
  s+=tree(-3.2,5)+tree(106,5)+tree(116,6.5);
  iv.forEach((c,i)=>{                                           // noon shadow of each cut building
    let tip=c[0]-H/ta,hz=0;const nb=iv[i-1];if(nb&&nb[1]>tip){tip=nb[1];hz=H-(c[0]-nb[1])*ta}
    s+=`<polygon points="${X(c[0])},${gy} ${X(c[0])},${Z(H)} ${X(tip).toFixed(1)},${Z(hz).toFixed(1)}${hz>0?` ${X(tip).toFixed(1)},${gy}`:""}" fill="${P.you}" opacity=".13"/><line x1="${X(c[0])}" y1="${Z(H)}" x2="${X(tip).toFixed(1)}" y2="${Z(hz).toFixed(1)}" stroke="${P.you}" stroke-width=".7" stroke-dasharray="3 2"/>`});
  for(const c of iv){s+=`<rect x="${X(c[0]).toFixed(1)}" y="${Z(H).toFixed(1)}" width="${((c[1]-c[0])*k).toFixed(1)}" height="${(H*k).toFixed(1)}" fill="${P.bldg}"/>`;
    let fl="";for(let i=1;i<v.storeys;i++)fl+=`M${X(c[0]).toFixed(1)} ${Z(i*FLOOR).toFixed(1)}H${X(c[1]).toFixed(1)}`;s+=`<path d="${fl}" stroke="${P.site}" stroke-width=".5"/>`}
  for(let i=0;i<iv.length-1;i++){const a=iv[i],b=iv[i+1],gap=b[0]-a[1],rise=1.55+gap*T25,ok=rise>=H,col=ok?P.good:P.bad,top=Math.min(rise,H+6);
    s+=`<line x1="${X(a[1])}" y1="${Z(1.55)}" x2="${X(a[1]+(top-1.55)/T25).toFixed(1)}" y2="${Z(top).toFixed(1)}" stroke="${col}" stroke-width=".9"/>`;
    s+=`<text x="${X((a[1]+b[0])/2).toFixed(1)}" y="${gy+9}" font-size="5.6" text-anchor="middle" ${MONO} fill="${P.ink2}">${gap.toFixed(0)} m</text><text x="${X((a[1]+b[0])/2).toFixed(1)}" y="${gy+16}" font-size="5.6" text-anchor="middle" ${MONO} fill="${col}">25° ${ok?"passes":"fails"}</text>`}
  if((v.storeys-1)*FLOOR>15)s+=`<line x1="${X(-24)}" x2="${X(124)}" y1="${Z(22)}" y2="${Z(22)}" stroke="${P.ink3}" stroke-width=".5" stroke-dasharray="1.5 2"/><text x="${X(-23)}" y="${Z(22)-2}" font-size="5.4" ${MONO} fill="${P.ink3}">22 m, high-rise limit for the top floor</text>`;
  const last=iv[iv.length-1];if(last){const xx=X(last[1])+4;s+=`<path d="M${xx} ${gy}V${Z(H)}M${xx-2} ${gy}h4M${xx-2} ${Z(H)}h4" stroke="${P.ink}" stroke-width=".6" fill="none"/><text x="${xx+2}" y="${Z(H)-3}" font-size="6" text-anchor="end" ${MONO} fill="${P.ink}">${v.storeys} storeys, ${H.toFixed(1)} m</text>`}
  const sx=276,sy=20;s+=`<circle cx="${sx}" cy="${sy}" r="5" fill="${P.you}"/><line x1="${sx-7}" y1="${sy+7*ta}" x2="${sx-30}" y2="${sy+30*ta}" stroke="${P.you}" stroke-width=".8" stroke-dasharray="3 2"/><text x="${sx-10}" y="${sy+2}" font-size="5.6" text-anchor="end" ${MONO} fill="${P.ink2}">noon sun on 21 March, ${(noon.alt/deg).toFixed(1)}°</text>`;
  s+=`<text x="${X(-23)}" y="${gy+9}" font-size="5.6" ${MONO} fill="${P.ink2}">ROAD</text><text x="${X(123)}" y="${gy+9}" font-size="5.6" text-anchor="end" ${MONO} fill="${P.ink2}">PARK</text><text x="${X(-23)}" y="12" font-size="6" ${MONO} fill="${P.ink2}">Section A–A, north on the left</text>`;
  return{vb:"0 0 300 150",svg:s,x0,gaps:iv.length-1}}

/* ---------------------------------------------------------------- typical floor (schematic) */
function floorInfo(v,M){let b=M.boxes[0];for(const c of M.boxes)if(c.L>b.L+0.01)b=c;
  const nU=Math.max(1,Math.round(b.L*b.D*NET/HOME)),through=b.D<=16.5;return{b,nU,through,area:b.L*b.D*NET/nU}}
function floorSVG(v,M,P){
  const{b,nU,through,area}=floorInfo(v,M),sc=Math.min(248/b.L,74/b.D),w=b.L*sc,h=b.D*sc,ox=(300-w)/2,oy=34;
  let s=`<rect width="300" height="150" fill="${P.site}"/><rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${P.surface}" stroke="${P.ink}" stroke-width="1.4"/>`;
  const hs=Math.max(0.55,v.wwr),ls=v.wwr/hs,cells=[];
  if(through){for(let i=0;i<nU;i++)cells.push([i*w/nU,0,w/nU,h]);
    for(let i=1;i<nU;i++)s+=`<line x1="${ox+i*w/nU}" x2="${ox+i*w/nU}" y1="${oy}" y2="${oy+h}" stroke="${P.ink2}" stroke-width=".6"/>`;
    for(let i=0;i<nU;i+=2){const cx=ox+Math.min(nU-0.5,i+1)*w/nU,cw=Math.min(2.8*sc,w/nU*0.6),ch=Math.min(5.2*sc,h*0.5);
      s+=`<rect x="${cx-cw/2}" y="${oy}" width="${cw}" height="${ch}" fill="${mix(P.surface,P.ink3,.35)}" stroke="${P.ink2}" stroke-width=".5"/><path d="M${cx-cw/2} ${oy+ch*.33}h${cw}M${cx-cw/2} ${oy+ch*.66}h${cw}" stroke="${P.ink2}" stroke-width=".3"/>`}
  }else{const per=Math.ceil(nU/2),cb=clamp(b.D-15,2.2,7)*sc,uh=(h-cb)/2;
    s+=`<rect x="${ox}" y="${oy+uh}" width="${w}" height="${cb}" fill="${mix(P.surface,P.ink3,.3)}"/>`;
    for(let r=0;r<2;r++){const n=r===0?per:Math.max(1,nU-per);for(let i=0;i<n;i++)cells.push([i*w/n,r?uh+cb:0,w/n,uh]);
      for(let i=1;i<n;i++)s+=`<line x1="${ox+i*w/n}" x2="${ox+i*w/n}" y1="${oy+(r?uh+cb:0)}" y2="${oy+(r?h:uh)}" stroke="${P.ink2}" stroke-width=".6"/>`}
    const cw=Math.min(6*sc,w*0.25);s+=`<rect x="${ox+w/2-cw/2}" y="${oy+uh}" width="${cw}" height="${cb}" fill="${mix(P.surface,P.ink3,.6)}" stroke="${P.ink2}" stroke-width=".5"/>`}
  let win="";for(const c of cells){const gl=c[2]*ls,gx=ox+c[0]+(c[2]-gl)/2;
    if(c[1]===0)win+=`M${gx.toFixed(1)} ${oy}h${gl.toFixed(1)}`;if(through||c[1]>0)win+=`M${gx.toFixed(1)} ${oy+h}h${gl.toFixed(1)}`}
  s+=`<path d="${win}" stroke="${P.accent}" stroke-width="2.6" fill="none"/>`;
  const top=compass(b.s,-b.c),bot=compass(-b.s,b.c);
  s+=`<text x="150" y="${oy-6}" font-size="6.2" text-anchor="middle" ${MONO} fill="${P.ink2}">façade facing ${top}</text><text x="150" y="${oy+h+11}" font-size="6.2" text-anchor="middle" ${MONO} fill="${P.ink2}">façade facing ${bot}</text>`;
  s+=`<path d="M${ox} ${oy+h+17}h${w}M${ox} ${oy+h+15}v4M${ox+w} ${oy+h+15}v4" stroke="${P.ink}" stroke-width=".6" fill="none"/><text x="150" y="${oy+h+26}" font-size="6.2" text-anchor="middle" ${MONO} fill="${P.ink}">${b.L.toFixed(1)} m long, ${b.D.toFixed(1)} m deep</text>`;
  const na=Math.atan2(-b.c,-b.s)/deg;s+=`<g transform="translate(278,16) rotate(${(na+90).toFixed(0)})"><path d="M0 -8 L4 4 L0 1 L-4 4 Z" fill="${P.ink}"/></g><text x="278" y="32" font-size="6" text-anchor="middle" ${MONO} fill="${P.ink}">N</text>`;
  s+=`<text x="8" y="12" font-size="6" ${MONO} fill="${P.ink2}">Typical floor of the longest building, schematic</text>`;
  s+=`<text x="8" y="143" font-size="6" ${MONO} fill="${P.ink2}">${nU} home${nU>1?"s":""} per floor, about ${Math.round(area)} m² each; ${through?"through units with a stair core per pair":"units on both sides of a central core"}</text>`;
  return{vb:"0 0 300 150",svg:s}}

const VIEWS={plan:{name:"Site plan",fn:(v,M,P)=>planSVG(v,M,P,1),cap:"Shadows at noon on 21 March. Blue-tinted ground gets less than two hours of sun that day."},
  axo:{name:"Volume",fn:(v,M,P)=>axoSVG(v,M,P,2),cap:"Isometric view from the south-east with shadows at 14:00 on 21 March. Window bands show the window-to-wall ratio."},
  section:{name:"Section",fn:(v,M,P)=>sectionSVG(v,M,P),cap:"Cut A–A with the noon sun on 21 March and the 25° daylight line across each gap."},
  floor:{name:"Floor plan",fn:(v,M,P)=>floorSVG(v,M,P),cap:"Schematic typical floor. Glazing is drawn to the window-to-wall ratio."}};
function drawInto(svg,view,v,M,P){const r=VIEWS[view].fn(v,M||massing(v),P||pal());svg.setAttribute("viewBox",r.vb);svg.innerHTML=r.svg;return r}
