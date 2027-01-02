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

test("orrery keeps the observing deck and lights its planet before it appears", async () => {
  const {create} = await import("../public/sea/night-orrery.js")
  const maker = create({THREE, seed:17, width:412, height:892, quality:{detail:.55}, random:()=>.42})
  let made; do { made=maker.next() } while (!made.done)
  const w=made.value, all=[]
  w.scene.traverse(o=>{if(o.material&&o.geometry)all.push(o)})
  const deck=all.find(o=>o.material.uniforms?.uDeck&&o.geometry.attributes.aKind?.array.includes(21))
  const planets=all.filter(o=>o.material.uniforms?.uKind&&o.material.uniforms?.uLit)
  const shell=all.find(o=>o.material.uniforms?.uShellGap&&o.geometry.attributes.aKind?.array.includes(-3))
  assert.ok(deck&&shell);assert.equal(planets.length,2)
  const frame=()=>{let tri=0;w.scene.traverseVisible(o=>{if(!o.isMesh)return;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)*(o.material.side===THREE.DoubleSide&&o.material.transparent?2:1)});assert.ok(tri<=120000,tri)}
  for(let i=0;i<7*60;i++){w.step({dt:1/60,music:{build:.4,gather:.15,after:0}});frame()}
  assert.ok(deck.parent.visible&&deck.material.uniforms.uOuter.value>=.99,"same floor stays under the telescope")
  let appeared=false
  for(let i=0;i<16*60;i++){w.step({dt:1/60,music:{release:i<60?1:0,after:1}});frame();for(const o of planets)if(o.visible&&o.parent.visible){appeared=true;assert.ok(o.material.uniforms.uLit.value>=.52,"no unlit disc")}}
  assert.ok(appeared)
  const e=w.eye.clone(), she=new THREE.Vector3(0,3,4)
  w.place.see(e,.99,1,she);w.place.see(e,.95,1,she)
  for(let i=0;i<180;i++){
    w.step({dt:1/60,music:{after:1}});e.copy(w.eye);w.place.see(e,.94-i*.003,0,she.set(0,3,4));frame()
    assert.ok(shell.material.uniforms.uShellGap.value<=1.31);assert.equal(shell.material.uniforms.uReturn.value,0,"the old shell stays whole")
  }
  w.dispose()
})

test("orrery has a whole telescope, two truly meshed wheels and a rising planet transit", async () => {
  const {create}=await import("../public/sea/night-orrery.js"),made=create({THREE,random:()=>.5,seed:17,quality:{detail:.55},width:412,height:892})
  let r;do r=made.next();while(!r.done);const w=r.value
  try {
    const scope=w.scene.getObjectByName("complete telescope and astronomer"),furniture=w.scene.getObjectByName("far dim charts and path lamps"),road=w.scene.getObjectByName("near pierced bronze wheel"),second=w.scene.getObjectByName("second meshing blue wheel"),third=w.scene.getObjectByName("far mist wheel"),P=w.scene.getObjectByName("great rose planet"),S=w.scene.getObjectByName("ringed travelling planet")
    assert.ok(scope&&road&&second&&third&&P&&S,"the scope and three separate toothed wheels are real geometry")
    const mats=new Map();w.scene.traverse(o=>{if(o.material)mats.set(o.material,[o.material.side,o.material.version])})
    const v=new THREE.Vector3(),p=new THREE.Vector3(),q=new THREE.Vector3(),her=new THREE.Vector3(),ray=new THREE.Raycaster(),ndc=new THREE.Vector2()
    const bound=o=>{let b=[Infinity,Infinity,-Infinity,-Infinity],d=Infinity;o.traverseVisible(x=>{if(!x.geometry)return;const at=x.geometry.attributes.position;for(let i=0;i<at.count;i++){v.fromBufferAttribute(at,i).applyMatrix4(x.matrixWorld);p.copy(v).applyMatrix4(w.eye.matrixWorldInverse);d=Math.min(d,-p.z);v.project(w.eye);b[0]=Math.min(b[0],v.x);b[1]=Math.min(b[1],v.y);b[2]=Math.max(b[2],v.x);b[3]=Math.max(b[3],v.y)}});return {b,d}}
    w.place.stay=true;let max=0,programs=0,lowY=0,highY=0,shadow=false,holes=false,occludedP=false,occludedS=false,firstRot=0,firstSecond=0,d0=0
    const times=new Set([-7,-6,-5,-3,-1,0,1,2,2.5,5,8,9,10,11,12,16])
    for(let n=0;n<=60*53.5;n++){
      const t=n/60-37.5,m={...SILENCE,low:.4,build:t<0?Math.max(0,(t+17)/17):0,gather:t<0?Math.max(0,(t+3)/3):0,release:t>=0&&t<1.2?1-t/1.2:0,after:t>=0?1:0}
      w.step({dt:1/60,music:m})
      if(t>=-10.5&&t<-6){const e=w.eye.clone();w.place.see(e,.9,1);w.place.see(w.eye,1,1)}
      let tris=0,keys=new Set();w.scene.traverseVisible(o=>{if(o.geometry&&o.material){if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;keys.add(o.material.vertexShader+o.material.fragmentShader)}})
      max=Math.max(max,tris);programs=Math.max(programs,keys.size)
      if(!times.has(t))continue
      w.scene.updateMatrixWorld(true);w.eye.updateMatrixWorld()
      const {b,d}=bound(scope),u=P.material.uniforms,charge=scope.children[0].material.uniforms.uCharge.value
      her.set(u.uHerAt.value.x,u.uHerAt.value.y,u.uHerAt.value.z).applyMatrix4(w.eye.matrixWorldInverse)
      assert.ok(b[0]>-.98&&b[2]<-.20&&b[1]>-.95&&b[3]<.85&&(b[3]-b[1])<1.25,`complete scope at ${t}: ${b}`)
      assert.ok(d>-her.z-.05,`the telescope is behind her at ${t}: ${d}, ${-her.z}`)
      if(t>=-6)assert.ok(bound(furniture).d>-her.z-.05,"the little lamps and charts do not stand in front of her")
      if(t===-5)assert.ok(charge>.05&&charge<.5,"the light has not reached the far barrel")
      if(t===-1)assert.ok(charge>.95,"the charge reaches its lens before the opening")
      if(t===1)assert.ok(road.material.uniforms.uShow.value>second.material.uniforms.uShow.value&&third.material.uniforms.uShow.value<.1,"near teeth emerge first")
      if(t===2.5){assert.ok([road,second,third].every(o=>o.material.uniforms.uShow.value>.99),"the three wheels have appeared by 2.5")
        const a=P.getWorldPosition(p).project(w.eye),b=S.getWorldPosition(q).project(w.eye)
        assert.ok(Math.hypot((a.x-b.x)*w.eye.aspect,a.y-b.y)>.20,"the ringed planet starts separately from the great one")}
      if(t===8||t===10||t===11)for(const planet of [P,S]){
        const b=bound(planet).b;let total=0,masked=0
        for(let iy=1;iy<5;iy++)for(let ix=1;ix<5;ix++){ndc.set(b[0]+(b[2]-b[0])*ix/5,b[1]+(b[3]-b[1])*iy/5);ray.setFromCamera(ndc,w.eye);const ball=ray.intersectObject(planet,false)[0];if(!ball)continue;total++;const metal=ray.intersectObjects([road,second],false)[0];if(metal&&metal.distance<ball.distance)masked++}
        if(masked>0&&masked<total){if(planet===P)occludedP=true;else occludedS=true}
      }
      if(t===2){lowY=P.getWorldPosition(q).project(w.eye).y;firstRot=road.rotation.z;firstSecond=second.rotation.z;d0=road.getWorldPosition(q).distanceTo(second.getWorldPosition(p))}
      if(t===9){highY=P.getWorldPosition(q).project(w.eye).y;assert.ok(highY-lowY>.40&&highY>.42,"the planet travels from low rim into upper third")
        assert.ok(Math.abs((road.rotation.z-firstRot)*72+(second.rotation.z-firstSecond)*96)<1e-4,"opposed pitch travel stays tooth in tooth")
        assert.ok(Math.abs(d0-Math.hypot(662,20)*.35)<.01,"real wheel pitch circle spacing")}
      if(t===5){let seen=0,gap=false,had=false;for(let y=.02;y<.9;y+=.015){ndc.set(0,y);ray.setFromCamera(ndc,w.eye);const hit=ray.intersectObject(road,false).length>0;if(hit){seen++;if(gap)holes=true;had=true}else if(had)gap=true}assert.ok(seen>=12&&holes,"a broad solid rim, with an actual hole in it")}
      if(t===10||t===11){const delta=q.copy(S.position).sub(P.position),L=u.uLight.value,along=delta.dot(L),off=delta.addScaledVector(L,-along).length()
        const a=P.getWorldPosition(p).project(w.eye),b=S.getWorldPosition(v).project(w.eye)
        if(along>0&&off<S.scale.x&&Math.abs(a.x-b.x)<.45&&Math.abs(a.y-b.y)<.12)shadow=true}
    }
    assert.ok(shadow&&holes&&occludedP&&occludedS&&max<120000&&programs<=8,"wheel teeth pass before both planets but do not mask them whole")
    for(const [m,before] of mats)assert.deepEqual([m.side,m.version],before,"material sides and versions do not change during the ride")
    console.log("orrery CPU peak",max,"program keys",programs,"planet rise",lowY.toFixed(3),highY.toFixed(3))
  }finally{w.dispose()}
})
