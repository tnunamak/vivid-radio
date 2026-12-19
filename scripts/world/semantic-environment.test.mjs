import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"
import {blank,LEGACY,play} from "../../runtime/world/core/patch.mjs"

const window={}
window.window=window
const context=vm.createContext(window)
for(const module of ["section-timeline","travelling-light","weather","pilot","orchard-tree","orchard-life","orchard-sky","orchard","flock","migration",
  "palace","orrery","arbor","cetacean","pollinator"])
  vm.runInContext(readFileSync(`public/${module}.js`,"utf8"),context)
const factories={palace:window.makePalace,orrery:window.makeOrrery,arbor:window.makeArbor,
  cetacean:window.makeCetacean,pollinator:window.makePollinator}
const dt=1/60
const frame=i=>({track:i<600?"first":"second",time:i<240?i*dt:i<600?40+(i-240)*dt:(i-600)*dt,
  reset:[0,240,600].includes(i),playing:true,count:i,beat:i%24===0||i===600,
  bass:(i%71)/72,mid:(i%51)/52,air:(i%67)/68,energy:(i%83)/84,kick:(i%43)/44,pulse:(i%44)/44,accent:.18})
const noRaw=drives=>new Proxy({drives},{
  get(target,key){assert.ok(["drives","time","reset","reduced","playing"].includes(key),`raw renderer input ${String(key)}`);return target[key]}
})

function body(factory) {
  const root=new THREE.Group(),update=factory(THREE,root,17)
  return {update,values(){
    const uniforms={}
    root.traverse(o=>{
      for(const key of ["uBass","uMid","uAir","uEnergy"]){
        if(o.material?.uniforms?.[key])uniforms[key]=o.material.uniforms[key].value
      }
    })
    return ["uBass","uMid","uAir","uEnergy"].map(key=>uniforms[key])
  }}
}

test("five landmarks keep their live band inputs over sparse visits, seek and song change",()=>{
  const shapes=Object.entries(factories).map(([name,factory])=>[name,body(factory)])
  const read=play(LEGACY),drives=blank(),eye=new THREE.Vector3(1,4,12)
  for(let i=0;i<=840;i++){
    const m=frame(i)
    read(null,m,dt,drives)
    for(const [n,[name,rig]] of shapes.entries()){
      if((n+i)%43<5)continue
      rig.update(i*dt,noRaw(drives),eye)
      assert.deepEqual(rig.values(),[m.bass,m.mid,m.air,m.energy],`${name}, tick ${i}`)
    }
  }
  // A changed row changes only its named input; no raw measurement follows it.
  const changed=play(LEGACY.map(row=>row.drive==="palace.turbulence"?{...row,from:["live.air"]}:row))
  const m=frame(89)
  const changedDrives=blank()
  changed(null,m,dt,changedDrives)
  const [,[,other]]=shapes
  shapes[0][1].update(20,noRaw(changedDrives),eye)
  other.update(20,noRaw(changedDrives),eye)
  assert.notEqual(m.bass,m.air)
  assert.deepEqual(shapes[0][1].values(),[m.air,m.mid,m.air,m.energy])
  assert.deepEqual(other.values(),[m.bass,m.mid,m.air,m.energy])
})

test("weather retains its old slow energy and color inputs through seek and track change",()=>{
  const sky=window.createWeather(THREE),drives=blank(),read=play(LEGACY)
  const scene=new THREE.Scene()
  let fast=0,slow=0,center=.35,track
  for(let i=0;i<=900;i++){
    const m=frame(i)
    if(track!==m.track){track=m.track;slow=fast}
    fast+=(m.energy-fast)*(1-Math.exp(-dt/1.4))
    slow+=(m.energy-slow)*(1-Math.exp(-dt/14))
    center+=((m.mid*.55+m.air)/(m.bass+m.mid+m.air+.04)-center)*(1-Math.exp(-dt/12))
    read(null,m,dt,drives)
    const result=sky.update({dt,t:i*dt,time:m.time,track:{id:m.track},playing:true,scene,music:noRaw(drives)})
    for(const [actual,wanted] of [[result.fastE,fast],[result.slowE,slow],[result.cent,center]])
      assert.ok(Math.abs(actual-wanted)<1e-12,`weather sample ${i}`)
  }
})

test("the orchard reads only named drives; the flock keeps its old tangent-rate equation",()=>{
  const scene=new THREE.Scene(),orchard=window.createSunOrchard(THREE,scene,17)
  const sky={uniforms:{}},camera=new THREE.PerspectiveCamera(),drives=blank(),read=play(LEGACY)
  const flock=window.createFlockMotion(),far=new THREE.Vector3(300,300,300),zero=new THREE.Vector3()
  camera.position.set(0,2,12)
  orchard.sky(sky)
  for(let i=0;i<=720;i++){
    const m=frame(i),t=i*dt
    const release=i%3*.2, prominence=.3
    read(null,m,dt,drives)
    orchard.update(t,dt,camera,noRaw(drives),null,false,2,{migration:{id:"pass",age:1,prominence,release}},null)
    assert.deepEqual(sky.uniforms.clock.value.toArray(),[t,m.bass,release*prominence,m.air])
    const crowns=scene.children.filter(o=>o.name==="sun bough"&&o.visible)
    for(const crown of crowns)assert.equal(crown.material.uniforms.sap.value.x,m.kick)
    flock.step(t,0,dt,zero,far,zero,far,drives["flock.flow"].value)
    const a=.5/60*1.8,rate=.16*(1+m.bass*.36)
    assert.equal(flock.headings[0],Math.fround(-13*Math.sin(a)*rate))
  }
  assert.ok(orchard.distance>20)
})

test("migration keeps separate swell and snare signals after Voyage's rhythm vector shrinks",()=>{
  const field={}, batches=[],drives=blank(),read=play(LEGACY)
  const update=window.createMigration(THREE,(grid,count,vertex,_fragment,_additive,_far,declarations)=>{
    batches.push({vertex,declarations})
    return {geometry:new THREE.InstancedBufferGeometry()}
  },field)
  const far=new THREE.Vector3(300,300,300),zero=new THREE.Vector3()
  read(null,{...frame(17),swell:.26,snare:.71},dt,drives)
  update(0,0,dt,2,zero,far,zero,far,.2,[],drives["migration.finBend"].value,drives["migration.glowAccent"].value)
  assert.equal(field.migrationFinBend.value,.26)
  assert.equal(field.migrationGlowAccent.value,.71)
  assert.match(batches[0].vertex,/\.22\*migrationFinBend/)
  assert.match(batches[0].vertex,/migrationGlowAccent\*\.62/)
  assert.match(batches[1].vertex,/\.56\*migrationGlowAccent/)
  assert.match(batches[0].declarations,/uniform float migrationFinBend,migrationGlowAccent;/)
  assert.match(batches[1].declarations,/uniform float migrationGlowAccent;/)
  for(const {vertex} of batches)assert.doesNotMatch(vertex,/\brhythm\./)
})
