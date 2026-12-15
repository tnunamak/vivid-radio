import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync,readdirSync} from "node:fs"
import ts from "typescript"
import {score,analyze} from "../../runtime/world/core/score.mjs"
import {direction,present} from "../../runtime/world/core/direction.mjs"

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
      assert.deepEqual(at(t),t===23113?null:{atMs:15100,age:(t-15100)/1000,strength:1})
    }
  }
  assert.equal(at(19900),null)
  assert.equal(at(12699),null)
  assert.equal(at(25000),null)
})
test("one cause has ordered consequences and cannot seize a manual camera",()=>{
  const view=(t,manual=false,reduced=false)=>present(direction(sheet,"song",t),{manual,reduced})
  assert.ok(view(13900).flock<0 && view(13900).light<0)
  assert.ok(view(15300).light>0 && view(15300).flock===0)
  assert.ok(view(16500).flock>0)
  for(let t=0;t<25000;t+=17){
    assert.equal(view(t,true).lens,0)
    assert.deepEqual(view(t,false,true),{lens:0,light:0,flock:0,passage:null,eclipse:null})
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
      if(encounter==="eclipse")assert.equal(frame.eclipse,cue)
      assert.deepEqual(sample({manual:true}),{...frame,lens:0})
      assert.deepEqual(sample({reduced:true}),present(null,options))
    }
  }
})
