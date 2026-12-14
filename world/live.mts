import {direction, present} from "./direction.mjs"
import {score, type Score} from "./score.mjs"

type Response = {id:string, sheet:Score}
type Load = (id:string) => Promise<Response|null>

// Only the current request may publish. A failed or superseded recording
// immediately leaves the world on the live spectrum alone.
export function liveDirection(load:Load, encounter?:"passage"|"eclipse"|null) {
  let requested="", serial=0, sheet:Score|null=null
  async function select(id:string) {
    if (id===requested) return
    requested=id
    sheet=null
    const token=++serial
    if (!id) return
    try {
      const result=await load(id)
      if (token!==serial || result?.id!==id || result.sheet.version!==1) return
      const {recording,durationMs,lifts}=result.sheet
      if (!/^[a-f0-9]{64}$/.test(recording) || !Array.isArray(lifts) || lifts.length>450) return
      sheet=score(recording,durationMs,lifts)
    } catch { /* Audio and the real-time detector remain independent. */ }
  }
  function sample(id:string, seconds:number, manual:boolean) {
    if (!sheet || id!==requested || !Number.isFinite(seconds) || seconds<0) return null
    const cue=direction(sheet,sheet.recording,seconds*1000)
    return cue ? present(cue,{manual,reduced:false,encounter}) : null
  }
  return {select,sample}
}
