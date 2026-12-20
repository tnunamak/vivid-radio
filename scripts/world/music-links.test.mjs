import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"
import {blank as blankReading,voiceReader} from "../../runtime/world/core/reading.mjs"
import {blank,check,DRIVES,PATCHES,SOURCES,VOCAL_ENTRANCE,play} from "../../runtime/world/core/patch.mjs"
import {heardDelay} from "../../runtime/world/core/heard.mjs"

const line=(start,end,measured=true)=>({start,end,measured,text:"fixture"})
const half=[line(1,2),line(2.8,3.4),line(4,5,false),line(6,6.08),line(8,9,false)]
const step=1/60, near=(got,want)=>assert.ok(Math.abs(got-want)<1e-8,`${got} != ${want}`)
const live=(time,more={})=>({time,count:0,beat:false,pulse:0,accent:0,kick:0,reset:false,bass:.28,mid:.39,air:.2,energy:.4,playing:true,...more})

test("measured voice eases at the edges and refuses adjacent unmeasured gaps",()=>{
  const at=voiceReader(half)
  for(const t of [0,.999,3.4,3.99,4.1,5.9,6.08,7,8,9,Infinity])assert.equal(at(t),null,`unknown at ${t}`)
  const first=at(1)
  assert.equal(first.level,0);near(first.line.since,0);near(first.line.until,1.8)
  assert.equal(first.line.count,1);assert.equal(first.line.last,1)
  near(at(1.03).level,.5);near(at(1.06).level,1);near(at(1.93).level,.5)
  const gap=at(2.4)
  assert.equal(gap.level,0,"silence known only between consecutive measured lines")
  near(gap.line.since,1.4);near(gap.line.until,.4)
  assert.equal(at(2.8).line.count,2)
  assert.equal(at(6).line.until,Infinity)
  near(at(6.024).level,1)
  assert.equal(at(1.4),first,"the buffer is reused; looking backwards does not change the answer")
  assert.equal(at(1.4).line.count,1)
  assert.equal(voiceReader([line(5,6),line(1,2)])(1.5),null,"cannot pretend contradictory times are measured")
})

test("only default and calm bind the measured voice to all three bodies, with live fallback",()=>{
  const at=voiceReader(half)
  const ids=["anemone.voice","choir.voice","bloom.vocalIntake"]
  for(const key of ["default","calm","busy","unison","legacy"]){
    const owns=key==="default"||key==="calm", out=blank(), tick=play(PATCHES[key])
    for(const id of ids)assert.deepEqual(PATCHES[key].find(r=>r.drive===id).from,owns?["voice","live.mid"]:["live.mid"])
    tick(null,live(1.5),step,out,null,at(1.5))
    for(const id of ids){
      assert.equal(out[id].source,owns?"voice":"live.mid")
      assert.equal(out[id].value,owns?1:.39)
    }
    tick(null,live(5,{reset:true}),step,out,null,at(5))
    for(const id of ids){assert.equal(out[id].source,"live.mid");assert.equal(out[id].value,.39)}
  }
})

test("colour rejects accents and events while a motion pulse cannot fake timing from mood",()=>{
  assert.ok(Object.values(DRIVES).every(drive=>["motion","colour"].includes(drive.channel)))
  for(const from of ["tap","live.beat","live.accent","live.wakeAccent","live.kick","live.snare","live.swell","cue.release"]){
    assert.throws(()=>check([{drive:"weather.color",from:[from]}]),/Colour drive/)
    if(from!=="live.snare")assert.throws(()=>check([{drive:"migration.glowAccent",from:[from]}]),/Colour drive/)
  }
  assert.throws(()=>check([{drive:"jellyfish.bellBeat",from:["live.slow","level"]}]),/Motion pulse/)
  assert.deepEqual(check([{drive:"migration.glowAccent",from:["mid","live.snare"],decay:10}])[0].from,["mid","live.snare"])
  assert.equal(check([{drive:"weather.color",from:["live.mid","level"]}]).length,1)
})

test("every source feeds an exported table, and the entrance study plays its authored cues",()=>{
  const covered=new Set([...Object.values(PATCHES),VOCAL_ENTRANCE].flatMap(rows=>rows.flatMap(row=>row.from)))
  assert.deepEqual(Object.keys(SOURCES).filter(id=>!covered.has(id)),[])
  const cue={gather:.3,release:.4,hush:0,peak:.6}, read=blankReading(), at=voiceReader(half), tune=play(VOCAL_ENTRANCE), out=blank()
  Object.assign(read.lift,{since:0,until:8,count:1,last:.8})
  tune(read,live(1),step,out,cue,at(1))
  assert.equal(out.front.source,"lift");near(out.front.strength,.8)
  assert.equal(out["anemone.voice"].source,"voice.line");near(out["anemone.voice"].value,1)
  near(out["chase.framing"].value,.3);near(out["voyage.outpostCharge"].value,.6)
  tune(read,live(1.25),step,out,cue,at(1.25))
  near(out["anemone.voice"].value,Math.exp(-1))
})

const runtime=vm.createContext({})
for(const file of ["world-clock","swimmers"])vm.runInContext(readFileSync(`public/${file}.js`,"utf8"),runtime)
test("a fully ducked relay cannot start and an ongoing call fades rather than pops",()=>{
  const zero={x:0,y:0,z:0}
  const simulate=(startDuck,afterDuck)=>{
    const swimmers=runtime.createSwimmers(1);swimmers.spawn(0,zero,1)
    const relay={drive:"swimmers.relay",from:["live.drop"],duck:1}
    const out=blank(), tick=play([relay,{drive:"rest.duck",from:["cue.hush"]}])
    const glow=[],age=[]
    for(let i=0;i<40;i++){
      const t=i*step, hush=i<20?startDuck:afterDuck
      tick(null,live(t,{relay:i===0,relayCount:1}),step,out,{gather:0,release:0,peak:0,hush})
      swimmers.step(zero,zero,t,step,{drives:out},()=>.5)
      glow.push(swimmers.body(0).glow);age.push(swimmers.body(0).age)
    }
    return {glow,age}
  }
  const dry=simulate(0,0), withheld=simulate(1,0), fade=simulate(0,1)
  assert.equal(dry.age[0],0)
  assert.ok(withheld.age.every(x=>x===5),"identical fully ducked onset never starts, including after unduck")
  near(fade.glow[19],dry.glow[19])
  const gain=i=>fade.glow[i]/dry.glow[i]
  assert.ok(gain(20)>.85&&gain(20)<1)
  assert.ok(gain(30)<.4&&gain(30)>0)
})

test("the world clock follows local output delay but not a recorded or remote speaker clock",()=>{
  const clock=runtime.createWorldClock(), local={baseLatency:.02,outputLatency:.17}
  const position=(recorded,playing=true)=>clock.audioTime(2,recorded,playing,1,0,step)
  clock.observeOutput(heardDelay,null,16,false)
  near(position(),2)
  clock.observeOutput(heardDelay,local,16,false)
  near(position(),2-heardDelay(0,.02,.17,.016))
  for(let i=0;i<128;i++)clock.observeOutput(heardDelay,local,16,false)
  assert.ok(position()>1.849&&position()<1.851)
  near(position(1.2345),1.2345);near(position(undefined,false),position())
  assert.ok(clock.audioTime(2,undefined,true,4,0,step)<position())
  near(clock.audioTime(.05,undefined,true,1,0,step),0)
  clock.observeOutput(heardDelay,local,16,true)
  near(position(),2)
  clock.observeOutput(heardDelay,local,16,false)
  clock.observeOutput(heardDelay,{baseLatency:.2},16,false)
  near(position(),2)
  clock.observeOutput(heardDelay,local,16,false)
  clock.reset()
  near(position(),2)
})

test("the page and cached shell serve the same clock and relay, and the cue reads that clock",()=>{
  const html=readFileSync("public/index.html","utf8"), sw=readFileSync("public/sw.js","utf8")
  const world=readFileSync("public/world.js","utf8")
  for(const file of ["world","world-clock","swimmers","voyage"]){
    const address=html.match(new RegExp(`/${file}\\.js\\?v=\\d+`))?.[0]
    assert.ok(address,file)
    assert.ok(sw.includes(`"${address}"`),file)
  }
  // Output latency comes from a film graph or the game's silent probe; the music is never routed for it.
  assert.match(html,/get audioContext\(\) \{ return audioContext \|\| latencyProbe; \},\s*remotePlayback/)
  assert.match(world,/clock\.observeOutput\(heardFilter,player\.audioContext,playing\?elapsed:0,!!host\.input\|\|!!player\.remotePlayback/)
  assert.match(world,/const scoreTime=clock\.audioTime\(a,recorded\?\.time,playing,steps,i,dt\)/)
  for(const call of ["live?.reading(recording,scoreTime","live?.sample(sounding,scoreTime","voiceAt?.(scoreTime)","scene,tier,time:scoreTime"]){
    assert.ok(world.includes(call),call)
  }
  assert.match(world,/Math\.sin\(Math\.PI\*\(a-sung\.start\)\/\(sung\.end-sung\.start\)\)/,"keep the existing voyage highlight")
})
