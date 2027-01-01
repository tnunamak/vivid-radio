// The small creatures never shake, hop or whirl: measured against their own length, one sixtieth of a second to the next.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createSchool} = await import("../public/sea/life-school.js"), {createDrifters} = await import("../public/sea/life-drift.js"), {createParties} = await import("../public/sea/life-reef.js"), {ember} = await import("../public/sea/life-kinds.js")
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), dt = 1 / 60
const dice = s => () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 }, quiet = {release: 0, hush: 0, gather: 0, hitSwell: 0}
const context = (seed, more) => ({THREE, random: dice(seed), renderer: {getRenderTarget() {}, setRenderTarget() {}, render() {}, domElement: {height: 860}}, water: {uniforms: {}, glsl: ""}, quality: {amount: .7, detail: .6}, early: [], late: [], ...more})
// A lead on a winding way, and a lens that goes round it, so that the line between them sweeps over everything near.
function swim(each, seconds = 30, speed = 2.4) {
  const lead = {position: V(), velocity: V()}, camera = new THREE.PerspectiveCamera(50, .48, .1, 200), view = {R: V(), U: V(), B: V(), wide: .42}
  for (let n = 1; n < seconds * 60; n++) { const t = n * dt; lead.velocity.set(Math.sin(t * .4), .5 * Math.cos(t * .6), -Math.cos(t * .3)).multiplyScalar(speed); lead.position.addScaledVector(lead.velocity, dt)
    camera.position.copy(lead.position).add(V(Math.sin(t * .35) * 7, 1.5 + Math.sin(t * .5) * 3, Math.cos(t * .35) * 7)); camera.lookAt(lead.position); camera.updateMatrixWorld(); view.B.set(0, 0, -1).applyQuaternion(camera.quaternion); view.R.crossVectors(view.B, UP).normalize(); view.U.crossVectors(view.R, view.B)
    each({t, dt, n, lead, camera, life: 1, music: quiet}, view) }
}
test("the swarm goes the way its leader went, evenly, and does not slide back and hop on", () => {
  const ctx = context(5), loop = Array.from({length: 8}, (_, i) => [Math.cos(i * .785) * 7, 2 * Math.sin(i), 8 + 4 * Math.sin(i * .785)]), school = createSchool(ctx, {...ember, count: 40, shy: 1.9, dims: [2.6, 1.6, 1.8], clear: 2, size: .15, segments: [5, 4], phase: .3, pace: 1.5, home: [9, 9, 9], loop, stage: {free: 1e9, who: null, meet: null, beasts: []}})
  const [quad] = ctx.early[0], u = quad.material.uniforms; assert.match(quad.material.fragmentShader, /float x=\(ago\+uAgo\)\/0\.133333;/) // the line that is worked out again here
  const at = ago => { const x = (ago + u.uAgo.value) * 7.5, k = Math.floor(x), f = x - k, a = 1 - f, P = u.uPath.value; assert.ok(k >= 0); return V().addScaledVector(P[k], a ** 3).addScaledVector(P[k + 1], 3 * f ** 3 - 6 * f * f + 4).addScaledVector(P[k + 2], 3 * a ** 3 - 6 * a * a + 4).addScaledVector(P[k + 3], f ** 3).divideScalar(6) }
  let was = null, before = null, drawn = 0; school.on = true
  swim((frame, view) => { school.step(frame, view); school.draw(frame); if (frame.n < 400) return; if (!school.object.visible) { was = before = null; return } drawn++
    const p = at(.3).add(V(...school.at.toArray().map(Math.round))), go = was && p.clone().sub(was); if (go && before) assert.ok(go.distanceTo(before) < .03, `step ${frame.n}: ${go.distanceTo(before).toFixed(3)} m of knock`); before = go; was = p })
  assert.ok(drawn > 300, `seen in ${drawn} steps only`)
})
test("a butterfly flies round the line of sight that sweeps over it, and never changes side in one step", () => {
  for (const seed of [1, 2, 3, 4]) { const drift = createDrifters(context(seed)), was = new Map(), got = []; drift.step({t: 0, dt, n: 0, lead: {position: V(), velocity: V()}, camera: {position: V(0, 1.5, 7)}, life: 1})
    const mesh = drift.object.children[0].children // what is handed to the card
    swim(frame => { drift.step(frame, null); drift.draw(frame); const now = new Map(); for (const m of mesh) if (m.visible) { const {iPos, iMove} = m.geometry.attributes; for (let i = 0; i < m.geometry.instanceCount; i++) now.set(iMove.getW(i), [V(iPos.getX(i), iPos.getY(i), iPos.getZ(i)), iPos.getW(i)]) }
      if (frame.n > 2) for (const [id, [p, size]] of now) { const o = was.get(id); if (o && o.distanceTo(p) < 20) got.push(o.distanceTo(p) / size) } was.clear(); for (const [id, [p]] of now) was.set(id, p) })
    const most = got.reduce((a, b) => Math.max(a, b), 0); assert.ok(got.length > 1000 && most < .6, `seed ${seed}: ${most.toFixed(2)} lengths in one step, ${got.length} looked at`); drift.dispose() }
})
test("the near swimmers never whirl, hop or tremble", () => {
  let seen = 0
  for (const seed of [1, 2, 3]) { const reef = createParties(context(seed), {}), was = new Map(); reef.parties.forEach((p, i) => p.on = i % 3 !== 1)
    const pose = f => { const R = V().crossVectors(f.dir, UP).normalize(), U = V().crossVectors(R, f.dir); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.dir, U, R)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), f.bank)) }
    swim((frame, view) => { reef.step({...frame, lead: {...frame.lead}}, view); for (const p of reef.parties) for (const f of p.fish) { const o = was.get(f), q = pose(f); if (f.gone) { was.delete(f); continue }
      if (o && frame.n > 5 && o.p.distanceTo(f.pos) < 8) { seen++; const turn = q.angleTo(o.q) * 57.3, go = f.pos.clone().sub(o.p); assert.ok(turn < 4.5, `seed ${seed} step ${frame.n}: ${p.kind.name} turned ${turn.toFixed(1)} degrees`); if (o.go) assert.ok(go.distanceTo(o.go) / f.long < .02, `seed ${seed} step ${frame.n}: ${p.kind.name} knocked by ${(go.distanceTo(o.go) / f.long).toFixed(3)} of its length`); o.go = go; o.p.copy(f.pos); o.q = q } else was.set(f, {p: f.pos.clone(), q}) } }, 40) }
  assert.ok(seen > 20000, `${seen}`)
})
