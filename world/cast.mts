import {ARC_LEVEL_DB_SPAN} from "./arc.mjs"
import {reader,upperBound,type Hit,type Near,type Reading} from "./reading.mjs"
import type {Score} from "./score.mjs"

export type Lead="voice"|"pulse"|"line"|null
type Timing=Readonly<{start:number,end:number,measured:boolean}>
type Section=Readonly<{kind:string,start:number,end:number,lift:number}>
export type Cast={lead:Lead,leadEvent:Hit|null,swell:number|null,presence:number|null,
  place:Hit|null,placeKind:string|null,placeReturn:boolean}
const blank=():Cast=>({lead:null,leadEvent:null,swell:null,presence:null,place:null,placeKind:null,placeReturn:false})
const unit=(n:number)=>Math.max(0,Math.min(1,n))
const ease=(x:number)=>{const t=unit(x);return t*t*(3-2*t)}
const slice=500, rise=600, release=500, hold=3000
const knownLine=(t:Timing)=>t.measured===true&&Number.isFinite(t.start)&&Number.isFinite(t.end)&&t.end>t.start&&t.start>=0
const event=(lane:Near,strength=1):Hit=>({...lane,last:lane.count?strength:0,next:Number.isFinite(lane.until)?strength:0})

function levels(arc:Score["arc"],tau:number){
  if(!arc?.length)return (_t:number)=>null
  const raw=arc.map(row=>row[0]), sounding=raw.filter(x=>x>0).sort((a,b)=>a-b)
  const p=(sounding.length-1)*.95, floor=Math.floor(p)
  const loud=(sounding[floor]??0)+(p-floor)*((sounding[Math.ceil(p)]??0)-(sounding[floor]??0))
  const target=raw.map(x=>x?unit(1-(loud-x)*ARC_LEVEL_DB_SPAN/(255*18)):0)
  const values:number[]=[]
  let value=target[0]??0
  for(let i=0;i<target.length;i++){
    const wanted=target[i]!
    if(raw[i]===0)value=0
    values.push(value)
    value+= (wanted-value)*(-Math.expm1(-slice/tau))
  }
  // An arc zero is the analyser's floor, not a quiet section label. Ease to
  // that measured boundary ahead of time, so silence itself stays at rest.
  const silentAt:number[]=[]
  let next=Infinity
  for(let i=raw.length-1;i>=0;i--){
    if(raw[i]===0)next=i*slice
    silentAt[i]=next
  }
  return (t:number)=>{
    const i=Math.min(raw.length-1,Math.floor(t/slice))
    if(!raw[i])return 0
    const value=values[i]!, elapsed=t-i*slice, untilSilence=silentAt[i]!-t
    return Math.min(value+(target[i]!-value)*(-Math.expm1(-elapsed/tau)),unit(untilSilence/tau))
  }
}

/** The company is prepared off the frame clock; queries neither advance nor replay it. */
export function cast(sheet:Score,timings:readonly Timing[]|undefined,sections:readonly Section[]|undefined):
  (timeMs:number,reading:Reading|null,out?:Cast)=>Cast|null {
  const duration=sheet.durationMs
  const lines=(timings??[]).flatMap((line,ordinal)=>knownLine(line)&&line.start*1000<duration?
    [{start:line.start*1000,end:Math.min(duration,line.end*1000),ordinal}]:[])
  // Broken order is not evidence of silence or a timed line.
  if(lines.some((line,i)=>i>0&&line.start<lines[i-1]!.end))lines.length=0
  const starts=lines.map(line=>line.start)
  const places=(sections??[]).filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end<=1.000001&&s.end>s.start)
    .map(s=>({...s,start:s.start*duration,end:Math.min(duration,s.end*duration)}))
  if(places.some((part,i)=>i>0&&part.start<places[i-1]!.end-.001))places.length=0
  const placeStarts=places.map(part=>part.start), seen=new Set<string>()
  const returns=places.map(({kind})=>{const returning=seen.has(kind);seen.add(kind);return returning})
  const sungSpans:{start:number,end:number}[]=[]
  if(places.length){
    // Lyrics say a section was written to be sung. Only a measured line says it was.
    for(const p of places)if(lines.some(l=>l.start<p.end&&l.end>p.start))sungSpans.push(p)
  }else{
    for(const line of lines){
      const last=sungSpans.at(-1), previous=lines[upperBound(starts,line.start)-2]
      if(last&&previous?.ordinal===line.ordinal-1&&line.start-previous.end<=2500)last.end=Math.min(duration,line.end+release)
      else sungSpans.push({start:Math.max(0,line.start-rise),end:Math.min(duration,line.end+release)})
    }
  }
  const gapEdges:number[]=[]
  const gaps=lines.flatMap((line,i)=>{
    const prior=lines[i-1]
    if(!prior||prior.ordinal+1!==line.ordinal||line.start-prior.end<=6000)return []
    const left=prior.end+release,right=line.start-rise
    gapEdges.push(left,right)
    return [{start:left,end:right}]
  })
  const spanStarts=sungSpans.map(s=>s.start), gapStarts=gaps.map(g=>g.start)
  const contains=(t:number,spans:readonly {end:number}[],at:readonly number[])=>t<(spans[upperBound(at,t)-1]?.end??-Infinity)
  const voiceAt=(t:number)=>contains(t,sungSpans,spanStarts)&&!contains(t,gaps,gapStarts)
  const scan=reader(sheet)
  // The played measure changes on this grid. Lyric/section boundaries are
  // added exactly, not rounded to it; holds never depend on frame rate.
  const ticks=[...new Set([...Array.from({length:Math.ceil(duration/250)},(_,i)=>i*250),
    ...places.flatMap(p=>[p.start,p.end]),...sungSpans.flatMap(p=>[p.start,p.end]),...gapEdges])].sort((a,b)=>a-b)
  const changes:number[]=[], roles:Lead[]=[]
  let lead:Lead=null, changed=-Infinity
  for(const t of ticks){
    const r=scan(t)
    const note=r?.lead
    const line=Boolean(note&&Math.min(note.since,note.until)<=1.25)
    const voice=voiceAt(t), pulse=r?.played===true
    const want:Lead=voice?"voice":pulse?"pulse":line?"line":null
    const still=lead==="voice"?voice:lead==="pulse"?pulse&&!voice:lead==="line"?line&&!voice&&!pulse:false
    if(want!==lead&&(!still||t-changed>=hold)){
      lead=want;changed=t;changes.push(t);roles.push(lead)
    }
  }
  const presenceAt=levels(sheet.arc,3000), energyAt=levels(sheet.arc,2000)
  return (t,reading,out=blank())=>{
    if(!Number.isFinite(t)||t<0||t>=duration)return null
    const lead=out.lead=roles[upperBound(changes,t)-1]??null
    out.presence=presenceAt(t)
    out.swell=out.leadEvent=null
    if(lead==="voice"){
      const i=upperBound(starts,t), prior=lines[i-1], next=lines[i]
      const active=next&&t>=next.start-rise&&(!prior||t>=prior.end)&&
        (!prior||next.ordinal===prior.ordinal+1||t===next.start)?next:
        prior&&t<prior.end+release?prior:null
      const consecutive=prior&&next&&prior.ordinal+1===next.ordinal&&t>=prior.start&&next.start-prior.end<=6000
      if(active||consecutive){
        const previous=prior&&(active!==next||consecutive)?prior:null
        const following=next&&(active===next||consecutive)?next:null
        const since=previous?(t-previous.start)/1000:Infinity, until=following?(following.start-t)/1000:Infinity
        out.leadEvent={since,until,phase:Number.isFinite(since+until)?unit(since/(since+until)):0,
          count:previous?i:0,last:previous?1:0,next:following?1:0}
      }
      if(active){
        const tIn=t-active.start, length=active.end-active.start, third=length/3
        out.swell=tIn<0?.3*ease((tIn+rise)/rise):tIn<third?.3+.7*ease(tIn/third):
          tIn<length?1-.2*ease((tIn-third)/(length-third)):.8*(1-ease((tIn-length)/release))
      }else if(consecutive)out.swell=0
    }else if(lead){
      const lane=lead==="pulse"?reading?.bar??reading?.tap:reading?.lead
      if(lane&&(Number.isFinite(lane.since)||Number.isFinite(lane.until)))
        out.leadEvent=lead==="line"&&reading?.lead?{...reading.lead}:event(lane)
      out.swell=energyAt(t)
    }
    const i=upperBound(placeStarts,t), p=places[i-1], n=places[i]
    const since=p?(t-p.start)/1000:Infinity,until=n?(n.start-t)/1000:Infinity
    out.place=places.length?{since,until,phase:Number.isFinite(since+until)?unit(since/(since+until)):0,
      count:i,last:p?.lift??0,next:n?.lift??0}:null
    out.placeKind=p?.kind??null
    out.placeReturn=returns[i-1]??false
    return out
  }
}
