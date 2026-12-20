import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import vm from "node:vm"

const read=file=>readFileSync(file,"utf8")
const moduleSource=()=>read("public/answer.js")
const act=(kind,weight=1,ok=true,pointer="touch")=>({kind,weight,ok,pointer,x:0,y:0})
const station=Object.freeze({volume:1,muted:false})
const load=()=>{
  const window={}
  vm.runInNewContext(moduleSource(),{window,URLSearchParams})
  return window.jamAnswer
}
const rig=()=>{
  const handlers=new Map(), nodes=[], paths=[], starts=[], pulses=[]
  let now=0, state=station, gets=0
  const analyser={name:"analyser"}, destination={name:"destination"}
  const node=name=>{
    const n={name, connect(other){paths.push([this.name,other.name]);return other}}
    nodes.push(n)
    return n
  }
  const param=()=>({writes:[],setValueAtTime(...args){this.writes.push(args)},exponentialRampToValueAtTime(...args){this.writes.push(args)}})
  const ctx={
    destination, currentTime:2.75, sampleRate:48000, state:"running",
    createBuffer(_channels,length){
      const data=new Float32Array(length)
      return {data,getChannelData:()=>data}
    },
    createBufferSource(){return Object.assign(node("noise"),{start(t){starts.push(t)}})},
    createBiquadFilter(){return Object.assign(node("filter"),{frequency:param(),Q:{value:0}})},
    createGain(){return Object.assign(node("gain"),{gain:param()})},
  }
  const target={addEventListener:(type,handler)=>handlers.set(type,handler)}
  const send=detail=>handlers.get("jam:act")({detail})
  const nav={vibrate(ms){assert.equal(this,nav);pulses.push(ms);return true}}
  const opts={target,getContext:()=>{gets++;return ctx},state:()=>state,now:()=>now,nav}
  return {opts,send,paths,starts,pulses,analyser,nodes,ctx,gets:()=>gets,
    time:t=>{now=t},station:s=>{state=s}}
}

test("answers rise with weight, stay capped, and failure never makes a bigger or brighter answer",()=>{
  const {answers,answerFor}=load()
  assert.equal(Object.isFrozen(answers),true)
  for(const [kind,row] of Object.entries(answers)){
    assert.equal(Object.isFrozen(row),true)
    const small=answerFor(act(kind,0),station), large=answerFor(act(kind),station)
    const failed=answerFor(act(kind,1,false),station)
    assert(large.gain>small.gain,kind)
    assert.equal(answerFor(act(kind,99),station).gain,large.gain)
    assert(large.gain<=.1&&large.vibration<=12,kind)
    assert(failed.gain<large.gain&&failed.shape.hz<large.shape.hz,kind)
    assert(failed.vibration<=large.vibration,kind)
  }
  const byGain=Object.keys(answers).sort((a,b)=>answerFor(act(b),station).gain-answerFor(act(a),station).gain)
  assert.deepEqual(byGain.slice(0,2),["contact","choose"])
  assert.equal(byGain.at(-1),"press")
  assert.equal(answerFor(act("unknown"),station),null)
  assert.equal(answerFor(act("constructor"),station),null)
  assert.equal(answerFor(act({toString(){throw Error("not a kind")}}),station),null)
  assert.equal(answerFor({...act("tap"),weight:NaN},station),null)
})

test("volume scales sound, mute is silent, and quiet persists until explicitly turned on",()=>{
  const {answerFor,quietSetting,install}=load()
  const base=answerFor(act("tap"),station)
  assert.equal(answerFor(act("tap"),{...station,volume:.4}).gain,base.gain*.4)
  assert.equal(answerFor(act("tap"),{...station,muted:true}).gain,0)
  assert.equal(answerFor(act("tap"),{...station,muted:true}).vibration,base.vibration)
  const saved=new Map(),prefs={get:(k,f)=>saved.get(k)??f,set:(k,v)=>saved.set(k,v)}
  assert.equal(quietSetting("?touch=quiet",prefs),true)
  assert.equal(quietSetting("",prefs),true)
  const r=rig()
  install({...r.opts,prefs,search:""})
  r.send(act("contact"))
  assert.equal(r.gets(),0)
  assert.deepEqual(r.pulses,[])
  assert.equal(quietSetting("?touch=on",prefs),false)
  assert.equal(quietSetting("?touch=other",prefs),false)
  const muted=rig()
  muted.station({...station,muted:true})
  install(muted.opts)
  muted.send(act("contact"))
  assert.equal(muted.gets(),0)
  assert.deepEqual(muted.pulses,[12])
})

test("one short answer starts inside the listener and its audio path never enters the analyser",()=>{
  const r=rig(),{install,minGapMs}=load()
  install(r.opts)
  assert.equal(r.gets(),0,"installation does not request audio")
  r.send(act("contact"))
  assert.deepEqual(r.starts,[r.ctx.currentTime])
  assert.deepEqual(r.paths,[["noise","filter"],["filter","gain"],["gain","destination"]])
  assert.equal(r.nodes[1].type,"bandpass")
  assert(r.nodes[0].buffer.data.every(x=>Math.abs(x)<=1))
  const [[floor,start],[gain,peak],[tail,end]]=r.nodes[2].gain.writes
  assert.equal(floor,gain*.01)
  assert.ok(peak-start>=.002 && peak-start<=.003)
  assert.equal(gain,.084)
  assert.equal(start,r.ctx.currentTime)
  assert.equal(tail,gain*.01)
  assert.ok(end-start<.07)
  assert.deepEqual(r.pulses,[12])
  r.time(minGapMs-1)
  r.send(act("choose"))
  assert.equal(r.starts.length,1)
  assert.equal(r.pulses.length,1)
  r.time(minGapMs)
  r.send(act("choose"))
  assert.equal(r.starts.length,2)
})

test("touch vibration is optional, absent for other pointers, and never awaited",()=>{
  const {install}=load()
  const r=rig()
  install({...r.opts,getContext:()=>null})
  for(const [i,pointer] of ["mouse","pen","key","touch"].entries()){
    r.time(100*i)
    r.send(act("tap",1,true,pointer))
    assert.equal(r.pulses.length,pointer==="touch"?1:0)
  }
  let attempts=0
  const unsupported=rig()
  install({...unsupported.opts,getContext:()=>null,nav:{vibrate:()=>++attempts>1}})
  unsupported.send(act("tap"))
  unsupported.time(1)
  unsupported.send(act("tap"))
  assert.equal(attempts,2,"a rejected vibration is not a delivered answer")
  for(const nav of [{},{vibrate:()=>false},{vibrate(){throw new Error("unsupported")}}]){
    const r=rig()
    install({...r.opts,nav})
    assert.doesNotThrow(()=>r.send(act("tap")))
    assert.equal(r.starts.length,1)
  }
})

test("a film builds the one post-gesture analyser context and the answer sound never touches the music",()=>{
  const html=read("public/index.html")
  const slice=html.slice(html.indexOf("let bass = 0, analyser"),html.indexOf("function syncCreatures"))
  const listeners=new Map(), links=[]
  let made=0
  const audio={}, destination={}
  class Context {
    constructor(){made++;this.destination=destination;this.sampleRate=48000}
    createMediaElementSource(src){assert.equal(src,audio);return {connect:n=>links.push(["music",n])}}
    createAnalyser(){return {frequencyBinCount:1024,connect:n=>links.push(["analyser",n])}}
  }
  const window={AudioContext:Context,addEventListener(type,fn){listeners.set(type,fn)}}
  const run={window,audio,navigator:{userActivation:{hasBeenActive:false}}}
  vm.runInNewContext(slice+"\nthis.ensure=ensureAnalyser;this.readAnalyser=()=>analyser;",run)
  assert.equal(run.ensure(),null)
  assert.equal(made,0)
  listeners.get("pointerdown")?.({isTrusted:false})
  assert.equal(run.ensure(),null)
  listeners.get("pointerdown")({isTrusted:true})
  assert.equal(run.ensure(),run.ensure())
  assert.equal(made,1)
  assert.deepEqual(links,[["music",run.readAnalyser()],["analyser",destination]])
  assert.match(html,/<script src="\/answer\.js(?:\?v=\d+)?"><\/script>[\s\S]*?jamAnswer\?\.install\([\s\S]*?getContext:\s*effectsContext/)
  // Listening must not build the graph: only the film capture may call it.
  const calls=[...html.matchAll(/ensureAnalyser\(/g)].length
  assert.equal(calls,1,"index.html only defines ensureAnalyser; it never calls it")
  assert.match(read("public/moments.js"),/film\.onclick[\s\S]*?ensureAnalyser\(\)/)
  const effects=html.slice(html.indexOf("function effectsContext"),html.indexOf("window.jamAnswer?.install"))
  assert.doesNotMatch(effects,/createMediaElementSource|audio\b/,"the reaction sound has no path to the music")
  assert.match(read("public/sw.js"),/"\/answer\.js(?:\?v=\d+)?"/)
})

test("fast press cannot swallow the outcome, but an outcome flood remains bounded",()=>{
  const r=rig(),{install}=load()
  install(r.opts)
  r.send(act("press"))
  r.time(5);r.send(act("choose"));r.send(act("refuse",1,false))
  assert.equal(r.starts.length,2)
  assert.equal(r.nodes.filter(x=>x.name==="filter").at(-1).frequency.writes[0][0],930)
})

test("suspended context with an asynchronous resume does not enqueue an answer",()=>{
  const r=rig(),{install}=load()
  let resumes=0
  r.ctx.state="suspended"
  r.ctx.resume=()=>{resumes++;return Promise.resolve()}
  install(r.opts)
  r.send(act("contact"))
  assert.equal(resumes,1)
  assert.equal(r.starts.length,0)
  assert.deepEqual(r.pulses,[12])
})
