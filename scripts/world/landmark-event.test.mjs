import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"

const names={arbor:"makeArbor",palace:"makePalace",orrery:"makeOrrery",cetacean:"makeCetacean",pollinator:"makePollinator"}
const sandbox={}
sandbox.window=sandbox
const runtime=vm.createContext(sandbox)
for(const name of Object.keys(names))vm.runInContext(readFileSync(`public/${name}.js`,"utf8"),runtime)

function body(name){
  const root=new THREE.Group()
  const update=runtime[names[name]](THREE,root,17)
  const read=key=>{
    let value
    root.traverse(o=>{if(o.material?.uniforms?.[key])value=o.material.uniforms[key].value})
    assert.notEqual(value,undefined,key+" missing from "+name)
    return value
  }
  return {update,read}
}
const close=(actual,wanted)=>assert.ok(Math.abs(actual-wanted)<1e-9,`${actual} != ${wanted}`)

test("an inactive landmark shows only the remaining pulse and does not replay it",()=>{
  const strength=.8, cam=new THREE.Vector3(1,0,12)
  const age=100
  const cases={
    arbor:{uniform:"uFlash",value:strength*Math.exp(-.4)},
    palace:{uniform:"uPulseAmp",value:strength*Math.exp(-.15)},
    orrery:{uniform:"uOnsetT",value:3.9},
    cetacean:{uniform:"uPulse",value:strength*Math.exp(-.4)},
    pollinator:{uniform:"uPulse",value:strength*Math.exp(-.4)}
  }
  for(const [name,{uniform,value}] of Object.entries(cases)){
    const live=body(name)
    const event={count:1,strength,since:age,source:"bar",fresh:false}
    const frame={drives:{[name]:event}}
    live.update(4,frame,cam)
    close(live.read(uniform),value)
    event.since=200
    live.update(4.1,frame,cam)
    if(name==="orrery")close(live.read(uniform),3.9)
    else assert.ok(live.read(uniform)<value,name+" did not replay the same count")
    // Much later, an unrendered old event must not animate from age zero.
    const late=body(name)
    event.since=120_000
    late.update(124,frame,cam)
    if(name==="orrery")close(late.read(uniform),4)
    else assert.ok(late.read(uniform)<1e-70,name+" did not restart an old pulse")
  }
})

test("the tree does not hold its previous flash while off screen",()=>{
  const arbor=body("arbor"),cam=new THREE.Vector3(1,0,12)
  const hit={count:1,since:0,strength:.8,level:.8}
  const frame={drives:{arbor:{sample:()=>hit}}}
  arbor.update(4,frame,cam)
  close(arbor.read("uFlash"),.8)
  hit.since=120_000
  hit.level=.8*Math.exp(-480)
  arbor.update(124,frame,cam)
  assert.ok(arbor.read("uFlash")<1e-70)
})
