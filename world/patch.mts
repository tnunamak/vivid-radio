import type {Near,Reading} from "./reading.mjs"

export type Drive=Readonly<{kind:"cycle",rest:number}>
export const DRIVES=Object.freeze({stroke:Object.freeze({kind:"cycle",rest:0})} satisfies Record<string,Drive>)
const CYCLE_IDS=["tap","two-taps","bar","two-bars"] as const
export type CycleId=typeof CYCLE_IDS[number]
export type Spread="canon"|"unison"
export type PatchRow=Readonly<{
  drive:"stroke",cycle:Readonly<{lane:"tap",sizes:readonly CycleId[],spread:Spread}>,land:number,pull:number
}>
export type Patch=readonly PatchRow[]
export type Cycle={id:CycleId,phase:number,period:number,taps:number}
export type DriveFrame={stroke:{
  lock:number,tempo:number,land:number,pull:number,spread:Spread,count:number,cycles:Cycle[]
}}

function plain(value:unknown,keys:readonly string[],name:string):Record<string,unknown>{
  if(value===null||typeof value!=="object"||
      ![null,Object.prototype].includes(Object.getPrototypeOf(value))||
      Reflect.ownKeys(value).length!==keys.length||
      keys.some(key=>!Object.hasOwn(value,key)||!Object.getOwnPropertyDescriptor(value,key)?.enumerable||
        !("value" in Object.getOwnPropertyDescriptor(value,key)!)))
    throw RangeError("Invalid "+name+" fields")
  return value as Record<string,unknown>
}
function array(value:unknown,name:string,max:number):unknown[]{
  if(!Array.isArray(value)||value.length>max||Reflect.ownKeys(value).length!==value.length+1)
    throw RangeError("Invalid "+name)
  for(let i=0;i<value.length;i++){
    const d=Object.getOwnPropertyDescriptor(value,i)
    if(!d||!d.enumerable||!("value" in d))throw RangeError("Invalid "+name)
  }
  return value
}
function isSize(value:unknown):value is CycleId{
  return typeof value==="string"&&(CYCLE_IDS as readonly string[]).includes(value)
}
const fraction=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1

/** Check and copy replayable JSON, so a maker cannot change a running patch by mutating its input. */
export function check(patch:unknown,drives:Readonly<Record<string,Drive>>=DRIVES):Patch{
  const seen=new Set<string>(), rows:PatchRow[]=[]
  for(const entry of array(patch,"patch",Object.keys(drives).length)){
    const {drive,cycle,land,pull}=plain(entry,["drive","cycle","land","pull"],"patch row")
    if(typeof drive!=="string"||!Object.hasOwn(drives,drive))throw RangeError("Unknown drive")
    if(seen.has(drive))throw RangeError("Duplicate drive "+drive)
    seen.add(drive)
    if(drive!=="stroke"||drives[drive]?.kind!=="cycle")throw RangeError("Wrong row for drive "+drive)
    const {lane,sizes,spread}=plain(cycle,["lane","sizes","spread"],"cycle")
    const sizesList=array(sizes,"cycle sizes",CYCLE_IDS.length)
    if(lane!=="tap"||(spread!=="canon"&&spread!=="unison")||!sizesList.length||
        !sizesList.every(isSize)||new Set(sizesList).size!==sizesList.length)
      throw RangeError("Invalid cycle")
    if(!fraction(land)||typeof pull!=="number"||!Number.isFinite(pull)||pull<=0||pull>60)
      throw RangeError("Invalid landing or pull")
    rows.push(Object.freeze({drive,cycle:Object.freeze({lane,sizes:Object.freeze(sizesList.slice()),spread}),land,pull}))
  }
  return Object.freeze(rows)
}
export const SEA=check([{drive:"stroke",cycle:{lane:"tap",sizes:CYCLE_IDS,spread:"canon"},land:.28,pull:16}])
export const UNISON=check([{...SEA[0],cycle:{...SEA[0]!.cycle,spread:"unison"}}])

export function blank():DriveFrame{
  return {stroke:{lock:0,tempo:0,land:0,pull:0,spread:"unison",count:0,
    cycles:CYCLE_IDS.map(id=>({id,phase:0,period:0,taps:0}))}}
}
const rest=blank()
for(const cycle of rest.stroke.cycles)Object.freeze(cycle)
Object.freeze(rest.stroke.cycles);Object.freeze(rest.stroke)
export const REST:Readonly<DriveFrame>=Object.freeze(rest)

const LOCK_EASE_PER_SECOND=10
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

/** A step writes its reusable output; no other part of the world reads the score through this layer. */
export function play(patch:unknown):(reading:Reading|null,dt:number,out:DriveFrame)=>DriveFrame{
  const row=check(patch).find(row=>row.drive==="stroke")
  return (reading,dt,out)=>{
    const target=out.stroke
    target.count=0
    target.tempo=0
    target.land=row?.land??0
    target.pull=row?.pull??0
    target.spread=row?.cycle.spread??"unison"
    if(!row||!reading?.tap||!reading.beat||!(reading.tempo>0)){
      target.lock=DRIVES.stroke.rest
      return out
    }
    const {tap,bar,beat,steady,tempo,inBar,ofBar,barOrdinal}=reading
    target.tempo=tempo
    const beatPeriod=60/tempo
    // Exactly on the final tap the future interval is absent and its elapsed
    // interval is zero. The observed counts still distinguish a thinned grid.
    const observedStride=tap.count>1?Math.max(1,Math.round(beat.count/tap.count)):1
    const tapPeriod=eventPeriod(tap,beatPeriod*observedStride)
    // The tracker may thin the tap grid. Snap to its observed integer beat
    // spacing; neither a fractional count nor a made-up tap can enter a cycle.
    const stride=Math.max(1,Math.round(tapPeriod/beatPeriod))
    const metered=Boolean(bar&&ofBar>0&&ofBar%stride===0)
    const tapsPerBar=metered?ofBar/stride:0
    const beatOrdinal=inBar+beat.phase
    const barFraction=metered?within(beatOrdinal/ofBar):0
    const barPeriod=bar?eventPeriod(bar,ofBar*beatPeriod):0
    // Two taps can reset at a bar and stay continuous only when it fits a
    // whole number of times. A missing meter supplies no long cycle.
    const canPair=metered&&ofBar!==3&&ofBar!==6&&tapsPerBar%2===0
    for(let i=0;i<row.cycle.sizes.length;i++){
      const id=row.cycle.sizes[i]!
      if(id==="tap"){
        put(target.cycles[target.count++]!,id,tap.phase,tapPeriod,1)
      }else if(id==="two-taps"){
        if(canPair){
          const tapInBar=Math.min(tapsPerBar-1,Math.floor(inBar/stride))
          const phase=(tapInBar%2+tap.phase)/2
          put(target.cycles[target.count++]!,id,phase,tapPeriod*2,2)
        }
      }else if(metered&&bar){
        const two=id==="two-bars"
        const phase=two?(turns(barOrdinal,2)+barFraction)/2:barFraction
        put(target.cycles[target.count++]!,id,phase,barPeriod*(two?2:1),tapsPerBar*(two?2:1))
      }
    }
    const wanted=Number.isFinite(steady)?within(steady):0
    // Stop using the musical drive the instant the grid is unknown or reads
    // unsteady. The body's free oscillator keeps its phase across the handoff.
    target.lock=wanted>0&&target.count>0
      ? target.lock+(wanted-target.lock)*(-Math.expm1(-Math.max(0,Number.isFinite(dt)?dt:0)*LOCK_EASE_PER_SECOND))
      : DRIVES.stroke.rest
    return out
  }
}
