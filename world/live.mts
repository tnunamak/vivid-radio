import {composeArc} from "./arc.mjs"
import {arrange,perform} from "./migration.mjs"
import {direction, present} from "./direction.mjs"
import {score, type Score} from "./score.mjs"

type Response = {id:string, sheet:Score}
type Load = (id:string) => Promise<Response|null>

// Only the current request may publish. A failed or superseded recording
// immediately leaves the world on the live spectrum alone.
export function liveDirection(load:Load, encounter?:"passage"|"eclipse"|"migration"|null) {
  let arc:ReturnType<typeof composeArc>=null
  let plan:ReturnType<typeof arrange>|undefined
  let requested="", serial=0, sheet:Score|null=null
  async function select(id:string) {
    if (id===requested) return
    requested=id
    sheet=null
    plan=undefined
    arc=null
    const token=++serial
    if (!id) return
    try {
      const result=await load(id)
      if (token!==serial || result?.id!==id || result.sheet.version!==1) return
      const {recording,durationMs,lifts}=result.sheet
      if (!/^[a-f0-9]{64}$/.test(recording) || !Array.isArray(lifts) || lifts.length>450) return
      sheet=score(recording,durationMs,lifts,result.sheet.arc)
      if(encounter==="migration")arc=composeArc(sheet.arc)
      if(encounter==="migration")plan=arrange(sheet)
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
  return {select,sample,contour}
}
