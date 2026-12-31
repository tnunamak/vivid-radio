// The small swimmers that keep the jellyfish company in a loud song hold their wings up for the beat and beat them down with it.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

// Where the strong stroke ends: the forewing of the moth, the silk's broad curl, the middle plume and the bone's two fin strokes.
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1}, cycle = f => f.kind === "bone" ? Math.PI : 2 * Math.PI, shown = f => f.stroke ?? f.phase
// Beats as drums play them: no two gaps in a row are alike.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], drums = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) drums.add(n)
function run({reduced = false, quiet = false, beats = () => true, seconds = 40} = {}) {
  const it = open(3, {reduced}), host = it.sea.scene.children.find(o => o.userData.host).userData.host, was = [], own = [], strokes = [], rates = []
  for (let n = 0; n < seconds * 60; n++) { const beat = drums.has(n) && beats(n), loud = quiet ? .05 : .9
    it.plan[n] = {...it.plan[n], beat, hitKick: beat ? 1 : 0, kick: beat ? .9 : 0, low: loud, level: loud, pres: loud / 2, air: loud / 2, gather: 0, build: 0, hush: 0, release: 0, intimacy: 0}; it.step()
    host.company.forEach((f, i) => { const p = shown(f), k = Math.floor((p - down[f.kind]) / cycle(f) + .25) // half way down
      if (n && f.phase > own[i]) { const rate = (p - was[i].p) / (f.phase - own[i]); rates.push([n, rate]); assert.ok(rate > .1 && rate < 3.05, `${f.kind} at ${rate} of its pace`); if (k > was[i].k && n > 480) strokes.push(n) }
      was[i] = {p, k}; own[i] = f.phase }) }
  it.sea.dispose?.(); return {strokes, rates}
}
const soon = (strokes, late = 0) => strokes.filter(n => { for (let k = 1; k <= 18; k++) if (drums.has(n - k - late)) return true; return false }).length / strokes.length

test("in a loud song the company's wings come down with the drums, however uneven those are", () => {
  const {strokes} = run(), chance = [7, 13, 90, 170, 251, 333].map(late => soon(strokes, late)).sort((a, b) => b - a)[1]
  assert.ok(strokes.length > 100 && soon(strokes) > .62 && soon(strokes) > chance + .1, `${soon(strokes)} of ${strokes.length} within .3 s of a beat, by chance ${chance}`)
})
test("no beats, a quiet song or less motion: each swims at its own pace, and it finds back to it when the drums stop", () => {
  for (const how of [{quiet: true}, {reduced: true}, {beats: () => false}]) assert.ok(run({...how, seconds: 12}).rates.every(([, x]) => Math.abs(x - 1) < 1e-6), JSON.stringify(how))
  const {rates} = run({beats: n => n < 900 || n > 1500, seconds: 32}); assert.ok(rates.filter(([n]) => n > 1200 && n < 1500).every(([, x]) => Math.abs(x - 1) < .02)); assert.ok(rates.some(([n, x]) => n > 1560 && x > 2))
})
