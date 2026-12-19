import {readFile} from "node:fs/promises"
import {pathToFileURL} from "node:url"
import timeline from "../../public/section-timeline.js"
import {cast,risesOf} from "../../runtime/world/core/cast.mjs"
import {temper} from "../../runtime/world/core/temper.mjs"
import {blank,DEFAULT,play} from "../../runtime/world/core/patch.mjs"
import {reader,steadyBars} from "../../runtime/world/core/reading.mjs"
import {readScore} from "../../runtime/world/core/score.mjs"
import {direction,present} from "../../runtime/world/core/direction.mjs"

const dt=1/60
const atPercentile=(sorted,p)=>{
  if(!sorted.length)return null
  const x=(sorted.length-1)*p,lo=Math.floor(x)
  return sorted[lo]+(sorted[Math.ceil(x)]-sorted[lo])*(x-lo)
}
export function performanceReport(input,track={}){
  const {sheet}=readScore(input.sheet??input)
  const {pulse,durationMs,recording}=sheet
  const bars=pulse?steadyBars(pulse.bars,pulse.beats.length).map(i=>pulse.beats[i]):[]
  const sections=timeline.sectionsOf(track.lyrics,{timings:track.timings,durationSec:durationMs/1000,cues:{lifts:sheet.lifts,bars}})
  const company=cast(sheet,track.timings,sections), read=reader(sheet), step=play(DEFAULT), drives=blank()
  const shares={voice:0,pulse:0,line:0,none:0}, holds=[], presence=[]
  let role="none", began=0, handovers=0, unison=false, cue=null
  for(let frame=0;frame*dt*1000<durationMs;frame++){
    const ms=frame*dt*1000, r=read(ms), c=company(ms,r)
    step(r,null,dt,drives,cue,null,c)
    const next=drives["soloist.arrive"].part??"none"
    if(next!==role){
      if(frame){handovers++;if(role!=="none")holds.push((ms-began)/1000)}
      role=next;began=ms
    }
    shares[role]+=Math.min((frame+1)*dt*1000,durationMs)-ms
    if(c?.presence!=null)presence.push(drives["company.presence"].value)
    unison ||= drives.stroke.spread==="unison"&&drives.stroke.source!==null
    // Same one-tick cue handover as the page.
    const moment=direction(sheet,recording,ms)
    cue=moment?present(moment,{manual:false,reduced:false,encounter:null}).cue:null
  }
  if(role!=="none")holds.push((durationMs-began)/1000)
  holds.sort((a,b)=>a-b);presence.sort((a,b)=>a-b)
  for(const part of Object.keys(shares))shares[part]=Math.min(1,shares[part]/durationMs)
  // Read the actual starts, not sampled frames; even a short section is a place.
  const lastPlace=company(durationMs-1e-6,null)?.place?.count??0
  const returns=sections.reduce((n,section)=>n+Number(Boolean(company(section.start*durationMs,null)?.placeReturn)),0)
  return {recording,leadShare:shares,handovers,medianHoldSeconds:atPercentile(holds,.5),
    presence:{p10:atPercentile(presence,.1),p50:atPercentile(presence,.5),p90:atPercentile(presence,.9)},
    sections:lastPlace,returns,unison,rises:risesOf(sheet).length,temper:temper(sheet)}
}
const json=async input=>/^https?:\/\//i.test(input)?fetch(input,{signal:AbortSignal.timeout(10000)}).then(response=>{
  if(!response.ok)throw Error(response.status+" reading "+input)
  return response.json()
}):JSON.parse(await readFile(input,"utf8"))
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    if(process.argv.length<3)throw Error("Usage: npm run world:performance -- SCORE[::TRACK] ...")
    for(const arg of process.argv.slice(2)){
      const [score,track]=arg.split("::")
      console.log(JSON.stringify(performanceReport(await json(score),track?await json(track):undefined)))
    }
  }catch(error){console.error(error.message);process.exitCode=1}
}
