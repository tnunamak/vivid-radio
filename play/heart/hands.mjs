import {W,H,HZ,delta,distance,random,step} from "./rules.mjs"
export const PLANS=["greedy","careful","hunter","late thief","balanced","worse"]
const weights={
  greedy:[1,1,.18,.12,0],careful:[1,.54,.23,.35,.22],hunter:[1,.63,.55,.10,.08],
  "late thief":[1,.48,.8,.06,.04],balanced:[1,.72,.35,.20,.12],worse:[1,.72,.35,.20,.12]}
export const unit=(x,y)=>{const d=Math.hypot(x,y);return d>1e-9?[x/d,y/d]:[0,0]}
const wrap=(v,w)=>((v%w)+w)%w
const firm=(s,i)=>s.rings[i]-(s.heart.tower===i?s.heart.towRings:0)
const mid=(s)=>{const h=s.heart,p=s.players[h.tower];return p?{x:wrap(p.x+delta(p.x,h.x,W)*.5,W),y:wrap(p.y+delta(p.y,h.y,H)*.5,H)}:h}
const lineDistance=(s,i)=>{const h=s.heart,p=s.players[h.tower],q=s.players[i];if(!p||h.tower===i)return distance(q,h)
  const x=delta(p.x,h.x,W),y=delta(p.y,h.y,H),a=delta(p.x,q.x,W),b=delta(p.y,q.y,H)
  const t=Math.max(0,Math.min(1,(a*x+b*y)/(x*x+y*y||1)))
  return Math.hypot(a-t*x,b-t*y)}
// Detached numeric state only. No simulation carries references to the real hand.
export function copy(s){return {...s,players:s.players.map(p=>({...p})),heart:{...s.heart},rings:s.rings.slice(),flowers:s.flowers.slice(),blockedBeat:s.blockedBeat.slice(),earned:s.earned.slice(),spent:s.spent.slice(),bloomed:s.bloomed.slice(),banked:s.banked.slice(),openedRings:s.openedRings.slice()}}
export function score(s,i,until,w){
  const h=s.heart,p=s.players[i],own=h.tower===i,loose=own?h.towRings:0,time=Math.max(0,until-s.tick/HZ)
  const rivals=s.players.map((q,j)=>j===i?1e6:distance(q,mid(s))),near=Math.min(...rivals)
  const keep=Math.max(.1,Math.min(1,near/100+(time<2?.35:0)))
  const others=s.rings.reduce((n,r,j)=>n+(j===i?0:r),0)
  return 2*s.flowers[i]+w[0]*firm(s,i)+w[1]*loose*keep
    +w[2]*(own?1:Math.max(0,1-lineDistance(s,i)/160))*(time<3?2:1)
    +w[3]*(own?Math.min(1,near/120):0)-.08*others-w[4]*s.spent[i]
}
export function choices(s,i,name,until,previous,events,noise=0,horizon=name==="worse"?.4:.8){
  const w=weights[name],p=s.players[i],h=s.heart
  const target=mid(s),[x,y]=unit(delta(p.x,target.x,W),delta(p.y,target.y,H)),base=Math.atan2(y,x)
  const actions=Array.from({length:12},(_,n)=>({down:true,dx:Math.cos(base+n*Math.PI/6+noise),dy:Math.sin(base+n*Math.PI/6+noise),flick:false}))
  if(name!=="greedy"&&h.tower===i)actions.push({down:false,dx:0,dy:0,flick:false})
  if(s.rings[i]>0&&!s.ablation.noSurge){for(const n of [0,4,8])actions.push({...actions[n],flick:true})}
  let best=-Infinity,chosen=actions[0],values=[]
  for(const action of actions){
    const trial=copy(s),inputs=previous.map((v,j)=>j===i?action:{...v,flick:false}),end=s.tick+Math.round(horizon*HZ)
    for(let t=s.tick+1;t<=end;t++){
      step(trial,inputs,events?.(t)??{});if(t===s.tick+1)inputs[i]={...action,flick:false}
    }
    const val=score(trial,i,until,w)
    values.push(val);if(val>best){best=val;chosen=action}
  }
  return {input:chosen,values}
}
export function createHand(name,seed,i){
  if(!PLANS.includes(name))throw Error("unknown hand "+name)
  const r=random(seed),period=Math.round((name==="worse"?.4:.25)*HZ),error=name==="worse"?.18:.09
  let input={down:true,dx:0,dy:1,flick:false},next=0,noise=(r()*2-1)*error
  return (s,until,previous=s.players.map(p=>({down:p.down,dx:p.vx,dy:p.vy,flick:false})),events)=>{
    if(s.tick<next)return {...input,flick:false}
    next=s.tick+period
    // Correlated aim drift, not a new independent error at every choice.
    noise=Math.max(-error,Math.min(error,noise*.94+(r()*2-1)*error*.15))
    input=choices(s,i,name,until,previous,events,noise).input
    return input
  }
}
export const TIMELINES=[
  {name:"slow",openings:[[130,1]],intervals:[.9,1.02,.95]},
  {name:"normal",openings:[[35,.85],[70,1],[105,.8],[140,1]],intervals:[.54]},
  {name:"dance",openings:Array.from({length:8},(_,i)=>[(i+1)*18,.65+(i%3)*.175]),intervals:[.36]},
  {name:"uneven",openings:[[21,.7],[57,.95],[109,1],[143,.8]],intervals:[.42,.64,.5,.88,.48,.57]}
]
export function timeline(spec){
  const beats=new Set(),openings=new Map(spec.openings.map(([t,size])=>[Math.round(t*HZ),size]))
  for(let t=0,i=0;t<150;i++){t+=spec.intervals[i%spec.intervals.length];if(t<=150)beats.add(Math.round(t*HZ))}
  return {beats,openings}
}
