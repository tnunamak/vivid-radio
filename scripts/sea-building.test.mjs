import {readFileSync} from "node:fs"
// The building that the song leaves behind the jellyfish: one kick throws one arch open, a hard kick a large one, and its flight strikes on the great moment.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {create} = await import("../public/sea/song.js")

// Beats as drums play them: no two gaps in a row are alike. Every third one is hard.
const GAPS = [31, 42, 52, 31, 39, 48, 47, 36], drums = new Map(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) drums.set(n, i % 3 === 0 ? 1 : .3)
const CUE = 47 // seconds: a great moment that is not the largest, so it belongs to the flight
function row(n, {beats = true, snares = true, release = -1}) {
  const hit = beats ? drums.get(n) ?? 0 : 0, near = release > 0 ? release - n / 60 : 99
  return {beat: hit > 0, kick: hit ? .5 + .4 * hit : .3, hitKick: hit ? .6 + .4 * hit : 0, hitSnare: (snares === true || snares && snares(n)) && drums.has(n - 14) ? .9 : 0, low: .6, level: .75, air: .3, pres: .35, harmonic: .5, airy: .3, spark: .3, intimacy: 0, hush: 0, gather: near > 0 && near < 2 ? .8 : 0, release: near <= 0 && near > -1 ? 1 + near : 0}
}
// The building alone: a straight way at three metres a second, and a lens that swims ahead and looks back over the one it follows.
function run({seconds = 30, cues = null, reduced = false, water: more = {}, look = () => {}, ...how} = {}) {
  const lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(3, 0, 0), forward: new THREE.Vector3(1, 0, 0)}, water = {uniforms: {uHeroPos: {value: lead.position}}, glsl: "", cues, ...more}, camera = new THREE.PerspectiveCamera(50, .49, .05, 220)
  const renderer = {getDrawingBufferSize: v => v.set(412, 860)}, part = create({water, THREE, camera, renderer, seed: 17, reduced, quality: {name: "phone", detail: .55}})
  try { for (let n = 1; n < seconds * 60; n++) { lead.position.x = n / 20; camera.position.set(n / 20 + 26, 4, 9); camera.lookAt(lead.position); camera.updateMatrixWorld(); part.step({t: n / 60, dt: 1 / 60, music: row(n, how), lead, camera, life: .7}); look(water.song, n, camera, part, lead); if (n % 60 === 0) part.draw({camera, lead}) } } finally { part.dispose() }
}
const struck = a => !a.bare && a.open !== null && !a.soft, wide = a => Math.max(a.R, a.L), mean = l => l.reduce((a, b) => a + b, 0) / l.length

test("one kick throws one waiting arch open, most of the way within a fifth of a second where it is far and within a second beside the lens, and a hard kick a larger one", () => {
  const seen = new Map(), opened = []
  run({look: (song, n) => { let now = 0; for (const a of song.arches) { if (struck(a) && !seen.has(a.id)) { seen.set(a.id, {n, a}); opened.push({n, a}); now++ } const s = seen.get(a.id); if (s && n === s.n + Math.ceil(12 / a.pace)) s.early = wide(a) } assert.ok(now <= 1, `${now} arches at once`) }})
  assert.ok(opened.length >= 6, `${opened.length} arches answered`); for (const {n} of opened) assert.ok(drums.has(n), `an arch opened at ${n}, between the kicks`)
  for (const {early, a} of seen.values()) if (early !== undefined) assert.ok(early > .85 * Math.max(a.R0, a.L0), "it is still on its way")
  const paces = [...seen.values()].map(s => s.a.pace); assert.ok(Math.min(...paces) >= .2 && Math.max(...paces) > .8, `${paces}`)
  const loud = opened.filter(o => drums.get(o.n) === 1), soft = opened.filter(o => drums.get(o.n) < 1); assert.ok(loud.length && soft.length)
  assert.ok(mean(loud.map(o => o.a.hit)) > mean(soft.map(o => o.a.hit)) + .4)
})
test("a snare fills one bay; without snares the bays fill by themselves", () => {
  const was = new Map(); let filled = 0; run({look: (song, n) => { let now = 0; for (const a of song.arches) { if (a.filled !== null && !was.has(a.id)) { was.set(a.id, n); filled++; now++; assert.ok(drums.has(n - 14), "between the snares") } } assert.ok(now <= 1) }}); assert.ok(filled >= 3, `${filled} bays`)
  const set = new Map(); run({snares: n => n > 900, look: song => { for (const a of song.arches) { assert.ok(a.set >= (set.get(a.id) ?? 0) - 1e-6, `a bay went from ${set.get(a.id)} back to ${a.set}`); set.set(a.id, a.set) } }})
  let full = 0; run({snares: false, look: (song, n) => { for (const a of song.arches) { assert.equal(a.filled, null); if (!a.bare && a.set > .9) full++ } }}); assert.ok(full > 0)
})
test("without kicks, or with less motion, arches unfold slowly", () => {
  for (const how of [{beats: false}, {reduced: true}]) { const was = new Map(); let grown = 0; run({...how, look: song => { for (const a of song.arches) if (!a.bare && !a.away) { const w = a.grow, b = was.get(a.id) ?? 0; assert.ok(w - b < .02, `a jump of ${w - b}`); was.set(a.id, w); if (w > .9) grown++ } }}); assert.ok(grown > 0, JSON.stringify(how)) }
})
test("nothing opens while the song gathers, and its release throws all that wait open", () => {
  let waits = 0, before = null; run({release: 24, seconds: 26, look: (song, n) => { const left = song.arches.filter(a => a.open === null).length, done = song.arches.filter(a => !a.bare && a.open !== null).length; if (n > 22.1 * 60 && n < 24 * 60) { before ??= done; assert.equal(done, before, "it opened too soon"); waits = left } if (n === 24 * 60 + 3) { assert.ok(waits >= 2, `${waits} waited`); assert.ok(left <= 1, `${left} still wait`) } }})
})
test("the flight draws its wings up before the great moment, strikes down on it, and every later stroke waits for a kick", () => {
  const strokes = []; let high = -9, low = 9, flew = false, last = 0
  run({seconds: 54, cues: [{t: CUE, size: .9}, {t: 300, size: 1}], release: CUE, look: (song, n) => { const t = n / 60, wing = song.arches.filter(a => a.wing > .9).at(-1); if (!wing) return; flew = true; if (t < CUE) assert.ok(song.flying > .05 && song.flying < .9, `the director still has time to turn to it: ${song.flying}`); else if (t > CUE + 5) assert.ok(song.flying > .99); for (const k of ["px", "py", "pz", "R", "L", "lift", "land"]) assert.ok(Number.isFinite(wing[k]), k)
    if (t < CUE) high = Math.min(high === -9 ? 9 : high, wing.lift); else if (t < CUE + .8) low = Math.max(low === 9 ? -9 : low, wing.lift)
    if (wing.lift > last + .01 && !strokes.at(-1)?.on) strokes.push({n, on: true}); else if (wing.lift <= last && strokes.at(-1)) strokes.at(-1).on = false; last = wing.lift }})
  assert.ok(flew, "it flew"); assert.ok(high < -.6, `drawn up to ${high}`); assert.ok(low > .4, `struck down to ${low}`)
  const falls = strokes.filter(s => s.n > CUE * 60 - 12); assert.ok(Math.abs(falls[0].n / 60 - CUE) < .15, `it struck at ${falls[0].n / 60}`); assert.ok(falls.length >= 2)
  for (const {n} of falls.slice(1)) assert.ok([...Array(10)].some((_, k) => drums.has(n - k)), `a stroke at ${n}, without a kick`)
})
test("the widest part of the wing is seen to fall within a sixth of a second of the great moment, and never jumps", () => {
  const way = new Map(); let widest = null, last = null, jump = 0
  run({seconds: 54, cues: [{t: CUE, size: .9}, {t: 300, size: 1}], release: CUE, look: (song, n) => { const t = n / 60; if (t < CUE - .2) return; widest ??= song.arches.filter(a => a.wing > .9).reduce((a, b) => b.R > a.R ? b : a); if (last !== null) jump = Math.max(jump, Math.abs(widest.lift - last)); last = widest.lift; way.set(n, last) }})
  const at = x => way.get(Math.round((CUE + x) * 60)), whole = at(.6) - at(-.1); assert.ok(at(1 / 6) - at(-.1) > whole * .3, `only ${((at(1 / 6) - at(-.1)) / whole).toFixed(2)} of its fall`); assert.ok(jump < whole * .12, `a jump of ${(jump / whole).toFixed(2)} in one picture`)
})
test("where the building was broken off, its flight hangs no band across the gap: the body closes up, and no feather is long", () => {
  const temple = {on: false}; let gap = 0, longest = 0, feathers = 0, apart = 0
  run({seconds: 50, cues: [{t: CUE, size: .9}, {t: 300, size: 1}], release: CUE, water: {temple}, look: (song, n, camera, part, lead) => { const t = n / 60, list = song.arches, span = (a, b) => Math.hypot(a.px - b.px, a.py - b.py, a.pz - b.pz)
    temple.on = t > 24 && t < 36; if (t < 36.1 || t > CUE + 1) return // away for twelve seconds, as in another world: nothing is built
    if (!song.flying) gap = Math.max(gap, ...list.slice(1).map((a, k) => span(a, list[k]))); if (t > CUE - .4) apart = Math.max(apart, ...list.slice(1).map((a, k) => a.wing > .9 && list[k].wing > .9 ? span(a, list[k]) : 0))
    part.draw({camera, lead}); const {attributes: {a, b}, instanceCount} = part.object.children[2].geometry
    for (let i = 0; i < instanceCount; i++) if (b.array[i * 4] > 2.5) { const k = list.findIndex(x => x.i === a.array[i * 4]), d = span(list[k], list[k + 1]); feathers++; longest = Math.max(longest, d) } }})
  assert.ok(gap > 30, `it was broken off for ${gap} m`); assert.ok(feathers > 100, `${feathers} feathers`); assert.ok(longest < 26, `a feather of ${longest.toFixed(1)} m`); assert.ok(apart < 12, `a hole of ${apart.toFixed(1)} m in the body`)
})
test("the flight gathers where nothing stands between it and the lens", () => {
  // A ball in the middle of the view, six metres wide, thirty from the lens: the places first in the list lie behind it.
  const wall = new THREE.Vector3(), line = new THREE.Vector3(); let checked = 0
  run({seconds: 48, cues: [{t: CUE, size: .9}, {t: 300, size: 1}], release: CUE, water: {places: (x, y, z, reach, out) => { out[0] = {x: wall.x, y: wall.y, z: wall.z, radius: 3}; return 1 }}, look: (song, n, camera) => {
    camera.getWorldDirection(wall).multiplyScalar(30).add(camera.position); if (n / 60 < CUE - .6 || n / 60 > CUE) return
    const way = line.set(song.x, song.y, song.z).sub(camera.position).normalize().clone(), to = wall.clone().sub(camera.position), off = to.sub(way.multiplyScalar(to.dot(way))).length(); assert.ok(off > 3, `the line to it passes ${off} m from the middle of a ball of 3 m`); checked++ }})
  assert.ok(checked > 20)
})

// GLSL leaves pow() of a negative number open. Many cards answer with no number, and the whole rib but its foot was gone on them.
const risky = text => [...text.matchAll(/pow\(\(?[a-z][\w.]*\s*-[^;]{0,40}/g)].map(x => x[0])
test("no form of the building takes a power of a difference that can be negative", () => {
  assert.equal(risky("exp(-pow((v-.36)*26.,2.))").length, 1); assert.equal(risky("pow(1.-x,2.)").length, 0)
  assert.deepEqual(risky(readFileSync(new URL("../public/sea/song-form.js", import.meta.url), "utf8")), [])
})
