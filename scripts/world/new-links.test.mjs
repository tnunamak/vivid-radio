import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {Vector3,Quaternion,Euler,MathUtils} from "three"
import {reader,blank as blankReading} from "../../runtime/world/core/reading.mjs"
import {play,blank,DEFAULT,CALM,LEGACY,UNISON,patchFor} from "../../runtime/world/core/patch.mjs"
import {snapshotDrives} from "./lab-patch.mjs"

const load=(filename,symbol)=>runInNewContext(readFileSync("public/"+filename+".js","utf8")+";"+symbol)
const createSwimmers=load("swimmers","createSwimmers"),spacing=load("swimmers","shoalSpacing")
const createPilot=load("pilot","createPilot"),createFrame=load("world-clock","createMusicFrame")
const math={Vector3,Quaternion,Euler,MathUtils}
const dt=1/60, position={x:0,y:0,z:0}, keys=["shoal.breath","motes.stir","lead.height","water.arrival","water.draw","water.register"]
const observe=frame=>Object.fromEntries(Object.entries(snapshotDrives(frame)).filter(([name])=>keys.includes(name)))
const live=(more={})=>({playing:true,mid:0,bass:0,beat:false,count:0,pulse:0,...more})
function sheet(tempo=120,meter=4,offset=0){
  const beats=Array.from({length:130},(_,i)=>offset+Math.round(i*60000/tempo))
  const durationMs=beats.at(-1)+100, n=Math.ceil(durationMs/500)
  const low=Array.from({length:130},(_,i)=>1000+i*118),mid=low.map(n=>n+52)
  return {recording:"1".repeat(64),durationMs,lifts:[],
    pulse:{beats,bars:beats.flatMap((_,i)=>i%meter===0?[i]:[])},
    arc:Array.from({length:n},()=>[100,20,20,20]),
    tone:Array.from({length:n},(_,i)=>[50,i<4||i>n-24?30:220]),
    hits:{low:{at:low,strength:low.map(()=>160)},mid:{at:mid,strength:mid.map(()=>160)}}}
}

test("breath peaks on audible bar ground at each tempo, including odd meter",t=>{
  for(const tempo of [60,120,180])for(const meter of [3,4]){
    const fixture=sheet(tempo,meter,137),r=blankReading()
    const at=fixture.pulse.beats
    fixture.hits={low:{at,strength:at.map(()=>224)},mid:{at:[],strength:[]}}
    const read=reader(fixture)
    const run=play(DEFAULT),out=blank(),bars=fixture.pulse.bars.map(i=>fixture.pulse.beats[i])
    let older=0,old=0,n=0,maximum=0;const offsets=[]
    for(let i=0;i<22*60;i++){
      const ms=i*dt*1000
      run(read(ms,r),live(),dt,out)
      const breath=out["shoal.breath"],value=spacing(breath)
      maximum=Math.max(maximum,value)
      assert.ok(value>=0 && value<=.1)
      if(ms>3500 && old>older && old>value){
        offsets.push(Math.min(...bars.map(bar=>Math.abs(ms-1000*dt-bar))));n++
      }
      older=old;old=value
    }
    assert.ok(n>=4 && maximum>.099)
    offsets.sort((a,b)=>a-b)
    assert.ok(offsets.at(-1)<25)
    t.diagnostic(tempo+" BPM "+meter+"/4: "+n+" peaks, median "+offsets[n>>1].toFixed(2)+" ms, worst "+offsets.at(-1).toFixed(2)+" ms")
  }
})

test("separation obeys the table's quieter breath, not a private gather flag",()=>{
  const read=reader(sheet()),at=read(4000),out=blank(),ducked=blank()
  at.carried=1
  const playOpen=play(DEFAULT),playDucked=play(DEFAULT)
  for(let i=0;i<16;i++){
    playOpen(at,live(),dt,out)
    playDucked(at,live(),dt,ducked,{gather:1,hush:1,release:0,peak:0})
  }
  const simulate=(drives,gathering)=>{
    const school=createSwimmers(2)
    school.spawn(0,position,1);school.spawn(1,{x:2.61,y:0,z:0},1)
    school.step(position,position,0,dt,{mid:0,drives},()=>0,false,{gathering,power:0,gather:0})
    return school.body(1).vx
  }
  assert.equal(simulate(ducked,true),simulate(null,false))
  assert.equal(simulate(out,true),simulate(out,false),"only the drive changes separation")
  assert.ok(simulate(out,false)>simulate(null,false))
})

test("density and register have score-time envelopes rather than tick memory",()=>{
  const read=reader(sheet()),quiet=read(800),warm=read(3500),later=read(11500)
  assert.equal(quiet.stir,0)
  assert.ok(warm.stir>.25 && warm.stir<.8)
  assert.ok(later.stir>.98 && later.stir<=1)
  assert.ok(quiet.slowRegister<.5 && warm.slowRegister>.47 && later.slowRegister>.8 && later.slowRegister<.9)
  assert.ok(read(22400).stir<.15)
  const noPulse=reader({...sheet(),pulse:undefined})(11500)
  const out=blank()
  play(DEFAULT)(noPulse,live(),dt,out)
  assert.equal(out["shoal.breath"].source,null)
  assert.equal(out["motes.stir"].source,"density")
  assert.equal(out["lead.height"].source,"register.slow")
  const short=sheet()
  const oneBar=reader({...short,pulse:{...short.pulse,bars:[0]}})(11500)
  play(DEFAULT)(oneBar,live(),dt,out)
  assert.equal(out["shoal.breath"].source,null,"one downbeat cannot tell us the bar length")
  const unsteady=read(11500)
  unsteady.steady=0
  play(DEFAULT)(unsteady,live(),dt,out)
  assert.equal(out["shoal.breath"].source,null)
})

test("ten seconds of live fallback, calm, and legacy leave all six additions exactly at rest",()=>{
  assert.deepEqual(DEFAULT.filter(row=>!keys.includes(row.drive)),CALM)
  assert.equal(patchFor("calm"),CALM)
  assert.ok(UNISON.every(row=>!keys.includes(row.drive)))
  const resolve=reader(sheet()),second=reader(sheet(180,3,182)),r=blankReading()
  const sourceSets=[[DEFAULT,false],[CALM,true],[LEGACY,true]]
  const rest=observe(blank())
  for(const [table,prepared] of sourceSets){
    const run=play(table),out=blank(),fallback=createFrame()
    for(let i=0;i<720;i++){
      const song=i<430?"a":"b", time=i===280?18:i<430?i*dt:i*dt-5
      const f=fallback(song,time,dt,true,false,{kick:0,low:0,pres:0,air:0},{kick:0,beat:false})
      run(prepared?(song==="a"?resolve:second)(time*1000,r):null,f,dt,out)
      assert.deepEqual(observe(out),rest)
    }
  }
})

test("seek, song change, pause and reduced motion cannot leak the preceding song's drives",()=>{
  const a=reader(sheet()),b=reader(sheet(180,3,183)),r=blankReading(),out=blank(),run=play(DEFAULT)
  const clean=(read,t)=>{const f=blank();play(DEFAULT)(read(t),live(),dt,f);return observe(f)}
  for(let i=0;i<750;i++)run(a(i*1000*dt,r),live(),dt,out)
  run(a(27000,r),live({reset:true}),dt,out)
  assert.deepEqual(observe(out),clean(a,27000))
  run(b(8800,r),live({reset:true}),dt,out)
  assert.deepEqual(observe(out),clean(b,8800))
  const saved=observe(out)
  assert.equal(saved["shoal.breath"].source,"cycle");assert.ok(saved["shoal.breath"].phase>0)
  assert.ok(saved["motes.stir"].value>0 && saved["lead.height"].value>0)
  for(let i=0;i<60;i++)run(null,live({playing:false}),dt,out)
  assert.deepEqual(observe(out),saved)
  run(b(8800,r),live({playing:false,reduced:true}),dt,out)
  assert.deepEqual(observe(out),observe(blank()))
  run(null,live({playing:false,reset:true}),dt,out)
  assert.deepEqual(observe(out),observe(blank()))
})

test("the lead's offset is small, only changes the guided target, and does not fight the hand",()=>{
  const hands={axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1}
  const make=()=>createPilot(math,{guide:(p,out)=>out.set(p.x,p.y,p.z-9),contact:()=>0})
  const a=make(),b=make(),up={known:true,value:1},missing={known:false,value:0}
  a.step(0,dt,0,hands,false,undefined,up)
  b.step(0,dt,0,hands,false,undefined,missing)
  assert.ok(a.velocity.y>0 && a.velocity.y<.035)
  assert.equal(b.velocity.y,0)
  const aim=make(),baseline=make()
  for(let i=0;i<730;i++){
    // Include steering without an axis: this is the hold-and-steer path.
    hands.axis.set(i<3?0:1,0,0)
    aim.step(i*dt,dt,0,hands,true,undefined,up)
    baseline.step(i*dt,dt,0,hands,true)
    assert.deepEqual(aim.snapshot(),baseline.snapshot())
  }
})

test("the guide keeps the fading centered offset after its register becomes unknown",()=>{
  const command={axis:new Vector3(),aim:new Quaternion(),sprint:false,thrust:1,radius:1}
  const make=()=>createPilot(math,{guide:(p,out)=>out.set(p.x,p.y,p.z-9),contact:()=>0})
  const fading=make(), equivalent=make()
  fading.step(0,dt,0,command,false,undefined,{known:false,value:.45,weight:.5})
  equivalent.step(0,dt,0,command,false,undefined,{known:true,value:.7})
  assert.ok(fading.velocity.y>0,"the guide does not snap to neutral")
  assert.ok(Math.abs(fading.velocity.y-equivalent.velocity.y)<1e-12)
})
