// Five uninterrupted minutes with the production scene and no camera teleports.
// Supply any long master or a shorter one, which is looped for this drill.
import {execFileSync} from "node:child_process"
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs"
import assert from "node:assert/strict"
const file=process.argv[2]
if(!file)throw Error("Supply a local master")
mkdirSync("runtime/world",{recursive:true})
const dir=mkdtempSync("runtime/world/expedition-")
const keys=["W","A","E","S","D","Q","W","E","D","S","A","Q"]
const tape=keys.flatMap((k,i)=>[
  {atMs:i*25000,code:"Key"+k,down:true},
  {atMs:i*25000+24999,code:"Key"+k,down:false}
])
writeFileSync(dir+"/route.json",JSON.stringify(tape))
try{
  execFileSync("ffmpeg",["-v","error","-stream_loop","-1","-i",file,"-t","301","-ac","1","-ar","44100",dir+"/master.wav"])
  const env={...process.env,FPS:"15",LONG_FLIGHT:"1",ENCOUNTER:"migration",COMMANDS:dir+"/route.json",FILM:"0",
    CHECKPOINT_MS:"",CAPTURE:"",REPLAY:"",WORLD_OUTPUT:dir}
  const {out}=JSON.parse(execFileSync(process.execPath,["scripts/world/lab.mjs",dir+"/master.wav","0","300","320x512","candidate","0"],{env,encoding:"utf8",timeout:600000}))
  const {samples,summary}=JSON.parse(readFileSync(out+"/report.json"))
  assert.equal(samples.length,4500)
  const bounds=[0,1,2].map(i=>samples.map(s=>s.location[i])).map(a=>Math.max(...a)-Math.min(...a))
  for(const extent of bounds)assert.ok(extent>100)
  let travel=0
  for(const [i,s] of samples.entries()){
    assert.equal(s.tick,i*4+1)
    assert.ok(s.calls>0 && s.triangles>0 && s.location.every(Number.isFinite))
    if(!i)continue
    const d=Math.hypot(...s.location.map((x,j)=>x-samples[i-1].location[j]))
    assert.ok(d<2,"unexpected jump at "+s.tick)
    travel+=d
  }
  assert.ok(travel>1500)
  for(const key of ["geometries","textures","programs"]){
    const peak=a=>Math.max(...a.map(s=>s[key]))
    assert.ok(peak(samples.slice(-900))<=peak(samples.slice(0,-900)),key+" still growing")
  }
  console.log(JSON.stringify({out,travel,bounds,resources:summary.resources,frames:samples.length}))
}finally{rmSync(dir+"/master.wav",{force:true})}
