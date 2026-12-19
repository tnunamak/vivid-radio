import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {runInNewContext} from "node:vm"
import * as THREE from "three"

const water={}
runInNewContext(readFileSync("public/tides.js","utf8"),{window:water})
const duration=1/60, forward=new THREE.Vector3(0,0,-4)
const a="a".repeat(64), b="b".repeat(64)
function sea(){
  const field={glide:{value:0}}
  let mesh,creation=0
  const batch=(geometry,count)=>{
    creation++
    mesh={geometry,visible:true}
    geometry.instanceCount=count
    return mesh
  }
  const update=water.createTides(THREE,batch,field)
  function step(id,seconds,{tier=2,dt=duration,reduced=false,drive=.3,playing=true}={}){
    field.glide.value=seconds
    const drives={"water.register":{value:.5,source:"movement.register"},
      "company.presence":{value:.82},"company.drive":{value:drive}}
    update({recording:id,drives,playing,reduced},dt,tier,forward,seconds*4)
    assert.equal(creation,1)
    return {form:field.tideForm.value.clone(),drift:field.tideDrift?.value.clone(),
      alpha:field.tideTint.value.w,visible:mesh.visible,banks:mesh.geometry.instanceCount}
  }
  return step
}

test("one bank persists through a song boundary and inactive display ticks, at every detail",()=>{
  const step=sea()
  for(let i=0;i<120;i++)step(a,468+i/60)
  const last=step(a,470)
  const next=step(b,470+duration)
  assert.ok(next.form.distanceTo(last.form)<.06,"the first sample must not replace the whole fold")
  assert.ok(next.alpha>.95)
  assert.deepEqual(step(b,470+duration,{dt:0}),next)
  assert.equal(step(b,471,{reduced:true}).visible,false)
  assert.deepEqual([0,1,2,3].map(tier=>step(a,472,{tier}).banks),[6,8,12,12])
  for(let i=0;i<300;i++)step(a,472+i/60,{playing:false})
  assert.equal(step(a,477,{playing:false}).visible,false)
})

test("the next recording cannot apply its winding speed to the entire journey",()=>{
  const turn=(x,period)=>x-period*Math.round(x/period)
  for(const elapsed of [2,470,3600,36000]){
    const step=sea()
    const prev=step(a,elapsed)
    const next=step(b,elapsed+duration,{drive:1})
    assert.ok(prev.drift&&next.drift,"the material needs a carried phase")
    assert.ok(Math.abs(turn(next.drift.x-prev.drift.x,200*Math.PI))<.014)
    assert.ok(Math.abs(turn(next.drift.y-prev.drift.y,2*Math.PI))<.007)
    assert.ok(Math.abs(next.drift.z-prev.drift.z)+Math.abs(next.drift.w-prev.drift.w)<.06)
    let settled
    for(let i=2;i<=360;i++)settled=step(b,elapsed+i/60,{drive:1})
    const restart=sea()(b,0)
    assert.ok(settled.form.distanceTo(restart.form)<.001)
    assert.ok(Math.abs(settled.drift.w-restart.drift.w)<.001)
  }
})

test("steady flow keeps its geometry across display rates, and recordings have different forks and winding",()=>{
  const turns=new Set(), families=new Set()
  for(let i=0;i<60;i++){
    const id=i.toString(16).padStart(64,"0"), {wind,branches}=water.currentShape(id)
    const pose=sea()(id,0)
    const lanes=Array.from({length:6},(_,n)=>(n%2)*pose.drift.z+(n%3)*pose.drift.w)
    assert.deepEqual(lanes,Array.from({length:6},(_,n)=>n%branches))
    families.add(lanes.join(","))
    turns.add(Math.sign(wind))
  }
  assert.equal(families.size,3)
  assert.equal(turns.size,2)
  const run=hz=>{
    const step=sea()
    let pose
    for(let i=0;i<=hz*20;i++)pose=step(b,i/hz,{dt:1/hz})
    return pose
  }
  const at15=run(15), at120=run(120)
  assert.ok(at15.drift.clone().sub(at120.drift).length()<1e-8)
  assert.ok(at15.form.equals(at120.form))
})
