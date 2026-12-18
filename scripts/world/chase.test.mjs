import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {runInNewContext} from "node:vm"
import * as THREE from "three"

const createLook=runInNewContext(readFileSync("public/look.js","utf8")+";createLook")
const createChase=runInNewContext(readFileSync("public/chase.js","utf8")+";createChase")
const V=THREE.Vector3
function rig(){
  const camera=new THREE.PerspectiveCamera(58,16/9,.1,240)
  const look=createLook(), chase=createChase(THREE,camera,()=>{})
  return {camera,look,chase}
}
function step({look,chase,camera},i){
  const dt=1/60, t=i*dt, turning=i<90?1:0
  if(i===20)look.pinch(50,70,9,3)
  if(i===93)look.drag(20,-6)
  look.turn(turning,dt)
  look.coast(!!turning,false,false,dt)
  camera.updateMatrixWorld()
  chase.update({dt,t,reduced:false,first:!i,free:true,steering:true,turning,
    subject:i<115?"whale":null,position:new V(t,2,0),size:1,velocity:new V(1,0,-4),
    sight:{point:new V(),weight:0},turn:t,music:{drives:{'chase.framing':{value:.5}}},look})
  return {view:chase.snapshot(),look:look.snapshot()}
}
test("restore during a turn preserves the remaining orbit, zoom and handoff",()=>{
  const original=rig(), replay=rig()
  for(let i=0;i<180;i++){
    const expected=step(original,i)
    if(i===65){
      const saved=JSON.parse(JSON.stringify(expected))
      replay.chase.restore(saved.view)
      replay.look.restore(saved.look)
    }
    if(i>65)assert.deepEqual(step(replay,i),expected)
  }
})
test("manual input stops the return to the tour immediately",()=>{
  const look=createLook()
  look.drag(50,15)
  look.handback(true,false,1/60)
  const yaw=look.yaw
  look.handback(false,true,1/60)
  look.handback(false,false,1/60)
  assert.equal(look.yaw,yaw)
})
