// The chandelier whose flames are animals: the kick moves the swimmers, the snare moves the glass, and when the song lets go all leap at once.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createLamp} = await import("../public/sea/dream-lamp.js"); hooks.deregister()
const {abs, max, min, hypot, sin, cos, floor} = Math, dt = 1 / 60

// where a head is, by the words of the shader itself
function reader(lamp) {
  const flame = lamp.object.children[3], code = flame.material.vertexShader, arms = flame.geometry.attributes.arm
  const fly = new Function("id", "t", "up", "arm", "uFlames", "h1", "mix", "smoothstep", "min", "vec3", "sin", "cos", code.match(/vec3 fly\(float id,float t(?:,float up)?\)\{([^}]*)\}/)[1].replace(/\bfloat /g, "let "))
  const h1 = a => { const x = sin(a * 91.7 + 3.1) * 4375.85; return x - floor(x) }, mix = (a, b, x) => a + (b - a) * x, smoothstep = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
  return i => { const h = flame.material.uniforms.uHome.value[i], arm = {x: arms.getX(i), y: arms.getY(i), z: arms.getZ(i)}, k = smoothstep(0, 1, h.x), b = flame.material.uniforms.uFlames?.value ?? {x: 0, y: 0}
    const a = [cos(arm.x) * 11.7 * arm.y, arm.z + 5.27 * arm.y, sin(arm.x) * 11.7 * arm.y], f = fly(i, h.y, h.w, arm, b, h1, mix, smoothstep, min, (x, y, z) => [x, y, z], sin, cos); return a.map((x, j) => mix(x, f[j], k)) }
}
const seeds = s => () => { s = s * 16807 % 2147483647; return s / 2147483647 }
// kicks and snares as drummers play them: no two gaps in a row are alike
const GAPS = [31, 42, 52, 38, 47, 33, 58], KICKS = new Set(), SNARES = new Set(); for (let n = 20, i = 0; n < 9000; n += GAPS[i % GAPS.length], i++) (i % 3 === 2 ? SNARES : KICKS).add(n)
function play({seconds = 30, level = .8, kicks = true, snares = true, release = -1, gather = false, reduced = false, calm = 1e9, hush = 0} = {}) {
  const water = {glsl: "", uniforms: {}}, lamp = createLamp({THREE, water, quality: {detail: .55}, random: seeds(7), reduced}, {}), at = reader(lamp), u = lamp.object.children[3].material.uniforms, rows = []; let k = 0, s = 0, was = null
  for (let n = 0; n < seconds * 60; n++) { k = kicks && KICKS.has(n) ? 1 : k * .9; s = snares && SNARES.has(n) ? 1 : s * .86; const a = n - release, big = release >= 0 && a >= 0 ? min(.4, .18 + a * .02) * max(0, 1 - a / 130) : 0, before = release >= 0 && gather ? max(0, 1 - abs(a) / 100) * .6 : 0
    lamp.step({dt, life: .5, music: {level: n > calm ? .1 : level, hitKick: k, hitSnare: s, release: big, gather: before, hush: max(hush, before * .7, n > calm ? .8 : 0)}}); lamp.draw()
    const pos = u.uHome.value.map((_, i) => at(i)), home = u.uHome.value.map((h, i) => ({x: h.x, y: h.y, z: h.z, v: h.y - (rows.at(-1)?.home[i].y ?? 0)})), moved = was ? pos.map((p, i) => hypot(...p.map((x, j) => x - was[i][j]))) : pos.map(() => 0); was = pos
    rows.push({pos, home, moved, glass: [...u.uChime?.value ?? [0]], band: u.uFlames?.value.clone() ?? {x: 0, y: 0}, clock: home.map(h => h.y)}) }
  lamp.dispose(); return rows
}
const gone = row => row.home.filter(h => h.x > .05).length, sum = (rows, from, to, f) => { let s = 0; for (let n = from; n < to; n++) s += f(rows[n]); return s }
const onward = row => max(0, ...row.home.map(h => h.x > .9 ? h.v : 0)) // how fast the quickest swims its round
const swims = row => { const all = row.moved.filter((_, i) => row.home[i].x > .9); return all.length ? all.reduce((a, b) => a + b) / all.length : 0 }

test("all that swim wait for the kick and dart with it, and with each kick the next flame beside the last one leaps", () => {
  const rows = play({snares: false}), ratios = []; let order = []
  for (const k of KICKS) if (k > 420 && k < 1700 && ![...KICKS].some(x => x !== k && x > k - 24 && x < k + 14)) ratios.push(sum(rows, k, k + 12, swims) / sum(rows, k - 12, k, swims))
  ratios.sort((a, b) => a - b); assert.ok(ratios.length > 8 && ratios[2] > 2.5, `in .2 s after a kick against .2 s before: ${ratios.map(x => x.toFixed(1))}`)
  const was = new Set(); rows.slice(0, 600).forEach((r, n) => r.home.forEach((h, i) => { if (h.x > 0 && !was.has(i)) { was.add(i); order.push([i, n]) } }))
  assert.ok(order.length >= 8); order.forEach(([i, n], k) => { assert.equal(i, k, "neighbours, one after the other"); assert.ok(KICKS.has(n), `flame ${i} left at ${n}, where no kick is`) })
  for (let n = 1; n < rows.length; n++) rows[n].clock.forEach((c, i) => assert.ok(c >= rows[n - 1].clock[i] || c === 0, "nobody swims backwards"))
})
test("the snare runs through the glass from one side to the other and leaves the swimmers alone", () => {
  const rows = play({kicks: false, seconds: 12}), still = play({kicks: false, snares: false, seconds: 12}), first = [...SNARES].find(n => n > 300), most = [0, 7].map(k => { let m = 0, at = 0; for (let n = first; n < first + 50; n++) if (rows[n].glass[k] > m) { m = rows[n].glass[k]; at = n - first } return [m, at] })
  assert.ok(most[0][0] > .4 && most[0][1] < 16, `${most[0]}`); assert.ok(most[1][1] > most[0][1] + 15, "the far side answers later")
  assert.ok(rows.every((r, n) => r.pos.every((p, i) => p.every((x, j) => x === still[n].pos[i][j]))), "the swimmers do not hear it"); assert.ok(still.every(r => r.glass.every(x => x === 0)))
  const loud = play({kicks: false, seconds: 60}); assert.ok(loud.every(r => r.glass.every(x => abs(x) < 2.2)), "many snares never throw it further")
})
test("when the song lets go every flame leaps on that step and all climb in one tall spiral that a phone shows whole, and later they come home", () => {
  const at = 900, rows = play({release: at, gather: true, calm: 1500, seconds: 70}), usual = play({seconds: 40})
  assert.ok(gone(rows[at - 1]) < 24, "some still sit on their wicks"); assert.ok(rows[at].home.every(h => h.x > 0), "all at once"); assert.ok(rows[at + 24].home.every(h => h.x > .5)); assert.ok(usual.every(r => r.home.some(h => h.x === 0)), "no kick empties the lamp")
  const tall = r => { const y = r.pos.filter((_, i) => r.home[i].x > .9).map(p => p[1]).sort((a, b) => a - b); return y.length > 9 ? y.at(-3) - y[2] : 0 }, most = max(...usual.map(tall)) // without the two highest and lowest
  for (let n = at + 90; n < at + 200; n += 10) { const r = rows[n], in_ = r.pos.filter(p => abs(p[0]) < 12).length, y = r.pos.map(p => p[1]).sort((a, b) => a - b); assert.ok(in_ > 21, in_ + " of 26 in sight"); assert.ok(y.at(-1) - y[0] > 22, "how tall: " + (y.at(-1) - y[0])); assert.ok(y.every((v, k) => !k || v - y[k - 1] < 2.6), "without a gap"); assert.ok(tall(r) > most + 8, `${tall(r)} against ${most}`) }
  { const held = sum(rows, at - 30, at, onward), free = sum(usual, at - 30, at, onward); assert.ok(held < .6 * free, `before it they hold their breath: ${held} against ${free}`) }; assert.ok(rows[at - 1].band.x > .5, "as a ring")
  assert.ok(gone(rows.at(-1)) === 0, `${gone(rows.at(-1))} are still out`); const ends = new Set(); for (let n = 1500; n < rows.length; n++) rows[n].home.forEach((h, i) => { if (h.x === 0 && rows[n - 1].home[i].x > 0) ends.add(n) }); assert.ok(ends.size > 12, "one by one: " + ends.size)
})
test("without drums, or for who wants less motion, it only breathes", () => {
  for (const how of [{kicks: false, snares: false}, {reduced: true, release: 600, gather: true}]) { const rows = play({seconds: 30, ...how}); assert.ok(gone(rows.at(-1)) > 3, "some let go all the same")
    for (const r of rows) { assert.ok(r.glass.every(x => x === 0)); assert.ok(r.band.y === 0); r.moved.forEach(m => assert.ok(m < .12, "one went " + m + " m in a step")) } }
  assert.ok(play({kicks: false, snares: false, level: .2, hush: .5}).every(r => gone(r) === 0), "in a quiet song they stay flames")
})
test("nothing jumps, whatever the music does, also after hours", () => {
  for (const how of [{}, {release: 900, gather: true}, {release: 905, calm: 940}, {calm: 700, release: 1500}]) { const rows = play({seconds: 45, ...how}); let most = 0
    for (let n = 1; n < rows.length; n++) { most = max(most, ...rows[n].moved); rows[n].home.forEach((h, i) => { const o = rows[n - 1].home[i]; assert.ok(abs(h.z - o.z) < .65 , `fins ${h.z - o.z}`) }); assert.ok(!rows[n].band.z || abs(rows[n].band.z - rows[n - 1].band.z) < .6, 'crouch'); rows[n].glass.forEach((x, k) => assert.ok(abs(x - rows[n - 1].glass[k]) < .3)) }
    assert.ok(most < (how.release ? .95 : .62), `${JSON.stringify(how)}: one went ${most} m in one step`) }
})
test("a lamp first seen while a great moment fades does not take it for a new one", () => {
  const lamp = createLamp({THREE, water: {glsl: "", uniforms: {}}, quality: {detail: .55}, random: seeds(7)}, {}), home = lamp.object.children[3].material.uniforms.uHome.value
  for (let n = 0; n < 60; n++) lamp.step({dt, life: .5, music: {level: .8, release: .4 - n * .006, hitKick: 0, hitSnare: 0, gather: 0, hush: .4}})
  assert.ok(home.filter(h => h.x > 0).length <= 1); lamp.dispose()
})
