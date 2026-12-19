import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import vm from "node:vm"
import * as T from "three"

const w=vm.createContext({})
w.window=w
for(const name of ["shoal","jellyfish","anemone","travelling-light","cetacean"])vm.runInContext(readFileSync("public/"+name+".js","utf8"),w)
vm.runInContext(readFileSync(new URL("../../public/contact-light.js",import.meta.url),"utf8"),w)

function rig(){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,.52,.2,220)
  camera.position.set(0,0,10)
  camera.updateMatrixWorld()
  const sun=new T.Vector3(1,0,0)
  const make=w.createJellyfish(T,scene,sun,w.createTrail)
  const swimmers=[1,.75].map((size,i)=>{
    const j=make(size,i?0x40ccff:0xff9955,0xff8866,7,!i)
    return {j,swim:{active:true,radius:size}}
  })
  const [source,receiver]=swimmers.map(b=>b.j)
  receiver.group.position.set(-3,0,0)
  const params={camera,swimmers,focus:source.group,landmarks:[],lights:{lamps:[],hues:[]},dt:1/60,reduced:false,schoolFocus:0}
  const contact=w.createContactLight(T,scene)
  return {scene,camera,sun,source,receiver,params,contact,update:()=>contact.update(params)}
}
function compile(material){
  const {uniforms,vertexShader,fragmentShader}=material
  const shader={uniforms,vertexShader,fragmentShader}
  material.onBeforeCompile(shader,{})
  return shader
}
const optics=j=>compile(j.bell.material).uniforms
const power=j=>optics(j).uContactTint?.value.w??0

test("only the downstream bell catches a shadow, and the next pose decides it",()=>{
  const {source,receiver,sun,params,update}=rig()
  update()
  assert.ok(power(receiver)>.5)
  assert.equal(power(source),0)
  sun.negate()
  update()
  assert.equal(power(receiver),0)
  assert.ok(power(source)>.4)
  receiver.group.position.y=5
  update()
  assert.equal(power(source),0)
  assert.equal(power(receiver),0)
  receiver.group.position.y=0
  params.swimmers[1].swim.active=false
  update()
  assert.equal(power(source),0)
})

test("a visible foreground bell transmits only onto the farther surface",()=>{
  const {source,receiver,params,update}=rig()
  receiver.group.position.set(0,0,-3)
  update()
  assert.ok(power(receiver)>.5)
  assert.equal(power(source),0)
  receiver.group.position.z=3
  update()
  assert.equal(power(receiver),0)
  assert.ok(power(source)>.4)
  receiver.group.position.z=9.6
  update()
  assert.equal(power(source),0,"the camera entered the nearer bell")
  receiver.group.position.z=11
  update()
  assert.equal(power(source),0)
  receiver.group.position.z=3
  receiver.fade(0)
  update()
  assert.equal(power(source),0,"a dissolved body cannot occlude the guide")
  receiver.fade(1)
  receiver.bell.material.visible=false
  update()
  assert.equal(power(source),0)
  receiver.bell.material.visible=true
  update()
  assert.ok(power(source)>.4)
  params.reduced=true
  update()
  assert.equal(power(source),0)
})

test("a light must be live, beyond the crossing and in the path",()=>{
  const {source,receiver,sun,params,update}=rig()
  sun.set(0,0,0)
  const lamp=new T.Vector4(5,0,0,1)
  params.lights={lamps:[lamp],hues:[new T.Vector3(1,.35,.12)]}
  update()
  assert.ok(power(receiver)>.5)
  lamp.w=0
  update()
  assert.equal(power(receiver),0)
  lamp.set(-1.5,0,0,1)
  update()
  assert.equal(power(receiver),0)
  assert.equal(power(source),0)
  lamp.set(0,6,0,1)
  update()
  assert.equal(power(receiver),0)
})

test("contact never owns the camera, mesh, alpha, depth, or the relay's light",()=>{
  const {source,receiver,scene,camera,params,update}=rig()
  const objects=[...scene.children], pose=camera.matrixWorld.clone()
  const m=receiver.bell.material, uniforms=m.uniforms, tint=uniforms.uTint.value.clone()
  const untouched=()=>[m.depthTest,m.depthWrite,m.transparent,m.blending,m.opacity,receiver.bell.renderOrder,uniforms.visibility.value]
  const before=untouched()
  update()
  const full=power(receiver)
  params.schoolFocus=1
  uniforms.uCarry.value=.99
  update()
  assert.ok(power(receiver)<full*.4)
  assert.equal(m.uniforms,uniforms)
  assert.equal(uniforms.uCarry.value,.99)
  assert.deepEqual(uniforms.uTint.value,tint)
  assert.deepEqual(untouched(),before)
  assert.equal(receiver.bell.material,m)
  assert.deepEqual(scene.children,objects)
  assert.deepEqual(camera.matrixWorld,pose)
  assert.equal(power(source),0)
})

test("retirement, a recycled rig and disposal leave no previous occupant's light",()=>{
  const {source,receiver,params,update,contact}=rig()
  const a=source.bell.material,b=receiver.bell.material
  const original=[a.onBeforeCompile,b.onBeforeCompile,b.customProgramCacheKey()]
  const shared=compile(b)
  update()
  const live=optics(receiver)
  assert.ok(live.uContactTint.value.w>.5)
  const version=b.version, initial=live.uContactTint.value.clone()
  params.swimmers[0].swim.active=false
  update()
  assert.equal(live.uContactTint.value.w,0)
  params.swimmers[0].swim.active=true
  source.group.position.y=8
  update()
  assert.equal(live.uContactTint.value.w,0)
  source.group.position.y=0
  source.tint(0x11ddff,.1)
  update()
  assert.ok(live.uContactTint.value.w>.5)
  assert.notDeepEqual(live.uContactTint.value,initial,"a new occupant casts its own colour")
  assert.equal(b.version,version,"motion must not recompile a material")
  let disposed=0
  a.addEventListener("dispose",()=>disposed++)
  b.dispose()
  assert.equal(b.onBeforeCompile,original[1])
  assert.equal(live.uContactTint.value.w,0)
  contact.dispose()
  contact.dispose()
  assert.equal(disposed,0,"the host still owns its material")
  assert.deepEqual([a.onBeforeCompile,b.onBeforeCompile,b.customProgramCacheKey()],original)
  assert.deepEqual(compile(b),shared)
})

function wall(params,scene){
  const node=new T.Group(), uniforms={exposure:{value:1}}
  const material=new T.ShaderMaterial({uniforms,
    vertexShader:"void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"void main(){gl_FragColor=vec4(.27,.45,.82,.9);}"})
  const wall=new T.Mesh(new T.PlaneGeometry(6,4),material)
  const glow=new T.Mesh(wall.geometry,new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending}))
  node.add(wall,glow)
  node.position.set(-3,0,0)
  node.rotation.y=Math.PI/2
  scene.add(node)
  const landmark={node,radius:4,active:true,exposure:uniforms.exposure}
  params.landmarks.push(landmark)
  return {material,glow,landmark}
}

// Project a physical point as the vertex shader does. Unlike projecting to
// normalised device coordinates, this retains clip.w through the inverse.
function inBell(world,camera,fromClip){
  return new T.Vector4(...world.toArray(),1).applyMatrix4(camera.matrixWorldInverse)
    .applyMatrix4(camera.projectionMatrix).applyMatrix4(fromClip)
}
function close(actual,expected){
  assert.ok(actual.clone().sub(expected).length()<1e-8,"contact slid off its surface")
}

test("a turn moves the footprint with the actual bell, an orbit holds it on the same stone",()=>{
  const {params,scene,source,update,camera}=rig()
  const {material}=wall(params,scene)
  const point=new T.Vector3(-3,.28,.12)
  update()
  const u=compile(material).uniforms
  const frame=u.uContactFromClip.value, start=frame.clone()
  const atRest=inBell(point,camera,frame)
  close(atRest,new T.Vector4(-3,.28/.78,.12,1))
  camera.position.set(7,2,4)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  update()
  close(inBell(point,camera,frame),atRest)
  assert.throws(()=>close(inBell(point,camera,start),atRest),/slid off/,"stale camera matrix")
  source.group.rotation.z=Math.PI/2
  source.group.position.y=.16
  update()
  close(inBell(point,camera,frame),new T.Vector4(.12,3/.78,.12,1))
  const sun=u.uContactSun.value
  assert.ok(Math.abs(sun.y+1)<1e-9)
  assert.ok(Math.abs(sun.x)<1e-9)
  const before=frame.clone()
  params.dt=0
  update()
  assert.deepEqual(frame,before,"a held pose has no independent clock")
  source.animate(1,1/60,{phase:.45+Math.PI*2*.28,amp:1,age:5,glow:0,vx:0,vy:0,vz:0},
    {drives:{}},{pressure:0,ripple:0,main:true,reduced:false})
  update()
  assert.ok(inBell(point,camera,frame).z>inBell(point,camera,before).z,"stroke narrows the contact")
  assert.throws(()=>close(inBell(point,camera,frame),atRest),/slid off/,"frozen pose")
})

test("only the stone surface receives light, keeping its coverage and the shared glow intact",()=>{
  const {params,scene,source,update,contact}=rig()
  const {material,glow,landmark}=wall(params,scene)
  const base=compile(material), corona=compile(glow.material)
  update()
  const shader=compile(material), tint=shader.uniforms.uContactTint.value
  assert.ok(tint.w>.8)
  assert.deepEqual(compile(glow.material),corona)
  assert.equal(material.uniforms,glow.material.uniforms)
  assert.equal(shader.uniforms.exposure,material.uniforms.exposure)
  assert.match(shader.vertexShader,/contactVertex\(\);[\s\S]*uContactFromClip\*gl_Position/)
  assert.match(shader.fragmentShader,/contactShade\(\);[\s\S]*gl_FragColor\.rgb=/)
  assert.doesNotMatch(shader.fragmentShader,/gl_FragDepth|gl_FragColor\.a\s*=|vec2 cast\b/)
  const full=tint.w
  landmark.exposure.value=.25
  update()
  assert.equal(tint.w,full*.25)
  landmark.node.position.x=-90
  update()
  assert.equal(tint.w,0)
  landmark.node.position.x=-3
  landmark.active=false
  update()
  assert.equal(tint.w,0)
  landmark.active=true
  source.group.visible=false
  update()
  assert.equal(tint.w,0)
  contact.dispose()
  assert.deepEqual(compile(material),base)
})

test("the budget stays at one projector per surface and no extra draws at full school size",()=>{
  const {update,scene,params,sun,source,contact}=rig()
  const make=w.createJellyfish(T,scene,sun,w.createTrail)
  for(let i=2;i<34;i++){
    const j=make(.36,0x86ccaa,0xcc8844,3)
    j.group.position.set(Math.cos(i*2.4)*3,Math.sin(i*2.4)*3,-i*.15)
    params.swimmers.push({j,swim:{active:true,radius:.36}})
  }
  const before=[]
  scene.traverse(o=>before.push([o,o.geometry,o.material]))
  update()
  const versions=before.map(([,,mat])=>mat?.version)
  const u=optics(source)
  for(let i=0;i<20;i++){
    params.swimmers[2].j.group.rotation.z=i*.15
    params.dt=i%2?1/15:1/120
    update()
  }
  const after=[]
  scene.traverse(o=>after.push([o,o.geometry,o.material]))
  assert.deepEqual(after,before)
  assert.deepEqual(before.map(([,,mat])=>mat?.version),versions)
  assert.equal(optics(source).uContactFromClip,u.uContactFromClip)
  assert.equal(u.uContactFromClip.value.isMatrix4,true)
  assert.equal(compile(source.bell.material).fragmentShader.match(/void contactShade\(/g)?.length,1)
  contact.dispose()
  update()
  assert.equal(optics(source).uContactTint,undefined)
})

test("a brush reaches the moving petals without changing the colony or the pass lane",()=>{
  const {scene,camera,source,params,update,contact}=rig()
  // The field is built after the contact pass. It draws many colonies
  // from one mesh, each with its own folded petals in the vertex shader.
  const focus={value:0},grow=w.makeAnemones(T,scene,focus)
  const mesh=scene.getObjectByName("windflowers"), mat=mesh.material
  const colony={visible:true,size:1.6,position:new T.Vector3(-3,0,0),
    gene:.27,open:.71,answer:.6,nectar:.8,bud:new T.Vector3(.4,0,0),petals:9}
  grow(1,{playing:true},2,[colony])
  const geo=mesh.geometry,place=geo.attributes.place,base=compile(mat)
  const initial=place.array.slice(),instances=geo.instanceCount
  update()
  const shader=compile(mat),u=shader.uniforms
  const full=u.uContactTint?.value.w
  assert.ok(full>.8,"the approaching bell can shade the petal")
  assert.equal(u.schoolFocus,focus)
  assert.ok(shader.vertexShader.includes(base.vertexShader.replace("void main()","void contactVertex()")))
  assert.ok(shader.fragmentShader.includes(base.fragmentShader.replace("void main()","void contactShade()")))
  assert.deepEqual(place.array,initial)
  assert.equal(mesh.geometry,geo)
  assert.equal(geo.instanceCount,instances)
  // At the mouth of the flower the folded point equals its instance centre.
  const mouth=()=>inBell(new T.Vector3().fromBufferAttribute(place,0),camera,u.uContactFromClip.value)
  close(mouth(),new T.Vector4(-3,0,0,1))
  source.group.position.y=.78
  params.schoolFocus=focus.value=1
  update()
  close(mouth(),new T.Vector4(-3,-1,0,1))
  assert.ok(u.uContactTint.value.w<full*.4)
  grow(2,{playing:true},2,[])
  update()
  assert.equal(u.uContactTint.value.w,0)
  contact.dispose()
  assert.deepEqual(compile(mat),base)
})

test("the visitor can cross the sun without its dust cloud swallowing the guide",()=>{
  const {scene,source,receiver,params,camera,sun,update}=rig()
  const node=new T.Group()
  scene.add(node)
  const swim=w.makeCetacean(T,node,81)
  const rigGroup=node.children[0],skin=rigGroup.children[0]
  const guest={node,radius:19,active:true,exposure:{value:1},hue:new T.Vector3(.09,.55,1),rider:{id:"whale"}}
  params.landmarks.push(guest)
  params.swimmers[1].swim.active=false
  node.position.set(0,4,0)
  node.scale.setScalar(.5)
  sun.set(0,1,0)
  swim(0,{drives:{}},new T.Vector3(0,0,18),1)
  const position=skin.geometry.attributes.position, read=position.getX
  let samples=0
  position.getX=function(i){samples++;return read.call(this,i)}
  update()
  assert.ok(samples>0&&samples<=513,"fit once at bounded cost, even on a dense skin")
  const measured=samples
  update()
  assert.equal(samples,measured)
  delete position.getX
  const u=optics(source)
  const hitsSkin=()=>new T.Raycaster(source.group.position,sun).intersectObject(skin,false).length>0
  assert.ok(hitsSkin())
  assert.ok(power(source)>.45,"the moving torso intersects the light")
  const eye=u.uContactEye.value
  assert.equal(eye.lengthSq(),0,"a distant silhouette never paints the receiver via the eye ray")
  const frame=u.uContactFromClip.value
  const point=new T.Vector3(2,1,0)
  const atRest=inBell(skin.localToWorld(point.clone()),camera,frame)
  rigGroup.rotation.x+=.35
  update()
  close(inBell(skin.localToWorld(point.clone()),camera,frame),atRest)
  node.position.x=8
  update()
  assert.equal(hitsSkin(),false)
  assert.equal(power(source),0,"the dust radius is wider than the actual animal")
  node.position.set(0,-4,0)
  update()
  assert.equal(hitsSkin(),false)
  assert.equal(power(source),0,"the animal is below the receiver")
  sun.negate()
  update()
  assert.ok(hitsSkin())
  assert.ok(power(source)>.4)
  params.schoolFocus=1
  update()
  assert.equal(power(source),0)
  params.schoolFocus=0
  skin.visible=false
  update()
  assert.equal(power(source),0)
  skin.visible=true
  skin.material.visible=false
  update()
  assert.equal(power(source),0)
  skin.material.visible=true
  guest.rider.id="moth"
  update()
  assert.equal(power(source),0,"do not shade across the empty space between wings")
  guest.rider.id="whale"
  node.scale.setScalar(0)
  update()
  assert.equal(power(source),0)
  node.scale.setScalar(.5)
  params.focus=receiver.group
  update()
  assert.equal(power(source),0)
})

test("the shoulder contracts before the moving lip catches up",()=>{
  const {params,scene,source,update}=rig()
  const {material}=wall(params,scene)
  const u=source.bell.material.uniforms
  // A material with separate deformations exposes the two weights it
  // actually drew. A rig with a single phase still uses jellyStroke.
  u.uStroke={value:new T.Vector2(0,0)}
  update()
  const lens=compile(material).uniforms
  const opening=lens.uContactSun.value.w
  const before=lens.uContactFromClip.value.clone()
  u.uStroke.value.x=1
  update()
  assert.notDeepEqual(lens.uContactFromClip.value,before,"the shoulder changes the width")
  assert.equal(lens.uContactSun.value.w,opening)
  const narrow=lens.uContactFromClip.value.clone()
  u.uStroke.value.y=1
  update()
  assert.deepEqual(lens.uContactFromClip.value,narrow)
  assert.ok(Math.abs(lens.uContactSun.value.w-opening-.1)<1e-8,"the hem moves with the lip")
})
