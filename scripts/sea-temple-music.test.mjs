// The temple answers the song (public/sea/temple.js): a great moment completes it or builds it anew, kicks swing it, snares light it; and while it stands the hidden half of the sea is not painted.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create, keptBox, GATHER, HOLD, TURN, SWING} = await import("../public/sea/temple.js"), {createPost} = await import("../public/sea/post.js"), {createWater} = await import("../public/sea/water.js"); hooks.deregister()
const V = THREE.Vector3
// Beats two a second, phrases of eight beats, a kick or a snare where the test wants one.
const bench = ({cues = [], reduced = false, hit = () => ({}), pitch = 0} = {}) => {
  const boxes = [], renderer = {target: null, getRenderTarget() { return this.target }, setRenderTarget(t) { this.target = t }, clear() { boxes.push(["clear", this.target.scissorTest]) }, render(scene) { this.seen = scene.children[0]?.material?.uniforms ?? this.seen; boxes.push(["draw", this.target?.scissorTest ? this.target.scissor.toArray() : null]) }}
  const water = createWater(), post = createPost(renderer, 372, 678, {name: "phone", samples: 0, glowMips: 5}), camera = new THREE.PerspectiveCamera(50, .55, .05, 220); camera.rotation.x = pitch; water.song = {phrase: 0}; water.cues = cues
  const it = create({THREE, water, renderer, post, camera, reduced}), temple = water.temple; let n = 0
  const step = () => { const beat = n % 30 === 0 && n > 0; if (n % 240 === 0) water.song.phrase++; it.step({t: n / 60, dt: 1 / 60, music: {beat, level: .6, ...hit(n / 60)}, lead: {position: new V(0, 0, -7)}}); n++ }
  return {it, water, temple, renderer, post, camera, boxes, step, get t() { return (n - 1) / 60 }, to(t) { while (n / 60 <= t) step() }, until(test) { for (let k = 0; k < 6000 && !test(); k++) step(); assert.ok(test(), "it comes to that") }, end() { it.dispose(); post.dispose() }}
}
test("it gathers before a great moment, waits for it, and is whole with it", () => {
  for (const at of [21.3, 23.77]) { const b = bench({cues: [{t: at, size: 1}]}); b.temple.call(); b.until(() => b.temple.on); assert.ok(at - b.t <= GATHER && at - b.t > 1.5, "it starts for the moment, not for a phrase: " + (at - b.t))
    b.to(at - 1 / 60); assert.ok(b.temple.k > HOLD * .8 && b.temple.k <= HOLD, "gathered, held ready: " + b.temple.k); b.to(at + .3); assert.ok(b.temple.k > .9, "thrown home: " + b.temple.k); assert.ok(HOLD < .35, "only round the jellyfish, so that the moment has a world to change"); b.end() }
  const rich = bench({cues: [{t: 21.3, size: 1}]}), stand = x => { rich.water.places = (a, b, c, reach, out) => { out.push({x, y: 0, z: -20, radius: 9}); return 1 } }; stand(12); rich.temple.call(); rich.until(() => rich.temple.on); assert.ok(rich.temple.normal.x > 0); stand(-12); rich.to(21.25); assert.ok(rich.temple.normal.x > 0, "it does not change while it waits"); rich.to(21.35); assert.ok(rich.temple.normal.x < 0, "built of the half that is rich by then"); rich.end()
  const far = bench({cues: [{t: 90, size: 1}]}); far.temple.call(); far.until(() => far.temple.on); assert.ok(far.t < 10, "one that is far off is not waited for"); far.end()
})
test("a great moment while it stands builds the hall anew out of the other half, once", () => {
  const b = bench(); b.temple.call(); b.until(() => b.temple.state === "stands"); b.to(b.t + 3); const at = b.t + .5; b.water.cues = [{t: at, size: 1}, {t: at + 4, size: 1}]; b.to(at - 1 / 60); const kept = b.temple.normal.x; assert.equal(b.temple.turn, 1)
  b.to(at + .1); assert.ok(b.temple.turn < 1, "on the moment"); assert.ok(b.temple.normal.x * kept < 0, "the other half is kept"); b.it; b.temple.draw(new THREE.Scene()); assert.equal(b.boxes.at(-2)[1], null, "both halves are needed meanwhile")
  b.to(at + TURN + .1); assert.equal(b.temple.turn, 1); const now = b.temple.normal.x; b.to(at + 4.5); if (b.temple.state === "stands") assert.ok(b.temple.normal.x * now > 0, "once"); b.end()
  const steered = bench(); steered.temple.call(); steered.until(() => steered.temple.state === "stands"); steered.to(steered.t + 3); steered.water.cues = [{t: steered.t + .1, size: 1}]; steered.to(steered.t + .3); steered.water.free = .5; steered.to(steered.t + .6); assert.equal(steered.temple.on, false, "a hand has the free sea at once all the same"); steered.end()
})
test("a kick swings the halves open and they close again; without hits they only breathe, and with reduced motion they rest", () => {
  const swings = (hit, reduced) => { const b = bench({hit, reduced}), all = []; b.temple.call(); b.until(() => b.temple.state === "stands"); const t0 = b.t; while (b.t < t0 + 5) { b.step(); all.push(b.temple.swing) } b.end(); return all.slice(60) }
  const kicked = swings(t => ({hitKick: t % 1 < .05 ? .9 : 0})), quiet = swings(() => ({})), still = swings(t => ({hitKick: t % 1 < .05 ? .9 : 0}), true), range = a => Math.max(...a) - Math.min(...a)
  assert.ok(range(kicked) > SWING * .4, "a kick is seen: " + range(kicked)); assert.ok(Math.max(...kicked) <= SWING); assert.ok(range(quiet) < SWING * .05, "calm: " + range(quiet)); assert.equal(Math.max(...still), 0)
  let peaks = 0; for (let k = 1; k < kicked.length - 1; k++) peaks += kicked[k] > kicked[k - 1] && kicked[k] >= kicked[k + 1]; assert.ok(peaks >= 3 && peaks <= 5, "one swing for one kick: " + peaks); assert.ok(Math.max(...kicked.slice(1).map((x, k) => Math.abs(x - kicked[k]))) < SWING * .2, "the hall is never somewhere else one picture after the drum")
})
test("while it stands only the kept half is painted, and no dot looks outside it", () => {
  for (const pitch of [0, -.35, .3]) { const b = bench({pitch}); b.temple.call(); b.until(() => b.temple.on); b.temple.draw(new THREE.Scene()); assert.equal(b.boxes.at(-2)[1], null, "the whole sea while the front runs"); b.until(() => b.temple.state === "stands"); b.step(); b.temple.draw(new THREE.Scene())
    assert.deepEqual(b.boxes.at(-3), ["clear", false]); const box = b.boxes.at(-2)[1]; assert.ok(box && box[2] < 372 * .72, "less than three quarters: " + box); assert.equal(b.water.portal?.picture?.scissorTest ?? false, false); b.end() }
  const w = 372, h = 678, view = {x: Math.tan(25 * Math.PI / 180) * w / h, y: Math.tan(25 * Math.PI / 180)}, third = Math.atan(view.x) / 3, q = new V(), fold = x => 1 - Math.abs(1 - ((x % 2) + 2) % 2)
  for (const side of [1, -1]) for (const off of [-third, 0, third]) for (const pitch of [-.5, 0, .5]) for (const swing of [0, SWING]) { const n = new V(side * Math.cos(off), 0, Math.sin(off)).applyEuler(new THREE.Euler(pitch, 0, 0)), [x0, , wide] = keptBox(n, view, w, h, SWING)
    for (let x = 0; x <= 30; x++) for (let y = 0; y <= 30; y++) { const r = new V((x / 15 - 1) * view.x, (y / 15 - 1) * view.y, -1), s = r.dot(n); q.copy(r).addScaledVector(n, -2 * Math.min(0, s) - swing); const at = fold(q.x / (Math.max(.05, -q.z) * view.x) * .5 + .5) * w; assert.ok(at >= x0 - .01 && at <= x0 + wide + .01, `dot ${x},${y} looks at ${at}, painted ${x0} to ${x0 + wide} (side ${side}, off ${off}, pitch ${pitch}, swing ${swing})`) } }
})
test("the ring of a snare is still seen far down the hall", () => {
  let hit = -1; const b = bench({hit: t => ({hitSnare: hit < 0 || t - hit > .05 ? 0 : .9})}); b.temple.call(); b.until(() => b.temple.state === "stands"); b.to(b.t + 2); hit = b.t + .1; let light = 0
  for (let k = 0; k < 120; k++) { b.step(); b.temple.draw(new THREE.Scene()); const [far, bright] = b.renderer.seen.uRings.value.toArray(); if (far > 50 && !light) light = bright } assert.ok(light > .2, "its light 50 m down the hall: " + light); b.end()
})

test("a snare does not send a moving ring through the reduced-motion temple",()=>{
  let hit=-1;const b=bench({reduced:true,hit:t=>({hitSnare:hit>=0&&t-hit<.05?.9:0})})
  b.temple.call();b.until(()=>b.temple.state==="stands");b.to(b.t+2);hit=b.t+.1
  try{for(let n=0;n<120;n++){b.step();b.temple.draw(new THREE.Scene());const [,a,,c]=b.renderer.seen.uRings.value.toArray();assert.equal(a,0);assert.equal(c,0)}}finally{b.end()}
})
