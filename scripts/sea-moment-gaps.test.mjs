import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {createMoment} from "../public/sea/moment.js"
function brief({hole=false,taken=false,broken=false,quiet=false}={}){
  const camera=new THREE.PerspectiveCamera(50,.55),water={glsl:"",uniforms:{},clear:()=>50},moment=createMoment({THREE,camera,seed:5,water}),lead={position:new THREE.Vector3(),velocity:new THREE.Vector3(),forward:new THREE.Vector3(0,0,-1)},fired=[]
  camera.position.set(0,2,18)
  try {
    for(let n=0;n<=126;n++){const go=n===126,gather=quiet||go||hole&&n===70?0:broken&&n===70?NaN:Math.min(1,n/126+.05),release=!quiet&&go?.7:0;if(moment.hear({gather,release,beat:false,hitKick:0},1/60,!(taken&&go),lead))fired.push(n)}
    moment.show(lead,1/60)
    return {fired,count:water.moment.count,form:water.moment.form,finite:Number.isFinite(camera.position.x)&&Number.isFinite(camera.quaternion.w)&&Number.isFinite(camera.fov)}
  }finally{moment.dispose()}
}
test("one missing score row does not lose a real release; silence stays silent",()=>{
  for(const opts of [{hole:true},{broken:true}]){const r=brief(opts);assert.deepEqual(r.fired,[126]);assert.equal(r.count,1);assert.ok(r.finite)}
  assert.deepEqual(brief({quiet:true}).fired,[])
})
test("a moment does not claim the lens on the step another scene takes it",()=>{
  const r=brief({taken:true});assert.deepEqual(r.fired,[]);assert.equal(r.count,0);assert.equal(r.form,null)
})
