import type {Score} from "./score.mjs"

export type Near=Readonly<{since:number,until:number,phase:number,last:number,next:number}>
export type Reading=Readonly<{
  beat:Near|null,bar:Near|null,inBar:number,ofBar:number,tempo:number,
  low:Near,mid:Near,lift:Near,
  level:number,air:number,change:number,spark:number,bass:number,register:number,density:number
}>
type Lane=Readonly<{at:readonly number[],strengths?:readonly number[]}>

// An event at the playhead counts as the previous event.
function after(sorted:readonly number[],value:number):number {
  let lo=0,hi=sorted.length
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2)
    if(sorted[mid]!<=value)lo=mid+1
    else hi=mid
  }
  return lo
}
function near(lane:Lane,timeMs:number,i=after(lane.at,timeMs)):Near {
  const left=i>0,right=i<lane.at.length
  const since=left?(timeMs-lane.at[i-1]!)/1000:Infinity,until=right?(lane.at[i]!-timeMs)/1000:Infinity
  return Object.freeze({since,until,phase:left&&right?since/(since+until):0,
    last:left?(lane.strengths?.[i-1]??1):0,next:right?(lane.strengths?.[i]??1):0})
}
function percentile(sorted:readonly number[],p:number):number {
  if(!sorted.length)return 0
  const x=p*(sorted.length-1),i=Math.floor(x)
  return sorted[i]!+(sorted[Math.ceil(x)]!-sorted[i]!)*(x-i)
}

export function reader(sheet:Score):(timeMs:number)=>Reading|null {
  const pulse=sheet.pulse,arc=sheet.arc??[],beats=pulse?.beats??[],bars=pulse?.bars??[]
  const beatLane={at:beats},barLane={at:bars.map(i=>beats[i]!)}
  const low={at:sheet.hits?.low.at??[],strengths:sheet.hits?.low.strength.map(n=>n/255)}
  const mid={at:sheet.hits?.mid.at??[],strengths:sheet.hits?.mid.strength.map(n=>n/255)}
  const lift={at:sheet.lifts.map(x=>x.atMs),strengths:sheet.lifts.map(x=>x.strength)}
  // A positive arc level marks a sounding slice. Fit ranges once, never per frame.
  const sounding=arc.filter(slice=>slice[0]>0)
  const ranges=[0,1,2,3,4,5].map(band=>{
    const values=sounding.map(slice=>slice[band]!).sort((a,b)=>a-b)
    return [percentile(values,.05),percentile(values,.95)] as const
  })
  return timeMs=>{
    if(!Number.isFinite(timeMs)||timeMs<0||timeMs>=sheet.durationMs)return null
    const b=after(beats,timeMs),bar=after(barLane.at,timeMs),lo=after(low.at,timeMs),mi=after(mid.at,timeMs)
    const x=timeMs/500,i=Math.floor(x),u=x-i,f=u*u*(3-2*u),a=arc[i],z=arc[i+1]??a
    function levelAt(band:number):number {
      const [min,max]=ranges[band]!
      if(a===undefined||z===undefined||min===max)return 0
      const value=(a[band]!+(z[band]!-a[band]!)*f-min)/(max-min)
      return Math.max(0,Math.min(1,value))
    }
    return Object.freeze({
      beat:pulse===undefined?null:near(beatLane,timeMs,b),
      bar:!bars.length?null:near(barLane,timeMs,bar),
      inBar:bar===0?0:b-1-bars[bar-1]!,
      ofBar:bar===0||bar===bars.length?0:bars[bar]!-bars[bar-1]!,
      tempo:b>0&&b<beats.length?60000/(beats[b]!-beats[b-1]!):0,
      low:near(low,timeMs,lo),mid:near(mid,timeMs,mi),lift:near(lift,timeMs),
      level:levelAt(0),air:levelAt(1),change:levelAt(2),spark:levelAt(3),bass:levelAt(4),register:levelAt(5),
      // A boundary hit belongs to only one adjacent window: (timeMs - 2000, timeMs].
      density:(lo-after(low.at,timeMs-2000)+mi-after(mid.at,timeMs-2000))/2
    })
  }
}
