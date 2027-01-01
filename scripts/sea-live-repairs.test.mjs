import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {card, THREE} from "./sea-calm-kit.mjs"
const live=await import("../public/sea/live.js"), {createSketchLink}=await import("../public/sea/sketch-world.js"), {createSea}=await import("../public/sea/sea.js")
const source=readFileSync("public/sea/live.js","utf8")
test("the next unscored recording clears the old plan; a scored one still installs",()=>{
  const follow=source.slice(source.indexOf("  function follow()"),source.indexOf('  for (const event of ["playing"'))
  const step=source.split("\n").find(line=>line.includes('resetRows(); report.work("song"); world.next'))
  const play=Function("rows0","playing","world","tries",`let id="old", songs=0, rows=rows0, read=null,bands=null,full=false,timer=0,attempt=0,changed=false,offset=0,fresh=false; const audio={},recordingOf=()=>"new",scoreOf=()=>"",load=()=>{},clearDrums=()=>{},resetRows=()=>{},report={work(){}},since=()=>rows??[],a=0,seen={today:()=>"@0",read:()=>[]},store=null; ${follow};follow(); attempt=tries; ${step}; return changed`)
  const told=[];const world={frame:{t:5},next:p=>told.push(p)}
  play([{release:1}],false,world,0);assert.deepEqual(told,[],"while its score is still on the way a song is not told twice")
  play([{release:1}],false,world,1);assert.deepEqual(told,[[]])
  const sea=createSea({canvas:card(),width:400,height:700,quality:"phone",seed:17,only:["hero","director"]})
  try{sea.next([{level:1,release:1}]);assert.equal(sea.water.heard.level,1);sea.next([]);assert.equal(sea.water.heard,undefined);assert.equal(sea.water.ends,undefined);assert.deepEqual(sea.water.cues,[]);sea.next([{level:.8,release:.7}]);assert.equal(sea.water.heard.level,.8)}finally{sea.dispose()}
})
test("the planner emits finite values and preserves valid values",()=>{
  const plan=(bad)=>live.planOf({durationMs:20,recording:"fixture"},{composeArc:()=>()=>({level:bad,build:.4,after:.3}),reader:()=>()=>({}),blank:()=>({}),direction:()=>({}),present:()=>({cue:{release:bad,gather:.6}})},()=>({update(_a,_b,_c,_d,bands){Object.assign(bands,{kick:bad,low:.5,pres:.2,air:.1});return {beat:true,kick:bad,snare:bad,swell:.5}}}))
  const good=plan(.8)[0];assert.equal(good.kick,.8);assert.equal(good.level,.8);assert.equal(good.low,.39);assert.equal(good.beat,true);assert.equal(good.gather,.6)
  for(const bad of [NaN,Infinity,-Infinity]){const row=plan(bad)[0];assert.equal(row.release,0);assert.equal(row.level,0);assert.equal(row.kick,0);assert.equal(row.hitSnare,0);assert.ok(Object.entries(row).every(([k,v])=>k==="beat"?typeof v==="boolean":Number.isFinite(v)))}
})
test("even if the lead pose never arrives the opening always leaves",()=>{
  const prior=[globalThis.addEventListener,globalThis.removeEventListener,globalThis.setTimeout,globalThis.clearTimeout];let job, gone=0
  globalThis.addEventListener=globalThis.removeEventListener=()=>{};globalThis.setTimeout=(f,ms)=>{job={f,ms};return 1};globalThis.clearTimeout=()=>{}
  try{const link=createSketchLink({dawn:{style:{},querySelector:()=>({style:{}}),remove:()=>gone++},sketch:{drawn:true,postMessage(){},terminate(){}}})
    assert.ok(link.open({scene:{children:[]}}));assert.ok(job&&job.ms<=6000);job.f();assert.equal(gone,1);assert.equal(link.gone,true);link.leave();assert.equal(gone,1)
  }finally{[globalThis.addEventListener,globalThis.removeEventListener,globalThis.setTimeout,globalThis.clearTimeout]=prior}
})
test("pause and seeking clear the old drum list; seeked and playing renew it, stop detaches",()=>{
  const a=new EventTarget(), seen=[];assert.equal(typeof live.linkSketchDrums,"function")
  const stop=live.linkSketchDrums(a,()=>seen.push("clear"),()=>seen.push("renew"))
  for(const e of ["pause","seeking","seeked","playing"]) a.dispatchEvent(new Event(e))
  assert.deepEqual(seen,["clear","clear","renew","renew"]);stop();a.dispatchEvent(new Event("pause"));a.dispatchEvent(new Event("playing"));assert.equal(seen.length,4)
})
