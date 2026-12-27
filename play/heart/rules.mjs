// The heart is only state and fingers. Music arrives as already-known beats and openings.
export const W=400,H=760,HZ=120,DT=1/HZ
export const DEFAULT={speed:112,accel:3.8,drag:1.25,turn:4.8,pull:155,reach:150,line:38,towSlow:.012,huntFast:.005,massPull:.018,surge:65,contact:13,immune:.6,boost:0,boostTime:.8,sling:.35,fade:2.5,ownSlow:0,tire:0,loot:0,revised:false}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const wrap=(x,w)=>((x%w)+w)%w
export const delta=(a,b,w)=>{let d=b-a; if(d>w/2)d-=w; if(d< -w/2)d+=w; return d}
export const distance=(a,b)=>Math.hypot(delta(a.x,b.x,W),delta(a.y,b.y,H))
export function random(seed){
  let n=seed|0
  return ()=>{let t=n=n+0x6D2B79F5|0;t=Math.imul(t^t>>>15,1|t);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
const cross=(a,b,c,d)=>a*d-b*c
// Crosses the actual finite line, not its infinite extension or a nearby parallel path.
export function crossing(ax,ay,bx,by,px,py,qx,qy){
  const rx=bx-ax,ry=by-ay,sx=qx-px,sy=qy-py,den=cross(rx,ry,sx,sy)
  if(Math.abs(den)<1e-9)return false
  const t=cross(px-ax,py-ay,sx,sy)/den,u=cross(px-ax,py-ay,rx,ry)/den
  return t>0&&t<1&&u>0&&u<=1
}
export function begin(seed,constants={},ablation={}){
  let r=random(seed), hx=70+r()*(W-140),hy=100+r()*(H-200), phase=r()*Math.PI*2
  const players=Array.from({length:3},(_,i)=>{
    const a=phase+i*Math.PI*2/3
    return {x:wrap(hx+Math.cos(a)*100,W),y:wrap(hy+Math.sin(a)*100,H),vx:0,vy:0,down:false,surge:0}
  })
  return {seed,tick:0,k:{...DEFAULT,...constants},ablation:{noPull:false,noDouble:false,noSurge:false,...ablation},players,
    heart:{x:hx,y:hy,vx:0,vy:0,tower:-1,since:0,towRings:0},beatCount:0,lastBeatTower:-1,lastBeatSince:-1,blockedBeat:[0,0,0],rings:[0,0,0],flowers:[0,0,0],
    earned:[0,0,0],spent:[0,0,0],bloomed:[0,0,0],takeCount:0,pickCount:0,lastOpen:0,openings:0}
}
function movePlayer(s,p,input,i,mass){
  const k=s.k,down=!!input?.down, towing=s.heart.tower===i, oldSpeed=Math.hypot(p.vx,p.vy)
  p.down=down; p.surge=Math.max(0,p.surge-DT)
  let dx=input?.dx??0,dy=input?.dy??0,d=Math.hypot(dx,dy)
  // The drag is a bounded heading; a lift is a gentle guide, never a competitive move.
  if(!down){dx=Math.sin(s.tick/HZ*.42+i*2);dy=Math.cos(s.tick/HZ*.42+i*2);d=1}
  const maxSpeed=k.speed*(towing?1/(1+k.towSlow*mass+k.ownSlow*Math.min(12,s.rings[i])+k.tire*Math.min(24,s.heart.towRings)):1+Math.min(.38,k.huntFast*mass))*(down?1:.35)+(towing&&s.heart.stolen&&s.tick-s.heart.since<k.boostTime*HZ?k.boost:0)
  const aim=d>1e-9?Math.min(1,d):0,ax=d?dx/d:0,ay=d?dy/d:0
  if(down&&input.flick&&s.rings[i]>0&&!s.ablation.noSurge){
    s.rings[i]--;s.spent[i]++;p.surge=.48
    p.vx+=ax*k.surge;p.vy+=ay*k.surge
    if(towing){if(k.revised)s.blockedBeat[i]=s.beatCount+2;release(s)}
  }
  // Steering and acceleration are distinct: changing direction is not a new velocity.
  const turn=k.turn*(towing?1/(1+k.towSlow*mass):1)
  const speed=Math.hypot(p.vx,p.vy),wanted=maxSpeed*aim
  const goal=Math.min(maxSpeed+(p.surge>0?k.surge:0),speed+(wanted-speed)*Math.min(1,k.accel*DT))
  let vx=p.vx+(ax*wanted-p.vx)*Math.min(1,turn*DT),vy=p.vy+(ay*wanted-p.vy)*Math.min(1,turn*DT)
  if(!aim){vx=p.vx*(1-k.drag*DT);vy=p.vy*(1-k.drag*DT)}
  let v=Math.hypot(vx,vy);const fade=Math.max(goal,v-(v-goal)*k.fade*DT);if(v>fade&&v>0){vx*=fade/v;vy*=fade/v}
  // The heart deflects nearby swimmers. Its close pass can add a bounded impulse,
  // but the tangential component bleeds: circling is not a motor.
  if(!s.ablation.noPull&&down&&!towing){
    const x=delta(p.x,s.heart.x,W),y=delta(p.y,s.heart.y,H),D=Math.hypot(x,y)
    if(D>1e-6&&D<k.reach){
      const nx=x/D,ny=y/D, radial=vx*nx+vy*ny,tx=vx-radial*nx,ty=vy-radial*ny
      const force=pullForce(k,mass,D,turn,maxSpeed)
      // A plain sling: the pull bends and hurries, the swimmer's own stroke and
      // the water's drag above cruising speed keep it from being a motor.
      const nextRad=radial+force*DT
      vx=nx*nextRad+tx;vy=ny*nextRad+ty
      const cap=maxSpeed*(1+k.sling)+(p.surge>0?k.surge:0)
      v=Math.hypot(vx,vy);if(v>cap&&v>0){vx*=cap/v;vy*=cap/v}
    }
  }
  p.vx=vx;p.vy=vy;p.x=wrap(p.x+vx*DT,W);p.y=wrap(p.y+vy*DT,H)
}
export function release(s){
  // The heart keeps its own velocity when the line goes slack.
  s.heart.tower=-1;s.heart.since=s.tick;s.heart.towRings=0
}
function attach(s,id,stolen){
  if(stolen&&s.k.loot){const from=s.heart.tower,n=Math.min(s.heart.towRings,s.rings[from]);s.rings[from]-=n;s.rings[id]+=n;s.looted=(s.looted??0)+n}
  if(stolen)s.takeCount++;else s.pickCount++
  s.heart.stolen=stolen;s.heart.tower=id;s.heart.since=s.tick;s.heart.towRings=0
}
function tow(s){
  const p=s.players[s.heart.tower],h=s.heart,k=s.k
  let speed=Math.hypot(p.vx,p.vy),dx=delta(p.x,h.x,W),dy=delta(p.y,h.y,H)
  if(speed>.1){dx=-p.vx/speed*k.line;dy=-p.vy/speed*k.line}
  const targetX=wrap(p.x+dx,W),targetY=wrap(p.y+dy,H)
  h.vx+=(delta(h.x,targetX,W)*9-h.vx)*Math.min(1,9*DT)
  h.vy+=(delta(h.y,targetY,H)*9-h.vy)*Math.min(1,9*DT)
  h.x=wrap(h.x+h.vx*DT,W);h.y=wrap(h.y+h.vy*DT,H)
  dx=delta(p.x,h.x,W);dy=delta(p.y,h.y,H);const d=Math.hypot(dx,dy)
  if(d>k.line){h.x=wrap(p.x+dx/d*k.line,W);h.y=wrap(p.y+dy/d*k.line,H)}
}
export function opening(s,size){
  const tower=s.heart.tower,age=tower<0?null:(s.tick-s.heart.since)/HZ
  const colours=s.rings.map((n,i)=>(n+(i===tower&&!s.ablation.noDouble?(s.k.revised?Math.min(4,n,s.heart.towRings):n):0))*size)
  for(let i=0;i<3;i++){s.flowers[i]+=colours[i];s.bloomed[i]+=s.rings[i];s.rings[i]=0}
  const r=random((s.seed+Math.imul(++s.openings,7919))|0)
  s.heart={x:70+r()*(W-140),y:100+r()*(H-200),vx:0,vy:0,tower:-1,since:s.tick,towRings:0}
  s.lastOpen=s.tick
  return {colours,tower,age,size,tick:s.tick}
}
export function pullForce(k,mass,d,turn,maxSpeed){
  const raw=k.pull*(1+Math.min(2,mass*k.massPull))*(1-d/k.reach)**2
  return k.revised?Math.min(raw,.7*turn*maxSpeed):raw
}
export const ringMass=s=>{const n=s.rings[0]+s.rings[1]+s.rings[2];return s.k.revised?Math.min(12,n):n}
const canTouch=(s,i)=>s.players[i].down&&(!s.k.revised||s.beatCount>=s.blockedBeat[i])
// One 120 Hz step; each hand supplies only a drag, lift, or flick. No wall clock or rendering.
export function step(s,inputs,{beat=false,openingSize=null}={}){
  s.tick++;const h=s.heart,k=s.k,mass=ringMass(s)
  // A lift releases immediately, before anybody moves.
  if(h.tower>=0&&!inputs[h.tower]?.down)release(s)
  const old=s.players.map(p=>[p.x,p.y])
  for(let i=0;i<3;i++)movePlayer(s,s.players[i],inputs[i],i,mass)
  let taken=-1
  if(h.tower>=0){
    tow(s)
    if(s.tick-h.since>=Math.round(k.immune*HZ)){
      const p=s.players[h.tower],bx=delta(p.x,h.x,W),by=delta(p.y,h.y,H)
      for(let i=0;i<3;i++)if(i!==h.tower&&canTouch(s,i)){
        const q=s.players[i],px=delta(p.x,old[i][0],W),py=delta(p.y,old[i][1],H),
          qx=px+delta(old[i][0],q.x,W),qy=py+delta(old[i][1],q.y,H)
        if(crossing(0,0,bx,by,px,py,qx,qy)){taken=i;break}
      }
      if(taken>=0)attach(s,taken,true)
    }
  }else{
    h.x=wrap(h.x+h.vx*DT,W);h.y=wrap(h.y+h.vy*DT,H)
    h.vx*=1-.8*DT;h.vy*=1-.8*DT
    let near=k.contact
    for(let i=0;i<3;i++)if(canTouch(s,i)){
      const d=distance(h,s.players[i]);if(d<near){taken=i;near=d}
    }
    if(taken>=0)attach(s,taken,false)
  }
  if(beat){
    s.beatCount++
    if(h.tower>=0&&(!k.revised||s.lastBeatTower===h.tower&&s.lastBeatSince===h.since)){
      s.rings[h.tower]++;s.earned[h.tower]++;h.towRings++
    }
    s.lastBeatTower=h.tower;s.lastBeatSince=h.since
  }
  const ripen=openingSize===null&&(k.revised?s.rings[0]+s.rings[1]+s.rings[2]>=32:s.tick-s.lastOpen>=40*HZ)
  return openingSize!==null||ripen?opening(s,openingSize??.3):null
}
export function replay(seed,log,constants,ablation){
  const s=begin(seed,constants,ablation)
  for(const row of log)step(s,row.hands,row.event)
  return s
}
