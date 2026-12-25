import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import {pathToFileURL} from "node:url"

const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, code = name => readFileSync("public/sea/" + name, "utf8").replaceAll("/vendor/three-160.module.js", three)
const load = text => import("data:text/javascript," + encodeURIComponent(text))
const THREE = await import(three), part = await load(code("door.js")), {createGate} = await load(code("portal-gate.js"))
const page = await load(code("doors.js").replace(/^import \* as door.*$/m, "const door = null"))

// The opening as portal.js keeps it, without its drawing: who went through is decided the same way.
function sea({at = 40, off = 12} = {}) {
  const camera = new THREE.PerspectiveCamera(50, .5, .05, 220), gate = createGate(THREE), lead = {position: new THREE.Vector3(off * .3, 0, at - 9), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  gate.at.set(0, 0, 0); gate.face(new THREE.Vector3(0, 0, 1)); gate.open = 1
  const room = {state: "open", door: 1, lead: 0, cam: 0, gate, mood: undefined, called: 0, call() { this.called++ }}, water = {portal: room, free: 0}, it = part.create({camera, water}), a = new THREE.Vector3(), b = new THREE.Vector3(), was = {lead: null, cam: null}
  const went = (p, which) => { gate.local(p, a); const old = was[which]; was[which] = a.clone(); if (!old || room.door && !room.enter) return; const s = room[which] ? -1 : 1; if (old.z * s > 0 && a.z * s <= 0) { b.lerpVectors(old, a, old.z / (old.z - a.z)); if (gate.within(b.x, b.y)) room[which] ^= 1 } }
  let n = 0; const own = {c: new THREE.Vector3(off, 3, at), q: new THREE.Quaternion(), p: lead.position.clone()}
  return {camera, lead, water, room, own, gate, step() { // the director flies on by itself and writes first
    n++; own.c.z -= .02; own.p.z -= .02; camera.position.copy(own.c); camera.quaternion.copy(own.q); lead.position.copy(own.p); lead.velocity.set(0, 0, -1.2); it.step({dt: 1 / 60, t: n / 60, lead}); went(lead.position, "lead"); went(camera.position, "cam") }}
}

test("going in, the lead goes first, the lens follows without a jump, and both are inside", () => {
  for (const [at, off] of [[40, 12], [90, -30], [14, 4]]) {
    const s = sea({at, off}); for (let i = 0; i < 5; i++) s.step(); assert.equal(s.water.door.enter(), true)
    let last = s.camera.position.clone(), turn = s.camera.quaternion.clone(), leap = 0, spin = 0, leadIn = 0, camIn = 0
    for (let i = 1; i < 200 && s.water.door.stage !== "in"; i++) { s.step(); leap = Math.max(leap, last.distanceTo(s.camera.position)); spin = Math.max(spin, turn.angleTo(s.camera.quaternion)); last = s.camera.position.clone(); turn = s.camera.quaternion.clone(); if (s.room.lead) leadIn ||= i; if (s.room.cam) camIn ||= i }
    assert.equal(s.water.door.stage, "in", `from ${at} m`); assert.ok(leadIn && leadIn < camIn, "the lead is seen going through"); assert.ok(leap < at / 25 + .3, `${leap} m in one picture from ${at} m`); assert.ok(spin < .06, `${spin} radians in one picture`)
  }
})
test("coming back ends exactly where the director is, without a jump on the way", () => {
  const s = sea(); for (let i = 0; i < 5; i++) s.step(); s.water.door.enter(); for (let i = 0; i < 230; i++) s.step(); assert.equal(s.water.door.stage, "in"); assert.equal(s.water.door.leave(), true)
  s.step(); let last = s.camera.position.clone(), leap = 0, i = 0; for (; i < 500 && s.water.door.stage; i++) { s.step(); leap = Math.max(leap, last.distanceTo(s.camera.position)); last = s.camera.position.clone() }
  assert.ok(i < 60 * (part.BACK + part.HOME) + 5); assert.deepEqual([s.room.lead, s.room.cam], [0, 0], "both came out"); s.step(); assert.ok(s.camera.position.distanceTo(s.own.c) < 1e-9); assert.ok(leap < 1.4, `${leap} m in one picture`)
})
test("nobody falls into a game by accident, and whoever steers through one goes in", () => {
  const swim = free => { const s = sea({at: 12, off: 0}); s.water.free = free; for (let i = 0; i < 700 && s.water.door.stage !== "in"; i++) s.step(); return s }
  assert.equal(swim(0).room.lead, 0); assert.equal(swim(0).water.door.stage, null); assert.equal(swim(1).water.door.stage, "in")
})
test("a door does not open into a dive, from behind, or while it is still small", () => {
  const s = sea(); s.step(); assert.equal(s.water.door.ready, true); s.water.dive = {active: true, k: 1}; assert.equal(s.water.door.enter(), false); s.water.dive = null
  s.gate.open = .3; assert.equal(s.water.door.ready, false); s.gate.open = 1; s.camera.position.z = -10; assert.equal(s.water.door.ready, false)
})
test("doors are offered, rarely, and the sea's own rooms go first", () => {
  const s = sea(); s.room.state = "away"; s.room.door = 0; for (let i = 0; i < 60 * 8; i++) s.step(); assert.equal(s.room.called, 0); for (let i = 0; i < 60 * 2; i++) s.step(); assert.ok(s.room.called > 0); assert.equal(s.room.mood, "door")
  const t = sea(); t.room.state = "away"; t.room.door = 0; t.room.mood = "white"; for (let i = 0; i < 60 * 80; i++) t.step(); assert.equal(t.room.called, 0)
})
test("the page behind always covers the opening, and lies in its place when the opening is everything", () => {
  for (const [w, h] of [[360, 740], [1280, 720], [740, 360]]) for (let r = 6; r < 900; r *= 1.07) for (const x of [0, w / 2, w]) for (const y of [0, h / 2, h]) {
    const lay = page.layBehind({x, y, r}, w, h); if (lay.s === 1) { assert.deepEqual([lay.x, lay.y], [0, 0]); continue }
    if (lay.s < .55) assert.ok(Math.abs(x - w / 2 - lay.x) + r * 1.2 <= w * lay.s / 2 + 1e-6 && Math.abs(y - h / 2 - lay.y) + r * 1.2 <= h * lay.s / 2 + 1e-6, `${w}x${h} r ${r}`)
  }
  assert.deepEqual(page.layBehind(null, 300, 600), {s: 1, x: 0, y: 0})
})
test("the lead swims to the finger, rests in the middle, and is let go", () => {
  const box = {left: 0, top: 0, width: 400, height: 800}; assert.equal(page.steerTo(null, box), null); const mid = page.steerTo({x: 205, y: 398}, box); assert.deepEqual([mid.x, mid.y], [0, 0]); assert.ok(mid.zoom > .03, "it is still held")
  const up = page.steerTo({x: 200, y: 0}, box); assert.ok(up.y > .99 && Math.abs(up.x) < 1e-9); const right = page.steerTo({x: 300, y: 400}, box); assert.ok(right.x > .4 && right.x < .7)
})
