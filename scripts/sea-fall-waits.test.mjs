// Inside the fall the two skins are torn by a drum. The fall hangs before them until it comes, .4 s at most, and never touches the great moment.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {create} = await import("../public/sea/dive.js"); hooks.deregister()

// One fall toward the release at 24 s. drums: seconds after the skin is pierced. Gives when things happened, in those seconds.
function fall({drums = [], snares = [], reduced = false, heart = true} = {}) {
  const camera = new THREE.PerspectiveCamera(50, 1, .05, 220), lead = {position: new THREE.Vector3(), forward: new THREE.Vector3(0, 1, 0)}; camera.position.z = 8
  const water = {uniforms: {uPale: {value: 0}}, medium: {night: 1, white: 0, gold: 0, violet: 0, asked: [1, 0, 0, 0]}, setMedium() {}, cues: [{t: 24, size: 1}], pulse: {count: 0, spark: 0}, ...heart && {heart: {count: 0, pulse: 0}}}
  const part = create({THREE, camera, water, reduced, renderer: {extensions: {has: () => false}}, post: {scene: {width: 16, height: 16}, fit() {}}, quality: {name: "phone"}, seed: 17}), d = water.dive
  let inside = null, end = null, slow = [], k = 0, s = 0
  try { for (let n = 12 * 60; end === null && n < 50 * 60; n++) { const t = n / 60, since = inside === null ? -1 : t - inside
    while (heart && drums[k] <= since + 1e-6) { water.heart.count++; k++ } while (snares[s] <= since + 1e-6) { water.pulse.count++; s++ }
    camera.position.set(0, 0, 8); part.step({t, dt: 1 / 60, lead, music: {release: 0, gather: 0}})
    if (d.stage === "inside" && inside === null) inside = t; if (d.slow && inside !== null) slow.push(t - inside); if (inside !== null && !d.active) end = t - inside } } finally { part.dispose() }
  return {inside, end, hang: slow.filter(t => t > .4)}
}
const often = Array.from({length: 60}, (_, i) => i * .1), plain = fall({drums: often}), silent = fall()

test("with drums all the way the fall goes as it always did, and the great moment is never moved", () => {
  for (const o of [{heart: false}, {reduced: true}]) assert.ok(Math.abs(fall(o).end - plain.end) < .02, "no heart or less motion: nothing waits")
  for (const x of [silent, fall({snares: [1, 2]}), fall({reduced: true})]) assert.equal(x.inside, plain.inside)
  assert.ok(Math.abs(plain.inside - 24) < .6)
})
test("without a drum it hangs longer before both skins, .4 s each at most", () => {
  const more = silent.end - plain.end; assert.ok(more > .5 && more < .82, `${more.toFixed(2)} s longer`)
  const hang = silent.hang.at(-1) - plain.hang.at(-1); assert.ok(hang > .25 && hang < .45, `${hang.toFixed(2)} s at the first of them`)
})
test("a kick or a snare in the hang lets it go at once", () => {
  const from = plain.hang.at(-1)
  for (const name of ["drums", "snares"]) { let last = 0
    for (const late of [-.2, -.12, -.04]) { const go = fall({[name]: [from + late]}).hang.at(-1); assert.ok(go > last && go < silent.hang.at(-1) - .03 && go - from - late < .3, `${name} ${late}: on its way ${(go - from - late).toFixed(2)} s after the hit`); last = go } }
})
