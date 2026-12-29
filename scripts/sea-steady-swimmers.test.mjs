import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createHost} = await import("../public/sea/life-host.js"), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// The company that crosses the picture. Counted: how often in a second the way of one of them, against its own
// quarter-second mean, changes side by more than a pixel. A swimmer does that once or twice, one that shakes on the spot ten times.
function shakes(clear) {
  let now = 0
  let s = 5; const random = () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 }, dreams = Object.fromEntries(["moth", "silk", "plume", "bone"].map(k => [k, {long: 1, rate: 1}])), water = {loud: 1, burst: 0, clear: (x, y, z) => clear(now, x, y, z)}
  const host = createHost({random, water, quality: {amount: .7}}, dreams), camera = new THREE.PerspectiveCamera(50, .5, .1, 200), lead = {position: V(0, 0, -10), velocity: V()}, view = {R: V(1), U: V(0, 1), B: V(0, 0, -1), wide: .5}; camera.updateMatrixWorld()
  const tracks = new Map(); let count = 0, worst = 0
  for (let n = 1; n < 60 * 40; n++) { now = n; host.step({t: n / 60, dt: 1 / 60, lead, camera, n}, view); if (n < 120) continue
    for (const f of host.company) { const p = f.pos, k = 965 / Math.max(1, -p.z), r = tracks.get(f) ?? tracks.set(f, {row: [], hits: []}).get(f); if (Math.abs(p.x * k) > 240) { r.row = []; continue }
      r.row.push([p.x * k, p.y * k]); if (r.row.length > 15) r.row.shift(); if (r.row.length < 15) continue
      const d = [0, 1].map(i => r.row[7][i] - r.row.reduce((a, x) => a + x[i], 0) / 15); if (Math.hypot(...d) > 1 && (!r.last || d[0] * r.last[0] + d[1] * r.last[1] < 0)) { r.last = d; r.hits.push(n) }
      while (n - r.hits[0] > 60) r.hits.shift(); if (r.hits.length >= 5) count++; worst = Math.max(worst, r.hits.length) } }
  return {count, worst}
}
test("a swimmer at the very edge of a wall, now blocked and now free, glides and does not shake on the spot", () => {
  const r = shakes((n, x) => Math.floor(n / 12) % 2 ? .3 + .1 * x : 9); assert.equal(r.count, 0, JSON.stringify(r)) // both looks, for the way ahead and for the wall, fall now on one side and now on the other
})
