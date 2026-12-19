import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import test from "node:test"
import {DEFAULT,CALM,BUSY,LEGACY,UNISON,blank,carryLandmark,play} from "../../runtime/world/core/patch.mjs"
import {reader,voiceReader} from "../../runtime/world/core/reading.mjs"
import {cast} from "../../runtime/world/core/cast.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const variants={default:DEFAULT,calm:CALM,busy:BUSY,legacy:LEGACY,unison:UNISON}
const want={
  "default": "9e613003ff9936f2ab69a11e97593616707d17474b782698d51a0f9987cbf01d",
  "calm": "2fbc80421000b1b2d0118f4d72651d606b30be5533e519726509348a9e768911",
  "busy": "ed18aa2b08306c573c3bdb58d1f29983633295c0a89fb4c316265aa9b43af776",
  "legacy": "bfa0203a4ddfb73b725dfe4970eaaab2b0c62b3498dcd2c60235962b97f1f9f2",
  "unison": "ba14a0011d917d32587cde1aee3e596e585ba8f9d9a72a010611830fdf3ff24c"
}
const dt=1/60, duration=26000
const lyric=[{start:.8,end:3.4,measured:true},{start:3.6,end:5.4,measured:false},
  {start:7.3,end:10,measured:true},{start:15,end:18.3,measured:true}]
const sections=[{kind:"verse",start:0,end:.27,lift:.2},{kind:"refrain",start:.27,end:.63,lift:.9},
  {kind:"verse",start:.63,end:1,lift:.4}]
const beats=Array.from({length:28},(_,i)=>500*i)
const bars=beats.filter((_,i)=>i%4===0).map((_,i)=>i*4)
const first=score("played",duration,[{atMs:7600,strength:.85}],undefined,{pulse:{beats,bars}})
const second=score("unplayed",duration,[{atMs:2000,strength:.62}])
const fixtures=[first,second].map(sheet=>({read:reader(sheet),cast:cast(sheet,lyric,sections),voice:voiceReader(lyric)}))
const hole=(_k,v)=>v===Infinity?"inf":v===-Infinity?"-inf":typeof v==="number"&&Object.is(v,-0)?"-0":v===undefined?"undefined":v
function at(i){
  if(i<520)return [0,i*dt]
  if(i<750)return [0,2.4+(i-520)*dt]
  if(i<970)return [0,13.8+(i-750)*dt]
  return [1,1.3+(i-970)*dt]
}
function tape(name,patch){
  const hash=createHash("sha256")
  let step=play(patch),frame=blank()
  const has=new Set()
  for(let i=0;i<1550;i++){
    const [song,time]=at(i), f=fixtures[song], reset=[0,520,750,970].includes(i)
    const playing=i<1108||i>=1165, reduced=i>=1165&&i<1228
    const phase=i%24, pulse=.5+.5*Math.sin(phase/24*Math.PI*2)
    const live={time,reset,playing,reduced,count:Math.floor(i/24),beat:phase===0,
      bass:.14+(i%31)/40,mid:.1+(i%33)/42,air:.1+(i%27)/36,energy:.18+(i%37)/52,
      kick:pulse,pulse,accent:pulse,level:.3,relay:i%317===0,relayCount:Math.floor(i/317),snare:pulse*.3,swell:pulse*.4}
    const cue={gather:.2,release:phase/25,hush:i%51/58,peak:i>=460&&i<=495?.96:.11}
    const ms=Math.round(time*1000), read=playing&&!reduced?f.read(ms):null
    const voice=playing&&!reduced?f.voice(time):null, company=playing&&!reduced?f.cast(ms,read):null
    if(read?.tap)has.add("beat")
    if(read&&!read.tap)has.add("unplayed")
    if(company?.leadEvent)has.add("lead")
    if(voice)has.add("measured")
    if(time>3.6&&time<5.4&&!voice)has.add("unmeasured")
    if(company?.place)has.add("section")
    if(i===310||i===1020){
      const next=blank()
      for(const id of Object.keys(next))if(typeof next[id].sample==="function")carryLandmark(name,next[id],frame[id])
      step=play(patch);frame=next
    }
    step(read,live,dt,frame,cue,voice,company)
    const snapshot=Object.entries(frame).filter(([id])=>!["company.rise","company.heartbeat","company.drive","company.tone","water.arrival","water.draw","water.register"].includes(id)).map(([id,v])=>[id,{...v},
      [v.eventCount,v.eventAge,v.eventStrength,v.gain,v.weight],typeof v.sample==="function"?{...v.sample(time)}:null])
    hash.update(JSON.stringify(snapshot,hole)+"\n")
  }
  assert.deepEqual([...has].sort(),["beat","lead","measured","section","unmeasured","unplayed"])
  return hash.digest("hex")
}
for(const [name,variant] of Object.entries(variants)){
  test(name+" preserves all drive frames, including hidden observations",()=>{
    assert.equal(tape(name,variant),want[name])
  })
}
