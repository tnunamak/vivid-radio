import type {Hit,Near,Reading} from "./reading.mjs"

export type Drive=Readonly<{kind:"cycle"|"event"|"level",rest:number}>
type Drives=Readonly<Record<string,Drive>>
const declare=<K extends Drive["kind"]>(kind:K)=>Object.freeze({kind,rest:0})
export const DRIVES=Object.freeze({
  stroke:declare("cycle"), front:declare("event"), palace:declare("event"), orrery:declare("event"),
  arbor:declare("event"), cetacean:declare("event"), pollinator:declare("event"), pace:declare("level")
})

export type LiveSignals=Readonly<{
  beat:boolean,count:number,pulse:number,accent:number,kick:number,reset:boolean,bass:number,mid:number,air:number,energy:number
}>
type ReadSource<T>=(reading:Reading|null,live:LiveSignals|null)=>T|null
type Source=Readonly<{kind:"cycle",read:ReadSource<Reading>}|
  {kind:"event",read:ReadSource<Near|LiveSignals>,live?:"accent"|"pulse"}|{kind:"level",read:ReadSource<number>}>
const event=(read:ReadSource<Near>)=>Object.freeze({kind:"event",read} as const)
const level=(read:ReadSource<number>)=>Object.freeze({kind:"level",read} as const)
const steady=(reading:Reading|null)=>Boolean(reading&&reading.steady>0)
const hit=(reading:Hit|undefined)=>reading&&(Number.isFinite(reading.since)||Number.isFinite(reading.until))?reading:null
export const SOURCES=Object.freeze({
  cycle:Object.freeze({kind:"cycle",read:(r:Reading|null)=>r?.tap&&r.beat&&r.tempo>0?r:null} as const),
  tap:event(r=>steady(r)?r!.tap:null),
  bar:event(r=>steady(r)?r!.bar:null),
  low:event(r=>hit(r?.low)),
  mid:event(r=>hit(r?.mid)),
  lift:event(r=>hit(r?.lift)),
  "live.beat":Object.freeze({kind:"event",live:"accent",read:(_r:Reading|null,l:LiveSignals|null)=>l} as const),
  "live.pulse":Object.freeze({kind:"event",live:"pulse",read:(_r:Reading|null,l:LiveSignals|null)=>l} as const),
  level:level(r=>r?.level??null), bass:level(r=>r?.bass??null), register:level(r=>r?.register??null),
  air:level(r=>r?.air??null), change:level(r=>r?.change??null), spark:level(r=>r?.spark??null),
  "live.bass":level((_r,l)=>l?.bass??null), "live.mid":level((_r,l)=>l?.mid??null),
  "live.air":level((_r,l)=>l?.air??null), "live.energy":level((_r,l)=>l?.energy??null),
} satisfies Readonly<Record<string,Source>>)

const CYCLE_IDS=["tap","two-taps","bar","two-bars"] as const
export type CycleId=typeof CYCLE_IDS[number]
export type Spread="canon"|"unison"
type Link=Readonly<{drive:string,from:readonly (keyof typeof SOURCES)[]}>
type CycleRow=Link&Readonly<{sizes:readonly CycleId[],spread:Spread,land:number,pull:number}>
export type PatchRow=Link|CycleRow
export type Patch=readonly PatchRow[]
export type Cycle={id:CycleId,phase:number,period:number,taps:number}
type Fed={source:string|null}
type CycleDrive=Fed&{lock:number,tempo:number,land:number,pull:number,spread:Spread,count:number,cycles:Cycle[]}
type EventDrive=Fed&{since:number,until:number,count:number,fresh:boolean,strength:number}
type LevelDrive=Fed&{value:number,known:boolean}
type DriveValue=CycleDrive|EventDrive|LevelDrive
export type DriveFrame<D extends Drives=typeof DRIVES>={[K in keyof D]:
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
const sources:Readonly<Record<string,Source>>=SOURCES

/** Check and copy replayable JSON, so editing data cannot mutate a running patch. */
export function check(patch:unknown,drives:Drives=DRIVES):Patch{
  const seen=new Set<string>(), rows:PatchRow[]=[]
  for(const entry of array(patch,"patch",Object.keys(drives).length)){
    const drive=entry&&typeof entry==="object"?descriptor(entry,"drive")?.value:undefined
    if(typeof drive!=="string"||!Object.hasOwn(drives,drive))throw RangeError("Unknown drive")
    if(seen.has(drive))throw RangeError("Duplicate drive "+drive)
    seen.add(drive)
    const spec=drives[drive]!
    if(!["cycle","event","level"].includes(spec.kind)||!fraction(spec.rest))throw RangeError("Invalid drive")
    const row=plain(entry,spec.kind==="cycle"?["drive","from","sizes","spread","land","pull"]:["drive","from"],"patch row")
    const from=array(row.from,"sources",Object.keys(sources).length)
    if(!from.length||new Set(from).size!==from.length)throw RangeError("Missing or repeated source")
    for(const id of from){
      if(typeof id!=="string"||!Object.hasOwn(sources,id))throw RangeError("Unknown source")
      if(sources[id]!.kind!==spec.kind)throw RangeError("Source and drive kind mismatch")
    }
    const link={drive,from:Object.freeze(from.slice()) as Link["from"]}
    if(spec.kind!=="cycle"){rows.push(Object.freeze(link));continue}
    const {sizes,spread,land,pull}=row
    const bank=array(sizes,"cycle sizes",CYCLE_IDS.length)
    if((spread!=="canon"&&spread!=="unison")||!bank.length||
       !bank.every(isSize)||new Set(bank).size!==bank.length)throw RangeError("Invalid cycle")
    if(!fraction(land)||typeof pull!=="number"||!Number.isFinite(pull)||pull<=0||pull>60)
      throw RangeError("Invalid landing or pull")
    rows.push(Object.freeze({...link,sizes:Object.freeze(bank.slice()),spread,land,pull}))
  }
  return Object.freeze(rows)
}

const stroke={drive:"stroke",from:["cycle"],sizes:CYCLE_IDS,spread:"canon",land:.28,pull:16}
const landmarks=["palace","orrery","arbor","cetacean","pollinator"] as const
const ready=landmarks.map(drive=>({drive,from:["bar","tap","low","live.pulse"]}))
export const DEFAULT=check([stroke,{drive:"front",from:["tap","low","live.beat"]},...ready,{drive:"pace",from:["bass","live.bass"]}])
export const LEGACY=check([{drive:"front",from:["live.beat"]},...landmarks.map(drive=>({drive,from:["live.pulse"]})),
  {drive:"pace",from:["live.bass"]}])
export const SEA=DEFAULT
export const UNISON=check([{...stroke,spread:"unison"},...DEFAULT.slice(1)])
export const PATCHES=Object.freeze({default:DEFAULT,legacy:LEGACY,unison:UNISON,sea:DEFAULT,none:LEGACY})
export const patchFor=(name:unknown):Patch=>typeof name==="string"&&Object.hasOwn(PATCHES,name)?PATCHES[name as keyof typeof PATCHES]:DEFAULT

export function blank<D extends Drives=typeof DRIVES>(drives:D=DRIVES as unknown as D):DriveFrame<D>{
  const out:Record<string,DriveValue>=Object.create(null)
  for(const [id,drive] of Object.entries(drives)){
    if(drive.kind==="cycle"){
      out[id]={source:null,lock:drive.rest,tempo:0,land:0,pull:0,spread:"unison",count:0,
        cycles:CYCLE_IDS.map(id=>({id,phase:0,period:0,taps:0}))}
    }else if(drive.kind==="event"){
      out[id]={source:null,since:Infinity,until:Infinity,count:0,fresh:false,strength:drive.rest}
    }else{
      out[id]={source:null,value:drive.rest,known:false}
    }
  }
  return out as DriveFrame<D>
}
const rest=blank()
for(const cycle of rest.stroke.cycles)Object.freeze(cycle)
Object.freeze(rest.stroke.cycles)
for(const drive of Object.values(rest))Object.freeze(drive)
export const REST:Readonly<DriveFrame>=Object.freeze(rest)

const LOCK_EASE_PER_SECOND=10
const LEVEL_EASE_PER_SECOND=6
const turns=(n:number,period:number)=>((n%period)+period)%period
const within=(x:number)=>Math.max(0,Math.min(1,x))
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

function cycleStep(target:CycleDrive,row:CycleRow|undefined,reading:Reading|null,dt:number,rest:number):void{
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
  const metered=Boolean(bar&&ofBar>0&&ofBar%stride===0)
  const tapsPerBar=metered?ofBar/stride:0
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
  target.lock=wanted>0&&target.count>0
    ? target.lock+(wanted-target.lock)*(-Math.expm1(-dt*LOCK_EASE_PER_SECOND)):rest
}

type Resolved={id:string,spec:Drive,row:PatchRow|undefined,inputs:readonly {name:string,source:Source}[],
  levelEasing:boolean,seen:boolean}
export function play<D extends Drives=typeof DRIVES>(patch:unknown,drives:D=DRIVES as unknown as D):
  (reading:Reading|null,live:LiveSignals|null,dt:number,out:DriveFrame<D>)=>DriveFrame<D>{
  const rows=new Map(check(patch,drives).map(row=>[row.drive,row]))
  const links:Resolved[]=Object.entries(drives).map(([id,spec])=>{
    const row=rows.get(id)
    return {id,spec,row,inputs:row?.from.map(name=>({name,source:sources[name]!}))??[],levelEasing:false,seen:false}
  })
  return (reading,live,dt,out)=>{
    const targetFrame=out as Record<string,DriveValue>
    const stepTime=Math.max(0,Number.isFinite(dt)?dt:0)
    for(let i=0;i<links.length;i++){
      const link=links[i]!,target=targetFrame[link.id]!,previous=target.source
      let name:string|null=null, source:Source|null=null, sample:Reading|Near|LiveSignals|number|null=null
      for(let j=0;j<link.inputs.length;j++){
        const candidate=link.inputs[j]!, value=candidate.source.read(reading,live)
        if(value!==null&&(typeof value!=="number"||Number.isFinite(value))){
          name=candidate.name;source=candidate.source;sample=value;break
        }
      }
      target.source=name
      if(link.spec.kind==="cycle"){
        cycleStep(target as CycleDrive,link.row as CycleRow|undefined,sample as Reading|null,stepTime,link.spec.rest)
      }else if(link.spec.kind==="event"){
        const drive=target as EventDrive
        drive.fresh=false
        if(source?.kind==="event"&&source.live){
          const signal=sample as LiveSignals
          drive.fresh=(!link.seen||previous===name)&&signal.beat
          drive.since=signal.beat?0:Infinity
          drive.until=Infinity
          drive.count=signal.count
          // Legacy consumers that sample onset strength at their own update
          // cadence see exactly the old frame's pulse. Front uses the edge.
          drive.strength=source.live==="accent"?(signal.accent??signal.kick):signal.pulse
        }else if(sample!==null){
          const event=sample as Near
          drive.fresh=previous===name&&!live?.reset&&event.count>drive.count
          drive.since=event.since*1000
          drive.until=event.until*1000
          drive.count=event.count
          drive.strength="last" in event?(event as Hit).last:1
        }else{
          drive.since=drive.until=Infinity
          drive.count=0
          drive.strength=link.spec.rest
        }
      }else{
        const drive=target as LevelDrive
        const value=sample===null?link.spec.rest:sample as number
        if(link.seen&&previous!==name)link.levelEasing=true
        if(link.levelEasing){
          drive.value+=(value-drive.value)*(-Math.expm1(-stepTime*LEVEL_EASE_PER_SECOND))
          if(Math.abs(value-drive.value)<1e-6){drive.value=value;link.levelEasing=false}
        }else drive.value=value
        drive.known=sample!==null
      }
      link.seen=true
    }
    return out
  }
}
