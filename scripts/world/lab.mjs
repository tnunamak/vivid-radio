import {composeArc} from "../../runtime/world/core/arc.mjs"
// Render the actual station without opening a port, contacting the station,
// or adding test controls to the shipped client.
import { attributeLight } from "./attribution.mjs"
import { normalizeCommands, dispatchCommand } from "./commands.mjs"
import { checkpointIndex, branchCommands } from "./branch.mjs"
import { openCheckpoint, seal, differences } from "./checkpoint.mjs"
import { recordGestures } from "./record.mjs"
import { chromium } from "playwright-core"
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { labPatch, labPatchNames, replaySheet, snapshotDrives } from "./lab-patch.mjs"
import { createScores } from "../../recording-score.js"
import { arrange, perform } from "../../runtime/world/core/migration.mjs"
import { direction, momentsFor, present } from "../../runtime/world/core/direction.mjs"

const {REPLAY,CHECKPOINT_MS}=process.env
const resume=process.argv[2]==="--resume"
const tail=resume?process.argv[4]:undefined
if(resume && (!process.argv[3] || process.argv.length>5 || REPLAY || CHECKPOINT_MS || process.env.FILM==="1"))
  throw Error("Usage: world:resume -- report.json [tail.json]. Use REPLAY and a master for film.")
const replayPath=resume?process.argv[3]:REPLAY
const replay=replayPath?JSON.parse(readFileSync(replayPath,"utf8")):null
const saved=resume?replay.summary:null
const patch=labPatch(process.env.WORLD_PATCH,replay?.summary,resume)
const [file,startArg="auto",secondsArg="6",size="390x844",variant="directed",tierArg="2",seedArg="17"]=resume
  ? ["--resume",saved.start,saved.seconds,saved.viewport.width+"x"+saved.viewport.height,saved.variant,saved.tier,saved.info.seed]
  : process.argv.slice(2)
const orchard=replay ? replay.summary.world==="orchard" : process.env.ORCHARD==="1"
const encounter=saved?.encounter??process.env.ENCOUNTER??(orchard?"migration":"passage")
if(orchard && encounter!=="migration")throw Error("The Orchard uses migration timing")
if(!["passage","eclipse","school","migration"].includes(encounter))throw Error("Unknown encounter")
const [width,height]=size.split("x").map(Number), seconds=Number(secondsArg), tier=Number(tierArg), seed=Number(seedArg)
if (!file || ![width,height,seconds,tier,seed].every(Number.isSafeInteger) ||
    !/^[0-9]+x[0-9]+$/.test(size) || width<100 || height<100 || width*height>4200000 ||
    seconds<1 || seconds>(process.env.LONG_FLIGHT==="1"?300:60) || tier<0 || tier>3 || !["base","directed","reduced","live","candidate","unscored","shifted"].includes(variant))
  throw Error("[WORLD_PATCH="+labPatchNames+"] npm run world:lab -- FILE [startSeconds|auto] [1..60 seconds] [390x844] [directed|base|reduced|live|candidate|unscored|shifted] [tier 0..3] [seed]")

const ff=(args)=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{maxBuffer:64*1024*1024})
const raw=resume?null:ff(["-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
const recording=resume?replay.sheet.recording:createHash("sha256").update(raw).digest("hex")
// Fresh tapes use the normal score builder, including its optional master-bound pulse.json.
// A replay keeps the saved score and tape so changing the patch cannot change the inputs.
const sheet=replay?replaySheet(replay.sheet,recording):await createScores(undefined,undefined,{awaitBands:true})(recording,file,raw,recording)
if(!sheet)throw Error("Could not analyze the recording")
const arc=composeArc(sheet.arc)
const id=sheet.recording
const moments=momentsFor(sheet)
const peak=moments.find(moment=>moment.crest)??moments.reduce((a,b)=>!a||a.strength<b.strength?b:a,null)
const start=startArg==="auto"?Math.max(0,Math.min((sheet.durationMs/1000)-seconds,(peak?.cueMs??2400)/1000-2.4)):Number(startArg)
if(!Number.isFinite(start)||start<0||start+seconds>sheet.durationMs/1000)throw RangeError("Clip outside recording")
const film=process.env.FILM==="1"
// The live station fills the school with one jellyfish for each archived song, up to fourteen. A bare render has none.
const archive=Number(process.env.ARCHIVE??0)
if(!Number.isInteger(archive) || archive<0 || archive>14)throw Error("ARCHIVE is a whole number from 0 to 14")
const fps=Number(saved?.fps??process.env.FPS??30)
if (![15,20,30,60].includes(fps)) throw RangeError("FPS must divide 60 and be at least 15")
if(CHECKPOINT_MS && !/^\d+$/.test(CHECKPOINT_MS))throw Error("CHECKPOINT_MS must be integer milliseconds")
const ms=resume?openCheckpoint(replay):CHECKPOINT_MS?Number(CHECKPOINT_MS):null
const mark=ms===null?null:checkpointIndex(ms,fps,seconds)
if(replay && process.env.COMMANDS)throw Error("Replay already includes the flight commands")
const capturePath=process.env.CAPTURE
if(capturePath && (mark!==null || replay || process.env.COMMANDS || film))throw Error("Capture needs a fresh session")
const context={width,height,seconds,seed,recording:id}
const source=replay?.version===2
  ? {version:2,viewport:replay.summary.viewport,seed:replay.summary.info.seed,recording:replay.sheet.recording,events:replay.commands}
  : replay?replay.commands:process.env.COMMANDS?JSON.parse(readFileSync(process.env.COMMANDS,"utf8")):[]
const commands=resume?branchCommands(source,ms,tail?JSON.parse(readFileSync(tail,"utf8")):undefined,context)
  :normalizeCommands(source,context)
const route=commands.length?createHash("sha256").update(JSON.stringify(commands)).digest("hex").slice(0,8):"guide"
const pathPrefix=(process.env.WORLD_OUTPUT??"runtime/world")+"/"+(orchard?"orchard-":"")+[id.slice(0,10),Math.round(start*1000),seconds,size,encounter,variant,patch,tier,seed,fps,route,replay?"replay":"record",film?"film":"profile"].join("-")
mkdirSync(process.env.WORLD_OUTPUT??"runtime/world",{recursive:true})
const out=mark===null?pathPrefix:mkdtempSync(pathPrefix+"-at"+ms+"-")
if(mark===null)mkdirSync(out,{recursive:true})
const stride=60/fps, count=seconds*fps, warmup=Math.min(60,Math.floor(start*60))
const ticks=warmup+count*stride
const lightFrames=new Set(process.env.LIGHT_FRAMES?.split(",").map(Number))
for(const i of lightFrames)if(!Number.isInteger(i)||i<0||i>=count)throw Error("Invalid LIGHT_FRAMES index")
const lights=[]
const clip=replay?null:ff(["-ss",Math.max(0,start-warmup/60).toFixed(9),"-i",file,"-t",String(seconds+warmup/60+.2),"-ac","1","-ar","44100","-f","wav","-"])
const plan=arrange(sheet)
const frames=Array.from({length:ticks},(_,i)=>{
  const time=start+(i-warmup)/60
  const cue=direction(sheet,id,time*1000)
  const policy={encounter:encounter==="school"?"passage":encounter,manual:false,reduced:variant==="reduced"}
  const view=present(variant==="base"?null:cue,policy)
  if(encounter==="migration"){
    const heard=variant==="shifted" ? (time>=1.5?direction(sheet,id,time*1000-1500):null)
      : ["base","reduced","unscored"].includes(variant)?null:cue
    return {time,cue,view:{...view,arc:arc?.(time),migration:perform(plan,id,heard)}}
  }
  // Alter only the requested encounter. Keep the lens, weather and other schools on time.
  if(variant==="unscored" || variant==="shifted"){
    const delayed=variant==="shifted" && time>=1.5 ? direction(sheet,id,time*1000-1500) : null
    const alternate=present(delayed,policy)
    if(encounter==="school")return {time,cue,view,school:alternate.passage}
    return {time,cue,view:{...view,[encounter]:alternate[encounter]}}
  }
  return {time,cue,view}
})
if(replay){
  const valid=x=>Number.isFinite(x) && x>=0 && x<=1
  if(![1,2].includes(replay.version) || replay.sheet?.recording!==id || replay.summary?.info?.seed!==seed ||
     !Array.isArray(replay.tape) || replay.tape.length!==ticks || replay.tape.some((s,i)=>
       s?.time!==frames[i].time || typeof s.hits?.beat!=="boolean" ||
       ["kick","low","air","pres"].some(k=>!valid(s.bands?.[k])) ||
       ["kick","snare","swell"].some(k=>!valid(s.hits[k]))))
    throw Error("Replay requires the same recording, seed, time range and valid sensor data")
}
const read=path=>readFileSync(path,"utf8")
// Supply the optional composition root argument. Never rewrite a
// shader, sensor, animation loop or timing decision in the test runner.
const hostSlot="/* world host */"
const template=read("public/index.html").replace(' data-encounter="migration"','')
if(template.split(hostSlot).length!==2)throw Error("Missing or duplicate world host")
const shell=variant==="candidate" ? template.replace("<html ",`<html data-encounter="${encounter==="school"?"passage":encounter}" `) : template
const html=shell.replace(hostSlot,"window.labHost")
const browser=await chromium.launch({headless:!capturePath,executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
  args:["--enable-gpu","--use-angle=gl"]})
try {
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:"block",
    reducedMotion:variant==="reduced"?"reduce":"no-preference"})
  const errors=[]
  page.on("pageerror",e=>errors.push(e.message))
  page.on("console",m=>{if(/Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(0,400))})
  await page.route("**/*",route=>{
    const u=new URL(route.request().url()), path=u.pathname
    if(u.origin!=="https://world.invalid")return route.abort()
    if(path==="/")return route.fulfill({contentType:"text/html",body:html})
    if(/^\/api\/direction-v1\/[a-z]+\.mjs$/.test(path))
      return route.fulfill({path:"runtime/world/core/"+path.split("/").pop(),contentType:"text/javascript"})
    if(path==="/api/score/"+id.slice(0,16))return route.fulfill({json:{id:id.slice(0,16),sheet}})
    if(path==="/clip" && clip)return route.fulfill({contentType:"audio/wav",body:clip})
    if(path==="/vendor/three-160.min.js")return route.fulfill({path:"node_modules/three/build/three.min.js"})
    if(/^\/[\w.-]+\.(js|css)$/.test(path))return route.fulfill({path:"public"+path})
    return route.fulfill({status:404})
  })
  // The live shell never fetches or instantiates the experimental school.
  if(variant!=="live" && encounter!=="eclipse" && encounter!=="migration")
    await page.addInitScript({path:"public/passage-school.js"})
  await page.addInitScript({content:`window.dispatchCommand=(${dispatchCommand});window.recordGestures=(${recordGestures});window.snapshotDrives=(${snapshotDrives})`})
  await page.addInitScript(({n,tier,variant})=>{
    Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
    window.labHost={
      fixedTier:tier, nowMs:()=>window.inputTime??1000,
      attach:rig=>{window.rig=rig},
      direction:["live","candidate"].includes(variant)?undefined:()=>window.intent,
      beforeDraw:()=>{window.drawStart=performance.now()}
    }
    window.requestAnimationFrame=()=>1
  },{n:seed,tier,variant})
  await page.goto("https://world.invalid/?sea=old&"+(orchard?"world=orchard&":"")+"seed="+seed)
  if(errors.length)throw Error(errors.join("\n"))
  if(orchard)await page.waitForFunction(()=>!!window.rig,null,{polling:50,timeout:10000})
  if(orchard && !await page.evaluate(()=>!!window.rig?.scene.getObjectByName("orchard haze")))throw Error("Orchard failed to mount")
  const info=await page.evaluate(async ({sheet,frames,seed,warmup,commands,saved,observe,patch,orchard,archive})=>{
    const {renderer,rt}=window.rig
    const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info")
    renderer.info.autoReset=false
    Object.defineProperty(audio,"paused",{value:false})
    const track={id:sheet.recording.slice(0,16),durationSec:sheet.durationMs/1000,startedAt:1,tags:"",title:""}
    const strokes=[]
    if(!orchard){
      const {reader,steadyBars}=await import("/api/direction-v1/reading.mjs")
      const read=reader(sheet)
      labHost.castScore={id:track.id,sheet,lifts:sheet.lifts,
        bars:sheet.pulse?steadyBars(sheet.pulse.bars,sheet.pulse.beats.length).map(i=>sheet.pulse.beats[i]):[]}
      labHost.reading=(id,seconds,out)=>id===track.id?read(seconds*1000,out):null
      labHost.stroke=(phase,tapPhase,lock,tick,drives)=>{
        if(tick!==strokes.length)throw Error("Missing stroke tick at "+tick)
        strokes.push({tick,phase,tapPhase,lock,drives:window.snapshotDrives(drives)})
      }
      if(!await rig.setStrokePatch(patch))throw Error("The score modules did not load, so nothing would follow the song")
    }
    state={current:track,history:Array.from({length:archive},(_,i)=>({id:(i+1).toString(16).padStart(16,"0"),tags:""})),queue:[],likes:{}}
    window.dispatchEvent(new CustomEvent("jam:station-state",{detail:state}))
    if(!labHost.direction){
      Object.defineProperty(audio,"currentSrc",{value:"https://world.invalid/audio/"+track.id})
      await window.rig.followAudio()
    }
    const tape=saved??[]
    if(!saved){
      const ctx=new OfflineAudioContext(1,Math.ceil((frames.length/60+.3)*44100),44100)
      const src=ctx.createBufferSource()
      src.buffer=await ctx.decodeAudioData(await (await fetch("/clip")).arrayBuffer())
      analyser=ctx.createAnalyser()
      analyser.fftSize=2048
      analyser.smoothingTimeConstant=.35
      sr=ctx.sampleRate
      freqData=new Uint8Array(analyser.frequencyBinCount)
      src.connect(analyser).connect(ctx.destination)
      src.start()
      const stops=frames.map((_,i)=>ctx.suspend(i/60))
      const done=ctx.startRendering()
      // Record before rendering. Every display schedule consumes the exact
      // same tick inputs, including attacks between two displayed frames.
      const meter=createRhythm()
      for(let i=0;i<frames.length;i++){
        await stops[i]
        sampleBands()
        const time=frames[i].time
        const hits=meter.update(analyser,time,1/60,true,track.id)
        tape.push({time,bands:{...bands},hits:{...hits}})
        await ctx.resume()
      }
      await done
    }
    let cursor=0
    joined=true
    labHost.input=tick=>{
      const input=tape[tick]
      if(!input)throw Error("Simulation exhausted its input tape")
      while(cursor<commands.length && commands[cursor].atMs*60<=(tick-warmup)*1000){
        const c=commands[cursor++]
        window.inputTime=1000+warmup*1000/60+c.atMs
        if(c.type==="station"){
          track.startedAt=c.airing
          state.history=c.archive?[{id:c.archive.toString(16).padStart(16,"0"),tags:""}]:[]
          window.dispatchEvent(new CustomEvent("jam:station-state",{detail:state}))
        }else dispatchCommand(c)
      }
      window.inputTime=1000+tick*1000/60
      window.intent=frames[tick].view
      return input
    }
    // The no-crossing control keeps the same phrase lighting.
    if(!labHost.direction && !document.documentElement.dataset.encounter)labHost.contour=()=>window.intent?.arc
    // A school-only control must leave the city, surface and sky on the
    // original score. The school normally shares the city's uniform objects.
    // Fork just its two cue inputs. The directed take uses the untouched rig.
    if(Object.hasOwn(frames[0],"school")){
      const school=rig.scene.getObjectByName("passageSchool")
      if(!school)throw Error("Missing passage school")
      const passage=school.material.uniforms.uPassage.value.clone()
      const presence={value:0}
      school.material.uniforms={...school.material.uniforms,uPassage:{value:passage},uPresence:presence}
      const before=labHost.beforeDraw
      labHost.beforeDraw=()=>{
        const cue=frames[__jam.world.tick-1].school
        passage.set(cue?.frontZ??0,cue?.halfWidth??0,cue?.power??0,cue?.gather??0)
        presence.value=cue?.presence??0
        school.visible=presence.value>0
        before()
      }
    }
    const timer=gl.getExtension("EXT_disjoint_timer_query_webgl2")
    const queries=[], samples=[]
    // Optional, local-only record of a subject and its camera in parent space.
    const subject=observe && rig.scene.getObjectByName(observe)
    if(observe && !subject) throw Error("Unknown lab subject "+observe)
    function observePose(){
      const parent=subject.parent
      cameraPose.multiplyMatrices(inverse.copy(parent.matrixWorld).invert(),rig.camera.matrixWorld)
      return {camera:cameraPose.toArray(),visible:parent.visible,
        time:rig.time,music:structuredClone(__jam.world.music)}
    }
    const cameraPose=new THREE.Matrix4(), inverse=new THREE.Matrix4()
    let choirDraws=0
    if(document.documentElement.dataset.encounter==="migration"){
      const draw=renderer.renderBufferDirect
      renderer.renderBufferDirect=function(camera,scene,geometry,material,object,group){
        if(object.name==="procession"||object.name==="resonators")choirDraws++
        return draw.call(this,camera,scene,geometry,material,object,group)
      }
    }
    window.stepLab=async (i,capture,verify=false)=>{
      audio.currentTime=frames[i].time
      choirDraws=0
      renderer.info.reset()
      const q=timer && gl.createQuery()
      if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      const begin=performance.now()
      rig.frame(1000+i*1000/60)
      if(__jam.world.tick!==i+1 || __jam.world.dropped)throw Error("Missing simulation ticks at "+i)
      const end=performance.now()
      if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push(q)}
      const {calls,triangles,points}=renderer.info.render
      const camera=rig.camera
      // The picture reuses one drives object every tick. Copy it, or every
      // sample would show the last tick's music.
      samples.push({airing:track.startedAt,follow:rig.subject(),targets:rig.targets(),pitch:__jam.pitch,dist:__jam.dist,pan:__jam.pan,contact:__jam.world.contact,
        cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),fov:camera.fov,
        update:drawStart-begin,submit:end-drawStart,calls,choirDraws,triangles,points,
        ...renderer.info.memory,programs:renderer.info.programs.length,
        music:structuredClone(__jam.world.music),answering:__jam.world.answering,beat:__jam.world.beatCount,location:__jam.world.location,time:audio.currentTime,
        tick:__jam.world.tick,flight:__jam.world.flight,velocity:__jam.world.velocity,yaw:__jam.yaw})
      if(subject)samples.at(-1).subject=observePose()
      const image=capture?renderer.domElement.toDataURL("image/png").split(",")[1]:null
      if(verify){
        const pixels=renderer.getContext()
        const bytes=new Uint8Array(pixels.drawingBufferWidth*pixels.drawingBufferHeight*4)
        pixels.readPixels(0,0,pixels.drawingBufferWidth,pixels.drawingBufferHeight,pixels.RGBA,pixels.UNSIGNED_BYTE,bytes)
        const digest=await crypto.subtle.digest("SHA-256",bytes)
        const pixelHash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")
        const sample=samples.at(-1)
        Object.assign(sample,{cursor,music:structuredClone(__jam.world.music),pixelHash})
        return {image,sample}
      }
      return {image}
    }
    window.finishLab=async ()=>{
      if(timer){
        const end=performance.now()+2000
        while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE) && performance.now()<end)
          await new Promise(resolve=>setTimeout(resolve,10))
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT))queries.forEach((q,i)=>{
          if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))samples[i].gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        })
        queries.forEach(q=>gl.deleteQuery(q))
      }
      return {samples,tape,strokes}
    }
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown",target:[rt.width,rt.height],
      browser:navigator.userAgent,timer:!!timer,seed}
  },{sheet,frames,seed,warmup,commands,saved:replay?.tape,observe:process.env.OBSERVE,patch,orchard,archive})
  // Warm up from the same tick zero, even at a fractional clip offset.
  const preroll=[]
  for(let i=0;i<warmup;i+=stride)preroll.push(i)
  for(const i of preroll)await page.evaluate(i=>stepLab(i,false),i)
  if(capturePath){
    const recorded=await page.evaluate(async ({context,warmup,stride,count})=>{
      const start=performance.now()
      labHost.nowMs=()=>1000+warmup*1000/60+performance.now()-start
      const recorder=recordGestures({...context,initialState:state})
      for(let i=0;i<count;i++){
        await new Promise(resolve=>setTimeout(resolve,start+i*stride*1000/60-performance.now()))
        await stepLab(warmup+i*stride,false)
      }
      await new Promise(resolve=>setTimeout(resolve,start+context.seconds*1000-performance.now()))
      return recorder.stop()
    },{context,warmup,stride,count})
    if(errors.length)throw Error(errors.join("\n"))
    normalizeCommands(recorded,context)
    writeFileSync(capturePath,JSON.stringify(recorded,null,2),{flag:"wx"})
    console.log("Saved",recorded.events.length,"inputs to",capturePath)
  }else{
    const startReplay=performance.now()
    let firstChange=null, reconstructionMs=null
    for(let index=0;index<count;index++){
      const capture=film || (seconds>60 && index%(fps*10)===0) || index===mark || index===0 || index===count-1 || index===Math.floor(count/2)
      const {image:png,sample}=await page.evaluate(args=>stepLab(...args),[warmup+index*stride,capture,mark!==null && index>=mark])
      if(lightFrames.has(index))lights.push({index,...await page.evaluate(attributeLight)})
      if(resume && index>=mark && !firstChange){
        if(index===mark)reconstructionMs=Math.round(performance.now()-startReplay)
        const fields=differences(replay.samples[index],sample)
        if(fields.length){
          if(index===mark || !tail)throw Error("Checkpoint diverged at tick "+sample.tick+" on "+fields.join(", "))
          firstChange={tick:sample.tick,atMs:index*1000/fps,fields}
        }
      }
      if(errors.length)throw Error(errors.join("\n"))
      if(capture)writeFileSync(out+"/"+String(index).padStart(4,"0")+".png",Buffer.from(png,"base64"))
    }
    const result=await page.evaluate(()=>finishLab())
    const samples=result.samples.slice(preroll.length)
    // A low film FPS can leave tail input ticks beyond the final simulated
    // frame. Every tick the simulation did execute must have one observation.
    if(!orchard && result.strokes.length!==samples.at(-1).tick)throw Error("Incomplete stroke trace")
    const strokes=result.strokes.slice(warmup)
    for(const [i,s] of samples.entries())if(Math.abs(s.time-frames[i*stride+warmup].time)>.001 || !s.calls || !s.location.every(Number.isFinite))
      throw Error("Clock or render failed at "+i)
    const stats={}
    for(const name of ["update","submit","gpu","calls","triangles","points"]){
      const series=samples.map(s=>s[name]).filter(Number.isFinite).sort((a,b)=>a-b)
      stats[name]=series.length?[.5,.95].map(p=>+series[Math.ceil(series.length*p)-1].toFixed(3)):null
    }
    const resources={}
    for(const name of ["geometries","textures","programs"]){
      const counts=samples.map(s=>s[name])
      resources[name]={first:counts[0],peak:Math.max(...counts),last:counts.at(-1)}
    }
    const summary={world:orchard?"orchard":"sea",encounter,resources,observed:process.env.OBSERVE,viewport:{width,height},out,info,film,archive,start,seconds,fps,tier,variant,patch,warmup,lifts:sheet.lifts.length,beats:samples.at(-1).beat-samples[0].beat,medianAndP95:stats}
    const report={version:2,summary,sheet,commands,tape:result.tape,frames:frames.slice(warmup),samples,strokes}
    if(mark!==null){
      report.checkpoint=seal(report,ms)
      summary.checkpointMs=ms
      if(resume)summary.continuation={source:replay.checkpoint.digest,branched:!!tail,firstChange,reconstructionMs}
    }
    if(lights.length)writeFileSync(out+"/lights.json",JSON.stringify(lights,null,2))
    writeFileSync(out+"/report.json",JSON.stringify(report,null,2))
    if(film)ff(["-y","-framerate",String(fps),"-i",out+"/%04d.png","-ss",start.toFixed(9),"-i",file,"-t",String(seconds),"-map","0:v","-map","1:a","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-pix_fmt","yuv420p","-c:v","libx264","-c:a","aac",out+"/film.mp4"])
    console.log(JSON.stringify(summary))
  }
}finally{await browser.close()}
