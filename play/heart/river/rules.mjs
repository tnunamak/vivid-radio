// The sea carries everybody up the picture to the place where the song will open.
// All places are in the moving picture, 400 wide and 760 high; the stream runs downwards.
export const W=400,H=760,HZ=120,DT=1/HZ
// speed, grip: how quick a swimmer is and how sharply it turns. tow: how much slower the tower is than its hunters. go: the least share of its speed while a finger is down.
// line, stream: how long the heart's line is and how strongly the water lays it straight. lift: how strongly the water raises a low tower.
// cut: how quick across the line a cut must be. immune: seconds a new tower is safe. burst, glide, flee: how much quicker and straighter a thief leaves, and for how long.
// tire, hold: what each loose ring costs in speed, and up to how many. fast: how much quicker the dark water is. wake: the push behind a tower.
// fling: the least speed of a thrown heart. drag: how soon it slows down. slow: the speed below which its thrower may take it again.
export const BASE={speed:360,tow:.3,grip:5,go:.9,line:145,stream:260,lift:15,cut:200,immune:.9,burst:.8,glide:.9,flee:.6,touch:20,tire:.025,hold:12,full:32,body:46,shove:900,lane:62,bend:105,wind:.55,fast:.35,wake:1500,fling:600,drag:1.6,slow:110}
export function random(seed){let n=seed|0;return()=>{let t=n=n+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// The bright current: where the heart beats for whoever tows it. It winds, so the tower must turn.
export const current=(s,y,tick=s.tick)=>{const t=tick/HZ-(y-300)/150,w=s.k.wind;return 200+s.k.bend*Math.sin(t*w+s.seed%7)*.8+s.k.bend*.35*Math.sin(t*w*2.3+s.seed%5)}
export const inside=s=>{const h=s.heart,p=s.players[h.tower];return !!p&&Math.abs(p.x-current(s,p.y))<s.k.lane}
export const loose=(s,i)=>s.heart.tower===i?s.heart.loose:0
export function begin(seed,k={}){
  const r=random(seed)
  return{seed,tick:0,k:{...BASE,...k},players:[0,1,2].map(i=>({x:80+120*i,y:470+r()*120,vx:0,vy:0,down:false})),
    heart:{x:120+r()*160,y:190,vx:0,vy:0,tower:-1,since:-999,loose:0,won:false,by:-1},rings:[0,0,0],flowers:[0,0,0],cuts:0,tries:0,openings:0,spark:null}
}
export const copy=s=>({...s,players:s.players.map(p=>({...p})),heart:{...s.heart},rings:s.rings.slice(),flowers:s.flowers.slice()})
const LOW=560 // Below this is the thumb's place.
const keep=(p,m)=>{if(p.x<m){p.x=m;p.vx=Math.max(0,p.vx)}if(p.x>W-m){p.x=W-m;p.vx=Math.min(0,p.vx)}if(p.y<60){p.y=60;p.vy=Math.max(0,p.vy)}if(p.y>LOW){p.y=LOW;p.vy=Math.min(0,p.vy)}}
// n: how many steps at once. A match is always played with 1; a hand that only thinks ahead may take longer ones.
export function step(s,inputs,{beat=false,opening=null}={},n=1){
  s.tick+=n;const k=s.k,h=s.heart,T=DT*n
  if(h.tower>=0&&!inputs[h.tower]?.down){
    // Letting go throws the heart the way it swings, across its line. So the moment decides where it goes.
    const p=s.players[h.tower],x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)||1,ux=y/d,uy=-x/d,swing=(h.vx-p.vx)*ux+(h.vy-p.vy)*uy,side=swing<0?-1:1,v=(h.vx*ux+h.vy*uy)*side
    if(v<k.fling){h.vx+=ux*side*(k.fling-v);h.vy+=uy*side*(k.fling-v)}
    h.by=h.tower;h.tower=-1;h.since=s.tick;h.loose=0
  }
  const was=s.players.map(p=>[p.x,p.y])
  s.players.forEach((p,i)=>{
    const a=inputs[i]??{};p.down=!!a.down
    // The dark water beside the bright current is quicker: there one gathers speed, but no beat counts.
    const dark=Math.max(0,Math.min(1,(Math.abs(p.x-current(s,p.y))-k.lane)/40))
    // A cut throws the thief on: for a moment it is quicker than everybody, and out of the crowd.
    const out=i===h.tower&&h.won?Math.max(0,1-(s.tick-h.since)*DT/k.flee):0
    const top=k.speed*(1+k.fast*dark)*(1+k.burst*out)*(i===h.tower?1-k.tow:1)/(1+k.tire*Math.min(k.hold,loose(s,i))),m=Math.hypot(a.dx??0,a.dy??0)||1,pull=Math.min(1,m)
    let wx=p.down?a.dx/m*pull*top:0,wy=p.down?a.dy/m*pull*top:0
    // Nobody stands still in a river: whoever has the finger down swims on, at least so fast.
    if(p.down){const w=Math.hypot(wx,wy),v=Math.hypot(p.vx,p.vy),least=k.go*top;if(w<least){const ux=w>1?wx/w:v>1?p.vx/v:0,uy=w>1?wy/w:v>1?p.vy/v:-1;wx=ux*least;wy=uy*least}}
    const grip=(1-k.glide*out)*k.grip;p.vx+=(wx-p.vx)*grip*T;p.vy+=(wy-p.vy)*grip*T;p.x+=p.vx*T;p.y+=p.vy*T
    // The heart needs its place below the tower, so the water lifts a tower that swims low: a dive becomes a swoop.
    const low=LOW-k.line;if(i===h.tower&&p.y>low)p.vy-=k.lift*(p.y-low)*T
    keep(p,14)
  })
  // Bodies push each other apart, so nobody swims inside another.
  for(const[a,b]of[[0,1],[0,2],[1,2]]){const p=s.players[a],q=s.players[b],x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)||1;if(d<k.body){const f=k.shove*(1-d/k.body)*T*2,nx=x/d,ny=y/d;p.vx-=nx*f;p.vy-=ny*f;q.vx+=nx*f;q.vy+=ny*f}}
  // Behind the tower the water runs back along its line: hanging there costs, crossing it does not.
  if(h.tower>=0){const p=s.players[h.tower],x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)||1;s.players.forEach((q,i)=>{if(i===h.tower)return;const a=((q.x-p.x)*x+(q.y-p.y)*y)/d,b=Math.abs((q.x-p.x)*y-(q.y-p.y)*x)/d;if(a>-30&&a<d+50&&b<60){const f=k.wake*(1-b/60)*T;q.vx+=x/d*f;q.vy+=y/d*f}})}
  if(h.tower>=0){
    // The stream lays the line straight behind the tower; a turn swings the heart like a tail.
    const p=s.players[h.tower];h.vy+=k.stream*T;h.vx*=1-1.1*T;h.vy*=1-1.1*T;h.x+=h.vx*T;h.y+=h.vy*T
    const x=h.x-p.x,y=h.y-p.y,d=Math.hypot(x,y)
    if(d>k.line){const nx=x/d,ny=y/d;h.x=p.x+nx*k.line;h.y=p.y+ny*k.line;const v=(h.vx-p.vx)*nx+(h.vy-p.vy)*ny;if(v>0){h.vx-=v*nx;h.vy-=v*ny}}
    if(h.y>H-24){h.y=H-24;h.vy=Math.min(0,h.vy)}h.x=Math.max(10,Math.min(W-10,h.x))
    s.players.forEach((q,i)=>{
      if(i===h.tower||!q.down)return
      const rx=h.x-p.x,ry=h.y-p.y,ox=was[i][0]-p.x,oy=was[i][1]-p.y,sx=q.x-was[i][0],sy=q.y-was[i][1],den=rx*sy-ry*sx
      if(Math.abs(den)<1e-9)return
      const t=(ox*sy-oy*sx)/den,u=(ox*ry-oy*rx)/den
      if(!(t>.08&&t<1&&u>0&&u<=1))return
      s.tries++;if((s.tick-h.since)*DT<k.immune)return
      // Only speed across the line cuts it; a slow touch slides off.
      const across=Math.abs(((q.vx-p.vx)*ry-(q.vy-p.vy)*rx)/(Math.hypot(rx,ry)||1));if(across<k.cut)return
      const n=h.loose;s.rings[h.tower]-=n;s.rings[i]+=n;s.cuts++;s.spark={x:q.x,y:q.y,tick:s.tick,i,n};h.tower=i;h.since=s.tick;h.won=true
    })
  }else{
    const o=1-k.drag*T;h.vx=h.vx*o+(200-h.x)*.4*T;h.vy=h.vy*o+(210-h.y)*.5*T
    // Below, where nobody may swim, the water lifts the heart back; at the sides it bounces off.
    if(h.y>LOW-40)h.vy-=k.lift*(h.y-LOW+40)*T
    h.x+=h.vx*T;h.y+=h.vy*T
    if(h.x<20||h.x>W-20){h.x=Math.max(20,Math.min(W-20,h.x));h.vx*=-.7}if(h.y<70){h.y=70;h.vy*=-.7}
    if(Math.hypot(h.vx,h.vy)<k.slow)h.by=-1
    if((s.tick-h.since)*DT>.45){let near=k.touch,id=-1;s.players.forEach((p,i)=>{const d=Math.hypot(p.x-h.x,p.y-h.y);if(p.down&&i!==h.by&&d<near){near=d;id=i}});if(id>=0){h.tower=id;h.since=s.tick;h.won=false;h.loose=0;h.by=-1}}
  }
  if(beat&&h.tower>=0&&inside(s)){s.rings[h.tower]++;h.loose++}
  const size=opening??(s.rings[0]+s.rings[1]+s.rings[2]>=k.full?.4:null)
  if(size===null)return null
  const colours=s.rings.map(n=>n*size),out={colours,tower:h.tower,x:h.x,y:h.y,size,age:h.tower<0?null:(s.tick-h.since)*DT}
  colours.forEach((c,i)=>s.flowers[i]+=c);s.rings=[0,0,0];s.openings++
  const r=random(s.seed+s.openings*7919);s.heart={x:80+r()*240,y:130,vx:0,vy:0,tower:-1,since:s.tick,loose:0,won:false,by:-1}
  return out
}
