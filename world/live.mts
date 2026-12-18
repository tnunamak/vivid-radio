import {composeArc,readTone} from "./arc.mjs"
import {reader,type ReadingBuffer} from "./reading.mjs"
import {arrange,perform} from "./migration.mjs"
import {direction, present} from "./direction.mjs"
import {maxHits,readHits} from "./hits.mjs"
import {MAX_PULSE_BEATS,readPulse} from "./pulse.mjs"
import {score, type Score} from "./score.mjs"

type Response = {id:string, sheet:Score}
type Load = (id:string) => Promise<Response|null>
type Timer={set:(callback:()=>void,ms:number)=>unknown,clear:(handle:unknown)=>void}
// I/O adapter only: give the deterministic core no dependency on a wall clock.
declare const setTimeout:Timer["set"],clearTimeout:Timer["clear"]
const systemTimer:Timer={set:(callback,ms)=>setTimeout(callback,ms),clear:handle=>clearTimeout(handle)}
function optional<T>(read:()=>T):T|undefined {try{return read()}catch{return undefined}}

// Only the current request may publish. A failed or superseded recording
// immediately leaves the world on the live spectrum alone.
export function liveDirection(load:Load, encounter?:"passage"|"eclipse"|"migration"|null,timer=systemTimer) {
  let arc:ReturnType<typeof composeArc>=null
  let read:ReturnType<typeof reader>|null=null
  let plan:ReturnType<typeof arrange>|undefined
  let requested="", serial=0, sheet:Score|null=null
  let retry:unknown
  async function select(id:string) {
    if (id===requested) return
    if(retry!==undefined){timer.clear(retry);retry=undefined}
    requested=id
    sheet=null
    plan=undefined
    arc=null
    read=null
    const token=++serial
    if (!id) return
    async function attempt(canRetry:boolean){
      let result:Response|null
      try{result=await load(id)}catch{result=null}
      if(token!==serial)return
      if(!result){
        if(canRetry){
          retry=timer.set(()=>{if(token===serial){retry=undefined;void attempt(false)}},15000)
          const handle=retry as {unref?:()=>void}|undefined
          handle?.unref?.()
        }
        return
      }
      if(result.id!==id||result.sheet?.version!==1)return
      try {
        const {recording,durationMs,lifts}=result.sheet
        if (!/^[a-f0-9]{64}$/.test(recording) || !Array.isArray(lifts) || lifts.length>450) return
        const base=score(recording,durationMs,lifts,result.sheet.arc)
        const {pulse,hits,tone}=result.sheet
        const safePulse=optional(()=>Array.isArray(pulse?.beats)&&pulse.beats.length<=MAX_PULSE_BEATS&&Array.isArray(pulse.bars)&&pulse.bars.length<=pulse.beats.length?readPulse(pulse,durationMs):undefined)
        const safeHits=optional(()=>[hits?.low,hits?.mid].every(b=>b&&Array.isArray(b.at)&&b.at.length<=maxHits(durationMs)&&Array.isArray(b.strength)&&b.strength.length===b.at.length)?readHits(hits,durationMs):undefined)
        const safeTone=optional(()=>readTone(tone,base.arc?.length??0))
        const candidate={...base,pulse:safePulse,hits:safeHits,tone:safeTone}
        const reading=reader(candidate)
        if(encounter==="migration"){arc=composeArc(candidate.arc);plan=arrange(candidate)}
        sheet=candidate
        read=reading
      } catch { /* Audio and the real-time detector remain independent. */ }
    }
    await attempt(true)
  }
  function sample(id:string, seconds:number, manual:boolean) {
    if (!sheet || id!==requested || !Number.isFinite(seconds) || seconds<0) return null
    const cue=direction(sheet,sheet.recording,seconds*1000)
    if(!cue)return null
    const view=present(cue,{manual,reduced:false,encounter:encounter==="migration"?null:encounter})
    return plan ? {...view,migration:perform(plan,sheet.recording,cue)} : view
  }
  function contour(id:string,seconds:number){
    if(!sheet||id!==requested||seconds*1000>=sheet.durationMs)return null
    return arc?.(seconds)??null
  }
  function reading(id:string,seconds:number,out?:ReadingBuffer){
    if(!sheet||id!==requested)return null
    return read?.(seconds*1000,out)??null
  }
  return {select,sample,contour,reading}
}
