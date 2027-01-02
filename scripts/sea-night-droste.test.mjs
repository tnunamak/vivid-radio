import assert from "node:assert/strict"
import test from "node:test"
import {HERE, THREE, make, paper, worldOf} from "./night/made.mjs"

test("the wood keeps drawing her in, and the returned picture begins again", async () => {
  const {foretold}=await worldOf(HERE,"stage-guest"), world=make(await worldOf(HERE,"droste"),paper(),{seed:17,width:412,height:892}).world
  const sheets=world.scene.children.filter(o=>o.material?.uniforms?.uLev), u=sheets[0].material.uniforms, snow=world.scene.children.find(o=>o.renderOrder===10)
  const moments=new Map(), release=37.5, targets=[-24,-14,-7,-3,0,1,2,5,8,12,13,16,17,17.5,18,19,20,24], eye=new THREE.PerspectiveCamera(50,412/892,.1,480), she=new THREE.Vector3(0,4.5,29), here=world.place.gate
  const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
  const frame=world.scene.children.find(o=>o.renderOrder===.1), corner=new THREE.Vector3(), frameExtent=()=>{
    if(!frame.visible)return null
    const p=frame.geometry.attributes.position, box=[Infinity,Infinity,-Infinity,-Infinity]
    for(let i=0;i<p.count;i++){corner.fromBufferAttribute(p,i).project(eye);box[0]=Math.min(box[0],corner.x);box[1]=Math.min(box[1],corner.y);box[2]=Math.max(box[2],corner.x);box[3]=Math.max(box[3],corner.y)}
    return box
  }, extent=(o)=>{
    const k=o.material.uniforms,M=k.uMiddle.value,R=k.uRight.value,U=k.uUp.value; let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {corner.set(M.x+a*R.x+b*U.x,M.y+a*R.y+b*U.y,0)
      if(o.scale.y>5)corner.multiply(o.scale).add(o.position).project(eye)
      x0=Math.min(x0,corner.x);x1=Math.max(x1,corner.x);y0=Math.min(y0,corner.y);y1=Math.max(y1,corner.y)}
    return [x0,y0,x1,y1]
  }
  for(let n=0;n<=62*60;n++){const t=n/60-release;world.step({dt:1/60,music:foretold(release,n)})
    // A new raw lens every picture, not a growing sum of its corrections.
    if(t<-10.5){const z=12+110*(1-smooth(-30,-10.5,t));eye.position.set(0,here[1],here[2]+z);eye.lookAt(0,here[1],here[2]);eye.updateMatrixWorld();world.place.see(eye,0,smooth(36,12,z),she)}
    else if(t>=17){const g=t-17;eye.position.set(3*g,5,31+6*g);eye.lookAt(0,16,24);eye.updateMatrixWorld();world.place.see(eye,1-smooth(0,7,g+.016),1-smooth(.3,6,g),she)}
    if(!targets.includes(t))continue
    const gold=sheets.filter(o=>o.visible&&o.material.uniforms.uGold.value), faces=sheets.filter(o=>o.visible&&!o.material.uniforms.uGold.value), box=gold.map(o=>({level:o.material.uniforms.uLev.value,extent:extent(o)}))
    const outline=frameExtent();moments.set(t,{outline,depth:u.uDepth.value,journey:u.uJourney.value,sway:u.uLow.value,snow:snow.visible?snow.material.uniforms.uOut.value:0,faces:faces.map(o=>o.material.uniforms.uKind.value),box})
    for(const q of box)assert.ok(q.extent.every(Number.isFinite), "a finite projected frame")
    console.log(t,JSON.stringify({outline:outline?.map(x=>+x.toFixed(2)),depth:u.uDepth.value.toFixed(3),journey:u.uJourney.value.toFixed(3),sway:u.uLow.value.toFixed(3),snow:snow.visible?snow.material.uniforms.uOut.value.toFixed(3):0,faces:faces.map(o=>o.material.uniforms.uKind.value),box:box.map(q=>[q.level,...q.extent.map(x=>+x.toFixed(2))])}))
  }
  const wide=(t,level)=>{const box=moments.get(t).box.find(q=>q.level===level).extent;return box[2]-box[0]}
  assert.ok(wide(0,1)>wide(-7,1)*1.35,"the wood's frame grows by more than a third before the fall")
  assert.ok(moments.get(0).journey>.6&&moments.get(1).journey>.6,"the walker does not jump back at the release")
  assert.ok(wide(16,5)>wide(8,5)*1.25,"the picture in the green room begins again")
  assert.ok(moments.get(16).snow>.5&&moments.get(24).snow===0,"the snow comes out and melts")
  assert.ok(moments.get(24).outline.every(x=>Math.abs(x)<1),"the exterior frame is whole on this portrait lens");
  assert.deepEqual(moments.get(24).faces,[1,2],"the wood and just one painted room remain")
  let triangles=0;for(const o of world.scene.children)if(o.geometry)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  assert.ok(triangles<=120000,triangles.toString());console.log("triangles",triangles)
  world.dispose()
})
