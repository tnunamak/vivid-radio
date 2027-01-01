// In the toy room the small pieces that tumble in the air hang still and turn one quick step on each kick, however uneven the drums are.
// The room hears the drum only as its pulse (portal.js), so the pulse is made here the way portal.js makes it. A release blows the heaps apart.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createToys} = await import("../public/sea/portal-toys.js")

const V = THREE.Vector3, u = v => ({value: v})
// Beats as drums play them: no two gaps in a row are alike.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], kicks = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) kicks.add(n)
function room({reduced = false} = {}) {
  let s = 1; const camera = new THREE.PerspectiveCamera(62, 412 / 860, .1, 2000), water = {uniforms: {uSun: u(new V(.3, .9, .2).normalize()), uTime: u(0), uHeroPos: u(new V())}, glsl: ""}
  const ctx = {THREE, water, camera, make() {}, reduced, quality: {name: "phone", amount: .5}, random: () => (s = s * 16807 % 2147483647) / 2147483647}
  const gate = {at: new V(), X: new V(1, 0, 0), Y: new V(0, 1, 0), N: new V(0, 0, 1), R: 6, uniforms: {uGateOpen: u(1)}}, own = {uWhiteSun: u(new V(0, 1, 0)), uRoomDeep: u(new V(0, 0, -1)), uRoomBurst: u(0)}
  const toys = createToys(ctx, gate, own, ""); toys.align(3, "play")
  camera.position.set(30, 20, -60); camera.lookAt(0, 0, -100); camera.updateMatrixWorld()
  const lens = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), ball = new THREE.Sphere()
  let pulse = 0
  // the small ones as they are drawn: turn and size of each instance of the finest level
  const frame = (n, kick, given, snare = 0) => { const t = n / 60; pulse += ((kick ? 1 : 0) - pulse) * Math.min(1, 12 / 60); toys.lay(camera, lens, ball, false, t, given ?? pulse, snare)
    const out = new Map(); for (const mesh of toys.of("play")) { const g = mesh.geometry, T = g.attributes.iTurn, S = g.attributes.iSize, L = g.attributes.iLook // each piece known by its own number
      for (let i = 0; i < g.instanceCount; i++) if (Math.hypot(S.getX(i), S.getY(i), S.getZ(i)) * .8 < 4.2) out.set(L.getY(i), new THREE.Quaternion(T.getX(i), T.getY(i), T.getZ(i), T.getW(i))) }
    return out }
  return {toys, frame}
}
// how far the small ones turned from one frame to the next, the middle of them
const turn = (a, b) => { const d = [...a].filter(([k]) => b.has(k)).map(([k, q]) => 2 * Math.acos(Math.min(1, Math.abs(q.dot(b.get(k)))))).sort((x, y) => x - y); return d[d.length >> 1] ?? 0 }
function run(how = {}, beats = n => kicks.has(n), seconds = 20) { const r = room(how), seen = []; for (let n = 0; n < seconds * 60; n++) seen.push(r.frame(n, beats(n))); return seen }

test("with uneven drums the small pieces hang still before a kick and have turned within .12 s after it", () => {
  const seen = run(), rows = [...kicks].filter(n => n > 120 && n < 1150).map(n => ({before: turn(seen[n - 9], seen[n - 1]), after: turn(seen[n - 1], seen[n + 7])}))
  assert.ok(seen[600].size > 20, `${seen[600].size} small and middle pieces in the picture`)
  for (const r of rows) { assert.ok(r.before < .02, `still before the kick: ${r.before}`); assert.ok(r.after > .15, `turned after it: ${r.after}`) }
})
test("no drums, or less motion even with drums: they turn slowly and evenly, never in steps", () => {
  for (const [how, beats] of [[{}, () => false], [{reduced: true}, n => kicks.has(n)]]) {
    const seen = run(how, beats, 12), steps = seen.slice(200).map((s, i, a) => i ? turn(a[i - 1], s) : 0).slice(1)
    assert.ok(Math.max(...steps) < .008, `${JSON.stringify(how)} ${Math.max(...steps)}`) }
})
test("the song's big moment blows the heaps apart, and only then", () => {
  const at = r => { const m = new Map(); for (const x of r.toys.of("play")) { const g = x.geometry, A = g.attributes.iAt, L = g.attributes.iLook; for (let i = 0; i < g.instanceCount; i++) m.set(L.getY(i), new V(A.getX(i), A.getY(i), A.getZ(i))) } return m }
  const moved = (a, b) => { let sum = 0, n = 0; for (const [k, p] of a) if (b.has(k)) { sum += p.distanceTo(b.get(k)); n++ } return sum / Math.max(1, n) }
  const most = release => { const r = room(); for (let n = 0; n < 120; n++) r.frame(n, false); const was = at(r); if (release) r.toys.release(2, new V(30, 20, -90)); let k = 0; for (let n = 120; n < 420; n++) { r.frame(n, false); k = Math.max(k, moved(was, at(r))) } return k }
  const open = most(true), calm = most(false); assert.ok(open > 1.3 * calm, `pieces moved ${open} m against ${calm} m`)
})
test("a pulse that is no number stops nothing for good", () => {
  const r = room(); for (let n = 0; n < 60; n++) r.frame(n, false); const a = r.frame(60, false, NaN); for (const q of a.values()) assert.ok([q.x, q.y, q.z, q.w].every(Number.isFinite))
  let last; for (let n = 61; n < 400; n++) last = r.frame(n, kicks.has(n)); const b = r.frame(400, false), c = r.frame(407, false); assert.ok([...b.values()].every(q => Number.isFinite(q.w)))
  const after = [...kicks].find(n => n > 410); for (let n = 401; n < after; n++) r.frame(n, false); const x = r.frame(after, true); for (let n = after + 1; n < after + 7; n++) r.frame(n, false); assert.ok(turn(x, r.frame(after + 7, false)) > .1, "the drum still turns them")
})
test("a snare blows up the stars, hearts and moons and nothing else, and they sink back", () => {
  const sizes = r => { const m = new Map(); for (const x of r.toys.of("play")) { const g = x.geometry, S = g.attributes.iSize, L = g.attributes.iLook; for (let i = 0; i < g.instanceCount; i++) m.set(L.getY(i), {size: Math.hypot(S.getX(i), S.getY(i), S.getZ(i)), plump: S.getW(i) > 3.5 && S.getW(i) < 6.5}) } return m }
  for (const reduced of [false, true]) { const r = room({reduced}), same = room({reduced}); for (let n = 0; n < 200; n++) { r.frame(n, false); same.frame(n, false) } const most = {true: 0, false: 0}; let least = 9, last, step = 0
    for (let n = 200; n < 245; n++) { r.frame(n, false, undefined, n < 202 ? .9 : 0); same.frame(n, false); const now = sizes(r), was = sizes(same); // the same room without the snare
      let top = 1; for (const [k, s] of now) if (was.has(k)) { const by = s.size / was.get(k).size; most[s.plump] = Math.max(most[s.plump], by); if (s.plump) top = Math.max(top, by) } if (last) step = Math.max(step, Math.abs(top - last)); last = top; least = top }
    if (reduced) { assert.ok(most.true < 1.05, "less motion: " + most.true); continue } assert.ok(most.true > 1.25, "they swell: " + most.true); assert.ok(most.false < 1.001, "blocks stay: " + most.false); assert.ok(least < 1.05, "and sink back: " + least); assert.ok(step < .2, "no jump: " + step) }
})
