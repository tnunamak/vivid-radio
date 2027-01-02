// A world that stands in the sea as a place (public/sea/night-place.js): the two lenses agree where one goes over into the other, and the whole visit in the real sea on a card that only answers.
import assert from "node:assert/strict"
import test from "node:test"
import * as THREE from "three"
import {SILENCE, card} from "./sea-calm-kit.mjs"
const {createSea} = await import("../public/sea/sea.js"), stage = await import("../public/sea/night-stage.js"), {IN, STOP, createPlace} = await import("../public/sea/night-place.js"), {createSwing} = await import("../public/sea/lens-pair.js"), {TEST, WORLDS} = stage
TEST.name = null // the world of this test, and not the one that the kit holds the others to
const V = (x, y, z) => new THREE.Vector3(x, y, z), lens = (p, to, fov = 50) => { const c = new THREE.PerspectiveCamera(fov, .46, .1, 220); c.position.copy(p); c.lookAt(to); c.updateMatrixWorld(); return c }
const world = {gate: [0, 3, 0], box: [-28, -1, -42, 28, 52, 12]}
const seen = (eye, p) => p.clone().project(eye)

test("seen from the sea, its gate stands where it was put and looks to where she comes from", () => {
  const site = createPlace(THREE), at = V(40, -12, 7), along = V(.6, .1, -.5).normalize(), camera = lens(at.clone().addScaledVector(along, -90), at), eye = lens(V(1, 2, 3), V(0, 2, -9), 70); site.stand(world, at, along)
  const own = eye.position.clone(), undo = site.look(eye, camera, 0), a = seen(eye, V(0, 3, 0)), b = seen(camera, at); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-4); assert.ok(eye.position.z > 60, "the lens stands before the gate"); const deep = z => V(0, 3, z).project(eye).z; assert.ok((deep(-7) - deep(0)) * 32768 > 8, `from afar its walls are told from what is behind them: ${(deep(-7) - deep(0)) * 32768} steps of a small depth buffer`)
  undo(); assert.ok(eye.position.distanceTo(own) < 1e-9)
  const [x0, y0, x1, y1] = site.bounds(camera); assert.ok(x0 < b.x && b.x < x1 && y0 < b.y && b.y < y1); assert.equal(site.bounds(lens(camera.position, camera.position.clone().addScaledVector(along, -9))), null, "behind the lens it is not drawn")
  site.stand(world, V(0, 0, 0), V(0, 0, -1)); const beside = V(40, 20, -15); assert.equal(site.bounds(lens(beside, V(74, 20, 79))), null, "she has swum past it: one end of it is still before the lens, but far beside the picture"); assert.ok(site.bounds(lens(beside, V(0, 20, -15)))); assert.ok(site.bounds(lens(V(0, 9, -15), V(60, 9, -15))), "and from inside there is always something of it")
})

test("nothing jumps as she goes in, and she goes in through the gate", () => {
  const site = createPlace(THREE), at = V(0, 0, 0), along = V(0, 0, -1), eye = lens(V(.25, 1.15, -1), V(.25, 1.15, -20), 50), dt = 1 / 60; site.stand(world, at, along)
  const camera = lens(V(1, 2, 30), V(1, 2, 0)); let was = null, most = 0, t = null
  for (let n = 0; n < 60 * 9; n++) { camera.position.z -= 5 * dt; camera.updateMatrixWorld(); site.step(camera, dt); if (t === null && camera.position.z <= STOP) { site.enter(); t = 0 } else if (t !== null) t += dt
    const k = t === null ? 0 : Math.min(1, t / IN), undo = site.look(eye, camera, k * k * (3 - 2 * k), t), p = eye.position.clone(); undo(); if (was) { most = Math.max(most, p.distanceTo(was)); if (was.z > 0 && p.z <= 0) assert.ok(Math.abs(p.x) < 2.3 && p.y > .4 && p.y < 6, `it passes the wall at ${p.x}, ${p.y}`) } was = p }
  assert.ok(most < .14, `no step is longer than she swims: ${most}`); assert.ok(was.distanceTo(eye.position) < .01)
})

test("coming out, the sea is laid round the world as the picture stands", () => {
  const site = createPlace(THREE), eye = lens(V(6, 29, 130), V(0, 29, 0), 53), camera = lens(V(300, -20, 80), V(200, -26, 140)); site.stand(world, V(0, 0, 0), V(0, 0, -1)); site.leave(eye, camera)
  const undo = site.look(eye, camera, 0), there = eye.position.clone(); undo(); assert.ok(there.distanceTo(eye.position) < 1e-3, "both lenses stand in one point"); const gate = seen(camera, site.at); assert.ok(Math.abs(gate.x) < .3, "and it is before her, not behind"); assert.ok(gate.z < 1)
})

test("the lens comes back round her without a leap, also when the other lens stands right opposite", () => {
  for (const side of [-1, 1]) for (const speed of [.3, 1.2]) { const swing = createSwing(THREE), P = V(3, -8, 5), camera = new THREE.PerspectiveCamera(50, .46, .1, 220), was = {p: V(0, 0, 0), q: new THREE.Quaternion()}; let first = true, turned = 0, went = 0
    for (let n = 0; n <= 360; n++) { const k0 = 1 - n / 360, k = k0 * k0 * (3 - 2 * k0), yaw = Math.PI + side * (.5 - speed * n / 60) // it passes the point that is right opposite
      camera.position.set(Math.sin(yaw) * 11, 3, Math.cos(yaw) * 11).add(P); camera.lookAt(P.clone().add(V(0, 1.5, 0))); const mine = V(0, .1, 1).normalize(), there = new THREE.PerspectiveCamera(); there.position.copy(P).addScaledVector(mine, 9); there.lookAt(P.clone().add(V(0, 3, 0)))
      const own = {p: camera.position.clone(), q: camera.quaternion.clone()}; swing.move(camera, P, mine, 9, there.quaternion, k); const she = P.clone().project(camera); assert.ok(Math.abs(she.x) < .9 && Math.abs(she.y) < .9 && she.z < 1, `she is in the picture: ${she.x}, ${she.y}`)
      if (k === 1) { assert.ok(camera.position.distanceTo(there.position) < 1e-3); assert.ok(camera.quaternion.angleTo(there.quaternion) < 1e-3) } if (k === 0) { assert.ok(camera.position.distanceTo(own.p) < 1e-3); assert.ok(camera.quaternion.angleTo(own.q) < 1e-3) }
      if (!first) { turned = Math.max(turned, was.q.angleTo(camera.quaternion)); went = Math.max(went, was.p.distanceTo(camera.position)) } first = false; was.p.copy(camera.position); was.q.copy(camera.quaternion) }
    assert.ok(turned < .05 && went < .5, `no leap: ${turned} turned, ${went} m in one step`) }
})

test("the whole visit: she comes, it stays behind her, and then the sea is as it was", async () => {
  const LONG = 118, RELEASE = 60, ramp = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, row = n => { const t = n / 60, full = ramp(RELEASE, RELEASE + .1, t) * (1 - ramp(RELEASE + 14, RELEASE + 20, t)); return {...SILENCE, level: .5 + .4 * full, low: .4, air: .4, harmonic: .5, release: t >= RELEASE && t < RELEASE + 1.2 ? 1 - (t - RELEASE) / 1.2 : 0, after: full} }
  const plan = Array.from({length: LONG * 60}, (_, n) => row(n)), log = {states: [], gone: 0, opens: [], off: [], stay: null}, place = {...world, box: [...world.box], stay: false, see(eye, own, open) { log.opens.push(open) }}
  const kept = WORLDS.splice(0, WORLDS.length, {name: "trial", tint: [1, .8, .6], load: async () => ({create({THREE}) { const eye = new THREE.PerspectiveCamera(50, .46, .1, 400); eye.position.set(0, 2, 20); eye.updateMatrixWorld(); return {scene: new THREE.Scene(), eye, place, step() {}, resize() {}, dispose() { log.gone++ }} }})})
  const sea = createSea({canvas: card(), width: 412, height: 860, quality: "phone", seed: 5, plan}); TEST.at = RELEASE - 40
  try {
    await sea.step(plan[0]); if (!sea.water.night) await sea.join({night: stage}); const match = sea.water.match, hook = sea.scene.onBeforeRender, turn = new THREE.Quaternion(), spot = new THREE.Vector3(); let steps = [], dawn = 0, hazy = 0; let laid; sea.scene.traverse(o => { if (o.material?.uniforms?.uSolid) laid = o.material.uniforms }); assert.equal(laid.uAirMap, sea.water.uniforms.uAirMap, "its haze is the water's own")
    for (let n = 1; n < LONG * 60; n++) { sea.step(plan[n]); const s = sea.water.night.state; if (log.states.at(-1)?.[0] !== s) log.states.push([s, n / 60]); if (sea.water.night.covers) log.told ??= n / 60; if (s === "approach" && log.opens.at(-2) > 0 && log.opens.at(-4) === 0) log.shut ??= n / 60; steps.push([turn.angleTo(sea.camera.quaternion), spot.distanceTo(sea.camera.position), s, n]); turn.copy(sea.camera.quaternion); spot.copy(sea.camera.position); if (s === "stays" && n / 60 - log.states.at(-1)[1] > 14) place.box.splice(0, 6, 0, 0, 900, 1, 1, 901); /* nobody sees it any more */ if (s === "stays") dawn = sea.water.uniforms.uDawn.value; else if (dawn && dawn !== true) { assert.ok(sea.water.uniforms.uDawn.value >= dawn, "the sea does not go dark a second time"); dawn = true } if (s === "stays" && (n % 30 === 0 || steps.at(-2)[2] === "inside")) { sea.draw(); const {near, far} = sea.camera; log.off.push([n / 60 - log.states.at(-1)[1], near / (1 - laid.uDepth.value * (far - near) / far) / far]) } if (n % 30 === 0) { sea.draw(); await new Promise(setImmediate); if (s === "approach" && n / 60 - log.states.at(-1)[1] > 6 && laid.uClear.value < .97) { hazy++; assert.equal(laid.uSolid.value, 1, "the haze dims it, but nothing behind it shines through") } } }
    assert.ok(log.shut - log.told > 1.4, `what lies further off is told ${log.shut - log.told} s before it is hidden`); assert.equal(sea.water.night.covers, false); assert.ok(hazy > 2, `seen in the haze in ${hazy} pictures`); assert.deepEqual(log.states.map(x => x[0]), ["away", "approach", "inside", "stays", "away"]); const at = Object.fromEntries(log.states.slice(1)); assert.ok(RELEASE - at.inside > 5 && RELEASE - at.inside < 16, `inside ${RELEASE - at.inside} s before the release`)
    assert.ok(log.off[0][1] > .95, `the sea grades its light by distance: as she leaves, the world still stands at the end of sight, not at ${log.off[0][1]} of it, or its colours leap`); assert.ok(log.off.find(x => x[0] > 7.5)[1] < .5, "and then where it is")
    const end = steps.findIndex((x, i) => i && x[2] === "away" && steps[i - 1][2] === "stays"), near = steps.slice(end - 12, end - 1), most = i => Math.max(...near.map(x => x[i]))
    for (const x of steps.slice(end - 1, end + 4)) { assert.ok(x[0] < most(0) * 2 + .004, `the lens turns ${x[0]} in one step as it is let go, ${most(0)} before`); assert.ok(x[1] < most(1) * 2 + .05, `the lens leaps ${x[1]} m as it is let go, ${most(1)} before`) }
    assert.equal(place.stay, true); assert.equal(log.gone, 1, "the world is thrown away"); assert.ok(log.opens.some(x => x === 0), "far off it has no sky of its own"); assert.equal(sea.water.match, match, "the sea is given back"); assert.equal(sea.water.night.k, 0); assert.ok(sea.scene.children[0].visible); assert.ok(hook === undefined || typeof hook === "function")
  } finally { TEST.at = null; WORLDS.splice(0, WORLDS.length, ...kept); sea.dispose() }
})

test("the organ seen from under its ground is not wiped out by it, and far off it has no sky", async () => {
  const {GROUND_FRAG} = await import("../public/sea/night-organ-air.js"), organ = await import("../public/sea/night-organ.js"), made = organ.create({THREE, random: () => .5, width: 412, height: 892}); let r; do r = made.next(); while (!r.done)
  const w = r.value, music = {release: 0, build: 0, gather: 0, after: 0, low: .3, level: .4, hitKick: 0, hitSnare: 0}; w.step({dt: 1 / 60, age: 1, music}); const shown = () => w.scene.children.filter(o => o.visible).length, all = shown()
  w.place.see(w.eye, 0, 0); assert.equal(shown(), all - 1); w.place.see(w.eye, 1, 1); assert.equal(shown(), all)
  assert.match(GROUND_FRAG, /uEye\.y\),1\.,uOpen\); if\(a<\.004\)discard/, "where its ground is clear it writes no depth and no colour"); w.dispose()
})

test("out of the picture in the picture she draws back evenly, and nothing is see-through", async () => {
  const {create} = await import("../public/sea/night-droste.js"), smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
  for (const [W, H] of [[412, 892], [1600, 900]]) {
    const it = create({THREE, seed: 17, width: W, height: H}); let r; do r = it.next(); while (!r.done); const w = r.value, e = w.eye, at = new THREE.Vector3(), music = {level: .5, low: .3, hitKick: 0, build: 0, gather: 0}, sizes = []
    for (let n = 0; n < 16 * 60; n++) w.step({dt: 1 / 60, music: {...music, release: n < 60 ? 1 : 0, after: 1}})
    for (let n = 1; n < 7 * 60; n++) { w.step({dt: 1 / 60, music: {...music, release: 0, after: 1}}); const own = 1 - smooth(0, 7, n / 60), keep = [e.position.clone(), e.quaternion.clone(), e.projectionMatrix.clone()]; w.place.see(e, own, 1 - smooth(.3, 6, n / 60), at)
      if (n > 3) { const half = y => at.set(0, y, 18.08).project(e).y; sizes.push([half(34.3), half(-1), at.set(13, 16.65, 18.08).project(e).x, at.set(0, 16.65 + 17.65 * .38, 18.08).project(e).y]); for (const o of w.scene.children) if (o.visible && o.material.uniforms?.uLev) assert.equal(o.material.uniforms.uAlpha.value, 1, `half there after ${n / 60} s`) }
      e.position.copy(keep[0]); e.quaternion.copy(keep[1]); e.projectionMatrix.copy(keep[2]); e.projectionMatrixInverse.copy(keep[2]).invert(); e.updateMatrixWorld(); w.place.see(e, 1, 1) }
    const [top, low, side, heart] = sizes[0]; assert.ok(Math.abs(heart - .38) < .002, `${W}: the point she fell towards stays where it was (${heart})`); assert.ok(top > .998 && low < -.998 && side > .998, `${W}: at first the canvas is the whole picture (${sizes[0]})`)
    const size = sizes.map(s => s[0] - s[1]); for (let i = 60; i < size.length; i++) { const part = Math.log(size[i - 60] / size[i]); assert.ok(part > -.001 && part < .8, `${W}: smaller by ${part} in one second`) }
    w.dispose()
  }
})

test("into the picture in the picture the lens glides to where the painting is the room, and nothing is see-through", async () => {
  const {create} = await import("../public/sea/night-droste.js"), smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
  for (const [W, H] of [[412, 892], [1600, 900]]) {
    const it = create({THREE, seed: 17, width: W, height: H}); let r; do r = it.next(); while (!r.done); const w = r.value, e = w.eye, at = new THREE.Vector3(), [x, y, z] = w.place.gate, music = {level: .5, low: .3, hitKick: 0, build: 0, gather: 0, release: 0, after: 0}; let was = null, leap = 0, last = null
    for (let n = 0; n < 20 * 60; n++) { w.step({dt: 1 / 60, music}); const far = Math.max(12, 60 - n * 4.3 / 60), keep = [e.position.clone(), e.quaternion.clone(), e.projectionMatrix.clone()]; e.position.set(x, y + 1, z + far); e.quaternion.identity(); e.updateMatrixWorld(); w.place.see(e, 0, smooth(36, 12, far), at)
      let canvas = false, gold = null; for (const o of w.scene.children) { const k = o.material.uniforms; if (!o.visible || !k?.uLev) continue; assert.equal(k.uAlpha.value, 1, `half there at ${far} m`); if (k.uGold.value && k.uLev.value === 1) { gold = k; canvas = o.scale.y > 5 } }
      const on = v => canvas ? at.set(0, 16.65 + 17.65 * v, 18.08).project(e).y : v, mid = gold.uMiddle.value.y, up = gold.uUp.value.y, now = [on(mid + up), on(mid - up)]
      if (was) leap = Math.max(leap, Math.abs(now[0] - was[0]), Math.abs(now[1] - was[1])); was = now; if (canvas) last = far
      e.position.copy(keep[0]); e.quaternion.copy(keep[1]); e.projectionMatrix.copy(keep[2]); e.projectionMatrixInverse.copy(keep[2]).invert(); e.updateMatrixWorld(); w.place.see(e, 1, 1) }
    assert.ok(last > 12 && last < 16, `${W}: the room takes over at ${last} m`); assert.ok(leap < .006, `${W}: from one picture to the next its picture moves ${leap} at the most`); w.dispose()
  }
})

test("by itself a place is seen from far off, long before she sets out for it today, and she is there in time", async () => {
  const LONG = 86, RELEASE = 80, row = n => ({...SILENCE, level: .5, low: .4, air: .4, harmonic: .5, release: n >= RELEASE * 60 && n < RELEASE * 60 + 72 ? 1 - (n / 60 - RELEASE) / 1.2 : 0, after: n >= RELEASE * 60 ? 1 : 0}), plan = Array.from({length: 120 * 60}, (_, n) => row(n)), place = {...world, box: [...world.box], stay: false, see() {}}
  const kept = WORLDS.splice(0, WORLDS.length, {name: "trial", tint: [1, .8, .6], load: async () => ({create({THREE}) { const eye = new THREE.PerspectiveCamera(50, .46, .1, 400); eye.position.set(0, 2, 20); eye.updateMatrixWorld(); return {scene: new THREE.Scene(), eye, place, step() {}, resize() {}, dispose() {}} }})}), sea = createSea({canvas: card(), width: 412, height: 860, quality: "phone", seed: 2, plan}); TEST.at = null
  try { await sea.step(plan[0]); if (!sea.water.night) await sea.join({night: stage}); let laid, seen = null, inside = null, first = null, last = 1e9; sea.scene.traverse(o => { if (o.material?.uniforms?.uSolid) laid = o.material.uniforms })
    for (let n = 1; n < LONG * 60 && inside === null; n++) { sea.step(plan[n]); const s = sea.water.night.state, t = n / 60 - RELEASE; if (s === "approach") seen ??= t; if (s === "inside") inside = t; if (n % 20 === 0) { sea.draw(); await new Promise(setImmediate) } if (s === "approach" && n % 20 === 0 && laid.uClear.value > 0) { const far = 7 / laid.uGlow.value.z / Math.tan(sea.camera.fov * Math.PI / 360); first ??= [far, laid.uClear.value]; last = far } }
    assert.ok(seen < -55, `seen ${seen} s before the release`); assert.ok(first[0] > 165, `first seen at ${first[0]} m`); assert.ok(first[1] < .2, `and it stands out with ${first[1]}`); assert.ok(inside < -5 && inside > -16 && last < 40, `inside ${inside} s before, from ${last} m`)
  } finally { WORLDS.splice(0, WORLDS.length, ...kept); sea.dispose() }
})

test("eclipse fades one nearest frame, not its back and its room in a second picture", async () => {
  const {create} = await import("../public/sea/night-eclipse.js")
  const make = create({THREE, seed: 17, width: 412, height: 892, quality: {detail: .55}, random: () => .42})
  let made; do { made = make.next() } while (!made.done)
  const w = made.value, sun = w.scene.children.find(o => o.isGroup && o.children.some(x => x.material?.uniforms?.uKind?.value === 0))
  const dome = w.scene.children.find(o => o.material?.uniforms?.uSky)
  const frame = sun.children.filter(x => x.material.uniforms.uKind.value !== 3 && x.material.colorWrite)
  const masks = sun.children.filter(x => !x.material.colorWrite)
  const ease = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x) }
  const eye = new THREE.PerspectiveCamera(52, 412/892, .1, 4200), she = new THREE.Vector3()
  let entry = 0, exit = 0, last = null, maxStep=0
  const see = (own, z, leaving) => {
    eye.position.set(.6, 2.5, z); eye.lookAt(0, 4, -25); eye.updateMatrixWorld(); she.set(0, 2, z-6)
    w.place.see(eye, own, 1, she)
    const alpha = frame[0].material.uniforms.uOutside.value
    const now = {alpha, depth: frame[0].material.depthWrite, range: frame[0].geometry.drawRange.start, sky: dome.renderOrder, order: frame[0].renderOrder}
    if (last) {
      maxStep=Math.max(maxStep,Math.abs(now.alpha-last.alpha))
      if (last.alpha>.05&&last.alpha<.95&&alpha>.05&&alpha<.95) assert.deepEqual([now.depth,now.range,now.sky,now.order],[last.depth,last.range,last.sky,last.order],"order and depth are steady throughout the fade")
    }
    if (!last || now.depth !== last.depth || now.range !== last.range || now.sky !== last.sky || now.order !== last.order) console.log(leaving ? "exit" : "entry", "own", own.toFixed(6), JSON.stringify(now))
    last = now
    if (alpha === 1 && !leaving) {
      assert.ok(frame.every(x => x.material.depthWrite && x.renderOrder < dome.renderOrder), "the opaque sun hides the sky")
    }
    if (alpha > .05 && alpha < .95) {
      if (leaving) exit++; else entry++
      for (const face of frame) {
        const mask = masks.find(x => x.geometry === face.geometry)
        assert.ok(mask && mask.visible && mask.material.depthWrite && !mask.material.colorWrite, "each fading face has its own nearest-depth mask")
        assert.ok(mask.renderOrder < face.renderOrder && !face.material.depthWrite && face.material.depthFunc === THREE.EqualDepth, "only the nearest fragment paints the fade")
        assert.equal(mask.material.vertexShader, face.material.vertexShader)
        assert.equal(mask.material.fragmentShader, face.material.fragmentShader)
        assert.equal(mask.material.uniforms.uOutside.value, face.material.uniforms.uOutside.value)
      }
    }
    w.place.see(w.eye, 1, 1)
  }
  try {
    for (let n=0;n<=270;n++) { w.step({dt:1/60,music:{}}); see(ease(n/270), 28-23*n/270, false) }
    w.step({dt:1/60,music:{release:1,after:1}}); last=null
    for (let n=0;n<=420;n++) { w.step({dt:1/60,music:{after:1}}); see(1-ease(n/420), 5+n/12, true) }
    assert.ok(entry >= 30 && entry <= 60 && exit >= 40 && exit <= 75, "both fades take about a second")
    assert.ok(maxStep<.05,"no large alpha jump")
    const programs=new Set(); w.scene.traverse(o=>{const m=o.material;if(m)programs.add([m.vertexShader,m.fragmentShader,m.side,m.transparent,m.blending].join("|"))})
    assert.ok(programs.size<=8,"the masks use the same shaders")
    console.log("partial entry/exit frames",entry,exit,"maximum alpha step",maxStep.toFixed(5),"distinct source programs",programs.size)
  } finally { w.dispose() }
})

test("cello's carved ribs leave the sky and its last dust ring lands without vanishing", async () => {
  const {create}=await import("../public/sea/night-cello.js"),gen=create({THREE,random:(()=>{let n=17;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}})(),seed:17,quality:{detail:.55},width:412,height:892})
  let r;do r=gen.next();while(!r.done);const w=r.value
  try{
    const ribs=w.scene.getObjectByName("carved vault ribs"),dust=w.scene.getObjectByName("fold of gold dust")
    assert.ok(ribs?.geometry.attributes.aOpen,"the vault is rounded carved wood with a lower side-rail target")
    const p=ribs.geometry.attributes.position,q=ribs.geometry.attributes.aOpen
    assert.ok(p.count>=7*2*49*9,"at least 48 smooth segments on each half")
    let x0=Infinity,x1=-Infinity,low=Infinity,high=-Infinity,inner=Infinity
    for(let i=0;i<13;i++){x0=Math.min(x0,p.getX(i));x1=Math.max(x1,p.getX(i))}
    assert.ok(x1-x0>1.5&&x1-x0<2.5,"rounded rib foot is slender rather than a broad occluding slab")
    for(let i=0;i<q.count;i++){low=Math.min(low,q.getY(i));high=Math.max(high,q.getY(i));inner=Math.min(inner,Math.abs(q.getX(i)))}
    assert.ok(low>=0&&high<8&&inner>4,"both opened rails lie low and well to the sides")
    const materialState=new Map();w.scene.traverse(o=>{if(o.material)materialState.set(o.material,[o.material.side,o.material.version])})
    w.place.stay=true;let peak=0,programs=0,landed=false,v=new THREE.Vector3()
    const u=dust.material.uniforms,shape=u.uForm.value,star=u.uStar.value
    const checks=new Set([2.5,5,8,10,12,14,15,16])
    for(let n=0;n<=60*23;n++){
      const t=n/60-7,m={...SILENCE,low:.4,level:.7,release:t>=0&&t<1.2?1-t/1.2:0,after:t>=0?1:0}
      w.step({dt:1/60,music:m,her:{}})
      let tris=0,keys=new Set();w.scene.traverseVisible(o=>{if(o.geometry&&o.material){if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;keys.add(o.material.vertexShader+o.material.fragmentShader)}})
      peak=Math.max(peak,tris);programs=Math.max(programs,keys.size)
      if(!checks.has(t))continue
      assert.ok(ribs.material.uniforms.uRibOpen.value>.999,"ribs no longer bridge the evening sky")
      assert.ok(u.uLift.value>.99,"all three shapes retain their grains rather than dispersing halfway")
      if(t===5)assert.equal(shape.x,1);if(t===10)assert.equal(shape.x,2)
      if(t===14||t===15||t===16){
        // CPU counterpart of the final ring's GLSL coordinates, using sampled
        // real seeded grains, the actual world eye and actual uniforms.
        const a=dust.geometry.attributes.aSeed,land=u.uLand.value,size=u.uSize.value,turn=u.uTurn.value;let shown=0,total=0,ymin=Infinity
        for(let i=0;i<a.count;i+=17){const ang=a.getX(i)*Math.PI*2+turn,c=Math.cos(ang),s=Math.sin(ang),rad=.88+(a.getY(i)-.5)*(.65+.35*Number(a.getZ(i)>=.84))*.34,d=(a.getW(i)-.5)*.24
          v.set(c*rad, .64*s*rad*(1-land)+d*.10*land,(-.42*s+d)*(1-land)+(-s*rad+d*.15)*land).multiplyScalar(size).add(star)
          ymin=Math.min(ymin,v.y);v.project(w.eye);shown+=Number(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1);total++}
        assert.ok(shown/total>.55,`ring has body in the picture at ${t}: ${shown}/${total}`)
        if(t===16){assert.ok(land>.999&&ymin<0,"ring reaches the floor only at the end");landed=true}else assert.ok(ymin>0,"the ring still hangs above the floor at "+t)
      }
    }
    assert.ok(landed&&peak<120000&&programs<=8)
    for(const [m,before] of materialState)assert.deepEqual([m.side,m.version],before,"no material side or rebuild changes during the ride")
    console.log("cello geometry",p.count,"peak triangles",peak,"visible source program keys",programs)
  }finally{w.dispose()}
})

// Sample the texture-defined opening, invert its local coordinates, then test
// the actual solid vault triangles along the actual lens rays. This does not
// certify fragment shading, cut-wall visibility, or unsampled pixels.
test("cello vault leaves both sampled f openings clear in two viewports", async()=>{
const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)};
const {create}=await import('../public/sea/night-cello.js');
 const {F_SIDE,F_MID,F_BOX,LONG,NEAR,HIGH,edgeAt,arch}=await import('../public/sea/night-cello-body.js');
for(const [width,height] of [[412,892],[1280,720]]) {
 const gen=create({THREE,random:(()=>{let n=17;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}})(),seed:17,quality:{detail:.55},width,height});let r;do r=gen.next();while(!r.done);const w=r.value;
 const rib=w.scene.getObjectByName('carved vault ribs'),u=rib.material.uniforms,ray=new THREE.Raycaster(),p=new THREE.Vector3(),d=new THREE.Vector3(),ndc=new THREE.Vector3();
 const tex=u.uF.value.image; let gaps=[];
 for(let n=0;n<=420;n++){const t=n/60-7;w.step({dt:1/60,music:{build:smooth(-14,-.4,t),gather:smooth(-4,-.4,t),release:t===0?1:0,after:t===0?1:0,low:.4}}); if(![-7,-5,-3,0].includes(t))continue;
 w.scene.updateMatrixWorld(true);w.eye.updateMatrixWorld(true);
 let total=0,visible=0,hit=0;const mi=[Infinity,Infinity],ma=[-Infinity,-Infinity];
 for(const side of [-1,1])for(let j=0;j<tex.height;j+=8)for(let i=0;i<tex.width;i+=4){if(tex.data[j*tex.width+i]>=116)continue;
 const qx=((i+.5)/tex.width-.5)*F_BOX[0],qy=((j+.5)/tex.height-.5)*F_BOX[1];
 let x=side*(F_SIDE-(qx*.990+qy*.139)),z=F_MID-qx*.139+qy*.990;
 const ed=edgeAt(Math.abs(x)/LONG,(NEAR-z)/LONG),swell=Math.sin(Math.hypot(1.25*x,z+45)*.20-u.uWaveT.value*4.2)*u.uWave.value*Math.exp(-Math.hypot(1.25*x,z+45)*.010);
 let y=HIGH+4.5*arch(ed)+(u.uBreathe.value*3.2+swell*3)*smooth(0,11,ed*LONG); x*=1+u.uSwing.value*.07;
 p.set(x,y,z).applyMatrix4(u.uLid.value); ndc.copy(p).project(w.eye);total++;if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||ndc.z>1)continue;
 visible++;const k=side>0?1:0;mi[k]=Math.min(mi[k],ndc.x);ma[k]=Math.max(ma[k],ndc.x);d.copy(p).sub(w.eye.position);ray.set(w.eye.position,d.clone().normalize());ray.far=d.length()-.01;const hits=ray.intersectObject(rib,false);if(hits.length)hit++;
 }
 assert.ok(total>200&&visible===total&&hit===0,`${width}x${height} at ${t}: ${visible}/${total} sampled aperture interiors in frame, ${hit} rib hits`); gaps.push({t,total,visible,hit});
 }
 console.log(width,height,JSON.stringify(gaps));w.dispose();
}

})
