// Tidepool geometry only. Coordinates are on a Y-up unit disc; the engine
// owns trajectories, capture, contact priority, score, and actual solvability.
const PI=3.141592653589793, TAU=2*PI;
const sq=x=>x*x;
const d2=(a,b)=>sq(a.x-b.x)+sq(a.y-b.y);
const norm2=p=>sq(p.x)+sq(p.y);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const quant=x=>Math.round(x*1e6)/1e6||0;
const xy=(x,y)=>({x:quant(x),y:quant(y)});
const word=x=>Number.isFinite(x)?Math.max(0,Math.floor(x))>>>0:0;
function mix(x) {
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
function sample(seed) {
  let s=seed>>>0;
  return ()=>{s=(s+0x9e3779b9)>>>0;return mix(s)/4294967296;};
}
// Fixed IEEE arithmetic, not implementation-approximated platform trig.
// Range-reduced sine has < 1e-7 absolute error on the reduced interval.
function sine(theta){
  let x=theta%TAU;
  if(x>PI)x-=TAU;else if(x<-PI)x+=TAU;
  if(x>PI/2)x=PI-x;else if(x<-PI/2)x=-PI-x;
  const z=x*x;
  return x*(1+z*(-1/6+z*(1/120+z*(-1/5040+z*(1/362880+z*(-1/39916800))))));
}
const cosine=a=>sine(a+PI/2);
const polar=(r,a)=>xy(r*cosine(a),r*sine(a));
function angle(x,y){
  const X=Math.abs(x),Y=Math.abs(y);
  let a=0,b=PI/2;
  for(let i=0;i<24;i++) {
    const mid=(a+b)*.5;
    if(sine(mid)*X<cosine(mid)*Y)a=mid;else b=mid;
  }
  const turn=(a+b)*.5;
  return quant((y<0?-1:1)*(x<0?PI-turn:turn));
}
function length(x){
  let s=2;
  for(let i=0;i<10;i++)s=(s+x/s)*.5;
  return s;
}
function segment2(p,a,b) {
  const x=b.x-a.x,y=b.y-a.y,den=x*x+y*y;
  const t=den?clamp(((p.x-a.x)*x+(p.y-a.y)*y)/den,0,1):0;
  return sq(p.x-a.x-x*t)+sq(p.y-a.y-y*t);
}
const sign=r=>r()<.5?-1:1;
const radius=(p,r)=>({...p,radius:quant(r)});
const free=(p,a,gap)=>d2(p,a)>=sq(gap);
function lined(a,b,solids,margin=.084) {
  return solids.every(p=>segment2(p,a,b)>=sq(p.radius+margin));
}

// The second lesson has a real geometric witness: a direct-to-target
// blocker, plus two clear chords joined at the inset wall. The aim stays
// on a different reachable light. The generator does not claim a hit.
function bankLesson(r,heading){
  for(let i=0;i<144;i++){
    const start=polar(.34+r()*.27,heading+(r()-.5)*.42);
    const wall=polar(.93,heading+sign(r)*(1.02+r()*1.37));
    const x=wall.x-start.x,y=wall.y-start.y,incoming=length(x*x+y*y);
    const nx=wall.x/.93,ny=wall.y/.93,u=x/incoming,v=y/incoming;
    const twice=2*(u*nx+v*ny), hop=.36+.28*r();
    const target=xy(wall.x+(u-twice*nx)*hop,wall.y+(v-twice*ny)*hop);
    const blocker=radius(xy((start.x+target.x)*.5,(start.y+target.y)*.5),.092+r()*.013);
    if(incoming+hop>2.16||!free(start,target,.533)||norm2(target)>.80**2||
      norm2(blocker)>(.96-blocker.radius)**2||
      !lined(start,wall,[blocker],.083)||!lined(wall,target,[blocker],.083))continue;
    return {start,target,blocker};
  }
  return null;
}
function pick(pool,ok,r){
  if(!pool.length) return null;
  const from=Math.floor(r()*pool.length);
  for(let i=0;i<pool.length;i++){
    const p=pool[(i+from)%pool.length];
    if(ok(p))return p;
  }
  return null;
}
function grid(a,step){
  const ps=[], c=cosine(a),s=sine(a), ystep=step*.8660254037844386;
  const band=Math.ceil(.91/ystep);
  for(let j=-band;j<=band;j++)for(let i=-band;i<=band;i++){
    const x=(i+(j&1)*.5)*step,y=j*ystep;
    const p=xy(x*c-y*s,x*s+y*c);
    if(norm2(p)<=.86**2)ps.push(p);
  }
  return ps;
}
function anchor(kind,i,n,r){
  const u=n<=1?0:i/(n-1), v=2*u-1;
  if(kind===0){
    // Isolated brood pockets: one near shoal and two farther colonies.
    const g=i%3,a=[-2.24,-.29,1.57][g]+(r()-.5)*.60;
    return polar([.47,.68,.59][g]+(r()-.5)*.30,a);
  }
  if(kind===1){
    // Surf crescent: outer arc with tributaries on its inner edge.
    return polar((i%3===0?.41:.70)+(r()-.5)*.17,-1.37+2.73*u);
  }
  if(kind===2){
    // Opposing shallows with a single over-water crossing.
    if(i===n-1) return xy((r()-.5)*.20,.30+(r()-.5)*.15);
    return xy((i%2?-1:1)*(.49+(r()-.5)*.23),-.55+1.10*(Math.floor(i/2)/Math.max(1,Math.floor((n-2)/2))));
  }
  if(kind===3){
    // A high arc and an open belly (one or two bridges through the belly).
    return polar((i%4===0?.32:.73)+(r()-.5)*.16,-2.52+5.11*u);
  }
  // A forked passage, with one wing protected by its oblique approach.
  return xy(v*.70,(i%2?1:-1)*(.12+.37*Math.abs(v))+(r()-.5)*.13);
}

export function gardenFor(index,seed){
  const level=word(index), key=Number.isFinite(seed)?Math.trunc(seed)>>>0:0, r=sample(mix(key^mix(level+0x4f1bbcdc)));
  const heading=r()*TAU, layout=level<2?1:Math.floor(r()*5), rotation=heading+1.24+(r()-.5)*1.15;
  const deep=level>=8, difficulty=level<2?"gentle":deep?"deep":"drift";
  const n=level===0?3:level===1?4:deep?7+Math.floor(r()*5):5+Math.floor(r()*4);
  const blockers=level<2?0:deep?2+Math.floor(r()*3):1+Math.floor(r()*3);
  const eddies=level<2?0:deep?Math.floor(r()*3):(r()<.43?1:0);
  const lesson=level===1?bankLesson(r,heading):null;
  const start=lesson?.start??polar(.22+.38*r(),heading);
  const pool=grid(rotation,.105), spare=grid(heading+.68,.257);
  const stones=lesson?[lesson.blocker]:[], currents=[];
  const legalAim=p=>norm2(p)<.78**2&&free(p,start,.29)&&d2(p,start)<.73**2&&
    (!lesson||free(p,lesson.target,.243))&&
    stones.every(b=>free(p,b,b.radius+.147))&&lined(start,p,stones);
  let first=null;
  for(let i=0;i<45&&!first;i++){
    const reach=.36+r()*.24,a=heading+PI+(r()-.5)*2.2;
    const p=xy(start.x+reach*cosine(a),start.y+reach*sine(a));
    if(legalAim(p))first=p;
  }
  first??=pick(pool,legalAim,r);
  // Explicit angular escape if the random probes and the lattice missed.
  for(let j=0;j<128&&!first;j++){
    const reach=.32+.1*(j%4), a=heading+PI+(j>>2)*TAU/32;
    const p=xy(start.x+reach*cosine(a),start.y+reach*sine(a));
    if(legalAim(p))first=p;
  }
  const lights=[first];
  if(lesson)lights.push(lesson.target);
  const fixed=lights.length, wanted=eddies;
  for(let i=0;i<wanted;i++){
    const p=pick(pool,q=>norm2(q)<.68**2&&
      free(q,start,.40)&&lights.every(l=>free(q,l,.405))&&
      currents.every(c=>free(q,c,.574))&&segment2(q,start,first)>.365**2,r);
    if(p)currents.push({...radius(p,.27),strength:quant(1.03+.22*r()),swirl:sign(r)});
  }
  const lightOK=p=>norm2(p)<=.83**2&&free(p,start,.249)&&lights.every(q=>free(p,q,.242))&&
    stones.every(q=>free(p,q,q.radius+.147))&&currents.every(q=>free(p,q,q.radius+.128));
  const C=cosine(rotation),S=sine(rotation);
  for(let i=fixed;i<n;i++){
    const a=anchor(layout,i-fixed,n-fixed,r), x=a.x*C-a.y*S,y=a.x*S+a.y*C;
    let out=null;
    for(let j=0;j<24&&!out;j++){
      const wiggle=j===0?0:j<10?.20:.43;
      const p=xy(x+(r()-.5)*wiggle,y+(r()-.5)*wiggle);
      if(lightOK(p))out=p;
    }
    out??=pick(pool,lightOK,r);
    if(!out)break;
    lights.push(out);
  }
  // Packing escape hatch: restart only the decorative placement, retaining
  // the first light and the tutorial witness. Reclaim an eddy if needed.
  while(lights.length<n){
    lights.length=fixed;
    while(lights.length<n){
      const p=pick(spare,lightOK,r);
      if(!p)break;
      lights.push(p);
    }
    if(lights.length===n||!currents.length)break;
    currents.pop();
  }
  for(let i=0;i<blockers;i++){
    const wide=.09+.06*r();
    const gap=(q,br)=>norm2(q)<(1-br-.095)**2&&free(q,start,br+.125)&&
      lights.every(l=>free(q,l,br+.147))&&stones.every(b=>free(q,b,b.radius+br+.052))&&
      currents.every(b=>free(q,b,b.radius+br+.030))&&segment2(q,start,first)>(br+.087)**2;
    let size=wide,p=pick(pool,q=>gap(q,size),r);
    if(!p){size=.09;p=pick(pool,q=>gap(q,size),r);}
    if(p)stones.push(radius(p,size));
  }
  return {
    seed:key,difficulty,par:level<2?4:Math.ceil(lights.length*(deep?.66:.76))+1,
    start,aimAngle:angle(first.x-start.x,first.y-start.y),
    plankton:lights.map((p,id)=>({id,...p,taken:false})),
    bumpers:stones.map((p,id)=>({id,...p,curl:sign(r)})),
    currents:currents.map((p,id)=>({id,...p})),
  };
}
