import {W,H,HZ,delta,distance,random} from "./rules.mjs"
export const PLANS=["late thief","early tower","ring miser","constant surger","orbit parker","thrower","mixed","mixed worse","threshold snipe","banker"]
const unit=(x,y)=>{const d=Math.hypot(x,y);return d>1e-9?[x/d,y/d]:[0,0]}
const towards=(p,q)=>unit(delta(p.x,q.x,W),delta(p.y,q.y,H))
const wrap=(v,w)=>((v%w)+w)%w
function aimAt(p,x,y){return towards(p,{x:wrap(x,W),y:wrap(y,H)})}
function chase(s,i){
  const p=s.players[i],h=s.heart
  if(h.tower<0)return aimAt(p,h.x+h.vx*.25,h.y+h.vy*.25)
  const tower=s.players[h.tower],lx=delta(tower.x,h.x,W),ly=delta(tower.y,h.y,H)
  const mid={x:wrap(tower.x+lx*.55,W),y:wrap(tower.y+ly*.55,H)}
  // Estimate the visible line's translation, then aim to the far side of it,
  // not at the heart itself. Each reaction still sees only the current state.
  const eta=Math.min(.7,distance(p,mid)/Math.max(1,s.k.speed))
  const [nx,ny]=unit(-ly,lx),side=delta(mid.x,p.x,W)*nx+delta(mid.y,p.y,H)*ny>=0?1:-1
  return aimAt(p,mid.x+tower.vx*eta-side*nx*14,mid.y+tower.vy*eta-side*ny*14)
}
function flee(s,i){
  const p=s.players[i];let x=0,y=0
  for(let j=0;j<3;j++)if(j!==i){const q=s.players[j],dx=delta(q.x,p.x,W),dy=delta(q.y,p.y,H),d=Math.hypot(dx,dy)||1
    const w=1/(d+20);x+=dx/d*w;y+=dy/d*w}
  const [vx,vy]=unit(p.vx,p.vy)
  return unit(x*80+vx*.25,y*80+vy*.25)
}
function orbit(s,i){
  const p=s.players[i],h=s.heart,dx=delta(p.x,h.x,W),dy=delta(p.y,h.y,H),D=Math.hypot(dx,dy)||1
  const inwards=Math.max(-.9,Math.min(.9,(D-48)/38))
  return unit(-dy/D+dx/D*inwards,dx/D+dy/D*inwards)
}
export function createHand(name,seed,i){
  if(!PLANS.includes(name))throw Error("unknown hand "+name)
  const r=random(seed),period=Math.round((name==="mixed worse"?.4:.25)*HZ),error=name==="mixed worse"?.18:.09
  let input={down:true,dx:0,dy:1,flick:false},next=0
  return (s,until)=>{
    if(s.tick<next){input.flick=false;return input}
    next=s.tick+period
    const p=s.players[i],h=s.heart,towing=h.tower===i,ring=s.rings[i]>0,near=distance(p,h),time=until-s.tick/HZ
    let d=towing?flee(s,i):chase(s,i),flick=false,down=true
    if(name==="late thief"&&time>3&&!towing)d=orbit(s,i)
    if(name==="orbit parker")d=orbit(s,i)
    if(name==="threshold snipe"&&s.rings[i]>Math.max(...s.rings.filter((_,j)=>j!==i))*.5&&time>.6){d=orbit(s,i);if(towing)down=false}
    if(name==="constant surger")flick=ring
    if(name==="thrower")flick=ring&&towing&&r()<.70
    if(name==="mixed"||name==="banker"||name==="mixed worse")flick=ring&&!towing&&near<65&&time>1&&r()<.35
    if(name==="late thief"&&time<=3&&!towing)flick=ring&&near<85&&r()<.7
    // Early tower and miser both never squander the tow; miser keeps every ring,
    // while early tower spends one to reclaim a lost heart near a rival.
    if(name==="early tower"&&!towing&&ring&&near<35)flick=r()<.30
    // Sets its loose rings firm by letting go when a rival is close.
    if(name==="banker"&&towing&&h.towRings>=4&&Math.min(...s.players.map((q,j)=>j===i?1e9:distance(q,p)))<70)down=false
    d=unit(d[0]+(r()*2-1)*error,d[1]+(r()*2-1)*error)
    input={down,dx:d[0],dy:d[1],flick}
    return input
  }
}
export const TIMELINES=[
  {name:"slow",openings:[[130,1]],intervals:[.9,1.02,.95]},
  {name:"normal",openings:[[35,.85],[70,1],[105,.8],[140,1]],intervals:[.54]},
  {name:"dance",openings:Array.from({length:8},(_,i)=>[(i+1)*18,.65+(i%3)*.175]),intervals:[.36]},
  {name:"uneven",openings:[[21,.7],[57,.95],[109,1],[143,.8]],intervals:[.42,.64,.5,.88,.48,.57]}
]
// No recording: invented tick timelines with non-overlapping opening events.
export function timeline(spec){
  const beats=new Set(),openings=new Map(spec.openings.map(([t,size])=>[Math.round(t*HZ),size]))
  for(let t=0,i=0;t<150;i++){t+=spec.intervals[i%spec.intervals.length];beats.add(Math.round(t*HZ))}
  return {beats,openings}
}
