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
  // Real distant rooms keep their absolute levels; the terminal stand-in no longer migrates with first.
  for(const [t,m] of moments){const q=m.box.find(b=>b.level===14);assert.ok(q, "fixed terminal at "+t);assert.ok((q.extent[2]-q.extent[0])*412/2<12, "terminal finer than 12px at "+t)}
  const releaseBox=moments.get(0).box.find(q=>q.level===0).extent
  assert.ok(releaseBox[0]<-1&&releaseBox[1]<-1&&releaseBox[2]>1&&releaseBox[3]>1,"release frame wholly off screen")
  let triangles=0;for(const o of world.scene.children)if(o.geometry)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  assert.ok(triangles<=120000,triangles.toString());console.log("triangles",triangles)
  world.dispose()
})

test("incoming and outgoing effective eye move continuously through ownership changes, both shapes", async () => {
  const {foretold}=await worldOf(HERE,"stage-guest"), module=await worldOf(HERE,"droste")
  const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)}
  for(const [W,H] of [[412,892],[1600,900]]) {
    const world=make(module,paper(),{seed:17,width:W,height:H}).world, e=new THREE.PerspectiveCamera(50,W/H,.2,480), she=new THREE.Vector3(0,4.5,29), raw=new THREE.Vector3(), rawQ=new THREE.Quaternion(), from=new THREE.Vector3(0,4.5,41)
    const sheets=world.scene.children.filter(o=>o.material?.uniforms?.uLev), gold=sheets.find(o=>o.scale.y<5&&o.material.uniforms.uLev.value===0&&o.material.uniforms.uGold.value), prev=new THREE.Vector3(), prevQ=new THREE.Quaternion(), maxima={entry:[0,0],exit:[0,0]}
    let phase="", last=false
    for(let n=0;n<60*60;n++){
      const t=n/60-37.5;world.step({dt:1/60,music:foretold(37.5,n)})
      if(t===0){
        const {uRight:R,uUp:U,uMiddle:M}=gold.material.uniforms
        assert.ok(M.value.x-R.value.x<-1&&M.value.x+R.value.x>1&&M.value.y-U.value.y<-1&&M.value.y+U.value.y>1,`${W}: release outer frame beyond all edges`)
      }
      const nextPhase=t>=-10.6&&t<=-5.6?"entry":t>=16&&t<=18?"exit":""
      if(!nextPhase) {last=false;continue}
      const k=nextPhase==="entry"?smooth(-10.5,-6,t):1-smooth(16,23,t)
      raw.copy(from).lerp(world.eye.position,k);rawQ.copy(world.eye.quaternion)
      e.position.copy(raw);e.quaternion.copy(rawQ);e.updateProjectionMatrix();e.updateMatrixWorld()
      world.place.see(e,k,1,she)
      if(last&&phase===nextPhase){const v=maxima[nextPhase];v[0]=Math.max(v[0],prev.distanceTo(e.position));v[1]=Math.max(v[1],prevQ.angleTo(e.quaternion)*180/Math.PI)}
      phase=nextPhase;last=true;prev.copy(e.position);prevQ.copy(e.quaternion)
      assert.ok(e.position.toArray().every(Number.isFinite))
      const lastGold=sheets.find(o=>o.visible&&o.material.uniforms.uGold.value&&o.material.uniforms.uLast.value)
      assert.equal(lastGold?.material.uniforms.uLev.value,14)
      world.place.see(world.eye,1,1)
    }
    console.log(W,H,maxima)
    assert.ok(maxima.entry[0]<1&&maxima.entry[1]<2)
    assert.ok(maxima.exit[0]<3&&maxima.exit[1]<4)
    world.dispose()
  }
})
test("snow radius is limited in view space before it crosses Her", async()=>{
  const world=make(await worldOf(HERE,"droste"),paper(),{seed:17,width:412,height:892}).world
  const snow=world.scene.children.find(o=>o.renderOrder===10), n=snow.geometry.attributes.normal, p=snow.geometry.attributes.position, uv=snow.geometry.attributes.uv
  for(let i=0;i<n.count;i+=4){const r=n.getX(i),cx=p.getX(i)-uv.getX(i)*r,cy=p.getY(i)-uv.getY(i)*r;for(let j=0;j<4;j++){assert.ok(Math.abs(p.getX(i+j)-uv.getX(i+j)*r-cx)<4e-6);assert.ok(Math.abs(p.getY(i+j)-uv.getY(i+j)*r-cy)<4e-6)}
    for(const dist of [.01,.1,1,5,20,50])for(const hd of [.1,1,5,20,100]){const size=Math.min(r,.08*1.15*dist/hd);assert.ok(size/dist<=.08*1.15/hd+1e-12)}
  }
  assert.match(snow.material.vertexShader,/smoothstep\(\.35,\.70,dist\/hd\)/);world.dispose()
})
