// The rings that the jellyfish leaves in the water wait for the kick and come with it, the snare shoves the near water, and the song's big moment
// sends out a crown of four rings at once. Without drums, in a quiet song or with less motion the bell's own stroke sheds them, as always.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

// Beats as drums play them: no two gaps in a row are alike. The snare falls between the kicks, late and unevenly.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], kicks = new Set(), snares = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { kicks.add(n); if (i % 2) snares.add(n + 11 + i % 5) }
const row = (r, {loud = .9, kick = false, snare = false, release = 0} = {}) => ({...r, beat: kick, hitKick: kick ? 1 : 0, kick: kick ? .9 : 0, hitSnare: snare ? 1 : 0, low: loud, level: loud, pres: loud / 2, air: loud / 2, gather: 0, build: 0, hush: 0, release, intimacy: 0})
const dustOf = it => { let u = null; it.sea.scene.traverse(o => { if (o.material?.uniforms?.uRing && o.material.uniforms.uRingAxis && !u) u = o.material.uniforms }); return u }
const newest = u => Math.max(...u.uRing.value.map(v => v.w > 1e8 ? -99 : v.w))
function run({seed = 3, reduced = false, quiet = false, drums = true, release = () => 0, seconds = 30} = {}) {
  const it = open(seed, {reduced}), u = dustOf(it), shed = [], flow = []
  for (let n = 0; n < seconds * 60; n++) { const kick = drums && kicks.has(n), snare = drums && snares.has(n)
    it.plan[n] = row(it.plan[n], {loud: quiet ? .05 : .9, kick: kick && !quiet, snare: snare && !quiet, release: release(n)})
    const was = newest(u); it.step(); const now = newest(u); if (now > was) shed.push({n, t: it.t, rings: u.uRing.value.filter(v => v.w === now).length}); flow.push(u.uFlow.value.clone()) }
  it.sea.dispose?.(); return {shed, flow}
}

test("with uneven drums each ring waits, and comes on a kick within .12 s of it", () => {
  const {shed} = run(), late = shed.filter(s => s.n > 240).filter(s => { for (let k = 0; k <= 7; k++) if (kicks.has(s.n - k)) return false; return true })
  assert.ok(shed.filter(s => s.n > 240).length > 12, `${shed.length} rings`); assert.deepEqual(late.map(s => s.n), [], "rings that came with no kick just before")
})
test("the snare shoves the near water at once, and between the drums it drifts as before", () => {
  const {flow} = run(), {flow: still} = run({drums: false}), step = (f, n) => f[n].distanceTo(f[n - 1])
  const on = [...snares].filter(n => n > 300 && n < 1700).map(n => Math.max(step(flow, n), step(flow, n + 3)) / step(still, n))
  assert.ok(on.length > 8 && on.every(x => x > 1.5), `the water moved ${on.map(x => x.toFixed(2))} times its drift on the snare`)
})
test("the big moment sends four rings out at once, and only then", () => {
  const {shed} = run({release: n => n > 900 && n < 1000 ? 1 : 0}), crowns = shed.filter(s => s.rings === 4)
  assert.equal(crowns.length, 1, JSON.stringify(crowns)); assert.ok(crowns[0].n === 901, `${crowns[0].n}`)
  assert.equal(run().shed.filter(s => s.rings === 4).length, 0)
})
test("quiet, without drums or with less motion it stays calm: the bell's own stroke sheds a ring at most every 2.2 s, and the water is never shoved", () => {
  for (const how of [{quiet: true}, {reduced: true}, {drums: false}]) {
    const {shed, flow} = run({...how, seconds: 20}), gaps = shed.slice(1).map((s, i) => s.t - shed[i].t)
    assert.ok(gaps.every(g => g >= 2.2 - 1e-6), JSON.stringify(how) + gaps); assert.ok(shed.every(s => s.rings === 1), JSON.stringify(how))
    const steps = flow.slice(1).map((f, i) => f.distanceTo(flow[i])), most = Math.max(...steps.slice(60)); assert.ok(most < .02, `${JSON.stringify(how)} ${most}`)
  }
})
test("music values that are no number change nothing", () => {
  const it = open(3), u = dustOf(it)
  for (let n = 0; n < 200; n++) { it.plan[n] = {...row(it.plan[n], {kick: n % 30 === 0}), hitSnare: NaN}; it.step() }
  assert.ok(u.uFlow.value.toArray().every(Number.isFinite)); assert.ok(u.uRing.value.every(v => Number.isFinite(v.x) && Number.isFinite(v.w))); it.sea.dispose?.()
})
