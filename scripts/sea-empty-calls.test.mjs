// A call to the card costs a phone time on its processor, also when it gives no dot. So nothing is called for that cannot show, and what can show always is.
// The real phone sea swims a song on a card that only answers. What is called for is read where three.js calls; where things stand is worked out here once more.
import assert from "node:assert/strict"
import test from "node:test"
import {open} from "./sea-calm-kit.mjs"
const THREE = await import("three"), V = THREE.Vector3, {sin, cos, PI} = Math

function watch(seed, seconds, each) {
  const it = open(seed), {sea} = it, R = sea.renderer, old = R.renderBufferDirect, lens = new THREE.Frustum(), m = new THREE.Matrix4(); let calls = null
  R.renderBufferDirect = (cam, scene, geo, mat, o, group) => { calls?.push({o, geo, main: cam === sea.camera, light: cam.isOrthographicCamera && cam.layers.mask === 128, all: geo.drawRange.count, copies: geo.isInstancedBufferGeometry ? geo.instanceCount : 1}); return old.call(R, cam, scene, geo, mat, o, group) }
  for (let n = 0; n < seconds * 60; n++) { it.step(); if (n < 900 || n % 20) { if (n % 20 === 18) sea.draw(); continue }
    calls = []; sea.draw(); lens.setFromProjectionMatrix(m.multiplyMatrices(sea.camera.projectionMatrix, sea.camera.matrixWorldInverse)); each({it, sea, calls, lens, n}); calls = null }
  sea.dispose()
}
const point = (a, side, v) => { const L = side > 0 ? a.R : a.L, k = a.land - a.lift, q = a.lift + k * v, d = a.crown - L * (cos(a.lift) - cos(q)) / k, o = side * L * (sin(q) - sin(a.lift)) / k, C = cos(a.roll), S = sin(a.roll); return new V(a.px - a.s * (d * S + o * C), a.py + d * C - o * S, a.pz + a.c * (d * S + o * C)) }

// How many times its own half width a place is beside the line from the lens to somebody (beside in song-form.js)
const beside = (p, c, r, eye) => { const h = c.clone().sub(eye), L = h.length(), q = p.clone().sub(eye), t = q.dot(h.divideScalar(L)); return t <= 0 ? 9 : q.addScaledVector(h, -t).length() / Math.max(r * t / L, .001) }
// Each drawn or waiting piece of a kind with places on it. kinds = the meshes in the order of song-form.js
function pieces(song, kinds, mesh, each) {
  const A = mesh.geometry.attributes.a.array, B = mesh.geometry.attributes.b.array, by = new Map(song.arches.map(a => [a.i, a])), kind = kinds.indexOf(mesh)
  for (let i = 0; i < mesh.geometry.instanceCount; i++) { const [k, side, from, to] = A.subarray(i * 4, i * 4 + 4), a = by.get(k); if (!a) continue
    for (const p of kind === 7 ? [point(a, 1, 0)] : kind === 6 ? [point(a, 1, 1).add(point(a, -1, 1)).multiplyScalar(.5)] : kind < 4 ? [0, .25, .5, .75, 1].map(x => point(a, side, from + (to - from) * x)) : [point(a, side, from)]) each(p, a, B[i * 4 + 3]) }
}

for (const seed of [3, 21]) test(`sea ${seed}: nothing is called for of which nothing is left, and no kind of piece of the song's building that stands nowhere near the picture`, () => {
  let called = 0, empty = 0; const none = new Map()
  watch(seed, 48, ({sea, calls, lens}) => {
    for (const c of calls) if (!c.all || !c.copies) { const k = c.o.parent?.userData.figure || c.o.parent?.parent?.userData.figure ? "the giant" : `${c.o.geometry.type} ${c.o.id}`; none.set(k, (none.get(k) ?? 0) + 1) }
    const kinds = sea.scene.children.find(o => o.children.length === 10 && o.children.every(c => c.geometry.attributes.b && c.geometry.attributes.a))?.children; assert.ok(kinds, "the building is found")
    for (const mesh of kinds) if (calls.some(c => c.main && c.o === mesh)) { let near = Infinity; pieces(sea.water.song, kinds, mesh, p => { near = Math.min(near, Math.max(...lens.planes.slice(0, 4).map(q => -q.distanceToPoint(p)))) }); called++; if (near > 48) empty++ } })
  assert.ok(called > 60, `${called} calls`); assert.deepEqual([...none], [], "calls for nothing"); assert.equal(empty, 0, `${empty} of ${called} calls for kinds that stand nowhere near the picture`)
})

test("a kind of piece that stands in the picture is drawn, and one that stands in the light's picture casts", async () => {
  const {create} = await import("../public/sea/song.js"), lead = {position: new V(), velocity: new V(3, 0, 0), forward: new V(1, 0, 0)}, water = {uniforms: {uHeroPos: {value: lead.position}}, glsl: ""}, camera = new THREE.PerspectiveCamera(50, .49, .05, 220), lens = new THREE.Frustum(), m = new THREE.Matrix4()
  const part = create({water, THREE, camera, renderer: {getDrawingBufferSize: v => v.set(412, 860)}, seed: 17, reduced: false, quality: {name: "phone", detail: .55}}), kinds = part.object.children, seen = new Map(), cast = new Map(); let left = 0
  for (let n = 1; n < 3000; n++) {
    const beat = n % 37 === 0, x = n / 20; lead.position.x = x; part.step({t: n / 60, dt: 1 / 60, music: {beat, kick: beat ? .9 : .3, hitKick: beat ? 1 : 0, hitSnare: n % 37 === 14 ? .9 : 0, low: .6, level: .75, air: .5, pres: .5, harmonic: .5, airy: .3, spark: .5, intimacy: 0, hush: 0, gather: 0, release: 0}, lead, camera, life: .7})
    if (n < 900 || n % 25) continue
    const a = n * .37; camera.position.set(x - 20 + 34 * cos(a), 6 + 9 * sin(n * .11), 34 * sin(a)); camera.lookAt(x - 30 + 20 * sin(n), 6, 10 * cos(n)); camera.updateMatrixWorld(); part.draw({camera, lead}); lens.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const u = kinds[0].material.uniforms, eye = camera.position, box = new V(x - 30 + 30 * cos(a * 3), 5, 8), lit = (p, r) => Math.abs(p.x - box.x) <= 9 + r && Math.abs(p.z - box.z) <= 9 + r
    for (const mesh of kinds) { let sure = null, falls = null; const k = kinds.indexOf(mesh); pieces(water.song, kinds, mesh, (p, a, b3) => { if (b3 < .3 || !(a.set > .97) || !(a.next?.set > .97) || a.gone || k === 6) return
        const free = p.distanceTo(eye) > u.uGive.value * 1.4 && beside(p, lead.position, 2, eye) > 2.5 && beside(p, u.uTrail.value, 2, eye) > 2.5; if (!free) return; if (lens.planes.slice(0, 4).every(q => q.distanceToPoint(p) > .6)) sure = p; if (lit(p, -.5)) falls = p })
      if (sure) { seen.set(k, (seen.get(k) ?? 0) + 1); assert.ok(mesh.visible, `step ${n}: kind ${k} at ${sure.toArray().map(x => x.toFixed(1))} stands in the picture and is not drawn`) } else if (mesh.geometry.instanceCount && !mesh.visible) left++
      if (falls) { cast.set(k, (cast.get(k) ?? 0) + 1); assert.ok(mesh.userData.sift(lit), `step ${n}: kind ${k} at ${falls.toArray().map(x => x.toFixed(1))} throws no shadow`) } } }
  part.dispose(); for (const k of [1, 2, 3, 5]) { assert.ok(seen.get(k) > 3, `kind ${k} was in sight ${seen.get(k)} times`); assert.ok(cast.get(k) > 3, `kind ${k} could cast ${cast.get(k)} times`) } assert.ok(left > 20, `${left} kinds were left out`)
})

test("an arch that has turned in its flight is looked for where it stands now, and one that the drums carry into the picture is drawn", async () => {
  const {createSight} = await import("../public/sea/song-sight.js"), value = x => ({value: x}), own = {uGive: value(0), uTrail: value(new V(0, 0, 900)), uBack: value(0), uStageOn: value(0), uStage: value({w: 1})}, water = {uniforms: {uHeroPos: value(new V(0, 0, 900))}}, sight = createSight(own, water), camera = new THREE.PerspectiveCamera(50, .5, .05, 400), m = new THREE.Matrix4()
  const a = {R: 10, L: 10, lift: 0, land: 1, crown: 0, roll: 0, px: 0, py: 0, pz: -60, c: 1, s: 0, hc: 0, hs: 1, set: 1, gone: 0}, bloom = ["bloom", 0, 1, .5, 0, .1, 0, 0]
  camera.updateMatrixWorld(); sight.look(camera, m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); assert.ok(sight.place(a, bloom)); assert.ok(sight.ball.center.x < -4 && Math.abs(sight.ball.center.z + 60) < 1e-6, "it turned a quarter")
  a.px = 24; assert.equal(sight.shows(a, bloom), false, "outside"); water.pulse = {reach: () => 6}; assert.equal(sight.shows(a, bloom), true, "the drums carry it in"); a.px = 60; assert.equal(sight.shows(a, bloom), false)
})
