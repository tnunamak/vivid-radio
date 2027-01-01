import test from "node:test"
import assert from "node:assert/strict"
import {open, THREE} from "./sea-calm-kit.mjs"

const {create, createTurning, createClimb} = await import("../public/sea/geometry.js")
const {createStairs} = await import("../public/sea/geometry-stairs.js")
const {answer} = await import("../public/sea/hero.js")
const {createMachines} = await import("../public/sea/dream-machines.js")
const clean = {level: .3, release: 0, hitKick: 0, hitSnare: 0, hitSwell: 0, beat: false}
test("a missing number cannot poison the next turn, climb or lamp", () => {
  const turning = createTurning(), ordinary = createTurning(), climbing = createClimb(), other = createClimb()
  assert.equal(turning({dt: NaN, music: clean}, NaN, 1), ordinary({dt: 0, music: clean}, 0, 1))
  assert.equal(climbing({dt: NaN, music: clean}), other({dt: 0, music: clean}))
  for (let n = 0; n < 300; n++) {
    const music = {...clean, beat: n === 17 || n === 55 || n === 113, hitKick: n === 17 || n === 55 || n === 113 ? 1 : 0, release: n === 200 ? 1 : 0}
    assert.equal(turning({dt: 1/60, music}, .02, 1), ordinary({dt: 1/60, music}, .02, 1))
    assert.equal(climbing({dt: 1/60, music}), other({dt: 1/60, music}))
  }
  assert.equal(answer(.2, {hitKick: NaN, hitSnare: .7, hitSwell: NaN}, 1/60), answer(.2, {hitKick: 0, hitSnare: .7, hitSwell: 0}, 1/60))
})
test("the actual house receives finite uniforms and recovers after a bad row", t => {
  const world = open(3); t.after(() => world.sea.dispose()); world.step()
  const camera = new THREE.PerspectiveCamera(), water = {uniforms: world.water.uniforms, glsl: "", cues: [], heart: {pulse: NaN}, pulse: {rate: NaN}}, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0,0,-1)}
  const part = create({THREE, camera, water, seed: 3, quality: {name: "phone", detail: .55}, random: () => .5, make() {}}); t.after(() => part.dispose())
  const frame = {dt: 1/60, t: 0, life: NaN, camera, lead, music: {...clean, level: NaN, release: NaN, hitKick: NaN}}
  part.step(frame)
  const rows = []
  part.object.traverse(o => { const u = o.material?.uniforms; if (u?.uTurn4) rows.push(u) })
  assert.ok(rows.length)
  for (const u of rows) { assert.ok(u.uTurn4.value.elements.every(Number.isFinite)); assert.ok(Number.isFinite(u.uWake.value)); assert.ok(Number.isFinite(u.uPulse.value)) }
  water.heart.pulse = 0; water.pulse.rate = 1
  part.step({...frame, t: 1/60, life: .6, music: clean})
  for (const u of rows) assert.ok(u.uTurn4.value.elements.every(Number.isFinite))
})
test("the stair reuses the music-culling points without moving them", t => {
  const camera = new THREE.PerspectiveCamera(30,.55,.1,100); camera.position.z = 34; camera.updateMatrixWorld()
  let previous, calls = 0; const refs = [], water = {uniforms:{uHeroPos:{value:new THREE.Vector3()}},glsl:"",throwsInto:()=>true,pulse:{reach:()=>8,around(points) {
    if(previous) assert.strictEqual(points,previous)
    previous=points
    points.forEach((p,i)=>{if(refs[i])assert.strictEqual(p,refs[i]);else refs[i]=p})
    calls++;return ()=>8
  }}}
  const stair=createStairs({THREE,camera,water,quality:{detail:.55},random:()=>.5,make(){}});t.after(()=>stair.dispose())
  stair.stand(camera.position);stair.step({camera:camera.position,dt:0,life:1,pulse:0})
  const sight=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  stair.choose(camera,sight); const count=()=>stair.object.children[0].geometry.instanceCount+stair.object.children[1].geometry.instanceCount, before=count()
  stair.choose(camera,sight); assert.equal(count(),before);assert.ok(calls>1)
})
test("machine glow and vein use per-second limits, identical at sixty steps", () => {
  function value(dt,music,name){const m=createMachines({THREE,water:{glsl:"",uniforms:{}},quality:{detail:.55}}, {})[0];m.enter(.31);m.step({dt,music:{...clean,...music}});const x=m.object.children[0].material.uniforms[name].value;m.dispose();return x}
  assert.ok(Math.abs(value(1/120,{release:1,level:.8},"uGlow")-.0745)<1e-9)
  assert.ok(Math.abs(value(1/60,{release:1,level:.8},"uGlow")-.149)<1e-9)
  assert.ok(Math.abs(value(.05,{hitKick:1,level:.8},"uVein")-.63875)<1e-9)
})
