// The dreamt machines of the sea are worked by the drums. These tests play uneven drums to them and measure every block.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createMachines, MACHINES} = await import("../public/sea/dream-machines.js"); hooks.deregister()
const make = (more = {}) => createMachines({THREE, water: {glsl: "", uniforms: {}}, quality: {detail: .55}, ...more}, {}), things = make(), shader = things[0].object.children[0].material, code = shader.vertexShader, TAU = Math.PI * 2
// What of a machine moves, in metres or nearly so: what each block says of itself, and the three numbers they share.
const SHARE = {slabs: [150, 4.8], fold: [0, 0], pendulums: [60, 16.6], loom: [48, 30]}
const pose = m => { const u = m.object.children[0].material.uniforms, [n, k] = SHARE[m.name], all = Array.from(m.moves.slice(0, n), x => x * k); if (m.name === "fold") all.push(u.uOpen.value * 10, u.uBow.value * 130); if (m.name === "loom") all.push(u.uTwist.value * 6); return all }
// Drums as people play them: no two gaps in a row are alike. Every second stroke is a snare.
const GAPS = [37, 29, 44, 33, 31, 41, 28, 39]
function play(m, {seconds = 30, drums = true, level = .8, great = -1} = {}) {
  m.enter(.31); const kicks = [], snares = [], moved = []; let old = pose(m), next = 60, i = 0, kick = 0, snare = 0
  for (let n = 0; n < seconds * 60; n++) { kick *= .88; snare *= .84; if (drums && n === next) { if (i % 2) { snare = 1; snares.push(n) } else { kick = .8 + .2 * (i % 3) / 2; kicks.push(n) } next += GAPS[i++ % GAPS.length] }
    const since = n - great; m.step({dt: 1 / 60, life: .5, music: {level, hitKick: kick, hitSnare: snare, gather: great > 0 && since < 0 && since > -120 ? (1 + since / 120) * .41 : 0, release: great > 0 && since >= 0 ? .4 * Math.min(1, since / 12) * Math.exp(-since / 90) : 0, hush: great > 0 && since > -60 && since < 120 ? .45 : 0}})
    const now = pose(m); assert.ok(now.every(Number.isFinite), m.name); moved.push(now.map((x, j) => Math.abs(x - old[j]))); old = now }
  return {kicks, snares, moved, pose: old}
}
// The loom's shuttles fly for the snare, and its rings turn for everything else.
const part = (m, moved, shuttles) => m.name === "loom" ? moved.map(r => shuttles ? r.slice(0, 48) : r.slice(48)) : moved
const most = a => Math.max(...a), total = (moved, at, from, to) => at.reduce((s, n) => s + moved.slice(n + from, n + to).reduce((q, row) => q + row.reduce((a, b) => a + b, 0), 0), 0) / at.length / (to - from)

test("every machine holds still for the drums and moves on them, however uneven they are", () => {
  for (const m of things) { const {kicks, snares, moved} = play(m); for (const [what, at] of [["kick", kicks], ["snare", snares]]) { const late = at.filter(n => n > 300 && n < 1750), own = part(m, moved, what === "snare"), before = total(own, late, -6, 0), after = total(own, late, 1, 11); assert.ok(after > before * 1.7, `${m.name}, ${what}: ${after} after it, ${before} before it`) } }
})
test("kick and snare move different things", () => {
  const split = (name, f) => { const m = things.find(t => t.name === name), {kicks, snares, moved} = play(m), of = at => { const sum = pose(m).map(() => 0); for (const n of at) if (n > 300 && n < 1750) for (let k = 1; k < 9; k++) moved[n + k].forEach((x, j) => { sum[j] += x / at.length }); return f(sum) }; return [of(kicks), of(snares)] }
  const half = s => [s.filter((_, k) => k % 2 === 0), s.filter((_, k) => k % 2)].map(a => a.reduce((x, y) => x + y, 0))
  let [[ka, kb], [sa, sb]] = split("pendulums", half); assert.ok(ka > kb * 2 && sb > sa * 1.5, `lamps outside ${ka} ${sa}, inside ${kb} ${sb}`)
  ;[[ka, kb], [sa, sb]] = split("fold", s => s); assert.ok(ka > sa * 2 && sb > kb * 2, `opens ${ka} ${sa}, beats ${kb} ${sb}`)
  ;[[ka, kb], [sa, sb]] = split("loom", s => [s[48], most(s.slice(0, 48))]); assert.ok(ka > sa * 1.5 && sb > kb * 1.5, `turns ${ka} ${sa}, throws ${kb} ${sb}`)
})
test("the big moment does what nothing else does, and begins on its very step", () => {
  const far = {slabs: p => Math.min(...p) / 4.8, fold: p => p[0] / 10, pendulums: p => Math.min(...p) / 16.6, loom: p => -Math.abs(p[48]) / 6 - most(p.slice(0, 48).map(x => Math.abs(x / 30 - .5)))}, least = {slabs: 1.3, fold: .97, pendulums: .5, loom: -.03}
  for (const m of things) { let usual = -9; const last = Array(12).fill(-9), ordinary = {...m, step: f => { m.step(f); last.push(far[m.name](pose(m))); last.shift(); usual = Math.max(usual, Math.min(...last)) }} // held, not only passed through
    play(ordinary)
    const {moved} = play(m, {seconds: 11.2, great: 600}), got = far[m.name](pose(m)); assert.ok(got > least[m.name], `${m.name} ends at ${got}`); assert.ok(usual < least[m.name] - .08, `${m.name} comes to ${usual} with any kick`)
    assert.ok(total(part(m, moved), [606], 0, 10) > total(part(m, moved), [600], -10, 0), m.name + " waits for it, then goes") }
})
test("without drums, and for who wants less motion, they only breathe", () => {
  for (const m of things) { const loud = play(m), top = most(loud.moved.slice(300).map(r => most(r))); for (const [how, {moved}] of [["no drums", play(m, {drums: false, level: .2})], ["less motion", play(make({reduced: true}).find(t => t.name === m.name), {great: 900})]]) { const rows = moved.slice(60).map(r => most(r)); assert.ok(most(rows) < top * .2, `${m.name}, ${how}: ${most(rows)} against ${top}`); assert.ok(most(rows) > 1e-4, `${m.name}, ${how}: it stands dead`) } }
})
test("nothing jumps: no block goes further in one step than a strong stroke takes it, and no two lamps meet", () => {
  for (const m of things) { const {moved} = play(m, {seconds: 40, great: 1200}); let worst = 0; for (let n = 1; n < moved.length; n++) moved[n].forEach((x, j) => { worst = Math.max(worst, x - moved[n - 1][j]) }); assert.ok(worst < (m.name === "loom" ? 1.4 : .75), `${m.name} starts ${worst} m from one step to the next`) }
  const m = things.find(t => t.name === "pendulums"); let near = 9; play({...m, step: f => { m.step(f); const p = Array.from(m.moves.slice(0, 60), (a, k) => { const r = 12 + 16.6 * Math.sin(a), b = k / 60 * TAU; return [Math.cos(b) * r, -16.6 * Math.cos(a), Math.sin(b) * r] }); for (let k = 0; k < 60; k++) for (const o of [1, 2]) { const q = p[(k + o) % 60]; near = Math.min(near, Math.hypot(...p[k].map((x, j) => x - q[j]))) } }}, {seconds: 40, great: 1200}); assert.ok(near > 1.15, `two lamps come as near as ${near}`)
})
test("nobody is sent through the lamp of a pendulum, however far it swings", () => {
  const {clear} = MACHINES.find(m => m.name === "pendulums"), old = (x, y, z) => { const r = Math.hypot(x, z); return Math.max(Math.abs(r - 12) - 1 - Math.max(0, 11 - y) * .5, Math.abs(y - 2) - 11.5) }
  let worst = -9, before = -9, widest = 0; const m = things.find(t => t.name === "pendulums"); play({...m, step: f => { m.step(f); for (let k = 0; k < 60; k++) widest = Math.max(widest, Math.abs(m.moves[k])) }}, {seconds: 30, great: 1200}); assert.ok(widest < .641, "the border knows no wider swing: " + widest)
  for (let s = -.64; s <= .64; s += .02) for (let k = 0; k < 60; k += 7) for (const down of [4, 10, 16.6]) { const a = k / 60 * TAU, r = 12 + down * Math.sin(s), p = [Math.cos(a) * r, 11 - down * Math.cos(s), Math.sin(a) * r]; worst = Math.max(worst, clear(...p)); before = Math.max(before, old(...p)) }
  assert.ok(worst <= -.9, "the middle of a lamp is a whole lamp inside: " + worst); assert.ok(before > 2, "this test would notice the old border: " + before)
  assert.ok(clear(0, -5, 0) > 2 && clear(0, 30, 0) > 5 && clear(30, 0, 0) > 5 && clear(12, -12, 0) > 4, "and there is room beside it")
})
test("the machines' shader asks nothing that is undefined, and reads no clock", () => {
  const reversed = text => [...text.matchAll(/smoothstep\(([-\d.]+),([-\d.]+),/g)].filter(m => +m[1] >= +m[2]).map(m => m[0]), all = code + shader.fragmentShader
  assert.deepEqual(reversed(all), []); assert.equal(reversed("smoothstep(12.,0.,x)").length, 1); assert.match(shader.fragmentShader, /face=min\(abs\(dot\(N,V\)\),1\.\)/); assert.doesNotMatch(all, /uTime|uTick/)
})
test("the shader has what every machine is made of, and builds the light of the sea once", () => {
  const known = [...shader.fragmentShader.matchAll(/if\(what<(\d)?\.5\)/g)].map(m => +(m[1] ?? 0)); assert.deepEqual(known, [0, 1], "glass and skin; all the rest is light")
  for (const thing of things) for (let x = 0; x < 1; x += .013) { thing.enter(x); const [body, , drop] = shader.uniforms.uMatter.value.toArray(); for (const m of [body, drop]) assert.ok([...known, 3].includes(m), `${thing.name} wears ${m}, which the shader does not know`) }
  assert.equal(shader.fragmentShader.split("void main").at(-1).split("seaLight(").length - 1, 1, "a phone builds all of it once more for each place that asks")
})
test('the kick swells the glow and carries the vein forwards without a jump',()=>{const m=make()[0], u=m.object.children[0].material.uniforms; m.enter(.31); let g=u.uGlow.value,v=u.uVein.value, travel=0, startG=0,startV=0; for(let n=0;n<1200;n++){m.step({dt:1/60,life:.5,music:{level:.8,hitKick:n>=60&&(n-60)%21===0?1:0,hitSnare:0,release:0,gather:0}}); const ng=u.uGlow.value,nv=u.uVein.value,d=((nv-v+TAU/2)%TAU+TAU)%TAU-TAU/2; assert.ok(Math.abs(ng-g)<=.15+1e-9,`glow ${ng-g} at ${n}`);assert.ok(d>=-1e-9&&d<=.25+1e-9,`vein ${d} at ${n}`);travel+=d;g=ng;v=nv;if(n===59){startG=g;startV=travel}if(n===63){assert.ok(g-startG>=.35,`only ${g-startG} by four ticks`);assert.ok(travel-startV>=.45,`only ${travel-startV} by four ticks`)}}m.dispose()})
