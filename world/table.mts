import {readingRecording,type Hit,type Near,type Reading,type VoiceReading} from "./reading.mjs"
import type {Cast,Lead} from "./cast.mjs"

// A direct drive follows its source without smoothing, except as availability
// changes. It holds during pause and rests under reduced motion.
export type LandmarkRule=Readonly<{start:number,threshold:number,strict?:boolean,gap?:number,peak?:number,levelOnly?:boolean}>
export type Drive=Readonly<{kind:"cycle"|"event"|"level",rest:number,direct?:boolean,channel?:"motion"|"colour",pulse?:boolean,
  reportsPart?:boolean,reportsGain?:boolean,duckModulator?:boolean,accentFeeds?:readonly string[],landmark?:LandmarkRule}>
export type Drives=Readonly<Record<string,Drive>>
export type LiveSignals=Readonly<{
  beat:boolean,count:number,pulse:number,accent:number,kick:number,reset:boolean,bass:number,mid:number,air:number,energy:number,
  level?:number,swell?:number,snare?:number,relay?:boolean,relayCount?:number,reduced?:boolean,playing?:boolean,time?:number
}>
export type Cue=Readonly<{gather:number,release:number,hush:number,peak:number}>
type ReadSource<T>=(reading:Reading|null,live:LiveSignals|null,cue:Cue|null,voice:VoiceReading|null,company:Cast|null,world?:unknown)=>T|null
type Source=Readonly<{kind:"cycle",read:ReadSource<Reading>,oneShot?:boolean,weighted?:boolean}|
  {kind:"event",read:ReadSource<Near|LiveSignals>,live?:"accent"|"pulse"|"relay",gain?:number,supported?:boolean,signed?:boolean,tracksPart?:boolean}|{kind:"level",read:ReadSource<number>}>
const event=(read:ReadSource<Near>,supported=false)=>Object.freeze({kind:"event",read,supported} as const)
const level=(read:ReadSource<number>)=>Object.freeze({kind:"level",read} as const)
// A prepared level runs from the song's quietest to its loudest passage. The
// bodies were tuned against the live signal it stands in for, so express it in
// the range that signal covered on real station songs (5th to 95th percentile).
const standIn=(read:(reading:Reading)=>number|null|undefined,low:number,high:number)=>level(r=>{
  const value=r?read(r):null
  return fraction(value)?low+(high-low)*value:null
})
const cueLevel=(field:keyof Cue)=>level((_r,_l,c)=>{
  const value=c?.[field]
  return fraction(value)?value:null
})
const steady=(reading:Reading|null)=>Boolean(reading&&reading.steady>0)
const hasBar=(reading:Reading|null)=>{
  const bar=reading?.bar
  return Boolean(reading?.ofBar&&bar&&(bar.count>1||(Number.isFinite(bar.since)&&Number.isFinite(bar.until))))
}
const played=(reading:Reading|null)=>reading?.played!==false&&reading?.oneShot===undefined
const hit=(reading:Hit|undefined)=>reading&&(Number.isFinite(reading.since)||Number.isFinite(reading.until))?reading:null
const readers=Object.freeze({
  cycle:Object.freeze({kind:"cycle",read:(r:Reading|null)=>r?.tap&&r.beat&&r.tempo>0?r:null} as const),
  tap:event(r=>steady(r)?r!.tap:null,true),
  "played.tap":event(r=>played(r)&&steady(r)?r!.tap:null,true),
  "played.bar":event(r=>played(r)&&steady(r)?r!.bar:null,true),
  lead:event(r=>r?.oneShot!==undefined?hit(r.lead):null),
  "played.cycle":Object.freeze({kind:"cycle",weighted:true,read:(r:Reading|null)=>played(r)&&r?.tap&&r.beat&&r.tempo>0?r:null} as const),
  "lead.stroke":Object.freeze({kind:"cycle",oneShot:true,read:(r:Reading|null)=>r?.oneShot!==undefined?r:null} as const),
  bar:event(r=>steady(r)?r!.bar:null,true),
  low:event(r=>hit(r?.low)),
  // Preserve the restrained size of a live accent instead of applying full kick strength.
  "low.accent":Object.freeze({kind:"event",read:(r:Reading|null)=>hit(r?.low),gain:.45} as const),
  mid:event(r=>hit(r?.mid)),
  lift:event(r=>hit(r?.lift)),
  voice:level((_r,_l,_c,voice)=>voice?.level??null),
  "lead.event":Object.freeze({...event((_r,_l,_c,_v,cast)=>cast?.leadEvent??null),tracksPart:true}),
  "lead.swell":level((_r,_l,_c,_v,cast)=>cast?.swell??null),
  presence:level((_r,_l,_c,_v,cast)=>cast?.presence??null),
  place:Object.freeze({kind:"event",signed:true,read:(_r:Reading|null,_l:LiveSignals|null,_c:Cue|null,_v:VoiceReading|null,cast:Cast|null)=>cast?.place??null} as const),
  rise:event((_r,_l,_c,_v,cast)=>cast?.rise??null),
  "movement.arrival":event((_r,_l,_c,_v,cast)=>cast?.movement?.arrival??null),
  "movement.draw":level((_r,_l,_c,_v,cast)=>cast?.movement?.draw??null),
  "movement.register":level((_r,_l,_c,_v,cast)=>cast?.movement?.register??null),
  heartbeat:event((_r,_l,_c,_v,cast)=>cast?.heartbeat??null),
  "song.drive":level((_r,_l,_c,_v,cast)=>cast?.drive??null), "song.tone":level((_r,_l,_c,_v,cast)=>cast?.tone??null),
  "voice.line":event((_r,_l,_c,voice)=>voice?.line??null),
  "live.beat":Object.freeze({kind:"event",live:"accent",read:(_r:Reading|null,l:LiveSignals|null)=>l} as const),
  "live.pulse":Object.freeze({kind:"event",live:"pulse",read:(_r:Reading|null,l:LiveSignals|null)=>l} as const),
  "live.drop":Object.freeze({kind:"event",live:"relay",read:(_r:Reading|null,l:LiveSignals|null)=>l} as const),
  "live.slow":level((_r,l)=>l?.level??null),
  "live.texture":level((_r,l)=>l?l.reduced?0:Math.min(1,l.mid*1.8+l.air*.6):null),
  "live.swell":level((_r,l)=>l?.swell??null),
  "live.snare":level((_r,l)=>l?.snare??null),
  "live.accent":level((_r,l)=>l?(l.accent??0):null),
  "live.wakeAccent":level((_r,l)=>l?(l.accent??l.pulse):null),
  "live.kick":level((_r,l)=>l?.kick??null),
  "cue.gather":cueLevel("gather"), "cue.release":cueLevel("release"),
  "cue.hush":cueLevel("hush"), "cue.peak":cueLevel("peak"),
  level:level(r=>r?.level??null), bass:level(r=>r?.bass??null),
  density:level(r=>r?.stir??null), "register.slow":level(r=>r?.slowRegister??null),
  air:level(r=>r?.air??null),
  "live.bass":level((_r,l)=>l?.bass??null), "live.mid":level((_r,l)=>l?.mid??null),
  "live.air":level((_r,l)=>l?.air??null), "live.energy":level((_r,l)=>l?.energy??null),
  "prepared.bass":standIn(r=>r.kickLevel,.26,.93), "prepared.air":standIn(r=>r.airLevel,0,.46),
  "prepared.energy":standIn(r=>r.level,.29,.65),
} satisfies Readonly<Record<string,Source>>)

const PARTS=["pulse","low","line","voice","air","song"] as const
const RUNGS=["note","pulse","bar","phrase","section","song","level"] as const
type Part=typeof PARTS[number]
type Rung=typeof RUNGS[number]
const sourceMusic={
  cycle:["pulse","pulse"],tap:["pulse","pulse"],"played.tap":["pulse","pulse"],"played.bar":["pulse","bar"],
  lead:["line","note"],"played.cycle":["pulse","pulse"],"lead.stroke":["line","note"],bar:["pulse","bar"],
  low:["low","note"],"low.accent":["low","note"],mid:["line","note"],lift:["song","section"],
  voice:["voice","level"],"voice.line":["voice","phrase"],
  "lead.event":["song","phrase"],"lead.swell":["song","level"],presence:["song","level"],place:["song","section"],rise:["song","section"],heartbeat:["low","pulse"],"song.drive":["song","song"],"song.tone":["song","song"],
  "movement.arrival":["song","section"],"movement.draw":["song","section"],"movement.register":["song","section"],
  "live.beat":["pulse","pulse"],"live.pulse":["pulse","pulse"],"live.drop":["pulse","pulse"],
  "live.slow":["song","level"],"live.texture":["air","level"],"live.swell":["song","level"],"live.snare":["pulse","level"],
  "live.accent":["pulse","level"],"live.wakeAccent":["pulse","level"],"live.kick":["low","level"],
  "cue.gather":["song","level"],"cue.release":["song","level"],"cue.hush":["song","level"],"cue.peak":["song","level"],
  level:["song","level"],bass:["low","level"],density:["song","level"],"register.slow":["line","level"],air:["air","level"],
  "live.bass":["low","level"],"live.mid":["line","level"],"live.air":["air","level"],"live.energy":["song","level"],
  "prepared.bass":["low","level"],"prepared.air":["air","level"],"prepared.energy":["song","level"]
} as const satisfies Record<keyof typeof readers,readonly [Part,Rung]>
type TaggedSource=Source&Readonly<{part:Part,rung:Rung}>
export const SOURCES=Object.freeze(Object.fromEntries(Object.entries(readers).map(([name,source])=>{
  const [part,rung]=sourceMusic[name as keyof typeof readers]
  return [name,Object.freeze({...source,part,rung})]
})) as Readonly<Record<keyof typeof readers,TaggedSource>>)

export const CYCLE_IDS=["tap","two-taps","bar","two-bars"] as const
export type CycleId=typeof CYCLE_IDS[number]
export type Spread="canon"|"unison"
type Link=Readonly<{drive:string,from:readonly string[],duck?:number}>
type CycleRow=Link&Readonly<{sizes:readonly CycleId[],spread:Spread,land:number,pull:number,unison?:string}>
type DecayRow=Link&Readonly<{decay:number}>
export type PatchRow=Link|CycleRow|DecayRow
export type Patch=readonly PatchRow[]
export type Cycle={id:CycleId,phase:number,period:number,taps:number}
type Fed={source:string|null}
type CycleDrive=Fed&{oneShot?:Reading["oneShot"],finishCycle?:boolean,lock:number,tempo:number,land:number,pull:number,spread:Spread,count:number,cycles:Cycle[]}
type LandmarkPulse={count:number,since:number,strength:number,level?:number}
type LegacyLandmark={previous:number,last:number,count:number,strength:number}
type PollLandmark=((time:number)=>LandmarkPulse)&{legacyState?:LegacyLandmark}
type EventDrive=Fed&{since:number,until:number,count:number,fresh:boolean,strength:number,
  part?:Lead,eventCount?:number,eventAge?:number,eventStrength?:number,gain?:number,sample?:PollLandmark}
type LevelDrive=Fed&{value:number,known:boolean,weight?:number}
export type DriveValue=CycleDrive|EventDrive|LevelDrive
export type DriveFrame<D extends Drives=Drives>={[K in keyof D]:
  D[K]["kind"] extends "cycle"?CycleDrive:D[K]["kind"] extends "event"?EventDrive:D[K]["kind"] extends "level"?LevelDrive:DriveValue}

function descriptor(value:object,key:PropertyKey):PropertyDescriptor|undefined{
  const d=Object.getOwnPropertyDescriptor(value,key)
  return d?.enumerable&&"value" in d?d:undefined
}
function plain(value:unknown,keys:readonly string[],name:string):Record<string,unknown>{
  if(value===null||typeof value!=="object"||
      ![null,Object.prototype].includes(Object.getPrototypeOf(value))||
      Reflect.ownKeys(value).length!==keys.length||keys.some(key=>!descriptor(value,key)))
    throw RangeError("Invalid "+name+" fields")
  return value as Record<string,unknown>
}
function array(value:unknown,name:string,max:number):unknown[]{
  if(!Array.isArray(value)||value.length>max||Reflect.ownKeys(value).length!==value.length+1)
    throw RangeError("Invalid "+name)
  for(let i=0;i<value.length;i++)if(!descriptor(value,i))throw RangeError("Invalid "+name)
  return value
}
function isSize(value:unknown):value is CycleId{
  return typeof value==="string"&&(CYCLE_IDS as readonly string[]).includes(value)
}
const fraction=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1

type SourceContext=Readonly<{reading:Reading|null,live:LiveSignals|null,cue:Cue|null,voice:VoiceReading|null,cast:Cast|null,world:unknown}>
type CallerSource=Readonly<({kind:"cycle",read:(frame:SourceContext)=>Reading|null}|
  {kind:"event",read:(frame:SourceContext)=>Near|null}|{kind:"level",read:(frame:SourceContext)=>number|null})&{part:Part,rung:Rung}>
export type CallerSources=Readonly<Record<string,CallerSource>>
function boundSources(extra?:CallerSources):Readonly<Record<string,TaggedSource>>{
  if(extra===undefined)return SOURCES
  if(!extra||![null,Object.prototype].includes(Object.getPrototypeOf(extra)))throw RangeError("Invalid caller sources")
  const sources:Record<string,TaggedSource>=Object.assign(Object.create(null),SOURCES)
  for(const name of Reflect.ownKeys(extra)){
    if(typeof name!=="string"||!name||Object.hasOwn(sources,name))throw RangeError("Repeated or invalid source")
    const input=plain(descriptor(extra,name)?.value,["kind","part","rung","read"],"caller source") as CallerSource
    if(!PARTS.includes(input.part)||!RUNGS.includes(input.rung)||typeof input.read!=="function")
      throw RangeError("Caller source must name a musical part, rung and reader")
    const reader=<R,>(read:(frame:SourceContext)=>R)=>(
      reading:Reading|null,live:LiveSignals|null,cue:Cue|null,voice:VoiceReading|null,cast:Cast|null,world?:unknown
    )=>read({reading,live,cue,voice,cast,world})
    if(input.kind==="cycle")sources[name]={kind:input.kind,part:input.part,rung:input.rung,read:reader(input.read)}
    else if(input.kind==="event")sources[name]={kind:input.kind,part:input.part,rung:input.rung,read:reader(input.read)}
    else if(input.kind==="level")sources[name]={kind:input.kind,part:input.part,rung:input.rung,read:reader(input.read)}
    else throw RangeError("Invalid source kind")
  }
  return sources
}

const accentSources=new Set(["live.accent","live.wakeAccent","live.kick","live.snare",
  "live.swell","cue.release"])
/** Check and copy replayable JSON, so editing data cannot mutate a running patch. */
export function check(patch:unknown,drives:Drives,extra?:CallerSources):Patch{
  return validate(patch,drives,boundSources(extra))
}
function validate(patch:unknown,drives:Drives,sources:Readonly<Record<string,TaggedSource>>):Patch{
  if(drives===null||typeof drives!=="object"||
      ![null,Object.prototype].includes(Object.getPrototypeOf(drives)))
    throw RangeError("Invalid drive declarations")
  let modulators=0
  for(const id of Reflect.ownKeys(drives)){
    const spec=descriptor(drives,id)?.value
    if(typeof id!=="string"||spec===null||typeof spec!=="object")throw RangeError("Invalid drive")
    plain(spec,["kind","rest",...["direct","channel","pulse","reportsPart","reportsGain","duckModulator","accentFeeds","landmark"].filter(key=>Object.hasOwn(spec,key))],"drive")
    if(!["cycle","event","level"].includes(spec.kind)||!fraction(spec.rest)||
        (Object.hasOwn(spec,"direct")&&typeof spec.direct!=="boolean")||
        (Object.hasOwn(spec,"channel")&&!["motion","colour"].includes(spec.channel))||
        (Object.hasOwn(spec,"pulse")&&(typeof spec.pulse!=="boolean"||spec.pulse&&spec.channel!=="motion"))||
        (spec.kind==="event"&&spec.direct))throw RangeError("Invalid drive")
    for(const flag of ["reportsPart","reportsGain","duckModulator"] as const){
      if(Object.hasOwn(spec,flag)&&(typeof spec[flag]!=="boolean"||(spec[flag]&&spec.kind!==(flag==="duckModulator"?"level":"event"))))
        throw RangeError("Invalid drive property: "+flag)
    }
    if(spec.duckModulator&&++modulators>1)throw RangeError("Multiple duck modulators")
    if(Object.hasOwn(spec,"accentFeeds")){
      const feeds=array(spec.accentFeeds,"accent feeds",Object.keys(sources).length)
      if(spec.channel!=="colour"||new Set(feeds).size!==feeds.length||feeds.some(name=>typeof name!=="string"||!Object.hasOwn(sources,name)))
        throw RangeError("Invalid accent feeds")
    }
    if(Object.hasOwn(spec,"landmark")){
      if(spec.kind!=="event"||!spec.landmark||typeof spec.landmark!=="object")throw RangeError("Invalid landmark")
      const rule=plain(spec.landmark,["start","threshold",...["strict","gap","peak","levelOnly"].filter(key=>Object.hasOwn(spec.landmark!,key))],"landmark")
      if(typeof rule.start!=="number"||!Number.isFinite(rule.start)||!fraction(rule.threshold)||
        ["strict","levelOnly"].some(key=>Object.hasOwn(rule,key)&&typeof rule[key]!=="boolean")||
        (Object.hasOwn(rule,"gap")&&(typeof rule.gap!=="number"||!Number.isFinite(rule.gap)||rule.gap<0))||
        (Object.hasOwn(rule,"peak")&&!fraction(rule.peak)))throw RangeError("Invalid landmark")
    }
  }
  const seen=new Set<string>(), rows:PatchRow[]=[]
  for(const entry of array(patch,"patch",Object.keys(drives).length)){
    const drive=entry&&typeof entry==="object"?descriptor(entry,"drive")?.value:undefined
    if(typeof drive!=="string"||!Object.hasOwn(drives,drive))throw RangeError("Unknown drive")
    if(seen.has(drive))throw RangeError("Duplicate drive "+drive)
    seen.add(drive)
    const spec=drives[drive]!
    const hasDecay=Object.hasOwn(entry as object,"decay")
    const hasDuck=Object.hasOwn(entry as object,"duck")
    const keys=spec.kind==="cycle"?["drive","from","sizes","spread","land","pull"]:
      hasDecay?["drive","from","decay"]:["drive","from"]
    if(hasDuck)keys.push("duck")
    const hasUnison=Object.hasOwn(entry as object,"unison")
    if(hasUnison&&spec.kind==="cycle")keys.push("unison")
    const row=plain(entry,keys,"patch row")
    const duck=row.duck
    if(hasDuck&&(!fraction(duck)||spec.duckModulator))throw RangeError("Invalid duck")
    const from=array(row.from,"sources",Object.keys(sources).length)
    if(!from.length||new Set(from).size!==from.length)throw RangeError("Missing or repeated source")
    if(hasDuck&&from.some(id=>id==="cue.hush"||id==="cue.gather"))throw RangeError("Invalid duck: the hush cannot duck itself or its gather")
    let converts=false,hasPulse=false
    for(const id of from){
      if(typeof id!=="string"||!Object.hasOwn(sources,id))throw RangeError("Unknown source")
      const source=sources[id]!
      if(!PARTS.includes(source.part)||!RUNGS.includes(source.rung))throw RangeError("Source must name a musical part and rung")
      const pulse=source.kind!=="level"||accentSources.has(id)
      hasPulse||=pulse
      if(spec.channel==="colour"&&pulse&&!spec.accentFeeds?.includes(id))
        throw RangeError("Colour drive cannot read an event or accent: "+drive)
      if(source.kind==="event"&&spec.kind==="level"){
        if(source.live)throw RangeError("Live events cannot feed levels")
        converts=true;continue
      }
      if(source.kind!==spec.kind)throw RangeError("Source and drive kind mismatch")
    }
    if(spec.channel==="motion"&&spec.pulse&&!hasPulse)
      throw RangeError("Motion pulse needs an event or accent: "+drive)
    const decay=row.decay
    if(converts?typeof decay!=="number"||!Number.isFinite(decay)||decay<=0||decay>60:hasDecay)
      throw RangeError("Invalid event-to-level decay")
    const link={drive,from:Object.freeze(from.slice()) as Link["from"],...(hasDuck?{duck:duck as number}:{})}
    if(spec.kind!=="cycle"){rows.push(Object.freeze(converts?{...link,decay:decay as number}:link));continue}
    const {sizes,spread,land,pull,unison}=row
    if(hasUnison&&(typeof unison!=="string"||!Object.hasOwn(sources,unison)||sources[unison]?.kind!=="level"||
       !PARTS.includes(sources[unison]!.part)||!RUNGS.includes(sources[unison]!.rung)))
      throw RangeError("Cycle unison must use a level source")
    const bank=array(sizes,"cycle sizes",CYCLE_IDS.length)
    if((spread!=="canon"&&spread!=="unison")||!bank.length||
       !bank.every(isSize)||new Set(bank).size!==bank.length)throw RangeError("Invalid cycle")
    if(!fraction(land)||typeof pull!=="number"||!Number.isFinite(pull)||pull<=0||pull>60)
      throw RangeError("Invalid landing or pull")
    rows.push(Object.freeze({...link,sizes:Object.freeze(bank.slice()),spread,land,pull,...(hasUnison?{unison:unison as string}:{})}))
  }
  return Object.freeze(rows)
}

const landmarkProjection=new WeakMap<EventDrive,{legacy:boolean}>()
function prepareLandmark(rule:LandmarkRule,drive:EventDrive):void{
  const mode={legacy:false}
  landmarkProjection.set(drive,mode)
  const old={previous:0,last:rule.start,count:0,strength:0}
  const out:LandmarkPulse={count:0,since:Infinity,strength:0}
  const sample=(time:number)=>{
    if(!mode.legacy){
      out.count=drive.eventCount??0
      out.since=drive.eventAge??Infinity
      out.strength=drive.eventStrength??0
      out.level=out.strength*Math.exp(-.004*out.since)
      return out
    }
    const pulse=drive.strength
    const crossing=rule.strict?pulse>rule.threshold&&old.previous<=rule.threshold:pulse>=rule.threshold&&old.previous<rule.threshold
    if(!rule.levelOnly&&crossing&&(rule.gap===undefined||time-old.last>rule.gap)){
      old.last=time;old.count++;old.strength=rule.peak??pulse
    }
    old.previous=pulse
    out.count=old.count;out.since=old.count?(time-old.last)*1000:Infinity;out.strength=old.strength
    out.level=rule.levelOnly?pulse:undefined
    return out
  }
  Object.defineProperty(sample,"legacyState",{value:old})
  Object.defineProperty(drive,"sample",{value:sample})
}

// A loading frame can outlive its binder. Copy its observation, not a
// mutable projection or a pulse object shared with the new frame.
export function carryLandmark(legacy:boolean,target:DriveValue,previous:DriveValue):void{
  if(!("since" in target)||!("since" in previous))return
  const into=target.sample?.legacyState,from=previous.sample?.legacyState
  if(!into)return
  const count=Math.max(from?.count??0,previous.eventCount??0)
  if(legacy){
    if(from)Object.assign(into,from)
    if(count>into.count){into.count=count;into.previous=previous.strength}
  }else{
    target.eventCount=count
    target.eventAge=previous.eventAge??Infinity
    target.eventStrength=previous.eventStrength??0
  }
}

export function blank<D extends Drives>(drives:D):DriveFrame<D>{
  const out:Record<string,DriveValue>=Object.create(null)
  for(const [id,drive] of Object.entries(drives)){
    if(drive.kind==="cycle"){
      out[id]={source:null,lock:drive.rest,tempo:0,land:0,pull:0,spread:"unison",count:0,
        cycles:CYCLE_IDS.map(id=>({id,phase:0,period:0,taps:0}))}
    }else if(drive.kind==="event"){
      const frame:EventDrive={source:null,since:Infinity,until:Infinity,count:0,fresh:false,strength:drive.rest}
      if(drive.reportsPart)frame.part=null
      Object.defineProperties(frame,{
        eventCount:{value:0,writable:true},eventAge:{value:Infinity,writable:true},eventStrength:{value:0,writable:true}
      })
      if(drive.reportsGain)Object.defineProperty(frame,"gain",{value:1,writable:true})
      if(drive.landmark)prepareLandmark(drive.landmark,frame)
      out[id]=frame
    }else{
      const frame={source:null,value:drive.rest,known:false}
      if(drive.direct)Object.defineProperty(frame,"weight",{value:0,writable:true})
      out[id]=frame
    }
  }
  return out as DriveFrame<D>
}
const LOCK_EASE_PER_SECOND=10
const LEVEL_SWITCH_SECONDS=.25
const turns=(n:number,period:number)=>((n%period)+period)%period
const within=(x:number)=>Math.max(0,Math.min(1,x))
const SUPPORT_FLOOR=.125, SUPPORT_RANGE=.375, SUPPORT_EASE_PER_SECOND=2
const rhythmicSupport=(carried:number|null|undefined):number=>
  typeof carried==="number"&&Number.isFinite(carried)?within((carried-SUPPORT_FLOOR)/SUPPORT_RANGE):1
// Hit strengths are normalized by the reader; a timed lane has no weight.
const eventStrength=(event:Near,signed=false):number=>"last" in event?signed?(event as Hit).last:within((event as Hit).last):1
function eventPeriod(event:Near,fallback:number):number{
  const {since,until,phase}=event
  if(Number.isFinite(since)&&Number.isFinite(until)&&since+until>0)return since+until
  if(Number.isFinite(until)&&until>0&&phase<1)return until/(1-phase)
  if(Number.isFinite(since)&&since>0&&phase>0&&phase<1)return since/phase
  return fallback
}
function put(cycle:Cycle,id:CycleId,phase:number,period:number,taps:number):void{
  cycle.id=id;cycle.phase=phase;cycle.period=period;cycle.taps=taps
}

function cycleStep(target:CycleDrive,row:CycleRow|undefined,reading:Reading|null,dt:number,rest:number,barOnly=false,direct=false,scale=1):void{
  if(direct&&!reading&&target.lock>rest)return
  target.count=0
  target.tempo=0
  target.land=row?.land??0
  target.pull=row?.pull??0
  target.spread=row?.spread??"unison"
  if(!row||!reading?.tap||!reading.beat){target.lock=rest;return}
  const {tap,bar,beat,steady,tempo,inBar,ofBar,barOrdinal}=reading
  target.tempo=tempo
  const beatPeriod=60/tempo
  // Observed counts retain the integer thinning stride at the final tap.
  const observedStride=tap.count>1?Math.max(1,Math.round(beat.count/tap.count)):1
  const tapPeriod=eventPeriod(tap,beatPeriod*observedStride)
  const stride=Math.max(1,Math.round(tapPeriod/beatPeriod))
  const metered=Boolean(bar&&ofBar>0&&(barOnly||ofBar%stride===0))
  const tapsPerBar=metered?(barOnly?ofBar:ofBar/stride):0
  const barFraction=metered?within((inBar+beat.phase)/ofBar):0
  const barPeriod=bar?eventPeriod(bar,ofBar*beatPeriod):0
  const canPair=metered&&ofBar!==3&&ofBar!==6&&tapsPerBar%2===0
  for(let i=0;i<row.sizes.length;i++){
    const id=row.sizes[i]!
    if(id==="tap"){
      put(target.cycles[target.count++]!,id,tap.phase,tapPeriod,1)
    }else if(id==="two-taps"){
      if(canPair){
        const tapInBar=Math.min(tapsPerBar-1,Math.floor(inBar/stride))
        put(target.cycles[target.count++]!,id,(tapInBar%2+tap.phase)/2,tapPeriod*2,2)
      }
    }else if(metered&&bar){
      const two=id==="two-bars"
      const phase=two?(turns(barOrdinal,2)+barFraction)/2:barFraction
      put(target.cycles[target.count++]!,id,phase,barPeriod*(two?2:1),tapsPerBar*(two?2:1))
    }
  }
  const wanted=Number.isFinite(steady)?within(steady):0
  const supported=wanted*scale
  target.lock=wanted>0&&target.count>0
    ? direct?supported:target.lock+(supported-target.lock)*(-Math.expm1(-dt*LOCK_EASE_PER_SECOND)):rest
}
const DIRECT_SECONDS=.25
const SPREAD_EASE_SECONDS=2
const knownTime=(n:number)=>Number.isFinite(n)&&n>=0||n===Infinity
function validEvent(sample:Near,signed=false):boolean{
  return Number.isSafeInteger(sample.count)&&sample.count>=0&&knownTime(sample.since)&&
    knownTime(sample.until)&&fraction(sample.phase)&&(!("last" in sample)||(signed?typeof sample.last==="number"&&Math.abs(sample.last)<=1:fraction(sample.last)))
}
type Input={name:string,source:Source,count:number,valid:boolean,crossed:boolean,part?:Lead}
type Resolved={id:string,spec:Drive,row:PatchRow|undefined,inputs:readonly Input[],
  direct:boolean,bars:boolean,levelEaseLeft:number,seen:boolean,duck:number,decay:number,morph:number,start:number,startWeight:number,unscaled:number,lastEventSource:string|null,spread:Spread|null,spreadAge:number}
export function play<D extends Drives>(patch:unknown,drives:D,extra?:CallerSources,legacy=false):
  (reading:Reading|null,live:LiveSignals|null,dt:number,out:DriveFrame<D>,cue?:Cue|null,voice?:VoiceReading|null,company?:Cast|null,world?:unknown)=>DriveFrame<D>{
  const sources=boundSources(extra)
  const checked=validate(patch,drives,sources)
  const rows=new Map(checked.map(row=>[row.drive,row]))
  const declared=Object.entries(drives)
  const duckIndex=declared.findIndex(([,drive])=>drive.duckModulator)
  // Resolve the modulator before any consumer, regardless of row order.
  if(duckIndex>0)declared.unshift(declared.splice(duckIndex,1)[0]!)
  const links:Resolved[]=declared.map(([id,spec])=>{
    const row=rows.get(id)
    const bars=spec.kind==="cycle"&&Boolean(row)&&(row as CycleRow).sizes.every(size=>size==="bar"||size==="two-bars")
    return {id,spec,row,inputs:row?.from.map(name=>({name,source:sources[name]!,count:0,valid:false,crossed:false}))??[],
      direct:spec.direct===true,bars,levelEaseLeft:0,seen:false,duck:row?.duck??0,decay:row&&"decay" in row?row.decay:0,morph:1,start:spec.rest,startWeight:0,unscaled:spec.rest,lastEventSource:null,spread:null,spreadAge:SPREAD_EASE_SECONDS}
  })
  let clock=0,observedClock=false,support=1,recording:string|undefined
  return (reading,live,dt,out,cue=null,voice=null,company=null,world)=>{
    const nextRecording=readingRecording(reading),songChanged=nextRecording!==undefined&&recording!==undefined&&nextRecording!==recording
    if(nextRecording!==undefined)recording=nextRecording
    const targetFrame=out as Record<string,DriveValue>
    const stepTime=Math.max(0,Number.isFinite(dt)?dt:0)
    const previousClock=clock
    clock=Number.isFinite(live?.time)?live!.time!:live?.playing===false?clock:clock+stepTime
    const audioGap=live?.reset||live?.playing===false?0:observedClock?Math.max(0,clock-previousClock):stepTime
    const wantedSupport=rhythmicSupport(reading?.carried)
    if(!observedClock||live?.reset)support=wantedSupport
    else if(live?.playing!==false&&!live?.reduced)
      support+=(wantedSupport-support)*(-Math.expm1(-stepTime*SUPPORT_EASE_PER_SECOND))
    observedClock=true
    const useCue=live?.playing===false||live?.reduced?null:cue
    let restDuck=0
    for(let i=0;i<links.length;i++){
      const link=links[i]!,target=targetFrame[link.id]!,previous=target.source
      const boot=!link.seen&&previous!==null
      const gain=1-link.duck*restDuck
      if(link.direct&&link.row&&live?.playing===false&&!live.reduced&&!live.reset)continue
      let name:string|null=null, source:Source|null=null, sample:Reading|Near|LiveSignals|number|null=null
      let crossed=false
      for(let j=0;j<link.inputs.length&&(!source||link.spec.kind==="event");j++){
        const candidate=link.inputs[j]!, kind=candidate.source
        if(link.direct&&live?.reduced)break
        const value=kind.read(reading,live,useCue,voice,company,world)
        // A row of whole bars has nothing to follow until the bar length is known.
        if(link.bars&&(!hasBar(reading)||!steady(reading)))continue
        let active=value!==null&&(typeof value!=="number"||Number.isFinite(value))
        if(kind.kind==="event"&&active){
          if(kind.live){
            const signal=value as LiveSignals
            const count=kind.live==="relay"?signal.relayCount??0:signal.count
            const ringing=kind.live==="relay"?Boolean(signal.relay):signal.beat
            const strength=kind.live==="accent"?(signal.accent??signal.kick):kind.live==="relay"?Number(ringing):signal.pulse
            active=Number.isSafeInteger(count)&&count>=0&&fraction(strength)
            if(active){
              candidate.crossed=ringing&&(live?.reset||!candidate.valid||count!==candidate.count)
              candidate.count=count
            }
          }else{
            const event=value as Near
            active=validEvent(event,kind.signed)
            if(active){
              // A newly seen lane must not replay attacks before this tick or a seek.
              const withinTick=event.count>0&&event.since<=(live?.reset?1e-9:audioGap+1e-9)
              const part=kind.tracksPart?company?.lead:undefined
              candidate.crossed=live?.reset||!candidate.valid||candidate.part!==part?withinTick:Number.isFinite(event.since)&&event.count>candidate.count
              candidate.part=part
              candidate.count=event.count
            }
          }
        }
        if(kind.kind==="event"&&link.spec.kind==="event"){
          candidate.valid=active
          if(!active)candidate.crossed=false
        }
        if(active&&!source){name=candidate.name;source=kind;sample=value;crossed=candidate.crossed}
      }
      target.source=name?.startsWith("played.")?name.slice(7):name
      if(link.direct){
        const drive=target as LevelDrive|CycleDrive
        if(!link.row||live?.reduced){link.morph=1;link.start=link.spec.rest;link.startWeight=0}
        else if(live?.reset||Boolean(previous)!==Boolean(name)){
          link.morph=0
          link.start=live?.reset?link.spec.rest:"lock" in drive?drive.lock:link.seen?link.unscaled:drive.value
          if("lock" in drive){if(live?.reset)drive.lock=link.spec.rest}
          else link.startWeight=live?.reset?0:drive.weight??0
        }
        if("lock" in drive){
          if(!link.row||live?.reduced)drive.lock=link.spec.rest
          cycleStep(drive,link.row as CycleRow|undefined,sample as Reading|null,stepTime,link.spec.rest,link.bars,true,support*gain)
          if(sample===null){
            drive.lock=link.spec.rest
            if(live?.reduced)drive.count=0
          }
        }else{
          drive.value=sample===null?link.spec.rest:sample as number
          drive.known=sample!==null
          drive.weight=Number(drive.known)
        }
        if(link.morph<1){
          const wanted="lock" in drive?drive.lock:drive.value
          link.morph=Math.min(1,link.morph+stepTime/DIRECT_SECONDS)
          const value=link.start+(wanted-link.start)*link.morph
          if("lock" in drive)drive.lock=value
          else{
            drive.value=value
            // A centered consumer can ease its neutral point by the same
            // amount, instead of racing to or jumping away from zero.
            drive.weight=link.startWeight+(drive.weight!-link.startWeight)*link.morph
          }
        }
        if("lock" in drive&&sample===null&&drive.lock===link.spec.rest)drive.count=0
        if("value" in drive){link.unscaled=drive.value;drive.value*=gain}
      }else if(link.spec.kind==="cycle"){
        const drive=target as CycleDrive, prepared=sample as Reading|null
        if(source?.kind==="cycle"&&source.oneShot){
          cycleStep(drive,link.row as CycleRow|undefined,null,stepTime,link.spec.rest)
          for(let i=0;i<CYCLE_IDS.length;i++)put(drive.cycles[i]!,CYCLE_IDS[i]!,0,0,0)
          drive.oneShot=live?.reduced?null:prepared!.oneShot
          if(prepared?.finishCycle!==undefined)drive.finishCycle=prepared.finishCycle&&!live?.reduced
          else delete drive.finishCycle
        }else{
          delete drive.oneShot
          delete drive.finishCycle
          cycleStep(drive,link.row as CycleRow|undefined,prepared,stepTime,link.spec.rest,false,false,
            support*gain*(source?.kind==="cycle"&&source.weighted?prepared?.cycleWeight??1:1))
        }
        const unison=(link.row as CycleRow|undefined)?.unison, mode=unison?sources[unison]:null
        if(mode?.kind==="level"){
          if((mode.read(reading,live,useCue,voice,company,world)??0)>.5)drive.spread="unison"
          // The spread itself changes at the cue. Give the swimmer's existing
          // pull time to acquire the new offset instead of tugging it a full phase.
          if(live?.reset||songChanged)link.spreadAge=SPREAD_EASE_SECONDS
          else if(link.spread!==null&&drive.spread!==link.spread)link.spreadAge=0
          else if(live?.playing!==false)link.spreadAge=Math.min(SPREAD_EASE_SECONDS,link.spreadAge+stepTime)
          link.spread=drive.spread
          drive.pull*=(link.spreadAge/SPREAD_EASE_SECONDS)**2
        }
      }else if(link.spec.kind==="event"){
        const drive=target as EventDrive, mode=landmarkProjection.get(drive)
        if(mode)mode.legacy=legacy
        if(link.spec.reportsPart)drive.part=link.row?company?.lead??null:null
        drive.fresh=false
        if(source?.kind==="event"&&source.live){
          const signal=sample as LiveSignals
          const ringing=source.live==="relay"?Boolean(signal.relay):signal.beat
          drive.fresh=legacy?ringing:crossed&&(!boot||live?.reset||drive.count!==(source.live==="relay"?signal.relayCount??0:signal.count))
          drive.since=ringing?0:Infinity
          drive.until=Infinity
          drive.count=source.live==="relay"?signal.relayCount??0:signal.count
          drive.strength=source.live==="accent"?(signal.accent??signal.kick):source.live==="relay"?Number(ringing):signal.pulse
        }else if(sample!==null){
          const event=sample as Near
          drive.fresh=crossed&&!boot
          drive.since=event.since*1000
          drive.until=event.until*1000
          drive.count=event.count
          drive.strength=eventStrength(event,source?.kind==="event"&&source.signed)*(source?.kind==="event"?(source.gain??1)*(source.supported?support:1):1)
        }else{
          drive.since=drive.until=Infinity
          drive.count=0
          drive.strength=link.spec.rest
        }
        drive.strength*=gain
        if(link.spec.reportsGain)drive.gain=gain
        {
          const age=!link.row||live?.reset||live?.reduced?Infinity:(drive.eventAge??Infinity)+audioGap*1000
          // Two adjacent sources can describe the same physical hit. Passing
          // through an already-observed onset must not play it a second time.
          const newEvent=drive.fresh&&(live?.playing!==false||legacy)&&
            (legacy?crossed:link.lastEventSource===name||Math.abs(age-drive.since)>1)
          if(!legacy)drive.fresh=newEvent
          drive.eventAge=newEvent?drive.since:age
          drive.eventCount=(drive.eventCount??0)+(newEvent?1:0)
          if(newEvent){drive.eventStrength=drive.strength;link.lastEventSource=name}
          else if(!Number.isFinite(age))drive.eventStrength=0
        }
      }else{
        const drive=target as LevelDrive
        let value=sample===null?link.spec.rest:sample as number
        if(source?.kind==="event"){
          // Prepared decay uses recording age, even through pause and seek.
          const event=sample as Near
          value=eventStrength(event,source.signed)*(source.gain??1)*(source.supported?support:1)*Math.exp(-link.decay*event.since)
        }
        const switched=(link.seen||previous!==null)&&previous!==name
        // Compare recordings, not reset (which is also emitted on seeks).
        if(!link.row||legacy||(live?.reset&&!songChanged))link.levelEaseLeft=0
        else if(switched||songChanged&&link.seen&&source?.kind==="level"&&!name?.startsWith("live."))
          link.levelEaseLeft=LEVEL_SWITCH_SECONDS
        if(link.levelEaseLeft>0 && !link.direct){
          const prior=link.seen?link.unscaled:drive.value
          const spend=boot||live?.reset?0:Math.min(stepTime,link.levelEaseLeft)
          link.unscaled=spend===link.levelEaseLeft?value:prior+(value-prior)*(spend/link.levelEaseLeft)
          link.levelEaseLeft-=spend
        }else {link.unscaled=value;link.levelEaseLeft=0}
        drive.value=link.unscaled*gain
        drive.known=sample!==null
      }
      if(link.spec.duckModulator&&link.row&&"value" in target)restDuck=within(target.value)
      link.seen=true
    }
    return out
  }
}
