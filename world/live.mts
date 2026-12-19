import {composeArc} from "./arc.mjs"
import {reader,type ReadingBuffer} from "./reading.mjs"
import {arrange,perform} from "./migration.mjs"
import {direction, momentsFor, present} from "./direction.mjs"
import {readScore, type Score} from "./score.mjs"

type Response = {id:string, sheet:Score}
type Load = (id:string) => Promise<Response|null>
type Timer={set:(callback:()=>void,ms:number)=>unknown,clear:(handle:unknown)=>void}
// I/O adapter only: give the deterministic core no dependency on a wall clock.
declare const setTimeout:Timer["set"],clearTimeout:Timer["clear"]
const systemTimer:Timer={set:(callback,ms)=>setTimeout(callback,ms),clear:handle=>clearTimeout(handle)}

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
    const refetchDelays=[15000,30000,60000]
    function later(next:number){
      const ms=refetchDelays[next]
      if(ms===undefined)return
      retry=timer.set(()=>{if(token===serial){retry=undefined;void attempt(next+1)}},ms)
      const handle=retry as {unref?:()=>void}|undefined
      handle?.unref?.()
    }
    async function attempt(attempts:number){
      let result:Response|null
      try{result=await load(id)}catch{result=null}
      if(token!==serial)return
      if(!result){
        if(sheet||attempts===0)later(attempts)
        return
      }
      if(result.id!==id||result.sheet?.version!==1){if(sheet)later(attempts);return}
      try {
        const {sheet:candidate}=readScore(result.sheet)
        // An enrichment poll may fail or return the same base again. Keep
        // the usable original score live until the complete sheet arrives.
        if(sheet&&!candidate.bands){later(attempts);return}
        const reading=reader(candidate)
        if(encounter==="migration"){arc=composeArc(candidate.arc);plan=arrange(candidate)}
        momentsFor(candidate)
        sheet=candidate
        read=reading
        if(!candidate.bands&&candidate.arc?.length)later(attempts)
      } catch { if(sheet)later(attempts) /* Audio and the real-time detector remain independent. */ }
    }
    await attempt(0)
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
