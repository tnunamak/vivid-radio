// The places that the song plays, one by one: each has to be there, to answer the song, to look different from seed to seed, and to let a swimmer by.
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), zip = await import("../public/sea/dream-zip.js"), moons = await import("../public/sea/dream-moons.js"), sands = await import("../public/sea/dream-sands.js"), dream = await import("../public/sea/dream.js"); hooks.deregister()
const lots = () => { let s = 9; return () => { s = Math.imul(s, 1664525) + 1013904223 >>> 0; return s / 4294967296 } }
const make = (create, cues = []) => create({THREE, water: {glsl: "", uniforms: {}, cues}, quality: {detail: .55}, random: lots(), reduced: false}, {})
const quiet = {level: .1, harmonic: .1}, chances = Array.from({length: 60}, (_, i) => (i + .37) / 60)
// so many seconds of a song: a drum every half second, and whatever `more` says
const play = (place, seconds, more = {}, drum = 1, from = 0) => { for (let n = 0; n < seconds * 60; n++) { const k = n % 30; place.step({dt: 1 / 60, t: from + n / 60, life: .5, music: {level: .6, harmonic: .4, hitKick: drum * Math.max(0, 1 - k / 8), ...(typeof more === "function" ? more(n) : more)}}) } }

test("the zip is in the sea, after the old places; the moons and the hourglasses are not met yet", () => {
  const water = {glsl: "", uniforms: {}, cues: []}, part = dream.create({THREE, water, quality: {detail: .55}, random: lots(), seed: 5, camera: new THREE.PerspectiveCamera()})
  assert.deepEqual(part.object.userData.names.slice(0, 7), ["piano", "lamp", "cup", "slabs", "fold", "pendulums", "loom"]); assert.ok(part.object.userData.names.includes("zip")); for (const name of ["moons", "sands"]) assert.ok(!part.object.userData.names.includes(name), name + " waits until it reads at phone size")
  part.dispose()
})
test("the drums unzip the globe, the great moment throws it open, and the next time another sky is inside", () => {
  const z = make(zip.createZip); z.enter(.31); const at = z.open; play(z, 6, quiet, 0); assert.ok(z.open - at < .02, "without a sound it stays as it is: " + z.open)
  play(z, 5); const pulled = z.open; assert.ok(pulled > at + .2, "ten drums pull it on: " + pulled); assert.ok(pulled < .95, "and do not finish it: " + pulled)
  play(z, 1.5, n => ({release: Math.max(0, 1 - n / 90)}), 0); assert.ok(z.open > .94, "on the great moment it is open from pole to pole: " + z.open)
  const inside = () => z.object.children[0].children[1].material.uniforms.uHi.value[1].toArray(), had = inside(); play(z, 60); assert.ok(z.rounds >= 1, "it has closed and begun again"); assert.notDeepEqual(inside(), had)
})
test("a globe that wears the night holds a day, and the other way round, and no two look alike", () => {
  const all = chances.map(zip.wear); for (const w of all) for (const n of [0, 1, 2]) assert.notEqual(zip.SKIES[w.skin][4], zip.SKIES[w.inside(n)][4])
  const kinds = new Set(all.map(w => [w.strands, Math.round(w.turns * 2), w.skin, w.hand].join())); assert.ok(kinds.size > 45, kinds.size + " of 60")
})
test("every arm of the mobile is held where it balances, nothing on it touches, and it fits where it hangs", () => {
  const outlines = new Set()
  for (const x of chances) { const it = moons.hang(x), {arms, moons: all} = it, weight = e => e.moon !== undefined ? all[e.moon].r ** 2 : weight(arms[e.arm].ends[0]) + weight(arms[e.arm].ends[1])
    assert.ok(all.length >= 5 && all.length <= 16, all.length + " moons"); assert.equal(arms.length, all.length - 1); outlines.add(arms.map(a => a.ends.map(e => e.moon === undefined ? "a" : "m").join("")).join())
    for (const a of arms) { const [l, r] = a.ends.map(weight), hold = r / (l + r); assert.ok(Math.abs(a.hold - Math.min(.74, Math.max(.26, hold))) < 1e-9, "held at " + a.hold) } }
  assert.ok(outlines.size > 15, outlines.size + " outlines in 60")
  let hits = 0, pairs = 0, out = 0, seen = 0
  for (const x of chances.slice(0, 20)) { const m = make(moons.createMoons); m.enter(x); for (let i = 0; i < 6; i++) { play(m, 2); const M = m.it.moons, s = m.object.children[0].geometry.getAttribute("at").array
    for (let a = 0; a < M.length; a++) { seen++; if (Math.hypot(...M[a].m) > m.size + 5) out++; for (let b = 0; b < a; b++) { pairs++; if (Math.hypot(M[a].m[0] - M[b].m[0], M[a].m[1] - M[b].m[1], M[a].m[2] - M[b].m[2]) < s[a * 4 + 3] + s[b * 4 + 3] - .1) hits++ } }
    assert.ok(m.clear(...M[0].m) < 0, "nobody is sent through a moon"); assert.ok(m.clear(40, 0, 0) > 8) } }
  assert.ok(hits / pairs < .004, `${hits} of ${pairs} pairs touch`); assert.ok(out / seen < .02, `${out} of ${seen} moons far outside`)
})
test("the tune fills the moons one by one, and the great moment all of them", () => {
  const m = make(moons.createMoons); m.enter(.62); const full = () => m.it.moons.filter(o => Math.cos(o.u) > .8).length; play(m, 6, quiet, 0); assert.equal(full(), 0, "in silence every one is a thin crescent")
  const hit = new Set(); play(m, 6, n => { m.it.moons.forEach((o, i) => { if (o.hot > .3) hit.add(i) }); return {pres: n % 24 < 6 ? .8 : .2} }); assert.ok(hit.size > m.it.moons.length / 2, hit.size + " moons were played"); assert.ok(full() < m.it.moons.length)
  play(m, 1, n => ({release: n < 40 ? 1 : 0}), 0); assert.equal(full(), m.it.moons.length)
})
test("the sand rises from the lower heap into the upper one, none is lost, and the song is written in it", () => {
  const s = make(sands.createSands), sum = () => s.fall.map(f => f.in[0] + f.in[1]); s.enter(.2); const had = sum(), before = s.fall.map(f => f.in[1 - f.from]), other = s.store.slice(); play(s, 8, n => ({pres: n % 24 < 6 ? .8 : .1}))
  s.fall.forEach((f, g) => { assert.ok(f.in[1 - f.from] > before[g] + .08, "glass " + g + " holds " + f.in[1 - f.from]); assert.ok(Math.abs(sum()[g] - had[g]) < 1e-9) }); const twin = make(sands.createSands); twin.enter(.2); play(twin, 8, n => ({air: n % 40 < 9 ? .8 : .1}), 0)
  assert.notDeepEqual([...s.store], [...other], "it is written"); assert.notDeepEqual([...s.store], [...twin.store], "another song leaves another picture")
})
test("the sand waits in the air before the great moment, and with it the glass turns over and the sand runs back", () => {
  const s = make(sands.createSands); s.enter(.2); play(s, 5); play(s, 2, {gather: 1}, 0); const run = s.fall[0].run; play(s, .5, {gather: 1}, 0); assert.ok(s.fall[0].run - run < .02, "it hangs still: " + (s.fall[0].run - run))
  const from = s.fall[0].from; play(s, 5, n => ({release: n < 40 ? 1 : 0}), 0); assert.equal(s.turns, 1); assert.equal(s.fall[0].from, 1 - from); const last = s.fall[0].in[from]; play(s, 4); assert.ok(s.fall[0].in[from] > last)
  const b = s.object.children[0].material.uniforms.uBulb.value; s.fall.forEach((f, g) => assert.ok(b[g * 2 + f.from].y < 0, "the heap that is spent is the lower one")); play(s, 240); assert.ok(s.turns > 1, "spent, it turns by itself")
})
test("there are one, two or three glasses, no bulb reaches into another, and a swimmer is kept out of them", () => {
  const count = [0, 0, 0, 0]; for (const x of chances) { const o = sands.blow(x); count[o.many]++; if (o.many < 2) continue; const apart = Math.min(...o.axes.map((a, i) => { const d = i ? a - o.axes[i - 1] : a + Math.PI - o.axes.at(-1); return d }))
    for (let i = 5; i <= 20; i++) { const s = i / 20, r = sands.wide(o, s) * (1 + (o.folds ? o.deep : 0)); assert.ok(r < s * o.long * Math.tan(apart / 2) + .05, `${x}: ${r} wide at ${s}`) } }
  assert.ok(count.slice(1).every(n => n > 6), count.join()); const s = make(sands.createSands); s.enter(.2); assert.ok(s.clear(0, 8, 0) < 0); assert.ok(s.clear(40, 0, 0) > 8)
})
test("the places' shaders are small and ask nothing that is undefined", () => {
  for (const name of ["zip", "moons", "sands"]) { const text = readFileSync(new URL(`../public/sea/dream-${name}.js`, import.meta.url), "utf8")
    assert.deepEqual([...text.matchAll(/smoothstep\((-?[\d.]+),(-?[\d.]+),/g)].filter(m => +m[1] >= +m[2]).map(m => m[0]), [], name); assert.ok(!text.includes("seaLight("), "the light of the sea is the dearest part of a shader; these places do without it") }
})
