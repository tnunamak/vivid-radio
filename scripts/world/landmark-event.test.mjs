import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"

const names={arbor:"makeArbor",palace:"makePalace",orrery:"makeOrrery",cetacean:"makeCetacean",pollinator:"makePollinator"}
const sandbox={}
sandbox.window=sandbox
const runtime=vm.createContext(sandbox)
for(const name of Object.keys(names))vm.runInContext(readFileSync(`public/${name}.js`,"utf8"),runtime)

function body(name){
  const root=new THREE.Group()
  const update=runtime[names[name]](THREE,root,17)
  const read=key=>{
    let value
    root.traverse(o=>{if(o.material?.uniforms?.[key])value=o.material.uniforms[key].value})
    assert.notEqual(value,undefined,key+" missing from "+name)
    return value
  }
  return {update,read,root}
}
const close=(actual,wanted)=>assert.ok(Math.abs(actual-wanted)<1e-9,`${actual} != ${wanted}`)

test("an inactive landmark shows only the remaining pulse and does not replay it",()=>{
  const strength=.8, cam=new THREE.Vector3(1,0,12)
  const age=100
  const cases={
    palace:{uniform:"uPulseAmp",value:strength*Math.exp(-.15)},
    orrery:{uniform:"uOnsetT",value:3.9}
  }
  for(const [name,{uniform,value}] of Object.entries(cases)){
    const live=body(name)
    const event={count:1,strength,since:age,source:"bar",fresh:false}
    const frame={drives:{[name]:event}}
    live.update(4,frame,cam)
    close(live.read(uniform),value)
    event.since=200
    live.update(4.1,frame,cam)
    if(name==="orrery")close(live.read(uniform),3.9)
    else assert.ok(live.read(uniform)<value,name+" did not replay the same count")
    // Much later, an unrendered old event must not animate from age zero.
    const late=body(name)
    event.since=120_000
    late.update(124,frame,cam)
    if(name==="orrery")close(late.read(uniform),4)
    else assert.ok(late.read(uniform)<1e-70,name+" did not restart an old pulse")
  }
})

for(const [name, position, strength, duration, start, finish] of [
  ["cetacean","uRingHead","uRingStrength",1400,9.5,-9.5],
  ["arbor","uClimb","uPacketStrength",950,0,1],
  ["pollinator","uWingSweep","uMarginStrength",650,0,1],
]){
  test(name+" carries one mark from the event and never replays it on joining",()=>{
    const active=body(name), late=body(name), cam=new THREE.Vector3(1,0,12)
    const event={count:2,since:0,strength:.45,eventCount:1,eventAge:0,eventStrength:.8}
    const frame={drives:{[name]:event}}
    const distance={
      cetacean:/\(p\.x - uRingHead\) \/ /,
      arbor:/\(vT - uClimb\)\/[^;]+;\s+float swept = exp\(-gap\*gap\)\*uPacketStrength;/,
      pollinator:/\(span - uWingSweep\) \/ /,
    }
    let drawsTheMark=false
    active.root.traverse(o=>{
      drawsTheMark ||= [o.material?.vertexShader,o.material?.fragmentShader].some(src=>distance[name].test(src))
    })
    assert.ok(drawsTheMark,"the drawing must use the event position")
    active.update(4,{},cam)
    close(active.read(strength),0)
    active.update(4,frame,cam)
    close(active.read(position),start)
    close(active.read(strength),.8)
    event.eventAge=duration/2 // Position must use the accepted event, not this frame's time or newest candidate.
    active.update(4,frame,cam)
    late.update(400,frame,cam)
    close(active.read(position),(start+finish)/2)
    close(late.read(position),active.read(position))
    close(late.read(strength),.8)
    event.eventAge=duration
    late.update(400,frame,cam)
    close(late.read(position),finish)
    close(late.read(strength),0)
    event.eventAge=120_000
    late.update(2,frame,cam)
    close(late.read(strength),0)
    event.eventCount=0;event.eventAge=0
    late.update(2,frame,cam)
    close(late.read(strength),0)
    delete event.eventCount;delete event.eventAge;delete event.eventStrength
    event.since=duration/2
    late.update(9,frame,cam)
    close(late.read(position),(start+finish)/2)
    close(late.read(strength),.45)
  })
}

test("the wind streaks do not jump when the tree's brightness changes",()=>{
  const {update,read,root}=body("arbor"),cam=new THREE.Vector3(1,0,12)
  const brightness=value=>({drives:{"arbor.brightness":{value}}})
  update(50,brightness(0),cam)
  update(50.1,brightness(0),cam)
  const travelled=read("uWindTravel")
  update(50.1,brightness(1),cam)
  close(read("uWindTravel"),travelled)
  update(50.2,brightness(1),cam)
  close(read("uWindTravel")-travelled,.09)
  let streak
  root.traverse(o=>{if(o.geometry?.attributes.aSt)streak=o})
  assert.match(streak.material.vertexShader,/aSt\.z \+ uWindTravel\*/)
})

test("the moth's event strength is consumed only at the wing margin",()=>{
  const {root}=body("pollinator"), users=[]
  root.traverse(o=>{
    for(const src of [o.material?.vertexShader,o.material?.fragmentShader])
      if(src?.includes("uMarginStrength")) users.push(src)
  })
  assert.equal(users.length,1)
  assert.match(users[0],/float mark = exp\(-gap\*gap\) \* uMarginStrength;/)
  assert.match(users[0],/float bio = smoothstep\(0\.9, 1\.0, r\).*\bmark\b/)
  assert.match(users[0],/e\.rgb \* \(0\.9 \+ 0\.25 \* uEnergy\)/)
})
