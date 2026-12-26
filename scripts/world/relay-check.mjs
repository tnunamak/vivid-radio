// Replay key and pointer events against a local score and the production sea.
// The score supplies opportunities. A tape supplies only player decisions.
// The clock is deterministic, so this checks sight lines and travel, not
// hardware latency. FILM=1 retains individual frames for visual judgment.
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from "node:fs"
import {pathToFileURL} from "node:url"
import {chromium} from "playwright-core"
import {createScores} from "../../recording-score.js"
import {relay} from "../../runtime/world/core/relay.mjs"
import {readScore} from "../../runtime/world/core/score.mjs"

// Check visible, selectable bodies, not just their requested slots.
// The radius is the nominal bell radius projected through the same lens.
// This catches clipping or overlap, not poor contrast or a confusing cue.
export function sightlines({frames,events},width,height){
  const preview=new Set()
  let last=null,seen=0,maxTurn=0,minClearance=Infinity
  for(const {ms,cue,faces,radii,shown,look} of frames){
    if(last){
      const dot=look.reduce((sum,x,i)=>sum+x*last[i],0)
      const degrees=180/Math.PI*Math.acos(Math.min(1,Math.max(-1,dot)))
      assert.ok(degrees<=9,"abrupt camera turn at "+ms+" ms: "+degrees)
      maxTurn=Math.max(maxTurn,degrees)
    }
    last=look
    if(!cue||ms<cue.atMs-800||ms>cue.atMs+220)continue
    assert.ok(faces&&shown?.length===3&&shown.every(Boolean),"a swimmer disappeared at "+ms)
    for(const [i,[x,y,z]] of faces.entries()){
      const radius=radii[i], side=i===1?-1:1
      const edge=Math.min((1-Math.abs(x))*width/2,(1-Math.abs(y))*height/2)-radius
      const where=JSON.stringify({ms,i,x,y,z,radius})
      assert.ok(edge>0&&radius>0&&Math.abs(z)<1,"clipped bell at "+where)
      if(i)assert.ok(side*x>.18&&side*x<.87&&y>-.12&&y<.8,"unreadable side at "+where)
      for(let j=0;j<i;j++){
        const gap=Math.hypot((x-faces[j][0])*width/2,(y-faces[j][1])*height/2)-radius-radii[j]
        assert.ok(gap>0,"overlapping bells at "+where)
        minClearance=Math.min(minClearance,gap)
      }
    }
    if(ms<=cue.atMs-650)preview.add(cue.id)
    if(Math.abs(ms-cue.atMs)<=220)seen++
  }
  for(const e of events)if(e.outcome!=="miss"){
    assert.ok(preview.has(e.cue.id),"a successful pass had no clear preview at "+e.cue.atMs)
    for(const f of frames)if(f.ms>=e.cue.atMs-650&&f.ms<e.atMs)
      assert.equal(f.cue?.id,e.cue.id,"the offered fork disappeared before the press at "+f.ms)
  }
  assert.ok(seen>0,"no fork was visible during a legal catch")
  return {seen,maxTurn,minClearance}
}

export function passage(sheet,config){
  const {first=0,choices=["near","far","far"],width=260,height=500,seed=17,tier=1,
    layout,tide=false,hand=[],leaveMs,stopMs}=config
  assert.ok([width,height,first,tier,seed].every(Number.isSafeInteger)&&width>=100&&height>=100&&width*height<=4200000&&
    first>=0&&tier>=0&&tier<=3)
  assert.ok(typeof tide==="boolean"&&(layout===undefined||typeof layout==="string"))
  assert.ok(Array.isArray(choices)&&choices.length>0)
  const {recording}=sheet
  const plan=relay(sheet,layout,tide)
  const commands=choices.map((item,i)=>{
    const {path,offsetMs=0,extend=true,input=i%2?"touch":"key"}=typeof item==="string"?{path:item}:item
    const atMs=plan.times[first+i]
    assert.ok(Number.isSafeInteger(atMs)&&Number.isSafeInteger(offsetMs),"invalid recording position")
    assert.ok(["near","far","left","right","rest"].includes(path))
    assert.ok(["touch","key","pen","mouse"].includes(input)&&typeof extend==="boolean")
    return {atMs,path,offsetMs,extend,input}
  })
  const start=Math.max(0,plan.times[first]-1750)
  const end=stopMs??Math.min(sheet.durationMs,(plan.times[first+choices.length]??commands.at(-1).atMs+1000)+220)
  assert.ok(Number.isFinite(start)&&Number.isFinite(end)&&end>start&&end<=sheet.durationMs)
  for(const [i,row] of hand.entries())assert.ok(row.length===3&&row.every(Number.isFinite)&&row[0]>(hand[i-1]?.[0]??-1))
  return {plan,start,end,commands,width,height,seed,tier,layout,tide,hand,leaveMs,recording}
}

export async function rehearse(score,config={},hooks={}){
  const {sheet,dropped}=readScore(score)
  assert.deepEqual(dropped,[],"do not rehearse an incomplete recording analysis")
  const {plan,start,end,commands,width,height,seed,tier,layout,tide,hand,leaveMs,recording}=passage(sheet,config)
  const transport={id:recording.slice(0,16),durationSec:sheet.durationMs/1000,startedAt:1,tags:"",title:""}
  const currentPath=process.env.WORLD_CURRENT??"scripts/session/current.mjs"
  const currentEnabled=hand.length>0||config.current===true
  if(currentEnabled)assert.ok(existsSync(currentPath),"Set WORLD_CURRENT to the application movement module")
  mkdirSync("runtime/world",{recursive:true})
  const out=hooks.out??process.env.WORLD_OUTPUT??mkdtempSync("runtime/world/relay-")
  mkdirSync(out,{recursive:true})
  const film=process.env.FILM==="1"
  const html=readFileSync("public/index.html","utf8").replace("/* world host */","window.audition")
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",
    args:["--use-angle=swiftshader","--mute-audio"]})
  try{
    const page=await browser.newPage({viewport:{width,height},serviceWorkers:"block",reducedMotion:"no-preference",
      hasTouch:!!config.phone,isMobile:!!config.phone})
    const errors=[]
    page.on("pageerror",e=>errors.push(e.stack))
    page.on("console",m=>{if(/Shader Error|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(0,800))})
    await page.route("**/*",route=>{
      const {pathname:p,origin}=new URL(route.request().url())
      if(origin!=="https://world.invalid")return route.abort()
      if(p==="/")return route.fulfill({contentType:"text/html",body:html})
      if(p==="/vendor/three-160.min.js")return route.fulfill({path:"node_modules/three/build/three.min.js"})
      if(p==="/current.mjs"&&currentEnabled)return route.fulfill({path:currentPath,contentType:"text/javascript"})
      if(/^\/api\/direction-v1\/[a-z-]+\.mjs$/.test(p))
        return route.fulfill({path:"runtime/world/core/"+p.split("/").pop(),contentType:"text/javascript"})
      if(/^\/[\w.-]+\.(js|css)$/.test(p))return route.fulfill({path:"public"+p})
      return route.fulfill({status:404})
    })
    await page.addInitScript(({sheet,track,seed,tier,layout,tide})=>{
      let n=seed
      Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
      window.requestAnimationFrame=()=>1
      window.tape={mode:"play",now:0,home:null,extend:true,events:[]}
      window.audition={fixedTier:tier,nowMs:()=>tape.now,castScore:{id:track.id,sheet},
        attach:r=>{window.rig=r},relay:{mode:()=>tape.mode,layout:()=>layout,tide:()=>tide,
          home:()=>tape.home,extend:()=>tape.extend,current:ms=>tape.flow?.sample(tape.water,ms),
          attempt:event=>{
            tape.events.push(event)
            if(tape.flow)tape.water=tape.flow.step(tape.water,{atMs:event.atMs,attempt:event})
            if(event.outcome==="miss"||event.cue[event.side].to===tape.home)tape.home=null
            else tape.home??=event.cue.from
          }}}
    },{sheet,track:transport,seed,tier,layout,tide})
    await page.goto("https://world.invalid/?sea=old&seed="+seed)
    await page.waitForFunction(()=>!!window.rig,null,{polling:50,timeout:10000})
    await page.evaluate(async({track,commands,hand,currentEnabled,ring,start,leaveMs})=>{
      const {sheet}=audition.castScore
      rig.renderer.info.autoReset=false
      const {liveDirection}=await import("/api/direction-v1/live.mjs")
      const live=liveDirection(async()=>audition.castScore,"migration")
      await live.select(track.id)
      audition.direction=s=>live.sample(track.id,s,false)
      audition.contour=()=>live.contour(track.id,tape.now/1000)
      audition.reading=(id,s,out)=>live.reading(id,s,out)
      if(!await rig.setStrokePatch("default"))throw Error("The score could not be prepared")
      state={current:track,history:[],queue:[],likes:{}}
      joined=true
      window.dispatchEvent(new CustomEvent("jam:station-state",{detail:state}))
      Object.defineProperties(audio,{paused:{value:false},seeking:{value:false},currentTime:{get:()=>tape.now/1000}})
      if(currentEnabled){
        tape.flow=(await import("/current.mjs")).current({sheet,ring})
        tape.water=tape.flow.initial
      }
      let cursor=0,move=0
      audition.input=tick=>{
        const now=tape.now=start+tick*1000/60
        if(leaveMs!=null&&now>=leaveMs)tape.mode="off"
        while(move<hand.length&&hand[move][0]<=now){
          const [atMs,x,y]=hand[move++]
          tape.water=tape.flow.step(tape.water,{atMs,command:{x,y}})
        }
        const command=commands[cursor]
        if(command){
          const {atMs,offsetMs,path,input,extend}=command
          tape.extend=extend
          if(now>=atMs+offsetMs){
            cursor++
            if(path!=="rest"){
              const cue=rig.relay()
              if(cue?.atMs!==atMs)throw Error("No visible offer for "+atMs+" at "+now)
              const side=path==="left"||path==="right"?path:cue.left.reach===path?"left":"right"
              if(input==="key")document.body.dispatchEvent(new KeyboardEvent("keydown",{code:side==="left"?"KeyJ":"KeyK",bubbles:true}))
              else{
                const options={pointerId:1,isPrimary:true,pointerType:input,button:0,
                  clientX:innerWidth*(side==="left"?.18:.82),clientY:innerHeight*.75,bubbles:true}
                const canvas=document.getElementById("abyss")
                canvas.dispatchEvent(new PointerEvent("pointerdown",options))
                canvas.dispatchEvent(new PointerEvent("pointerup",options))
              }
            }
          }
        }
        return {time:now/1000,bands:{kick:.1,low:.12,pres:.1,air:.08},hits:{kick:0,snare:0,swell:0,beat:false}}
      }
    },{track:transport,commands,hand,currentEnabled,ring:plan.ring,start,leaveMs})
    await hooks.attach?.(page,{start,layout,tide,commands,out})
    const frames=[]
    for(let tick=0;tick<=Math.ceil((end-start)*.06);tick+=4){
      const frame=await page.evaluate(({tick,film})=>{
        rig.renderer.info.reset()
        rig.frame(1000+tick*1000/60)
        const world=__jam.world,camera=rig.camera
        if(world.tick!==tick+1||world.dropped)throw Error("Missed a simulation tick at "+tick)
        const path=rig.scene.getObjectByName("living current")
        const u=path.material.uniforms
        const projected=p=>new THREE.Vector3().copy(p).project(camera).toArray()
        const slots=path.visible?[u.first,u.port,u.starboard]:null
        const faces=slots?.map(v=>projected(v.value))??null
        const radii=slots?.map(({value:p},i)=>{
          const rim=new THREE.Vector3().copy(p).addScaledVector(u.east.value,p.w)
          return Math.abs(projected(rim)[0]-faces[i][0])*innerWidth/2
        })
        const targets=rig.targets()
        const shown=faces?.map(face=>targets.some(({position})=>position.every((x,k)=>Math.abs(x-face[k])<1e-5)))
        const flowers=rig.scene.getObjectByName("windflowers").geometry
        const {place,crown,approach}=flowers.attributes
        let split=0,fan=0
        for(let i=0;i<flowers.instanceCount/place.meshPerAttribute;i++){
          split=Math.max(split,Math.hypot(crown.getX(i),crown.getY(i),crown.getZ(i))*place.getW(i))
          fan=Math.max(fan,approach.getX(i))
        }
        const {triangles,calls}=rig.renderer.info.render
        return {ms:Math.round(tape.now),cue:rig.relay(),faces,radii,shown,split,fan,triangles,calls,
          core:slots?u.core.value.toArray():null,events:tape.events.length,
          location:world.location,travel:world.travel,camera:camera.position.toArray(),
          look:camera.getWorldDirection(new THREE.Vector3()).toArray(),
          png:film?rig.renderer.domElement.toDataURL("image/png").split(",")[1]:null}
      },{tick,film})
      if(errors.length)throw Error(errors.join("\n"))
      if(frame.png)writeFileSync(out+"/"+String(frames.length).padStart(4,"0")+".png",Buffer.from(frame.png,"base64"))
      delete frame.png
      await hooks.frame?.(page,frame,frames.length)
      frames.push(frame)
    }
    const events=await page.evaluate(()=>tape.events)
    const trace={config,fileDigest:hooks.fileDigest,recording,rules:plan.rules,start,end,commands,events,frames}
    writeFileSync(out+"/path.json",JSON.stringify(trace))
    const presses=commands.filter(c=>c.path!=="rest")
    assert.equal(events.length,presses.length,"each deliberate press must reach the school once")
    let state=plan.initial
    for(const [i,event] of events.entries()){
      const command=presses[i]
      assert.equal(event.cue.atMs,command.atMs)
      assert.equal(event.input,command.input)
      assert.ok(Math.abs(event.offsetMs-command.offsetMs)<=17,"the command moved by more than a simulation tick")
      assert.ok([event.side,event.cue[event.side].reach].includes(command.path))
      const prepared=plan.trim(state,command.extend)
      assert.equal(event.extend,prepared.extend,"the displayed extension differs from the requested one")
      state=plan.press(prepared,event.atMs,event.side,event.input,"play")
      assert.deepEqual(state.last,event)
    }
    const measured=sightlines(trace,width,height)
    return {out,...measured,events:events.map(e=>[e.atMs,e.cue[e.side].reach,e.outcome]),
      travel:frames.at(-1).travel,maxSplit:Math.max(...frames.map(f=>f.split))}
  }finally{await browser.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [master,tape]=process.argv.slice(2)
  if(!master)throw Error("Usage: npm run world:relay -- MASTER [input.json]")
  const config=tape?JSON.parse(readFileSync(tape,"utf8")):{}
  const fileDigest=createHash("sha256").update(readFileSync(master)).digest("hex")
  const prepare=createScores(undefined,undefined,{awaitBands:true})
  const sheet=await prepare(fileDigest,master)
  assert.ok(sheet,"missing recording analysis")
  console.log(JSON.stringify(await rehearse(sheet,config,{fileDigest})))
}
