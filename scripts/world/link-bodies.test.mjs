import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"
import {blank,DEFAULT,LEGACY,play} from "../../runtime/world/core/patch.mjs"
import {reader} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const sandbox={}
sandbox.window=sandbox
const runtime=vm.createContext(sandbox)
const modules=["section-timeline","travelling-light","weather","orrery","palace","pollinator","arbor","cetacean","shoal","flock","bloom","anemone",
  "migration","choir","crossing","pilot","voyage","world-clock"]
for(const name of modules)vm.runInContext(readFileSync(`public/${name}.js`,"utf8"),runtime)
const {makePalace,makeOrrery,makeArbor,makeCetacean,makePollinator,createPilot,createVoyage,createWeather,makeChoir}=runtime.window
const pressureFrontBirth=vm.runInContext("pressureFrontBirth",runtime)
const dt=1/60, camera=new THREE.Vector3(1,4,12)
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const factories={palace:makePalace,orrery:makeOrrery,arbor:makeArbor,cetacean:makeCetacean,pollinator:makePollinator}
const names=Object.keys(factories)
function rigs(){
  return names.map(name=>{
    const parent=new THREE.Group()
    const update=factories[name](THREE,parent,17)
    const read=key=>{
      let value
      parent.traverse(o=>{if(o.material?.uniforms?.[key])value=o.material.uniforms[key].value})
      assert.notEqual(value,undefined,key+" missing from "+name)
      return value
    }
    return {name,update,read}
  })
}
function observed(rig){
  const keys={palace:["uPulseAmp","uPulseZ"],orrery:["uOnsetT","uOnsetS"],arbor:["uPacketStrength","uClimb"],
    cetacean:["uRingStrength","uRingHead"],pollinator:["uMarginStrength","uWingSweep"]}
  return keys[rig.name].map(rig.read)
}
const hit=(source,strength,fresh=false,since=0)=>({source,strength,fresh,since,until:Infinity,count:0})
const frame=i=>{
  const pulse=[0,.5,.49,.7,1,.2,.8,0,.5,.5,.9,.4,.51][i%13]
  return {time:i<240?i*dt:i<510?40+(i-240)*dt:(i-510)*dt, track:i<510?"a":"b",
    reset:[0,240,510].includes(i),playing:true,beat:i%31===1||i===240||i===510,pulse,count:i,
    kick:(i%11)/11,accent:(i%19)/19,snare:0,swell:0,bass:(i%31)/32,mid:.35,air:.25,energy:.2}
}

test("Palace and Orrery preserve legacy responses across sparse updates, a seek and a new song",()=>{
  const bodies=rigs().slice(0,2),run=play(LEGACY),drives=blank()
  const old={palace:{pulse:0,at:-1e9,z:0,amp:0},orrery:{pulse:0,at:-1000,amp:0}}
  for(let i=0;i<=720;i++){
    const t=i*dt, m=frame(i)
    camera.z=8+18*Math.sin(i*.04)
    run(null,m,dt,drives)
    for(const [index,rig] of bodies.entries()){
      if((i+index)%43<5)continue // The real voyage skips inactive landmark bodies.
      rig.update(t,{...m,drives},camera)
      const s=old[rig.name], p=m.pulse
      let expected
      switch(rig.name){
        case "palace":
          if(p>.5&&s.pulse<=.5&&t-s.at>.35){s.at=t;s.z=clamp(camera.z,-22,22);s.amp=p}
          s.pulse=p
          expected=[s.amp*Math.exp(-Math.max(0,t-s.at)*1.5),s.z-Math.max(0,t-s.at)*10]
          break
        case "orrery":
          if(p>=.5&&s.pulse<.5&&t-s.at>.35){s.at=t;s.amp=.5+.5*p}
          s.pulse=p
          expected=[s.at,s.amp]
          break
      }
      assert.deepEqual(observed(rig),expected,`${rig.name} tick ${i}`)
    }
  }
})

test("the five landmarks answer the same prepared event, independent of the live pulse",()=>{
  const bodies=rigs()
  const beats=Array.from({length:32},(_,i)=>i*500),bars=[0,4,8,12,16,20,24,28]
  const at=reader(score("fixture",16000,[],undefined,{pulse:{beats,bars}}))
  const run=play(DEFAULT),drives=blank()
  const m={...frame(200),beat:false,pulse:.9,reset:false}
  run(at(3980),{...m,time:3.98},dt,drives)
  for(const rig of bodies)rig.update(3.98,{...m,drives},camera)
  assert.deepEqual(bodies.map(observed).map(x=>x[0]),[0,-1000,0,0,0])
  run(at(4000),{...m,pulse:0,time:4},dt,drives)
  for(const rig of bodies)rig.update(4,{...m,pulse:0,drives},camera)
  assert.deepEqual(bodies.map(observed).map(x=>x[0]),[1,4,0,0,0],"travelling fronts start from zero before reaching full strength")
  run(at(4100),{...m,pulse:1,time:4.1},dt,drives)
  for(const rig of bodies)rig.update(4.1,{...m,pulse:1,drives},camera)
  assert.equal(observed(bodies[1])[0],4,"a high live pulse did not create a second prepared event")
  assert.ok(observed(bodies[0])[0]<1,"the Palace decay is unchanged")
  for(const [rig,duration,position] of [
    [bodies[2],950,f=>f],
    [bodies[3],1400,f=>9.5-19*f],
    [bodies[4],650,f=>f],
  ]){
    const [strength,mark]=observed(rig)
    assert.equal(strength,1,rig.name+" is still in flight")
    assert.ok(Math.abs(mark-position(100/duration))<1e-9,rig.name+" follows the same event age")
  }
  run(at(11500),{...m,pulse:1,time:11.5,reset:true},dt,drives)
  for(const rig of bodies.slice(2)){
    rig.update(11.5,{...m,drives},camera)
    assert.equal(observed(rig)[0],0,rig.name+" does not replay a skipped event")
  }
})

test("lead pace preserves the live bass arithmetic and keeps the old flight trajectory",()=>{
  const old=createPilot(THREE), moved=createPilot(THREE), run=play(LEGACY),drives=blank()
  const command={axis:new THREE.Vector3(),aim:new THREE.Quaternion(),sprint:false,thrust:.85,radius:1}
  for(let i=0;i<=720;i++){
    const m=frame(i),t=i*dt
    command.axis.set(i%120<60?.3:0,0,i%120<60?-1:0)
    old.step(t,dt,m.bass,command,false)
    run(null,m,dt,drives)
    moved.step(t,dt,m.bass,command,false,drives.pace)
    assert.deepEqual(moved.snapshot(),old.snapshot(),`flight at ${i}`)
  }
  const low=createPilot(THREE), high=createPilot(THREE)
  for(let i=0;i<60;i++){
    low.step(i*dt,dt,.5,command,false,{known:true,value:.1})
    high.step(i*dt,dt,.5,command,false,{known:true,value:.9})
  }
  assert.ok(high.glide>low.glide)
  assert.ok(high.velocity.length()>low.velocity.length())
})

test("front birth uses the prepared age; live front states remain identical over a seek and song change",()=>{
  assert.equal(pressureFrontBirth(hit("tap",1,true,20),dt),20/1000*18)
  assert.equal(pressureFrontBirth(hit("low",.3,true,0),dt),0)
  const scene=new THREE.Scene(),world=createVoyage(THREE,scene), cam=new THREE.PerspectiveCamera(58,1,.1,240)
  cam.position.z=12
  const u=scene.children.find(m=>m.material?.uniforms?.fronts).material.uniforms
  let slot=0
  const run=play(LEGACY),drives=blank()
  const distance=[-100,-100,-100], accent=[0,0,0]
  for(let i=0;i<=720;i++){
    const t=i*dt, m=frame(i)
    if(m.reset)distance.fill(-100)
    if(m.beat){slot=(slot+1)%3;distance[slot]=0;accent[slot]=m.accent}
    for(let j=0;j<3;j++)if(distance[j]>=0){
      distance[j]+=dt*18
      if(distance[j]>28)distance[j]=-100
    }
    run(null,m,dt,drives)
    world.update(t,dt,cam,{...m,drives},-10,false,0)
    assert.deepEqual(Array.from(u.fronts.value, f=>f.w),distance,`front age at ${i}`)
    assert.deepEqual(u.accents.value.toArray(),accent,`front brightness at ${i}`)
  }
  const m=frame(721)
  world.update(721*dt,dt,cam,{...m,reset:true,drives:{front:hit("tap",1,true,20)}},-10,false,0)
  assert.deepEqual(Array.from(u.fronts.value).filter(f=>f.w>=0).map(f=>f.w),[20/1000*18])
})


test("prepared bass moves the lead across its song range without following every brief live attack",t=>{
  const take=(signal,value)=>{signal.min=Math.min(signal.min,value);signal.max=Math.max(signal.max,value)
    if(signal.last!==undefined)signal.step=Math.max(signal.step,Math.abs(value-signal.last));signal.last=value}
  const slices=Array.from({length:40},(_,i)=>[100,80,50,20])
  const tone=slices.map((_,i)=>[Math.round(115+80*Math.sin(i*.22)),100])
  const at=reader(score("fixture",20000,[],slices,{tone}))
  const sample=vm.runInContext("createMusicFrame()",runtime)
  const run=play(DEFAULT),drives=blank()
  const prepared={min:Infinity,max:-Infinity,step:0},live={min:Infinity,max:-Infinity,step:0}
  for(let i=0;i<1200;i++){
    const time=i/60, kick=i%30<5?.85:.24
    sample("a",time,dt,true,false,{kick,low:.4,pres:.3,air:.2},
      {beat:i%30===0,kick,snare:0,swell:0},signals=>{
        run(at(time*1000),signals,dt,drives)
        take(prepared,drives.pace.value);take(live,signals.bass)
        return drives
      })
  }
  assert.equal(drives.pace.source,"bass")
  assert.ok(prepared.max-prepared.min>.8,"prepared pace did not collapse to a flat speed")
  assert.ok(prepared.step<live.step,"prepared pace avoids the sharp live attack jumps")
  for(const [name,x] of Object.entries({prepared,live}))
    t.diagnostic(`${name} bass ${x.min.toFixed(3)}–${x.max.toFixed(3)}, max tick change ${x.step.toFixed(4)}`)
})

test("weather and choir drop their unused audio slots without changing inputs to the picture",()=>{
  const a=createWeather(THREE), b=createWeather(THREE)
  const scene=new THREE.Scene(), choir=makeChoir(THREE,scene)
  const bands=scene.children.find(m=>m.material?.uniforms?.bands).material.uniforms.bands.value
  const event={center:new THREE.Vector3(),axis:new THREE.Vector3(1,0,0),variation:.5,
    radius:16,strength:.8,attack:.8,age:0,gather:.5,release:.2,brilliance:.15}
  const named=Object.fromEntries(Object.keys(a.uniforms).map(key=>[key,()=>a.uniforms[key].value.toArray()]))
  const run=play(LEGACY), drives=blank()
  for(let i=0;i<=720;i++){
    const m=frame(i), data={t:i*dt,dt,playing:true,track:{id:m.track},progress:m.time/50}
    run(null,m,dt,drives)
    a.update({...data,music:{...m,drives}})
    b.update({...data,music:{...m,drives,pulse:1-m.pulse}})
    for(const key of Object.keys(named))assert.deepEqual(named[key](),b.uniforms[key].value.toArray())
    choir({...m,drives,air:(i%25)/25},2,event,1,1)
    assert.deepEqual(bands.toArray(),[m.bass,m.mid])
  }
  assert.equal(Object.hasOwn(a.state,"pulse"),false)
})
