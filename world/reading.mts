import type {Score} from "./score.mjs"
import type {Pulse} from "./pulse.mjs"
import {BAND_DB_PER_BYTE} from "./arc.mjs"

export type Near={since:number,until:number,phase:number,count:number}
export type Hit=Near&{last:number,next:number}
export type Reading={
  beat:Near|null,bar:Near|null,tap:Near|null,
  /** Position and length carry the usual bar length across tracked beats outside tracked bars. */
  inBar:number,ofBar:number,
  /** Zero at the first tracked bar; carried bars continue the ordinal without changing the tracked event count. */
  barOrdinal:number,
  /** Rate of the beat gap containing the playhead; changes at tracked beats. */
  tempo:number,steady:number,
  /** Share of nearby taps with audible hits; null if the recording has no hit evidence. */
  carried?:number|null,
  /** Whether the counted taps have enough audible attacks nearby. */
  played?:boolean|null,
  lead?:Hit,
  /** One isolated landing, if active; null is a prepared rest. Missing retains the old cycle. */
  oneShot?:{phase:number,atMs:number}|null,
  /** A deterministic ease-in on the first counted cycle after a handover. */
  cycleWeight?:number,finishCycle?:boolean,
  low:Hit,mid:Hit,lift:Hit,
  level:number|null,air:number|null,change:number|null,spark:number|null,bass:number|null,register:number|null,
  kickLevel:number|null,lowLevel:number|null,presenceLevel:number|null,airLevel:number|null,
  /** Low and mid hits per second over the preceding two seconds. No upper bound. */
  density:number,
  stir:number|null,slowRegister:number|null
}
const near=():Near=>({since:Infinity,until:Infinity,phase:0,count:0})
const hit=():Hit=>({...near(),last:0,next:0})
type Lanes={beat:Near,bar:Near,tap:Near,oneShot:{phase:number,atMs:number}}
// An opaque output made by blank preserves its event storage even when a
// reading without pulse makes the public lanes null.
declare const outputStorage:unique symbol
export type ReadingBuffer=Reading&{readonly [outputStorage]:true}
const lanes=new WeakMap<ReadingBuffer,Lanes>()
const recordings=new WeakMap<Reading,string>()
export const readingRecording=(reading:Reading|null)=>reading?recordings.get(reading):undefined
export function blank():ReadingBuffer {
  const saved={beat:near(),bar:near(),tap:near(),oneShot:{phase:0,atMs:0}}
  const out={beat:saved.beat,bar:saved.bar,tap:saved.tap,inBar:0,ofBar:0,barOrdinal:0,tempo:0,steady:0,carried:null,played:null,lead:hit(),low:hit(),mid:hit(),lift:hit(),
    level:null,air:null,change:null,spark:null,bass:null,register:null,density:0,stir:null,slowRegister:null}
  const buffer=Object.assign(out,{kickLevel:null,lowLevel:null,presenceLevel:null,airLevel:null}) as ReadingBuffer
  lanes.set(buffer,saved)
  return buffer
}

// An event at the playhead counts as the previous event.
export function upperBound(sorted:readonly number[],value:number):number {
  let lo=0,hi=sorted.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(sorted[mid]!<=value)lo=mid+1
    else hi=mid
  }
  return lo
}
const unit=(x:number)=>Math.max(0,Math.min(1,x))
function nearestGap(at:readonly number[],i:number,fallback=0):number {
  if(at.length<2)return fallback
  const j=Math.max(1,Math.min(at.length-1,i))
  return at[j]!-at[j-1]!
}
function fill(out:Near,at:readonly number[],i:number,t:number,regular=false,fallback=0):void {
  const left=i>0,right=i<at.length
  const since=left?(t-at[i-1]!)/1000:Infinity,until=right?(at[i]!-t)/1000:Infinity
  const interval=regular?nearestGap(at,i,fallback)/1000:0
  out.count=i;out.since=since;out.until=until
  out.phase=left&&right?since/(since+until):interval>0?unit(left?since/interval:1-until/interval):0
}
function fillHit(out:Hit,at:readonly number[],strength:readonly number[],i:number,t:number):void {
  fill(out,at,i,t)
  out.last=strength[i-1]??0;out.next=strength[i]??0
}
function percentile(sorted:readonly number[],p:number):number {
  if(!sorted.length)return 0
  const x=p*(sorted.length-1),i=Math.floor(x)
  return sorted[i]!+(sorted[Math.ceil(x)]!-sorted[i]!)*(x-i)
}
function commonBar(bars:readonly number[]):number {
  const counts=new Map<number,number>()
  for(let i=1;i<bars.length;i++){
    const n=bars[i]!-bars[i-1]!
    counts.set(n,(counts.get(n)??0)+1)
  }
  let chosen=4,n=0
  for(const [length,count] of counts)
    if(count>n||(count===n&&length<chosen)){chosen=length;n=count}
  return chosen
}
// Trust a bar phase only after three consecutive spans of the usual length.
// A loud false marker cannot start a short bar or reset fast tap thinning.
/** The time in a sorted list nearest to a time, when it is within reach. The earlier one wins a tie. */
export function nearest(times:readonly number[],at:number,reach:number):number|undefined {
  let lo=0, hi=times.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(times[mid]!<at)lo=mid+1
    else hi=mid
  }
  const before=times[lo-1]??-Infinity, after=times[lo]??Infinity
  const best=at-before<=after-at?before:after
  return Math.abs(best-at)<=reach?best:undefined
}
const LIFT_BAR_REACH=150, LIFT_BEAT_REACH=100
/** Where each lift is cued when nothing more is known of it: on the bar nearest it, else the nearest beat,
 *  else where the detector heard it. */
export function liftCues(sheet:Score):readonly number[] {
  const beats=sheet.pulse?.beats??[]
  const bars=sheet.pulse?steadyBars(sheet.pulse.bars,beats.length).map(i=>beats[i]!):[]
  return sheet.lifts.map(({atMs})=>nearest(bars,atMs,LIFT_BAR_REACH)??nearest(beats,atMs,LIFT_BEAT_REACH)??atMs)
}
export function steadyBars(bars:readonly number[],beatCount:number):readonly number[] {
  const length=commonBar(bars)
  // An already regular report from the first phase origin needs no repair;
  // in particular, don't turn its quiet tail into a newly reported downbeat.
  if(bars.length>=4&&bars[0]!<length&&bars.every((bar,i)=>i===0||bar-bars[i-1]! === length))return bars
  const grid:number[]=[]
  let next=-1
  for(let i=0;i+1<bars.length;){
    const start=i
    while(i+1<bars.length&&bars[i+1]! - bars[i]! === length)i++
    if(i-start>=3){
      const anchor=bars[start]!
      if(next<0)next=anchor%length
      else if((anchor-next)%length!==0){
        for(;next<anchor;next+=length)grid.push(next)
        if(grid.length&&anchor-grid.at(-1)!<length/2)grid.pop()
        next=anchor
      }
    }
    i++
  }
  if(next>=0)for(;next<beatCount;next+=length)grid.push(next)
  return grid
}

export function tapBeats(pulse:Pulse):readonly number[] {
  return thinTaps(pulse.beats,steadyBars(pulse.bars,pulse.beats.length))
}
function thinTaps(beats:readonly number[],bars:readonly number[]):readonly number[] {
  const tempi=beats.slice(1).map((t,i)=>60000/(t-beats[i]!)).sort((a,b)=>a-b)
  const median=percentile(tempi,.5)
  if(!Number.isFinite(median)||median<=170)return beats
  const length=commonBar(bars)
  let k=1,best=Infinity
  // Ascending divisors/powers give the fastest option on a tie. Stop
  // below the range when no bar limits thinning: slower cannot be nearer.
  for(let candidate=1;bars.length?candidate<=length:candidate<=2*median/60;candidate=bars.length?candidate+1:candidate*2){
    if(bars.length&&length%candidate)continue
    const rate=median/candidate, distance=Math.max(1,rate/170,60/rate)
    if(distance<best){k=candidate;best=distance}
    if(distance===1)break
  }
  if(k===1)return beats
  let b=0
  return beats.filter((_,i)=>{
    while(b+1<bars.length&&bars[b+1]!<=i)b++
    const origin=bars[b]??0
    return (i-origin)%k===0
  })
}
const interpolate=(at:readonly number[],values:readonly number[],i:number,t:number):number=>
  i===0?values[0]??0:i===at.length?values[i-1]??0:
    values[i-1]!+(values[i]!-values[i-1]!)*(t-at[i-1]!)/(at[i]!-at[i-1]!)
const within=(at:readonly number[],t:number):boolean=>{
  const i=upperBound(at,t)
  return (i>0&&t-at[i-1]!<=70)||(i<at.length&&at[i]!-t<=70)
}
const PLAYED_WINDOW_MS=8000, PLAYED_HOLD_MS=3000, PLAYED_STEP_MS=250
const LEAD_PERIOD_MS=450, STROKE_LAND=.28
function playedTaps(taps:readonly number[],matches:readonly number[],durationMs:number){
  const changes:number[]=[]
  let left=0,right=0,count=0,initial=false,playing=false,changed=0
  for(let t=0;t<durationMs;t+=PLAYED_STEP_MS){
    while(right<taps.length&&taps[right]!<=t+PLAYED_WINDOW_MS/2)count+=matches[right++]!
    while(left<right&&taps[left]!<t-PLAYED_WINDOW_MS/2)count-=matches[left++]!
    const share=right===left?0:count/(right-left)
    if(t===0){initial=playing=share>=.7;continue}
    if(t-changed>=PLAYED_HOLD_MS&&(playing?share<=.5:share>=.7)){
      playing=!playing;changed=t;changes.push(t)
    }
  }
  // A compact deterministic timeline; its search does not depend on the last playhead.
  return {initial,changes}
}
function leadNotes(low:readonly number[],lo:readonly number[],mid:readonly number[],mi:readonly number[],period:(t:number)=>number){
  const attacks=[...low.map((at,i)=>({at,strength:lo[i]!})),...mid.map((at,i)=>({at,strength:mi[i]!}))]
    .sort((a,b)=>a.at-b.at||b.strength-a.strength)
  const lead:{at:number,strength:number,period:number}[]=[]
  for(let i=0;i<attacks.length;){
    const first=attacks[i++]!
    const previous=lead.at(-1)
    if(previous&&first.at-previous.at<Math.max(previous.period,period(first.at)))continue
    const end=first.at+period(first.at)
    let best=first
    while(i<attacks.length&&attacks[i]!.at<end){
      const next=attacks[i++]!
      if(next.strength>best.strength&&(!previous||next.at-previous.at>=Math.max(previous.period,period(next.at))))best=next
    }
    lead.push({...best,period:period(best.at)})
  }
  return lead
}

const EMPTY:readonly number[]=[]
const FULL_BAND_SWING_DB=6
// The bytes span -100..0 dBFS; retain quiet music but keep very low residual
// hiss out of a band's fitted range, even when another band is sounding.
const AUDIBLE_BAND_BYTE=Math.ceil(14/BAND_DB_PER_BYTE) // -86 dBFS
const SLICE_MS=500
function centeredSlice(t:number,length:number){
  const x=Math.min(Math.max(0,length-1),Math.max(0,t/SLICE_MS-.5))
  return [Math.floor(x),x-Math.floor(x)] as const
}

const approach=(from:number,to:number,ms:number,scale:number)=>from+(to-from)*(-Math.expm1(-ms/scale))
// Store the envelope at density changes to keep reads independent of visit history.
function densityStir(low:readonly number[],mid:readonly number[]){
  const changes=new Map<number,number>()
  for(const lane of [low,mid])for(const t of lane){
    changes.set(t,(changes.get(t)??0)+.5)
    changes.set(t+2000,(changes.get(t+2000)??0)-.5)
  }
  const at=[...changes.keys()].sort((a,b)=>a-b), starts:number[]=[], targets:number[]=[]
  let count=0,value=0,last=0,target=0
  for(const t of at){
    value=approach(value,target,t-last,2000)
    count+=changes.get(t)!
    // Usual measured low/mid hit density is about 0.7–4.2 hits/s.
    target=unit((count-.7)/(4.2-.7))
    starts.push(value);targets.push(target);last=t
  }
  return (ms:number)=>{
    const i=upperBound(at,ms)-1
    return i<0?0:approach(starts[i]!,targets[i]!,ms-at[i]!,2000)
  }
}

// The same recorded attacks guide the lead's strokes and the player's passes.
function notesOf(sheet:Score) {
  const pulse=sheet.pulse,beats=pulse?.beats??EMPTY
  const bars=pulse?steadyBars(pulse.bars,beats.length):EMPTY
  const taps=pulse?thinTaps(beats,bars):EMPTY
  const low=sheet.hits?.low.at??EMPTY,loStrength=sheet.hits?.low.strength.map(n=>n/255)??EMPTY
  const mid=sheet.hits?.mid.at??EMPTY,miStrength=sheet.hits?.mid.strength.map(n=>n/255)??EMPTY
  const period=(t:number)=>nearestGap(taps,upperBound(taps,t),LEAD_PERIOD_MS)
  return {beats,bars,taps,low,loStrength,mid,miStrength,period,leads:leadNotes(low,loStrength,mid,miStrength,period)}
}
export function accents(sheet:Score) {return notesOf(sheet).leads}

export function reader(sheet:Score):(timeMs:number,out?:ReadingBuffer)=>ReadingBuffer|null {
  const {beats,bars,taps,low,loStrength,mid,miStrength,period,leads}=notesOf(sheet)
  const pulse=sheet.pulse,arc=sheet.arc??[],tone=sheet.tone??[],barsAt=bars.map(i=>beats[i]!),typical=commonBar(bars)
  const lift=sheet.lifts.map(x=>x.atMs),liStrength=sheet.lifts.map(x=>x.strength)
  const steady=beats.map((_,i)=>{
    const first=Math.max(0,i-4),end=Math.min(beats.length-1,i+4),n=end-first
    if(n<4)return 0
    const mean=(beats[end]!-beats[first]!)/n
    let variance=0
    for(let j=first;j<end;j++)variance+=(beats[j+1]!-beats[j]!-mean)**2
    return unit((.15-Math.sqrt(variance/n)/mean)/.10)
  })
  const hasHit=taps.map(t=>Number(within(low,t)||within(mid,t)))
  const carried=taps.map((t,i)=>{
    let l=i-1,r=i+1,sum=hasHit[i]!,n=1
    while(n<8&&(l>=0||r<taps.length)){
      if(r>=taps.length||(l>=0&&t-taps[l]!<=taps[r]!-t))sum+=hasHit[l--]!
      else sum+=hasHit[r++]!
      n++
    }
    return sum/n
  })
  const hasAttacks=low.length+mid.length>0
  const beatPlayed=hasAttacks&&taps.length?playedTaps(taps,hasHit,sheet.durationMs):null
  const leadAt=leads.map(n=>n.at),leadStrength=leads.map(n=>n.strength)
  const changes=beatPlayed?.changes??EMPTY
  const playedAt=(index:number)=>beatPlayed?(index%2?!beatPlayed.initial:beatPlayed.initial):null
  // A swimmer may ride two bars, not just one tap. Reserve its last recovery
  // before the first isolated note; this is a prepared length, not a clock timer.
  const finishRoom=(time:number)=>Math.max(period(time),bars.length?2*typical*nearestGap(beats,upperBound(beats,time)):0)
  const singles=leads.filter(n=>{
    const i=upperBound(changes,n.at)
    // Give the last counted stroke and the next one a full tap of room.
    const previous=changes[i-1]
    const room=previous===undefined?0:finishRoom(previous)+n.period
    return playedAt(i)!==true&&n.at-(previous??-Infinity)>=room&&
      (changes[i]??Infinity)-n.at>=n.period
  })
  const singleAt=singles.map(n=>n.at)
  // A high-only slice can be audible even when the older, narrower arc is quiet.
  const bands=sheet.bands
  const absoluteRanges=bands?[0,1,2,3].map(k=>{
    const values=bands.map(span=>span[k]!).filter(value=>value>=AUDIBLE_BAND_BYTE).sort((a,b)=>a-b)
    const floor=percentile(values,.05), ceiling=percentile(values,.95)
    return {audible:values.length>0,floor,ceiling,scale:unit((ceiling-floor)*BAND_DB_PER_BYTE/FULL_BAND_SWING_DB)}
  }):null
  function bandLevel(k:number,a:number|undefined,b:number|undefined,f:number):number|null {
    if(!absoluteRanges||a===undefined)return null
    const {audible,floor,ceiling,scale}=absoluteRanges[k]!
    if(!audible)return null
    const sample=(v:number)=>v<AUDIBLE_BAND_BYTE?0:ceiling===floor?.5:
      .5+(unit((v-floor)/(ceiling-floor))-.5)*scale
    const left=sample(a)
    return left+(sample(b??a)-left)*f
  }
  // Fit sounding slices once, and carry the last sounding register through silence.
  const bandValues:number[][]=[[],[],[],[],[],[]],register:(number|undefined)[]=[]
  let last:number|undefined
  for(let i=0;i<arc.length;i++){
    const a=arc[i]!,z=tone[i]
    if(a[0]>0){
      for(let band=0;band<4;band++)bandValues[band]!.push(a[band]!)
      if(z){bandValues[4]!.push(z[0]);bandValues[5]!.push(z[1]);last=z[1]}
    }
    register.push(last)
  }
  const ranges=bandValues.map(values=>{
    values.sort((a,b)=>a-b)
    return [percentile(values,.05),percentile(values,.95)] as const
  })
  function normalized(band:number,a:number|undefined,z:number|undefined,f:number):number|null {
    const min=ranges[band]![0],max=ranges[band]![1]
    return a===undefined||min===max?null:unit((a+((z??a)-a)*f-min)/(max-min))
  }
  const stir=sheet.hits?densityStir(low,mid):null
  const height:number[]=[]
  let y=.5
  for(let i=0;i<register.length;i++){
    height.push(y)
    y=approach(y,normalized(5,register[i],register[i],0)??.5,500,8000)
  }
  return (t,out=blank())=>{
    if(!Number.isFinite(t)||t<0||t>=sheet.durationMs)return null
    const saved=lanes.get(out)
    if(!saved)throw TypeError("Reading output must be created with blank()")
    recordings.set(out,sheet.recording)
    const b=upperBound(beats,t),bar=upperBound(barsAt,t),tap=upperBound(taps,t)
    const lo=upperBound(low,t),mi=upperBound(mid,t),g=nearestGap(beats,b)
    if(pulse){
      out.beat=out.beat??saved.beat
      out.tap=out.tap??saved.tap
      fill(out.beat,beats,b,t,true,g);fill(out.tap,taps,tap,t,true,g)
    }else{out.beat=null;out.tap=null}
    if(bars.length){
      out.bar=out.bar??saved.bar
      fill(out.bar,barsAt,bar,t,true,g*typical)
      const interior=bar>0&&bar<bars.length
      const length=interior?bars[bar]!-bars[bar-1]!:typical
      const offset=b-1-bars[Math.max(0,bar-1)]!
      out.ofBar=length;out.inBar=((offset%length)+length)%length
      out.barOrdinal=Math.max(0,bar-1)+Math.floor(offset/length)
    }else{out.bar=null;out.inBar=0;out.ofBar=0;out.barOrdinal=0}
    out.tempo=g>0?60000/g:0
    out.steady=interpolate(beats,steady,b,t);out.carried=sheet.hits&&taps.length?interpolate(taps,carried,tap,t):null
    const passage=upperBound(changes,t)
    out.played=playedAt(passage)
    fillHit(out.lead!,leadAt,leadStrength,upperBound(leadAt,t),t)
    delete out.oneShot
    delete out.cycleWeight
    delete out.finishCycle
    if(hasAttacks&&out.played!==true){
      const i=upperBound(singleAt,t)
      const last=singles[i-1], next=singles[i]
      const note=last&&t-last.at<last.period*(1-STROKE_LAND)?last:
        next&&next.at-t<=next.period*STROKE_LAND?next:null
      if(passage>0)out.finishCycle=t-changes[passage-1]!<finishRoom(changes[passage-1]!)
      if(note){
        saved.oneShot.phase=STROKE_LAND+(t-note.at)/note.period
        saved.oneShot.atMs=note.at
        out.oneShot=saved.oneShot
      }else out.oneShot=null
    }else if(out.played&&passage>0){
      out.cycleWeight=unit((t-changes[passage-1]!)/Math.min(period(t),250))
    }
    fillHit(out.low,low,loStrength,lo,t);fillHit(out.mid,mid,miStrength,mi,t)
    fillHit(out.lift,lift,liStrength,upperBound(lift,t),t)
    const [i,f]=centeredSlice(t,arc.length),a=arc[i],z=arc[i+1]
    const band=bands?.[i], nextBand=bands?.[i+1]
    out.kickLevel=bandLevel(0,band?.[0],nextBand?.[0],f);out.lowLevel=bandLevel(1,band?.[1],nextBand?.[1],f)
    out.presenceLevel=bandLevel(2,band?.[2],nextBand?.[2],f);out.airLevel=bandLevel(3,band?.[3],nextBand?.[3],f)
    out.level=normalized(0,a?.[0],z?.[0],f);out.air=normalized(1,a?.[1],z?.[1],f)
    out.change=normalized(2,a?.[2],z?.[2],f);out.spark=normalized(3,a?.[3],z?.[3],f)
    out.bass=normalized(4,tone[i]?.[0],tone[i+1]?.[0],f)
    out.register=normalized(5,register[i],arc[i]?.[0]?register[i+1]:register[i],f)
    out.stir=stir?.(t)??null
    const h=height[i]??.5
    out.slowRegister=out.register===null?null:h+((height[i+1]??h)-h)*f
    // A boundary hit belongs to only one adjacent window: (t - 2000, t].
    out.density=(lo-upperBound(low,t-2000)+mi-upperBound(mid,t-2000))/2
    return out
  }
}

export type VoiceReading={level:number,line:Hit}
type LyricTiming=Readonly<{start:number,end:number,measured:boolean}>

/** Timed words alone do not prove whether someone sings in an unmeasured gap. */
export function voiceReader(timings:readonly LyricTiming[]):(time:number)=>VoiceReading|null {
  const lines:{start:number,end:number,ordinal:number}[]=[]
  const starts:number[]=[]
  for(let i=0;i<timings.length;i++){
    const line=timings[i]!
    if(line.measured!==true||!Number.isFinite(line.start)||!Number.isFinite(line.end)||line.start<0||line.start>=line.end)continue
    // Don't repair a contradictory timeline into falsely trusted evidence.
    if(lines.length&&line.start<lines[lines.length-1]!.end)return ()=>null
    lines.push({start:line.start,end:line.end,ordinal:i})
    starts.push(line.start)
  }
  const out:VoiceReading={level:0,line:hit()}
  const rise=.060,fall=.140
  return time=>{
    if(!Number.isFinite(time))return null
    const i=upperBound(starts,time)-1, line=lines[i], next=lines[i+1]
    if(!line)return null
    const adjacent=next?.ordinal===line.ordinal+1
    const sung=time<line.end
    if(!sung&&!adjacent)return null
    const age=time-line.start, remaining=line.end-time
    // Short lines still reach their peak: shorten each edge to its own
    // side of the line rather than letting the ramps overlap.
    const span=line.end-line.start, scale=Math.min(1,span/(rise+fall))
    const edge=sung?Math.min(1,age/(rise*scale),remaining/(fall*scale)):0
    out.level=edge*edge*(3-2*edge)
    const until=adjacent?next!.start-time:Infinity
    out.line.since=age;out.line.until=until;out.line.count=i+1
    out.line.phase=adjacent?age/(age+until):Math.min(1,age/span)
    out.line.last=1;out.line.next=adjacent?1:0
    return out
  }
}
