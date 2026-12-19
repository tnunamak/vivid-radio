import test from "node:test"
import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {readFileSync} from "node:fs"
import vm from "node:vm"
import * as T from "three"
import {blank,LEGACY,play} from "../../runtime/world/core/patch.mjs"

const newRuntime=()=>{
  const w={};w.window=w
  for(const file of ["section-timeline","travelling-light","weather","orrery","palace","pollinator","arbor","cetacean","shoal","flock","bloom",
    "anemone","migration","choir","crossing","pilot","voyage","swimmers","jellyfish","chase"])
    vm.runInNewContext(readFileSync("public/"+file+".js","utf8"),w)
  return w
}
const V=T.Vector3, dt=1/60
const vec=x=>x.toArray()
const float=x=>Number.isFinite(x)?x:String(x)
function bytes(scene){
  const uniforms=scene.children.find(x=>x.material?.uniforms?.score).material.uniforms
  const growth=scene.children.find(x=>x.geometry?.attributes.life).geometry.attributes.life.array
  const flock=scene.children.find(x=>x.geometry?.attributes.spine).geometry.attributes
  const flockBanks=[...flock.spine.array,...flock.course.array]
  const spatial=[...growth,...flockBanks,...uniforms.fronts.value.flatMap(vec)]
  return [uniforms.voice.value,uniforms.air.value,
    vec(uniforms.rhythm.value),[...uniforms.score.value.image.data],spatial]
}
function rig(w){
  const sea=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.1,240),jellyScene=new T.Scene()
  camera.position.z=12
  const voyage=w.createVoyage(T,sea), body=w.createSwimmers(2)
  body.spawn(0,{x:0,y:0,z:0},.8)
  body.spawn(1,{x:.5,y:0,z:0},.36)
  const make=w.createJellyfish(T,jellyScene,new V(0,1,0),w.createTrail)
  const jelly=make(.7,0xffa311,0x0effee)
  const chaseCamera=new T.PerspectiveCamera(58,1,.1,240)
  const chase=w.createChase(T,chaseCamera,()=>{})
  const flowers=w.createBloomField(T), flowerScene=new T.Scene()
  const anemone=w.makeAnemones(T,flowerScene), visitor=new V(4,5,6)
  const choirScene=new T.Scene(), choir=w.makeChoir(T,choirScene)
  const choirBands=choirScene.getObjectByName("resonators").material.uniforms.bands.value
  const event={center:new V(),axis:new V(1,0,0),variation:.5,radius:16,strength:.8,attack:.8,
    age:0,gather:.5,release:.2,brilliance:.15}
  voyage.pilot.aim=camera.quaternion
  return {sea,camera,voyage,body,jelly,chase,flowers,anemone,flowerScene,visitor,choir,choirBands,event}
}

test("surviving Sea drives replay the pinned 13-second legacy trace through seek and song change",()=>{
  const w=newRuntime(), r=rig(w), run=play(LEGACY), drives=blank()
  const hashes=Object.fromEntries(["sea","bloom","swimmers","jellyfish","chase","choir"].map(k=>[k,createHash("sha256")]))
  function take(name,snapshot){hashes[name].update(JSON.stringify(snapshot)+"\n")}
  for(let i=0;i<780;i++){
    const t=i*dt, seek=i===239, changed=i===487, reset=i===0||seek||changed
    const time=i<239?t:i<487?51+(i-239)*dt:(i-487)*dt, track=i<487?"a":"b"
    const beat=i%31===1, kick=beat?.93:(i%11)/19
    const bass=(i%29)/33,mid=(i%17)/23,air=(i%13)/16, energy=(i%31)/33,pulse=(i%19)/20
    const frame={time,track,reset,playing:true,beat,kick,bass,mid,air,energy,pulse,count:i,
      accent:i%137===0&&!beat?undefined:(i%23)/24,drop:i===637,snare:(i%5)/5,swell:(i%13)/13,
      level:(i%41)/43,reduced:i%15===4,relay:i===637||(beat&&kick>.78),relayCount:i}
    run(null,frame,dt,drives)
    // Rendering gets only named drives; no raw bands or hits are available.
    const m={playing:true,reset,recording:track,drives}
    const step=i===239?0:dt
    r.voyage.update(t,step,r.camera,m,-10,false,2)
    const u=bytes(r.sea)
    take("sea",[vec(r.voyage.origin),vec(r.voyage.velocity),r.voyage.glide,r.voyage.pilot.contact,...u])
    r.flowers.update(r.voyage.origin,r.visitor,r.visitor,m,step,()=>.08)
    r.anemone(t,m,2,r.flowers.sites)
    take("bloom",[r.flowerScene.children[0].material.uniforms.voice.value,
      r.flowers.sites.map(s=>[s.visible,float(s.x),s.y,s.z,s.open,s.nectar,s.answer,s.visits,vec(s.position)])])
    r.body.prepare(0,r.voyage.origin,step)
    r.body.step(r.voyage.origin,r.voyage.velocity,t,step,m,w.jellyStroke)
    const b=r.body.body(0),pose={...b,drag:new V(),age:b.age,glow:b.glow}
    take("swimmers",r.body.snapshot())
    const light={pressure:.24,ripple:.48,reduced:i%15===4,ready:i%17===5,main:true,
      pitch:.6}
    r.jelly.animate(t,step,pose,m,light)
    const ju=r.jelly.bell.material.uniforms
    take("jellyfish",[vec(r.jelly.bell.scale),ju.uLevel.value,vec(ju.uSong.value),vec(ju.uPercussion.value)])
    r.chase.update({dt:step,t,reduced:i%15===4,first:i===0,free:i%75>60,steering:false,
      turning:false,subject:i%29>25?"whale":null,position:r.voyage.origin,size:.7,
      velocity:r.voyage.velocity,sight:{point:r.visitor,weight:.34},turn:r.voyage.glide*.32,music:m,
      look:{yaw:.05,pitch:.1,panX:.18,panY:.2,camDist:9}})
    take("chase",r.chase.snapshot())
    r.event.age=t%5
    r.choir(m,2,r.event,1,1)
    take("choir",vec(r.choirBands))
  }
  // Pinned before the conversion (a134d15f). The baseline omits only the
  // discarded flash channels and takes the camera at neutral pitch. The Sea
  // projection omits the two dead uniform slots, using the original
  // 0f5c734 frames to pin every retained number without rounding.
  const result=Object.fromEntries(Object.entries(hashes).map(([k,h])=>[k,h.digest("hex")]))
  assert.deepEqual(result,{
    sea:"6cd49771a08b79495d3edd84fc7fa2392eaa9f14424b19c9f8e766a2f05c8599",
    bloom:"99208d403963479d266be5c871f6df7989aa0a1ad00c7df9a3db68fe4f450f98",
    swimmers:"2fd15e69108c4d84efc37e693c7121df4e84c0c5ad5de1a73ffa689fa1f5b3d1",
    jellyfish:"ff208dc1f335eea6eb0b32b0eeda9994a8d133469187ecc70fa21a511c18bb76",
    chase:"49a7e524ec67f5062707954a1d5b26570d18d5f8bd9f1a30a0f5588f94899b35",
    choir:"4eb33d848cddf31e0f68ab039efa43abe4e27421c9e664949306d62283eb9c7e"
  })
})
