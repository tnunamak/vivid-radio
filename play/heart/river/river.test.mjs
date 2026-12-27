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
  const s=begin(85),hands=[0,1,2].map(i=>createHand("balanced",32+i,i)),log=[];let prev=[up,up,up]
  for(let i=0;i<4*HZ;i++){const e={beat:i%60===0,opening:i===3*HZ?1:null};prev=hands.map(h=>({...h(s,3,prev,()=>({}))}));log.push([prev,e]);step(s,prev,e)}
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
