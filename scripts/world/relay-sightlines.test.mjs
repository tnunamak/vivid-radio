import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {test} from "node:test"
import {createContext,runInContext} from "node:vm"
import * as THREE from "three"
import {WebGLRenderList} from "three/src/renderers/webgl/WebGLRenderLists.js"
import * as model from "../../runtime/world/core/relay.mjs"

const code=createContext({})
code.window=code
const sheet={version:1,recording:"a".repeat(64),durationMs:7000,lifts:[],
  hits:{low:{at:[2200,4700],strength:[220,220]},mid:{at:[],strength:[]}}}
for(const name of ["travelling-light","cetacean","swimmers","shoal","jellyfish","relay-school"]){
  runInContext(readFileSync("public/"+name+".js","utf8"),code)
}

// Use the installed renderer's transparent sort, including the nearest
// Group (a bell has a nested group for the lanterns inside it).
function paint(scene,camera){
  scene.updateMatrixWorld()
  const list=new WebGLRenderList(), point=new THREE.Vector3()
  scene.traverseVisible(node=>{
    if(!node.material)return
    let ancestor=node.parent
    while(ancestor&&!ancestor.isGroup)ancestor=ancestor.parent
    const z=node.getWorldPosition(point).project(camera).z
    list.push(node,node.geometry,node.material,ancestor?.renderOrder??0,z,null)
  })
  list.sort()
  return list.transparent.map(item=>item.object)
}

function school(aspect,layout){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,aspect,.1,250)
  const giant=new THREE.Group()
  scene.add(giant)
  const swim=code.makeCetacean(THREE,giant,81)
  swim(1,{drives:{}},new THREE.Vector3(0,0,24),1)
  const make=code.createJellyfish(THREE,scene,new THREE.Vector3(0,1,0),code.createTrail)
  const animals=[1.52,1.05,.72,.58,.64,.5,.56,.44,.48,.4,.44].map((radius,i)=>({
    id:i?"school:"+(i-1):"lead",j:make(radius,0xffb079,0xff7055,6,i===0)
  }))
  const control={mode:"play",extend:true}
  const relay=code.createRelaySchool(THREE,scene,animals,model,{
    mode:()=>control.mode,layout:()=>layout,extend:()=>control.extend,attempt:()=>{}
  })
  const thread=scene.getObjectByName("living current")
  function pose(ms){
    const pass=relay.update(sheet,ms,true,false,camera)
    if(!pass)return
    pass.member.j.group.position.set(0,0,0)
    for(const [i,p] of pass.places)animals[i].j.group.position.copy(p)
    camera.position.set(0,1.45,pass.distance)
    camera.updateMatrixWorld()
    relay.draw(camera,false)
    return pass
  }
  return {scene,camera,animals,giant,thread,control,relay,pose}
}

test("a surfacing whale behind a fork cannot overpaint either receiver or the light",()=>{
  for(const aspect of [390/844,1366/768]){
    const {scene,camera,animals,giant,thread,control,relay,pose}=school(aspect)
    const baseline=paint(scene,camera)
    const skin=giant.children[0].children[0]
    const watch=animals.map(a=>a.j.group.renderOrder)
    for(const ms of [1450,2200,2300,3900,4540,4700]){
      if(ms===4540)control.extend=false
      const pass=pose(ms)
      const active=new Set([pass.member.index,...pass.places.keys()])
      if(ms>=3900)assert.equal(active.size,4,"both long options must be tested")
      const target=animals[[...pass.places.keys()].at(-1)??pass.member.index].j.group
      // Hold a real whale directly on the eye ray, behind the receiver.
      giant.position.copy(camera.position).lerp(target.position,1.7)
      const ray=new THREE.Raycaster(camera.position,target.position.clone().sub(camera.position).normalize())
      const draws=paint(scene,camera)
      const hit=ray.intersectObject(skin,false)[0]
      assert.ok(hit&&hit.distance>target.position.distanceTo(camera.position)+target.scale.x)
      const order=mesh=>draws.indexOf(mesh)
      assert.equal(draws.length,baseline.length+1,"one existing current, no extra surfaces")
      for(const [i,{j}] of animals.entries()){
        if(!active.has(i)){
          assert.equal(j.group.renderOrder,watch[i],"unoccupied swimmer "+i+" at "+ms)
          continue
        }
        assert.ok(j.bell.material.depthTest,"leave opaque depth testing intact")
        j.group.traverseVisible(part=>{
          if(!part.material) return
          assert.ok(order(part)>order(skin),"whale paints over a swimming body at "+ms)
          assert.ok(order(part)<order(thread),"light disappears into the body at "+ms)
          if(part.isInstancedMesh)assert.ok(order(part)<order(j.bell),"the gel must still filter the lanterns")
        })
      }
      assert.ok(thread.material.depthTest)
      if(ms===2200)assert.ok(relay.press("left","key",ms))
    }
    control.mode="off"
    pose(4780)
    assert.equal(thread.visible,false)
    assert.deepEqual(animals.map(a=>a.j.group.renderOrder),watch)
    for(const {j} of animals)j.group.traverse(o=>{if(o.isGroup)assert.equal(o.renderOrder,0)})
    const restored=paint(scene,camera)
    assert.ok(restored.indexOf(skin)>restored.indexOf(animals[0].j.bell))
  }
})

test("joining halfway through a fork gives a distant juvenile its real receiving place on the first display",()=>{
  for(const [width,height] of [[390,844],[1366,768]]){
    const {camera,animals,relay}=school(width/height,"shoal-10")
    const sim=code.createSwimmers(animals.length,0)
    const origin=new THREE.Vector3(),velocity=new THREE.Vector3(),dt=1/60
    const near=animals[9].j.group
    near.position.set(-6,3,-16)
    animals[1].j.group.position.set(4,4,-3)
    for(const [i,{j}] of animals.entries())sim.spawn(i,j.group.position,j.group.scale.x)
    camera.position.set(0,1.45,14.5*Math.max(1,.62/camera.aspect))
    camera.updateMatrixWorld()
    // An overloaded display can advance at most four physics steps. A
    // deferred entry used to leave the first Near as small as 16 pixels.
    const show=ms=>{
      for(let tick=3;tick>=0;tick--){
        const t=Math.round(ms-tick*1000/60)
        const pass=relay.update(sheet,t,true,false,camera)
        sim.prepare(pass.member.index,origin,dt)
        sim.step(origin,velocity,t/1000,dt,{},()=>0,false,null,pass.places)
        for(const [i,{j}] of animals.entries())j.group.position.copy(sim.body(i))
      }
      relay.draw(camera,false)
      const depth=camera.position.z-near.position.z
      return near.scale.x*camera.projectionMatrix.elements[5]*height/depth
    }
    const early=show(1640)
    assert.equal(relay.visible()?.left.to,animals[9].id)
    const now=show(2200)
    assert.ok(early>=28&&now>=28,JSON.stringify({width,early,now}))
    assert.equal(relay.visible()?.left.to,animals[9].id)
    assert.equal(near.scale.x,.40,"never enlarge the juvenile to make this pass")
    const gather=relay.update(sheet,3150,true,false,camera)
    assert.ok(gather.places.size>=2)
    for(const p of gather.places.values())assert.equal(p.still,false,"later receivers swim into place")
  }
})
