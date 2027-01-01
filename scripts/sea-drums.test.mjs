// With the sound off one can nod along: all that stands waits wound up and the drum lets it go, near things first. Kick and snare can be told apart.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

const GAPS = [31, 24, 52, 31, 39, 28, 47, 26], kicks = [], snares = new Set(); for (let n = 20, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { kicks.push(n); if (i % 8 === 3) snares.add(n + 26) } // the 52 is long enough for a snare of its own
const row = (r, loud, kick, snare) => ({...r, beat: kick, hitKick: kick ? 1 : 0, hitSnare: snare ? 1 : 0, hitSwell: 0, kick: kick ? .9 : 0, low: loud, level: loud, pres: loud / 2, air: loud / 2, gather: 0, build: 0, hush: 0, release: 0, after: 0, intimacy: 0})
function run({seed = 3, reduced = false, loud = .9, seconds = 14, drums = true, hats = 0} = {}) {
  const it = open(seed, {reduced}), {water, scene} = it.sea, garden = scene.children.find(o => o.userData.worlds), hits = new Set(kicks), said = []
  for (let n = 0; n < seconds * 60; n++) { it.plan[n] = row(it.plan[n], loud, drums && hits.has(n), drums && snares.has(n) || hats && n % hats === 0); it.step()
    const now = {...water.pulse.at(0)}, far = {...water.pulse.at(water.pulse.late(65))}
    said.push({now, far, worlds: garden.userData.worlds().filter(w => w.shown === 1).map(w => [w.id, w.drawn]), open: garden.userData.glow.slots.filter(g => g.live && !g.off && g.kind !== "fan").map(g => [g.index, g.own.uOpen.value - g.open])}) }
  it.sea.dispose?.(); return said
}
const after = kicks.filter(n => n > 300 && n < 780)

test("in a loud song everything waits drawn down and is let go within a tenth of a second of the drum, however uneven the drums are", () => {
  const said = run()
  for (const n of after) { const before = said[n - 1].now, let_go = said[n + 6].now
    assert.ok(before.bow < -.1 && before.lift < .3, `at ${n} it waits: ${before.bow} ${before.lift}`); assert.ok(let_go.bow > .8 && let_go.lift > before.lift + .3, `at ${n} it is let go: ${let_go.bow} ${let_go.lift}`)
    assert.ok(Math.abs(said[n + 24].now.bow) < .5, "and settles")
    assert.equal(said[n + 66].far.bow, let_go.bow, "what is 55 m farther off answers a second later") }
})
test("the worlds and the great free growths move with it: smaller while they wait, full and open on the drum", () => {
  const said = run({seed: 5, seconds: 20}); let worlds = 0, open = 0
  for (const n of kicks.filter(n => n > 300 && n < 1100)) { const was = new Map(said[n - 1].worlds), most = new Map(); for (let k = 1; k < 75; k++) for (const [id, x] of said[n + k].worlds) most.set(id, Math.max(most.get(id) ?? 0, x))
    for (const [id, x] of was) if (x < .97 && most.get(id) > .985) worlds++
    const shut = new Map(said[n - 1].open); for (const [i, x] of said[n + 10].open) if (x > .2 && shut.get(i) < 0) open++ }
  assert.ok(worlds > 10, `${worlds} times a world swelled`); assert.ok(said.every(s => s.worlds.every(([, x]) => x <= 1)), "never past the size that everybody keeps clear of")
  assert.ok(said.some(s => s.open.length) ? open > 0 : true, "a growth springs open")
})
test("the snare has its own answer", () => {
  const said = run(); let n = 0
  for (const s of snares) if (s > 300 && s < 780) { n++; assert.ok(said[s + 6].now.snap > .8 && said[s + 6].now.bow < .1, `${said[s + 6].now.snap} ${said[s + 6].now.bow}`) }
  assert.ok(n > 0)
})
test("in a run of hats the fans still keep to the kick", () => {
  const said = run({hats: 10}), plain = run()
  for (const n of after) { assert.ok(said[n - 1].now.snap < -.1 && said[n + 6].now.snap > .8, `at ${n}: ${said[n - 1].now.snap} ${said[n + 6].now.snap}`); assert.equal(said[n + 6].now.bow, plain[n + 6].now.bow) }
})
test("a quiet song breathes slowly, and whoever wants less motion gets none of it", () => {
  const soft = run({loud: .2, drums: false}).slice(300).map(s => s.now.bow), step = Math.max(...soft.slice(1).map((x, i) => Math.abs(x - soft[i])))
  assert.ok(Math.max(...soft) - Math.min(...soft) > .3 && step < .02, `${step}`)
  for (const s of run({reduced: true, seconds: 8})) { assert.equal(Math.abs(s.now.bow) + Math.abs(s.now.snap), 0); assert.ok(s.worlds.every(([, x]) => x === 1)) }
})
