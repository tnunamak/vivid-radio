// The swimmers that cross the picture never whirl round their own length, and none appears from nothing: the whole sea, in a made song and, where
// the recordings are at hand (SEA_TAPES, they are private), in real ones.
import test from "node:test"
import assert from "node:assert/strict"
import {existsSync, readFileSync} from "node:fs"
import {homedir} from "node:os"
import {open, THREE} from "./sea-calm-kit.mjs"

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), F = V(), R = V(), U = V(), m = new THREE.Matrix4(), roll = new THREE.Quaternion(), ALONG = V(1, 0, 0)
// The body as the shader lays it: nose along the heading, its right side square to world up, then the bank.
const pose = f => { F.copy(f.dir); R.crossVectors(F, UP).normalize(); U.crossVectors(R, F); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(F, U, R)).multiply(roll.setFromAxisAngle(ALONG, f.bank)) }
function watch(seed, steps, rows) {
  const it = open(seed), host = it.sea.scene.children.find(o => o.userData.host).userData.host, was = new Map(); let most = 0, who = "", seen = 0, pop = 0
  if (rows) it.plan.splice(0, rows.length, ...rows)
  for (let n = 0; n < steps; n++) { it.step(); const high = 860 / 2 / Math.tan(it.camera.fov * Math.PI / 360)
    for (const f of host.list) { const px = f.long * f.show * high / Math.max(.3, f.pos.distanceTo(it.camera.position)), q = pose(f), o = was.get(f)
      if (o && px > 20 && o.px > 20) { seen++; const turn = q.angleTo(o.q) * 57.3; if (turn > most) { most = turn; who = `${f.kind} of ${px.toFixed()} pixels, step ${n}` } } if (o && n > 2 && f.pos.distanceTo(o.at) < 60) pop = Math.max(pop, f.pos.distanceTo(o.at) > 3 && !f.star ? px : 0); was.set(f, {q, px, at: f.pos.clone()}) } }
  it.sea.dispose?.(); return {most, who, seen, pop}
}
const check = r => { assert.ok(r.seen > 2000, `${r.seen} seen`); assert.ok(r.most < 5, `${r.who}: ${r.most.toFixed(1)} degrees in one step`); assert.ok(r.pop < 1, `one stood there from one step to the next, ${r.pop.toFixed(1)} pixels long`) }
test("in a made song no swimmer over 20 pixels turns by more than five degrees in a sixtieth of a second", () => { for (const seed of [3, 8]) check(watch(seed, 1300)) })
const tapes = process.env.SEA_TAPES ?? homedir() + "/.local/share/jj-sea/songs-60/tapes"
for (const [song, seed, steps] of [["not-on-purpose", 35, 1100], ["bedtime", 7, 1480]]) { const file = `${tapes}/${song}-60.json`
  test(`nor in a real one: ${song}`, {skip: !existsSync(file) && "the recording is not here"}, () => check(watch(seed, steps, JSON.parse(readFileSync(file, "utf8")).rows))) }
