import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"
import sections from "../../public/section-timeline.js"
import {reader} from "../../runtime/world/core/reading.mjs"
import {blank,check,DEFAULT,DRIVES,LEGACY,SOURCES,UNISON,play} from "../../runtime/world/core/patch.mjs"
import {cast,fallsOf,heartbeatOf,risesOf} from "../../runtime/world/core/cast.mjs"
import {temper} from "../../runtime/world/core/temper.mjs"
import {performanceReport} from "./performance.mjs"

const durationMs=24000, recording="a".repeat(64)
const taps=Array.from({length:48},(_,i)=>i*500)
const hits=at=>({low:{at,strength:at.map(()=>255)},mid:{at:[],strength:[]}})
const input=(at=taps, raw=Array(48).fill(210))=>({version:1,recording,durationMs,lifts:[],
  arc:raw.map(x=>[x,1,1,1]),pulse:{beats:taps,bars:taps.flatMap((_,i)=>i%4===0?[i]:[])},hits:hits(at)})
const line=(start,end,text)=>({start,end,text,measured:true})
const live=(ms,reset=false)=>({time:ms/1000,playing:true,reset,beat:false,count:0,pulse:0,bass:.4,mid:.3,air:.2,energy:.4,kick:0,level:.25})
const bind=(sheet,timings,places)=>{
  const read=reader(sheet), observe=cast(sheet,timings,places)
  return t=>observe(t,read(t))
}
const existing=Object.keys(DRIVES).filter(id=>!["soloist.arrive","soloist.swell","company.presence","place.turn","company.rise","company.heartbeat","company.drive","company.tone","water.arrival","water.draw","water.register","pace"].includes(id))
test("old DEFAULT drives match the exact base across a played recording without a peak",()=>{
  const sheet=input(), read=reader(sheet), at=bind(sheet), out=blank(), step=play(DEFAULT)
  const hash=createHash("sha256")
  for(let i=0;i<1440;i++){
    const ms=i*1000/60, r=read(ms)
    step(r,live(ms),1/60,out,null,null,at(ms))
    hash.update(JSON.stringify(existing.map(id=>out[id])))
  }
  assert.equal(hash.digest("hex"),"e9e2c4be286dc6ad17c1f7a775fc7a54ce2178ff773fbd933a5661d4e6c69219")
})

// The pace of the journey left the old drives when it began to follow how full the song is. With and without that
// change the other old drives hash alike, to the value above.
test("the journey keeps the pace of how full the song is, and of the low end where the fullness is unknown",()=>{
  const sheet=input(), read=reader(sheet), at=bind(sheet), out=blank(), step=play(DEFAULT)
  for(let i=0;i<600;i++){const ms=i*1000/60;step(read(ms),live(ms),1/60,out,null,null,at(ms))}
  assert.equal(out.pace.source,"presence")
  assert.ok(Math.abs(out.pace.value-out["company.presence"].value)<.02,out.pace.value+" "+out["company.presence"].value)
  const bare=blank(), alone=play(DEFAULT)
  for(let i=0;i<600;i++){const ms=i*1000/60;alone(read(ms),live(ms),1/60,bare,null,null)}
  assert.ok(["bass","live.bass"].includes(bare.pace.source),String(bare.pace.source))
  // The low end trails a stop and comes back before the sound does: a journey that kept its pace raced on in silence.
  assert.equal(DEFAULT.find(row=>row.drive==="pace").from[0],"presence")
})

test("the singer, played pulse, free notes and silence lead only with evidence",()=>{
  const off=taps.map(x=>x+180)
  const at=bind(input([...taps.filter(x=>x<15000),...off.filter(x=>x>=15000&&x<20000)]),[line(2,4,"words"),line(5,7,"more")],[
    {kind:"verse",start:0,end:1/3,lift:0},{kind:"break",start:1/3,end:1,lift:-.08}
  ])
  assert.equal(at(4000).lead,"voice")
  assert.equal(at(8000).lead,"pulse")
  assert.equal(at(18000).lead,"line")
  assert.equal(at(22500).lead,null)
  assert.equal(at(22500).leadEvent,null)
  const moves=[]
  for(let t=0;t<24000;t+=250){const next=at(t).lead;if(next!==moves.at(-1)?.lead)moves.push({t,lead:next})}
  assert.deepEqual(moves.map(m=>m.lead),["voice","pulse","line",null])
  assert.equal(moves[1].t,8000)
  assert.ok(moves.slice(1).every((m,i)=>m.t-moves[i].t>=3000))
})

test("lyrics alone do not make the singer lead; a measured line does",()=>{
  const sheet=input(), words="[Verse]\na\nb\n[Chorus]\nc\nd"
  const unheard=[{text:"a",measured:false},{text:"b",measured:false},{text:"c",measured:false},{text:"d",measured:false}]
  const silent=bind(sheet,unheard,sections.sectionsOf(words,{timings:unheard,durationSec:24}))
  for(let ms=500;ms<24000;ms+=500)assert.notEqual(silent(ms).lead,"voice")
  assert.equal(silent(12000).lead,"pulse")
  const heard=[line(1,3,"a"),{text:"b",measured:false},{text:"c",measured:false},{text:"d",measured:false}]
  const places=sections.sectionsOf(words,{timings:heard,durationSec:24}), partly=bind(sheet,heard,places)
  assert.equal(partly(2000).lead,"voice")
  assert.equal(partly(places[1].start*24000+4000).lead,"pulse")
})

test("unknown lyric timing retains voice and falls through to the bar",()=>{
  const sheet=input(), timings=[line(1,3,"a"),{text:"unmeasured",measured:false},line(9,11,"b")]
  const bars=[0,2000,4000,6000,8000,10000]
  const places=sections.sectionsOf("[Verse]\na\nunmeasured\nb",{timings,durationSec:24,cues:{bars}})
  const at=bind(sheet,timings,places), unknown=at(6000), out=blank()
  assert.equal(unknown.lead,"voice")
  assert.equal(unknown.leadEvent,null)
  assert.equal(unknown.swell,null)
  play(DEFAULT)(reader(sheet)(6000),live(6000),1/60,out,null,null,unknown)
  assert.equal(out["soloist.arrive"].source,"bar")
  assert.equal(out["soloist.arrive"].part,"voice")
})

test("measured phrase swells before its line and a known long gap hands the lead off",()=>{
  const sheet=input(), timings=[line(2,5,"a"),line(15,17,"b")]
  const at=bind(sheet,timings,[{kind:"verse",start:0,end:1,lift:0}])
  assert.equal(at(1500).lead,"voice")
  assert.ok(at(1600).swell>at(1500).swell)
  assert.equal(at(3000).swell,1)
  assert.ok(at(5250).swell>0)
  assert.equal(at(5500).lead,"pulse")
  assert.equal(at(6000).swell,1,"after the phrase the pulse uses the song envelope")
  assert.equal(at(15000).lead,"voice")
  const only=bind(sheet,timings)
  assert.equal(only(1500).lead,"voice")
  assert.equal(only(8000).lead,"pulse")
})

test("presence is fixed in decibels within the song and eases onto silence",()=>{
  const width=255*18/45
  const quiet=bind(input(taps,Array(48).fill(0)))
  const at=bind(input(taps,[...Array(18).fill(90),...Array(18).fill(255),...Array(12).fill(0)]))
  const range=bind(input(taps,[...Array(24).fill(255-width),...Array(24).fill(255)]))
  assert.equal(quiet(1000).presence,0)
  assert.equal(bind(input())(10000).presence,1)
  assert.equal(range(3000).presence,0)
  assert.ok(range(23000).presence>.96)
  assert.equal(at(18100).presence,0)
  const narrow=bind(input(taps,[...Array(24).fill(245),...Array(24).fill(255)]))
  for(let t=0;t<24000;t+=50)assert.ok(narrow(t).presence>.88)
  // Away from a rise the level only eases: after the landing, onto silence, and through a fall.
  for(let t=9100;t<24000;t+=50)assert.ok(Math.abs(at(t).presence-at(t-50).presence)<=50/3000+1e-9)
  const fall=bind(input(taps,[...Array(24).fill(255),...Array(24).fill(120)]))
  for(let t=50;t<24000;t+=50)assert.ok(Math.abs(fall(t).presence-fall(t-50).presence)<=50/3000+1e-9)
  const none=input();delete none.arc
  assert.equal(bind(none)(500).presence,null)
  assert.equal(blank()["company.presence"].value,1)
})

test("section starts emit only once, preserve signed lift, and mark the repeated chorus",()=>{
  const sheet=input(), read=reader(sheet), at=bind(sheet,[],[
    {kind:"intro",start:0,end:.25,lift:-.4},{kind:"chorus",start:.25,end:.5,lift:.8},
    {kind:"verse",start:.5,end:.75,lift:0},{kind:"chorus",start:.75,end:1,lift:.8}
  ])
  assert.equal(at(18000).placeReturn,true)
  assert.equal(at(18000).placeKind,"chorus")
  assert.equal(at(18000).place.count,4)
  assert.equal(bind(sheet)(10000).place,null)
  const out=blank(),step=play(DEFAULT), fired=[]
  for(let t=0;t<24000;t+=100){
    step(read(t),live(t),.1,out,null,null,at(t))
    if(out["place.turn"].fresh)fired.push([t,out["place.turn"].strength])
  }
  assert.deepEqual(fired,[[0,-.4],[6000,.8],[12000,0],[18000,.8]])
})

test("a peak asks the unchanged swimmers for unison without a step jump",()=>{
  const sheet=input(),read=reader(sheet), out=blank(), step=play(DEFAULT)
  const rig={window:{}}
  for(const file of ["swimmers","jellyfish"])runInNewContext(readFileSync("public/"+file+".js","utf8"),rig)
  const swarm=rig.createSwimmers(3),zero={x:0,y:0,z:0}
  for(let i=0;i<3;i++)swarm.spawn(i,zero,.1)
  let normal=0, atSwitch=0, maxDistance=0
  for(let i=0;i<900;i++){
    const ms=i*1000/60, peak=i>=300&&i<780?.7:.5
    step(read(ms),live(ms),1/60,out,{gather:0,hush:0,release:0,peak})
    assert.equal(out.stroke.spread,peak>.5?"unison":"canon")
    const before=Array.from({length:3},(_,i)=>swarm.body(i).phase)
    swarm.step(zero,zero,ms/1000,1/60,{drives:out,recording},rig.jellyStroke)
    const change=Math.max(...before.map((x,i)=>Math.abs(swarm.body(i).phase-x)))
    if(i<300)normal=Math.max(normal,change)
    if(i>=300&&i<420||i>=780)atSwitch=Math.max(atSwitch,change)
    if(i>=720&&i<780)maxDistance=Math.max(maxDistance,...before.slice(1).map(x=>Math.abs(Math.atan2(Math.sin(x-before[0]),Math.cos(x-before[0])))))
  }
  assert.ok(atSwitch<=normal+1e-9,`switch ${atSwitch} normal ${normal}`)
  assert.ok(maxDistance<.02)
})

test("when the played beat leads, the lead body carries the beat a person would tap",()=>{
  const rig={window:{}}
  for(const file of ["swimmers","jellyfish"])runInNewContext(readFileSync("public/"+file+".js","utf8"),rig)
  const zero={x:0,y:0,z:0}, turn=2*Math.PI, landing=turn*.28+.45
  // Eight seconds on a counted cycle. Returns how many strokes each body made and how far the lead was from a
  // closed bell at each tap once it had settled.
  const swim=(tap,part)=>{
    const swarm=rig.createSwimmers(3,0)
    for(let i=0;i<3;i++)swarm.spawn(i,zero,.1)
    const start=Array.from({length:3},(_,i)=>swarm.body(i).phase)
    let off=0
    for(let i=1;i<=480;i++){
      const t=i/60, cycle=(id,taps)=>({id,taps,period:tap*taps,phase:(t%(tap*taps))/(tap*taps)})
      const drives={stroke:{source:"cycle",lock:1,tempo:60/tap,land:.28,pull:16,spread:"canon",count:4,
        cycles:[cycle("tap",1),cycle("two-taps",2),cycle("bar",4),cycle("two-bars",8)]},
        "soloist.arrive":{source:part?"lead.event":null,part,since:Infinity,until:Infinity,count:0,fresh:false,strength:1}}
      swarm.step(zero,zero,t,1/60,{drives,recording},rig.jellyStroke)
      const stroke=tap*(part==="pulse"&&tap<.4?2:1)
      if(t>3&&t%stroke<1/60){
        const d=swarm.body(0).phase-landing-turn*(t%stroke)/stroke
        off=Math.max(off,Math.abs(Math.atan2(Math.sin(d),Math.cos(d))))
      }
    }
    return {strokes:start.map((p,i)=>(swarm.body(i).phase-p)/turn),off}
  }
  // At 130 beats a minute the tap is the beat. The lead strokes on each one and closes on it.
  const house=swim(.46,"pulse")
  assert.ok(Math.abs(house.strokes[0]-8/.46)<1.2,JSON.stringify(house))
  assert.ok(house.off<.2,String(house.off))
  // The rest of the school keeps the slower cycles of its sizes.
  assert.ok(house.strokes[1]<6&&house.strokes[2]<6,JSON.stringify(house))
  // At 170 the beat is too quick to tap, and the lead takes every second one.
  const fast=swim(.353,"pulse")
  assert.ok(Math.abs(fast.strokes[0]-8/.706)<1.2,JSON.stringify(fast))
  assert.ok(fast.off<.2,String(fast.off))
  // A slow beat is taken as it is.
  assert.ok(Math.abs(swim(.8,"pulse").strokes[0]-10)<1.2)
  // When the voice or the line leads, the lead body waits for its notes and does not count beats.
  assert.ok(swim(.46,"voice").strokes[0]<3)
  assert.ok(swim(.46,"line").strokes[0]<3)
  // With no company linked the lead swims as the school does.
  assert.ok(swim(.46,null).strokes[0]<6)
})

test("seeking reads the same cast as walking through the recording",()=>{
  const sheet=input(), places=[{kind:"verse",start:0,end:1,lift:.2}]
  const lyrics=[line(2,6,"a"),line(9,12,"b")], sequential=bind(sheet,lyrics,places), jumping=bind(sheet,lyrics,places)
  const floor=13750
  for(let p=0;p<floor;p+=50)sequential(p)
  jumping(23000);jumping(400)
  assert.deepEqual(jumping(floor),sequential(floor))
})

test("another arrangement can replace the company without a change outside the table",()=>{
  // The low notes lead the big jellyfish; the cast is not asked.
  const bassLed=check([DEFAULT[0],{drive:"soloist.arrive",from:["low","bar"]},{drive:"soloist.swell",from:["live.mid"]}])
  const sheet=input(), read=reader(sheet), at=bind(sheet,[line(1,5,"a")],[{kind:"verse",start:0,end:1,lift:0}])
  const out=blank(), step=play(bassLed)
  let landed=0
  for(let i=0;i<600;i++){
    const ms=i*1000/60
    step(read(ms),live(ms),1/60,out,null,null,at(ms))
    if(out["soloist.arrive"].fresh){landed++;assert.equal(out["soloist.arrive"].source,"low")}
  }
  assert.ok(landed>10)
  assert.equal(out["company.presence"].source,null)
  assert.equal(out["company.presence"].value,1)
  assert.equal(out["place.turn"].source,null)
  // An arrangement with no company at all still plays: every company drive stays at rest.
  const plain=blank(), old=play(LEGACY)
  for(let i=0;i<600;i++){const ms=i*1000/60;old(read(ms),live(ms),1/60,plain,null,null,at(ms))}
  for(const id of ["soloist.arrive","soloist.swell","place.turn"])assert.equal(plain[id].source,null)
  assert.equal(plain["company.presence"].value,1)
})

test("authored rows must know their musical function and unison is controlled by a level",()=>{
  for(const source of Object.values(SOURCES)){assert.ok(source.part);assert.ok(source.rung)}
  assert.throws(()=>check([{...DEFAULT[0],unison:"tap"}]),/level/)
  assert.throws(()=>check([{...DEFAULT[0],unison:"constructor"}]),/level/)
  assert.throws(()=>check([{drive:"place.turn",from:["place"],unison:"cue.peak"}]))
  assert.deepEqual(check(DEFAULT),DEFAULT)
  assert.ok(!LEGACY.some(row=>row.drive==="soloist.arrive"))
  assert.ok(!UNISON.some(row=>row.drive==="soloist.arrive"))
})

test("the picture breathes in before the song steps up and is open when it lands",()=>{
  const sheet=input(taps,[...Array(24).fill(200),...Array(24).fill(255)])
  const rises=risesOf(sheet), at=bind(sheet), plain=at(4000).presence
  assert.equal(rises.length,1)
  assert.equal(rises[0].at,12000)
  assert.ok(rises[0].size>.85)
  // The breath in only ever falls, and takes more than half of the picture away.
  for(let t=4050;t<12000;t+=50)assert.ok(at(t).presence<=at(t-50).presence+1e-9,"approach "+t)
  assert.ok(at(11900).presence<plain*.55)
  // It is open within a sixth of a second of the landing and does not sag back.
  for(let t=12150;t<24000;t+=50)assert.ok(at(t).presence>.95,"open "+t)
  assert.equal(at(11000).rise.count,0)
  assert.ok(Math.abs(at(11000).rise.until-1)<1e-9)
  assert.equal(at(11000).rise.next,rises[0].size)
  assert.equal(at(12500).rise.count,1)
  assert.ok(Math.abs(at(12500).rise.since-.5)<1e-9)
  // A small step is a small breath. A steady song and a fall have none.
  const small=input(taps,[...Array(24).fill(238),...Array(24).fill(255)])
  assert.ok(risesOf(small)[0].size<.3)
  assert.ok(bind(small)(11900).presence>.65)
  assert.equal(risesOf(input()).length,0)
  assert.equal(risesOf(input(taps,[...Array(24).fill(255),...Array(24).fill(120)])).length,0)
  // With no counted bar near, the picture leads the sound a little instead of trailing it.
  const {pulse,...loose}=sheet
  assert.equal(risesOf(loose)[0].at,11850)
  // The table carries the landing as one event, sized by the step.
  const step=play(DEFAULT), frame=blank(), read=reader(sheet), observe=cast(sheet)
  const fired=[]
  for(let t=0;t<24000;t+=1000/60){
    step(read(t),live(t,t===0),1/60,frame,null,null,observe(t,read(t)))
    if(frame["company.rise"].fresh)fired.push([Math.round(t),frame["company.rise"].strength])
  }
  assert.equal(fired.length,1)
  assert.ok(Math.abs(fired[0][0]-12000)<=17)
  assert.equal(fired[0][1],rises[0].size)
})

test("offline performance reports the same lead, places and presence",()=>{
  const sheet=input(), report=performanceReport({sheet},{lyrics:"[Chorus]\nwords\n[Chorus]\nagain",
    timings:[line(1,5,"words"),line(8,12,"again")]})
  assert.equal(report.recording,recording)
  assert.equal(report.sections,2);assert.equal(report.returns,1)
  assert.equal(report.unison,false);assert.equal(report.presence.p50,1)
  assert.equal(report.rises,0);assert.deepEqual(Object.keys(report.temper),["drive","tone"])
  assert.equal(performanceReport({...sheet,lifts:[{atMs:10000,strength:1}]}).unison,true)
  assert.ok(report.leadShare.voice>.8)
  assert.ok(Math.abs(Object.values(report.leadShare).reduce((a,b)=>a+b,0)-1)<1e-9)
})

const long=(raw,lifts=[])=>({version:1,recording,durationMs:raw.length*500,lifts,arc:raw.map(x=>[x,1,1,1]),
  pulse:{beats:raw.map((_,i)=>i*500),bars:raw.flatMap((_,i)=>i%4===0?[i]:[])},hits:hits([])})
const run=(n,x)=>Array(n).fill(x)
// The picture may open fast only where a rise lands, and close fast only where a measured fall lands.
// It never jumps anywhere else.
const jumps=sheet=>{
  const at=bind(sheet), rises=risesOf(sheet), falls=fallsOf(sheet), found=[]
  let was=at(0).presence
  for(let t=10;t<sheet.durationMs;t+=10){
    const is=at(t).presence, landing=rises.some(r=>t>=r.at&&t<=r.at+140), falling=falls.some(f=>t>=f.at&&t<=f.at+140)
    if((is-was<-.03&&!falling)||(is-was>.03&&!landing))found.push([t,was,is])
    was=is
  }
  return found
}

test("a held rise still fades into silence, and silence rests",()=>{
  const sheet=long([...run(16,180),...run(6,255),...run(26,0)]), at=bind(sheet)
  assert.equal(risesOf(sheet)[0].at,8000)
  // The fall toward the silence has already begun when the rise lands, and the open picture follows it down.
  assert.ok(at(8200).presence>.8)
  assert.ok(at(9500).presence>.45&&at(9500).presence<.55)
  assert.deepEqual(jumps(sheet),[])
  assert.ok(at(10990).presence<.02)
  assert.equal(at(11000).presence,0)
  // The same with a prepared moment near the step and a short tail.
  assert.deepEqual(jumps(long([...run(9,200),...run(9,255),...run(6,0)],[{atMs:7000,strength:1}])),[])
})

test("a pause holds the picture, and only a rise heard as it lands is new",()=>{
  const sheet=long([...run(20,255),...run(20,120),...run(20,255),...run(20,120)]), read=reader(sheet), observe=cast(sheet)
  const rise=risesOf(sheet)[0].at
  assert.equal(rise,20000)
  // Paused in a quiet passage, the frame stays as it was, and so does the song's character.
  const out=blank(), step=play(DEFAULT)
  for(let t=0;t<=15000;t+=16)step(read(t),live(t,t===0),.016,out,null,null,observe(t,read(t)))
  const quiet=out["company.presence"].value, drive=out["company.drive"].value
  assert.ok(quiet<.3,String(quiet))
  for(let i=0;i<120;i++)step(null,{...live(15000),playing:false},.016,out,null,null,null)
  assert.equal(out["company.presence"].value,quiet)
  assert.equal(out["company.drive"].value,drive)
  // Playing through a rise marks one tick as new. The picture flares on that mark alone.
  const through=blank(), stepThrough=play(DEFAULT), marks=[]
  for(let t=rise-320,i=0;i<60;t+=16,i++){
    stepThrough(read(t),live(t,i===0),.016,through,null,null,observe(t,read(t)))
    if(through["company.rise"].fresh)marks.push(through["company.rise"].count)
  }
  assert.deepEqual(marks,[1])
  // Joining just after the rise knows of it and marks nothing new.
  const joined=blank(), stepJoined=play(DEFAULT)
  for(let t=rise+300,i=0;i<30;t+=16,i++){
    stepJoined(read(t),live(t,i===0),.016,joined,null,null,observe(t,read(t)))
    assert.equal(joined["company.rise"].fresh,false)
  }
  assert.equal(joined["company.rise"].count,1)
  assert.ok(joined["company.rise"].since>300)
})

test("a rise lands where the song steps up",()=>{
  // A prepared moment far from the step is another event. The landing stays on the step.
  const far=long([...run(20,200),...run(28,255)],[{atMs:12500,strength:1}])
  assert.equal(risesOf(far)[0].at,10000)
  assert.ok(bind(far)(10150).presence>.95)
  // A close one gives the landing its exact time.
  const close=risesOf(long([...run(20,200),...run(28,255)],[{atMs:10500,strength:1}]))[0].at
  assert.ok(close>10000&&close<=11000,String(close))
  // A step two seconds into the song is found there, not where a full window first fits.
  assert.equal(risesOf(long([...run(4,150),...run(44,255)]))[0].at,2000)
})

test("sound that enters out of a silence lands like a step up from nothing",()=>{
  // Loud, one silent second, loud again. The level is the same on both sides and the entry is still the event.
  const stop=long([...run(20,255),...run(2,0),...run(26,255)]), at=bind(stop)
  assert.deepEqual(risesOf(stop),[{at:11000,size:1,to:1}])
  // The picture closes ahead of the silence, rests in it, and is open a moment after the sound returns.
  assert.ok(at(9500).presence<.55)
  assert.equal(at(10500).presence,0)
  assert.equal(at(10990).presence,0)
  assert.ok(at(11150).presence>.95,String(at(11150).presence))
  assert.ok(at(14000).presence>.95)
  assert.deepEqual(jumps(stop),[])
  // It lands on the first hit inside that half second, and never before the sound.
  const struck={...stop,hits:hits([3000,10980,11230,11700])}
  assert.equal(risesOf(struck)[0].at,11230)
  assert.deepEqual(jumps(struck),[])
  // A song that begins after a silent lead-in opens on its first sound. A soft entry opens as far as it is loud.
  assert.deepEqual(risesOf(long([...run(4,0),...run(44,255)])),[{at:2000,size:1,to:1}])
  const soft=risesOf(long([...run(40,255),...run(4,0),...run(20,170)]))
  assert.equal(soft.length,1)
  assert.ok(soft[0].at===22000&&soft[0].size>.2&&soft[0].size<.9,JSON.stringify(soft))
  // A sound too faint to count stays with the slow level.
  assert.equal(risesOf(long([...run(40,255),...run(4,0),...run(20,60)])).length,0)
  // Two seconds before the end, the entry still lands and the picture is open a moment later.
  const late=long([...run(40,255),...run(4,0),...run(4,255)])
  assert.deepEqual(risesOf(late),[{at:22000,size:1,to:1}])
  assert.equal(bind(late)(21990).presence,0)
  assert.ok(bind(late)(22150).presence>.95)
  assert.deepEqual(jumps(late),[])
  // One last half second of sound is too short to call.
  assert.equal(risesOf(long([...run(40,255),...run(4,0),...run(1,255)])).length,0)
})

test("an entry keeps its landing when a larger rise follows close behind",()=>{
  // Silence, two seconds at a lower level, then the full song. The entry and the step are two events.
  const pair=long([...run(20,255),...run(4,0),...run(4,185),...run(30,255)]), rises=risesOf(pair), at=bind(pair)
  assert.deepEqual(rises.map(r=>r.at),[12000,14000])
  // The entry is as large as the sound that entered, not as the rise that follows it.
  assert.ok(rises[0].size<rises[1].size&&rises[0].to<.6,JSON.stringify(rises))
  assert.equal(at(11990).presence,0)
  assert.ok(at(12150).presence>.1,String(at(12150).presence))
  assert.ok(at(14150).presence>.95)
  assert.deepEqual(jumps(pair),[])
  // A faint entry before the rise stays with the slow level, and the rise is still found.
  assert.deepEqual(risesOf(long([...run(20,255),...run(4,0),...run(4,60),...run(30,255)])).map(r=>r.at),[14000])
  // Two entries a second apart are one event.
  assert.equal(risesOf(long([...run(20,255),...run(4,0),...run(1,255),...run(1,0),...run(30,255)])).length,1)
})

test("the picture never jumps, on close rises or on any song",()=>{
  // Two rises that end up closer than the first one's hold.
  const close=long([...run(20,150),...run(16,200),...run(24,255)],[{atMs:12500,strength:1}])
  assert.ok(risesOf(close).length>=2)
  assert.deepEqual(jumps(close),[])
  let seed=7
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  const levels=[0,120,150,180,200,230,255]
  let withRises=0, withSilence=0
  for(let song=0;song<200;song++){
    const raw=[]
    while(raw.length<120)raw.push(...run(1+Math.floor(random()*20),levels[Math.floor(random()*levels.length)]))
    raw.length=120
    const lifts=[]
    for(let at=4000+Math.floor(random()*8000);at<58000;at+=8000+Math.floor(random()*14000))lifts.push({atMs:at,strength:.3+.7*random()})
    let sheet=long(raw,lifts)
    try{risesOf(sheet);bind(sheet)}catch{sheet=long(raw)}
    withRises+=Number(risesOf(sheet).length>0);withSilence+=Number(raw.includes(0))
    assert.deepEqual(jumps(sheet),[],"song "+song+" "+JSON.stringify(raw))
  }
  // The search covers what it claims to.
  assert.ok(withRises>120&&withSilence>120,withRises+" "+withSilence)
})

test("measured levels retime a rise before bar and cue placement, with exact old fallback",()=>{
  const sheet=long([...run(20,150),...run(28,255)],[{atMs:10300,strength:1}])
  const old=risesOf(sheet)
  assert.equal(old.length,1)
  const steps={up:{at:[9490,10230,12000],size:[24,72,255]},down:{at:[9980],size:[255]}}
  assert.deepEqual(risesOf({...sheet,steps}),[{...old[0],at:10230}])
  assert.deepEqual(risesOf({...sheet,steps:{...steps,up:{at:[12000],size:[255]}}}),old)
})

test("a rise lands where the song arrives at its level, not on a pickup before it",()=>{
  const none={at:[],size:[]}
  // Loud music stops. A quiet pickup sounds for a second and a half, and then the song comes in.
  const pickup=long([...run(20,255),...run(2,0),...run(3,170),...run(28,255)])
  assert.deepEqual(risesOf({...pickup,steps:{up:{at:[11100,12520],size:[120,34]},down:{at:[10000],size:[255]}}}).map(r=>r.at),[12520])
  // With no measured step at the arrival, the entry keeps where its sound begins.
  assert.deepEqual(risesOf({...pickup,steps:{up:{at:[11100],size:[120]},down:none}}).map(r=>r.at),[11100])
  // Faint music steps to a first stage for a second, and then to the full sound. The first step is the larger one.
  const staged=long([...run(20,60),...run(2,180),...run(28,255)])
  assert.deepEqual(risesOf({...staged,steps:{up:{at:[10100,11020],size:[60,28]},down:none}}).map(r=>r.at),[11020])
  // A first stage close to the level that follows is the entrance, and a later small step does not take it.
  const close=long([...run(12,0),...run(2,220),...run(28,255)])
  assert.deepEqual(risesOf({...close,steps:{up:{at:[6100,7050],size:[100,12]},down:none}}).map(r=>r.at),[6100])
  // Without the measured steps nothing moves.
  for(const sheet of [pickup,staged,close])assert.deepEqual(risesOf({...sheet,steps:{up:none,down:none}}),risesOf(sheet))
})

const none={at:[],size:[]}
const fallen=(sheet,down,up=[])=>({...sheet,steps:{up:{at:up,size:up.map(()=>60)},down:{at:down,size:down.map(()=>60)}}})

test("the picture stays open until the song stops and closes with it",()=>{
  const plain=long([...run(20,255),...run(8,0)]), sheet=fallen(plain,[9980]), at=bind(sheet), was=bind(plain)
  assert.deepEqual(fallsOf(sheet),[{at:9980,to:0,silence:10000}])
  assert.ok(at(9970).presence>.95,at(9970).presence)
  assert.ok(at(10130).presence<=.05,at(10130).presence)
  assert.equal(at(10500).presence,0)
  // This close to the silence the picture is cut with the sound and not faded: full a moment before, dark at the silence.
  assert.ok(at(9981).presence>.95,at(9981).presence)
  assert.equal(at(10000).presence,0)
  assert.deepEqual(jumps(sheet),[])
  // A silence with no measured stop is still eased into, and a step down far from the stop dates nothing.
  assert.ok(was(9500).presence<.55,was(9500).presence)
  const far=bind(fallen(plain,[5000]))
  assert.deepEqual(fallsOf(fallen(plain,[5000])),[])
  for(const t of [0,4000,8000,9000,9500,9990,10000,12000])assert.equal(far(t).presence,was(t).presence,"at "+t)
  // A stop measured inside the last sounding half second closes the picture there, within a tenth of a second or so.
  const early=bind(fallen(plain,[9600]))
  assert.ok(early(9590).presence>.95,early(9590).presence)
  assert.ok(early(9640).presence>.5&&early(9640).presence<.95,early(9640).presence)
  assert.ok(early(9750).presence<=.05,early(9750).presence)
  // The sound can end a little before its silent half second. The picture never outlasts the sound.
  assert.deepEqual(fallsOf(fallen(plain,[10200])).map(f=>f.at),[10000])
  assert.equal(bind(fallen(plain,[10200]))(10000).presence,0)
})

test("the picture is open until a stop, rests in the silence and opens on the return",()=>{
  const sheet=fallen(long([...run(20,255),...run(4,0),...run(20,255)]),[9980],[12020]), at=bind(sheet)
  assert.deepEqual(risesOf(sheet).map(r=>r.at),[12020])
  // The draw-in for the return does not begin before the stop.
  for(const t of [5000,8000,9000,9970])assert.ok(at(t).presence>.95,t+" "+at(t).presence)
  assert.equal(at(11000).presence,0)
  assert.ok(at(12170).presence>.95,at(12170).presence)
  assert.deepEqual(jumps(sheet),[])
})

test("the picture closes on a measured fall to a lower level and stays down",()=>{
  const plain=long([...run(20,255),...run(30,190)]), sheet=fallen(plain,[10020]), at=bind(sheet), was=bind(plain)
  const [fall]=fallsOf(sheet)
  assert.equal(fallsOf(sheet).length,1)
  assert.equal(fall.at,10020);assert.equal(fall.silence,null)
  assert.ok(fall.to>.3&&fall.to<.42,fall.to)
  assert.ok(at(10010).presence>.95)
  // It closes over about a tenth of a second, not in one frame.
  assert.ok(at(10060).presence>fall.to+.2&&at(10060).presence<.95,at(10060).presence)
  assert.ok(at(10170).presence<=fall.to+.05,at(10170).presence)
  assert.ok(was(10170).presence>.9,"without the measured step the slow level still lingers")
  for(const t of [11000,13000,16000,20000])assert.ok(Math.abs(at(t).presence-fall.to)<=.05,t+" "+at(t).presence)
  assert.deepEqual(jumps(sheet),[])
})

test("a fall soon after a rise ends the rise's hold",()=>{
  // A second of loud music in a quiet passage. The loud ending sets the song's loud point.
  const plain=long([...run(20,150),...run(2,255),...run(10,150),...run(20,255)])
  const rose=fallen(plain,[],[10000]), sheet=fallen(plain,[11000],[10000])
  assert.equal(risesOf(sheet)[0].at,10000)
  assert.deepEqual(fallsOf(sheet).map(f=>f.at),[11000])
  // Without the fall the picture holds open through this moment.
  assert.ok(bind(rose)(11150).presence>.2,bind(rose)(11150).presence)
  assert.ok(bind(sheet)(11150).presence<=.05,bind(sheet)(11150).presence)
  assert.deepEqual(jumps(sheet),[])
})

test("one stretch of the song has one fall, and a stop keeps its own",()=>{
  // Two stops a second apart are one event.
  const twice=fallen(long([...run(20,255),0,255,...run(8,0)]),[9990,10990])
  assert.deepEqual(fallsOf(twice).map(f=>f.at),[9990])
  // A stop two seconds after a fall to a lower level is an event of its own.
  const both=fallen(long([...run(20,255),...run(4,190),...run(8,0)]),[10010,11990])
  assert.deepEqual(fallsOf(both).map(f=>[f.at,f.silence]),[[10010,null],[11990,12000]])
  assert.deepEqual(jumps(both),[])
})

test("measured returns from silence cannot land before their sounding slice",()=>{
  const sheet={...long([...run(12,0),...run(28,255)]),hits:hits([6170])}
  assert.equal(risesOf(sheet)[0].at,6170)
  assert.equal(risesOf({...sheet,steps:{up:{at:[6110],size:[80]},down:{at:[],size:[]}}})[0].at,6110)
  assert.equal(risesOf({...sheet,steps:{up:{at:[5800,6110],size:[90,80]},down:{at:[],size:[]}}})[0].at,6000)
})

test("measured steps preserve the ten-millisecond continuity bound across 200 varied scores",()=>{
  let seed=39
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  const levels=[0,120,150,180,200,230,255]
  let changed=0,fell=0,stopped=0
  for(let song=0;song<200;song++){
    const raw=[]
    while(raw.length<120)raw.push(...run(1+Math.floor(random()*20),levels[Math.floor(random()*levels.length)]))
    raw.length=120
    const base=long(raw)
    const up={at:[],size:[]},down={at:[],size:[]}
    for(let i=1;i<raw.length;i++) if(raw[i]!==raw[i-1]){
      const lane=raw[i]>raw[i-1]?up:down
      lane.at.push(i*500-120+Math.floor(random()*241));lane.size.push(1+Math.floor(random()*255))
    }
    const sheet={...base,steps:{up,down}}
    if(JSON.stringify(risesOf(sheet))!==JSON.stringify(risesOf(base)))changed++
    const falls=fallsOf(sheet)
    fell+=Number(falls.some(f=>f.silence===null));stopped+=Number(falls.some(f=>f.silence!==null))
    assert.deepEqual(jumps(sheet),[],"song "+song+" "+JSON.stringify(raw))
  }
  assert.ok(changed>100,"continuity test must exercise changed landings")
  assert.ok(fell>100&&stopped>100,"continuity test must exercise falls and stops: "+fell+" "+stopped)
})

// The slow contour reads half-second levels and looks ahead of the sound, so it once dimmed the frame two seconds
// before a stop. It may colour the frame. Only presence, which closes on the measured frame, may change its light.
// A tint that keeps the light of a grey pixel still changes a coloured one: a red pixel lost a seventh of its light
// to the tint before a rise. So the frame's own light is measured before the contour colours it and given back after.
const lightOwners=(world,voyage)=>{
  const post=world.slice(world.indexOf("col=wxGrade(col,vUv);"),world.indexOf("// Roll bright energy into a shoulder"))
  const rows=post.split("\n").map(row=>row.trim()).filter(row=>!row.startsWith("//"))
  const from=rows.indexOf("float kept=luminance(col);"), to=rows.indexOf("col*=kept/max(luminance(col),1e-5);")
  const steps=[], unknown=[]
  rows.forEach((row,i)=>{
    if(!row.includes("uArc"))return
    const tint=row.match(/^col\*=mix\(vec3\(1\.\),vec3\(([\d.]+),([\d.]+),([\d.]+)\),uArc\.([xy])\);$/)
    const glow=row.match(/^col\+=uArc\.([zw])\*vec3\(([\d.]+),([\d.]+),([\d.]+)\)\*col\*\(1\.-\.5\*edge\);$/)
    const inside=from>=0&&i>from&&i<to
    if(tint)steps.push({part:tint[4],colour:c=>c.map((x,k)=>x*tint[k+1])})
    if(glow?.[1]==="w")steps.push({part:"w",colour:c=>c.map((x,k)=>x*(1+Number(glow[k+2])))})
    // The contour colours only between the two lines. The release of a dated moment adds its light after them.
    if(!(tint&&inside||glow?.[1]==="w"&&inside||glow?.[1]==="z"&&to>=0&&i>to))unknown.push(row)
  })
  const light=c=>.2126*c[0]+.7152*c[1]+.0722*c[2]
  // The most any pixel's light moves, over strong colours and every mix of the contour's three parts at full strength.
  let worst=0
  for(const colour of [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[.2,.5,.9],[.5,.5,.5]])for(let mix=1;mix<8;mix++){
    const parts=["x","y","w"].filter((_,k)=>mix>>k&1)
    let c=steps.filter(step=>parts.includes(step.part)).reduce((c,step)=>step.colour(c),colour)
    if(from>=0&&to>from)c=c.map(x=>x*light(colour)/Math.max(light(c),1e-5))
    worst=Math.max(worst,Math.abs(light(c)/light(colour)-1))
  }
  // Grain in a nearly black lens can push just the green channel below
  // zero. A negative light restored through a positive epsilon turns it
  // into an isolated green spark.
  const floor=rows.indexOf("col=max(col,vec3(0.));")
  const shadow=[.002,-.003,.005].map(x=>floor>=0&&floor<from?Math.max(0,x):x)
  const tint=steps.reduce((c,step)=>step.colour(c),shadow)
  const shadowPeak=Math.max(...tint.map(x=>x*light(shadow)/Math.max(light(tint),1e-5)))
  return {steps:steps.length,unknown,worst,shadowPeak,
    dated:/uArc\.value\.set\(arc\?\.build\?\?0,arc\?\.after\?\?0,\(intent\?\.migration\?\.release\?\?0\)\*[\d.]+,\(arc\?\.harmonic\?\?0\)\*[\d.]+\);/.test(world),
    framed:/function compose\(camera,target,flow,fill=1,schoolFocus=0\)/.test(voyage)&&!/const quiet=[^\n]*arc/.test(voyage)}
}
test("the slow contour never changes the light of a pixel, whatever its colour: it only colours it",()=>{
  const world=readFileSync("public/world.js","utf8"), voyage=readFileSync("public/voyage.js","utf8")
  const kept=lightOwners(world,voyage)
  assert.equal(kept.steps,3)
  assert.deepEqual(kept.unknown,[])
  assert.ok(kept.worst<1e-9,String(kept.worst))
  assert.ok(kept.shadowPeak<.01,String(kept.shadowPeak))
  assert.ok(lightOwners(world.replace("col=max(col,vec3(0.));",""),voyage).shadowPeak>.1)
  assert.ok(kept.dated)
  assert.ok(kept.framed)
  assert.ok(!lightOwners(world,voyage.replace("const quiet=","const quiet=arc.build+")).framed)
  // Broken examples. Without the light given back, a strongly coloured pixel gains or loses more than a tenth.
  const loose=lightOwners(world.replace("col*=kept/max(luminance(col),1e-5);",""),voyage)
  assert.ok(loose.worst>.1,String(loose.worst))
  assert.equal(loose.unknown.length,4)
  // An edge dimmed by the contour, the contour's own glow added after the light is given back, and the contour
  // mixed into the dated release are each caught.
  const dimmed=lightOwners(world.replace("col*=mix(vec3(1.),vec3(.856,1.010,1.329),uArc.x);","col*=1.-edge*(.42*uArc.x+.34*uArc.y);"),voyage)
  assert.equal(dimmed.unknown.length,1)
  const after=lightOwners(world.replace("col+=uArc.z*vec3(.025,.13,.105)","col+=(uArc.z+uArc.w)*vec3(.025,.13,.105)"),voyage)
  assert.equal(after.unknown.length,1)
  const mixed=lightOwners(world.replace("(intent?.migration?.release??0)*.8,(arc?.harmonic??0)*.28","(intent?.migration?.release??0)*.8+(arc?.harmonic??0)*.28,0"),voyage)
  assert.equal(mixed.dated,false)
  assert.equal(lightOwners(world,voyage.replace("function compose(camera,target,","function compose(camera,target,arc,")).framed,false)
})

// One mark for each tapped beat: zero is a beat with no low hit, and any other number is the strength of the hit on it.
// The hit lands a few milliseconds after its tap, as a measured one does.
const beating=(marks,raw=Array(48).fill(210))=>{
  const at=[],strength=[]
  marks.forEach((mark,i)=>{if(mark){at.push(taps[i]+8);strength.push(mark)}})
  return {...input(at,raw),hits:{low:{at,strength},mid:{at:[],strength:[]}}}
}
test("the heartbeat is the low hit on the tapped beat: a short hole is carried, a long one and a silence rest",()=>{
  // Eight kicks, two empty beats, six kicks, three empty beats, five kicks, two empty beats in a silence, the rest kicked.
  const marks=[...run(8,200),0,0,...run(6,200),0,0,0,...run(5,200),0,0,...run(22,200)]
  const raw=Array(48).fill(210); raw[24]=raw[25]=0
  const beats=heartbeatOf(beating(marks,raw)), at=beats.map(b=>b.at)
  // A kick is dated by the hit, a carried beat by the tap.
  assert.deepEqual(at.slice(0,11),[8,508,1008,1508,2008,2508,3008,3508,4000,4500,5008])
  assert.deepEqual(beats.slice(7,11).map(b=>b.carried),[false,true,true,false])
  assert.ok(beats.slice(8,10).every(b=>Math.abs(b.strength-.5*200/255)<1e-9))
  assert.ok(beats.filter(b=>!b.carried).every(b=>Math.abs(b.strength-200/255)<1e-9))
  // Three empty beats are a rest, and so are two in a silence.
  for(const tap of [16,17,18,24,25])assert.ok(at.every(t=>Math.abs(t-taps[tap])>100),"tap "+tap)
  assert.equal(beats.filter(b=>b.carried).length,2)
  // A low hit between two beats is not a heartbeat, nor is one more than a twentieth of a second from its beat.
  const off=beating(run(48,0))
  off.hits.low={at:[250,1060,1540,2000],strength:[255,255,255,255]}
  assert.deepEqual(heartbeatOf(off).map(b=>b.at),[1540,2000])
  // A low hit measured where the song is silent is no heartbeat, and nothing carries across it.
  const hushed=Array(48).fill(210); hushed[10]=0
  const hush=heartbeatOf(beating(run(48,200),hushed)).map(b=>b.at)
  assert.equal(hush.length,47)
  assert.ok(hush.includes(4508)&&hush.includes(5508)&&hush.every(t=>Math.abs(t-5000)>100))
  // A hit dated before the song starts reads the first half second, not one before it.
  const before=beating(run(48,200)); before.hits.low={at:[-8,508],strength:[255,255]}
  assert.deepEqual(heartbeatOf(before).map(b=>b.at),[-8,508])
  // No counted beat, or no measured hits: no heartbeat, and the cast says so.
  const {pulse:_p,...free}=beating(marks), {hits:_h,...unheard}=beating(marks)
  assert.deepEqual(heartbeatOf(free),[])
  assert.deepEqual(heartbeatOf(unheard),[])
  assert.equal(bind(unheard)(3000).heartbeat,null)
})
test("a beat keeps half of its own strength and takes half from the beats around it, and a change of level stays sharp",()=>{
  const one=heartbeatOf(beating([...run(4,100),250,...run(43,100)]))
  assert.ok(Math.abs(one[4].strength-(250+100)/2/255)<1e-9)
  assert.ok(Math.abs(one[3].strength-100/255)<1e-9)
  // Three beats in a row at a new strength are a level of their own.
  const three=heartbeatOf(beating([...run(4,100),...run(3,250),...run(41,100)]))
  assert.ok(Math.abs(three[5].strength-250/255)<1e-9)
  // A soft kick that becomes a full one: the last soft beat is still soft and the first full one is full.
  const step=heartbeatOf(beating([...run(16,40),...run(32,240)]))
  assert.ok(Math.abs(step[15].strength-40/255)<1e-9)
  assert.ok(Math.abs(step[16].strength-240/255)<1e-9)
})
test("the heartbeat reaches the frame sized by the song's drive, lets go before the next beat and follows the recording",()=>{
  const sheet=beating([...run(16,255),...run(8,0),...run(24,255)]), read=reader(sheet), at=bind(sheet)
  const drive=temper(sheet).drive
  assert.ok(drive>0&&drive<1)
  const out=blank(), step=play(DEFAULT)
  const value=ms=>{step(read(ms),live(ms),1/60,out,null,null,at(ms));return out["company.heartbeat"].value}
  // Just after the kick it is the song's drive, and it has let go by the next one.
  assert.ok(Math.abs(value(2009)-drive*Math.exp(-7*.001))<1e-6)
  assert.ok(Math.abs(value(2208)-drive*Math.exp(-7*.2))<1e-6)
  assert.ok(value(2500)<.04*drive)
  // The kick drops out for eight beats: nothing pushes. It comes back with the first kick, at once.
  for(const ms of [9000,10000,11900,12007])assert.ok(value(ms)<.005,String(ms))
  assert.ok(Math.abs(value(12009)-drive*Math.exp(-7*.001))<1e-6)
  // A seek back gives what that moment gave the first time.
  assert.ok(Math.abs(value(2208)-drive*Math.exp(-7*.2))<1e-6)
  assert.equal(out["company.heartbeat"].source,"heartbeat")
  // An arrangement without the company leaves it at rest, and so does a song with no kick on its beat.
  const plain=blank(), old=play(UNISON)
  old(read(2009),live(2009),1/60,plain,null,null,at(2009))
  assert.equal(plain["company.heartbeat"].value,0)
  const still=beating(run(48,0)), quiet=blank(), again=play(DEFAULT)
  again(reader(still)(2009),live(2009),1/60,quiet,null,null,bind(still)(2009))
  assert.equal(quiet["company.heartbeat"].value,0)
})
test("across seeds a heartbeat is a low hit on a beat or a carried beat between two, in order and never in silence",()=>{
  let seed=11
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  let kicked=0,carried=0,rests=0
  for(let song=0;song<200;song++){
    const marks=[],raw=[]
    while(marks.length<48)marks.push(...run(1+Math.floor(random()*6),random()<.4?0:1+Math.floor(random()*255)))
    while(raw.length<48)raw.push(...run(1+Math.floor(random()*10),random()<.15?0:210))
    marks.length=raw.length=48
    const sheet=beating(marks,raw), beats=heartbeatOf(sheet), low=sheet.hits.low.at
    for(let i=0;i<beats.length;i++){
      const b=beats[i]
      assert.ok(b.strength>0&&b.strength<=1)
      if(i)assert.ok(b.at-beats[i-1].at>=400,"song "+song)
      if(!b.carried){kicked++;assert.ok(low.includes(b.at)&&raw[Math.floor(b.at/500)]>0,"song "+song);continue}
      carried++
      const tap=taps.indexOf(b.at)
      assert.ok(tap>0&&marks[tap]===0&&raw[tap]>0,"song "+song)
      // Carried only inside a hole of one or two beats with a kick on each side.
      const before=marks.slice(0,tap).map(Boolean).lastIndexOf(true), after=marks.findIndex((m,j)=>j>tap&&m)
      assert.ok(before>=0&&after>0&&after-before-1<=2,"song "+song)
    }
    rests+=marks.filter((m,i)=>!m&&beats.every(b=>b.at!==taps[i])).length
    const at=bind(sheet)
    for(let t=0;t<24000;t+=331){
      const beat=at(t).heartbeat
      assert.ok(beat===null||beat.last>=0&&beat.last<=1&&beat.next>=0&&beat.next<=1)
    }
  }
  assert.ok(kicked>1000&&carried>100&&rests>500,[kicked,carried,rests].join(" "))
})

// The push belongs to the lens the song moves. A camera in the listener's hand is theirs.
// A guided flight is the song's too, but not while a finger, a key or the stick is on the view.
const heartPush=world=>{
  const held=(world.match(/const held=([^;\n]*);/)?.[1]??"").split(" || ")
  return {inLens:/const fov=58\+\(manualView \? 0 : [^;]*\)-\(held \? 0 : HEART_PUSH\*heartbeat\);/.test(world),
    free:["manualView","hand.active>0","stickId!==null","down.size>0","turning!==0"].filter(hand=>!held.includes(hand)),
    size:Number(world.match(/const HEART_PUSH=([\d.]+)/)?.[1]),elsewhere:world.split("HEART_PUSH").length-1}
}
test("the heartbeat pushes the lens the song moves, by a bounded amount, and never a hand-held camera",()=>{
  const world=readFileSync("public/world.js","utf8"), kept=heartPush(world)
  assert.ok(kept.inLens)
  assert.deepEqual(kept.free,[])
  assert.ok(kept.size>0&&kept.size<=2)
  assert.equal(kept.elsewhere,2)
  assert.equal(heartPush(world.replace("-(held ? 0 : HEART_PUSH*heartbeat);","-HEART_PUSH*heartbeat;")).inLens,false)
  // The gap this closes: only a free flight counted as a hand, so a dragged view in a guided flight was still pushed.
  assert.deepEqual(heartPush(world.replace(/const held=[^;\n]*;/,"const held=manualView;")).free,["hand.active>0","stickId!==null","down.size>0","turning!==0"])
  assert.ok(heartPush(world.replace(/const HEART_PUSH=[\d.]+/,"const HEART_PUSH=6")).size>2)
})

// The lead lights the haze round it. The light is the song's own level, a kick adds at most as much again,
// a stop puts it out, and it never reaches the far edge of the frame.
const leadLight=world=>{
  const size=world.match(/haloAt\.z<1 \? ([^:]*) : 0\);/)?.[1]??""
  const number=name=>Number(world.match(new RegExp("\\b"+name+"=([\\d.]+)"))?.[1])
  const shade=world.match(/vec3 haze=mix\(vec3\(([\d.,]+)\),vec3\(([\d.,]+)\),\.5\+\.5\*temper\.x\)\*uHalo\.z\*exp\(-dot\(reach,reach\)\/([\d.]+)\);/)
  const light=hue=>{const [r,g,b]=hue.split(",").map(Number);return .2126*r+.7152*g+.0722*b}
  return {follows:size==="HALO*fill*(1+Math.min(1,HALO_BEAT*heartbeat))",level:number("HALO"),beat:number("HALO_BEAT"),
    hues:shade?[light(shade[1]),light(shade[2])]:[],farEdge:shade?Math.exp(-.6*.6/Number(shade[3])):1,
    screened:world.includes("col+=haze*(1.-min(col,vec3(1.)));"),
    onSwimmer:world.includes("haloAt.copy(targetGroup.position).project(camera);")&&world.includes("vec2 reach=(vUv-uHalo.xy)*vec2(uRes.x/uRes.y,1.);")}
}
test("the lead lights the water round it by the song's level, a kick flares it by a bounded amount, and darkness stays beyond",()=>{
  const world=readFileSync("public/world.js","utf8"), kept=leadLight(world)
  assert.ok(kept.follows&&kept.screened&&kept.onSwimmer)
  assert.ok(kept.level>0&&kept.level<=1.2&&kept.beat>0)
  assert.equal(kept.hues.length,2)
  // Before the grade, the haze of a full passage is dimmer than a tenth of full white, and a kick adds no more than that again.
  for(const hue of kept.hues)assert.ok(hue>.05&&hue*kept.level<=.1,String(hue))
  // Six tenths of the frame's height away from the swimmer, less than a twentieth of the light is left.
  assert.ok(kept.farEdge<.05,String(kept.farEdge))
  // Caught: a light that ignores the song, a kick with no ceiling, a glare, a veil over the whole frame, and a light left behind by the swimmer.
  assert.equal(leadLight(world.replace("HALO*fill*(1+Math.min(1,HALO_BEAT*heartbeat))","HALO*(1+Math.min(1,HALO_BEAT*heartbeat))")).follows,false)
  assert.equal(leadLight(world.replace("HALO*fill*(1+Math.min(1,HALO_BEAT*heartbeat))","HALO*fill*(1+HALO_BEAT*heartbeat)")).follows,false)
  assert.ok(leadLight(world.replace("vec3(.08,.07,.30)","vec3(.3,.3,.6)")).hues[1]>.1)
  assert.ok(leadLight(world.replace("exp(-dot(reach,reach)/.09)","exp(-dot(reach,reach)/.9)")).farEdge>.05)
  assert.equal(leadLight(world.replace("*exp(-dot(reach,reach)/.09)","")).hues.length,0)
  assert.equal(leadLight(world.replace("(vUv-uHalo.xy)","(vUv-vec2(.5,.37))")).onSwimmer,false)
})
