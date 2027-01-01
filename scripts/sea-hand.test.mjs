// The jellyfish follows a finger: the real listener for fingers, the real hand and the real director, without a picture.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? import.meta.resolve("three") : name, from)})
const [{listenToHands}, {create: createDirector}, handed, {create: createAnswers}] = await Promise.all(["live", "director", "hand", "answers"].map(name => import(`../public/sea/${name}.js`)))
const W = 448, H = 923

/** A phone in a listener's hand, before any song: what the page does with a finger goes through the same calls as in live.js. */
function phone({reduced = false} = {}) {
  let available=true
  const on = {}, used = [], page = {innerWidth: W, innerHeight: H, document: {body: {}, addEventListener: (type, f) => { on[type] = f }}, addEventListener: (type, f) => { on[type] = f }}, camera = new THREE.PerspectiveCamera(50, W / H, .05, 220)
  const u = {uWave: {value: new THREE.Vector4()}, uWaveFade: {value: 0}, uPale: {value: 0}, uShallow: {value: new THREE.Color(.1, .8, 1)}}, water = {uniforms: u, cues: [], clear: () => 60, places: (x, y, z, r, out) => { out.length = 0; return 0 }}
  let n = 9; const random = () => (n = n * 16807 % 2147483647) / 2147483647, frame = {t: 0, dt: 1 / 60, n: 0, life: .5, dial: .5, camera, lead: {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0), pulse: 0, squeeze: 0}}
  frame.music = {kick: 0, low: 0, air: 0, pres: 0, beat: false, hitKick: 0, hitSnare: 0, hitSwell: 0, build: 0, after: 0, level: 0, intimacy: 0, harmonic: 0, spark: 0, airy: 0, gather: 0, release: 0, hush: 0}
  const director = createDirector({THREE, water, camera, random, seed: 5, reduced}), part = handed.create({camera, water, reduced}), answers = createAnswers({camera, water, random, reduced}), hand = part.hand
  listenToHands(page, {over: e => e.target === "sea", hand: () => available ? hand : null, swims: () => !reduced, used: what => used.push(what), follow: on => hand.follow(on), point: (at, down) => at ? hand.point(at.clientX / W * 2 - 1, 1 - at.clientY / H * 2, down, at.pointerType === "touch" ? .21 : 0) : hand.unpoint()})
  const send = (type, x, y, more = {}) => on[type]({type, pointerId: 1, clientX: x, clientY: y, timeStamp: frame.t * 1000, target: "sea", button: 0, pointerType: "touch", preventDefault() {}, ...more})
  const run = (seconds, each) => { for (let i = 0; i < seconds * 60; i++) { frame.n++; frame.t = frame.n / 60; director.step(frame); part.step(frame); answers.step(frame); answers.draw(frame); each?.() } }
  const shown = () => { camera.updateMatrixWorld(); return frame.lead.position.clone().project(camera) } // where the jellyfish stands in the picture
  const glow = () => answers.object.geometry.attributes.aLook.array[2], light = () => new THREE.Vector3().fromArray(answers.object.geometry.attributes.aAt.array).project(camera)
  const key = (type, code) => on[type]({code, target: page.document.body, preventDefault() {}})
  return {key, send, run, shown, hand, frame, camera, used, glow, light, answers, setAvailable(value) { available=value }, drop() { on.visibilitychange() }}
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
