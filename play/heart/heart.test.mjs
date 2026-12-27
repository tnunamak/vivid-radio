import test from "node:test"
import assert from "node:assert/strict"
import {begin,step,replay,crossing,opening,release,HZ,ringMass,pullForce} from "./rules.mjs"
import {createHand,TIMELINES,timeline} from "./hands.mjs"

const still={down:true,dx:0,dy:0,flick:false},up={down:true,dx:0,dy:1,flick:false}
const idle={down:false,dx:0,dy:0,flick:false}
const setPose=(p,x,y,vx=0,vy=0)=>Object.assign(p,{x,y,vx,vy})
function line(){
  const s=begin(75,{}, {noPull:true})
  setPose(s.players[0],100,100)
  setPose(s.players[1],119,99.5,0,120)
  setPose(s.players[2],200,400)
  Object.assign(s.heart,{x:138,y:100,vx:0,vy:0,tower:0,since:0})
  return s
}
test("exact same seed, finger log and synthetic events give the same state",()=>{
  const s=begin(85),a=createHand("mixed",32,0),b=createHand("late thief",33,1),c=createHand("thrower",34,2)
  const log=[]
  for(let i=0;i<16*HZ;i++){
    const hands=[a(s,12),b(s,12),c(s,12)].map(x=>({...x}))
    const event={beat:i%60===0,openingSize:i===12*HZ?1:null};log.push({hands,event})
    step(s,hands,event)
    for(let j=0;j<3;j++)assert.equal(s.earned[j],s.rings[j]+s.spent[j]+s.bloomed[j])
  }
  assert.deepEqual(replay(85,log),s)
  assert.notDeepEqual(replay(86,log),s)
})
test("finite line crossing transfers, a nearby extension and parallel pass do not",()=>{
  assert.equal(crossing(0,0,38,0,19,-2,19,2),true)
  for(const [px,py,qx,qy] of [[39,-2,39,2],[19,1,20,1],[38,-2,38,2],[19,-2,19,-1]])
    assert.equal(crossing(0,0,38,0,px,py,qx,qy),false)
  const s=line();s.tick=100;step(s,[still,up,still]);assert.equal(s.heart.tower,1);assert.equal(s.takeCount,1)
  const miss=line();miss.tick=100;setPose(miss.players[1],139,99.5,0,120)
  step(miss,[still,up,still]);assert.equal(miss.heart.tower,0);assert.equal(miss.takeCount,0)
})
test("the first .6 seconds of each tow cannot be stolen, but exactly .6 may",()=>{
  const s=line();s.tick=Math.round(.6*HZ)-2
  step(s,[still,up,still]);assert.equal(s.heart.tower,0);assert.equal(s.takeCount,0)
  setPose(s.players[1],119,99.5,0,120)
  step(s,[still,up,still]);assert.equal(s.heart.tower,1);assert.equal(s.takeCount,1)
  assert.equal(s.heart.since,s.tick)
})
test("rings are the earner's after transfer, and are conserved by earning, spending and blooming",()=>{
  const s=line();s.rings=[2,1,0];s.earned=[2,1,0];s.tick=100
  step(s,[still,up,still],{beat:true});assert.deepEqual(s.rings,[2,2,0]);assert.deepEqual(s.earned,[2,2,0])
  // The old tower can surge using its own ring, not the new tower's.
  step(s,[{down:true,dx:1,dy:0,flick:true},up,still]);assert.deepEqual(s.rings,[1,2,0]);assert.deepEqual(s.spent,[1,0,0])
  const bloom=opening(s,.5);assert.deepEqual(bloom.colours,[.5,2,0])
  assert.deepEqual(s.rings,[0,0,0]);assert.deepEqual(s.bloomed,[1,2,0])
  for(let i=0;i<3;i++)assert.equal(s.earned[i],s.rings[i]+s.spent[i]+s.bloomed[i])
  assert.equal(s.heart.tower,-1)
})
test("no ring means no surge; a release keeps the heart's velocity",()=>{
  const a=begin(3),b=structuredClone(a)
  step(a,[{down:true,dx:1,dy:0,flick:true},still,still]);step(b,[{down:true,dx:1,dy:0,flick:false},still,still])
  assert.deepEqual(a,b)
  const s=line();Object.assign(s.heart,{vx:22,vy:-13});release(s)
  assert.deepEqual([s.heart.tower,s.heart.vx,s.heart.vy],[-1,22,-13])
  const surge=line();surge.rings=[1,0,0];surge.earned=[1,0,0];Object.assign(surge.heart,{vx:22,vy:-13})
  setPose(surge.players[1],200,400)
  step(surge,[{down:true,dx:1,dy:0,flick:true},still,still])
  assert.equal(surge.heart.tower,-1);assert.equal(surge.spent[0],1)
  assert.ok(surge.heart.vx>21&&surge.heart.vy< -12,"released heart keeps its motion")
})
test("near tangential orbit bleeds rather than accumulating free speed",()=>{
  const s=begin(23);setPose(s.players[0],100,100,0,90);Object.assign(s.heart,{x:150,y:100,vx:0,vy:0})
  step(s,[up,idle,idle])
  assert.ok(Math.hypot(s.players[0].vx,s.players[0].vy)<90,"the tangential orbit got energy")
})
test("lifting never attaches or steals, and does not spend or lose owned rings",()=>{
  const s=line();s.tick=100;s.rings=[1,3,0];s.earned=[1,3,0]
  step(s,[still,idle,idle]);assert.equal(s.heart.tower,0);assert.deepEqual(s.rings,[1,3,0])
  setPose(s.players[1],s.heart.x,s.heart.y)
  step(s,[idle,idle,idle]);assert.equal(s.heart.tower,-1);assert.deepEqual(s.rings,[1,3,0])
  step(s,[idle,idle,idle]);assert.equal(s.heart.tower,-1);assert.deepEqual(s.rings,[1,3,0])
})
test("a cue-free 40 seconds ripens, not before; all four invented timelines end at 150 seconds",()=>{
  const s=begin(9);s.tick=40*HZ-2
  assert.equal(step(s,[idle,idle,idle]),null)
  assert.equal(step(s,[idle,idle,idle]).size,.3)
  for(const song of TIMELINES){const {beats,openings}=timeline(song);assert.ok([...beats].every(t=>t>0&&t<=151*HZ));assert.ok([...openings.keys()].every(t=>t<=150*HZ))}
})

test("revision doubles only the current unbroken tow, at most four extra rings",()=>{
  const s=begin(12,{revised:true});s.rings=[12,7,3];s.earned=[12,7,3]
  Object.assign(s.heart,{tower:0,towRings:8,since:10})
  assert.deepEqual(opening(s,.5).colours,[8,3.5,1.5])
  const same=begin(12,{revised:true},{noDouble:true});same.rings=[12,7,3];Object.assign(same.heart,{tower:0,towRings:8,since:10})
  assert.deepEqual(opening(same,.5).colours,[6,3.5,1.5])
  const held=begin(1,{revised:true});held.rings=[4,2,0];Object.assign(held.heart,{tower:0,towRings:4})
  release(held);assert.equal(held.heart.towRings,0);assert.deepEqual(held.rings,[4,2,0])
})
test("revision needs a full uninterrupted beat interval, including reassignment to the same player",()=>{
  const s=line();s.k.revised=true;s.tick=100
  step(s,[still,idle,idle],{beat:true});assert.deepEqual(s.rings,[0,0,0])
  step(s,[still,idle,idle],{beat:true});assert.deepEqual(s.rings,[1,0,0]);assert.equal(s.heart.towRings,1)
  // The same player has reacquired the heart, but not held it continuously.
  release(s);Object.assign(s.heart,{tower:0,since:s.tick})
  step(s,[still,idle,idle],{beat:true});assert.deepEqual(s.rings,[1,0,0])
  step(s,[still,idle,idle],{beat:true});assert.deepEqual(s.rings,[2,0,0])
  assert.equal(s.heart.towRings,1)
})
test("revision thrower may not retouch through the next two beats",()=>{
  const s=line();s.k.revised=true;s.rings=[1,0,0];s.earned=[1,0,0]
  setPose(s.players[1],200,400);step(s,[{down:true,dx:1,dy:0,flick:true},idle,idle])
  assert.equal(s.heart.tower,-1);assert.equal(s.blockedBeat[0],2)
  for(let i=0;i<2;i++){
    setPose(s.players[0],s.heart.x,s.heart.y);step(s,[still,idle,idle],{beat:true})
    assert.equal(s.heart.tower,-1)
  }
  setPose(s.players[0],s.heart.x,s.heart.y);step(s,[still,idle,idle])
  assert.equal(s.heart.tower,0)
})
test("revision weight saturates at twelve and close pull is bounded by steering",()=>{
  const s=begin(2,{revised:true,pull:10000})
  s.rings=[4,4,4];assert.equal(ringMass(s),12)
  s.rings=[20,7,3];assert.equal(ringMass(s),12)
  assert.equal(pullForce(s.k,ringMass(s),0,4,100),280)
  assert.ok(pullForce(s.k,ringMass(s),100,4,100)<=280)
  s.k.revised=false;assert.equal(ringMass(s),30);assert.ok(pullForce(s.k,ringMass(s),0,4,100)>280)
})
test("revision full heart opens at 32 rings instead of the forty second timer",()=>{
  const s=line();s.k.revised=true;s.tick=40*HZ-1;s.rings=[31,0,0];s.earned=[31,0,0]
  assert.equal(step(s,[still,idle,idle]),null)
  s.lastBeatTower=0;s.lastBeatSince=s.heart.since
  const bloom=step(s,[still,idle,idle],{beat:true})
  assert.equal(bloom.size,.3);assert.deepEqual(s.rings,[0,0,0]);assert.deepEqual(s.bloomed,[32,0,0])
})
test("surge switch spends nothing and leaves the tower connected",()=>{
  const s=line();s.k.revised=true;s.ablation.noSurge=true;s.rings=[1,0,0];s.earned=[1,0,0]
  setPose(s.players[1],200,400);step(s,[{down:true,dx:1,dy:0,flick:true},idle,idle])
  assert.deepEqual(s.rings,[1,0,0]);assert.equal(s.spent[0],0);assert.equal(s.heart.tower,0);assert.equal(s.players[0].surge,0)
})
test("threshold sniping lifts from its own tow after reaching half the leading rival's rings",()=>{
  const s=line();s.rings=[3,5,1]
  const hand=createHand("threshold snipe",99,0)
  assert.equal(hand(s,10).down,false)
  const early=line();early.rings=[2,5,1]
  assert.equal(createHand("threshold snipe",99,0)(early,10).down,true)
})
