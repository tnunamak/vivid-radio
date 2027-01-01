// Every big moment of a song must be seen (moment.js): before it all draw together and hold still, and on the step on which the song lets go the picture opens
// wide. Not one form again and again, never into something solid, and never while the fall, the skin or a flight has the picture.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}; globalThis.self = {cancelAnimationFrame() {}}; globalThis.fetch = async () => Response.json({items: []}); console.warn = console.error = () => {}
const {createSea, SILENCE} = await import("../public/sea/sea.js")
function card() {
  const noop = () => {}, make = () => ({}), canvas = {width: 448, height: 819, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => gl}
  const gl = new Proxy({canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}), getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 448, 819] : 16, getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true, getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null}, {get: (o, k) => k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop})
  return canvas
}
// Eleven seconds, two of them a drawn breath, then it lets go.
const EVERY = 11, song = Array.from({length: 58 * 60}, (_, n) => { const into = n / 60 % EVERY, on = n >= EVERY * 60, beat = n % 32 === 0
  return {...SILENCE, beat, kick: beat ? .8 : .2, hitKick: beat ? 1 : 0, low: .4, air: .4, pres: .4, level: .6, harmonic: .5, airy: .4, intimacy: .2, spark: .2, gather: into > EVERY - 2.1 ? (into - EVERY + 2.1) / 2.6 : 0, release: on && into < 1.5 ? .7 * (1 - into / 1.5) : 0} })
/** One sea through the whole song: what the lens did round each release. How much of the world fits beside the lead: metres across at its distance. */
function swim(seed, reduced = false, rows = song) {
  const sea = createSea({canvas: card(), width: 448, height: 819, quality: "phone", seed, plan: song, reduced}), {water, camera, frame} = sea, wide = [], room = [], own = [], forms = []
  for (const row of rows) { sea.step(row); const c = camera.position; wide.push(c.distanceTo(frame.lead.position) * Math.tan(camera.fov * Math.PI / 360)); room.push(water.clear(c.x, c.y, c.z))
    own.push(!!(water.dive.active || water.portal?.lead || water.portal?.cam || water.song?.flying > 0)); if (water.moment?.age === 0) forms.push({n: wide.length - 1, form: water.moment.form}) }
  sea.dispose(); return {wide, room, own, forms}
}
const seas = [5, 21, 35].map(seed => swim(seed)), all = seas.flatMap(s => s.forms.map(f => ({...f, s})))

test("a big moment lets go of what was held, on its very step", () => {
  assert.ok(all.length >= 6, `only ${all.length} moments of three songs were answered`)
  for (const {n, form, s} of all) {
    assert.equal(n % (EVERY * 60), 0, `${form} came ${n % (EVERY * 60)} steps after the song let go`)
    const held = s.wide[n - 1], before = s.wide[n - 125], soon = s.wide[n + 36]
    assert.ok(held < before * .9, `${form}: the lens came no nearer while the song drew its breath: ${before.toFixed(1)} m of world, then ${held.toFixed(1)}`)
    assert.ok(soon > held * 1.6, `${form}: ${held.toFixed(1)} m of world before the moment and only ${soon.toFixed(1)} m six tenths of a second after it`)
  }
})
test("it has several forms, and none comes back at once", () => {
  assert.ok(new Set(all.map(m => m.form)).size >= 4, [...new Set(all.map(m => m.form))].join(", "))
  for (const {forms} of seas) forms.forEach((m, i) => assert.ok(!forms.slice(Math.max(0, i - 2), i).some(x => x.form === m.form), `${m.form} came again after ${i} moments`))
})
test("the lens stays in open water, and whoever has the picture keeps it", () => {
  for (const {n, form, s} of all) { const least = Math.min(...s.room.slice(n, n + 300)); assert.ok(least > .5, `${form}: the lens came to ${least.toFixed(2)} m from something solid`); assert.ok(!s.own[n], `${form} came while another part had the picture`) }
})
test("who wants no motion gets none of it", () => assert.equal(swim(5, true, song.slice(0, 24 * 60)).forms.length, 0))

test("its petals ask to be made before the first moment of a visit can come", async () => {
  const THREE = await import("three"), {createMoment} = await import("../public/sea/moment.js"); let soon = Infinity
  createMoment({THREE, camera: new THREE.PerspectiveCamera(), water: {glsl: "", uniforms: {}}, seed: 5, prepare: (_, due) => { soon = due(0); return () => true }}).dispose()
  assert.ok(soon < 1, `in ${soon} s: some forty things of the first minute go before them, one a second`)
})

test("when someone else takes the picture in the middle of it, the lens glides back and never jumps", async () => {
  const THREE = await import("three"), {createMoment} = await import("../public/sea/moment.js"), from = new THREE.Vector3(0, 2, 18), dt = 1 / 60; let went = 0
  for (let seed = 1; seed <= 24; seed++) {
    const camera = new THREE.PerspectiveCamera(50, .55), moment = createMoment({THREE, camera, seed, water: {glsl: "", uniforms: {}, clear: () => 50}}), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}
    let last = null, off = 0
    for (let n = 0; n < 240; n++) { const t = n * dt, let_go = t >= 2.1
      camera.position.copy(from); camera.quaternion.identity(); lead.position.set(0, 0, 0); lead.velocity.set(0, 0, 0); lead.forward.set(0, 0, -1)
      moment.hear({gather: let_go ? 0 : Math.min(1, t / 2.1 + .05), release: let_go && t < 2.5 ? .7 : 0}, dt, t < 2.7, lead); moment.show(lead, dt)
      if (t > 2.7) off = Math.max(off, camera.position.distanceTo(last)); if (t > 2.6 && t < 2.7) went = Math.max(went, lead.position.length())
      last = camera.position.clone() }
    assert.ok(off < 1, `sea ${seed}: the lens jumped ${off.toFixed(2)} m in one step`); assert.ok(last.distanceTo(from) < .01); moment.dispose()
  }
  assert.ok(went > 3, "in none of these seas did the lead go anywhere")
})

test("the view opens on the beat, but never so fast that it looks like a cut", async () => {
  const THREE = await import("three"), {createMoment} = await import("../public/sea/moment.js"), dt = 1 / 60, forms = new Set()
  for (let seed = 1; seed <= 24; seed++) {
    const camera = new THREE.PerspectiveCamera(50, .55), water = {glsl: "", uniforms: {}, clear: () => 50}, moment = createMoment({THREE, camera, seed, water}), lead = {position: new THREE.Vector3(), velocity: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1)}; let was = null, held = 0, soon = 0, turn = 0
    for (let n = 0; n < 220; n++) { const t = n * dt, go = t >= 2.1
      camera.position.set(0, 2, 18); camera.quaternion.identity(); camera.fov = 50; lead.position.set(0, 0, 0); lead.velocity.set(0, 0, 0); lead.forward.set(0, 0, -1)
      moment.hear({gather: go ? 0 : Math.min(1, t / 2.1 + .05), release: go && t < 2.5 ? .7 : 0}, dt, true, lead); moment.show(lead, dt)
      const age = water.moment.age, wide = camera.position.distanceTo(lead.position) * Math.tan(camera.fov * Math.PI / 360); assert.ok(Number.isFinite(wide) && Number.isFinite(camera.quaternion.w), "a picture at every step")
      if (age === 0) held = wide; if (Math.abs(age - .1) < dt / 2) soon = wide; if (was && age >= 0) turn = Math.max(turn, camera.quaternion.angleTo(was) * 180 / Math.PI / dt); was = camera.quaternion.clone() }
    const form = water.moment.form; forms.add(form); assert.ok(soon > held * 1.08, `${form}: only ${(soon / held).toFixed(2)} times as wide a tenth of a second after the beat`); assert.ok(turn < 115, `${form}: the view turns ${turn.toFixed(0)} degrees a second`); moment.dispose()
  }
  assert.equal(forms.size, 5)
})
