// The one colossal form is changed by the drums: each kick carries the change on, and what is left goes on the song's big moment.
import test from "node:test"
import assert from "node:assert/strict"
import * as THREE from "three"
import {create} from "../public/sea/morph.js"

const REST = {beat: false, hitKick: 0, hitSnare: 0, level: .8, gather: 0, build: 0, hush: 0, release: 0}, GAPS = [61, 44, 73, 52, 90, 47, 66] // beats as drums play them: no two gaps in a row are alike
const beats = new Set(); for (let n = 20, i = 0; n < 4000; n += GAPS[i++ % GAPS.length]) beats.add(n)
// The form alone, before a lens that looks straight at it. cue: seconds of the song's big moment
function run({seconds = 40, drums = true, cue = 0, reduced = false, seed = 1, row = () => ({})} = {}) {
  let h = seed * 7919; const random = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 1 | 0; return ((h ^ h >>> 13) >>> 0) / 4294967296 }
  const water = {uniforms: {}, glsl: "", cues: cue ? [{t: cue, size: .8}] : [], stage: {id: 5e11, crowd: 1}}, part = create({THREE, water, random, reduced, quality: {detail: .5}}), {morph} = water, mesh = part.object.children[0], data = mesh.geometry.attributes.k0.data.array, turn = mesh.material.uniforms.uTurn.value
  assert.equal(mesh.material.transparent, false, "its shadow is prepared before it is seen"); const camera = new THREE.PerspectiveCamera(60, 412 / 860, .1, 400), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(0, 0, -1), forward: new THREE.Vector3(0, 0, -1)}, steps = []; let was = null, tip = null
  for (let n = 0; n < seconds * 60; n++) { const t = n / 60, beat = drums && beats.has(n), since = t - cue
    if (morph.x || morph.z) { camera.position.set(morph.x, morph.y, morph.z + 55); camera.lookAt(morph.x, morph.y, morph.z); lead.position.set(morph.x + 8, morph.y - 30, morph.z + 30) } water.stage.id = morph.id
    part.step({t, dt: 1 / 60, life: .6, lead, camera, music: {...REST, beat, hitKick: beat ? 1 : 0, release: cue && since >= 0 && since < 2 ? 1 - since / 2 : 0, ...row(n)}}); part.draw({camera})
    let moved = 0, most = 0; if (was && morph.on) for (let i = 0; i < 320; i++) for (let k = 0; k < 4; k++) { const q = i * 32 + k * 4, d = Math.hypot(data[q] - was[q], data[q + 1] - was[q + 1], data[q + 2] - was[q + 2]); moved += d / 1280; most = Math.max(most, d) }
    steps.push({clear: mesh.material.transparent, writes: mesh.material.depthWrite, show: mesh.material.uniforms.uShow.value, order: mesh.renderOrder, n, t, on: morph.on, change: morph.change, state: morph.state, trip: morph.trip ?? 0, moved, most, x: turn.elements[1]}); was = morph.on && part.object.children.some(m => m.visible) ? data.slice() : null /* before it is first drawn there is nothing to compare with */ }
  part.dispose(); return steps
}
const after = (steps, late = 0) => { let near = 0, all = 0; for (const s of steps) { all += s.moved; for (let k = 2; k < 20; k++) if (beats.has(s.n - k - late)) { near += s.moved; break } } return near / all }
const first = steps => steps.findIndex(s => s.change > 0), ended = steps => { const i = first(steps); return i < 0 ? Infinity : steps.findIndex((s, k) => k > i && s.change === 0) / 60 }

test("while it changes, it moves with the kicks and nearly stands between them", () => {
  for (const seed of [1, 2, 3]) { const steps = run({seed}).filter(s => s.change > 0); assert.ok(steps.length > 200, `seed ${seed} changed for ${steps.length} steps`)
    const own = after(steps), chance = after(steps, 30); assert.ok(own > .5 && own > chance + .15, `seed ${seed}: ${own} of its motion within .3 s after a kick, ${chance} at other times`) }
})
test("the song's big moment takes the greater part with it, and two seconds later the new form stands", () => {
  for (const cue of [14, 15.5, 17]) { const steps = run({cue}), at = Math.round(cue * 60), i = first(steps); assert.ok(i < at, "it has begun before"); assert.ok(steps[at - 1].change > 0 && steps[at - 1].change < .5, `${steps[at - 1].change} of it done before`)
    const end = ended(steps); assert.ok(end > cue + .5 && end < cue + 2.5, `big moment at ${cue}, done at ${end}`) }
})
test("without drums, and for who wants less motion, it still changes, slowly and by itself", () => {
  for (const how of [{drums: false}, {reduced: true}, {reduced: true, cue: 15}]) { const steps = run(how), end = ended(steps), i = first(steps); assert.ok(end < 32 && end - i / 60 > 5, `${JSON.stringify(how)}: ${i / 60} to ${end}`) }
})
test("nothing leaps, whatever it hears", () => {
  for (const how of [{}, {cue: 15}, {seed: 4, cue: 16}, {row: n => n % 97 ? {} : {level: NaN, hitKick: NaN, hitSnare: NaN, release: NaN, gather: n % 2 ? NaN : undefined, build: NaN, hush: NaN}}]) for (const s of run(how)) assert.ok(s.most < 3 && Number.isFinite(s.moved), `${JSON.stringify(how)} at ${s.t}: ${s.most} m in one step`)
})
test("a snare tips it to the other side, and only a snare", () => {
  const hits = [500, 580, 671, 740], steps = run({seconds: 14, row: n => ({hitSnare: hits.includes(n) ? 1 : 0})}), lean = n => steps[n].x, still = run({seconds: 14})
  const base = n => still[n].x, sides = hits.map(n => Math.sign(lean(n + 25) - base(n + 25))); for (const [i, n] of hits.entries()) { assert.ok(Math.abs(lean(n + 25) - base(n + 25)) > .03, `${n}`); if (i) assert.equal(sides[i], -sides[i - 1]) }
  assert.ok(Math.abs(lean(490) - base(490)) < 1e-6)
  let turns = 0, way = 0; const busy = run({seconds: 14, row: n => ({hitSnare: n % 10 ? 0 : 1})}); for (let n = 481; n < 840; n++) { const d = Math.sign(Math.round((busy[n].x - busy[n - 1].x) * 1e5)); if (d && d !== way) { way = d; turns++ } } assert.ok(turns <= 20, `six snares a second shake it ${turns} times in six seconds`)
})

test("while it fades in it is drawn before the giant and the jellyfish, and a whole one is solid and casts its shadow", () => {
  const steps = run({seconds: 12}).filter(s => s.on && s.show > 0), whole = steps.filter(s => s.show >= 1); assert.ok(whole.length > 60); assert.ok(whole.every(s => !s.clear && s.writes)); assert.ok(steps.every(s => s.clear === s.show < 1 && s.order < -50))
})
