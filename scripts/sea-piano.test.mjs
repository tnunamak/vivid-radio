// The great piano plays to whoever looks: what it does is read from the picture of its keys that goes to the card, and seen through the lens of the real sea.
import test from "node:test"
import assert from "node:assert/strict"
import {open, THREE} from "./sea-calm-kit.mjs"

const WHITE = 52, MID = 24.5, DA = Math.PI * 2 / 26, mix = (a, b, x) => a + (b - a) * x, V = () => new THREE.Vector3(), mean = a => a.reduce((s, x) => s + x, 0) / a.length
const met = ["lamp", "cup", "slabs", "fold", "pendulums", "loom", "zip"] // whoever has seen all the others meets the piano next
// Drums as people play them: no two gaps in a row are alike, and the snare falls between the kicks.
const GAPS = [31, 21, 52, 31, 39, 28, 47, 26], kicks = [], snares = []; for (let n = 90, i = 0; n < 3000; n += GAPS[i++ % 8]) (i % 2 ? snares : kicks).push(n)
function piano({seed = 2, reduced = false, seconds = 15, row = () => ({})} = {}) {
  const it = open(seed, {reduced, only: ["dream"], history: ["*1 0 0 1 50|" + met.map(n => n + ":50").join(" ")]}), {sea} = it, rows = []
  const since = (list, n) => { let d = 1e9; for (const k of list) if (n >= k) d = n - k; return .9 * .89 ** d }
  const calm = {beat: false, kick: 0, low: .3, air: .25, pres: .3, harmonic: .5, level: .75, build: 0, gather: 0, release: 0, hush: 0, intimacy: .2}
  for (let n = 0; n < seconds * 60; n++) it.plan[n] = {...it.plan[n], ...calm, hitKick: since(kicks, n), hitSnare: since(snares, n), hitSwell: .2, ...row(n)}
  it.step(); let mesh = null; sea.scene.traverse(o => { if (o.material?.uniforms?.uKeys && o.geometry.attributes.which && !mesh) mesh = o }); assert.equal(sea.water.dreaming.name, "piano")
  const keys = mesh.material.uniforms.uKeys.value.image.data, root = mesh.parent
  // The front half of a white key as the lens sees it: in the picture, and on the side that is turned to us?
  const seen = i => { const c = it.camera, rise = mesh.material.uniforms.uRise.value, a = Math.max(i - 43, 0) / 8, b = Math.max(4 - i, 0) / 4, w = (i - MID) * DA * mix(1.06, .98, rise) + a * a * .75 - b * b * .16, y = (i - MID) * mix(.27, .5, rise) + a * a * 4.6 - b * b * 1.1
    c.updateMatrixWorld(); const p = V().set(Math.cos(w) * 8.5, y, Math.sin(w) * 8.5).applyMatrix4(root.matrixWorld), out = V().set(Math.cos(w), 0, Math.sin(w)).transformDirection(root.matrixWorld), near = out.dot(c.position.clone().sub(p).normalize()) > 0; p.project(c)
    return near && Math.abs(p.x) < .97 && Math.abs(p.y) < .97 && p.z < 1 }
  for (let n = 1; n < seconds * 60; n++) { it.step(); if (n % 30 === 1) sea.draw(); rows.push({n, white: Float32Array.from({length: WHITE}, (_, i) => keys[i * 4]), black: Float32Array.from({length:WHITE},(_,i)=>keys[(64+i)*4]), glow: Float32Array.from({length: WHITE}, (_, i) => keys[i * 4 + 1]), seen: n % 2 || n < 80 ? null : Array.from({length: WHITE}, (_, i) => seen(i))}) }
  sea.dispose?.(); return rows
}
// The white keys that went down by at least .6 (of 1.35 m) in the sixth of a second after a hit
const struck = (rows, n) => { const a = rows[n - 2], b = rows.slice(n - 1, n + 9), out = []; for (let i = 0; i < WHITE; i++) if (Math.max(...b.map(r => r.white[i])) - a.white[i] > .6) out.push(i); return out }
const SEEDS = [1, 2, 5]

test("every kick and every snare pushes down a key that stands in the picture, the kick low and the snare higher", () => {
  for (const seed of SEEDS) { const rows = piano({seed}), low = [], high = []
    for (const [list, to] of [[kicks, low], [snares, high]]) for (const n of list) { if (n > 780) break; const went = struck(rows, n), at = rows.slice(n - 1).find(r => r.seen).seen; if (at.filter(Boolean).length < 3) continue; const there = went.filter(i => at[i]); assert.ok(there.length, `seed ${seed}, hit at ${n}: ${went} went down, none of them in the picture`); to.push([n, there]) }
    assert.ok(low.length > 5 && high.length > 5, `seed ${seed}: only ${low.length} and ${high.length} hits with the piano in the picture`)
    const pairs = high.map(([n, keys]) => [low.findLast(([m]) => m < n)?.[1], keys]).filter(([foot]) => foot), apart = pairs.filter(([foot, keys]) => Math.min(...keys) > Math.max(...foot))
    assert.ok(apart.length >= pairs.length * .7, `seed ${seed}, kick and snare: ${pairs.map(x => x.join(" and ")).join("; ")}`) } // the view wanders on between two hits, so now and then they trade places
})
test("the brighter the line, the higher the key", () => {
  const note = n => n > 110 && n % 40 < 8, bright = n => Math.floor(n / 40) % 2, rows = piano({row: n => ({hitKick: 0, hitSnare: 0, low: .2, pres: note(n) ? .5 : .15, air: note(n) ? bright(n) ? .6 : .12 : .1, harmonic: bright(n) ? .7 : .45})}), at = [[], []]
  for (let n = 280; n < 800; n += 40) { const a = rows[n - 2], b = rows[n + 8], up = Array.from({length: WHITE}, (_, i) => i).filter(i => b.glow[i] - a.glow[i] > .3); if (up.length) at[bright(n)].push(mean(up)) }
  assert.ok(at[0].length > 3 && at[1].length > 3); assert.ok(mean(at[1]) > mean(at[0]) + 3, `dark ${at[0]}, bright ${at[1]}`)
})
const CUE = 420, big = n => ({gather: n < CUE - 120 || n >= CUE ? 0 : (n - CUE + 120) / 120, release: n < CUE ? 0 : Math.max(0, .5 * (1 - (n - CUE) / 480)), level: n < CUE ? .6 : .85})
const lift = r => Math.max(...r.white.map(x => -x))
test("when the song lets go, and only then, the stair opens into a flower", () => {
  const rows = piano({row: big, seconds: 18}), most = (a, b) => Math.max(...rows.slice(a, b).map(lift))
  assert.ok(most(0, CUE - 1) < .5, `before: ${most(0, CUE - 1)}`); assert.ok(most(CUE, CUE + 20) > 1.5, `at once: ${most(CUE, CUE + 20)}`); assert.ok(most(900, 1070) < .5, `closed again: ${most(900, 1070)}`)
  const still = piano({row: big, reduced: true}); assert.ok(Math.max(...still.map(lift)) < .5, "less motion: it stays a stair")
})
test("no key jumps, and in a quiet song without drums the stair only breathes", () => {
  const rows = piano({row: big}); let jump = 0, j = 0; rows.forEach((r, n) => { if (n) r.white.forEach((x, i) => { const d = Math.abs(x - rows[n - 1].white[i]); assert.ok(Number.isFinite(d)); if (d > jump) { jump = d; j = n } }) }); assert.ok(jump < .6, `${jump} in a sixtieth at ${j}`)
  const quiet = piano({row: () => ({hitKick: 0, hitSnare: 0, level: .1, low: .05, air: .05, pres: .05})}).slice(300), all = quiet.flatMap(r => [...r.white]); assert.ok(Math.max(...all) < .2 && Math.min(...all) > -.2); assert.ok(Math.max(...all) > .04, "it is not dead")
})
test('less motion presses every key by at most .17 of a stroke per tick',()=>{const rows=piano({row:big,reduced:true});let worst=0;for(let n=1;n<rows.length;n++)for(const side of ['white','black'])rows[n][side].forEach((x,i)=>{assert.ok(Number.isFinite(x));worst=Math.max(worst,Math.abs(x-rows[n-1][side][i]))});assert.ok(worst<=.17,`${worst} of a stroke`);})
