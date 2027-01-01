// The lens among walls. Made-up rooms without end, a round opening in every wall, and the real director and the real hand swim through them, without a picture and to
// made-up music. She goes through the openings; the lens stands some metres to one side of her way and once went through the wall beside them.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const director = await import("../public/sea/director.js"), hand = await import("../public/sea/hand.js")
const hash = (...n) => { let h = 2166136261; for (const x of n) h = Math.imul(h ^ x + 977, 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296 }
const LOUD = {level: .85, low: .7, air: .5, pres: .5, kick: .5, intimacy: .1, hush: 0}, SOFT = {level: .3, low: .08, air: .06, pres: .06, kick: 0, intimacy: .8, hush: .3}

// Rooms like boxes, SIZE metres wide, with walls 1.4 m thick. Half of them hold a small round world.
function ride(seed, SIZE, seconds) {
  const clear = (x, y, z) => { const p = [x + SIZE / 2, y + SIZE / 2, z + SIZE / 2], I = p.map(v => Math.floor(v / SIZE)); let best = 60
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) { const w = [...I]; w[a] += s; const off = Math.abs(p[a] - w[a] * SIZE) - .7, u = (a + 1) % 3, v = (a + 2) % 3, rim = Math.hypot(p[u] - (I[u] + .5) * SIZE, p[v] - (I[v] + .5) * SIZE) - SIZE * (.3 + .14 * hash(...w, a, seed)); best = Math.min(best, rim < 0 ? Math.hypot(Math.max(off, 0), rim) : off) }
    return best }
  const places = (x, y, z, r, out) => { out.length = 0; const I = [x, y, z].map(v => Math.round(v / SIZE)), far = w => Math.hypot(w.x - x, w.y - y, w.z - z); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const c = [I[0] + i, I[1] + j, I[2] + k]; if (hash(...c, seed, 5) < .5) out.push({id: c.join(), kind: "world", radius: 2, x: c[0] * SIZE, y: c[1] * SIZE, z: c[2] * SIZE, seed: 0}) } out.sort((a, b) => far(a) - far(b)); return out.length }
  const camera = new THREE.PerspectiveCamera(50, seed % 2 ? 448 / 819 : 16 / 9, .05, 220), water = {uniforms: {uWave: {value: new THREE.Vector4()}, uWaveFade: {value: 0}}, cues: [], clear, places}
  let r = 9 + seed * 7919; const random = () => (r = r * 16807 % 2147483647) / 2147483647, frame = {t: 0, dt: 1 / 60, n: 0, dial: .5, camera, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  const parts = [director.create({THREE, water, camera, random, seed, quality: {detail: 1}}), hand.create({camera, water})], P = frame.lead.position, c = camera.position, was = c.clone(), q = camera.quaternion.clone(), got = {through: [], hidden: 0, steps: 0, fast: 0, turn: 0, near: 99, rooms: new Set()}
  for (let n = 1, inside = false; n <= seconds * 60; n++) {
    frame.n = n; frame.t = n / 60; frame.music = {build: 0, after: 0, gather: 0, release: 0, spark: 0, hitSnare: 0, hitSwell: 0, harmonic: .5, airy: .4, ...(n / 1800 % 2 < 1 ? LOUD : SOFT), beat: n % 30 === 0, hitKick: 0}; for (const part of parts) part.step(frame)
    if (n > 300) { const solid = clear(c.x, c.y, c.z) < 0; if (solid && !inside) got.through.push(+(n / 60).toFixed(1)); inside = solid; got.steps++; got.fast = Math.max(got.fast, c.distanceTo(was) * 60); got.turn = Math.max(got.turn, camera.quaternion.angleTo(q) * 3437.7); got.near = Math.min(got.near, c.distanceTo(P)); got.rooms.add([P.x, P.y, P.z].map(x => Math.round(x / SIZE)).join())
      for (let k = .1; k < 1; k += .1) if (clear(c.x + (P.x - c.x) * k, c.y + (P.y - c.y) * k, c.z + (P.z - c.z) * k) < 0) { got.hidden++; break } }
    was.copy(c); q.copy(camera.quaternion)
  }
  return got
}
const rides = [[1, 26], [2, 26], [4, 26], [8, 26], [2, 44], [4, 44], [7, 44], [8, 44]].map(([seed, size]) => ({name: `rooms of ${size} m, seed ${seed}`, ...ride(seed, size, 90)})), sum = f => rides.reduce((n, r) => n + f(r), 0)

test("the lens never goes through a wall, and she goes from room to room", () => {
  for (const r of rides) assert.deepEqual(r.through, [], r.name + ": through a wall at these seconds")
  assert.ok(sum(r => r.rooms.size) >= 24, `she was in ${sum(r => r.rooms.size)} rooms`)
})

test("nor does it lose her behind one: it follows her through the opening", () => {
  const share = sum(r => r.hidden) / sum(r => r.steps); assert.ok(share < .05, `hidden for ${(share * 100).toFixed(1)} % of the ride`)
})

test("and it stays calm meanwhile: it neither darts, nor whirls, nor comes close", () => {
  for (const r of rides) { assert.ok(r.fast < 10, `${r.name}: ${r.fast.toFixed(1)} metres a second`); assert.ok(r.turn < 60, `${r.name}: ${r.turn.toFixed(0)} degrees a second`); assert.ok(r.near > 3.3, `${r.name}: ${r.near.toFixed(1)} m from her`) }
})
