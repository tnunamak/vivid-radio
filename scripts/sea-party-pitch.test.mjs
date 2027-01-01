// A swimmer's body is drawn round "world up". Nose straight up or down it would whirl round its own length, so a heading never goes through there.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {steer} = await import("../public/sea/life-reef.js"), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0)
const body = d => { const R = V().crossVectors(d, UP).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, V().crossVectors(R, d), R)) }
const widest = (from, way, steps = 600) => { const f = {dir: from.clone().normalize()}; let was = body(f.dir), most = 0; for (let n = 0; n < steps; n++) { steer(f, way(n), 1.9, 1 / 60); assert.ok(Math.abs(f.dir.length() - 1) < 1e-9 && Math.abs(f.dir.y) < .81); const q = body(f.dir); most = Math.max(most, q.angleTo(was) * 57.3); was = q } return {most, dir: f.dir} }
test("a way straight up, straight down or right back never whirls the body", () => {
  for (const way of [V(0, 1, 0), V(0, -1, 0), V(-1, 0, 0), V(-.01, 3, .01), V(-1, 2, 0)]) { const {most} = widest(V(1, 0, 0), () => way); assert.ok(most < 2.6, `${way.toArray()} turned it ${most} degrees in one step`) }
  assert.ok(widest(V(1, 0, 0), n => V(Math.cos(n / 40) * .1, 1, Math.sin(n * 7) * .1)).most < 2.6)
})
test("a way that changes its mind at every step does not shake the heading", () => {
  const f = {dir: V(1, 0, 0)}; let turns = 0, last = 0
  for (let n = 0; n < 300; n++) { const z = f.dir.z; steer(f, V(-1, 0, n % 2 ? .02 : -.02), 1.9, 1 / 60); const s = f.dir.z - z; if (Math.abs(s) > .004 && s * last < 0) turns++; if (Math.abs(s) > .004) last = s }
  assert.ok(turns <= 1, `${turns} changes of side`); assert.ok(f.dir.x < -.99, `still at ${f.dir.toArray()}`)
})
test("it does get where it wants to go", () => { const {dir} = widest(V(1, 0, 0), () => V(-.3, .4, 1)); assert.ok(dir.dot(V(-.3, .4, 1).normalize()) > .999) })
