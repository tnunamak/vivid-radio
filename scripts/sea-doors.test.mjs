import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createRequire} from "node:module"
import {pathToFileURL} from "node:url"

const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, code = name => readFileSync("public/sea/" + name, "utf8").replaceAll("/vendor/three-160.module.js", three)
const load = text => import("data:text/javascript," + encodeURIComponent(text))
const THREE = await import(three), part = await load(code("door.js")), {createGate} = await load(code("portal-gate.js"))
const page = await load(code("doors.js").replace(/^import \* as door.*$/m, "const door = null").replace(/^import \* as pearls.*$/m, "const pearls = null"))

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
  for (const [at, off] of [[40, 4], [30, -6], [14, 2]]) {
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

// PEARLS: the lead of these tests swims as director.js lets it: 1 radian a second at most, and about 2.5 m/s and more.
const pearl = await load(code("pearls.js")), dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
function swims(who, {seed = 1, seconds = 60, speed = 5, clear, gap = .5} = {}) {
  const r = dice(seed), rules = pearl.createString({random: r, clear}), P = new THREE.Vector3(), way = new THREE.Vector3(0, 0, 1), V = new THREE.Vector3(), want = new THREE.Vector3(), beats = Array.from({length: Math.ceil(seconds / gap) + 20}, (_, i) => i * gap), past = []; rules.begin(P, way)
  let late = 0, most = 0
  for (let n = 0; n < seconds * 60; n++) {
    const next = rules.lights.filter(l => way.dot(want.set(l.x - P.x, l.y - P.y, l.z - P.z)) > 0).sort((a, b) => a.t - b.t)[0]; past.push(next ? [next.x, next.y, next.z] : null)
    const seen = past[past.length - 1 - Math.round(who.late * 60)]; want.copy(way); if (seen && who.follows) want.set(seen[0] - P.x, seen[1] - P.y, seen[2] - P.z).normalize(); if (who.circles) want.set(Math.sin(n / 90), 0, Math.cos(n / 90))
    want.x += (r() - .5) * who.off; want.y += (r() - .5) * who.off; want.normalize(); const angle = way.angleTo(want); if (angle > 1e-4) way.lerp(want, Math.min(1, 1 / 60 / angle)).normalize()
    V.copy(way).multiplyScalar(speed * (1 + .4 * Math.min(1, rules.string.length / 24))); P.addScaledVector(V, 1 / 60); const met = rules.met; rules.step(1 / 60, n / 60, beats, P, V); if (rules.met > met) late += 1; most = Math.max(most, rules.string.length)
  }
  return {met: rules.met, missed: rules.missed, share: rules.met / Math.max(1, rules.met + rules.missed), most, rules}
}
const middle = (who, more) => { const all = Array.from({length: 15}, (_, i) => swims(who, {seed: i + 1, ...more}).share).sort((a, b) => a - b); return all[7] }
test("pearls: following pays, better hands meet more, and a hand that does nothing gets almost none", () => {
  const good = middle({late: .1, off: .1, follows: true}), newcomer = middle({late: .35, off: .5, follows: true}), still = middle({late: 0, off: 0}), circles = middle({late: 0, off: 0, circles: true})
  console.log(JSON.stringify({good, newcomer, still, circles})); assert.ok(good > .85, `good ${good}`); assert.ok(newcomer > .45 && newcomer < good, `newcomer ${newcomer}`); assert.ok(Math.max(still, circles) < newcomer * .4, `still ${still} circles ${circles}`)
})
test("pearls: a light met by whoever keeps to the line is met on its beat", () => {
  for (const seed of [1, 2, 3]) { const r = dice(seed), rules = pearl.createString({random: r}), P = {x: 0, y: 0, z: 0}, V = {x: 0, y: 0, z: 5}, beats = Array.from({length: 90}, (_, i) => i * .5), off = []; rules.begin(P, {x: 0, y: 0, z: 1}); const was = {...P}
    for (let n = 1; n < 1800; n++) { const speed = 4 + Math.sin(n / 200) * 1.5; rules.line.at((rules.gone = (rules.gone ?? 0) + speed / 60), P); V.x = (P.x - was.x) * 60; V.y = (P.y - was.y) * 60; V.z = (P.z - was.z) * 60; Object.assign(was, P); const before = rules.lights.map(l => l.t); rules.step(1 / 60, n / 60, beats, P, V); const left = rules.lights.map(l => l.t); for (const t of before) if (!left.includes(t)) off.push(n / 60 - t) }
    off.sort((a, b) => a - b); const mid = off[off.length >> 1]; assert.ok(off.length > 40); assert.ok(Math.abs(mid) < .4 && off.at(-3) - off[2] < .5, `seed ${seed}: met ${mid.toFixed(2)} s from the beat, spread ${(off.at(-3) - off[2]).toFixed(2)}`) }
})
test("pearls: the line keeps clear of what is solid, and the same seed lays the same line", () => {
  const ball = (x, y, z) => Math.min(Math.hypot(x - 6, y, z - 30) - 7, Math.hypot(x + 9, y - 3, z - 55) - 8), lay = seed => { const line = pearl.createLine({random: dice(seed), clear: ball}); line.begin({x: 0, y: 0, z: 0}, {x: 0, y: 0, z: 1}); return Array.from({length: 90}, (_, s) => ({...line.at(s, {})})) }
  for (let seed = 1; seed < 30; seed++) assert.ok(Math.min(...lay(seed).map(p => ball(p.x, p.y, p.z))) > .8, `seed ${seed}`); assert.deepEqual(lay(4), lay(4)); assert.notDeepEqual(lay(4), lay(5))
})
test("pearls: a miss costs one, letting go costs nothing at once, and a burst empties the string", () => {
  const {rules} = swims({late: .1, off: .1, follows: true}, {seconds: 20}), had = rules.string.length; assert.ok(had > 10); rules.end(); assert.equal(rules.string.length, had); assert.equal(rules.burst().length, had); assert.equal(rules.string.length, 0)
})
test("the lens behind the lead never jumps, keeps the lead in a narrow picture, and stays calm under a low ceiling", () => {
  for (const top of [60, 1.5, 2.2]) { const camera = {fov: 50, aspect: 412 / 860}, chase = pearl.createChase({camera, clear: (x, y) => top - y}), P = new THREE.Vector3(), V = new THREE.Vector3(), cam = new THREE.PerspectiveCamera(50, camera.aspect), trail = [{x: 0, y: 0, z: 0}], last = new THREE.Vector3(), on = new THREE.Vector3(); cam.position.set(0, 0, -6); cam.lookAt(P); chase.begin(cam, V.set(0, 0, 4)); let jump = 0
    for (let n = 0; n < 1200; n++) { const a = Math.sin(n / 50) * 1.4; V.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(5); P.addScaledVector(V, 1 / 60); trail.unshift({x: P.x, y: P.y, z: P.z}); trail.length = Math.min(trail.length, 400); last.copy(chase.at); chase.step(1 / 60, true, P, V, trail, {x: P.x + 9, y: P.y, z: P.z + 3}); jump = Math.max(jump, last.distanceTo(chase.at)); on.copy(P).sub(chase.at).applyQuaternion(chase.q.clone().invert()); if (n > 60) assert.ok(on.z < 0 && Math.abs(on.x / on.z) < Math.tan(25 * Math.PI / 180) * camera.aspect * .75, `step ${n}`) }
    assert.ok(jump < .4, `${jump} m in one step under ${top} m`) }
})
test("swimming into a door starts from the picture on the screen, not from the lens behind it", () => {
  const s = sea({at: 12, off: 0}); s.water.free = 1; const shown = {p: new THREE.Vector3(3, 5, 16), q: new THREE.Quaternion()}; let first = null
  for (let i = 0; i < 700 && !first; i++) { s.water.shown = shown; s.step(); if (s.water.door.stage) first = s.camera.position.clone() }
  assert.ok(first && first.distanceTo(shown.p) < .5, `${first?.distanceTo(shown.p)} m`)
})
test("a pause moves the lights with the song", () => { const {rules} = swims({late: .1, off: .1, follows: true}, {seconds: 5}), was = rules.lights.map(l => l.t); rules.shift(3); assert.deepEqual(rules.lights.map(l => l.t), was.map(t => t + 3)) })

test("the sign keeps clear of the way back to the ride, wherever the top bar puts it", () => {
  assert.equal(page.under({offsetTop: 56, offsetHeight: 44}), 116); assert.equal(page.under({offsetTop: 103, offsetHeight: 44}), 163, "a phone with a notch"); assert.equal(page.under(null), 116); assert.ok(readFileSync(new URL("../public/sea/live.js", import.meta.url), "utf8").includes('back.id = "seaBack"'), "the button has another name now")
})
test("the phone's Back leads to the sea at every moment, and never off the page", () => {
  // A phone's history: a step back is asked for now and taken a little later, and the page is told then.
  const phone = (past = [null], told = () => {}) => { let at = past.length - 1; const due = [], it = {get state() { return past[at] }, pushState(s) { past.length = ++at; past.push(s) }, back() { due.push(1) }, get left() { return at < 0 }, settle() { while (due.pop()) { at--; if (at >= 0) told() } }, tell: f => told = f}; return it }
  const h = phone(), trail = page.createTrail(h), outs = []; h.tell(() => outs.push(trail.moved()))
  trail.set(); trail.set(); h.back(); h.settle(); assert.deepEqual(outs, [true], "on the way in, Back asks to come out"); assert.ok(!h.left)
  trail.clear(); h.settle(); assert.ok(!h.left, "being home takes no second step back")
  trail.set(); trail.clear(); trail.clear(); h.settle(); assert.deepEqual(outs, [true, false], "the way out by the button is not somebody pressing Back"); assert.ok(!h.left, "and it is one step, however often it is asked for")
  trail.set(); h.back(); h.settle(); assert.deepEqual(outs, [true, false, true])
  // Back again and again while the picture still flies: the step is there until they are home.
  const p = phone(), way = page.createTrail(p); let away = true; p.tell(() => { way.moved(); way.fit(away) }); way.set(); for (let n = 0; n < 4; n++) { p.back(); p.settle(); assert.ok(!p.left, "Back number " + (n + 1)) }
  away = false; way.clear(); p.settle(); assert.equal(p.state, null, "and once home there is no step left over")
  const again = phone([null, {door: 1}]), next = page.createTrail(again); again.tell(() => next.moved()); again.settle(); assert.equal(again.state, null, "loaded again inside a game, the page takes the old step back itself"); assert.ok(!again.left)
})
