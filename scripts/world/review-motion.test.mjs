import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"

const source=name=>readFileSync("public/"+name,"utf8")
const near=(actual,expected,tolerance=1e-11)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`)

test("a rising Orchard star keeps its tree through a changed camera and the release",()=>{
  const window={}
  runInNewContext(source("orchard.js"),{window})
  const update=window.orchardPlan.starLatch()
  const moment=(id,age)=>({id,age})
  const a={id:"a"},b={id:"b"}
  let picks=0
  const pick=tree=>()=>{picks++;return tree}
  assert.equal(update(moment("crest",-.8),pick(a)).approaching,a)
  assert.equal(update(moment("crest",-.2),pick(b)).approaching,a)
  const released=update(moment("crest",0),pick(b))
  assert.equal(released.departing,a)
  assert.equal(released.start,true)
  assert.equal(update(moment("crest",.1),pick(b)).start,false)
  assert.equal(picks,1)
  assert.equal(update(null,pick(b)).departing,null)
  assert.equal(update(moment("crest",-.8),pick(b)).approaching,b,"seek before cue permits a fresh selection")
  assert.equal(update(moment("crest",.1),pick(a)).departing,b)
  assert.equal(update(moment("crest",-.7),pick(a)).approaching,a,"rewinding into the approach clears the old release")
  assert.equal(update(moment("next",.01),pick(b)).departing,b,"a direct seek into release selects exactly once")
})

test("migration ripple integrates density over time, and no old glide delta crosses a reset",()=>{
  const window={}
  runInNewContext(source("migration.js"),{window})
  const run=(hz,segments)=>{
    const step=window.migrationBank()
    let glide=0,result=step(glide,0,0)
    for(const [density,seconds] of segments) for(let i=0;i<hz*seconds;i++) {
      glide+=3/hz
      result=step(glide,1/hz,density)
    }
    return {spacing:result.spacing,ripple:result.ripple}
  }
  const [slow,fast]=[30,120].map(hz=>run(hz,[[1,2],[.2,1],[0,1]]))
  near(slow.spacing,fast.spacing)
  near(slow.ripple,fast.ripple)
  const step=window.migrationBank()
  step(0,0,1)
  const before=step(3,1,1).ripple
  near(step(100,1/60,1,true).ripple,before)
  assert.ok(step(101,1/60,1).ripple>before+1)
})

test("the installed sea rebases migration ripple on a song or seek reset",()=>{
  assert.match(source("voyage.js"),/updateMigration\([\s\S]+?migration\.spacing[^\n]+,music\.reset\)/)
})

test("the flat sea caps resumed brightness and advances the clock while the world covers it",()=>{
  const html=source("index.html")
  const defs=html.slice(html.indexOf("const FLAT_BRIGHTNESS_SECONDS"),html.indexOf("function sampleBands"))
  const loop=html.slice(html.indexOf("function frame(now)"),html.indexOf("  const bg = ctx.createLinearGradient"))+"}"
  const rig={t0:0,sea:{style:{display:""}},document:{hidden:false},bass:1,drawVU(){},requestFlatFrame(){},sampleBands(){}}
  runInNewContext(defs+"let flatFrameId;\n"+loop+"\nthis.tick=frame;this.light=()=>flatBrightness;this.last=()=>lastFlatTime",rig)
  rig.tick(0)
  rig.tick(100000)
  assert.ok(rig.light()>0&&rig.light()<.1,"a hidden-time gap cannot snap brightness to its target")
  rig.sea.style.display="none"
  rig.tick(200000)
  assert.equal(rig.last(),200)
  const before=rig.light()
  rig.sea.style.display=""
  rig.tick(200016)
  assert.ok(rig.light()>before&&rig.light()-before<.02,"returning to the flat sea uses only the last frame")
})
