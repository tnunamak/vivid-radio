// The glass, woven and paper seas are played by the drums, as the drawn sea is (sea-ink-beat.test.mjs): each waits still, a kick moves it in one
// stroke, a snare moves something else, and the world is cut anew on the song's big moment. Nothing strikes without drums.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createGlass, glassGLSL} = await import("../public/sea/glass.js"), {createWoven, wovenGLSL} = await import("../public/sea/woven.js"), {createPaper, paperGLSL} = await import("../public/sea/paper.js"), {createGate} = await import("../public/sea/portal-gate.js"); hooks.deregister()
const WORLDS = [["Glass", createGlass], ["Woven", createWoven], ["Paper", createPaper]], DT = 1 / 60

// Beats as drums play them: no two gaps in a row are alike, and none is closer than a world will answer twice.
const GAPS = [37, 53, 41, 67, 31, 59, 43, 71], drums = new Set(), snares = new Set()
for (let n = 90, i = 0; n < 6000; n += GAPS[i++ % GAPS.length]) { drums.add(n); if (GAPS[i % GAPS.length] > 40) snares.add(n + 20) }
const hits = [...drums].filter(n => n > 180 && n < 1140), cracks = [...snares].filter(n => n > 180 && n < 1140)
function bench(make, {reduced = false} = {}) {
  const water = {heart: {count: 0, pulse: 0}, uniforms: {uTime: {value: 0}}, cues: []}, it = make({THREE, water, post: {}, camera: new THREE.PerspectiveCamera(), reduced}, createGate(THREE)), lead = {position: new THREE.Vector3(3, 0, 0)}
  it.world = 1; it.age = 10; return {it, water, step(music) { water.uniforms.uTime.value += DT; if (music.beat) water.heart.count++; it.step({dt: DT, music: {hitKick: 0, hitSnare: 0, level: .9, beat: false, gather: 0, release: 0, ...music}, lead}, false) }}
}
function run(p, make, {quiet = false, drumsOn = true, reduced = false} = {}) {
  const b = bench(make, {reduced}), u = b.it.uniforms, beat = [], loud = [], tick = []
  for (let n = 0; n < 1200; n++) { const kick = drumsOn && drums.has(n), at = drumsOn && (snares.has(n) ? .5 : snares.has(n - 1) ? 1 : 0); b.water.heart.pulse = n % 30 < 8 ? 1 : 0 // the counted pulse goes on and must not show
    b.step({level: quiet ? .12 : .9, beat: kick, hitKick: kick ? 1 : 0, hitSnare: at || 0}); beat.push(u[`u${p}Beat`].value); loud.push(u[`u${p}Loud`].value); tick.push(u[`u${p}Tick`].value.x) }
  return {beat, loud, tick}
}
for (const [p, make] of WORLDS) {
  test(p + ": a kick moves it in one stroke and it rests again, however uneven the drums are", () => {
    const {beat, tick} = run(p, make); assert.ok(hits.length >= 12)
    for (const n of hits) {
      assert.ok(beat[n - 1] < .08, `at rest before the kick at ${n}: ${beat[n - 1]}`)
      assert.ok(Math.max(...beat.slice(n, n + 7)) > .35, `its height within .1 s of the kick at ${n}`)
      assert.ok(beat[n + 21] < .08, `back at rest .35 s after the kick at ${n}: ${beat[n + 21]}`)
      assert.notEqual(tick[n - 1], tick[n], "other pieces answer"); assert.ok(tick.slice(n, n + 21).every(x => x === tick[n]), "and they stay the same through the stroke")
    }
    assert.ok(Math.max(...beat) <= .65, "bounded: " + Math.max(...beat)); for (let n = 1; n < beat.length; n++) assert.ok(beat[n] - beat[n - 1] < .3, "no jump at " + n)
  })
  test(p + ": a snare moves the other thing", () => {
    const {beat, loud} = run(p, make); assert.ok(cracks.length >= 4)
    for (const n of cracks) { assert.ok(Math.max(...loud.slice(n, n + 6)) - loud[n - 1] > .3, `the snare at ${n}`); assert.ok(loud[n + 24] - loud[n - 1] < .05, "and it is over"); assert.ok(Math.max(...beat.slice(n, n + 7)) < .12, "the kick's part rests") }
    const b = bench(make), L = b.it.uniforms[`u${p}Loud`]; for (let n = 0; n < 300; n++) b.step({}); b.step({hitSnare: .36}); for (let n = 0; n < 6; n++) b.step({hitSnare: .1}); const before = L.value
    b.step({hitSnare: .4}); b.step({hitSnare: .9}); b.step({hitSnare: .7}); b.step({hitSnare: .6}); assert.ok(L.value - before > .25, "a faint tick does not hide the real snare just after it")
  })
  test(p + ": no stroke without drums or with reduced motion, and a quiet song is much gentler", () => {
    assert.ok(Math.max(...run(p, make, {drumsOn: false}).beat) < .02); const soft = Math.max(...run(p, make, {quiet: true}).beat); assert.ok(soft > .05 && soft < .28, "a quiet kick: " + soft)
    const calm = run(p, make, {reduced: true}); assert.ok(Math.max(...calm.beat) < .02); const late = calm.loud.slice(600); assert.ok(Math.max(...late) - Math.min(...late) < .02)
  })
  test(p + ": it is cut anew exactly on the big moment, whatever the count of beats is", () => {
    for (let wait = 0; wait <= 36; wait += 3) { // the count of a page falls due anywhere before the big moment at 20 s
      const b = bench(make), u = b.it.uniforms, P = u[`u${p}Page`].value; b.water.cues = [{t: 20, size: 1}]; b.water.heart.count = -1; b.step({}); for (let i = 0; i < wait; i++) { b.water.heart.count++; b.step({}) }
      for (let n = wait + 1; n < 1199; n++) b.step({beat: n % 30 === 0, hitKick: n % 30 ? 0 : 1, gather: n > 1110 ? (n - 1110) / 90 : 0})
      assert.equal(P.w, 0, `no other cut is still on its way (${wait})`); const pages = b.it.pages; b.step({release: 1}); assert.equal(b.it.pages, pages + 1, `cut on the release (${wait})`); assert.ok(P.w > 0)
      for (let n = 0; n < 280; n++) b.step({release: n > 60 && n < 90 ? 1 : 0}); assert.equal(b.it.pages, pages + 1, "a second release close by does not churn it")
    }
    const b = bench(make); let pages = 0; for (let n = 0; n < 60 * 30; n++) { b.step({beat: n % 30 === 0, gather: .5}); pages = b.it.pages } assert.ok(pages >= 1, "a cut that is due does not wait for ever")
  })
}
test("the stroke moves the picture: leads, threads and sheets by enough to be seen at phone size", () => {
  const swell = +glassGLSL.match(/wide=\.042\+(\.\d+)\*uGlassBeat/)[1], pull = +wovenGLSL.match(/1\.\+(\.\d+)\*uWovenBeat/)[1], shift = +paperGLSL.match(/SHEETS\+(\.\d+)\*uPaperBeat/)[1]
  assert.ok(.58 * swell / .042 > .5, "a lead grows by half"); assert.ok(.58 * pull > .2, "a thread by a fifth"); assert.ok(.58 * shift > .25, "an edge goes a quarter of a sheet")
})
test("Glass: a snare lifts the panes out of their lead, in a soft passage of the song too, and lets them go", () => {
  for (const level of [.9, .5]) { const b = bench(createGlass), S = b.it.uniforms.uGlassSnare, seen = []; for (let n = 0; n < 400; n++) { b.step({level, hitSnare: n === 300 ? .5 : n === 301 ? .9 : 0}); seen.push(S.value) }
    assert.equal(Math.max(...seen.slice(0, 300)), 0, "flat without one"); assert.ok(Math.max(...seen.slice(300, 307)) > .6, `level ${level}: ${Math.max(...seen)}`); assert.ok(seen[330] < .05) }
  const still = bench(createGlass, {reduced: true}); for (let n = 0; n < 9; n++) { still.step({hitSnare: n === 3 ? .9 : 0}); assert.equal(still.it.uniforms.uGlassSnare.value, 0) }
})
test("Glass: the leads swell and sink where one can see it; they do not blink", () => {
  const {beat, loud} = run("Glass", createGlass)
  for (const n of hits) { const top = Math.max(...beat.slice(n, n + 7)); assert.ok(beat[n + 8] > top * .5, `.13 s after the kick at ${n} only ${(beat[n + 8] / top).toFixed(2)} of it is left`) }
  for (const n of cracks) { const rest = loud[n - 1], top = Math.max(...loud.slice(n, n + 6)) - rest; assert.ok(loud[n + 8] - rest > top * .38, `.13 s after the snare at ${n} only ${((loud[n + 8] - rest) / top).toFixed(2)} of it is left`) }
})

test("Glass: fast snares never make the whole picture flicker, two strokes a second at the most", () => {
  const b = bench(createGlass), u = b.it.uniforms.uGlassSnare; for (let n = 0; n < 120; n++) b.step({}); let was = 0, up = false, strokes = 0
  for (let n = 0; n < 600; n++) { b.step({hitSnare: n % 10 ? 0 : 1}); const more = u.value > was + 1e-4; if (more && !up) strokes++; if (more || u.value < was - 1e-4) up = more; was = u.value } assert.ok(strokes > 8 && strokes <= 20, `${strokes} in ten seconds of six snares a second`)
})

test("Glass: a ghost note before every accent, and a quick kick, still give no more than two strokes a second", () => {
  const b = bench(createGlass), u = b.it.uniforms, rises = {uGlassSnare: 0, uGlassBeat: 0}, was = {uGlassSnare: [0, false], uGlassBeat: [0, false]}
  for (let n = 0; n < 1200; n++) { b.step({beat: n % 26 === 0, hitKick: n % 26 ? 0 : 1, hitSnare: n % 34 === 0 ? .36 : n % 34 === 3 ? .9 : 0})
    for (const k in was) { const v = u[k].value, up = v > was[k][0] + 1e-3; if (up && !was[k][1]) rises[k]++; was[k] = [v, up] } }
  for (const k in rises) assert.ok(rises[k] >= 15 && rises[k] <= 41, `${k} ${rises[k]} strokes in 20 s`)
})
