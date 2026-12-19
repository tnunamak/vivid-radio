import type {Score} from "./score.mjs"

/** A song's character as a whole: how hard it drives and how bright its tone. Each is unknown when the score cannot say. */
export type Temper=Readonly<{drive:number|null,tone:number|null}>

// Centre and spread of each measure across the station's library. A song sits at one half when it is typical.
const LIBRARY={
  low:[1.62,.58],mid:[2.49,.83],onset:[.331,.077],tempo:[108,28],
  bright:[.328,.135],register:[.278,.073],bass:[.546,.11]
} as const
const SOUNDING=13, SPREADS_TO_EDGE=1.6
const unit=(v:number)=>Math.max(0,Math.min(1,v))
const apart=(value:number|null,[centre,spread]:readonly [number,number])=>value===null?null:(value-centre)/spread
const place=(parts:readonly (number|null)[],least:number)=>{
  const known=parts.filter((v):v is number=>v!==null&&Number.isFinite(v))
  return known.length<least?null:unit(.5+known.reduce((a,b)=>a+b,0)/known.length/(2*SPREADS_TO_EDGE))
}

export function temper(sheet:Score):Temper{
  const arc=sheet.arc
  if(!arc?.length)return {drive:null,tone:null}
  // Louder moments say more about a song's character than its tails.
  let weight=0,bright=0,onset=0,bass=0,register=0,toned=0
  for(let i=0;i<arc.length;i++){
    const level=arc[i]![0]
    if(level<=SOUNDING)continue
    weight+=level;bright+=level*arc[i]![1];onset+=level*arc[i]![3]
    const tone=sheet.tone?.[i]
    if(tone){toned+=level;bass+=level*tone[0];register+=level*tone[1]}
  }
  if(!weight)return {drive:null,tone:null}
  const seconds=sheet.durationMs/1000
  const gaps:number[]=[], beats=sheet.pulse?.beats??[]
  for(let i=1;i<beats.length;i++){const gap=beats[i]!-beats[i-1]!;if(gap>200&&gap<2000)gaps.push(gap)}
  gaps.sort((a,b)=>a-b)
  const tempo=gaps.length?60000/gaps[gaps.length>>1]!:null
  const drive=place([
    apart(sheet.hits?sheet.hits.low.at.length/seconds:null,LIBRARY.low),
    apart(sheet.hits?sheet.hits.mid.at.length/seconds:null,LIBRARY.mid),
    apart(onset/weight/255,LIBRARY.onset),apart(tempo,LIBRARY.tempo)],2)
  const darkness=apart(toned?bass/toned/255:null,LIBRARY.bass)
  const tone=place([
    apart(bright/weight/255,LIBRARY.bright),apart(toned?register/toned/255:null,LIBRARY.register),
    darkness===null?null:-darkness],1)
  return {drive,tone}
}
