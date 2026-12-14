// Render the actual station without opening a port, contacting the station,
// or adding test controls to the shipped client.
import { chromium } from "playwright-core"
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { analyze } from "../../runtime/world/core/score.mjs"
import { direction, present } from "../../runtime/world/core/direction.mjs"

const [file,startArg="auto",secondsArg="6",size="390x844",variant="directed",tierArg="2",seedArg="17"]=process.argv.slice(2)
const [width,height]=size.split("x").map(Number), seconds=Number(secondsArg), tier=Number(tierArg), seed=Number(seedArg)
if (!file || ![width,height,seconds,tier,seed].every(Number.isSafeInteger) ||
    !/^[0-9]+x[0-9]+$/.test(size) || width<100 || height<100 || width*height>4200000 ||
    seconds<1 || seconds>60 || tier<0 || tier>3 || !["base","directed","reduced"].includes(variant))
  throw Error("npm run world:lab -- FILE [startSeconds|auto] [1..60 seconds] [390x844] [directed|base|reduced] [tier 0..3] [seed]")

const ff=(args)=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{maxBuffer:64*1024*1024})
const raw=ff(["-i",file,"-ac","1","-ar","8000","-f","s16le","-"])
const id=createHash("sha256").update(raw).digest("hex")
const sheet=analyze(id,new Int16Array(raw.buffer,raw.byteOffset,raw.length/2))
const peak=sheet.lifts.reduce((a,b)=>a && a.strength>=b.strength?a:b,null)
const start=startArg==="auto"?Math.max(0,Math.min((sheet.durationMs/1000)-seconds,(peak?.atMs??2400)/1000-2.4)):Number(startArg)
if(!Number.isFinite(start)||start<0||start+seconds>sheet.durationMs/1000)throw RangeError("Clip outside recording")
const film=process.env.FILM==="1"
const out=(process.env.WORLD_OUTPUT??"runtime/world")+"/"+[id.slice(0,10),Math.round(start*1000),seconds,size,variant,tier,seed,film?"film":"profile"].join("-")
mkdirSync(out,{recursive:true})
const fps=30, count=seconds*fps, warmup=Math.min(30,Math.floor(start*fps))
const clip=ff(["-ss",String(start-warmup/fps),"-i",file,"-t",String(seconds+warmup/fps+.2),"-ac","1","-ar","44100","-f","wav","-"])
const frames=Array.from({length:count+warmup},(_,i)=>{
  const time=start+(i-warmup)/fps
  const cue=direction(sheet,id,time*1000)
  return {time,cue,view:present(variant==="base"?null:cue,{manual:false,reduced:variant==="reduced"})}
})
const read=path=>readFileSync(path,"utf8")
// Supply only the optional composition root argument. Never rewrite a
// shader, sensor, animation loop or timing decision in the test runner.
const hostSlot="/* world host */"
const template=read("public/index.html")
if(template.split(hostSlot).length!==2)throw Error("Missing or duplicate world host")
const html=template.replace(hostSlot,"window.labHost")
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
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
    if(path==="/clip")return route.fulfill({contentType:"audio/wav",body:clip})
    if(path==="/vendor/three-160.min.js")return route.fulfill({path:"node_modules/three/build/three.min.js"})
    if(/^\/[\w.-]+\.(js|css)$/.test(path))return route.fulfill({path:"public"+path})
    return route.fulfill({status:404})
  })
  await page.addInitScript(({n,tier})=>{
    Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
    window.labHost={
      fixedTier:tier,
      attach:rig=>{window.rig=rig},
      direction:()=>window.intent,
      beforeDraw:()=>{window.drawStart=performance.now()}
    }
    window.requestAnimationFrame=()=>1
  },{n:seed,tier})
  await page.goto("https://world.invalid/")
  if(errors.length)throw Error(errors.join("\n"))
  const info=await page.evaluate(async ({sheet,frames,tier,fps,seed})=>{
    const {renderer,rt}=window.rig
    const gl=renderer.getContext(), ext=gl.getExtension("WEBGL_debug_renderer_info")
    renderer.info.autoReset=false
    const ctx=new OfflineAudioContext(1,Math.ceil((frames.length/fps+.3)*44100),44100)
    const src=ctx.createBufferSource()
    src.buffer=await ctx.decodeAudioData(await (await fetch("/clip")).arrayBuffer())
    analyser=ctx.createAnalyser()
    analyser.fftSize=2048
    analyser.smoothingTimeConstant=.35
    sr=ctx.sampleRate
    freqData=new Uint8Array(analyser.frequencyBinCount)
    src.connect(analyser).connect(ctx.destination)
    src.start()
    const stops=frames.map((_,i)=>ctx.suspend(i/fps))
    const done=ctx.startRendering()
    Object.defineProperty(audio,"paused",{value:false})
    const track={id:sheet.recording.slice(0,16),durationSec:sheet.durationMs/1000,startedAt:1,tags:"",title:""}
    state={current:track,history:[],queue:[],likes:{}}
    window.dispatchEvent(new CustomEvent("jam:station-state",{detail:state}))
    const timer=gl.getExtension("EXT_disjoint_timer_query_webgl2")
    const queries=[], samples=[]
    window.stepLab=async (i,capture)=>{
      await stops[i]
      const {view,time}=frames[i]
      window.intent=view
      audio.currentTime=time
      renderer.info.reset()
      const q=timer && gl.createQuery()
      if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      const begin=performance.now()
      sampleBands()
      rig.frame(1000+i*1000/fps)
      const end=performance.now()
      if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push(q)}
      const {calls,triangles,points}=renderer.info.render
      samples.push({update:drawStart-begin,submit:end-drawStart,calls,triangles,points,
        beat:__jam.world.beatCount,location:__jam.world.location,time:audio.currentTime})
      const image=capture?renderer.domElement.toDataURL("image/png").split(",")[1]:null
      await ctx.resume()
      return image
    }
    window.finishLab=async ()=>{
      await done
      if(timer){
        const end=performance.now()+2000
        while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE) && performance.now()<end)
          await new Promise(resolve=>setTimeout(resolve,10))
        if(!gl.getParameter(timer.GPU_DISJOINT_EXT))queries.forEach((q,i)=>{
          if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))samples[i].gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
        })
        queries.forEach(q=>gl.deleteQuery(q))
      }
      return samples
    }
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown",target:[rt.width,rt.height],
      browser:navigator.userAgent,timer:!!timer,seed}
  },{sheet,frames,tier,fps,seed})
  for(let i=0;i<frames.length;i++){
    const index=i-warmup
    const capture=index>=0 && (film || index===0 || index===count-1 || index===Math.floor(count/2))
    const png=await page.evaluate(args=>stepLab(...args),[i,capture])
    if(errors.length)throw Error(errors.join("\n"))
    if(capture)writeFileSync(out+"/"+String(index).padStart(4,"0")+".png",Buffer.from(png,"base64"))
  }
  const samples=(await page.evaluate(()=>finishLab())).slice(warmup)
  for(const [i,s] of samples.entries())if(Math.abs(s.time-frames[i+warmup].time)>.001 || !s.calls || !s.location.every(Number.isFinite))
    throw Error("Clock or render failed at "+i)
  const stats={}
  for(const name of ["update","submit","gpu","calls","triangles","points"]){
    const series=samples.map(s=>s[name]).filter(Number.isFinite).sort((a,b)=>a-b)
    stats[name]=series.length?[.5,.95].map(p=>+series[Math.ceil(series.length*p)-1].toFixed(3)):null
  }
  const summary={out,info,film,start,seconds,fps,tier,variant,warmup,lifts:sheet.lifts.length,beats:samples.at(-1).beat-samples[0].beat,medianAndP95:stats}
  writeFileSync(out+"/report.json",JSON.stringify({summary,sheet,frames:frames.slice(warmup),samples},null,2))
  if(film)ff(["-y","-framerate",String(fps),"-i",out+"/%04d.png","-ss",String(start),"-i",file,"-t",String(seconds),"-map","0:v","-map","1:a","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-pix_fmt","yuv420p","-c:v","libx264","-c:a","aac",out+"/film.mp4"])
  console.log(JSON.stringify(summary))
}finally{await browser.close()}
