// The lights of the endless stair are played by the drums: they rest, leap up it on a kick, hop on a snare, and race round it on the song's big moment.
import test from "node:test"
import assert from "node:assert/strict"
import {open} from "./sea-calm-kit.mjs"

// Beats as drums play them: no two gaps in a row are alike. Snares stand clear of the kicks.
const GAPS = [37, 53, 41, 67, 31, 59, 43, 71], ROUND = 11.6 * 24, kicks = new Set(), snares = new Set()
for (let n = 90, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { kicks.add(n); if (GAPS[i % GAPS.length] > 50) snares.add(n + 24) }
function run({drums = true, level = .8, big = 1e9, reduced = false, seconds = 14} = {}) {
  const it = open(3, {reduced}), at = []; let climb
  it.sea.scene.traverse(o => { climb ??= o.material?.uniforms?.uClimb }); assert.ok(climb, "the stair is there")
  for (let n = 0; n < seconds * 60; n++) {
    const beat = drums && kicks.has(n)
    it.plan[n] = {...it.plan[n], beat, hitKick: beat ? 1 : 0, hitSnare: drums && snares.has(n) ? 1 : 0, kick: beat ? .9 : 0, level, low: level, gather: 0, build: 0, hush: 0, release: n < big ? 0 : Math.max(0, 1 - (n - big) / 180)}
    it.step(); at.push(climb.value)
  }
  it.sea.dispose?.(); return at
}
const gone = (at, a, b) => ((at[b] - at[a]) % ROUND + ROUND) % ROUND
const among = (set, a, b) => [...set].filter(n => n > a && n < b)

test("each kick, however uneven, sends the lights up by about one gap and they rest again; a snare is a small hop", () => {
  const at = run(), hits = among(kicks, 180, 800), taps = among(snares, 180, 800)
  assert.ok(hits.length >= 10 && taps.length >= 3)
  for (const n of hits) {
    const far = gone(at, n - 1, n + 17); assert.ok(far >= 4 && far < 7, `.3 s after the kick at ${n}: ${far} m`)
    assert.ok(gone(at, n + 20, n + 23) < .1, `at rest after the kick at ${n}: ${gone(at, n + 20, n + 23)}`)
  }
  for (const n of taps) { const far = gone(at, n - 1, n + 5); assert.ok(far > .4 && far < 2, `the snare at ${n}: ${far} m`) }
  for (let n = 1; n < at.length; n++) assert.ok(gone(at, n - 1, n) < 1.45, `never so fast that they seem to run back, nor back: ${n}`)
})
test("the big moment sends them once round, far more than a kick, and eases out", () => {
  const at = run({big: 400}), calm = run(), more = gone(at, 399, 700) - gone(calm, 399, 700)
  assert.ok(gone(at, 399, 411) > 4, "it answers at once"); assert.ok(more > 60, `further than the kicks alone: ${more} m`)
  for (let n = 400; n < 700; n++) assert.ok(gone(at, n - 1, n) < 1.9, `under half a gap a picture at ${n}: ${gone(at, n - 1, n)}`)
  assert.ok(gone(at, 420, 480) > 3 * gone(at, 540, 600), "easing out")
})
test("a quiet song steps gently, no drums is a slow drift, less motion keeps the old climb, and the same song gives the same numbers", () => {
  const soft = run({level: .1}), n = among(kicks, 180, 800)[2], small = gone(soft, n - 1, n + 17); assert.ok(small > 1 && small < 3.5, `a quiet kick: ${small} m`)
  const still = run({drums: false}); for (let n = 361; n < still.length; n++) { const d = gone(still, n - 1, n); assert.ok(d > 0 && d < .006, `drift at ${n}: ${d}`) }
  const less = run({reduced: true}); for (let n = 1; n < less.length; n++) assert.ok(gone(less, n - 1, n) < .1, `less motion at ${n}`)
  assert.deepEqual(run({seconds: 5}), run({seconds: 5}))
})
