import type {Score} from "./score.mjs"

/** A song's character as a whole: how hard it drives and how bright its tone. Each is unknown when the score cannot say. */
export type Temper=Readonly<{drive:number|null,tone:number|null}>

// Centre and spread of each measure across the station's library. A song sits at one half when it is typical.
// Hits are counted for each second that sounds, so a long silent tail does not thin them.
const LIBRARY={
  low:[1.632,.59],mid:[2.512,.833],onset:[.331,.077],tempo:[108,28],
  bright:[.328,.135],register:[.278,.073],bass:[.546,.11]
} as const
const SOUNDING=13, SPREADS_TO_EDGE=1.6, STEADY_BEATS=16, STEADY_RATIO=1.2, STEADY_SHARE=.8, MOST_SPREADS=2.5, SLICE_MS=500
const unit=(v:number)=>Math.max(0,Math.min(1,v))
const apart=(value:number|null,[centre,spread]:readonly [number,number])=>value===null?null:(value-centre)/spread
// A measure the score lacks pulls the song toward the middle. The rest do not speak for it.
// One extreme measure cannot carry a song to an edge alone.
const place=(parts:readonly (number|null)[],least:number)=>{
  const known=parts.filter((v):v is number=>v!==null&&Number.isFinite(v)).map(v=>Math.max(-MOST_SPREADS,Math.min(MOST_SPREADS,v)))
  return known.length<least?null:unit(.5+known.reduce((a,b)=>a+b,0)/parts.length/(2*SPREADS_TO_EDGE))
}
// A beat that wanders, or that leaves long holes between its runs, has no tempo to speak of.
function tempoOf(beats:readonly number[]):number|null{
  const gaps:number[]=[]
  for(let i=1;i<beats.length;i++){const gap=beats[i]!-beats[i-1]!;if(gap>200&&gap<2000)gaps.push(gap)}
  if(gaps.length<STEADY_BEATS||gaps.length<STEADY_SHARE*(beats.length-1))return null
  gaps.sort((a,b)=>a-b)
  return gaps[(3*gaps.length)>>2]!/gaps[gaps.length>>2]!>STEADY_RATIO?null:60000/gaps[gaps.length>>1]!
}

export function temper(sheet:Score):Temper{
  const arc=sheet.arc
  if(!arc?.length)return {drive:null,tone:null}
  // Louder moments say more about a song's character than its tails.
  let weight=0,bright=0,onset=0,bass=0,register=0,toned=0,sounding=0
  for(let i=0;i<arc.length;i++){
    const level=arc[i]![0]
    if(level<=SOUNDING)continue
    sounding++
    weight+=level;bright+=level*arc[i]![1];onset+=level*arc[i]![3]
    const tone=sheet.tone?.[i]
    if(tone){toned+=level;bass+=level*tone[0];register+=level*tone[1]}
  }
  if(!weight)return {drive:null,tone:null}
  const seconds=sounding*SLICE_MS/1000, beats=sheet.pulse?.beats??[]
  // Only a hit in sounding music counts, as only sounding seconds do.
  const heard=(at:readonly number[]|undefined)=>{let n=0;for(const t of at??[])if((arc[Math.floor(t/SLICE_MS)]?.[0]??0)>SOUNDING)n++;return n}
  const low=heard(sheet.hits?.low.at), mid=heard(sheet.hits?.mid.at)
  // The two kinds of hit count as one voice. A score with no hit and no beat did not look for them.
  const struck=sheet.hits&&(low+mid>0||beats.length>0)
    ? (apart(low/seconds,LIBRARY.low)!+apart(mid/seconds,LIBRARY.mid)!)/2 : null
  const drive=place([struck,apart(onset/weight/255,LIBRARY.onset),apart(tempoOf(beats),LIBRARY.tempo)],2)
  const darkness=apart(toned?bass/toned/255:null,LIBRARY.bass)
  const tone=place([
    apart(bright/weight/255,LIBRARY.bright),apart(toned?register/toned/255:null,LIBRARY.register),
    darkness===null?null:-darkness],1)
  return {drive,tone}
}
