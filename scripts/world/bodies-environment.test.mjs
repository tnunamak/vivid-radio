import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import * as THREE from "three"

const source=name=>readFileSync("public/"+name,"utf8")
test("dense passages tighten banks smoothly and quicken their internal ripple without replacing steering or glow",()=>{
  const window={}
  const rig=vm.createContext({window})
  vm.runInContext(source("flock.js")+"\n"+"window.createFlockMotion=createFlockMotion;\n"+source("migration.js"),rig)
  const field={}, batches=[]
  const update=window.createMigration(THREE,(geometry,_count,vertex)=>{
    batches.push({geometry,vertex})
    return {geometry}
  },field)
  const origin=new THREE.Vector3(), leader=new THREE.Vector3(3,2,-10), velocity=new THREE.Vector3()
  const tick=(t,value,dt=.016)=>update(t,t,dt,2,origin,leader,velocity,origin,.3,[],.2,.7,value)
  tick(0,undefined,0)
  assert.equal(field.migrationBankSpacing?.value,1)
  tick(.016,1)
  assert.ok(field.migrationBankSpacing.value>.99)
  const ribbon=/center\+=local\*spread\*migrationBankSpacing/
  assert.ok(batches.some(({vertex})=>ribbon.test(vertex)))
  // The escort now swims a physical path. Hold its gait and guide fixed
  // and measure the rendered nose across the guide's course. Its length
  // along that course must not count as separation from the ribbon.
  const body=batches.find(b=>b.geometry.attributes.startRing).geometry
  function separation(){
    const nose=new THREE.Vector3().fromBufferAttribute(body.attributes.startRing,0)
    const direction=new THREE.Vector3().copy(field.bearings.value[0]).normalize()
    return nose.sub(field.escorts.value[0]).projectOnPlane(direction).length()
  }
  const relaxed=separation()
  for(let i=0;i<45;i++)tick(.016,1,1/15)
  assert.ok(separation()<relaxed*.86,"the escort must tuck into the ribbon")
  for(let i=0;i<45;i++)tick(.016,0,1/15)
  assert.ok(separation()>relaxed*.94,"the escort must leave room when the music quiets")
  for(const target of [0,.5,1]){
    for(let i=1;i<=1000;i++){
      tick(target*1000+i*.016,target)
      assert.ok(field.migrationBankSpacing.value>=.72&&field.migrationBankSpacing.value<=1)
    }
    assert.ok(Math.abs(field.migrationBankSpacing.value-(1-.28*target))<1e-5)
    const before=field.migrationBankRipple.value
    tick(target*1000+16.016,target)
    assert.ok(Math.abs((field.migrationBankRipple.value-before)/.016-(1+.45*target))<1e-5)
  }
  assert.equal(field.migrationGlowAccent.value,.7)
  assert.equal(field.migrationFinBend.value,.2)
})

test("the flat sea keeps the large jellyfish size independent of live bass",()=>{
  const script=source("index.html")
  const colour=script.match(/flatBrightness \+= .*FLAT_BRIGHTNESS_SECONDS[^\n]*/)
  assert.ok(colour,"missing slow flat brightness")
  const scene=script.slice(script.indexOf("// creatures live INSIDE"),script.indexOf("for (const s of smalls)",script.indexOf("// creatures live INSIDE")))
  assert.doesNotMatch(scene,/\bbass\b/)
  assert.match(scene,/drawJelly\(ctx, sp, bx, by, sc, \.82 \+ \.16 \* flatBrightness/)
})

test("the installed Sea stage passes migration presence to audience light",()=>{
  assert.match(source("voyage.js"),/vividWeather\.attention\(null,null,dt===0,crossing\?intent\?\.migration:null\)/)
  assert.doesNotMatch(source("world.js"),/\bfunction breath\(/)
})
