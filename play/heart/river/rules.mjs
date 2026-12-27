// The sea carries everybody up the picture to the place where the song will open.
// All places are in the moving picture, 400 wide and 760 high; the stream runs downwards.
export const W=400,H=760,HZ=120,DT=1/HZ
export const BASE={speed:260,grip:3.4,line:120,cut:130,immune:.9,touch:20,stream:420,tire:.025,hold:12,full:32,body:46,lane:62,bend:105,wind:.55,edge:46,shove:900}
export function random(seed){let n=seed|0;return()=>{let t=n=n+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// The bright current: where the heart beats for whoever tows it. It winds, so the tower must turn.
export const current=(s,y,tick=s.tick)=>{const t=tick/HZ-(y-300)/150,w=s.k.wind;return 200+s.k.bend*Math.sin(t*w+s.seed%7)*.8+s.k.bend*.35*Math.sin(t*w*2.3+s.seed%5)}
export const inside=s=>{const h=s.heart,p=s.players[h.tower];return !!p&&Math.abs(p.x-current(s,p.y))<s.k.lane}
export const loose=(s,i)=>s.heart.tower===i?s.heart.loose:0
export function begin(seed,k={}){
  const r=random(seed)
  return{seed,tick:0,k:{...BASE,...k},players:[0,1,2].map(i=>({x:80+120*i,y:470+r()*120,vx:0,vy:0,down:false})),
    heart:{x:120+r()*160,y:190,vx:0,vy:0,tower:-1,since:-999,loose:0},rings:[0,0,0],flowers:[0,0,0],cuts:0,tries:0,openings:0,spark:null}
}
export const copy=s=>({...s,players:s.players.map(p=>({...p})),heart:{...s.heart},rings:s.rings.slice(),flowers:s.flowers.slice()})
const keep=(p,m)=>{if(p.x<m){p.x=m;p.vx=Math.max(0,p.vx)}if(p.x>W-m){p.x=W-m;p.vx=Math.min(0,p.vx)}if(p.y<60){p.y=60;p.vy=Math.max(0,p.vy)}if(p.y>560){p.y=560;p.vy=Math.min(0,p.vy)}}
export function step(s,inputs,{beat=false,opening=null}={}){
  s.tick++;const k=s.k,h=s.heart
  if(h.tower>=0&&!inputs[h.tower]?.down){h.tower=-1;h.since=s.tick;h.loose=0}
  const was=s.players.map(p=>[p.x,p.y])
  s.players.forEach((p,i)=>{
    const a=inputs[i]??{};p.down=!!a.down
    const top=k.speed/(1+k.tire*Math.min(k.hold,loose(s,i))),n=Math.hypot(a.dx??0,a.dy??0)||1,pull=Math.min(1,n)
    const wx=p.down?a.dx/n*pull*top:0,wy=p.down?a.dy/n*pull*top:0
    p.vx+=(wx-p.vx)*k.grip*DT;p.vy+=(wy-p.vy)*k.grip*DT;p.x+=p.vx*DT;p.y+=p.vy*DT;keep(p,14)
  })
  // Bodies push each other apart, so nobody swims inside another.
  for(const[a,b]of[[0,1],[0,2],[1,2]]){const p=s.players[a],q=s.players[b],x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)||1;if(d<k.body){const f=k.shove*(1-d/k.body)*DT*2,nx=x/d,ny=y/d;p.vx-=nx*f;p.vy-=ny*f;q.vx+=nx*f;q.vy+=ny*f}}
  if(h.tower>=0){
    // The stream lays the line straight behind the tower; a turn swings the heart like a tail.
    const p=s.players[h.tower];h.vy+=k.stream*DT;h.vx*=1-1.1*DT;h.vy*=1-1.1*DT;h.x+=h.vx*DT;h.y+=h.vy*DT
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
      const n=h.loose;s.rings[h.tower]-=n;s.rings[i]+=n;s.cuts++;s.spark={x:q.x,y:q.y,tick:s.tick,i,n};h.tower=i;h.since=s.tick
    })
  }else{
    const o=1-1.6*DT;h.vx*=o;h.vy=h.vy*o+(210-h.y)*.5*DT;h.vx+=(200-h.x)*.4*DT;h.x+=h.vx*DT;h.y+=h.vy*DT
    if((s.tick-h.since)*DT>.45){let near=k.touch,id=-1;s.players.forEach((p,i)=>{const d=Math.hypot(p.x-h.x,p.y-h.y);if(p.down&&d<near){near=d;id=i}});if(id>=0){h.tower=id;h.since=s.tick;h.loose=0}}
  }
  if(beat&&h.tower>=0&&inside(s)){s.rings[h.tower]++;h.loose++}
  const size=opening??(s.rings[0]+s.rings[1]+s.rings[2]>=k.full?.4:null)
  if(size===null)return null
  const colours=s.rings.map(n=>n*size),out={colours,tower:h.tower,x:h.x,y:h.y,size,age:h.tower<0?null:(s.tick-h.since)*DT}
  colours.forEach((c,i)=>s.flowers[i]+=c);s.rings=[0,0,0];s.openings++
  const r=random(s.seed+s.openings*7919);s.heart={x:80+r()*240,y:130,vx:0,vy:0,tower:-1,since:s.tick,loose:0}
  return out
}
