import test from "node:test"
import assert from "node:assert/strict"
import{begin,step,loose,HZ}from"./rules.mjs"
import{createHand}from"./hands.mjs"
const to=(x,y)=>{const d=Math.hypot(x,y)||1;return{down:true,dx:x/d,dy:y/d}},up=to(0,-1),none={down:false}
// Red tows, the heart hangs straight below; blue waits beside the line; yellow is far away.
function scene(k={},{side=1,start=80}={}){
  const s=begin(3,k);s.tick=20*HZ;Object.assign(s.players[0],{x:200,y:300,vx:0,vy:-60});Object.assign(s.players[1],{x:200+side*start,y:400,vx:0,vy:0});Object.assign(s.players[2],{x:200-side*170,y:80})
  Object.assign(s.heart,{x:200,y:300+s.k.line,tower:0,since:0,loose:4});s.rings=[7,2,1];return s
}
function runUp(s,side,tower){
  let across=null;for(let n=0;n<1.8*HZ&&!s.cuts;n++){const t=n/HZ,[p,q]=s.players,h=s.heart
    if(t>=.35)across??=to((p.x+h.x)/2+p.vx*.5-q.x,(p.y+h.y)/2+p.vy*.5-q.y)
    step(s,[tower(t),across??to(side,.15),none])}
  return s
}
test("the same seed and the same fingers give the same match",()=>{
  const s=begin(85),hands=[0,1,2].map(i=>createHand("balanced",32+i,i)),log=[]
  for(let i=0;i<4*HZ;i++){const e={beat:i%60===0,opening:i===3*HZ?1:null};const now=hands.map(h=>({...h(s,3,()=>({}))}));log.push([now,e]);step(s,now,e)}
  const play=seed=>{const r=begin(seed);for(const[hands,e]of log)step(r,hands,e);return r}
  assert.deepEqual(play(85),s);assert.notDeepEqual(play(86),s)
})
test("a run-up from either side takes the heart and only the loose rings, and the thief flies on",()=>{
  for(const side of[-1,1]){const s=runUp(scene({},{side}),side,()=>up);assert.equal(s.heart.tower,1);assert.deepEqual(s.rings,[3,6,1]);assert.equal(loose(s,1),4)
    const x=s.players[1].x;for(let n=0;n<.4*HZ;n++)step(s,[up,to(-side,-1),none]);assert.ok((s.players[1].x-x)*-side>50,"the thief leaves on the other side");assert.equal(s.heart.tower,1)}
})
test("turning away with the attacker saves the heart, turning towards it does not",()=>{
  for(const side of[-1,1]){assert.equal(runUp(scene({},{side}),side,t=>t<.6?up:to(-side,-.2)).cuts,0);assert.equal(runUp(scene({},{side}),side,t=>t<.6?up:to(side,-.2)).cuts,1)}
})
test("touching the line slowly takes nothing",()=>{
  const s=scene();s.players[1].x=206;for(let n=0;n<HZ/2;n++){Object.assign(s.players[1],{vx:-40,vy:s.players[0].vy});step(s,[up,to(-1,-1),none]);if(s.tries)break}
  assert.ok(s.tries>0);assert.equal(s.cuts,0)
})
test("a tower cannot hide its line in the thumb's place",()=>{
  // With the line below the lowest place a swimmer may go, nobody could cross it and all crowded round the tower's head.
  const free=k=>{const s=scene(k);for(let n=0;n<3*HZ;n++)step(s,[to(0,1),none,none]);return(560-s.players[0].y)/s.k.line}
  assert.ok(free({})>.35,`${free({})} of the line can be crossed`);assert.ok(free({lift:0})<.05)
})
test("letting go keeps the rings and frees the heart",()=>{
  const s=scene();step(s,[none,none,none]);assert.equal(s.heart.tower,-1);assert.equal(s.heart.loose,0);assert.deepEqual(s.rings,[7,2,1])
})
// The tower swims straight up and lets go while the heart swings to one side.
const thrown=(side,k={})=>{const s=scene(k);s.heart.vx=side*150;s.heart.vy=-60;step(s,[none,none,none]);return s}
test("letting go throws the heart the way it swings, to either side",()=>{
  for(const side of[-1,1]){const s=thrown(side),x=s.heart.x;assert.ok(s.heart.vx*side>550);for(let n=0;n<.3*HZ;n++)step(s,[none,none,none]);assert.ok((s.heart.x-x)*side>100,`flew ${(s.heart.x-x)*side}`)}
})
test("the thrower gets its heart back only when it has slowed down, a rival sooner",()=>{
  const chase=i=>{const s=thrown(1);for(let n=0;n<6*HZ;n++){const p=s.players[i];Object.assign(p,{x:s.heart.x,y:Math.min(560,s.heart.y),vx:0,vy:0});const v=Math.hypot(s.heart.vx,s.heart.vy);step(s,[0,1,2].map(j=>j===i?up:none));if(s.heart.tower===i)return{v,t:n/HZ}}return null}
  const own=chase(0),rival=chase(1);assert.ok(own.v<130,`taken at speed ${own.v}`);assert.ok(rival.v>200);assert.ok(rival.t<own.t)
})
test("a heart thrown low comes back to where swimmers can reach it",()=>{
  const low=k=>{const s=scene(k);Object.assign(s.players[0],{y:540});Object.assign(s.heart,{x:200,y:684,vx:0,vy:200});let n=0;do step(s,[none,none,none]);while(s.heart.y>560&&++n<4*HZ);return n/HZ}
  assert.ok(low({})<.8,`${low({})} s`)
})
