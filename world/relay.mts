import {accents,upperBound} from "./reading.mjs"
import type {Score} from "./score.mjs"

export const PREVIEW_MS=1350, RECOVERY_MS=720
// Bump when the same recording, layout and input tape can give a different route.
export const RELAY_RULES=2
export const TIDE_RULES=3
const LATE_MS=370, PRECISE_MS=60, NEAR_MS=220, FAR_MS=125
export type Side="left"|"right"
type Path=Readonly<{to:string,reach:"near"|"far",windowMs:number}>
export type Cue=Readonly<{id:string,recording:string,atMs:number,from:string,left:Path,right:Path,preciseMs:number}>
export type Attempt=Readonly<{
  cue:Cue,mode:"play"|"practice",side:Side,input:"key"|"touch"|"mouse"|"pen",
  atMs:number,offsetMs:number,outcome:"miss"|"catch"|"precise",extend:boolean
}>
type State=Readonly<{carrier:string,heading:number,last:Attempt|null,extend:boolean}>

/** Recover the media time of a trusted down event from its dispatch lag.
 * Older input is stale. Dropping its correction would turn it into a fresh
 * attempt at the wrong time. Synthetic tapes supply their own time and no lag. */
export function pressTimeMs(heardMs:number,lagMs=0,playbackRate=1):number|null{
  if(!Number.isFinite(heardMs)||!Number.isFinite(lagMs)||lagMs>500||
    !Number.isFinite(playbackRate)||playbackRate<=0)return null
  return Math.max(0,Math.round(heardMs-Math.max(0,lagMs)*playbackRate))
}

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
function arrange(layout:string){
  let seed=2166136261
  for(const c of layout)seed=Math.imul(seed^c.charCodeAt(0),16777619)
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
export function relay(sheet:Score,layout:string=sheet.recording,tide=false){
  const {recording}=sheet, {ring,mix}=arrange(layout), times=relayTimes(sheet)
  // The school spreads during the silence between two playable accents.
  // Use the score, never a player's press time or how many turns they took.
  const spans=tide?Object.freeze(times.map((at,i)=>
    Math.max(2,Math.min(4,Math.round((at-(times[i-1]??0))/1000))))):undefined
  const initial:State=Object.freeze({carrier:"lead",heading:1,last:null,extend:true})
  /** Take back the extra reach, or use it again, before committing the pass. */
  function trim(state:State,extend:boolean):State{
    if(state.last?.outcome!=="precise"||state.extend===extend)return state
    return Object.freeze({...state,extend})
  }
  function longTarget(state:State,extend:boolean,atMs:number){
    const index=ring.indexOf(state.carrier), ahead=(n:number)=>ring[(index+state.heading*n+ring.length)%ring.length]!
    // Never bounce straight back on a cross-school pass. Count the extra
    // reach past any skipped swimmer, so precision still opens a new route.
    let reach=spans?.[upperBound(times,atMs)-1]??3
    if(ahead(reach)===state.last?.cue.from)reach++
    if(extend&&state.last?.outcome==="precise"){
      reach++
      if(ahead(reach)===state.last.cue.from)reach++
    }
    return ahead(reach)
  }
  function offer(state:State,atMs:number):Cue{
    const from=state.carrier, index=ring.indexOf(from)
    const next=ring[(index+state.heading+ring.length)%ring.length]!
    const near:Path=Object.freeze({to:next,reach:"near",windowMs:NEAR_MS})
    const far:Path=Object.freeze({to:longTarget(state,state.extend,atMs),reach:"far",windowMs:FAR_MS})
    // The order, not the timestamp, controls the side. In practice the same
    // school can accompany a different score without swapping the paths.
    const left=(mix(upperBound(times,atMs)+ring.length)&1)===(state.heading>0?1:0)?near:far
    return Object.freeze({id:recording+":"+atMs,recording,from,atMs,left,right:left===near?far:near,preciseMs:PRECISE_MS})
  }
  function cue(state:State,ms:number):Cue|null{
    if(!Number.isSafeInteger(ms))return null
    const atMs=times[upperBound(times,ms-LATE_MS-1)]
    return atMs===undefined||ms<atMs-PREVIEW_MS||atMs<=(state.last?.cue.atMs??-1)?null:offer(state,atMs)
  }
  function press(state:State,ms:number,side:Side,input:Attempt["input"],mode:Attempt["mode"]|"off"):State{
    if(mode==="off")return state
    const target=cue(state,ms)
    if(!target)return state
    const path=target[side],offsetMs=ms-target.atMs,error=Math.abs(offsetMs)
    const outcome=error<=target.preciseMs?"precise":error<=path.windowMs?"catch":"miss"
    const last:Attempt=Object.freeze({cue:target,side,mode,input,atMs:ms,offsetMs,outcome,extend:state.extend})
    const carrier=outcome==="miss"?state.carrier:path.to
    const heading=outcome!=="miss"&&path.reach==="far"?-state.heading:state.heading
    return Object.freeze({carrier,heading,last,extend:true})
  }
  // The person sees a choice, commits, then sees contact. Keep the old
  // paths until the light lands, even when an early press has been accepted.
  function stage(state:State,ms:number){
    const at=times[upperBound(times,ms-RECOVERY_MS-1)]
    const committed=state.last?.cue.atMs===at?state.last:null
    const action=committed&&committed.atMs<=ms?committed:null
    const paths=committed?.cue??(at!==undefined&&ms>=at-PREVIEW_MS?offer(state,at):null)
    const landing=action&&action.outcome!=="miss"?Math.max(action.cue.atMs,action.atMs+90):null
    const carrier=committed&&(!action||landing!==null&&ms<landing)?committed.cue.from:state.carrier
    const next=times[upperBound(times,ms+PREVIEW_MS)]
    // The receivers may start swimming into view before they show a choice.
    const gather=next!==undefined&&next-ms<PREVIEW_MS+570?offer(state,next):null
    const preparing=(!committed&&paths)||gather
    const alternate=state.last?.outcome==="precise"&&preparing?longTarget(state,!state.extend,preparing.atMs):null
    return {carrier,cue:paths,action,landing,gather,alternate}
  }
  const course=spans?{rules:TIDE_RULES,spans}:{rules:RELAY_RULES}
  return Object.freeze({...course,layout,initial,times,ring:Object.freeze(ring),cue,press,stage,trim})
}
