import assert from "node:assert/strict"
import test from "node:test"
import vm from "node:vm"
import {evaluate,recorderSource,installDeviceBudgetRecorder} from "./device-budget.mjs"

const MIN=60e3
const DECL={physicalDevice:true,sameRoute:true,captureDisabled:true}
const spec=(fps=60,declared=DECL)=>({tier:{fps},declared})

// Synthetic recording on the foreground clock. hidden: [[fromMs,toMs]] absolute offsets from start.
function synth({fgMs=15*MIN,hidden=[],drawDt=1000/60,rafDt=drawDt,freezeAfter=Infinity,slowAfter=Infinity,slowDt=drawDt*1.25,
  inputs=40,inputMs=40,heap=()=>50e6,nodes=()=>800,audio="ok",trackChanges=3,meta={},drawsPerRaf=1}={}){
  const start=1000,hid=hidden.reduce((s,[a,b])=>s+b-a,0),end=start+fgMs+hid
  const r={v:1,start,end,meta:{webdriver:false,softwareGL:false,hasAudio:audio!=="none",hasHeap:true,truncated:false,hiddenAtStart:false,...meta},t:[],f:[],vis:[],audio:[],tick:[],input:[],res:[]}
  const isHid=t=>hidden.some(([a,b])=>t-start>=a&&t-start<b)
  for(const [a,b] of hidden)r.vis.push([start+a,1],[start+b,0])
  let f=1000
  for(let t=start,fgT=0;t<end;){
    if(isHid(t)){t=start+hidden.find(([a,b])=>t-start>=a&&t-start<b)[1];continue}
    fgT=t-start
    const dt=fgT>slowAfter?slowDt:rafDt
    if(fgT<freezeAfter)f+=drawsPerRaf
    r.t.push(Math.round(t*10)/10);r.f.push(f);t+=dt
  }
  for(let i=0;i<inputs;i++){const t=start+2*MIN+i*((fgMs-3*MIN)/inputs);if(!isHid(t))r.input.push([t,inputMs])}
  for(let t=start;t<end;t+=10e3)if(!isHid(t))r.res.push([t,heap((t-start)/MIN),nodes((t-start)/MIN)])
  if(audio!=="none"){
    let ct=0
    for(let t=start;t<end;t+=500){
      if(isHid(t))continue
      const stuck=audio==="gap"&&t-start>5*MIN&&t-start<5*MIN+4000
      if(!stuck)ct+=0.5
      r.tick.push([t,ct,audio==="paused"?1:0,4])
      if(stuck&&t-start===5*MIN+500)r.audio.push([t,"waiting",ct])
    }
    for(let i=1;i<=trackChanges;i++){const t=start+i*3.5*MIN;r.audio.push([t,"ended",1],[t+200,"loadstart",0],[t+900,"playing",0])}
  }
  return r
}

test("healthy 60 and 30 fps physical runs pass",()=>{
  const a=evaluate(synth(),spec(60))
  assert.equal(a.verdict,"pass",JSON.stringify(a,null,1))
  assert.ok(a.budgetPassed&&a.checks.inputToDrawnFramePROXY&&/PROXY/.test(a.checks.inputToDrawnFramePROXY.note))
  assert.ok(a.caveats.some(c=>/proxy/.test(c)))
  const b=evaluate(synth({drawDt:1000/30,rafDt:1000/60,}),spec(30))
  assert.equal(b.verdict,"pass")
})

test("tier 30 draws on alternate rAF callbacks and still passes at 30",()=>{
  const r=synth({rafDt:1000/60,drawsPerRaf:1});let f=0
  r.f=r.f.map((_,i)=>{if(i%2===0)f++;return f})
  assert.equal(evaluate(r,spec(30)).verdict,"pass")
})

test("slow device fails the frame budget",()=>{
  const r=evaluate(synth({drawDt:1000/40}),spec(60))
  assert.equal(r.verdict,"fail");assert.ok(r.failed.includes("frameBudget"))
})

test("a long freeze cannot hide inside the 95% count",()=>{
  const r=evaluate(synth({freezeAfter:8*MIN}),spec(60))
  assert.equal(r.verdict,"fail");assert.ok(r.failed.includes("frameBudget"))
  assert.ok(r.checks.frameBudget.value.stalls>=1)
})

test("rAF running while the draw counter is frozen is a fail, not a pass",()=>{
  const r=evaluate(synth({freezeAfter:0}),spec(60))
  assert.equal(r.verdict,"fail")
})

test("late slowdown over 10% fails; 8% passes",()=>{
  assert.ok(evaluate(synth({slowAfter:11*MIN,slowDt:1000/60*1.5,drawDt:1000/60}),spec(60)).failed.includes("slowdown"))
  const ok=evaluate(synth({slowAfter:11*MIN,slowDt:1000/60*1.08}),spec(60))
  assert.equal(ok.checks.slowdown.status,"pass")
})

test("hidden intervals are excluded as discontinuities, not counted as stalls",()=>{
  const r=evaluate(synth({hidden:[[4*MIN,6*MIN]]}),spec(60))
  assert.equal(r.verdict,"pass");assert.equal(r.info.hiddenCount,1);assert.equal(r.info.foregroundMs,15*MIN)
  assert.equal(r.checks.frameBudget.value.stalls,0)
})

test("paused or throttled tab shortens foreground time and cannot pass",()=>{
  const r=evaluate(synth({fgMs:9*MIN,hidden:[[3*MIN,9*MIN]]}),spec(60))
  assert.equal(r.verdict,"unknown");assert.ok(r.missing.some(m=>/foreground/.test(m)))
  // throttled while visible: ~1 fps rAF is a real fail on foreground evidence
  const t=evaluate(synth({rafDt:1000,drawDt:1000}),spec(60))
  assert.equal(t.verdict,"fail")
})

test("fake frames never certify",()=>{
  // counter advances 3 per rAF: more draws than callbacks
  assert.equal(evaluate(synth({drawsPerRaf:3}),spec(60)).verdict,"unknown")
  // sub-2ms rAF
  const fast=evaluate(synth({rafDt:1,drawDt:1}),spec(60))
  assert.equal(fast.verdict,"unknown");assert.ok(fast.nonphysical.some(m=>/sub-2ms/.test(m)))
  // counter missing
  const none=synth();none.f=none.f.map(()=>-1)
  assert.equal(evaluate(none,spec(60)).verdict,"unknown")
  // reload mid-run
  const rl=synth(),mid=rl.f.length>>1,off=rl.f[mid]-5;for(let i=mid;i<rl.f.length;i++)rl.f[i]-=off
  assert.ok(evaluate(rl,spec(60)).nonphysical.some(m=>/reset/.test(m)))
})

test("non-physical evidence cannot pass or fail",()=>{
  for(const [rec,sp] of [[synth({meta:{webdriver:true}}),spec()],[synth({meta:{softwareGL:true}}),spec()],[synth(),spec(60,{...DECL,physicalDevice:false})],[synth({drawDt:50}),spec(60,{})]]){
    const r=evaluate(rec,sp);assert.equal(r.verdict,"unknown");assert.equal(r.budgetPassed,false);assert.ok(r.nonphysical.length)
  }
})

test("missing declarations, tier, recording or unfinished run are unknown",()=>{
  assert.equal(evaluate(synth(),spec(60,{physicalDevice:true})).verdict,"unknown")
  assert.equal(evaluate(synth(),{declared:DECL}).verdict,"unknown")
  assert.equal(evaluate(null,spec()).verdict,"unknown")
  const open=synth();open.end=null;assert.equal(evaluate(open,spec()).verdict,"unknown")
  const trunc=synth({meta:{truncated:true}});assert.equal(evaluate(trunc,spec()).verdict,"unknown")
})

test("input latency proxy: p95 over 100 ms fails; unresolved counts; few samples unknown",()=>{
  assert.ok(evaluate(synth({inputMs:140}),spec()).failed.includes("inputToDrawnFramePROXY"))
  assert.ok(evaluate(synth({inputMs:100}),spec()).failed.includes("inputToDrawnFramePROXY"))
  const few=evaluate(synth({inputs:5}),spec());assert.equal(few.verdict,"unknown");assert.equal(few.checks.inputToDrawnFramePROXY.status,"unknown")
  const r=synth();for(let i=0;i<6;i++)r.input[i][1]=null
  assert.equal(evaluate(r,spec()).checks.inputToDrawnFramePROXY.status,"fail")
})

test("audio: gap fails, explained track changes pass, paused or absent is unknown",()=>{
  const g=evaluate(synth({audio:"gap"}),spec());assert.ok(g.failed.includes("audio"))
  assert.equal(evaluate(synth({audio:"ok"}),spec()).checks.audio.status,"pass")
  assert.equal(evaluate(synth({audio:"paused"}),spec()).verdict,"unknown")
  assert.equal(evaluate(synth({audio:"none"}),spec()).verdict,"unknown")
  assert.equal(evaluate(synth({trackChanges:0}),spec()).checks.audio.status,"unknown")
})

test("sustained heap or node growth fails; sawtooth and no series behave",()=>{
  assert.ok(evaluate(synth({heap:m=>50e6*(1+m*.1)}),spec()).failed.includes("resourceGrowth"))
  assert.ok(evaluate(synth({nodes:m=>800+m*60}),spec()).failed.includes("resourceGrowth"))
  assert.equal(evaluate(synth({heap:m=>50e6+((m*7)%3)*1e6}),spec()).checks.resourceGrowth.status,"pass")
  const none=synth();none.res=[];assert.equal(evaluate(none,spec()).checks.resourceGrowth.status,"unknown")
})

test("evaluation is pure and its output carries no raw samples",()=>{
  const rec=synth(),copy=JSON.stringify(rec),out=evaluate(rec,spec())
  assert.equal(JSON.stringify(rec),copy)
  assert.ok(JSON.stringify(out).length<3000)
})

test("recorder source is self-contained, offline and records real page signals",()=>{
  const src=recorderSource({maxFrames:50})
  assert.ok(!/fetch|XMLHttp|sendBeacon|WebSocket|localStorage|userAgent|location\./.test(installDeviceBudgetRecorder.toString()))
  // fake page with virtual time
  let now=0,raf=[],timers=[],frames=0,hidden=false;const L={}
  const audio={currentTime:0,paused:false,readyState:4,l:{},addEventListener(n,f){this.l[n]=f},removeEventListener(){}}
  const win={navigator:{webdriver:false},performance:{now:()=>now},innerWidth:800,innerHeight:600,devicePixelRatio:2,
    requestAnimationFrame:f=>raf.push(f),cancelAnimationFrame(){raf=[]},setInterval:(f,ms)=>timers.push({f,ms,n:0}),clearInterval(){},
    addEventListener:(n,f)=>L[n]=f,removeEventListener(){},
    get __jam(){return {world:{frames}}}}
  win.window=win
  const doc={visibilityState:"visible",getElementById:()=>audio,createElement:()=>({getContext:()=>null}),getElementsByTagName:()=>({length:42}),addEventListener:(n,f)=>L["d"+n]=f,removeEventListener(){}}
  const ctx=vm.createContext({window:win,document:doc,JSON,Math})
  assert.equal(vm.runInContext(src,ctx),true)
  const step=ms=>{now+=ms;const f=raf;raf=[];f.forEach(x=>x());for(const t of timers)while(now>=(t.n+1)*t.ms){t.n++;t.f()}}
  for(let i=0;i<60;i++){frames++;audio.currentTime+=.0167;step(16.7)}
  L.pointerdown();frames++;step(16.7)
  now+=1;audio.l.waiting({type:"waiting"});hidden=true;doc.visibilityState="hidden";L.dvisibilitychange()
  const rec=win.__budgetRec.stop()
  assert.equal(rec.v,1);assert.ok(rec.t.length===50&&rec.meta.truncated,"cap enforced and flagged")
  assert.equal(rec.f[0],1);assert.equal(rec.input.length,1);assert.ok(rec.input[0][1]>0&&rec.input[0][1]<40)
  assert.ok(rec.audio.some(a=>a[1]==="waiting"));assert.deepEqual(rec.vis.map(v=>v[1]),[1])
  assert.ok(rec.tick.length>=1&&rec.res.length>=1&&rec.meta.hasAudio&&rec.res[0][2]===42)
  assert.ok(Object.keys(rec).every(k=>["v","start","end","meta","t","f","vis","audio","tick","input","res"].includes(k)))
})
