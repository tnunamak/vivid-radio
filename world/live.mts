import {composeArc} from "./arc.mjs"
import {reader} from "./reading.mjs"
import {arrange,perform} from "./migration.mjs"
import {direction, present} from "./direction.mjs"
import {score, type Score} from "./score.mjs"

type Response = {id:string, sheet:Score}
type Load = (id:string) => Promise<Response|null>

// Only the current request may publish. A failed or superseded recording
// immediately leaves the world on the live spectrum alone.
export function liveDirection(load:Load, encounter?:"passage"|"eclipse"|"migration"|null) {
  let arc:ReturnType<typeof composeArc>=null
  let read:ReturnType<typeof reader>|null=null
  let plan:ReturnType<typeof arrange>|undefined
  let requested="", serial=0, sheet:Score|null=null
  async function select(id:string) {
    if (id===requested) return
    requested=id
    sheet=null
    plan=undefined
    arc=null
    read=null
    const token=++serial
    if (!id) return
    try {
      const result=await load(id)
      if (token!==serial || result?.id!==id || result.sheet.version!==1) return
      const {recording,durationMs,lifts}=result.sheet
      if (!/^[a-f0-9]{64}$/.test(recording) || !Array.isArray(lifts) || lifts.length>450) return
      const {pulse,hits}=result.sheet
      if(pulse!==undefined&&(!Array.isArray(pulse?.beats)||pulse.beats.length>6000||!Array.isArray(pulse.bars)||pulse.bars.length>pulse.beats.length))return
      if(hits!==undefined&&[hits?.low,hits?.mid].some(b=>!b||!Array.isArray(b.at)||b.at.length>8000||!Array.isArray(b.strength)||b.strength.length!==b.at.length))return
      const candidate=score(recording,durationMs,lifts,result.sheet.arc,{pulse,hits})
      const reading=reader(candidate)
      if(encounter==="migration"){arc=composeArc(candidate.arc);plan=arrange(candidate)}
      sheet=candidate
      read=reading
    } catch { /* Audio and the real-time detector remain independent. */ }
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
  function reading(id:string,seconds:number){
    if(!sheet||id!==requested)return null
    return read?.(seconds*1000)??null
  }
  return {select,sample,contour,reading}
}
