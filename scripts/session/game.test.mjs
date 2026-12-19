import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createGame} from "./game.mjs"
import {gamePlan} from "./circuit.mjs"
import {model,check,recording,beats,track,planFor,sideFor} from "./fixture.mjs"

class Element extends EventTarget {
  dataset = {}
  style = {}
  classList = {toggle(){}}
  attrs = new Map()
  matches() { return false }
  setAttribute(k,v) { this.attrs.set(k,v) }
  getAttribute(k) { return this.attrs.get(k) }
  hasAttribute(k) { return this.attrs.has(k) }
  removeAttribute(k) { this.attrs.delete(k) }
  toggleAttribute(k,on) { if (on) this.attrs.set(k,true); else this.attrs.delete(k) }
  children = []
  append(...nodes) { this.children.push(...nodes) }
  replaceChildren(...nodes) { this.children = nodes }
  querySelector() { return this.label ??= new Element() }
  click() { if (!this.disabled) this.onclick({}) }
  showModal() { this.open = true }
  close() { this.open = false; this.onclose?.() }
  setPointerCapture(id) { this.capture = id }
  hasPointerCapture(id) { return this.capture === id }
  releasePointerCapture() { this.capture = null }
}
function emit(target,name,data) {
  target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),data))
}

// A controllable clock outside the game, with an immutable view for the host.
// A write to the transport from play, steering or a menu would throw here.
function water(t, {still = false, touch = still, privateCopy = false} = {}) {
  const old = {window:global.window,document:global.document,matchMedia:global.matchMedia}
  t.after(()=>Object.assign(global,old))
  const html = readFileSync(new URL("game.html",import.meta.url),"utf8")
  const nodes = new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>[m[1],new Element()]))
  nodes.set("still",new Element())
  let down, chartDown
  const chart = nodes.get("still")
  chart.addEventListener = (type,handler) => {
    if (type === "pointerdown") chartDown = handler
    Element.prototype.addEventListener.call(chart,type,handler)
  }
  nodes.set("abyss",{addEventListener(name,handler){if (name === "pointerdown") down = handler}})
  const $ = id => nodes.get(id)
  global.window = new EventTarget()
  global.document = Object.assign(new Element(),{
    body:new Element(), createElementNS:()=>new Element(), createElement:()=>new Element(),
    querySelector:()=>$("guide").open ? $("guide") : null
  })
  global.matchMedia = query => ({matches:query.includes("pointer") ? touch : still})
  let ms = 0, paused = false, seeking = false, sheet = track(), cue = null
  const audio = new EventTarget()
  const media = Object.freeze({
    readyState:4,playbackRate:1,addEventListener:audio.addEventListener.bind(audio),
    get currentTime(){return ms / 1000},get paused(){return paused},get seeking(){return seeking}
  })
  const calls = [], saved = new Map()
  const transport = {count:()=>2,next:()=>calls.push("next"),retry:time=>calls.push(time)}
  const storage = ()=>({getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)})
  const game = createGame({
    $,getRecording:()=>sheet,audio:media,model,inWater:()=>!still,
    getRig:()=>({relayTimeMs:()=>ms,relay:()=>cue}),
    ...privateCopy && {transport,storage,setWater:value=>{still=!value}}
  })
  function frame(at,actual = null) { ms = at; cue = actual; game.frame(ms) }
  return {game,$,frame,calls,saved,track:value=>{sheet=value},
    pointer:lag=>down({isPrimary:true,button:0,isTrusted:true,timeStamp:performance.now()-lag}),
    chartTap:lag=>chartDown({isPrimary:true,button:0,pointerType:"touch",clientX:50,
      isTrusted:true,timeStamp:performance.now()-lag}),
    paused:value=>{paused=value},seeking:value=>{seeking=value}}
}

check("a host with no transport can join, steer at a fork, pass and leave the sounding song alone",t=>{
  const {game,$,frame,track:select} = water(t)
  const {host} = game
  const plan = planFor()
  const cue = plan.cue(plan.initial,beats[0])
  const event = plan.press(plan.initial,beats[0],"left","touch","play").last
  host.attempt(event)
  assert.equal(host.home(),null)
  assert.equal(host.current(0),null)
  select(null)
  assert.equal(game.enter(),false)
  select(track())
  assert.equal(game.enter(),true)
  for (const name of ["again","rehearse","motion","journal"]) assert.equal($(name).hidden,true)
  frame(beats[0],cue)
  assert.match($("coach").textContent,/Press J or K/)
  assert.equal($("goal").textContent,"Pass the light")
  assert.equal($("phase").textContent,"Now")
  assert.equal($("keyLeft").hidden,false)
  const pad = $("pulse")
  const touch = {pointerId:1,clientX:20,clientY:30,pointerType:"touch",button:0}
  emit(pad,"pointerdown",touch)
  emit(pad,"pointermove",{...touch,clientX:70})
  assert.equal(host.steeringTouch(),true)
  assert.ok(host.current(beats[0]+200).x > .4)
  host.attempt(event)
  assert.equal(host.home(),cue.from)
  assert.equal(host.extend(),true)
  $("adjust").click()
  assert.equal(host.extend(),false)
  emit(window,"blur")
  assert.equal(host.steeringTouch(),false)
  assert.deepEqual(host.current(beats[0]+200),{x:0,y:0,drive:0})
  const epoch = host.epoch()
  game.reset()
  assert.notEqual(host.epoch(),epoch)
  assert.equal(host.home(),null)
  $("how").click()
  assert.equal($("guide").open,true)
  game.leave()
  assert.equal($("guide").open,false)
  assert.equal(host.mode(),"off")
  assert.equal(host.current(beats[0]+200),null)
})

check("the moving touch cue points to the offered sides and reserves Now for a legal pass either way",t=>{
  const {game,$,frame} = water(t,{touch:true})
  const plan = planFor()
  game.enter()
  const first = beats[0], cue = plan.cue(plan.initial,first)
  const limit = Math.min(cue.left.windowMs,cue.right.windowMs)
  frame(first-800,cue)
  assert.equal($("keyLeft").hidden,true)
  assert.equal($("keyRight").hidden,true)
  assert.equal($("game").getAttribute("data-touch"),true)
  assert.equal($("handLeft").dataset.reach,cue.left.reach)
  assert.equal($("handRight").dataset.reach,cue.right.reach)
  assert.match($("coach").textContent,/Tap left or right on “Now”/)
  assert.doesNotMatch($("coach").textContent,/ring/)
  const origin = $("swimmers").children[0].children.find(n=>n.getAttribute("class")==="home")
  assert.equal(origin.style.display,"")
  assert.equal(origin.getAttribute("d").match(/Q/g).length,2)
  for (const offset of [-limit-1,-limit,0,limit,limit+1]) {
    frame(first+offset,cue)
    assert.equal($("phase").textContent==="Now",Math.abs(offset)<=limit)
  }
  const event = plan.press(plan.initial,first+90,sideFor(cue,"far"),"touch","play").last
  game.host.attempt(event)
  assert.match($("coach").textContent,/Far catch/)
  assert.match($("goal").textContent,/gold wake/)
  assert.equal($("phase").textContent,"")
})

check("the two touch arrows light only when their own tap can land",t=>{
  const {game,$,frame} = water(t,{touch:true})
  const plan = planFor()
  game.enter()
  const nearSides = new Set()
  for (const at of beats) {
    const cue = plan.cue(plan.initial,at)
    const near = sideFor(cue,"near")
    if (nearSides.has(near)) continue
    nearSides.add(near)
    for (const sign of [-1,1]) {
      const limits = [cue.left.windowMs,cue.right.windowMs]
      const samples = limits.flatMap(w=>[w-1,w,w+1]).map(ms=>ms*sign).sort((a,b)=>a-b)
      for (const offset of samples) {
        frame(at+offset,cue)
        for (const [side,id] of [["left","handLeft"],["right","handRight"]]) {
          const event = plan.press(plan.initial,at+offset,side,"touch","play").last
          assert.equal($(id).hasAttribute("data-open"),event.outcome!=="miss")
        }
      }
    }
  }
  assert.equal(nearSides.size,2)
  // Touch hides the keycaps. The arrow itself must respond to that side's flag.
  const css = readFileSync(new URL("game.css",import.meta.url),"utf8")
  assert.ok(/\.side\[data-open\]\s+\.send\s*\{[^}]*background\s*:/.test(css),
    "Light the visible arrow for each open side")
})

check("a center touch can wait through Now without steering or spending a pass",t=>{
  const {game,$,frame,saved} = water(t,{touch:true,privateCopy:true})
  const plan = planFor(), at = beats[0], cue = plan.cue(plan.initial,at)
  const finger = {pointerId:1,clientX:180,clientY:552,pointerType:"touch",button:0}
  game.enter()
  for (const [down,up] of [[-400,250],[0,0]]) {
    game.reset()
    frame(at+down,cue)
    emit($("pulse"),"pointerdown",finger)
    assert.equal(game.host.steeringTouch(),true)
    frame(at,cue)
    assert.equal($("phase").textContent,"Now")
    assert.match($("coach").textContent,/Tap either side/)
    frame(at+up,cue)
    emit($("pulse"),"pointerup",finger)
    assert.equal(game.host.steeringTouch(),false)
    assert.deepEqual(game.host.current(at+up+100),{x:0,y:0,drive:0})
    assert.equal(game.host.home(),null)
    assert.equal(saved.size,0)
  }
})

check("still water ignores pauses, seeking, held and skipped inputs and lets either hand remap",t=>{
  const {game,$,frame,saved,paused,seeking,calls} = water(t,{still:true,privateCopy:true})
  const key = (code,repeat=false) => emit(window,"keydown",{code,repeat})
  const plan = planFor(), cue = plan.cue(plan.initial,beats[0])
  const left = sideFor(cue,"near") === "left"
  game.enter()
  $("how").click()
  $(left ? "bindLeft" : "bindRight").click()
  emit($("guide"),"keydown",{code:"KeyU"})
  $("closeGuide").click()
  assert.equal(game.host.keys()[left?0:1],"KeyU")
  frame(beats[0])
  assert.equal($("phase").textContent,"Now")
  assert.match($("coach").textContent,/Tap left or right/)
  paused(true)
  key("KeyU")
  paused(false)
  seeking(true)
  key("KeyU")
  seeking(false)
  key("KeyU",true)
  assert.equal(game.host.home(),null)
  key("KeyU")
  assert.equal(game.host.home(),cue.from)
  assert.equal(game.host.mode(),"off")
  frame(beats[2])
  key("KeyU")
  const name = [...saved.keys()].find(k=>k.endsWith("/play"))
  assert.deepEqual(JSON.parse(saved.get(name)).latest.steps.map(s=>s[0]),[beats[0],beats[2]])
  assert.deepEqual(calls,[])
  $("again").click()
  assert.deepEqual(calls,[(beats[0]-model.PREVIEW_MS-500)/1000])
  assert.equal(game.host.home(),null)
  frame(beats[0])
  key("KeyU")
  assert.ok([...saved.keys()].some(k=>k.endsWith("/practice")))
  game.leave()
  key("KeyU")
  assert.equal(game.host.home(),null)
})

check("the first tap after a scrub lands on its side across phone widths, even with the slider focused",t=>{
  const {game,$,frame,saved,seeking} = water(t,{still:true,privateCopy:true})
  const previous = global.innerWidth
  t.after(()=>{
    if (previous === undefined) delete global.innerWidth
    else global.innerWidth = previous
  })
  document.activeElement = {matches:query=>query.includes("input"),type:"range"}
  game.enter()
  const down = (x,options={}) => emit($("still"),"pointerdown",{
    clientX:x,button:0,isPrimary:true,pointerType:"touch",...options
  })
  const plan = planFor(), cue = plan.cue(plan.initial,beats[0])
  const limit = Math.min(cue.left.windowMs,cue.right.windowMs)
  for (const width of [320,360,374,390,430]) {
    global.innerWidth = width
    for (const side of ["left","right"]) for (const offset of [-limit,0,limit]) {
      for (const delta of [-22,0,22]) {
        const x = width * (side === "left" ? .2 : .8) + delta
        seeking(true)
        game.seek()
        frame(beats[0]+offset)
        down(x)
        seeking(false)
        frame(beats[0]+offset)
        assert.equal($("phase").textContent,"Now")
        down(x,{isPrimary:false})
        down(x,{button:1})
        assert.equal(game.host.home(),null)
        down(x)
        down(width-x)
        const key = [...saved.keys()].find(k=>k.endsWith("/play"))
        const steps = JSON.parse(saved.get(key)).latest.steps
        assert.deepEqual(steps,[[beats[0]+offset,side,"touch",true,null]])
        assert.equal(game.host.home(),cue.from)
      }
    }
  }
})

function delayedTouch(t) {
  const {game,$,frame,chartTap} = water(t,{still:true})
  const previous = {performance:global.performance,innerWidth:global.innerWidth}
  t.after(()=>Object.assign(global,previous))
  let now = 0
  global.performance = {now:()=>now}
  global.innerWidth = 360
  game.enter()
  return {game,$,chartTap,show:(mediaMs,wallMs)=>{now=wallMs;frame(mediaMs)}}
}

check("a late dispatch can recover a real tap after the chart closes, never one before its first display",t=>{
  const {game,$,show,chartTap} = delayedTouch(t)
  const at = beats[0]
  show(at-700,1000)
  show(at+410,2110)
  assert.equal($("phase").textContent,"")
  chartTap(501)
  assert.equal(game.host.home(),null)
  chartTap(500)
  assert.equal(game.host.home(),"lead")
  assert.match($("coach").textContent,/catch/i)
  game.seek()
  show(at+40,2310)
  chartTap(90)
  assert.equal(game.host.home(),null)
  chartTap(0)
  assert.equal(game.host.home(),"lead")
})

check("a tap from before a seek cannot land on the restarted chart with the same cue id",t=>{
  const {game,show,chartTap} = delayedTouch(t)
  const at = beats[0]
  show(at,1000)
  game.seek()
  // The media clock corrects forward slightly as the seek settles.
  show(at-100,1025)
  show(at+10,1095)
  chartTap(95)
  assert.equal(game.host.home(),null)
  chartTap(0)
  assert.equal(game.host.home(),"lead")
})

check("shortening the crossing leaves a delayed tap on the old drawing unspent",t=>{
  const {game,$,show,chartTap} = delayedTouch(t)
  show(beats[0],1000)
  chartTap(0)
  show(beats[1]-900,2600)
  show(beats[1]-600,2900)
  $("adjust").click()
  chartTap(80)
  assert.equal(game.host.home(),"lead")
  assert.equal(game.host.extend(),false)
  show(beats[1],3500)
  chartTap(0)
  assert.equal(game.host.extend(),true)
})

check("switching school and carrying one school to a new song are independent choices",t=>{
  const {game,$,frame,track:select,calls} = water(t,{still:true,privateCopy:true})
  game.enter()
  frame(100)
  $("how").click()
  $("changeSchool").click()
  const school = game.host.layout()
  assert.notEqual(school,recording)
  assert.equal(calls.length,1)
  $("how").click()
  $("nextChallenge").click()
  assert.equal(calls.at(-1),"next")
  const second = track()
  second.sheet.recording = "d".repeat(64)
  select(second)
  game.reset(true)
  assert.equal(game.host.layout(),school)
  game.reset()
  assert.equal(game.host.layout(),school)
  game.reset(true)
  assert.equal(game.host.layout(),second.sheet.recording)
  assert.equal(game.host.home(),null)
})

check("a delayed down explains a dropped gesture and still water can finish the same route",t=>{
  const {game,$,frame,pointer,saved} = water(t,{privateCopy:true})
  const plan = planFor()
  game.enter()
  const state = plan.press(plan.initial,beats[0],"right","touch","play")
  frame(beats[0],state.last.cue)
  game.host.attempt(state.last)
  const cue = plan.cue(state,beats[1])
  frame(beats[1]-700,cue)
  pointer(300)
  frame(beats[1]-690,cue)
  assert.equal($("lag").hidden,true)
  pointer(565)
  frame(beats[1]-680,cue)
  assert.equal($("lag").hidden,false)
  $("lag").click()
  assert.equal(game.host.mode(),"off")
  assert.equal(game.host.home(),state.last.cue.from)
  frame(beats[2])
  emit(window,"keydown",{code:"KeyK"})
  const key = [...saved.keys()].find(k=>k.endsWith("/play"))
  assert.deepEqual(JSON.parse(saved.get(key)).latest.steps.map(step=>step[0]),[beats[0],beats[2]])
})

check("a pearl opening explains the coming crossings before the first commitment",t=>{
  const {game,$,frame,track:select} = water(t,{still:true})
  select(track([2800,5000,7300,10100]))
  game.enter()
  frame(1700)
  assert.match($("coach").textContent,/Tap left or right/)
  $("how").click()
  $("pearl").click()
  frame(1800)
  assert.ok(game.host.star())
  assert.equal(game.host.home(),null)
  assert.equal($("goal").textContent,"Take ✦ home")
  assert.match($("coach").textContent,/waves.*Far.*dots/)
  assert.equal($("waves").getAttribute("aria-label"),"4 waves, medium, small, small, medium")
  frame(2800)
  assert.equal($("phase").textContent,"Now")
  assert.equal(game.host.home(),null)
})

check("the returned pearl gets a landing before the next destination appears",t=>{
  const {game,$,frame,track:select} = water(t,{still:true,privateCopy:true})
  const times = [2900,5800,8700,11600,15900,18100,20900,23300,26200,28600]
  const song = track(times)
  select(song)
  game.enter()
  assert.equal(game.host.tide(),false)
  $("how").click()
  $("pearl").click()
  assert.equal(game.host.tide(),true)
  const plan = gamePlan(model,song,undefined,true)
  frame(times[0]-900)
  for (let i=0; i<plan.ring.length && game.host.star()!==plan.ring[2];i++) $("movePearl").click()
  assert.equal(game.host.star(),plan.ring[2])
  assert.equal($("waves").getAttribute("aria-label"),"4 waves, medium, medium, medium, medium")
  for (const [i,reach] of ["far","near","near","near"].entries()) {
    frame(times[i]+90)
    emit(window,"keydown",{code:$("handLeft").dataset.reach===reach ? "KeyJ" : "KeyK"})
  }
  assert.match($("coach").textContent,/pearl/i)
  assert.equal($("movePearl").hidden,true)
  assert.equal($("goal").textContent,"Home in 4 passes")
  assert.equal($("waves").getAttribute("hidden"),true)
  frame(times[4]-1100)
  assert.equal($("movePearl").hidden,false)
  assert.equal($("waves").getAttribute("hidden"),undefined)
  assert.match($("waves").getAttribute("aria-label"),/waves, large/)
})

check("retry preserves a moved pearl across the player's seek, even after a missed opening",t=>{
  const {game,$,frame,calls} = water(t,{still:true,privateCopy:true})
  game.enter()
  $("how").click()
  $("pearl").click()
  frame(beats[0]-1100)
  const first = game.host.star()
  $("movePearl").click()
  const selected = game.host.star()
  assert.ok(selected && selected!==first)
  // An early key consumes the accent without taking the pearl.
  emit(window,"keydown",{code:"KeyJ"})
  assert.equal(game.host.home(),null)
  $("again").click()
  assert.equal(calls.at(-1),(beats[0]-model.PREVIEW_MS-500)/1000)
  frame(calls.at(-1)*1000)
  game.seek()
  frame(beats[0]-1100)
  assert.equal(game.host.star(),selected)
})

check("a precise homecoming keeps the next crossing adjustable while inviting a pearl route",t=>{
  const {game,$,frame,saved} = water(t,{still:true,privateCopy:true})
  game.enter()
  for (const [i,reach] of ["far","near","near","near"].entries()) {
    frame(beats[i])
    emit(window,"keydown",{code:$("handLeft").dataset.reach===reach ? "KeyJ" : "KeyK"})
  }
  assert.equal($("game").dataset.result,"home")
  frame(beats[4]-800)
  assert.equal(game.host.extend(),true)
  emit(window,"keydown",{code:"KeyL"})
  assert.equal(game.host.extend(),false)
  assert.match($("adjust").textContent,/Stretch/)
  assert.equal($("movePearl").hidden,false)
  frame(beats[4])
  emit(window,"keydown",{code:$("handLeft").dataset.reach==="far" ? "KeyJ" : "KeyK"})
  const key = [...saved.keys()].find(k=>k.endsWith("/play"))
  assert.equal(JSON.parse(saved.get(key)).latest.steps[4][3],false)
})
