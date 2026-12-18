import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"
import {reader,blank as blankReading,tapBeats} from "../../runtime/world/core/reading.mjs"
import {play,blank,SEA,UNISON,REST} from "../../runtime/world/core/patch.mjs"

const runtime=vm.createContext({window:{}})
for(const name of ["jellyfish","swimmers","shoal","world-clock"])
  vm.runInContext(readFileSync("public/"+name+".js","utf8"),runtime)
const {createSwimmers,createJellyfish,jellyStroke,createWorldClock,createMusicFrame}=runtime
const drawLanding=vm.runInContext("strokeLandingAngle(.28)",runtime)
const dt=1/60, turn=Math.PI*2, N=20, PILOT=7
const origin={x:0,y:0,z:0}, velocity={x:0,y:0,z:0}
const mid=i=>.45+.25*Math.sin(i*.05)
const radius=i=>.1+i*.09
const wrap=(x,p)=>x-p*Math.floor(.5+x/p)

function sheet(tempo,first=0) {
  const beats=Array.from({length:600},(_,i)=>first+Math.round(i*60000/tempo))
  return {recording:"1".repeat(64),durationMs:beats.at(-1)+100,lifts:[],
    pulse:{beats,bars:beats.flatMap((_,i)=>i%4===0?[i]:[])}}
}
function swimmers(size=radius,rider=PILOT) {
  const body=createSwimmers(N)
  for(let i=0;i<N;i++)body.spawn(i,{x:i,y:0,z:0},size(i))
  body.prepare(rider,{...origin},dt)
  return body
}

test("the lock's landing angle puts the actual drawing at peak contraction",()=>{
  const rig=createJellyfish(THREE,new THREE.Scene(),new THREE.Vector3(0,1,0),runtime.window.createTrail)(1,0xffffff,0xffffff,6,false)
  let core
  rig.group.traverse(o=>{if(o.material?.type==="MeshBasicMaterial")core=o})
  assert.ok(core)
  const draw=phase=>{
    rig.animate(0,dt,{phase,amp:1,vx:0,vy:0,vz:0,age:5,glow:0},{},
      {pressure:0,ripple:0,beatEnv:0,slowLevel:0,ready:false,reduced:false})
    return core.material.opacity
  }
  assert.ok(Math.abs(draw(drawLanding)-(.055+.14*.18+.1))<1e-10)
  assert.ok(draw(drawLanding)>draw(drawLanding-.12) && draw(drawLanding)>draw(drawLanding+.12))
})

test("steady sheets acquire lock and re-acquire after seek and recording change",t=>{
  for(const tempo of [60,120,180]){
    const body=swimmers(),out=blank(),reading=blankReading(), patch=play(SEA)
    const source=sheet(tempo), next=sheet(tempo,217), reads=[reader(source),reader(next)]
    const results=[], pilotBars=[]
    let i=0
    for(const [phase,start] of [0,27.343,7.277].entries()){
      const second=phase===2, read=reads[+second]
      const activeSheet=second?next:source
      const taps=tapBeats(activeSheet.pulse)
      const bars=activeSheet.pulse.bars.map(index=>activeSheet.pulse.beats[index])
      const nearest=(at,times)=>Math.min(...times.map(ms=>Math.abs(at-ms)))
      for(let frame=0;frame<=60*22;frame++,i++){
        const before=Array.from({length:N},(_,id)=>body.body(id).phase)
        const seconds=start+frame*dt, at=seconds*1000
        patch(read(at,reading),null,dt,out)
        body.step(origin,velocity,i*dt,dt,{mid:mid(i),recording:second?"replacement":"first",drives:out},jellyStroke)
        for(let id=0;id<N;id++){
          const b=body.body(id), old=before[id]
          const advance=b.phase-old, maxCorrection=Math.PI*(1-Math.exp(-out.stroke.pull*out.stroke.lock*dt))
          assert.ok(Number.isFinite(b.phase) && advance>=-maxCorrection-1e-9,"seek or handover must not snap a phase")
          if(frame<=180 || advance<=0)continue
          const peak=Math.ceil((old-drawLanding)/turn)*turn+drawLanding
          if(peak<old || peak>=b.phase)continue
          const peakMs=at-1000*dt*(b.phase-peak)/advance
          results.push({id,error:nearest(peakMs,taps)})
          if(b.id===PILOT && b.strokeCycle==="bar")pilotBars.push(nearest(peakMs,bars))
        }
      }
    }
    assert.equal(new Set(results.map(x=>x.id)).size,N)
    const errors=results.map(x=>x.error).sort((a,b)=>a-b)
    const worst=errors.at(-1)
    assert.ok(worst<25,`${tempo} BPM worst error ${worst.toFixed(3)} ms`)
    assert.ok(pilotBars.every(x=>x<25),"bar pilot must land on the first beat")
    if(tempo===120)assert.ok(pilotBars.length>0,"120 BPM exercises the bar pilot")
    t.diagnostic(`${tempo} BPM: n=${errors.length}, median ${errors[errors.length>>1].toFixed(3)} ms, worst ${worst.toFixed(3)} ms`)
  }
})

test("missing reading, missing pulse and unsteady music retain the old free phase bit for bit",()=>{
  const pulsed=sheet(120),buffer=blankReading()
  for(const scenario of ["missing","no pulse","unsteady"]){
    const body=swimmers(), predicted=Array.from({length:N},(_,id)=>body.body(id).phase)
    const out=blank(), patch=play(SEA)
    const read=scenario==="no pulse"?reader({...pulsed,pulse:undefined}):reader(pulsed)
    for(let i=0;i<600;i++){
      const r=scenario==="missing"?null:read(i*1000*dt,buffer)
      if(scenario==="unsteady")r.steady=0
      patch(r,null,dt,out)
      assert.equal(out.stroke.lock,0)
      const m=mid(i)
      body.step(origin,velocity,i*dt,dt,{mid:m,drives:out},jellyStroke)
      for(let id=0;id<N;id++){
        predicted[id]+=dt*(1.95+.41/(.3+radius(id)))*(1+.2*m)
        assert.equal(body.body(id).phase,predicted[id],scenario+" tick "+i+" swimmer "+id)
      }
    }
  }
})

test("canon phases cover the taps on a shared bar; unison and the pilot use zero offset",()=>{
  for(const patch of [SEA,UNISON]){
    const body=swimmers(()=>1),read=reader(sheet(120)),run=play(patch),out=blank(),buffer=blankReading()
    for(let i=0;i<=240;i++){
      run(read(i*1000*dt,buffer),null,dt,out)
      body.step(origin,velocity,i*dt,dt,{mid:0,recording:"song",drives:out},jellyStroke)
    }
    const slots=new Set()
    for(let id=0;id<N;id++){
      const b=body.body(id)
      assert.equal(b.strokeCycle,"bar")
      const delta=wrap(4*(b.phase-drawLanding)/turn,4)
      const slot=Math.round(delta)
      assert.ok(Math.abs(delta-slot)<1e-6)
      slots.add((slot+4)%4)
      if(id===PILOT)assert.equal((slot+4)%4,0)
    }
    assert.equal(slots.size,patch===SEA?4:1)
  }
})

test("cycle selection waits for tempo movement, keeps a margin, and resets on a recording change",()=>{
  const body=swimmers(()=>1)
  const drives={stroke:{lock:1,land:.28,pull:16,spread:"unison",count:2,tempo:100,cycles:[
    {id:"tap",phase:0,period:2,taps:1},{id:"bar",phase:0,period:4,taps:4}
  ]}}
  const step=(tempo,short,long,recording="a")=>{
    const {stroke}=drives
    stroke.tempo=tempo; stroke.cycles[0].period=short; stroke.cycles[1].period=long
    body.step(origin,velocity,0,dt,{mid:0,recording,drives},jellyStroke)
    return body.body(0).strokeCycle
  }
  assert.equal(step(100,2,4),"tap")
  assert.equal(step(108,1.85,3.4),"tap","a small tempo move cannot re-pick")
  assert.equal(step(111,1.85,3.4),"bar","a large move can re-pick")
  assert.equal(step(125,2,4),"bar","a close competitor cannot flip the choice")
  assert.equal(step(125,2,4,"b"),"tap","a new song picks anew even at the same tempo")
  assert.equal(step(113,1.85,3.4,"b"),"tap","less than ten percent slower must not re-pick")
  assert.equal(step(111,1.85,3.4,"b"),"bar","more than ten percent slower can re-pick")
})

test("catch-up readings are on separate audio times; pauses and recorded tape are not backdated",()=>{
  const {audioTime:stepAudioTime}=createWorldClock()
  for(const [i,expected] of [1.95,1.9666666667,1.9833333333,2].entries())
    assert.ok(Math.abs(stepAudioTime(2,undefined,true,4,i,dt)-expected)<1e-9)
  assert.equal(stepAudioTime(2,undefined,false,4,0,dt),2)
  assert.equal(stepAudioTime(2,1.2,true,4,0,dt),1.2)
  const sample=createMusicFrame()
  const bands={kick:0,low:0,pres:0,air:0}, hits={beat:false,kick:0,snare:0,shimmer:0,swell:0}
  assert.equal(sample("airing/a",2,dt,true,false,bands,hits,REST,"a").drives,REST)
})
