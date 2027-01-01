// The ordinary filming of the sea: for most of an evening nothing great happens, and then the lens must be a pleasure for hours. The real director and the real hand
// swim through a water full of round worlds, without a picture, to a song that is loud and quiet in turns.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const director = await import("../public/sea/director.js"), hand = await import("../public/sea/hand.js")
const CELL = 34, hash = (...n) => { let h = 2166136261; for (const x of n) h = Math.imul(h ^ x + 977, 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296 }
const middle = (a, k = .5) => a.toSorted((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))]
const LOUD = {level: .85, low: .7, air: .5, pres: .5, kick: .5, intimacy: .1, hush: 0}, SOFT = {level: .3, low: .08, air: .06, pres: .06, kick: 0, intimacy: .8, hush: .3}

// Half a minute of each, in turns. what(n) = the music of step n.
function ride(seed, seconds, what = n => n / 1800 % 2 < 1 ? LOUD : SOFT) {
  const cells = new Map(), cell = (i, j, k) => { const key = `${i},${j},${k}`; if (!cells.has(key)) { const h = m => hash(i, j, k, seed, m); cells.set(key, h(0) < .55 && (i || j || k) ? {id: key, kind: "world", radius: 2.5 + 9 * h(1) ** 2, x: (i + .2 + .6 * h(2)) * CELL, y: (j + .2 + .6 * h(3)) * CELL, z: (k + .2 + .6 * h(4)) * CELL, focus: h(5)} : null) } return cells.get(key) }
  const near = (x, y, z, R, each) => { const [a, b, c] = [x, y, z].map(v => Math.floor(v / CELL)); for (let i = a - R; i <= a + R; i++) for (let j = b - R; j <= b + R; j++) for (let k = c - R; k <= c + R; k++) { const w = cell(i, j, k); if (w) each(w, Math.hypot(x - w.x, y - w.y, z - w.z) - w.radius) } }
  const clear = (x, y, z) => { let best = 60; near(x, y, z, 1, (_, gap) => { best = Math.min(best, gap) }); return best }
  const camera = new THREE.PerspectiveCamera(50, 448 / 819, .05, 220), water = {uniforms: {uWave: {value: new THREE.Vector4()}, uWaveFade: {value: 0}}, cues: [], clear, places(x, y, z, r, out) { out.length = 0; near(x, y, z, Math.min(3, Math.ceil(r / CELL)), (w, gap) => { if (gap < r) out.push(w) }); return out.length }}
  let r = 9 + seed * 7919; const random = () => (r = r * 16807 % 2147483647) / 2147483647, frame = {t: 0, dt: 1 / 60, n: 0, dial: .5, camera, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  const parts = [director.create({THREE, water, camera, random, seed, quality: {detail: 1}}), hand.create({camera, water})], P = frame.lead.position, got = {far: [], turn: [], pull: [], shots: 0, minutes: (seconds - 8) / 60, inside: 0}; let q = null, far = 0, idea = ""
  for (let n = 1; n <= seconds * 60; n++) {
    frame.n = n; frame.t = n / 60; frame.music = {build: 0, after: 0, gather: 0, release: 0, spark: 0, hitSnare: 0, hitSwell: 0, harmonic: .5, airy: .4, ...what(n), beat: n % 30 === 0, hitKick: 0}; for (const part of parts) part.step(frame)
    const d = camera.position.distanceTo(P); if (n > 480) { got.far.push([n, d]); got.turn.push([n, camera.quaternion.angleTo(q) * 3437.7]); got.pull.push(Math.log(d / far) * 60); if (parts[0].idea !== idea) got.shots++; if (clear(camera.position.x, camera.position.y, camera.position.z) < 0) got.inside++ }
    idea = parts[0].idea; far = d; q = camera.quaternion.clone()
  }
  return got
}
const rides = [1, 2, 3, 4, 5, 6].map(seed => ride(seed, 128)), quietly = n => n / 1800 % 2 > 1.3, loudly = n => n / 1800 % 2 > .3 && n / 1800 % 2 < 1 // once the lens has heard it

test("a shot lasts: the lens does not begin another before one could look at it", () => {
  const shots = rides.reduce((n, r) => n + r.shots, 0) / rides.reduce((n, r) => n + r.minutes, 0); assert.ok(shots < 7, `${shots.toFixed(1)} shots a minute`)
})

test("while the music rests the lens nearly rests too, so that one small thing can be seen to move", () => {
  const turn = of => middle(rides.flatMap(r => r.turn.filter(([n]) => of(n)).map(x => x[1]))), quiet = turn(quietly); assert.ok(quiet < 6, `it turns ${quiet.toFixed(1)} degrees a second`)
})

test("the distance follows the song: further back in the loud part, nearer in the whisper, and never on top of the jellyfish", () => {
  const far = of => middle(rides.flatMap(r => r.far.filter(([n]) => of(n)).map(x => x[1]))), loud = far(loudly), quiet = far(quietly), least = middle(rides.flatMap(r => r.far.map(x => x[1])), .02)
  assert.ok(loud > quiet * 1.1, `${loud.toFixed(1)} m and ${quiet.toFixed(1)} m`); assert.ok(loud > 16, `${loud.toFixed(1)} m`); assert.ok(least > 9, `${least.toFixed(1)} m`)
})

test("nothing that comes between makes the lens dart in", () => {
  const darts = rides.reduce((n, r) => n + r.pull.filter((x, i) => x < -.3 && !(r.pull[i - 1] < -.3)).length, 0), quickest = Math.min(...rides.flatMap(r => r.pull)); assert.ok(quickest > -.5 && darts <= rides.length / 2, `${darts} times, at the most ${Math.round(-quickest * 100)} % a second`)
  assert.equal(rides.reduce((n, r) => n + r.inside, 0), 0, "nor does it go through anything")
})
