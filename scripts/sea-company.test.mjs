// The small swimmers that keep the jellyfish company in a loud song hold their wings up for the beat and beat them down with it.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

// Where the strong stroke ends: the forewing of the moth, the silk's broad curl, the middle plume and the bone's two fin strokes.
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1}, cycle = f => f.kind === "bone" ? Math.PI : 2 * Math.PI, shown = f => f.stroke ?? f.phase
// Beats as drums play them: no two gaps in a row are alike.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], drums = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) drums.add(n)
const loudRow = (row, loud, beat = false) => ({...row, beat, hitKick: beat ? 1 : 0, kick: beat ? .9 : 0, low: loud, level: loud, pres: loud / 2, air: loud / 2, gather: 0, build: 0, hush: 0, release: 0, intimacy: 0})
function run({seed = 3, reduced = false, quiet = false, beats = () => true, seconds = 40} = {}) {
  const it = open(seed, {reduced}), host = it.sea.scene.children.find(o => o.userData.host).userData.host, was = [], own = [], strokes = [], rates = []
  for (let n = 0; n < seconds * 60; n++) { const beat = drums.has(n) && beats(n), loud = quiet ? .05 : .9
    it.plan[n] = loudRow(it.plan[n], loud, beat); it.step()
    host.company.forEach((f, i) => { const p = shown(f), k = Math.floor((p - down[f.kind]) / cycle(f) + .25) // half way down
      if (n && f.phase > own[i]) { const rate = (p - was[i].p) / (f.phase - own[i]); rates.push([n, rate]); assert.ok(rate > .1 && rate < 4.05, `${f.kind} at ${rate} of its pace`); if (k > was[i].k && n > 480) strokes.push(n) }
      was[i] = {p, k}; own[i] = f.phase }) }
  it.sea.dispose?.(); return {strokes, rates}
}
const soon = (strokes, late = 0) => strokes.filter(n => { for (let k = 1; k <= 18; k++) if (drums.has(n - k - late)) return true; return false }).length / strokes.length

test("in a loud song the company's wings come down with the drums, however uneven those are", () => {
  const {strokes} = run(), chance = [7, 13, 90, 170, 251, 333].map(late => soon(strokes, late)).sort((a, b) => b - a)[1]
  assert.ok(strokes.length > 100 && soon(strokes) > .76 && soon(strokes) > chance + .15, `${soon(strokes)} of ${strokes.length} within .3 s of a beat, by chance ${chance}`)
})
test("no beats, a quiet song or less motion: each swims at its own pace, and it finds back to it when the drums stop", () => {
  for (const how of [{quiet: true}, {reduced: true}, {beats: () => false}]) assert.ok(run({...how, seconds: 12}).rates.every(([, x]) => Math.abs(x - 1) < 1e-6), JSON.stringify(how))
  const {rates} = run({beats: n => n < 900 || n > 1500, seconds: 32}); assert.ok(rates.filter(([n]) => n > 1200 && n < 1500).every(([, x]) => Math.abs(x - 1) < .02)); assert.ok(rates.some(([n, x]) => n > 1560 && x > 2))
})
test("what is drawn is the stroke that waits for the drums, not the swimmer's own clock", () => {
  const it = open(3), host = it.sea.scene.children.find(o => o.userData.host).userData.host, drawn = []
  for (let n = 0; n < 600; n++) { it.plan[n] = loudRow(it.plan[n], .9, drums.has(n)); it.step() }
  it.sea.draw(); it.sea.scene.traverse(o => { const a = o.geometry?.attributes; if (a?.iMove && o.visible) for (let i = 0; i < o.geometry.instanceCount; i++) drawn.push([a.iPos.getX(i), a.iMove.getX(i)]) })
  const met = host.company.map(f => [f, drawn.find(([x]) => x === Math.fround(f.pos.x))]).filter(([, d]) => d); it.sea.dispose?.()
  assert.ok(met.length >= 4, `${met.length} of the company in the picture`)
  for (const [f, [, pose]] of met) { assert.equal(pose, Math.fround(f.stroke), f.kind); assert.ok(Math.abs(f.stroke - f.phase) > .05, `${f.kind} has not waited yet`) }
})
test("one loudness that is no number does not stop the wings for good", () => {
  const it = open(3), host = it.sea.scene.children.find(o => o.userData.host).userData.host
  for (let n = 0; n < 60; n++) it.step()
  const {frame, water} = it.sea, was = water.loud; water.loud = NaN; const kept = host.company.map(f => f.pos.clone()); host.step({...frame, music: it.plan[60]}, {R: frame.lead.forward.clone(), U: frame.lead.forward.clone().set(0, 1, 0), B: frame.lead.forward.clone(), wide: 1}); water.loud = was; host.company.forEach((f, i) => f.pos.copy(kept[i]))
  for (const f of host.company) assert.ok(Number.isFinite(f.stroke) && Number.isFinite(f.star.rate), f.kind)
  it.sea.dispose?.()
})
