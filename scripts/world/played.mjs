import {readFile} from "node:fs/promises"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import {pathToFileURL} from "node:url"
import {blank,DEFAULT,play} from "../../runtime/world/core/patch.mjs"
import {reader,upperBound} from "../../runtime/world/core/reading.mjs"
import {readScore} from "../../runtime/world/core/score.mjs"

const FRAME=1000/60
// Measure a reference swimmer using the actual CPU pose and contraction.
const world={window:{}}
for(const file of ["jellyfish","swimmers"])
  runInNewContext(readFileSync(new URL("../../public/"+file+".js",import.meta.url),"utf8"),world)
export function playedReport(input){
  const {sheet}=readScore(input.sheet??input), at=reader(sheet), step=play(DEFAULT), out=blank()
  const landings=[]
  let windows=0,played=0
  const school=world.createSwimmers(1), zero={x:0,y:0,z:0}
  school.spawn(0,zero,1)
  let prior=-Infinity, previous=-Infinity
  for(let start=0;start<sheet.durationMs;start+=8000){
    const yes=at((start+Math.min(sheet.durationMs,start+8000))/2)?.played
    if(yes!=null){windows++;if(yes)played++}
  }
  for(let frame=0;frame*FRAME<sheet.durationMs;frame++){
    const time=frame*FRAME, reading=at(time)
    step(reading,null,1/60,out)
    school.step(zero,zero,time/1000,1/60,{drives:out,recording:sheet.recording},world.jellyStroke)
    const pose=world.jellyStroke(school.body(0).phase-.45)
    if(previous>.8&&previous>=prior&&previous>pose)landings.push((frame-1)*FRAME)
    prior=previous;previous=pose
  }
  const attacks=[...(sheet.hits?.low.at??[]),...(sheet.hits?.mid.at??[])].sort((a,b)=>a-b)
  const aligned=landings.filter(t=>{
    const next=upperBound(attacks,t)
    return (t-(attacks[next-1]??-Infinity)<=70)||((attacks[next]??Infinity)-t<=70)
  }).length
  return {recording:sheet.recording,playedWindowShare:windows?played/windows:null,
    attackAlignedShare:attacks.length&&landings.length?aligned/landings.length:null,
    strokesPerSecond:landings.length/(sheet.durationMs/1000)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const inputs=process.argv.slice(2)
    if(!inputs.length)throw Error("Usage: npm run world:played -- SCORE.json [SCORE.json or URL ...]")
    for(const input of inputs){
      const json=/^https?:\/\//i.test(input)?await fetch(input,{signal:AbortSignal.timeout(10000)}).then(r=>{
        if(!r.ok)throw Error(r.status+" reading "+input)
        return r.json()
      }):JSON.parse(await readFile(input,"utf8"))
      console.log(JSON.stringify(playedReport(json)))
    }
  }catch(error){console.error(error.message);process.exitCode=1}
}
