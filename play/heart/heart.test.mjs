import test from "node:test"
import assert from "node:assert/strict"
import {begin,step,replay,crossing,opening,release,HZ,ringMass,pullForce} from "./rules.mjs"
import {createHand,choices,copy,TIMELINES,timeline} from "./hands.mjs"
const still={down:true,dx:0,dy:0,flick:false},up={down:true,dx:0,dy:1,flick:false},idle={down:false,dx:0,dy:0,flick:false}
const pose=(p,x,y,vx=0,vy=0)=>Object.assign(p,{x,y,vx,vy})
function line(){
  const s=begin(75,{}, {noPull:true})
  pose(s.players[0],100,100);pose(s.players[1],113,99.5,0,120);pose(s.players[2],200,400)
  Object.assign(s.heart,{x:126,y:100,vx:0,vy:0,tower:0,since:0})
  return s
}
test("actual planner and exact finger log reproduce same state",()=>{
  const s=begin(85),a=createHand("balanced",32,0),b=createHand("late thief",33,1),c=createHand("worse",34,2),log=[]
  let prev=[still,still,still]
  for(let i=0;i<2*HZ;i++){
    const hands=[a(s,12,prev),b(s,12,prev),c(s,12,prev)].map(x=>({...x}))
    const event={beat:i%60===0,openingSize:i===HZ?1:null};log.push({hands,event})
    step(s,hands,event);prev=hands
    assert.equal(s.earned.reduce((a,b)=>a+b,0),[...s.rings,...s.spent,...s.bloomed].reduce((a,b)=>a+b,0))
  }
  assert.deepEqual(replay(85,log),s);assert.notDeepEqual(replay(86,log),s)
  const replay2=begin(85),hs=[createHand("balanced",32,0),createHand("late thief",33,1),createHand("worse",34,2)]
  prev=[still,still,still]
  for(const row of log){const input=hs.map(h=>h(replay2,12,prev));assert.deepEqual(input,row.hands);step(replay2,input,row.event);prev=input}
})
test("finite crossing and 1.2s immunity; near miss does not take",()=>{
  assert.equal(crossing(0,0,26,0,13,-2,13,2),true);assert.equal(crossing(0,0,26,0,27,-2,27,2),false)
  const s=line();s.tick=Math.round(1.2*HZ)-2;step(s,[still,up,still]);assert.equal(s.heart.tower,0)
  pose(s.players[1],113,99.5,0,120);step(s,[still,up,still]);assert.equal(s.heart.tower,1)
  const miss=line();miss.tick=200;pose(miss.players[1],127,99.5,0,120);step(miss,[still,up,still]);assert.equal(miss.heart.tower,0)
})
test("theft transfers precisely loose rings, not firm, and makes loot firm for thief",()=>{
  const s=line();s.tick=200;s.rings=[9,3,2];s.heart.towRings=4
  step(s,[still,up,still]);assert.equal(s.heart.tower,1)
  assert.deepEqual(s.rings,[5,7,2]);assert.equal(s.heart.towRings,0);assert.equal(s.looted,4)
  assert.deepEqual(opening(s,.5).colours,[2.5,3.5,1])
})
test("let go banks loose rings and retains heart momentum",()=>{
  const s=line();s.rings=[9,3,2];s.heart.towRings=4;Object.assign(s.heart,{vx:22,vy:-13})
  release(s);assert.deepEqual(s.rings,[9,3,2]);assert.deepEqual(s.banked,[4,0,0])
  assert.deepEqual([s.heart.tower,s.heart.vx,s.heart.vy,s.heart.towRings],[-1,22,-13,0])
})
test("lifted swimmer never steals, even when crossing line or free heart",()=>{
  const s=line();s.tick=200;s.rings=[9,3,2];s.heart.towRings=4
  step(s,[still,idle,idle]);assert.equal(s.heart.tower,0);assert.deepEqual(s.rings,[9,3,2])
  step(s,[idle,idle,idle]);pose(s.players[1],s.heart.x,s.heart.y)
  step(s,[idle,idle,idle]);assert.equal(s.heart.tower,-1);assert.deepEqual(s.rings,[9,3,2])
})
test("near tangential stroke keeps its own intended motion, not a damped orbit",()=>{
  const s=begin(23);pose(s.players[0],100,100,0,90);Object.assign(s.heart,{x:150,y:100,vx:0,vy:0})
  const no=copy(s);no.ablation={...no.ablation,noPull:true}
  step(s,[up,idle,idle]);step(no,[up,idle,idle])
  assert.ok(s.players[0].vx>0,"sling deflects inward")
  assert.ok(Math.abs(s.players[0].vy-no.players[0].vy)<.001,"no extra tangential damping")
  assert.ok(Math.hypot(s.players[0].vx,s.players[0].vy)<=s.k.speed*(1+s.k.sling))
})
test("planner checks alternatives using detached real rules, not live mutation",()=>{
  const s=line();s.tick=200;s.rings=[9,3,2];s.heart.towRings=4
  const before=structuredClone(s),r=choices(s,0,"balanced",8,[still,up,idle],()=>({beat:false}))
  assert.deepEqual(s,before);assert.ok(r.values.length>=14);assert.ok(new Set(r.values).size>1)
  assert.ok(Number.isFinite(Math.max(...r.values)))
})
test("earning needs uninterrupted full beat; full32 opens once; no double",()=>{
  const s=line();s.tick=200;s.rings=[31,0,0];pose(s.players[1],200,400)
  assert.equal(step(s,[still,idle,idle],{beat:true}),null)
  const result=step(s,[still,idle,idle],{beat:true});assert.equal(result.size,.3)
  assert.equal(result.colours[0],32*.3);assert.equal(s.openedLoose,1);assert.deepEqual(s.rings,[0,0,0])
})
test("surge spends from firm before loose, releases and cannot retouch for two beats",()=>{
  const s=line();pose(s.players[1],200,400);s.rings=[3,0,0];s.heart.towRings=2
  step(s,[{...up,flick:true},idle,idle]);assert.deepEqual(s.rings,[2,0,0]);assert.deepEqual(s.banked,[2,0,0]);assert.equal(s.heart.tower,-1)
  for(let i=0;i<2;i++){pose(s.players[0],s.heart.x,s.heart.y);step(s,[still,idle,idle],{beat:true});assert.equal(s.heart.tower,-1)}
  pose(s.players[0],s.heart.x,s.heart.y);step(s,[still,idle,idle]);assert.equal(s.heart.tower,0)
})
test("synthetic timelines end at 150 seconds and each event lies within",()=>{
  for(const song of TIMELINES){const {beats,openings}=timeline(song);assert.ok([...beats,...openings.keys()].every(t=>t>0&&t<=150*HZ))}
})
