import {accents,upperBound} from "./reading.mjs"
import type {Score} from "./score.mjs"

export const PREVIEW_MS=1350, RECOVERY_MS=720
const LATE_MS=370, PRECISE_MS=60, NEAR_MS=220, FAR_MS=125
export type Side="left"|"right"
type Path=Readonly<{to:string,reach:"near"|"far",windowMs:number}>
export type Cue=Readonly<{id:string,recording:string,atMs:number,from:string,left:Path,right:Path,preciseMs:number}>
export type Attempt=Readonly<{
  cue:Cue,mode:"play"|"practice",side:Side,input:"key"|"touch"|"mouse"|"pen",
  atMs:number,offsetMs:number,outcome:"miss"|"catch"|"precise"
}>
type State=Readonly<{carrier:string,heading:number,last:Attempt|null}>

// Choose strong attacks in the same phrases as the swimmer's strokes. A
// tracked grid by itself cannot promise a note. Leave room for a whole pass
// and its recovery, then favour the strongest attack in the next breath.
export function relayTimes(sheet:Score):readonly number[]{
  // Hit strengths are normalized over the entire master. In a quiet verse
  // prefer its own local peaks, even when all are below the later chorus.
  const heard=accents(sheet).filter(n=>n.strength>=3/255 &&
    (sheet.arc?.[Math.floor(n.at/500)]?.[0]??255)>13)
  const notes=heard.filter((n,i)=>{
    if(n.at<PREVIEW_MS||n.at+RECOVERY_MS>=sheet.durationMs)return false
    const louder=(k:number)=>heard[k]!.strength>4*n.strength
    for(let k=i-1;k>=0&&n.at-heard[k]!.at<1600;k--)if(louder(k))return false
    for(let k=i+1;k<heard.length&&heard[k]!.at-n.at<1600;k++)if(louder(k))return false
    return true
  })
  const times:number[]=[]
  let next=PREVIEW_MS
  for(let i=0;i<notes.length;){
    let best=notes[i++]!
    if(best.at<next)continue
    const end=best.at+Math.min(900,1.5*best.period)
    while(i<notes.length&&notes[i]!.at<end){
      const note=notes[i++]!
      if(note.strength>best.strength)best=note
    }
    times.push(best.at)
    next=best.at+PREVIEW_MS+RECOVERY_MS
  }
  return Object.freeze(times)
}

// These are the persistent members of the school. Guest and listener slots
// can be reoccupied mid-phrase and must never inherit a pending pass.
function arrange(recording:string){
  let seed=2166136261
  for(const c of recording)seed=Math.imul(seed^c.charCodeAt(0),16777619)
  function mix(k:number){
    let n=Math.imul(seed^k,0x45d9f3b)
    n=Math.imul(n^n>>>16,0x45d9f3b)
    return (n^n>>>16)>>>0
  }
  const ring=["lead",...Array.from({length:10},(_,i)=>"school:"+i)]
  for(let i=ring.length-1;i>1;i--){
    const j=1+mix(i)%i, other=ring[j]!
    ring[j]=ring[i]!
    ring[i]=other
  }
  return {ring,mix}
}

/** No running clock. Fold deliberate presses over a prepared recording.
 * A short pass continues along the school. A long pass cuts across it
 * and reverses travel. A precise catch can reach one swimmer farther. */
export function relay(sheet:Score){
  const {recording}=sheet, {ring,mix}=arrange(recording), times=relayTimes(sheet)
  const initial:State=Object.freeze({carrier:"lead",heading:1,last:null})
  function cue(state:State,ms:number):Cue|null{
    if(!Number.isSafeInteger(ms))return null
    const atMs=times[upperBound(times,ms-LATE_MS-1)]
    if(atMs===undefined||ms<atMs-PREVIEW_MS||atMs<=(state.last?.cue.atMs??-1))return null
    const from=state.carrier, index=ring.indexOf(from)
    const ahead=(n:number)=>ring[(index+state.heading*n+ring.length)%ring.length]!
    const near:Path=Object.freeze({to:ahead(1),reach:"near",windowMs:NEAR_MS})
    const reach=state.last?.outcome==="precise"?4:3
    const far:Path=Object.freeze({to:ahead(ahead(reach)===state.last?.cue.from?reach+1:reach),reach:"far",windowMs:FAR_MS})
    const left=(mix(atMs)&1)===(state.heading>0?1:0)?near:far
    return Object.freeze({id:recording+":"+atMs,recording,from,atMs,left,right:left===near?far:near,preciseMs:PRECISE_MS})
  }
  function press(state:State,ms:number,side:Side,input:Attempt["input"],mode:Attempt["mode"]|"off"):State{
    if(mode==="off")return state
    const target=cue(state,ms)
    if(!target)return state
    const path=target[side],offsetMs=ms-target.atMs,error=Math.abs(offsetMs)
    const outcome=error<=target.preciseMs?"precise":error<=path.windowMs?"catch":"miss"
    const last:Attempt=Object.freeze({cue:target,side,mode,input,atMs:ms,offsetMs,outcome})
    const carrier=outcome==="miss"?state.carrier:path.to
    const heading=outcome!=="miss"&&path.reach==="far"?-state.heading:state.heading
    return Object.freeze({carrier,heading,last})
  }
  return Object.freeze({initial,times,cue,press})
}
