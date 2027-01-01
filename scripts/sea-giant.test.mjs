// The great one that swims past behind the jellyfish rows with the drums, and it is there when the song lets go.
// Only the animals run here, beside a lead that swims straight on, so a minute of song takes a moment.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createGiant} = await import("../public/sea/life-giant.js"), V = (...a) => new THREE.Vector3(...a)
// Drums as people play them: no two gaps in a row are alike. The snare falls between the kicks.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], kicks = new Set(), snares = new Set(); for (let n = 20, i = 0; n < 9000; n += GAPS[i++ % GAPS.length]) { kicks.add(n); snares.add(n + 13) }
const since = (set, n) => { for (let k = 0; k < 400; k++) if (set.has(n - k)) return k; return 400 }
function open({seed = 3, cues = [], loud = .9, reduced = false, drums = () => true} = {}) {
  let s = seed, n = 0; const random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const camera = new THREE.PerspectiveCamera(50, 412 / 860, .05, 220), lead = {position: V(), velocity: V(0, 0, -1.2), forward: V(0, 0, -1)}, water = {cues, loud, burst: 0, leap: {count: 0}, dive: {stage: null, k: 0, active: false, next: null}, uniforms: {uSun: {value: V(0, 1, 0)}}}
  const giant = createGiant({THREE, random, water, camera, reduced, quality: {amount: .5, detail: .5}}), view = {R: V(1, 0, 0), U: V(0, 1, 0), B: V(0, 0, -1), A: V(0, 0, -1), wide: .42}, seen = V()
  return {giant, whale: giant.whale, rays: giant.rays, long: giant.list[0], flock: giant.list.slice(7), water, lead, camera, get n() { return n }, get t() { return n / 60 },
    step() { const hit = drums(n), frame = {t: n / 60, dt: 1 / 60, n, life: .5, lead, camera, music: {hitKick: hit && kicks.has(n) ? 1 : 0, hitSnare: hit && snares.has(n) ? 1 : 0, beat: hit && kicks.has(n)}}; n++
      lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add(V(0, 0, 9)); camera.updateMatrixWorld(); giant.step(frame, view); giant.draw(frame) },
    run(seconds, each) { for (let i = 0; i < seconds * 60; i++) { this.step(); each?.() } },
    inPicture(p) { seen.copy(p).applyMatrix4(camera.matrixWorldInverse); if (seen.z > 0) return false; seen.applyMatrix4(camera.projectionMatrix); return Math.abs(seen.x) < 1 && Math.abs(seen.y) < 1 }}
}
// When the pose that is drawn runs fastest: the pulls.
function pulls(it, body, seconds, when = () => true) { const at = []; let was = null, fast = false; it.run(seconds, () => { const p = body.stroke ?? body.phase, v = was === null ? 0 : (p - was) * 60; was = p; const now = v > 5; if (now && !fast && when()) at.push(it.n - 1); fast = now }); return at }

test("the great one's oars come down with the kick, however unevenly it falls, and every pull pushes the body on", () => {
  const it = open(); it.run(1); it.whale.come(); const at = pulls(it, it.long, 16, () => it.whale.out && it.t > 4)
  assert.ok(at.length >= 7, `${at.length} strokes`); for (const n of at) assert.ok(since(kicks, n) <= 6, `a stroke ${since(kicks, n)} steps after the kick`)
  const still = open({drums: n => n < 600}); still.run(1); still.whale.come(); let quick = 0, slow = 0; still.run(17, () => { if (still.whale.out && still.t > 4 && still.t < 10) quick = Math.max(quick, still.whale.thrust); if (still.t > 15) slow = Math.max(slow, still.whale.thrust) }); assert.ok(quick > 2.5 && slow < .2, `${quick}, ${slow}`)
})
test("the flight that follows the lead beats its wings with the snare", () => {
  const it = open(); it.run(1); it.rays.come(); const at = pulls(it, it.flock[0], 20, () => it.rays.out && it.t > 5)
  assert.ok(at.length >= 8, `${at.length} beats`); for (const n of at) assert.ok(since(snares, n) <= 8, `${since(snares, n)} steps after the snare`)
})
test("in a quiet song, without drums or with less motion nothing jerks: it rows at its own slow pace", () => {
  for (const how of [{loud: .1}, {reduced: true}, {drums: () => false}]) { const it = open({...how, cues: how.reduced ? [{t: 14, size: 1}] : []}); it.run(1); it.whale.come(); let was = null, top = 0, drive = 0; it.run(18, () => { if (was !== null && it.t > 3) top = Math.max(top, (it.long.stroke - was) * 60); was = it.long.stroke; drive = Math.max(drive, it.long.drive) }); assert.ok(top > .2 && top < 3.2 && drive < 1, `${JSON.stringify(how)}: ${top}, ${drive}`) }
})
test("it is in the picture when the song lets go: oars folded before, thrown open exactly then, and at no other time", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) { const it = open({seed, cues: [{t: 40, size: 1}]}), log = []; it.run(50, () => log.push({t: it.t, out: it.whale.out, drive: it.long.drive, push: it.whale.thrust, here: it.inPicture(it.long.pos)}))
    const near = (a, b) => log.filter(x => x.t > 40 + a && x.t <= 40 + b); assert.ok(near(-.1, 2).every(x => x.out), `seed ${seed}: it did not come`); assert.ok(near(-.5, 1.2).filter(x => x.here).length > 60, `seed ${seed}: it is not seen`)
    assert.ok(near(-.2, 0).every(x => x.drive > 3), `seed ${seed}: it does not hold its oars`); assert.ok(near(.4, 9).every(x => x.drive < 1.2)); assert.ok(log.filter(x => x.t < 37.9).every(x => x.drive < 1)); assert.ok(Math.max(...near(0, .1).map(x => x.push)) > 9 && Math.max(...near(-1, -.05).map(x => x.push)) < 4) }
})
test("after a fall into another place it is there as the place opens, and not left behind", () => {
  for (const seed of [1, 2, 3, 4]) { const it = open({seed, cues: [{t: 20, size: 1}]}), D = it.water.dive; D.next = 20; it.run(8); it.whale.come(); it.run(9); D.active = true; D.k = 1; it.run(3.3)
    it.water.leap.count++; D.stage = "inside"; it.step(); it.lead.position.x += 600; it.run(2.4); D.stage = "open"; let folded = 0, far = 0, seen = 0; it.run(2.1, () => { far = Math.max(far, it.long.pos.distanceTo(it.lead.position)); folded = Math.max(folded, it.long.drive) }); it.run(1.6, () => { if (it.inPicture(it.long.pos)) seen++ })
    assert.ok(it.whale.out && far < 70, `seed ${seed}: ${far} m away`); assert.ok(folded > 3 && it.long.drive < 1.2, `seed ${seed}: ${folded}, ${it.long.drive}`); assert.ok(seen > 60, `seed ${seed}: seen for ${seen} steps`) }
})
test("if it could not set out unseen, it never appears in the middle of the new place", () => {
  const it = open({cues: [{t: 20, size: 1}]}), D = it.water.dive; D.next = 20; it.run(18); let stone = true; it.water.places = (x, y, z, r, into) => { into.length = 0; if (stone) into.push({id: "figure", x: it.lead.position.x, y: it.lead.position.y - 24, z: it.lead.position.z - 60, radius: 30}); return into.length }
  D.active = true; D.k = 1; it.run(2.3); it.water.leap.count++; D.stage = "inside"; it.run(2.4); D.stage = "open"; it.run(1); assert.ok(!it.whale.out, "the stone giant did not hold it"); stone = false; let first = null; it.run(70, () => { if (it.whale.out) first ??= it.whale.go }); assert.ok(first !== null && first < .2, `it begins at ${first}`)
})
test("a stone giant beside the picture does not keep it from the big moment", () => {
  const it = open({cues: [{t: 20, size: 1}]}), D = it.water.dive; D.next = 20; it.water.places = (x, y, z, r, into) => { into.length = 0; into.push({id: "figure", x: it.lead.position.x, y: it.lead.position.y + 76, z: it.lead.position.z - 100, radius: 30}); return 1 }
  it.run(18); D.active = true; D.k = 1; it.run(2.3); it.water.leap.count++; D.stage = "inside"; it.run(2.4); D.stage = "open"; let seen = 0; it.run(4, () => { if (it.whale.out && it.inPicture(it.long.pos)) seen++ }); assert.ok(seen > 60, `seen for ${seen} steps`)
})
test("its way stays smooth: no leap and no sudden roll, also at the big moment", () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) { const it = open({seed, cues: [{t: 40, size: 1}]}), was = V(); let bank = 0, on = false; it.run(55, () => { const b = it.long; if (it.whale.out && on) { assert.ok(b.pos.distanceTo(was) < .6, `seed ${seed}, ${it.t}: ${b.pos.distanceTo(was)} m in a step`); assert.ok(Math.abs(b.bank - bank) < .06, `seed ${seed}, ${it.t}: it rolls ${Math.abs(b.bank - bank)}`) } on = it.whale.out; was.copy(b.pos); bank = b.bank }) }
})

test("whoever follows in a flock glides along: nobody creeps back and leaps on", () => {
  for (const seed of [3, 4, 8]) { const it = open({seed}); it.run(1); it.rays.come(); let was = null, v = null, worst = 0, seen = 0
    it.run(25, () => { if (!it.rays.out) { was = v = null; return } const at = it.flock.map(f => f.pos.clone()), now = was && at.map((p, i) => p.clone().sub(was[i]))
      if (v) { seen++; for (let i = 0; i < now.length; i++) worst = Math.max(worst, now[i].distanceTo(v[i])) } was = at; v = now })
    assert.ok(seen > 300, `a flock for ${seen} steps`); assert.ok(worst < .06, `seed ${seed}: from one step to the next a follower's way changes by ${worst.toFixed(3)} m`) }
})
