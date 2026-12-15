import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"
import * as THREE from "three"
import {arrange,perform} from "../../runtime/world/core/migration.mjs"
import {score,analyze} from "../../runtime/world/core/score.mjs"
import {liveDirection} from "../../runtime/world/core/live.mjs"

const hash="a".repeat(64)
function tone(hz){
  const pcm=new Int16Array(80000)
  for(let i=32000;i<pcm.length;i++)pcm[i]=Math.round(12000*Math.sin(i*hz*Math.PI/4000))
  return analyze(hash,pcm)
}
test("different spectra with matching loudness and timing give different responses",()=>{
  const deep=tone(70),high=tone(1700)
  assert.equal(deep.lifts[0].atMs,high.lifts[0].atMs)
  assert.equal(deep.lifts[0].strength,high.lifts[0].strength)
  const first=arrange(deep).get(4000),second=arrange(high).get(4000)
  assert.ok(first.vault>second.vault && second.sails>first.sails)
  assert.deepEqual(arrange(score(hash,deep.durationMs,JSON.parse(JSON.stringify(deep.lifts)))),arrange(deep))
  for(const x of [-1,1.01,NaN,Infinity,undefined])
    assert.throws(()=>score(hash,10000,[{...deep.lifts[0],texture:{...deep.lifts[0].texture,attack:x}}]))
  assert.equal(arrange(tone(0)).size,0)
})
test("closely spaced lifts leave space for the strongest response",()=>{
  const plan=arrange(score(hash,35000,[.42,1,.6,.9].map((strength,i)=>({strength,atMs:4000+i*8000}))))
  assert.deepEqual([...plan.values()].map(v=>Boolean(v.vault||v.sails)),[false,true,false,true])
  assert.equal(perform(plan,hash,null),null)
  for(const age of [-2.4,0,1,3,4.8]){
    const sample=perform(plan,hash,{atMs:12000,age,strength:1})
    for(const key of ["gather","presence","release","sails","vault"])assert.ok(sample[key]>=0 && sample[key]<=1)
    if(age===4.8 || age===-2.4)assert.equal(sample.presence,0)
  }
})
test("a migration is derived from audio time even when joining late or seeking",async()=>{
  const live=liveDirection(async id=>({id,sheet:tone(70)}),"migration")
  await live.select("a")
  const attack=live.sample("a",4.2,false)
  assert.equal(attack.migration.age,.2)
  assert.equal(live.sample("a",9,false),null)
  assert.equal(live.sample("a",4.2,true).lens,0)
  assert.deepEqual(live.sample("a",4.2,true).migration,attack.migration)
  await live.select("")
  assert.equal(live.sample("a",4.2,false),null)
})
test("a passing wave stays in world space through a turn, then clears",()=>{
  const window={}, centers=[]
  window.makeChoir=()=> (_m,_tier,e)=>centers.push(e?.center.clone()??null)
  vm.runInNewContext(readFileSync("public/crossing.js","utf8"),{window})
  const g=window.createCrossing(THREE,new THREE.Scene())
  const origin=new THREE.Vector3(12,4,69), velocity=new THREE.Vector3(0,1,-3)
  const plan=arrange(tone(1700))
  const run=age=>g.update(10,{},0,perform(plan,hash,{atMs:4000,age,strength:1}),origin,velocity,0)
  run(-1)
  const anchor=centers[0].add(origin)
  origin.addScaledVector(velocity,2)
  velocity.set(3,0,0)
  run(0)
  assert.ok(centers[1].clone().add(origin).distanceTo(anchor)<1e-8)
  assert.ok(g.pressure(centers[1])>.5)
  run(2)
  assert.ok(g.pressure(centers[1])<.001)
  g.update(13,{},2,null,origin,velocity,0)
  assert.equal(centers.at(-1),null)
  assert.equal(g.pressure(origin),0)
})

test("a wave carries free swimmers in order and leaves the controlled body alone",()=>{
  const make=vm.runInNewContext(readFileSync("public/swimmers.js","utf8")+";createSwimmers")
  function run(power){
    const sim=make(3),zero=new THREE.Vector3(),velocity=new THREE.Vector3(0,0,-2)
    for(let i=0;i<3;i++)sim.spawn(i,new THREE.Vector3(i*6,0,0),1)
    const trace=[]
    for(let tick=0;tick<70;tick++){
      sim.prepare(0,zero,1/60)
      sim.step(zero,velocity,tick/60,1/60,{mid:0},()=>.2,false,
        {wave:{x:0,y:0,z:0,w:tick/4},power,gather:0})
      trace.push([0,1,2].map(i=>({...sim.body(i)})))
    }
    return trace
  }
  const on=run(1),off=run(0)
  for(const [i,row] of on.entries())assert.deepEqual(row[0],off[i][0])
  const reached=j=>on.findIndex((r,i)=>r[j].vx-off[i][j].vx>.3)
  assert.ok(reached(1)>0 && reached(2)>reached(1))
})

test("a sustained change of register works on a level master, an isolated fill stays quiet",()=>{
  const master=new Int16Array(8*8000)
  function change(end){
    for(let i=0;i<master.length;i++){
      const hz=i>=32000 && i<end ? 1450:70
      master[i]=Math.round(9000*Math.sin(i*hz*Math.PI/4000))
    }
    return analyze(hash,master).lifts.map(x=>x.atMs)
  }
  assert.deepEqual(change(33000),[])
  assert.deepEqual(change(64000),[4000])
})

test("place, score and crowd vary independent parts of the same crossing",()=>{
  const window={}
  for(const file of ["choir","crossing"])
    vm.runInNewContext(readFileSync("public/"+file+".js","utf8"),{window})
  const scene=new THREE.Scene(),g=window.createCrossing(THREE,scene)
  const music={bass:.35,mid:.4,air:.18,shimmer:.3}
  const event={id:"one",age:0,presence:1,variation:.45,prominence:.8,attack:.4,brilliance:.6,
    gather:1,release:0,strength:.75,weight:.38,sails:1,vault:.5}
  const origin=new THREE.Vector3(),velocity=new THREE.Vector3(0,0,-4)
  const update=(tier,cue,crowd=0)=>g.update(15,music,tier,cue,origin,velocity,crowd)
  const members=()=>scene.children.map(m=>m.visible?m.geometry.instanceCount:0)
  update(0,event)
  const initial=g.wave.clone(),power=g.color.x
  assert.deepEqual(members(),[16,20])
  update(2,event,1)
  assert.deepEqual(members(),[32,40])
  assert.ok(g.color.x>power)
  assert.ok(g.wave.equals(initial))
  update(2,null)
  assert.deepEqual(members(),[0,0])
  origin.z+=42
  update(2,{...event,vault:0})
  assert.deepEqual(members(),[0,40])
  assert.ok(!g.wave.equals(initial))
  update(2,null)
  origin.z=0
  update(0,event)
  assert.ok(g.wave.equals(initial))
  assert.equal(scene.children.length,2)
})
