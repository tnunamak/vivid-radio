import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync, writeFileSync} from "node:fs"
import {createRequire} from "node:module"
import {pathToFileURL} from "node:url"
import {released} from "./radio/released.mjs"
import {stamp} from "../play/rules.mjs"

const three = pathToFileURL(createRequire(import.meta.url).resolve("three").replace("three.cjs", "three.module.js")).href, code = name => readFileSync("public/sea/" + name, "utf8").replaceAll("/vendor/three-160.module.js", three)
const load = text => import("data:text/javascript," + encodeURIComponent(text))
const THREE = await import(three), part = await load(code("door.js").replace(/^import .*door-still.*$/m, "const createStill = ctx => ctx.film")), {createGate} = await load(code("portal-gate.js"))
const page = await load(code("doors.js").replace(/^import \* as door.*$/m, "const door = null").replace(/^import \* as pearls.*$/m, "const pearls = null"))

// The opening as portal.js keeps it, without its drawing: who went through is decided the same way.
function sea({at = 40, off = 12} = {}) {
  const camera = new THREE.PerspectiveCamera(50, .5, .05, 220), gate = createGate(THREE), lead = {position: new THREE.Vector3(off * .3, 0, at - 9), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}
  gate.at.set(0, 0, 0); gate.face(new THREE.Vector3(0, 0, 1)); gate.open = 1
  const room = {state: "open", door: 1, lead: 0, cam: 0, gate, mood: undefined, called: 0, call() { this.called++ }, framed: true, ready() { return this.framed }}, water = {portal: room, free: 0}, film = {dressed: true, asked: 0, ready() { this.asked++; return this.dressed }, draw() {}, dispose() {}}, it = part.create({camera, water, film}), a = new THREE.Vector3(), b = new THREE.Vector3(), was = {lead: null, cam: null}
  const went = (p, which) => { gate.local(p, a); const old = was[which]; was[which] = a.clone(); if (!old || room.door && !room.enter) return; const s = room[which] ? -1 : 1; if (old.z * s > 0 && a.z * s <= 0) { b.lerpVectors(old, a, old.z / (old.z - a.z)); if (gate.within(b.x, b.y)) room[which] ^= 1 } }
  let n = 0; const own = {c: new THREE.Vector3(off, 3, at), q: new THREE.Quaternion(), p: lead.position.clone()}
  return {camera, lead, water, room, own, gate, film, step() { // the director flies on by itself and writes first
    n++; own.c.z -= .02; own.p.z -= .02; camera.position.copy(own.c); camera.quaternion.copy(own.q); camera.updateMatrixWorld(); lead.position.copy(own.p); lead.velocity.set(0, 0, -1.2); it.step({dt: 1 / 60, t: n / 60, lead}); went(lead.position, "lead"); went(camera.position, "cam") }}
}

test("going in, the lead goes first, the lens follows without a jump, and stops where the picture is everything", () => {
  for (const [at, off] of [[40, 4], [30, -6], [14, 2]]) {
    const s = sea({at, off}); for (let i = 0; i < 5; i++) s.step(); assert.equal(s.water.door.enter(), true)
    let last = s.camera.position.clone(), turn = s.camera.quaternion.clone(), leap = 0, spin = 0, leadIn = 0
    for (let i = 1; i < 200 && s.water.door.stage !== "in"; i++) { s.step(); leap = Math.max(leap, last.distanceTo(s.camera.position)); spin = Math.max(spin, turn.angleTo(s.camera.quaternion)); last = s.camera.position.clone(); turn = s.camera.quaternion.clone(); if (s.lead.position.z < 0) leadIn ||= i; assert.ok(s.camera.position.z > 0, "the lens never leaves the sea") }
    assert.equal(s.water.door.stage, "in", `from ${at} m`); assert.ok(leadIn && leadIn < 60 * part.GO * .8, "the lead is seen going in"); assert.ok(leap < at / 25 + .3, `${leap} m in one picture from ${at} m`); assert.ok(spin < .06, `${spin} radians in one picture`)
    assert.deepEqual([s.room.lead, s.room.cam], [0, 0], "the sea has no second world to draw")
    for (const [wide, high] of [[390, 844], [844, 390], [1280, 720]]) { s.camera.aspect = wide / high; s.camera.updateProjectionMatrix(); s.camera.updateMatrixWorld(); const hole = page.openingOn(s.gate, s.camera, {left: 0, top: 0, width: wide, height: high}); assert.ok(hole.r * .8 > Math.hypot(wide, high) / 2, `the opening reaches past every corner of ${wide}x${high}`); assert.deepEqual(page.layBehind(hole, wide, high), {s: 1, x: 0, y: 0}) }
  }
})
test("coming back ends exactly where the director is, without a jump on the way", () => {
  const s = sea(); for (let i = 0; i < 5; i++) s.step(); s.water.door.enter(); for (let i = 0; i < 230; i++) s.step(); assert.equal(s.water.door.stage, "in"); assert.equal(s.water.door.leave(), true)
  let last = s.camera.position.clone(), leap = 0, i = 0; for (; i < 500 && s.water.door.stage; i++) { s.step(); leap = Math.max(leap, last.distanceTo(s.camera.position)); last = s.camera.position.clone() }
  assert.ok(i < 60 * (part.BACK + part.HOME) + 5); s.step(); assert.ok(s.camera.position.distanceTo(s.own.c) < 1e-9); assert.ok(leap < 1.4, `${leap} m in one picture`)
})
test("an opening that goes away under somebody lets them down softly", () => {
  const s = sea(); for (let i = 0; i < 5; i++) s.step(); s.water.door.enter(); for (let i = 0; i < 60; i++) s.step(); s.room.state = "away"; let last = s.camera.position.clone(), leap = 0
  for (let i = 0; i < 400 && s.water.door.stage; i++) { s.step(); leap = Math.max(leap, last.distanceTo(s.camera.position)); last = s.camera.position.clone() } assert.equal(s.water.door.stage, null); assert.ok(leap < 1.4, `${leap} m in one picture`)
})
test("nobody falls into a game by accident, and whoever steers through one goes in", () => {
  const swim = (free, able = true) => { const s = sea({at: 12, off: 0}); s.water.free = free; s.water.door.able = able; for (let i = 0; i < 700 && s.water.door.stage !== "in"; i++) s.step(); return s }
  assert.equal(swim(0).water.door.stage, null); assert.equal(swim(1).water.door.stage, "in"); assert.equal(swim(1, false).water.door.stage, null, "without a picture there is nothing to go into")
  const s = sea({at: 22, off: 0}); s.water.free = 1; s.step(); assert.equal(s.water.door.near, true, "whoever swims at it is told what it is"); s.water.free = 0; s.step(); assert.equal(s.water.door.near, false)
})
test("a door does not open into a dive, from behind, or while it is still small", () => {
  const s = sea(); s.step(); assert.equal(s.water.door.ready, true); s.water.dive = {active: true, k: 1}; assert.equal(s.water.door.enter(), false); s.water.dive = null
  s.gate.open = .3; assert.equal(s.water.door.ready, false); s.gate.open = 1; s.camera.position.z = -10; assert.equal(s.water.door.ready, false)
})
test("a door comes after a minute, then minutes apart, never without its picture, and the sea's own rooms go first", () => {
  const wait = (s, seconds) => { for (let i = 0; i < 60 * seconds; i++) s.step(); return s.room.called }, none = () => { const s = sea(); s.room.state = "away"; s.room.door = 0; return s }
  const s = none(); assert.equal(wait(s, 40), 0); assert.equal(s.water.door.soon, false); wait(s, 15); assert.equal(s.water.door.soon, true, "in time to fetch the picture"); assert.equal(s.room.called, 0); assert.ok(wait(s, 10) > 0); assert.equal(s.room.mood, "door")
  s.own.c.set(0, 3, 40); s.room.state = "open"; s.room.door = 1; s.step(); s.room.state = "away"; s.room.door = 0; s.room.called = 0; assert.equal(wait(s, 180), 0, "the next one is not for three minutes"); assert.ok(wait(s, 60) > 0)
  const t = none(); t.room.mood = "white"; assert.equal(wait(t, 300), 0)
  const u = none(); u.water.door.able = false; assert.equal(wait(u, 300), 0); u.water.door.able = true; u.water.door.offer = false; assert.equal(wait(u, 60), 0)
})
test("a door waits until its frame and its picture have been drawn once, and nothing is made ready before it is due", () => {
  const s = sea(); s.room.state = "away"; s.room.door = 0; s.film.dressed = s.room.framed = false; const wait = seconds => { for (let i = 0; i < 60 * seconds; i++) s.step() }
  wait(40); assert.equal(s.film.asked, 0); wait(60); assert.ok(s.film.asked > 0); assert.equal(s.room.called, 0)
  s.film.dressed = true; wait(5); assert.equal(s.room.called, 0, "the picture alone is not enough"); s.room.framed = true; s.film.dressed = false; wait(5); assert.equal(s.room.called, 0, "nor the frame"); s.film.dressed = true; wait(1); assert.ok(s.room.called > 0)
})
test("the picture goes to the card alone and once, and shows only in a door that is open", async () => {
  const still = await load(code("door-still.js").replace(/^import .*portal-gate.*$/m, "const gateGLSL = ''")); let card, freed = 0; const sent = [], gate = createGate(THREE), pace = {uploaded: 5, uploadBytes: 300000, claimUpload(n) { this.uploaded += n; return n }}
  const it = still.createStill({renderer: {properties: new Map([[null, 0]]), initTexture: t => { sent.push(t.image); card = t }}, water: {uniforms: {}, glsl: ""}, pace}), one = {height: 512}, hall = {state: "open", door: 1, gate}, view = {still: one, lay: [0, 0, 1, 1]}; gate.uniforms.uGateR.value = 4; gate.open = 1
  it.draw({still: one, view}, hall); assert.deepEqual(sent, [], "another thing goes with this picture of the sea"); assert.equal(it.object.visible, false); pace.uploaded = 0; it.draw({still: one, view}, hall); assert.deepEqual(sent, [one]); assert.ok(pace.uploaded >= pace.uploadBytes, "and nothing goes with it"); assert.equal(it.object.visible, true)
  pace.uploaded = 0; it.draw({still: one, view}, hall); assert.equal(sent.length, 1); for (const other of [{state: "away"}, {door: 0}]) { it.draw({still: one, view}, {...hall, ...other}); assert.equal(it.object.visible, false) } gate.open = 0; it.draw({still: one, view}, hall); assert.equal(it.object.visible, false)
  card.addEventListener("dispose", () => freed++); it.draw({still: null, view: null}, {...hall, state: "away"}); assert.equal(freed, 1, "once the opening has gone, the card has its memory back"); assert.equal(card.image, null); it.dispose()
})
test("once the opening is everything, its picture lies exactly as the image that comes over it", () => {
  for (const [wide, high] of [[390, 844], [1280, 720]]) for (const box of [{left: 0, top: 0, width: wide, height: high}, {left: 0, top: -40, width: wide, height: high + 40}]) {
    const ratio = .7, [u, v, across, down] = page.onStill({s: 1, x: 0, y: 0}, box, wide, high, page.covers(ratio, wide / high)), at = (x, y) => [u + (x - box.left) / box.width * across, v + (y - box.top) / box.height * down], tall = Math.max(high, wide / ratio) // object-fit: cover
    for (const [x, y] of [[0, 0], [wide, high], [wide / 2, high / 3]]) { const got = at(x, y); assert.ok(Math.abs(got[0] - (.5 + (x - wide / 2) / (tall * ratio))) < 1e-9 && Math.abs(got[1] - (.5 + (y - high / 2) / tall)) < 1e-9, `${wide}x${high} ${x},${y}`) }
  }
  const box = {left: 0, top: 0, width: 400, height: 800}, [u, v, across, down] = page.onStill({s: .5, x: 60, y: -100}, box, 400, 800, [1, 1]); assert.ok(Math.abs(u + 260 / 400 * across - .5) < 1e-9 && Math.abs(v + 300 / 800 * down - .5) < 1e-9, "the middle of the picture lies where layBehind puts it")
})
test("a door keeps away from the great moment of a song, and waits only for that one", () => {
  const s = sea(); s.room.state = "away"; s.room.door = 0; s.water.cues = [{t: 40, size: .4}, {t: 75, size: 1}, {t: 95, size: .5}]
  for (let i = 0; i < 60 * 74; i++) s.step(); assert.equal(s.room.called, 0); assert.equal(s.room.seat(), null, "nor does one that was asked for before find its place now")
  let at = 74; for (; at < 200 && !s.room.called; at += 1 / 60) s.step(); assert.ok(at > 75 + part.BEFORE - 1 && at < 75 + part.BEFORE + 2, `${at} s`)
})
test("the picture behind always covers the opening, and lies in its place when the opening is everything", () => {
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

// The page round the sea, as far as doors.js uses it.
function around({reduced = false, saves = false, history = null, from = page} = {}) {
  let clock = 0; const due = [], frames = [], all = [], asked = [], heard = {}
  const element = kind => { const classes = new Set(), it = {kind, style: {}, hidden: false, kids: [], up: null, offsetWidth: 120, offsetHeight: 48, classList: {add: (...c) => c.forEach(x => classes.add(x)), remove: (...c) => c.forEach(x => classes.delete(x)), contains: c => classes.has(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c)},
    append(...k) { for (const x of k) { x.up = it; it.kids.push(x) } }, before(x) { x.up = it.up; it.up.kids.splice(it.up.kids.indexOf(it), 0, x) }, remove() { it.up?.kids.splice(it.up.kids.indexOf(it), 1); it.up = null }, focus() { it.focused = true }, getBoundingClientRect: () => ({left: 0, top: 0, width: 390, height: 844})}; all.push(it); return it }
  const trail = [null]; let at = 0
  const view = {innerWidth: 390, innerHeight: 844, navigator: {connection: {saveData: saves}}, performance: {now: () => clock}, localStorage: {kept: {}, getItem(k) { return this.kept[k] ?? null }, setItem(k, v) { this.kept[k] = v }},
    document: {createElement: element, head: element("head"), body: element("body")}, addEventListener: (k, f) => { heard[k] = f }, removeEventListener: k => { delete heard[k] },
    history: {get state() { return trail[at] }, pushState(s) { trail.length = ++at; trail.push(s) }, back() { due.push([clock, () => { at--; heard.popstate?.() }]) }},
    fetch: async url => { asked.push(url); return {ok: true, blob: async () => url} }, createImageBitmap: async (_, {resizeHeight}) => ({width: Math.round(resizeHeight * .7), height: resizeHeight, close() { this.closed = true }})}
  const real = {setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout}
  globalThis.setTimeout = (f, ms) => due.push([clock + ms, f]); globalThis.clearTimeout = n => { if (due[n - 1]) due[n - 1][1] = null }; globalThis.requestAnimationFrame = f => frames.push(f)
  const order = ["one", "two", "three"], doors = from.createDoors({reduced: {matches: reduced}, wake() {}, setImmersive() {}, page: view, next: async last => { const id = order[(order.indexOf(last) + 1) % 3]; return {id, name: "Game " + id, picture: id + ".webp", page: "/play/?game=" + id} }})
  const canvas = element("canvas"); view.document.body.append(canvas); const s = sea({off: 0}); s.water.shown = undefined; const world = {water: s.water, camera: s.camera}; s.room.state = "away"; s.room.door = 0; doors.built(world, canvas)
  const it = {view, doors, s, canvas, asked, world, trail: () => at, byId: id => view.document.body.kids.find(k => k.id === id), press: () => { at--; heard.popstate() },
    async run(seconds) { for (let i = 0; i < seconds * 60; i++) { clock += 1000 / 60; for (const d of due) if (d[1] && d[0] <= clock) { const f = d[1]; d[1] = null; f() } for (const f of frames.splice(0)) f(); if (!doors.inside) { s.step(); s.camera.updateMatrixWorld(); doors.picture(world, canvas) } if (i % 6 === 0) await null; if (i % 60 === 0) await new Promise(done => setImmediate(done)) } },
    async come() { await it.run(55); s.own.c.set(0, 3, 40); s.own.p.set(4, 0, 31); s.room.state = "open"; s.room.door = 1; await it.run(.5) }, end() { doors.dispose(); Object.assign(globalThis, real); delete globalThis.requestAnimationFrame }}
  return it
}
test("nothing is fetched until a door is due, and then one small picture and no page", async () => {
  const it = around(); await it.run(40); assert.deepEqual(it.asked, []); await it.come(); assert.deepEqual(it.asked, ["one.webp"]); assert.equal(it.s.water.door.view.still.height, 512); assert.equal(it.byId("doorGame"), undefined); it.end()
  const saver = around({saves: true}); await saver.run(120); assert.deepEqual(saver.asked, []); assert.equal(saver.s.room.called, 0, "none with Data Saver"); saver.end()
})
test("a picture that stalls is asked for again, and a game that nobody wanted gives way to the next", async () => {
  const it = around(), {fetch} = it.view; it.view.fetch = url => { it.asked.push(url); return new Promise(() => {}) }; await it.run(55); assert.deepEqual(it.asked, ["one.webp"]); it.view.fetch = fetch; await it.run(25); assert.deepEqual(it.asked, ["one.webp", "one.webp"]); assert.ok(it.s.water.door.able)
  it.s.own.c.set(0, 3, 40); it.s.own.p.set(4, 0, 31); it.s.room.state = "open"; it.s.room.door = 1; await it.run(1); it.s.room.state = "away"; it.s.room.door = 0; await it.run(200); assert.equal(it.asked.at(-1), "two.webp"); it.end()
})
test("a stalled request is closed when the picture is asked for again, and none is left at the end", async () => {
  const it = around(), open = new Set(); let most = 0; it.view.fetch = (url, {signal}) => new Promise((_, no) => { open.add(signal); most = Math.max(most, open.size); signal.addEventListener("abort", () => { open.delete(signal); no(signal.reason) }) })
  await it.run(200); assert.equal(most, 1); assert.equal(open.size, 1); it.end(); assert.equal(open.size, 0)
})
test("whoever leaves and is in another game at once keeps that one", async () => {
  const it = around({reduced: true}); await it.come(); it.byId("doorSign").onclick(); await it.run(.5); it.view.seaDoor.leave(); it.doors.built({water: it.s.water, camera: it.s.camera}, it.canvas)
  assert.ok(it.byId("doorSign").onclick()); await it.run(1); const frames = it.view.document.body.kids.filter(k => k.id === "doorGame"); assert.equal(frames.length, 1); assert.ok(it.view.seaDoor); assert.ok(it.doors.inside); assert.ok(it.view.document.body.classList.contains("atDoor")); it.end()
})
test("the words wait for a touch, and the button is there for whoever has no finger", async () => {
  const it = around(); await it.come(); const sign = it.byId("doorSign"); assert.equal(sign.hidden, false); assert.equal(sign.textContent, "Play Game one"); assert.equal(sign.classList.contains("on"), false)
  assert.equal(it.doors.tap({clientX: 5, clientY: 5}), false); await it.run(.1); assert.equal(sign.classList.contains("on"), true); await it.run(6); assert.equal(sign.classList.contains("on"), false); it.end()
})
test("a touch flies in, the game's page starts only when the sea has come to rest, and leaving takes it away again", async () => {
  const it = around(); await it.come(); const hole = page.openingOn(it.s.gate, it.s.camera, {left: 0, top: 0, width: 390, height: 844}); assert.equal(it.doors.tap({clientX: hole.x, clientY: hole.y}), true); assert.equal(it.trail(), 1)
  await it.run(2); assert.equal(it.byId("doorGame"), undefined, "nothing starts during the flight"); await it.run(1.5); const frame = it.byId("doorGame"), cover = it.byId("doorCover")
  assert.equal(frame.src, "/play/?game=one"); assert.equal(it.doors.inside, true, "the sea rests"); assert.ok(cover.classList.contains("on"), "the picture lies over the game until it has drawn itself")
  await it.run(7); assert.ok(cover.classList.contains("long"), "whoever waits long is offered the way out"); it.view.seaDoor.drawn(); assert.ok(!cover.classList.contains("on") && !cover.classList.contains("long")); assert.ok(frame.focused)
  it.view.seaDoor.leave(); await it.run(.5); assert.equal(it.byId("doorGame"), undefined, "the game is gone with all that it held"); assert.equal(it.view.seaDoor, undefined); assert.equal(it.doors.inside, false); assert.equal(it.s.water.door.stage, "back")
  await it.run(6); assert.equal(it.s.water.door.stage, null); assert.equal(it.trail(), 0, "no step is left in the history"); assert.ok(!it.view.document.body.classList.contains("atDoor")); assert.ok(!cover.classList.contains("on")); assert.ok(it.s.water.door.view.still, "the opening keeps its picture while it can be seen")
  const shown = it.s.water.door.view.still; assert.ok(!shown.closed); it.s.room.state = "away"; it.s.room.door = 0; await it.run(200); assert.ok(shown.closed, "the picture that was shown is given back"); assert.deepEqual(it.asked, ["one.webp", "two.webp"], "the next door shows another game"); it.end()
})
test("Back leads to the sea from every part of the way", async () => {
  for (const when of [1, 2.7, 3.5, 12]) { const it = around(); await it.come(); assert.ok(it.byId("doorSign").onclick()); await it.run(when); it.press(); await it.run(9); assert.equal(it.byId("doorGame"), undefined, `after ${when} s`); assert.equal(it.s.water.door.stage, null); assert.equal(it.trail(), 0); assert.ok(!it.view.document.body.classList.contains("atDoor")); assert.ok(!it.byId("doorCover").classList.contains("on")); assert.equal(it.doors.inside, false); it.end() }
})
test("whoever asked for less motion gets no flight, there or back", async () => {
  const it = around({reduced: true}); await it.come(); const was = it.s.camera.position.clone(); assert.ok(it.byId("doorSign").onclick()); assert.equal(it.s.water.door.stage, null); await it.run(.5); assert.ok(it.byId("doorGame")); assert.ok(it.s.camera.position.distanceTo(was) < 1)
  it.view.seaDoor.drawn(); it.view.seaDoor.leave(); await it.run(1); assert.equal(it.byId("doorGame"), undefined); assert.equal(it.trail(), 0); assert.ok(!it.view.document.body.classList.contains("atDoor")); it.end()
})
test("whoever comes home from a game to a lost picture sees the game's picture until a new sea stands", async () => {
  for (const reduced of [false, true]) { const it = around({reduced}); await it.come(); it.byId("doorSign").onclick(); await it.run(4); assert.ok(it.byId("doorGame")); it.doors.lost(); it.doors.picture = () => {} /* nothing is drawn any more */; it.view.seaDoor.drawn(); it.view.seaDoor.leave(); await it.run(2)
    assert.equal(it.byId("doorGame"), undefined); assert.equal(it.doors.inside, false, "the page may build"); assert.ok(it.byId("doorCover").classList.contains("on")); const fresh = sea(); it.doors.built({water: fresh.water, camera: fresh.camera}, it.canvas)
    assert.ok(!it.byId("doorCover").classList.contains("on")); assert.ok(!it.view.document.body.classList.contains("atDoor")); await it.run(.2); assert.equal(it.trail(), 0); it.end() }
})
test("the page knows that somebody is in a game from the moment its picture covers the sea", async () => {
  const it = around(); await it.come(); assert.equal(it.doors.held, false); it.byId("doorSign").onclick()
  while (!it.byId("doorCover").classList.contains("on")) await it.run(.02)
  assert.deepEqual([it.doors.inside, it.doors.held], [false, true]); await it.run(4); assert.ok(it.doors.held); it.view.seaDoor.drawn(); it.view.seaDoor.leave(); await it.run(1); assert.equal(it.doors.held, false); it.end()
})
test("a sea that is built again leaves whoever is in a game in peace", async () => {
  const it = around(); await it.come(); it.byId("doorSign").onclick(); await it.run(4); const fresh = sea(); it.doors.built({water: fresh.water, camera: fresh.camera}, it.canvas); assert.ok(it.byId("doorGame")); assert.ok(it.canvas.classList.contains("gone")); it.view.seaDoor.leave(); await it.run(1); assert.ok(!it.canvas.classList.contains("gone")); assert.ok(!it.view.document.body.classList.contains("atDoor")); it.end()
})
test("a game in the sea is as loud as the radio is here: silent when it is muted or plays on another device", () => {
  const audio = {muted: false, volume: .6}, machine = {}, view = {document: {getElementById: id => id === "audio" ? audio : null}, effectsContext: () => machine, remotePlayback: () => away}; let away = false; const {volume, context} = page.soundOf(view)
  const radio = (mode, track = {id: "a"}, context = null) => page.stationOf({jamPlayer: {state: () => ({mode, track}), queue: () => ({context})}})()
  assert.equal(radio("live"), ""); assert.equal(radio("live", null, {station: "night"}), "", "a queue that waits is not heard"); assert.equal(radio("private"), "", "a song of the library, heard again"); assert.equal(radio("private", {id: "a"}, {title: "Liked"}), "")
  assert.equal(radio("private", {id: "a"}, {station: "night"}), "night", "also while it plays a song from the library"); assert.equal(radio("private", {id: "a", station: "night"}), "night"); for (const own of [{private: true}, {room: "x"}]) assert.equal(radio("private", {id: "a", ...own}), null)
  for (const unknown of [radio("private", null), radio("other"), page.stationOf({})(), page.stationOf({jamPlayer: {state() { throw Error() }}})()]) assert.equal(unknown, null)
  assert.equal(volume(), .6); assert.equal(context(), machine); away = true; assert.equal(volume(), 0); away = false; audio.muted = true; assert.equal(volume(), 0); assert.equal(page.soundOf({document: {getElementById: () => null}}).volume(), 0)
})
test("a match in the sea hears all that the page knows of the song, and goes when the picture is lost", async () => {
  const text = code("doors.js").replace(/^import \* as door.*$/m, "const door = null").replace(/^import \* as pearls.*$/m, "const pearls = null"), trial = text.replace(/^const match = .*? : null, RIVER/m, "const match = [null, {createRiver: () => globalThis.riverStub}, {}], RIVER"); assert.notEqual(trial, text)
  const said = []; globalThis.riverStub = {on: true, hear: (...now) => said.push(now), built() {}, picture() {}, end() {}, lost: () => said.push("end"), dispose: () => said.push("gone")}
  const it = around({from: await load(trial.replaceAll("soundOf(page)", "null"))}), bands = [[1, 2, 3, 4]]; it.doors.hear("song", [], 3, true, bands); assert.deepEqual(said, [["song", [], 3, true, bands]]); it.doors.lost(); assert.equal(said.at(-1), "end", "a match ends with the sea it is in"); it.end(); assert.equal(said.at(-1), "gone"); delete globalThis.riverStub
  // A fault of the match keeps nothing of the page.
  globalThis.riverStub = {on: false, built() {}, picture() {}, lost() {}, dispose() { globalThis.riverStub.dispose = () => {}; throw Error("fault") }}; const bad = around({from: await load(trial.replaceAll("soundOf(page)", "null"))}); assert.throws(() => bad.doors.dispose(), /fault/); assert.deepEqual([bad.view.document.head.kids.length, bad.view.document.body.kids.map(k => k.kind)], [0, ["canvas"]]); bad.end(); delete globalThis.riverStub
})
test("whoever only listens loads nothing of the match in the sea, nor of its water, and gives neither to the sea", async () => {
  const mine = /\.\/(river[\w-]*|calm)\.js/, live = code("live.js"); assert.doesNotMatch(live, mine); assert.match(live, /play = new URLSearchParams\(location\.search\)\.get\("sea"\) === "play"\n/); assert.equal(live.match(/doors\.js/g).length, 1); assert.match(live, /play \? import\("\.\/doors\.js"\) : null/)
  assert.doesNotMatch(code("doors.js").replace(/^const match = .*$/m, ""), mine); for (const name of ["sea.js", "early.js", "director.js", "garden.js", "door.js", "pearls.js"]) assert.doesNotMatch(code(name).replace(/\/\/.*$|\/\*.*?\*\//gm, ""), mine, name)
  const text = code("doors.js").replace(/^import \* as door.*$/m, "const door = null").replace(/^import \* as pearls.*$/m, "const pearls = null").replace(/\bimport\(/g, "globalThis.fetchedPart("), was = globalThis.location
  try {
    for (const [search, parts] of [["", []], ["?sea=play", []], ["?sea=play&river", ["./river.js", "./river-page.js", "./cues.js", "./calm.js"]]]) {
      const got = []; globalThis.fetchedPart = async name => { got.push(name); return {} }; globalThis.location = {search}; const from = await load(text + "\n// " + search)
      assert.deepEqual(got, parts, search); assert.deepEqual(Object.keys(from.parts), parts.length ? ["calm", "door", "pearls", "river"] : ["door", "pearls"]); if (parts.length) continue
      const it = around({from}); await it.run(5); it.doors.hear("song", [], 3, true, null); assert.deepEqual([got, it.view.document.head.kids.length, it.byId("river")], [[], 1, undefined]); it.end()
    }
  } finally { delete globalThis.fetchedPart; if (was) globalThis.location = was; else delete globalThis.location }
})
test("the released station gives out every file that a match in the sea needs, and none of its tests and studies", async () => {
  const station = await released(), seen = new Map(), missing = []
  try {
    // Every import from the doors on, also those of later (import(...)), each asked of the station that a phone asks.
    const walk = async path => {
      if (seen.has(path)) return; seen.set(path, 0); const answer = await fetch(station.url + path), text = await answer.text(); seen.set(path, answer.status); if (answer.status !== 200 || !/javascript/.test(answer.headers.get("content-type"))) { missing.push(path); return }
      if (path.startsWith("/vendor/")) return; const plain = text.replace(/^\s*\/\/.*$/gm, "").replaceAll('import(RIVER + "', 'import("' + (/RIVER = "([^"]+)"/.exec(text)?.[1] ?? "")), names = [...plain.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*(["'`])([./][^"'`]*)\1/g)].map(m => m[2])
      assert.equal(plain.match(/\bimport\s*\(/g)?.length ?? 0, plain.match(/\bimport\s*\(\s*["']/g)?.length ?? 0, path + ": an import whose name this test cannot read"); for (const name of names) await walk(new URL(name, station.url + path).pathname)
    }
    await walk("/sea/doors.js"); assert.deepEqual(missing, []); for (const path of ["/sea/river.js", "/sea/river-page.js", "/sea/calm.js", "/play/heart/river/visit.mjs", "/play/heart/river/sound.mjs", "/play/heart/river/bridge.mjs", "/play/heart/river/rules.mjs", "/play/kit/recorder.mjs", "/play/next/desk.mjs"]) assert.equal(seen.get(path), 200, path)
    const status = async path => (await fetch(station.url + path)).status; for (const path of ["heart/page.mjs", "heart/river/page.mjs", "heart/river/index.html", "heart/river/visit.test.mjs", "heart/river/picture.mjs"]) assert.equal(await status("/play/" + path), 404, path)
    // A recording names the rules it was played by, those of the river among them.
    const {rules} = await (await fetch(station.url + "/play/stamp.json")).json(); assert.equal(rules, stamp()); const file = station.dir + "/public/play/heart/river/rules.mjs"; writeFileSync(file, readFileSync(file, "utf8") + "\n"); assert.notEqual(stamp(station.dir + "/public/play"), rules)
  } finally { await station.end() }
})

test("a lens on a long arm in a gate is not thrown back and forth", async () => {
  const hand = await load(code("hand.js")), camera = new THREE.PerspectiveCamera(50, .5, .05, 220), portal = {lead: 0, cam: 0}, lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}, it = hand.create({camera, water: {portal}})
  let was = null, speed = 0, most = 0; const passed = [] // the gate stands 28 m behind the lead; the director films from 22 m, the listener's lens goes further back
  for (let i = 0; i < 1200; i++) { const t = i / 60; camera.position.set(0, 0, 22); camera.quaternion.identity(); it.step({dt: 1 / 60, t, lead}); const z = camera.position.z, cam = z > 28 ? 1 : 0
    if (was !== null) { most = Math.max(most, Math.abs(z - was - speed)); speed = z - was } was = z; if (i === 0) portal.cam = cam; if (cam !== portal.cam) { portal.cam = cam; passed.push(t) } }
  assert.ok(passed.length > 1, "it never went through"); passed.slice(2).forEach((t, i) => assert.ok(t - passed[i] > 2, `there and back in ${(t - passed[i]).toFixed(2)} s`)); assert.ok(most < .03, `it was thrown ${(most * 100).toFixed(1)} cm`)
})

test("what passes between the lead and the lens moves the ride not at all, and what stands behind the lens moves it softly", async () => {
  const {create} = await load(code("hand.js")), ride = solid => { const camera = new THREE.PerspectiveCamera(50, .5, .05, 220), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}
    let i = 0; const it = create({camera, water: {clear: (x, y, z) => i > 60 && i < 240 ? Math.abs(z - solid) - 1 : 60}}), way = []
    for (; i < 900; i++) { camera.position.set(0, 0, 16); camera.quaternion.identity(); it.step({dt: 1 / 60, t: i / 60, lead}); way.push(camera.position.z) } return way }
  const jump = way => Math.max(...way.slice(2).map((z, i) => Math.abs(z - 2 * way[i + 1] + way[i]))), between = ride(8), behind = ride(21)
  assert.ok(Math.max(...between) - Math.min(...between) < .01, `the lens moved ${(Math.max(...between) - Math.min(...between)).toFixed(1)} m`)
  assert.ok(behind[230] < 19.2, `it stays in the solid, at ${behind[230].toFixed(1)} m`); assert.ok(behind.at(-1) > between[0] - .1, "it never went back"); assert.ok(jump(behind) < .07, `it was thrown ${(jump(behind) * 100).toFixed(1)} cm`)
})

test("a turn of the wheel takes the ride back in a curve and not into what stands there, and nearer at once", async () => {
  const {create} = await load(code("hand.js")), camera = new THREE.PerspectiveCamera(50, .5, .05, 220), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}
  for (const solid of [39.5, 99]) { const clear = z => Math.abs(z - solid) - 1, it = create({camera, water: {clear: (x, y, z) => clear(z)}}), way = []
    for (let i = 0; i < 400; i++) { if (i === 100) it.hand.zoom(Math.exp(1.2)); camera.position.set(0, 0, 22); camera.quaternion.identity(); it.step({dt: 1 / 60, t: i / 60, lead}); way.push(camera.position.z); assert.ok(clear(camera.position.z) > 0, `in the solid at ${camera.position.z.toFixed(1)} m`) }
    assert.ok(way[399] > way[99] + 3, "it did not go back"); way.slice(2).forEach((z, i) => assert.ok(Math.abs(z - 2 * way[i + 1] + way[i]) < .04, `thrown in step ${i + 2}`))
    it.hand.zoom(.05); for (let i = 0; i < 30; i++) { camera.position.set(0, 0, 22); it.step({dt: 1 / 60, t: 9, lead}) } assert.ok(camera.position.z < 12, "nearer takes too long") }
})

test("whatever wheel, gate, worlds and the director do together, the ride is never thrown back and goes into nothing solid", async () => {
  const {create} = await load(code("hand.js")); let out = 0, held = 0
  for (let seed = 1; seed <= 300; seed++) { let x = seed * 7919; const some = () => (x = x * 48271 % 2147483647) / 2147483647
    const camera = new THREE.PerspectiveCamera(50, .5, .05, 220), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}, portal = {lead: 0, cam: 0}
    let solid = 99, R = 1, d = 8 + 16 * some(), goal = d, was = null, before = 0, wasD = d, own = 0; const clear = z => Math.abs(z - solid) - R, it = create({camera, water: {portal, clear: (x, y, z) => clear(z)}})
    for (let i = 0; i < 600; i++) {
      if (some() < .02) it.hand.zoom(Math.exp(2.4 * some() - 1.2)); if (some() < .01) portal.cam ^= 1; if (some() < .01) goal = 6 + 24 * some()
      if (some() < .01 && was !== null) { R = .1 + 2 * some(); solid = Math.max(was, d) + R + 2.5 + 12 * some() } // a world stands there: beyond the lens, for what comes over it is another matter
      if (seed % 5 === 0 && some() < .005) d = goal; d += Math.max(-.1, Math.min(.1, goal - d)); d = Math.min(d, solid - R - .5) // the director's own lens keeps clear of it
      camera.position.set(0, 0, d); camera.quaternion.identity(); it.step({dt: 1 / 60, t: i / 60, lead}); const z = camera.position.z, step = was === null ? 0 : z - was
      if (was !== null) { assert.ok(clear(z) > 0, `seed ${seed}, step ${i}: in the solid at ${z.toFixed(1)} m`); const moved = Math.abs(d - wasD), most = .08 + 1.01 * (moved + own) /* what the director's lens does itself */; own = moved; if (was > wasD - .01) assert.ok(step - Math.max(0, before) < most, `seed ${seed}, step ${i}: thrown back ${step.toFixed(2)} m`); if (step > 0) out++; else held++ }
      was = z; before = step; wasD = d } }
  assert.ok(out > 20000 && held > 20000)
})

test("a ride that swings or swims towards a small world gives way in time", async () => {
  const {create} = await load(code("hand.js")), up = new THREE.Vector3(0, 1, 0)
  const pass = (at, R, slab, way) => { const camera = new THREE.PerspectiveCamera(50, .5, .05, 220), P = new THREE.Vector3(), D = new THREE.Vector3(0, 0, 1), lead = {position: P, velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}; let least = 99, last = null, step = null, most = 0
    const clear = (x, y, z) => (slab ? Math.abs(z - at) : Math.hypot(x, y, z - at)) - R, it = create({camera, water: {clear}})
    for (let i = 0; i < 400; i++) { way(i, P, D); camera.position.copy(P).addScaledVector(D, 22); camera.quaternion.identity(); it.step({dt: 1 / 60, t: i / 60, lead}); const c = camera.position; least = Math.min(least, clear(c.x, c.y, c.z)); if (last) { const s = c.clone().sub(last); if (step) most = Math.max(most, s.distanceTo(step)); step = s } last = c.clone() }
    return {least, most} }
  for (const [name, at, R, slab, way] of [
    ["swings past a world of 2 m", 31.9, 2, false, (i, P, D) => D.set(0, 0, 1).applyAxisAngle(up, Math.min(.4, -.4 + .005 * Math.max(0, i - 60)))], ["swings past a world of 3 m", 31.9, 3, false, (i, P, D) => D.set(0, 0, 1).applyAxisAngle(up, Math.min(.4, -.4 + .005 * Math.max(0, i - 60)))],
    ["is towed at 6 m a second", 36, 1, true, (i, P) => { P.z = Math.min(8, .1 * Math.max(0, i - 60)) }], ["is towed at 8 m a second", 36, 1, true, (i, P) => { P.z = Math.min(8, .1333 * Math.max(0, i - 60)) }]]) { const {least, most} = pass(at, R, slab, way)
    if (process.env.SAY) console.log("SAY", name, least.toFixed(2), most.toFixed(3)); assert.ok(least > 0, `${name}: ${(-least).toFixed(2)} m into the solid`); assert.ok(most < .17, `${name}: thrown ${(most * 100).toFixed(0)} cm`) }
})
