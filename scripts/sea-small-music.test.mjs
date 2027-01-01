// The small creatures hear the song: the near swimmers stroke with the kick, the butterflies clap with the snare, and only at a song's greatest moment the butterflies make a ring.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createDrifters} = await import("../public/sea/life-drift.js"), {createParties} = await import("../public/sea/life-reef.js")
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dt = 1 / 60, dice = s => () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 }
const context = (seed, more, cues = []) => ({THREE, random: dice(seed), renderer: {domElement: {height: 860}}, water: {uniforms: {}, glsl: "", cues, loud: .9}, quality: {amount: .7, detail: .6}, early: [], late: [], ...more})
// Drums as people play them: no two gaps in a row are alike.
const GAPS = [31, 41, 52, 34, 39, 48, 47, 36], hits = from => { const s = new Set(); for (let n = from, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) s.add(n); return s }, kicks = hits(20), snares = hits(47)
const song = (n, {kick = true, snare = true, level = .8} = {}) => ({release: 0, hush: 0, gather: 0, level, beat: kick && kicks.has(n), hitKick: kick && kicks.has(n) ? 1 : 0, hitSnare: snare && snares.has(n) ? .8 : 0})
function swim(seconds, each, {how, leap = 0} = {}) {
  const lead = {position: V(), velocity: V(0, 0, -1.5)}, camera = new THREE.PerspectiveCamera(50, .48, .1, 200), view = {R: V(1, 0, 0), U: V(0, 1, 0), B: V(0, 0, -1), wide: .42}; camera.position.set(0, 1.5, 7); camera.lookAt(0, 0, 0); let turned = null
  for (let n = 1; n < seconds * 60; n++) { lead.position.addScaledVector(lead.velocity, dt); camera.position.addScaledVector(lead.velocity, dt)
    if (n === leap) lead.position.add(V(400, -80, 300)); if (leap && n === leap + 1) { camera.position.copy(lead.position).add(V(6, 1, -4)); camera.lookAt(lead.position); turned = true } // the lens follows one step later
    camera.updateMatrixWorld(); each({t: n * dt, dt, n, lead, camera, life: 1, music: song(n, how)}, view, turned) }
}
// Of the strokes, how many begin within .25 s of a hit: of the real ones, and of the same ones moved, which is chance.
const near = (strokes, set, late = 0) => strokes.filter(n => { for (let k = 0; k <= 15; k++) if (set.has(n - k - late)) return true; return false }).length / strokes.length
const proved = (strokes, set, what) => { const chance = [90, 170, 251, 333].reduce((s, late) => s + near(strokes, set, late) / 4, 0); assert.ok(strokes.length > 60 && near(strokes, set) > .8 && near(strokes, set) > chance + .2, `${what}: ${near(strokes, set).toFixed(2)} of ${strokes.length}, by chance ${chance.toFixed(2)}`) }
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1}
function strokes(how, more) {
  const reef = createParties(context(2, more), {}), was = new Map(), got = [], pace = []; reef.parties.forEach(p => p.on = p.huge === 1)
  swim(40, (frame, view) => { reef.step(frame, view); for (const p of reef.parties) for (const f of p.fish) { const at = down[p.kind.name]; if (at === undefined || f.gone) continue; const k = Math.floor((f.phase - at) / (p.kind.name === "bone" ? Math.PI : 6.2832) + .25), w = was.get(f); if (w && k > w.k && frame.n > 400) got.push(frame.n); if (w) { assert.ok(f.phase >= w.phase, "a stroke never runs back"); pace.push(f.quick) } was.set(f, {k, phase: f.phase}) } }, {how}); return {got, pace}
}
test("the near swimmers hold their wings up for the kick and beat them down with it, however uneven the drums are", () => proved(strokes({}).got, kicks, "strokes with the kick"))
test("without drums, or for whoever asked for less motion, they swim at their own even pace", () => { for (const [how, more] of [[{kick: false}], [{}, {reduced: true}]]) { const {pace} = strokes(how, more); assert.ok(Math.max(...pace) - Math.min(...pace) < .01, `${Math.min(...pace)} to ${Math.max(...pace)}`) } })
test("the butterflies clap with the snare", () => {
  const drift = createDrifters(context(3)), was = new Map(), got = []
  swim(40, frame => { drift.step(frame, null); for (const f of drift.all) { const k = Math.floor(f.phase + .42), w = was.get(f); if (w !== undefined && k > w && frame.n > 300) got.push(frame.n); was.set(f, k) } }); proved(got, snares, "claps with the snare")
})
test("only at the greatest moment the butterflies make a ring round the jellyfish, which goes along when the world falls elsewhere", () => {
  for (const leap of [0, 20 * 60 + 20]) { const big = {t: 20, size: 1}, drift = createDrifters(context(4, {}, [{t: 8, size: .7}, big, {t: 36, size: .8}])), seen = new Map(), p = V(); let was = new Map(), most = 0
    swim(44, frame => { drift.step(frame, null); let inside = 0, apart = 0; const k = frame.t - big.t, cut = leap && (frame.n === leap || frame.n === leap + 1), now = new Map()
      for (const f of drift.all) { if (!f.off) continue; p.set(f.px, f.py, f.pz); const d = p.distanceTo(frame.camera.position); p.applyMatrix4(frame.camera.matrixWorldInverse); if (d < 21) now.set(f, p.clone()); const o = was.get(f); if (o && !cut && d < 15) most = Math.max(most, o.distanceTo(p) / (f.size * (1 + .8 * f.in))); p.applyMatrix4(frame.camera.projectionMatrix); if (d < 15 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1) { inside++; if (Math.hypot(p.x, p.y) > .35) apart++ } }
      was = now; seen.set(Math.round(k * 60), [inside, apart]) }, {leap})
    const at = s => seen.get(s * 60); for (const s of [-1, 1, 3, 6]) assert.ok(at(s)[0] >= 25 && at(s)[1] > at(s)[0] * .8, `leap ${leap}, ${s} s: ${at(s)}`)
    for (const s of [-12, 15, 20]) assert.ok(at(s)[0] < 15, `leap ${leap}, ${s} s, another moment: ${at(s)}`); assert.ok(most < .9, `${most.toFixed(2)} lengths in one step`); drift.dispose() }
})
test("a party in the picture is still there when the world has fallen elsewhere", () => {
  const reef = createParties(context(5), {}), leap = 1200, place = new Map(); let met = 0; reef.parties.forEach((p, i) => p.on = i % 3 === 0)
  swim(24, (frame, view) => { reef.step(frame, view); for (const p of reef.parties) for (const f of p.fish) { if (f.gone || !p.on) continue; const c = f.pos.clone().applyMatrix4(frame.camera.matrixWorldInverse); if (frame.n === leap - 1) place.set(f, c); if (frame.n === leap + 1 && place.has(f)) { met++; assert.ok(c.distanceTo(place.get(f)) < .6, `${p.kind.name} ${c.distanceTo(place.get(f)).toFixed(1)} m aside`) } } }, {leap}); assert.ok(met > 4, `${met}`)
})
