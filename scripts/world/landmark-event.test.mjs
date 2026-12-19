import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"

const names={arbor:"makeArbor",palace:"makePalace",orrery:"makeOrrery",cetacean:"makeCetacean",pollinator:"makePollinator"}
const sandbox={}
sandbox.window=sandbox
const runtime=vm.createContext(sandbox)
for(const name of ["travelling-light",...Object.keys(names)])vm.runInContext(readFileSync(`public/${name}.js`,"utf8"),runtime)

function body(name){
  const root=new THREE.Group()
  const update=runtime[names[name]](THREE,root,17)
  const read=(key,fallback)=>{
    let value
    root.traverse(o=>{if(o.material?.uniforms?.[key])value=o.material.uniforms[key].value})
    if (value===undefined && fallback!==undefined) return fallback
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
      arbor:/\(vT - uClimb\)\/[^;]+;[\s\S]*?float swept = max\(exp\(-gap\*gap\)\*uPacketStrength,/,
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
    close(active.read(strength),0)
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
  assert.match(users[0],/float mark = max\(exp\(-gap\*gap\) \* uMarginStrength,.*uOldMarginStrength\);/)
  assert.match(users[0],/float bio = smoothstep\(0\.9, 1\.0, r\).*\bmark\b/)
  assert.match(users[0],/e\.rgb \* \(0\.9 \+ 0\.25 \* uEnergy\)/)
})

for (const [name,head,peak,tail,trail,duration,start,end,width] of [
  ["cetacean","uRingHead","uRingStrength","uOldRingHead","uOldRingStrength",1400,9.5,-9.5,1.1],
  ["arbor","uClimb","uPacketStrength","uOldClimb","uOldPacketStrength",950,0,1,.085],
  ["pollinator","uWingSweep","uMarginStrength","uOldWingSweep","uOldMarginStrength",650,0,1,.13],
]) test(name+" keeps each sampled surface point continuous across a second light",()=>{
  const cam=new THREE.Vector3(1,0,12)
  // 1.2 seconds is the reported fault (only the whale remains in flight).
  // Also force overlap on every shorter sweep and sample both sides of it.
  for (const spacing of [1200, Math.floor(duration*.8)]) {
    const {update,read}=body(name)
    const hit={eventCount:1,eventAge:0,eventStrength:.9}
    const frame={drives:{[name]:hit},time:0,playing:true}
    const sample=(ms,count,age)=>{
      frame.time=ms/1000
      hit.eventCount=count;hit.eventAge=age
      update(frame.time,frame,cam)
      const at=(x,pos,strength)=>Math.exp(-(((x-pos)/width)**2))*strength
      return Array.from({length:101},(_,i)=>{
        const x=start+(end-start)*i/100
        return Math.max(at(x,read(head),read(peak)),at(x,read(tail,end),read(trail,0)))
      })
    }
    sample(0,1,0)
    let last=sample(spacing-1,1,spacing-1)
    for(let ms=spacing;ms<=spacing+55;ms++){
      const next=sample(ms,2,ms-spacing)
      assert.ok(Math.max(...next.map((v,i)=>Math.abs(v-last[i])))<.04,
          name+" sampled light jumped at "+ms+" ms, spacing "+spacing)
      last=next
    }
    if(spacing+55<duration) assert.ok(read(trail,0)>0,"old mark must still travel")
  }
})

test("two travelling fronts hold on pause, keep onset strength, and clear on a reset",()=>{
  const update=runtime.createTravellingLight(1400)
  const frame={time:1,playing:true}
  const event={eventCount:1,eventAge:430,eventStrength:.85}
  const first=update(event,frame,1)
  close(first.front.strength,.85)
  frame.time+=.01;event.eventAge+=10;event.eventStrength=.15
  assert.equal(update(event,frame,1.01),first)
  close(first.front.strength,.85)
  frame.time+=.002;event.eventCount=2;event.eventAge=0
  update(event,frame,1.012)
  close(first.behind.strength,.85)
  close(first.front.strength,0)
  frame.time+=.03;event.eventAge+=30
  update(event,frame,1.042)
  close(first.front.strength,.1)
  const retained=first.behind.position
  const advancing=first.front.position
  frame.playing=false
  update(event,frame,12)
  close(first.front.position,advancing)
  close(first.behind.position,retained)
  frame.playing=true
  frame.time+=.001;event.eventCount=3;event.eventAge=0
  update(event,frame,12.001)
  assert.ok(first.behind.position>retained,"a third event cannot evict the first front")
  assert.ok(first.front.position>advancing,"a third event cannot evict the second front")
  frame.reset=true
  update(event,frame,12.001)
  close(first.front.strength,0)
  close(first.behind.strength,0)
})
