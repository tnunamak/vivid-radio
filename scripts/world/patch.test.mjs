import assert from "node:assert/strict"
import test from "node:test"
import {DRIVES,REST,BUSY,CALM,DEFAULT,LEGACY,SEA,UNISON,blank,carryLandmark,check,patchFor,play} from "../../runtime/world/core/patch.mjs"
import {blank as blankReading,reader} from "../../runtime/world/core/reading.mjs"
import {score} from "../../runtime/world/core/score.mjs"

const good=SEA[0]
const edit=(props={})=>({...good,...props})
test("validate replayable patch data strictly by the published drive",()=>{
  assert.deepEqual(check(JSON.parse(JSON.stringify(SEA)),DRIVES),SEA)
  assert.deepEqual(check(JSON.parse(JSON.stringify(UNISON)),DRIVES),UNISON)
  assert.deepEqual(check([]),[])
  for(const patch of [
    null,{},[edit({drive:"flap"})],[edit({kind:"cycle"})],[good,good],
    [edit({from:["tap"]})],[edit({shape:"pulse"})],[edit({sizes:[]})],
    [edit({sizes:["tap","tap"]})],[edit({sizes:["half-bar"]})],
    [edit({spread:"random"})],[edit({land:-.001})],[edit({land:1.001})],[edit({land:NaN})],
    [edit({pull:0})],[edit({pull:Infinity})],[edit({pull:61})],
    [Object.create(good)],[{...good,get land(){throw Error("Must never evaluate getters")}}],
  ]) assert.throws(()=>check(patch),RangeError)
  assert.throws(()=>check([good],{stroke:{kind:"scalar",rest:0}}),RangeError)
  const changed=edit({sizes:["tap"]})
  const step=play([changed])
  changed.sizes.push("bar")
  assert.equal(step(song(120,4)(1000),null,1,blank()).stroke.count,1)
})
const makePulse=(bpm,meter)=>({beats:Array.from({length:120},(_,i)=>Math.round(i*60000/bpm)),bars:Array.from({length:120/meter},(_,i)=>i*meter)})
const song=(bpm,meter,pulse=makePulse(bpm,meter))=>reader(score("fixture",120000,[],undefined,{pulse}))
const cycle=(out,id)=>out.stroke.cycles.slice(0,out.stroke.count).find(c=>c.id===id)
const circular=(a,b)=>Math.min(Math.abs(a-b),1-Math.abs(a-b))
const within=(got,want,eps=.001)=>assert.ok(Math.abs(got-want)<eps,got+" not near "+want)
test("aligned phases are continuous across a beat and a bar in four, three and six",()=>{
  const readOut=blankReading(),out=blank(),step=play(SEA)
  for(const meter of [4,3,6]){
    const at=song(120,meter)
    const songAt=ms=>step(at(ms,readOut),null,1/60,out)
    const compare=(event,eventKind)=>{
      songAt(event-.125)
      const before=out.stroke.cycles.slice(0,out.stroke.count).map(c=>[c.id,c.phase])
      songAt(event+.125)
      for(const [id,phase] of before)
        assert.ok(circular(phase,cycle(out,id).phase)<.001,meter+" "+eventKind+" discontinuity in "+id)
    }
    compare(meter*500+500,"beat")
    compare(meter*500,"bar")
    songAt(meter*500)
    assert.equal(cycle(out,"bar").phase,0)
    assert.equal(cycle(out,"bar").taps,meter)
    assert.equal(cycle(out,"two-bars").phase,.5)
    compare(meter*1000,"two bars")
    songAt(meter*1000)
    assert.equal(cycle(out,"two-bars").phase,0)
    if(meter===4){
      assert.equal(cycle(out,"two-taps").phase,0)
      songAt(meter*1000+500)
      assert.equal(cycle(out,"two-taps").phase,.5)
    }else assert.equal(cycle(out,"two-taps"),undefined)
  }
})

test("cycle phases stay continuous at pickup downbeats and when the last tracked bar ends",()=>{
  const step=play(SEA),out=blank(),buffer=blankReading()
  for(const bpm of [120,180])for(const meter of [4,3,6])for(const pickup of [1,2,3]){
    const beats=Array.from({length:48},(_,i)=>Math.round(i*60000/bpm))
    const bars=Array.from({length:4},(_,i)=>pickup+i*meter)
    const at=song(bpm,meter,{beats,bars})
    for(const event of [bars[0],bars.at(-1),bars.at(-1)+meter,bars.at(-1)+2*meter]){
      const before=step(at(beats[event]-.01,buffer),null,1/60,out).stroke
      const phases=before.cycles.slice(0,before.count).map(c=>[c.id,c.phase])
      const after=step(at(beats[event]+.01,buffer),null,1/60,out)
      assert.equal(phases.length,after.stroke.count,"same cycles across the downbeat")
      for(const [id,phase] of phases)
        assert.ok(circular(phase,cycle(after,id).phase)<.001,`discontinuous ${id}: ${bpm}/${meter} pickup ${pickup} event ${event}`)
    }
  }
})

test("timing follows the prepared thinned tap rather than raw beat; no meter adds no cycles",()=>{
  const pulse=makePulse(180,4),at=song(180,4,pulse),out=blank(),step=play(SEA)
  step(at(pulse.beats[5]),null,1/60,out)
  within(cycle(out,"tap").phase,.5)
  within(cycle(out,"tap").period,2/3)
  within(cycle(out,"bar").phase,.25)
  assert.equal(cycle(out,"bar").taps,2)
  step(at(pulse.beats[6]),null,1/60,out)
  assert.equal(cycle(out,"tap").phase,0)
  assert.equal(cycle(out,"bar").phase,.5)
  assert.equal(cycle(out,"two-taps").phase,.5)
  step(at(pulse.beats[118]),null,1/60,out)
  within(cycle(out,"tap").period,2/3,.003)
  assert.equal(cycle(out,"bar").taps,2)
  step(song(180,4,{...pulse,bars:[]})(4000),null,1/60,out)
  assert.equal(out.stroke.count,1)
  assert.equal(cycle(out,"tap").taps,1)
})

test("lock eases; a missing reading, missing tap, or unsteady grid immediately gives free motion",()=>{
  const step=play(SEA),out=blank(),at=song(120,4)
  const on=at(4000)
  assert.equal(on.steady,1)
  step(on,null,1/60,out)
  assert.ok(0<out.stroke.lock&&out.stroke.lock<1)
  for(let i=0;i<120;i++)step(on,null,1/60,out)
  assert.ok(out.stroke.lock>.9999)
  for(const absent of [null,reader(score("none",5000,[]))(4000),{...on,steady:0}]){
    step(on,null,1/60,out)
    assert.ok(out.stroke.lock>0)
    step(absent,null,1/60,out)
    assert.equal(out.stroke.lock,REST.stroke.lock)
  }
  step(on,null,1/60,out)
  assert.equal(play([])(on,null,1/60,out).stroke.lock,0)
})

test("steps reuse the frame, bank and slots even across nulls, meter changes and backward playback",()=>{
  const step=play(UNISON),out=blank(),bank=out.stroke.cycles,slots=bank.slice(),stroke=out.stroke
  const at=song(120,6),at2=song(120,4)
  for(let i=0;i<1000;i++){
    const reading=i%3===0?null:(i%3===1?at:at2)(8000-i)
    assert.equal(step(reading,null,1/60,out),out)
    assert.equal(out.stroke,stroke)
    assert.equal(out.stroke.cycles,bank)
    for(let j=0;j<slots.length;j++)assert.equal(bank[j],slots[j])
    assert.equal(out.stroke.spread,"unison")
  }
})

const live=(overrides={})=>({beat:false,count:0,reset:false,pulse:.32,accent:.17,kick:.4,bass:.22,mid:.3,air:.31,energy:.4,...overrides})
const near=(since,until,count)=>({since,until,count,phase:0})
const hits=(since,until,count,last=.7)=>({...near(since/1000,until/1000,count),last,next:0})
const named=["palace","orrery","arbor","cetacean","pollinator"]

test("both shipped looks are replayable and extension to a new drive does not change play",()=>{
  assert.deepEqual(check(JSON.parse(JSON.stringify(DEFAULT))),DEFAULT)
  assert.deepEqual(check(JSON.parse(JSON.stringify(LEGACY))),LEGACY)
  assert.equal(patchFor("not-a-table"),DEFAULT)
  assert.equal(patchFor("legacy"),LEGACY)
  assert.equal(patchFor("unison"),UNISON)
  const custom={...DRIVES,echo:{kind:"event",rest:0},glow:{kind:"level",rest:.2},sweep:{kind:"cycle",rest:0}}
  const rows=[{drive:"echo",from:["mid","live.beat"]},{drive:"glow",from:["register.slow","live.air"]},{...good,drive:"sweep"}]
  const out=blank(custom), step=play(rows,custom)
  const reading=song(120,4)(1000)
  Object.assign(reading,{mid:hits(20,200,2),slowRegister:.42})
  step(reading,live(),1/60,out)
  assert.deepEqual(out.echo,{source:"mid",since:20,until:200,count:2,fresh:false,strength:.7})
  assert.equal(out.glow.value,.42)
  assert.ok(out.sweep.count>0)
  assert.equal(out.stroke.count,0,"omitted drives stay at rest")
  for(const row of [
    {drive:"echo",from:[]},{drive:"echo",from:["mid","mid"]},{drive:"echo",from:["unknown"]},
    {drive:"echo",from:["bass"]},{drive:"echo",from:["mid"],ease:1},
    {drive:"glow",from:["register.slow","low"]},{drive:"glow",from:["live.bass"],value:NaN},
    {drive:"echo",from:["mid",["low"]]},
    {drive:"echo",from:Object.assign(["mid"],{extra:true})},
  ])assert.throws(()=>check([row],custom),RangeError)
})

test("busy prepared event counts, source switching, lost grids and seeks use the stated fallback",()=>{
  const out=blank(), step=play(BUSY)
  const frame=live({beat:true,count:1}), sTo=song(120,4)
  step(null,frame,1/60,out)
  assert.equal(out.front.source,"live.beat")
  assert.equal(out.front.fresh,true,"initial no-score live input keeps the old edge")
  assert.equal(out.front.strength,frame.accent)
  assert.equal(out.palace.source,"live.pulse")
  assert.equal(out.palace.strength,frame.pulse)
  const reading=song(120,4)(1950)
  reading.low=hits(5,30,3)
  step(reading,frame,1/60,out)
  assert.equal(out.front.source,"tap")
  assert.equal(out.front.fresh,false)
  const later=song(120,4)(2020)
  later.low=hits(20,100,4)
  step(later,frame,1/60,out)
  assert.equal(out.front.since,20)
  assert.equal(out.front.fresh,true)
  for(const key of named){
    assert.equal(out[key].source,"bar")
    assert.equal(out[key].fresh,true)
    assert.equal(out[key].since,20)
  }
  step(later,frame,1/60,out)
  assert.equal(out.front.fresh,false)
  step({...later,steady:0},frame,1/60,out)
  assert.deepEqual(out.front,{source:"low",since:20,until:100,count:4,fresh:false,strength:.7})
  step({...later,steady:0,low:hits(10,100,5)},frame,1/60,out)
  assert.equal(out.front.fresh,true)
  step(null,frame,1/60,out)
  assert.equal(out.front.fresh,false,"returning to live within the same song must not emit an old edge")
  step(later,frame,1/60,out)
  step(sTo(200),live({reset:true}),1/60,out)
  assert.equal(out.front.fresh,false)
  step(sTo(9600),live({reset:true}),1/60,out)
  assert.equal(out.front.fresh,false)
  step(sTo(10500),live(),1/60,out)
  assert.equal(out.front.fresh,true,"only one observation can be fresh between reported counts")
})

test("a level eases across source changes, but legacy passes every filtered band unchanged",()=>{
  const out=blank(),step=play(DEFAULT),old=blank(),legacy=play(LEGACY),sample=song(120,4)(1000)
  step(null,live(),1/60,out)
  assert.equal(out.pace.value,.22)
  sample.bass=.88
  step(sample,live(),1/60,out)
  assert.equal(out.pace.source,"bass")
  within(out.pace.value,.22+(.88-.22)*(1/15),1e-9)
  step(sample,live(),1/60,out)
  assert.ok(out.pace.value>.22&&out.pace.value<.88)
  for(let i=0;i<300;i++)step(sample,live(),1/60,out)
  assert.equal(out.pace.value,.88)
  step(null,live(),1/60,out)
  assert.equal(out.pace.source,"live.bass")
  within(out.pace.value,.88+(.22-.88)*(1/15),1e-9)
  step(null,live(),1/60,out)
  assert.ok(out.pace.value>.22&&out.pace.value<.88)
  for(let tick=0;tick<600;tick++){
    const bass=(1+Math.cos(tick*.31))*.24
    legacy(sample,live({bass,reset:tick===240||tick===400}),1/60,old)
    assert.equal(old.pace.value,bass)
    assert.equal(old.stroke.lock,0)
  }
})

test("all drive objects are reused across live, prepared, absent, seek and source switches",()=>{
  const out=blank(),step=play(DEFAULT),held=Object.entries(out),readerOut=blankReading()
  const at=song(120,4)
  for(let i=0;i<1000;i++){
    step(i%3?at(9000-i,readerOut):null,live({count:i,reset:i%7===0}),1/60,out)
    for(const [id,slot] of held) assert.equal(out[id],slot)
  }
})

test("each shipped patch names only its chosen meanings and rests omitted ones",()=>{
  const newAccents=["jellyfish.bellBeat","migration.glowAccent","voyage.wakeAccent","voyage.wakeKick"]
  const additions=["lead.height","motes.stir","shoal.breath"]
  const extended=["migration.spacing","rest.duck","company.presence","place.turn","company.rise","company.heartbeat","company.drive","company.tone","soloist.arrive","soloist.swell"]
  const water=["water.arrival","water.draw","water.register"]
  const omissions=new Map([[DEFAULT,newAccents],[CALM,[...newAccents,...additions,...water]],
    [BUSY,["migration.spacing",...water]],[UNISON,[...additions,...extended,...water]],[LEGACY,["stroke",...additions,...extended,...water]]])
  for(const [table,missing] of omissions){
    const expected=Object.keys(DRIVES).filter(name=>!missing.includes(name)).sort()
    assert.deepEqual(table.map(row=>row.drive).sort(),expected)
  }
  // The cast has already smoothed what it says of the whole song, so those hold through a pause.
  assert.deepEqual(Object.keys(DRIVES).filter(name=>DRIVES[name].direct).sort(),
    [...additions,"migration.spacing","company.presence","company.drive","company.tone","water.draw","water.register"].sort())
})

test("only a bounded positive row decay permits event to level, never other conversions",()=>{
  const row={drive:"chase.framing",from:["low","live.energy"]}
  for(const decay of [undefined,0,-1,Infinity,NaN,61,"7"])
    assert.throws(()=>check([{...row,decay}]),/decay/)
  assert.throws(()=>check([row]),/decay/)
  assert.throws(()=>check([{...row,from:["live.energy"],decay:7}]),/decay/)
  assert.throws(()=>check([{drive:"front",from:["bass"],decay:7}]),/kind/)
  assert.throws(()=>check([{drive:"front",from:["tap"],decay:7}]),/decay/)
  assert.throws(()=>check([{...good,decay:7}]),/fields/)
  assert.equal(check([{...row,decay:7}])[0].decay,7)
})

test("a prepared attack decays from its normalized strength at the audio playhead, including seeks",()=>{
  const hit=blankReading(),out=blank()
  const step=play([{drive:"jellyfish.bellBeat",from:["low","live.accent"],decay:7}])
  hit.low.until=.1
  step(hit,live(),1/60,out)
  assert.equal(out["jellyfish.bellBeat"].value,0,"before first hit")
  Object.assign(hit.low,{since:0,last:.42,count:1})
  step(hit,live(),1/60,out)
  assert.equal(out["jellyfish.bellBeat"].value,.42)
  hit.low.since=1/7
  step(hit,live(),1/60,out)
  within(out["jellyfish.bellBeat"].value,.42/Math.E,1e-9)
  hit.low.since=2
  step(hit,live({reset:true}),0,out)
  within(out["jellyfish.bellBeat"].value,.42*Math.exp(-14),1e-12)
  hit.low.since=0
  step(hit,live({reset:true}),0,out)
  assert.equal(out["jellyfish.bellBeat"].value,.42)
  step(null,live({accent:.91}),1/60,out)
  assert.equal(out["jellyfish.bellBeat"].source,"live.accent")
  within(out["jellyfish.bellBeat"].value,.42+(.91-.42)*(1/15),1e-9)
  step(null,live({accent:.91}),1/60,out)
  assert.ok(out["jellyfish.bellBeat"].value>.42&&out["jellyfish.bellBeat"].value<.91)
})

test("no live event can turn into a tick-aged level",()=>{
  for(const from of ["live.beat","live.pulse","live.drop"])
    assert.throws(()=>check([{drive:"jellyfish.bellBeat",from:[from],decay:5}]),/Live events cannot feed levels/)
})

test("warming up the score table continues the last boot signal without a new front or level jump",()=>{
  const fallback=blank(), legacy=play(LEGACY), current=blank(), next=play(DEFAULT)
  legacy(null,live({beat:false,accent:.2}),1/60,fallback)
  for(const name of Object.keys(current))if(name!=="stroke")Object.assign(current[name],fallback[name])
  const reading=song(120,4)(1000)
  reading.bass=.9
  next(reading,live({beat:true,accent:.7}),1/60,current)
  assert.equal(current.front.source,"bar")
  assert.equal(current.front.fresh,false)
  assert.equal(current.pace.source,"bass")
  assert.equal(current.pace.value,.22)
  next(reading,live(),1/60,current)
  assert.ok(current.pace.value>.22&&current.pace.value<.9)
})

test("direct links fade on availability, hold across pause, and release the last bar smoothly",()=>{
  const out=blank(),step=play(DEFAULT),r=song(120,4)(4000)
  r.stir=.8;r.slowRegister=.9
  step(null,live({playing:false}),.125,out)
  step(r,live({playing:false}),.125,out)
  assert.equal(out["motes.stir"].value,0)
  step(r,live(),.125,out)
  within(out["motes.stir"].value,.4)
  within(out["lead.height"].value-.5*out["lead.height"].weight,.2)
  within(out["shoal.breath"].lock,.5)
  step(r,live(),.125,out)
  within(out["shoal.breath"].lock,1)
  r.stir=.3
  step(r,live(),.01,out)
  assert.equal(out["motes.stir"].value,.3,"no second filter once fed")
  step(null,live(),.125,out)
  within(out["motes.stir"].value,.15)
  assert.equal(out["lead.height"].known,false)
  within(out["lead.height"].value-.5*out["lead.height"].weight,.2)
  within(out["shoal.breath"].lock,.5)
  assert.equal(out["shoal.breath"].cycles[0].id,"bar")
  assert.equal(out["shoal.breath"].count,1,"the previous bar still carries the release")
  step(null,live(),.125,out)
  assert.equal(out["shoal.breath"].lock,0)
  assert.equal(out["shoal.breath"].count,0)
})

test("even a direct live level rests under reduced motion; direct events are invalid",()=>{
  const drives={plain:{kind:"level",rest:.1,direct:true}}, out=blank(drives)
  const step=play([{drive:"plain",from:["live.bass"]}],drives)
  step(null,live({bass:.9}),.25,out)
  assert.deepEqual(out.plain,{source:"live.bass",value:.9,known:true})
  step(null,live({bass:.8,reduced:true,playing:false}),.125,out)
  assert.deepEqual(out.plain,{source:null,value:.1,known:false})
  assert.throws(()=>check([{drive:"plain",from:["tap"]}],{plain:{kind:"event",rest:0,direct:true}}),RangeError)
})

test("live and prepared events belong to their switching tick and their counts never rewind",()=>{
  const step=play(DEFAULT),out=blank()
  step(null,live({count:8,time:1}),.02,out)
  // This low hit replaces live fallback on the tick where its source first wins.
  const r=song(120,4)(1990)
  r.steady=0;r.low=hits(10,100,4)
  step(r,live({count:8,time:1.02}),.02,out)
  assert.equal(out.front.fresh,true)
  assert.equal(out.front.eventAge,10)
  const first=out.front.eventCount
  step(null,live({count:1,beat:true,reset:true,time:0}),.02,out)
  assert.equal(out.front.fresh,true)
  assert.equal(out.front.eventCount,first+1)
  step(null,live({count:1,beat:true,time:.02}),.02,out)
  assert.equal(out.front.fresh,false)
  assert.equal(out.front.eventCount,first+1)
  assert.equal(out.front.eventAge,20)
  step(null,live({count:1,playing:false,time:.02}),.02,out)
  assert.equal(out.front.eventAge,20)
  step(null,live({count:1,time:1.02}),.02,out)
  assert.equal(out.front.eventAge,1020,"dropped renders do not drop recording time")
})

test("switching between representations of the same onset does not ring twice",()=>{
  const step=play(DEFAULT),out=blank(),r=blankReading()
  step(null,live({beat:true,count:1,time:1}),.02,out)
  r.low=hits(20,100,1)
  step(r,live({count:1,time:1.02}),.02,out)
  assert.equal(out.front.source,"low")
  assert.equal(out.front.fresh,false)
  assert.equal(out.front.eventCount,1)
})

test("ordinary level morphs advance through flapping signals and reset on a source switch",()=>{
  const step=play(DEFAULT),out=blank(),r=song(120,4)(2000)
  r.bass=.88
  step(null,live(),.016,out)
  for(let i=0;i<120;i++)step(i%2?r:null,live(),.016,out)
  assert.ok(out.pace.value>.4&&out.pace.value<.7)
  step(null,live({reset:true,bass:.1}),.016,out)
  assert.equal(out.pace.value,.1)
})

test("a partial table rests missing drives, validates all declarations, and keeps the known bit",()=>{
  const drive={kind:"level",rest:.4}
  for(const bad of [null,{a:null},{a:{...drive,direct:"yes"}},{a:{...drive,extra:false}},
    {a:drive,b:{kind:"bogus",rest:.3}}])assert.throws(()=>check([],bad),RangeError)
  const drives={quiet:drive,unlisted:drive},out=blank(drives)
  const step=play([{drive:"quiet",from:["bass"]}],drives)
  step(null,live(),1,out)
  assert.deepEqual(out.quiet,{known:false,source:null,value:.4})
  const r=blankReading();r.bass=0
  step(r,live({reset:true}),1,out)
  assert.deepEqual(out.quiet,{known:true,source:"bass",value:0})
  assert.deepEqual(out.unlisted,{known:false,source:null,value:.4})
  assert.equal(patchFor("not-a-table"),DEFAULT)
})

test("bad event samples are discarded before they can feed edges or decays",()=>{
  const out=blank(),step=play([{drive:"front",from:["low","live.beat"]},
    {drive:"jellyfish.bellBeat",from:["low","live.accent"],decay:7}])
  for(const props of [{since:NaN},{since:-5},{until:-1},{last:NaN},{count:Infinity},{phase:NaN}]){
    const r=blankReading();r.low={...hits(100,200,1),...props}
    step(r,live({reset:true}),.02,out)
    assert.equal(out.front.source,"live.beat")
    assert.equal(out.front.fresh,false)
    assert.deepEqual(out["jellyfish.bellBeat"],{known:true,source:"live.accent",value:.17})
  }
})

test("lazy handoff copies sampled history, not the old drive or its projector",()=>{
  const old=blank(),next=blank(),incoming=blank(),legacy=play(JSON.parse(JSON.stringify(LEGACY))),modern=play(DEFAULT)
  legacy(null,live({pulse:.8,beat:true,count:1,time:1}),.02,old)
  assert.equal(old.arbor.sample(1).count,1)
  carryLandmark("legacy",next.arbor,old.arbor)
  legacy(null,live({pulse:.9,beat:true,count:2,time:1.02}),.02,next)
  assert.equal(next.arbor.sample(1.02).count,1)
  assert.notEqual(next.arbor.sample,old.arbor.sample)
  carryLandmark("default",incoming.arbor,old.arbor)
  assert.equal(incoming.arbor.sample(1.02).count,1)
  modern(null,live({pulse:.9,beat:true,count:2,time:1.02}),.02,incoming)
  assert.equal(incoming.arbor.sample(1.02).count,1,"where no bar exists, the new table does not invent another pulse")
})

test("a chase ends within a quarter second and another recording hands off the same prepared source",()=>{
  const out=blank(),step=play(DEFAULT)
  const mk=(id,k)=>reader(score(id,1000,[],[[20,0,0,0],[80,0,0,0]],{bands:[[k,k,k,k],[k,k,k,k]]}))
  const a=mk("a",70), b=mk("b",100)
  const r=a(500)
  step(null,live(),.02,out)
  for(let i=0;i<30;i++){
    r.kickLevel=i%2
    step(r,live(),.02,out)
    if(i>=12)within(out["weather.low"].value,.26+.67*r.kickLevel,1e-12)
  }
  const before=out["weather.low"].value
  const next=b(500);next.kickLevel=.2
  step(next,live({reset:true}),.02,out)
  assert.equal(out["weather.low"].source,"prepared.bass")
  assert.equal(out["weather.low"].value,before)
  step(next,live(),.25,out)
  within(out["weather.low"].value,.26+.67*.2,1e-12)
})
