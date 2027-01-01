// The jellyfish follows a finger: the real listener for fingers, the real hand and the real director, without a picture.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? import.meta.resolve("three") : name, from)})
const [{listenToHands}, {create: createDirector}, handed, {create: createAnswers}] = await Promise.all(["live", "director", "hand", "answers"].map(name => import(`../public/sea/${name}.js`)))
const W = 448, H = 923

/** A phone in a listener's hand, before any song: what the page does with a finger goes through the same calls as in live.js. */
function phone({reduced = false, thumbs = false} = {}) {
  let available=true
  const on = {}, used = [], rings = [], taps = [], page = {innerWidth: W, innerHeight: H, document: {body: {}, addEventListener: (type, f) => { on[type] = f }}, addEventListener: (type, f) => { on[type] = f }}, camera = new THREE.PerspectiveCamera(50, W / H, .05, 220)
  const u = {uWave: {value: new THREE.Vector4()}, uWaveFade: {value: 0}, uPale: {value: 0}, uShallow: {value: new THREE.Color(.1, .8, 1)}}, water = {uniforms: u, cues: [], clear: () => 60, places: (x, y, z, r, out) => { out.length = 0; return 0 }}
  let n = 9; const random = () => (n = n * 16807 % 2147483647) / 2147483647, frame = {t: 0, dt: 1 / 60, n: 0, life: .5, dial: .5, camera, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  frame.music = {kick: 0, low: 0, air: 0, pres: 0, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0, level: 0, intimacy: 0, harmonic: 0, spark: 0, airy: 0, gather: 0, release: 0, hush: 0}
  const director = createDirector({THREE, water, camera, random, seed: 5, reduced}), part = handed.create({camera, water, reduced}), answers = createAnswers({camera, water, random, reduced}), hand = part.hand
  listenToHands(page, {over: e => e.target === "sea", hand: () => available ? hand : null, swims: () => !reduced, used: what => used.push(what), follow: on => hand.follow(on), stick: thumbs ? (at, from, to, waits) => { rings.push(at && from && {...from}); if (!waits) hand.stick(at) } : null, go: () => hand.go(), tap: () => taps.push(1), point: (at, down) => at ? hand.point(at.clientX / W * 2 - 1, 1 - at.clientY / H * 2, down, at.pointerType === "touch" ? .21 : 0) : hand.unpoint()})
  const send = (type, x, y, more = {}) => on[type]({type, pointerId: 1, clientX: x, clientY: y, timeStamp: frame.t * 1000, target: "sea", button: 0, pointerType: "touch", preventDefault() {}, ...more})
  const run = (seconds, each) => { for (let i = 0; i < seconds * 60; i++) { frame.n++; frame.t = frame.n / 60; director.step(frame); part.step(frame); answers.step(frame); answers.draw(frame); each?.() } }
  const shown = () => { camera.updateMatrixWorld(); return frame.lead.position.clone().project(camera) } // where the jellyfish stands in the picture
  const glow = () => answers.object.geometry.attributes.aLook.array[2], light = () => new THREE.Vector3().fromArray(answers.object.geometry.attributes.aAt.array).project(camera)
  const key = (type, code) => on[type]({code, target: page.document.body, preventDefault() {}})
  return {rings, taps, key, send, run, shown, hand, frame, camera, used, glow, light, answers, setAvailable(value) { available=value }, drop() { on.visibilitychange() }}
}

test("the jellyfish follows a dragged finger, and the ride comes back by itself when it is let go", () => {
  for (const [x, side] of [[70, -1], [380, 1]]) {
    const p = phone(); p.run(4); p.send("pointerdown", 224, 600); p.run(.05); let most = 0, last = p.shown()
    for (let i = 1; i <= 15; i++) { p.send("pointermove", 224 + (x - 224) * i / 15, 600 - 10 * i); p.run(1 / 60, () => { const now = p.shown(); most = Math.max(most, Math.hypot(now.x - last.x, now.y - last.y)); last = now }) }
    assert.ok(p.hand.follows, "the first drag leads it"); assert.deepEqual(p.used, ["swim"])
    p.run(1.8, () => { const now = p.shown(); most = Math.max(most, Math.hypot(now.x - last.x, now.y - last.y)); last = now })
    const at = p.shown(), finger = {x: Math.max(-.51, Math.min(.51, x / W * 2 - 1)), y: 1 - 450 / H * 2 + .21}
    assert.ok(Math.abs(at.x - finger.x) < .15 && Math.abs(at.y - finger.y) < .12, `it stands at ${at.x.toFixed(2)} ${at.y.toFixed(2)}, the finger asks for ${finger.x.toFixed(2)} ${finger.y.toFixed(2)}`)
    assert.ok(most < .06, `it glides and never jumps: ${most} of half a picture in one picture`)
    const before = p.camera.getWorldDirection(new THREE.Vector3()); p.run(1); assert.ok(before.cross(p.camera.getWorldDirection(new THREE.Vector3())).y * side < -.1, "and led to the edge, it turns the world that way")
    p.send("pointerup", x, 450); const from = p.frame.lead.position.clone(); p.run(.7); assert.ok(p.frame.lead.position.distanceTo(from) > 1.5, "it glides out"); let spin = 0, was = p.camera.quaternion.clone()
    p.run(7, () => { spin = Math.max(spin, was.angleTo(p.camera.quaternion)); was = p.camera.quaternion.clone() }); assert.ok(!p.hand.taken, "the ride goes on"); assert.ok(spin < .06, `softly: ${spin} radians in one picture`)
  }
})
test("a touch is answered under the finger in the same picture, and a tap turns the jellyfish without taking the ride", () => {
  const p = phone(); p.run(4); assert.equal(p.glow(), 0); const P = p.shown(), toward = () => { const s = new THREE.Vector3().copy(p.frame.lead.position).add(p.frame.lead.forward).project(p.camera), at = p.shown(); return s.x - at.x }
  const before = toward(); p.send("pointerdown", 400, 300); p.run(1 / 60); assert.ok(p.glow() > .9, "light at once"); const l = p.light(); assert.ok(Math.hypot(l.x - (400 / W * 2 - 1), l.y - (1 - 300 / H * 2)) < .001, "under the finger")
  p.run(.1); p.send("pointerup", 400, 300); p.run(.3); assert.ok(!p.hand.taken, "a tap leaves the ride"); assert.ok(toward() > before + .03, `its head turns: ${before} to ${toward()}`); p.run(5); assert.ok(p.glow() < .01, "and the light goes out"); assert.ok(P)
})
test("two fingers turn the view and never lead, and so does the right button", () => {
  const p = phone(); p.run(4); p.send("pointerdown", 100, 400); p.send("pointerdown", 300, 400, {pointerId: 2}); for (let i = 1; i < 9; i++) { p.send("pointermove", 100 + 9 * i, 400); p.send("pointermove", 300 + 9 * i, 400, {pointerId: 2}); p.run(1 / 60) }
  assert.ok(p.hand.held && !p.hand.follows); p.send("pointerup", 300, 400, {pointerId: 2}); p.send("pointermove", 220, 400); assert.ok(!p.hand.follows, "the finger that stays does not fling it"); p.send("pointerup", 220, 400); assert.ok(!p.used.includes("swim"))
  const m = phone(), mouse = {pointerType: "mouse", button: 2}; m.run(4); m.send("pointerdown", 100, 400, mouse); m.send("pointermove", 180, 400, mouse); m.run(.1); assert.ok(m.hand.held && !m.hand.follows); m.send("pointerup", 180, 400, mouse)
  m.send("pointerdown", 100, 400, {pointerType: "mouse"}); m.send("pointermove", 180, 400, {pointerType: "mouse"}); m.run(.1); assert.ok(m.hand.follows, "the left one leads")
})
test("until somebody touches it the sea shows how, and a viewer who wants less motion gets only the light", () => {
  const p = phone(); p.run(3); p.hand.invite(); let wide = 0; p.run(4, () => { wide = Math.max(wide, Math.abs(p.light().x)) }); assert.ok(p.glow() > .5 && wide > .3, "a light wanders"); assert.ok(!p.hand.taken); p.run(4); assert.equal(p.hand.inviting, false)
  const q = phone({reduced: true}); q.run(3); const at = q.frame.lead.forward.clone(); q.send("pointerdown", 400, 300); q.run(1 / 60); assert.ok(q.glow() > .9); assert.ok(q.frame.lead.forward.angleTo(at) < .01); assert.ok(!q.answers.object.geometry.attributes.aLook.array.some((v, i) => i > 2 && i % 3 === 2 && v > 0), "no rings, no sparks"); q.send("pointermove", 300, 300); q.run(.1); assert.ok(!q.hand.follows)
})

test("water that nobody touches costs no drawing, and one that waits for its shader keeps its place in the line", () => {
  const p = phone(), mesh = p.answers.object; p.run(1); assert.equal(mesh.visible, false, "asleep")
  p.send("pointerdown", 224, 400); p.run(1 / 60); assert.equal(mesh.visible, true, "in the picture of the touch itself")
  p.send("pointerup", 224, 400); p.run(1); assert.equal(mesh.visible, true, "the rings run out"); p.run(6); assert.equal(mesh.visible, false, "asleep again")
  mesh.layers.mask = 0; p.run(1 / 60); assert.equal(mesh.visible, true, "sea.js holds it back and makes first what is in sight")
})

test("a stationary two-finger touch still turns when one stays",()=>{
  const p=phone();p.run(1);p.send("pointerdown",100,400);p.send("pointerdown",300,400,{pointerId:2});p.send("pointerup",300,400,{pointerId:2});p.send("pointermove",120,400);
  assert.ok(p.hand.held&&!p.hand.follows);p.send("pointerup",120,400)
})
test("a view held while becoming unavailable is released on pointer up or visibility change",()=>{
  for(const drop of [false,true]){
    const p=phone();p.run(1);p.send("pointerdown",100,400);p.send("pointerdown",300,400,{pointerId:2});p.send("pointermove",120,400);assert.equal(p.hand.held,true)
    p.setAvailable(false);if(drop)p.drop();else{p.send("pointerup",300,400,{pointerId:2});p.send("pointerup",120,400)}
    p.setAvailable(true);assert.equal(p.hand.held,false);assert.equal(p.hand.follows,false)
  }
})

test("a key that is let go while something else has the view steers no longer", () => {
  for (const code of ["ArrowLeft", "KeyW"]) for (const leave of [p => p.key("keyup", code), p => p.drop()]) {
    const p = phone(); p.run(4); p.key("keydown", code); p.run(.5); assert.ok(p.hand.taken); p.setAvailable(false); leave(p); p.setAvailable(true); p.run(95); assert.ok(!p.hand.swims && !p.hand.taken, `${code}: the ride comes back`)
  }
})

test("each thumb has one job: the left one swims where it is pushed and leaves the view alone, the right one turns the view and leads nowhere", () => {
  const view = p => p.camera.getWorldDirection(new THREE.Vector3()), side = p => new THREE.Vector3(1, 0, 0).applyQuaternion(p.camera.quaternion)
  for (const [dx, dy, want] of [[0, -70, p => view(p)], [70, 0, p => side(p)], [-70, 0, p => side(p).negate()], [0, 70, p => view(p).negate()]]) {
    const p = phone({thumbs: true}); p.run(6); p.send("pointerdown", 90, 600); p.run(1 / 60); for (let i = 1; i <= 6; i++) { p.send("pointermove", 90 + dx * i / 6, 600 + dy * i / 6); p.run(1 / 60) }
    assert.deepEqual(p.used, ["swim"]); assert.ok(p.hand.paddles); const before = view(p), from = p.frame.lead.position.clone(); let most = 0; p.run(3, () => { most = Math.max(most, view(p).angleTo(before)) })
    assert.ok(most < .02, `the view stays: ${most}`); const went = p.frame.lead.position.clone().sub(from); assert.ok(went.length() > 6, `it swims: ${went.length()} m`); assert.ok(went.normalize().dot(want(p)) > .6, `${dx} ${dy}: where it is pushed, ${went.dot(want(p))}`)
    const at = p.shown(); assert.ok(Math.abs(at.x) < .6 && Math.abs(at.y) < .8, "and it stays in the picture"); p.send("pointerup", 90 + dx, 600 + dy); p.run(2); const rest = p.frame.lead.position.clone(); p.run(1); assert.ok(p.frame.lead.position.distanceTo(rest) < 2, "let go, it waits"); assert.ok(p.hand.taken); p.run(16); assert.ok(!p.hand.taken, "and after a while the ride goes on")
  }
  const p = phone({thumbs: true}); p.run(6); const before = view(p); p.send("pointerdown", 330, 600); for (let i = 1; i <= 8; i++) { p.send("pointermove", 330 - 12 * i, 600); p.run(1 / 60) }
  assert.deepEqual(p.used, ["look"]); assert.ok(!p.hand.swims && view(p).angleTo(before) > .5); p.run(.3); const left = view(p); p.run(5); assert.ok(view(p).angleTo(left) < .02, "the view stays where it was left"); p.send("pointerup", 234, 600)
})
test("both thumbs work together, two fingers that land together are a pinch, and a tap is a tap on either side", () => {
  const p = phone({thumbs: true}); p.run(6); p.send("pointerdown", 90, 600); p.run(.3); p.send("pointermove", 90, 530); p.run(.5); const before = p.camera.getWorldDirection(new THREE.Vector3()), other = {pointerId: 2}
  p.send("pointerdown", 330, 600, other); for (let i = 1; i <= 6; i++) { p.send("pointermove", 330 - 10 * i, 600, other); p.run(1 / 60) } assert.deepEqual(p.used, ["swim", "look"]); assert.ok(p.hand.swims && p.camera.getWorldDirection(new THREE.Vector3()).angleTo(before) > .3); p.send("pointerup", 270, 600, other); p.run(.2); assert.ok(p.hand.swims, "the left thumb still swims"); p.send("pointerup", 90, 530); assert.ok(!p.hand.swims); assert.equal(p.rings.at(-1), null)
  const q = phone({thumbs: true}); q.run(6); q.send("pointerdown", 150, 500); q.run(1 / 60); q.send("pointerdown", 300, 400, other); const wide = q.hand.wide; for (let i = 1; i <= 6; i++) { q.send("pointermove", 150 + 8 * i, 500); q.send("pointermove", 300 - 8 * i, 400, other); q.run(1 / 60) } q.run(.5); assert.ok(!q.hand.swims && q.hand.wide > wide + .2, "a pinch"); q.send("pointerup", 200, 500); q.send("pointerup", 250, 400, other); assert.equal(q.taps.length, 0)
  for (const x of [90, 330]) { const r = phone({thumbs: true}); r.run(6); r.send("pointerdown", x, 500); r.run(.05); assert.ok(r.glow() > .9, "light under it at once"); r.send("pointerup", x, 500); assert.equal(r.taps.length, 1); r.run(1); assert.ok(!r.hand.taken) }
})
test("a stick pushed past its rim comes along, so that turning back is felt at once, and it is gone when nobody looks", () => {
  const p = phone({thumbs: true}); p.run(6); p.send("pointerdown", 60, 600); p.run(.2); p.send("pointermove", 200, 600); assert.ok(p.hand.push.x > .99); p.send("pointermove", 120, 600); assert.ok(p.hand.push.x < -.1, `${p.hand.push.x}`); p.drop(); assert.ok(!p.hand.swims); assert.equal(p.rings.at(-1), null); p.send("pointermove", 200, 600); assert.ok(!p.hand.swims)
})

test("a thumb pushed far ahead and let go leaves the jellyfish swimming where the view goes, until the left is touched", () => {
  const set = () => { const p = phone({thumbs: true}); p.run(6); p.send("pointerdown", 90, 700); p.run(.2); for (let i = 1; i <= 10; i++) { p.send("pointermove", 90, 700 - 15 * i); p.run(1 / 60) } p.send("pointerup", 90, 550); return p }, other = {pointerId: 2}
  const p = set(); assert.ok(p.hand.going); const from = p.frame.lead.position.clone(); p.run(20); assert.ok(p.hand.swims && p.hand.thrust > 2.4, "longer than a resting jellyfish waits, and faster than a thumb pushes"); assert.ok(p.frame.lead.position.distanceTo(from) > 5)
  const yaw = p.hand.look.yaw; p.send("pointerdown", 330, 600, other); for (let i = 1; i <= 8; i++) { p.send("pointermove", 330 - 15 * i, 600, other); p.run(1 / 60) } p.send("pointerup", 210, 600, other); p.run(1)
  assert.ok(p.hand.going && Math.abs(p.hand.look.yaw - yaw) > .5, "looking round steers it"); const look = p.camera.getWorldDirection(new THREE.Vector3()), was = p.frame.lead.position.clone(); p.run(1); assert.ok(p.frame.lead.position.clone().sub(was).normalize().dot(look) > .8, "it swims where the view goes")
  p.send("pointerdown", 90, 600); p.run(.05); p.send("pointerup", 90, 600); assert.ok(!p.hand.going && !p.hand.swims, "a touch on the left stops it")
  const q = set(); q.send("pointerdown", 100, 500); q.send("pointerdown", 300, 400, other); q.run(.3); assert.ok(q.hand.going, "a pinch does not"); q.send("pointerup", 100, 500); q.send("pointerup", 300, 400, other); q.run(95); assert.ok(!q.hand.going && !q.hand.taken, "the ride comes back at last")
  const r = phone({thumbs: true}); r.run(6); r.send("pointerdown", 90, 700); r.run(.2); r.send("pointermove", 90, 640); r.run(.3); r.send("pointerup", 90, 640); assert.ok(!r.hand.swims, "an ordinary push ends with the thumb"); const s = set(); s.drop(); assert.ok(!s.hand.swims)
})

test("two thumbs set down together are two thumbs, and a slow tap on the left is still a tap", () => {
  const other = {pointerId: 2}
  for (const [l, r] of [[60, 390], [90, 340]]) for (const first of ["left", "right"]) { const p = phone({thumbs: true}); p.run(6); const wide = p.hand.wide
    if (first === "left") { p.send("pointerdown", l, 700); p.run(1 / 60); p.send("pointerdown", r, 730, other) } else { p.send("pointerdown", r, 730, other); p.run(1 / 60); p.send("pointerdown", l, 700) }
    for (let i = 1; i <= 8; i++) { p.send("pointermove", l, 700 - 8 * i); p.send("pointermove", r - 8 * i, 730, other); p.run(1 / 60) } p.run(.2)
    assert.ok(p.hand.swims && p.hand.push.y > .9, `${first} first: the left swims`); assert.ok(Math.abs(p.hand.wide - wide) < .05, "nothing zooms"); assert.deepEqual([...p.used].sort(), ["look", "swim"]) }
  const q = phone({thumbs: true}); q.run(6); q.send("pointerdown", 90, 600); q.run(.3); q.send("pointerup", 92, 601); assert.equal(q.taps.length, 1)
  const s = phone({thumbs: true}); s.run(6); s.send("pointerdown", 90, 600); for (let i = 1; i <= 6; i++) { s.send("pointermove", 90, 600 - 8 * i); s.run(1 / 60) } s.send("pointerup", 90, 552); assert.equal(s.taps.length, 0, "a short swim is no tap")
})
