import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import { readFileSync } from "node:fs"
import * as THREE from "three"

// The real rig, school adapter and simulation, loaded the way the page loads
// them, using real Three.js objects. A recycled rig must look and move like a
// clean animal that took the same slot at the same moment.
const runtime=vm.createContext({window:{}})
for(const name of ["jellyfish","swimmers","shoal"])
  vm.runInContext(readFileSync("public/"+name+".js","utf8"),runtime)
const {createShoal,createTrail}=runtime.window
const createJellyfish=vm.runInContext("createJellyfish",runtime)
const createSwimmers=vm.runInContext("createSwimmers",runtime)
const jellyStroke=vm.runInContext("jellyStroke",runtime)

const dt=1/60, SLOT=1, SIZES=[.8,.6,.5,.45]
const TURN_FRAMES=50, AFTER=180
const light={pressure:.3,ripple:.5,ready:false,reduced:false}
const musicAt=i=>{
  const mid=.5+.3*Math.sin(i*.07)
  return {drives:{
    'swimmers.cruise':{value:mid},'jellyfish.bellBeat':{value:.2},'jellyfish.bellSwell':{value:.1},
    'jellyfish.songTexture':{value:Math.min(1,mid*1.8)},'jellyfish.slowLevel':{value:.4}
  }}
}

function makeWorld({occupied=true}={}){
  const scene=new THREE.Scene(), make=createJellyfish(THREE,scene,new THREE.Vector3(0,1,0),createTrail)
  const animals=SIZES.map((size,i)=>{
    const j=make(size,0xffb079,0xff7055,7,false)
    j.group.position.set(i*1.1-1.6,.4*i,-3-i)
    j.group.visible=occupied || i!==SLOT
    return {j}
  })
  let sim
  const shoal=createShoal(THREE,animals,n=>sim=createSwimmers(n))
  return {shoal,sim,jelly:animals.map(a=>a.j),
    origin:{x:0,y:0,z:0},velocity:{x:0,y:0,z:-2},t:0,frame:0}
}

// One page frame, as the page does it: prepare, update, then animate or hide.
function stepFrame(w,{selected,look=null,audience=false,velocity=w.velocity}){
  const music=musicAt(w.frame)
  w.shoal.prepare(selected,w.origin,dt)
  w.shoal.update(w.origin,velocity,selected,w.t,dt,music,jellyStroke,look,audience)
  for(const b of w.shoal.bodies){
    if(!b.swim.active || !b.j.group.visible){b.j.hide();continue}
    b.j.animate(w.t+b.phase,dt,b.swim,music,{...light,main:b.j===selected})
  }
  w.t+=dt; w.frame++
}

// Everything a viewer or a shader could read from one rig, as flat numbers.
function observe(j){
  const out=new Map(), put=(k,v)=>{
    if(typeof v==="number")out.set(k,v)
    else if(typeof v==="boolean")out.set(k,+v)
    else if(Array.isArray(v))v.forEach((x,i)=>put(k+"."+i,x))
    else if(v?.toArray)put(k,v.toArray())
  }
  let n=0
  j.group.traverse(o=>{
    const id=`${n++}:${o.type}`
    put(id+".position",o.position); put(id+".quaternion",o.quaternion)
    put(id+".scale",o.scale); put(id+".visible",o.visible)
    const mats=[].concat(o.material??[])
    for(const m of mats){
      put(id+".opacity",m.opacity)
      for(const [name,u] of Object.entries(m.uniforms??{}))put(`${id}.u.${name}`,u.value)
    }
  })
  return out
}
function differences(a,b,eps=1e-9){
  const bad=[]
  for(const [k,v] of a)if(!(Math.abs(v-b.get(k))<=eps))bad.push(`${k}: ${v} vs ${b.get(k)}`)
  for(const k of b.keys())if(!a.has(k))bad.push(k+" missing")
  return bad
}
const sim=w=>w.sim.snapshot()

const peak=(...xs)=>Math.max(...xs.map(Math.abs))
const tail=j=>peak(...j.group.children.flatMap(o=>[].concat(o.material??[]))
  .flatMap(m=>m.uniforms?.uTrail?.value??[]).flatMap(k=>k.toArray()))
const dragOf=j=>j.bell.material.uniforms.uDrag.value.length()

/* Scenario: the selected occupant of SLOT flies through a real turn with a
   musical answer, retires, and the slot is taken by a new animal at another
   pose. `omitReset` removes only the rig's own reset (the negative control). */
function scenario({gap=0,reselect=false,omitReset=false}={}){
  const w=makeWorld(), old=w.jelly[SLOT], leader=w.jelly[0]
  const history={}
  for(let i=0;i<TURN_FRAMES;i++){
    const look=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),i*.06)
    const dir=new THREE.Vector3(0,0,-1).applyQuaternion(look).multiplyScalar(2)
    stepFrame(w,{selected:old,look,audience:i===0,velocity:dir})
  }
  const body=w.shoal.state(old)
  history.tail=tail(old); history.drag=dragOf(old)
  history.glow=body.glow; history.age=body.age
  history.answerUniform=old.group.children[0].material.uniforms.uAnswerAge.value

  // Retire; the page keeps animating or hiding the other rigs meanwhile.
  w.shoal.retire(old); old.group.visible=false
  for(let i=0;i<gap;i++)stepFrame(w,{selected:leader,look:null})

  // Clean twin: same slot, never driven, same neighbours and the same clock.
  const c=makeWorld({occupied:false})
  const place=world=>{
    const j=world.jelly[SLOT]
    j.group.position.set(.3,-.4,-4.5); j.group.scale.setScalar(.42)
    j.group.visible=true
    if(omitReset && world===w)j.resetMotion=undefined
    world.shoal.spawn(j)
    j.tint(0x88ccff,.2)
  }
  place(w); place(c)
  // The spawned body itself is the same from both histories...
  const spawned=[w,c].map(x=>({...x.shoal.state(x.jelly[SLOT])}))
  assert.deepEqual(spawned[0],spawned[1],"spawn leaves no residue in the simulation body")
  // ...then give the twin the neighbours, rider bookkeeping and clock of the recycled world.
  const snap=sim(w); snap.bodies[SLOT]={...spawned[1]}
  c.sim.restore(snap)
  Object.assign(c.origin,w.origin); c.t=w.t; c.frame=w.frame
  w.jelly.forEach((j,i)=>{if(i!==SLOT){
    c.jelly[i].group.position.copy(j.group.position); c.jelly[i].group.quaternion.copy(j.group.quaternion)}})

  const trace=[], selected=reselect?[w,c].map(x=>x.jelly[SLOT]):[w.jelly[0],c.jelly[0]]
  for(let i=0;i<AFTER;i++){
    const look=reselect?new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.8+i*.01):null
    const inputs={look,audience:i===60}
    stepFrame(w,{selected:selected[0],...inputs})
    stepFrame(c,{selected:selected[1],...inputs})
    const a=observe(w.jelly[SLOT]), b=observe(c.jelly[SLOT])
    assert.deepEqual(sim(w),sim(c),"school state at frame "+i)
    trace.push({i,bad:differences(a,b),
      drag:dragOf(c.jelly[SLOT]),tail:tail(c.jelly[SLOT]),
      answer:c.jelly[SLOT].group.children[0].material.uniforms.uAnswerAge.value,
      quaternion:c.jelly[SLOT].group.quaternion.toArray()})
  }
  return {history,trace}
}

const variants=[
  {name:"retired and retaken in the same frame, another animal selected",opts:{gap:0}},
  {name:"retaken after hidden frames, another animal selected",opts:{gap:3}},
  {name:"retaken and selected again",opts:{gap:0,reselect:true}},
]

for(const v of variants)test("a recycled rig matches a clean spawn: "+v.name,()=>{
  const {history,trace}=scenario(v.opts)
  // The old occupant really carried motion out of its last flight.
  assert.ok(history.tail>.02,"delayed tail is nonzero: "+history.tail)
  assert.ok(history.drag>.02,"drag is nonzero: "+history.drag)
  assert.ok(history.glow>0.05 && history.age<1.35,"answer glow is on: "+history.glow)
  assert.ok(history.answerUniform<1.35,"answer uniform is mid-answer")
  // The first animated frame and every later one agree.
  assert.deepEqual(trace.flatMap(f=>f.bad.map(m=>`frame ${f.i}: ${m}`)),[])
  // The comparison is not vacuous: the new animal is itself being animated.
  assert.ok(trace.some(f=>f.drag>.02),"new animal builds drag")
  assert.ok(trace.some(f=>f.tail>.005),"new animal builds a tail")
  assert.ok(trace.some(f=>f.answer<1.35),"new animal gets an answer")
  assert.ok(trace.every(f=>f.quaternion.every(Number.isFinite)))
})

test("negative control: without resetMotion the leak is detectable",()=>{
  const {history,trace}=scenario({gap:0,omitReset:true})
  assert.ok(history.tail>.02 && history.drag>.02)
  assert.ok(trace[0].bad.length>0,"leak seen on the first animated frame")
  assert.ok(trace[0].bad.some(m=>m.includes("uDrag")||m.includes("uTrail")),trace[0].bad.join("\n"))
  assert.ok(trace.slice(1,10).every(f=>f.bad.length>0),"leak persists on later frames")
})
