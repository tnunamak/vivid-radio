// In a loud part the school of fish is in the picture, also after the song's fall, and swims with the drums.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createSchool} = await import("../public/sea/life-school.js"), {ember} = await import("../public/sea/life-kinds.js")
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), dt = 1 / 60, quiet = {release: 0, hush: 0, gather: 0, hitSwell: 0, hitKick: 0, hitSnare: 0}
const dice = s => () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 }
// A lead on a winding way and a lens that goes round it. At 20 s both fall 640 m and the lens is left 40 m behind, then races after. Loud from 12 to 32 s.
function swim(seed, each, {reduced = false, drum = () => quiet} = {}) {
  const ctx = {THREE, reduced, random: dice(seed), renderer: {getRenderTarget() {}, setRenderTarget() {}, render() {}, domElement: {height: 860}}, water: {uniforms: {}, glsl: ""}, quality: {amount: .7, detail: .6}, early: [], late: []}
  const loop = Array.from({length: 8}, (_, i) => [Math.cos(i * .785 + seed) * 7, 3 * Math.sin(i * 1.57 + seed), 8 + 4 * Math.sin(i * .785)])
  const school = createSchool(ctx, {...ember, count: 40, shy: 1.9, dims: [2.6, 1.6, 1.8], clear: 2, size: .15, segments: [5, 4], phase: seed * .17 % 1, pace: 1.5, home: [Math.cos(seed) * 30, seed * 5 - 10, 30], loop, stage: {free: 1e9, who: null, meet: null, beasts: []}}), u = ctx.early[0][0].material.uniforms
  const lead = {position: V(), velocity: V()}, camera = new THREE.PerspectiveCamera(50, .485, .1, 200), view = {R: V(), U: V(), B: V(), wide: .42}; let behind = 0, a = 0
  for (let n = 0; n < 32 * 60; n++) { const t = n * dt, fall = n === 20 * 60; lead.velocity.set(Math.sin(t * .4), .5 * Math.cos(t * .6), -Math.cos(t * .3)).multiplyScalar(3); lead.position.addScaledVector(lead.velocity, dt)
    if (fall) { lead.position.add(V(400, -500, 0)); behind = 40 } if (t > 23) behind = Math.max(0, behind - 22 * dt)
    a += .35 * dt * 8 / (8 + behind); camera.position.copy(lead.position).add(V(Math.sin(a), .2 + .4 * Math.sin(t * .5), Math.cos(a)).multiplyScalar(8 + behind)); camera.lookAt(lead.position); camera.updateMatrixWorld(); view.B.set(0, 0, -1).applyQuaternion(camera.quaternion); view.R.crossVectors(view.B, UP).normalize(); view.U.crossVectors(view.R, view.B)
    school.on = t > 12; const frame = {t, dt, n, lead, camera, life: 1, music: drum(t)}; school.step(frame, view); school.draw(frame)
    // the line they swim on as it is handed to the card: where those are that follow the leader by `late` seconds
    const line = late => { const x = (late + u.uAgo.value) * 7.5, k = Math.floor(x), f = x - k, a = 1 - f, P = u.uPath.value; return V().addScaledVector(P[k], a ** 3).addScaledVector(P[k + 1], 3 * f ** 3 - 6 * f * f + 4).addScaledVector(P[k + 2], 3 * a ** 3 - 6 * a * a + 4).addScaledVector(P[k + 3], f ** 3).divideScalar(6).add(V(...school.at.toArray().map(Math.round))) }
    each({t, fall, lead, camera, school, line, inside: (p, far = 30) => { const d = p.distanceTo(camera.position), q = p.clone().project(camera); return q.z < 1 && d < far && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 }}) }
}
test("called, the school is in the picture within three seconds, stays, and falls along", () => {
  for (const seed of [1, 2, 3, 4]) { let first = 0, there = 0, all = 0, was = null
    swim(seed, ({t, fall, lead, school, line, inside}) => {
      if (school.on && inside(school.at)) { first ||= t } if (t > 15) { all++; if (inside(school.at)) there++ }
      if (t > 20) assert.ok(school.at.distanceTo(lead.position) < 50, `seed ${seed}, ${t.toFixed(1)} s: ${school.at.distanceTo(lead.position).toFixed(0)} m from the lead`)
      const now = [.05, .5, 1, 1.5].map(late => { const p = line(late); return {p: p.clone().sub(lead.position), in: inside(p, 62)} }); if (was && !fall && t > 1) now.forEach((q, i) => { if (school.object.visible && (q.in || was[i].in)) assert.ok(q.p.distanceTo(was[i].p) < 1, `seed ${seed}, ${t.toFixed(2)} s: hops ${q.p.distanceTo(was[i].p).toFixed(1)} m in sight`) }); was = now })
    assert.ok(first && first < 15, `seed ${seed}: first seen ${first}`); assert.ok(there > all * .75, `seed ${seed}: in the picture ${there} of ${all} steps`) }
})
test("a kick runs through the school and comes back, a snare turns it over, and between them it is still", () => {
  const at = [26, 27, 28, 29], drum = t => { const k = at.findIndex(a => t >= a - 1e-6 && t < a + .1); return k < 0 ? quiet : {...quiet, [k % 2 ? "hitSnare" : "hitKick"]: Math.max(0, 1 - (t - at[k]) * 10)} }
  const run = o => { const got = []; swim(2, ({t, line, camera}) => { if (t > 25) got.push([t, line(.05), line(1.3), camera.position.distanceTo(line(.05))]) }, o); return got }
  const still = run({}), played = run({drum}), apart = late => t => { const i = still.findIndex(r => r[0] >= t - 1e-6); return still[i][late].distanceTo(played[i][late]) }, nose = apart(1), tail = apart(2)
  assert.equal(nose(25.95), 0); assert.ok(nose(26.1) > .8, `kick at the nose: ${nose(26.1)} m`); assert.ok(tail(26.1) < .05, "the tail waits"); assert.ok(tail(26.63) > .8, `kick at the tail: ${tail(26.63)} m`); assert.ok(nose(26.9) < .1, "and it comes back")
  assert.ok(nose(27.5) > .8 && Math.abs(nose(27.5) - nose(27.95)) < .05, "turned over, it waits there"); const i = still.findIndex(r => r[0] >= 28.95), j = still.findIndex(r => r[0] >= 29.5), side = k => played[k][1].clone().sub(still[k][1]); assert.ok(side(i).distanceTo(side(j)) > 1.6, `the next snare turns it ${side(i).distanceTo(side(j))} m`)
  for (const [k, r] of run({drum, reduced: true}).entries()) assert.ok(r[1].distanceTo(still[k][1]) < 1e-9, "less motion adds nothing")
})
