// Three identical flights. Vary only the city's response to the score.
import {execFileSync} from "node:child_process"
import {randomInt} from "node:crypto"
import {mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from "node:fs"
import assert from "node:assert/strict"
import {compareRuns} from "./compare.mjs"

const [file,start,size="390x844"]=process.argv.slice(2)
if(!file || start===undefined)throw Error("Supply an audio file and a start about 11 seconds before a rise")
const dir=mkdtempSync("runtime/world/cuts-")
const variants=["directed","shifted","unscored"]
const key={}, metrics={}
let baseline, replay=""
for(const name of ["A","B","C"]){
  const [variant]=variants.splice(randomInt(variants.length),1)
  const args=["scripts/world/lab.mjs",file,start,"18",size,variant,"2"]
  const env={...process.env,REPLAY:replay,CAPTURE:"",COMMANDS:"",FILM:"1",WORLD_OUTPUT:dir}
  const summary=JSON.parse(execFileSync(process.execPath,args,{encoding:"utf8",env}))
  const path=summary.out+"/report.json"
  const report=JSON.parse(readFileSync(path))
  if(!baseline){baseline=report; replay=path}
  else assert.deepEqual(compareRuns(baseline,report),null)
  key[name]=variant
  metrics[name]=summary.medianAndP95
  renameSync(summary.out+"/film.mp4",dir+"/"+name+".mp4")
  if(path!==replay)rmSync(summary.out,{recursive:true})
}
rmSync(baseline.summary.out,{recursive:true})
writeFileSync(dir+"/key.json",JSON.stringify({key,metrics,recording:baseline.sheet.recording,start,size},null,2))
console.log(dir)
