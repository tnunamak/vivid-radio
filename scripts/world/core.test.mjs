import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync,readdirSync} from "node:fs"
import ts from "typescript"
import {score,analyze} from "../../runtime/world/core/score.mjs"
import {direction,momentsFor,present} from "../../runtime/world/core/direction.mjs"
import {risesOf} from "../../runtime/world/core/cast.mjs"

const sheet=score("song",25000,[{atMs:4000,strength:.8},{atMs:15100,strength:1}])
test("a sustained step survives, silence and isolated clicks have no lift",()=>{
  const pcm=new Int16Array(8000*10)
  assert.deepEqual(analyze("silence",pcm).lifts,[])
  pcm[8000*3]=32000
  assert.deepEqual(analyze("click",pcm).lifts,[])
  pcm.fill(12000,8000*4)
  assert.deepEqual(analyze("step",pcm).lifts.map(({atMs,strength})=>({atMs,strength})),[{atMs:4000,strength:1}])
})
test("reject cross-song reuse, non-finite clocks and overlapping or unordered events",()=>{
  for(const t of [-1,Infinity,NaN])assert.throws(()=>direction(sheet,"song",t))
  assert.throws(()=>direction(sheet,"other",3000))
  for(const atMs of [-2,1000,4001,11999,25000,NaN])
    assert.throws(()=>score("song",25000,[sheet.lifts[0],{atMs,strength:1}]))
  assert.throws(()=>sheet.lifts[0].atMs=200)
})
test("the same passage survives frame loss, seeks, joins and repeated playback",()=>{
  const at=t=>direction(sheet,"song",t)
  for(const fps of [12,30,60,144]){
    for(let i=0;i<16*fps;i++)at(i*1000/fps)
    for(const t of [16100,23113,15100,14100,16100]){
      assert.deepEqual(at(t),t===23113?null:{atMs:15100,cueMs:15100,age:(t-15100)/1000,strength:1,weight:1,crest:true})
    }
  }
  assert.equal(at(19900),null)
  assert.equal(at(12699),null)
  assert.equal(at(25000),null)
})
test("one cause has ordered consequences and cannot seize a manual camera",()=>{
  const view=(t,manual=false,reduced=false)=>present(direction(sheet,"song",t),{manual,reduced})
  assert.ok(view(13900).flock<0 && view(13900).light<0)
  assert.ok(view(15300).light>0 && view(15300).flock<0)
  assert.ok(view(16500).flock>0)
  for(let t=0;t<25000;t+=17){
    assert.equal(view(t,true).lens,0)
    assert.deepEqual(view(t,false,true),{cue:null,lens:0,light:0,flock:0,passage:null,eclipse:null})
    const v=view(t)
    assert.ok(Math.abs(v.light)<=1 && Math.abs(v.lens)<=3 && Math.abs(v.flock)<=1)
  }
})

// No host dependencies or ambient clocks in the musical core. The strict
// no-DOM compiler catches accidental browser access, this checks imports
// (including type-only paths) and the globals ES itself provides.
function violations(source){
  const file=ts.createSourceFile("core.mts",source,ts.ScriptTarget.Latest,true)
  const issues=[]
  function visit(node){
    if(ts.isIdentifier(node) && ["Date","globalThis","eval","require","random","Function","SharedArrayBuffer","Atomics"].includes(node.text))
      issues.push(node.text)
    if(ts.isElementAccessExpression(node) && node.expression.getText(file)==="Math")issues.push("Math[]")
    if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)){
      const spec=node.moduleSpecifier
      if(spec && !/^\.\/[a-z0-9-]+\.mjs$/.test(spec.text))issues.push(spec.text)
    }
    if(ts.isImportTypeNode(node)||ts.isImportEqualsDeclaration(node)||node.kind===ts.SyntaxKind.ImportKeyword)
      issues.push("indirect import")
    ts.forEachChild(node,visit)
  }
  visit(file)
  return issues
}
test("the world core cannot acquire a renderer, IO or a wall clock by ordinary imports",()=>{
  for(const name of ["world-clock","swimmers","flock","pilot"])
    assert.deepEqual(violations(readFileSync("public/"+name+".js","utf8")),[])
  for(const name of readdirSync("world",{recursive:true}).filter(f=>f.endsWith(".mts")))
    assert.deepEqual(violations(readFileSync("world/"+name,"utf8")),[],name)
  for(const bad of ['import {Mesh} from "three"','import type {Stats} from "node:fs"',
    'export * from "../ui.mjs"','const t=Date.now()','Math.random()', 'Math["random"]()','import("three")'])
    assert.ok(violations(bad).length,bad)
})

test("the same front crosses both schools, including after a seek or manual turn",()=>{
  const at=(ms,manual=false,reduced=false)=>present(direction(sheet,"song",15100+ms),{manual,reduced,encounter:"passage"}).passage
  for(const [ms,z] of [[600,12],[1800,0],[3000,-12],[600,12]]){
    const cue=at(ms)
    assert.equal(cue.shade,1)
    assert.equal(cue.frontZ,z)
    assert.equal(cue.power,1)
    assert.deepEqual(at(ms,true),cue)
    assert.equal(at(ms,false,true),null)
  }
  assert.equal(at(-2401),null)
  assert.equal(at(-2400).presence,0)
  assert.equal(at(-2400).shade,0)
  assert.ok(at(-1800).shade>0 && at(-1800).shade<1)
  assert.ok(at(4799).shade<.00001)
  assert.equal(at(-1200).power,0)
  assert.equal(at(0).gather,1)
  assert.equal(at(4800),null)
})

test("a rehearsal varies only one landmark and never takes over live playback",()=>{
  for(const ms of [12700,14500,15100,15220,18100,19900,15100]){
    const cue=direction(sheet,"song",ms)
    const options={manual:false,reduced:false}
    const live=present(cue,options)
    assert.equal(live.eclipse,null)
    assert.equal(live.passage,null)
    for(const encounter of ["eclipse","passage"]){
      const sample=policy=>present(cue,{...options,encounter,...policy})
      const frame=sample()
      assert.deepEqual({...frame,[encounter]:null},live)
      assert.equal(Boolean(frame[encounter]),Boolean(cue))
      if(encounter==="eclipse")assert.deepEqual(frame.eclipse,cue?{...cue,strength:cue.weight**2}:null)
      assert.deepEqual(sample({manual:true}),{...frame,lens:0})
      assert.deepEqual(sample({reduced:true}),present(null,options))
    }
  }
})

test("a nearby trusted downbeat wins, then a nearby beat, then the original lift",()=>{
  const lifts=[{atMs:9900,strength:.8},{atMs:18600,strength:.9},{atMs:28400,strength:.7}]
  const pulse={beats:Array.from({length:37},(_,i)=>i*1000),bars:Array.from({length:10},(_,i)=>4*i+2).filter(i=>i<37)}
  const prepared=score("clock",38000,lifts,undefined,{pulse})
  assert.deepEqual(lifts.map(({atMs})=>direction(prepared,"clock",atMs).cueMs),[10000,18600,28400])
  const beats={beats:Array.from({length:72},(_,i)=>i*500),bars:Array.from({length:18},(_,i)=>4*i)}
  const back=score("clock",38000,[{atMs:18600,strength:.8}],undefined,{pulse:beats})
  assert.equal(direction(back,"clock",18500).age,0)
  const close=score("clock",38000,[{atMs:9860,strength:.8}],undefined,{pulse})
  assert.equal(direction(close,"clock",10000).age,0,"bar range extends beyond beat range")
  const fast={beats:Array.from({length:180},(_,i)=>i*200),bars:Array.from({length:45},(_,i)=>4*i)}
  const barFirst=score("clock",38000,[{atMs:10270,strength:.8}],undefined,{pulse:fast})
  assert.equal(direction(barFirst,"clock",10400).age,0,"the trusted bar beats the closer off-bar beat")
  assert.equal(momentsFor(prepared),momentsFor(prepared),"the plan is prepared once per sheet")
  const impossible={...prepared,lifts:[{atMs:10000,strength:1},{atMs:17000,strength:1}]}
  assert.throws(()=>momentsFor(impossible),/cue windows overlap/)
  const unsupported=score("clock",38000,lifts)
  assert.deepEqual(lifts.map(({atMs})=>direction(unsupported,"clock",atMs).cueMs),lifts.map(x=>x.atMs))
})

test("the director lands on the rise the company found, not on the pickup before it",()=>{
  // Loud music stops at ten seconds. A quiet pickup sounds from eleven, and the song comes in at 12.52 s.
  const run=(n,x)=>Array(n).fill(x), level=[...run(20,255),...run(2,0),...run(3,170),...run(55,255)]
  const beats=level.map((_,i)=>i*500), lifts=[{atMs:11500,strength:1},{atMs:30000,strength:.6}]
  const sheet=steps=>score("clock",40000,lifts,level.map(x=>[x,1,1,1]),{pulse:{beats,bars:beats.flatMap((_,i)=>i%4===0?[i]:[])},steps})
  const measured=sheet({up:{at:[11100,12520],size:[120,34]},down:{at:[10000],size:[255]}})
  assert.deepEqual(risesOf(measured).map(r=>r.at),[12520])
  // The moment keeps its name and takes the rise's date. A lift with no rise near it keeps its bar.
  assert.deepEqual(momentsFor(measured).map(m=>[m.atMs,m.cueMs]),[[11500,12520],[30000,30000]])
  assert.equal(direction(measured,"clock",12520).age,0)
  assert.ok(direction(measured,"clock",11500).age<-1,"the pickup is still the approach")
  // Without measured steps the director keeps the cue it had.
  assert.deepEqual(momentsFor(sheet(undefined)).map(m=>m.cueMs),[11500,30000])
  // A rise too far from the lift is another moment.
  const far=score("clock",40000,[{atMs:10000,strength:1}],level.map(x=>[x,1,1,1]),{steps:{up:{at:[11100,12520],size:[120,34]},down:{at:[10000],size:[255]}}})
  assert.deepEqual(momentsFor(far).map(m=>m.cueMs),[10000])
  // The move never runs one window into the next.
  const tight=score("clock",40000,[{atMs:11500,strength:1},{atMs:19500,strength:1}],level.map(x=>[x,1,1,1]),{steps:{up:{at:[11100,12520],size:[120,34]},down:{at:[10000],size:[255]}}})
  assert.deepEqual(momentsFor(tight).map(m=>m.cueMs),[11500,19500])
  const behind=score("clock",40000,[{atMs:4000,strength:1},{atMs:12300,strength:1}],level.map(x=>[x,1,1,1]),{steps:{up:{at:[11100],size:[120]},down:{at:[],size:[]}}})
  assert.deepEqual(risesOf(behind).map(r=>r.at),[11100])
  assert.deepEqual(momentsFor(behind).map(m=>m.cueMs),[4000,12300])
})

test("the approach reaches a continuous hand-off and fast answers wait for it to finish",()=>{
  const at=age=>present(direction(sheet,"song",15100+age),{manual:false,reduced:false})
  let gather=0
  for(let ms=-2400;ms<=0;ms++){
    const value=at(ms).cue.gather
    assert.ok(value>=gather)
    gather=value
  }
  assert.equal(gather,1)
  assert.equal(at(0).cue.release,0)
  assert.equal(at(0).cue.hush,1)
  assert.equal(at(500).cue.hush,1)
  assert.equal(at(3000).cue.hush,0)
  assert.ok(Object.isFrozen(at(500).cue))
  for(const channel of ["light","flock","lens"])
    assert.ok(Math.abs(at(-1)[channel]-at(1)[channel])<.05,channel)
  assert.equal(at(-2401).cue,null)
  const early=present(direction(sheet,"song",4500),{manual:false,reduced:false})
  assert.equal(early.cue.peak,0)
  assert.ok(early.cue.release<at(500).cue.release)
})

test("only the earliest eligible strongest lift receives the crest and minor budget stays bounded",()=>{
  const lifts=[{atMs:1000,strength:1},{atMs:10000,strength:.8},{atMs:18000,strength:.8},
    {atMs:26000,strength:.05},{atMs:34000,strength:1}]
  const song=score("weights",36000,lifts), select=lift=>direction(song,"weights",lift.atMs)
  const moments=lifts.map(select)
  assert.deepEqual(moments.filter(x=>x.crest).map(x=>x.atMs),[10000])
  assert.deepEqual([moments[0].weight,moments[1].weight,moments[3].weight,moments[4].weight],[.82,1,.24,.82])
  assert.ok(Math.abs(moments[2].weight-(.72*.8+.12*.35)/(.72+.12*.35))<1e-12)
  const noCrest=score("none",23000,[{atMs:3000,strength:1},{atMs:11000,strength:.1},{atMs:19000,strength:1}])
  assert.equal(noCrest.lifts.filter(x=>direction(noCrest,"none",x.atMs).crest).length,0)
})
