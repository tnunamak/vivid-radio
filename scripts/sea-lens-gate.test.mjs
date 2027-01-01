// The lens and the frame of an opening (public/sea/portal.js), without a picture and to made-up music. The frame is as solid as a wall: the lens goes round it, and it never comes into being where the lens is.
import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const THREE = await import("three"), {createPost} = await import("../public/sea/post.js"), portal = await import("../public/sea/portal.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js"); hooks.deregister()
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// place: where the lens wants to be, in the opening's own coordinates as soon as there is one. ready: may the opening be drawn yet?
function swim(place, {ready = () => true, seconds = 60, until = () => false} = {}) {
  const water = createWater(), camera = new THREE.PerspectiveCamera(50, .55, .05, 220), post = createPost({setRenderTarget() {}, render() {}}, 372, 678, {name: "phone", samples: 0, glowMips: 5}), lead = {position: V(), velocity: V(0, 0, -4), forward: V(0, 0, -1)}
  const it = portal.create({THREE, water, camera, post, quality: {name: "phone", amount: .3, detail: .4, samples: 0}, seed: 7, random: () => .5, renderer: {}, make: createHelper(false), prepare: () => () => ready(hall, got)}), hall = water.portal, got = {least: 99, fast: 0, opened: false, through: false}, q = V(), her = V(), was = V()
  hall.mood = "exact"; hall.call()
  for (let n = 1; n < seconds * 60 && !until(got); n++) {
    const t = n / 60, gate = hall.gate; if (gate && hall.state === "open") { gate.local(lead.position, her); lead.velocity.copy(gate.at).addScaledVector(gate.N, hall.lead ? -40 : 0).sub(lead.position).setLength(her.z > 12 ? 4 : 2.5); lead.forward.copy(lead.velocity).normalize() }
    lead.position.addScaledVector(lead.velocity, 1 / 60); camera.position.copy(lead.position).add({x: 0, y: 1, z: 9}); const at = gate && hall.state === "open" && place(her, got); if (at) camera.position.copy(gate.at).addScaledVector(gate.X, at[0]).addScaledVector(gate.Y, at[1]).addScaledVector(gate.N, at[2])
    camera.lookAt(lead.position); camera.updateMatrixWorld(); water.uniforms.uHeroPos.value.copy(lead.position); it.step({dt: 1 / 60, t, music: {hitKick: 0, level: .6, release: 0, beat: n % 30 === 0}, lead, life: .5}); it.draw({camera, lead, t})
    if (gate && hall.state === "open") { const c = camera.position; if (gate.open > .01) got.opened = true; if (at) { got.least = Math.min(got.least, water.clear(c.x, c.y, c.z)); if (got.at) got.fast = Math.max(got.fast, c.distanceTo(was) * 60) } got.at = at; got.through ||= hall.cam === 1; was.copy(c) } else if (got.at) got.gone = true
  }
  it.dispose(); return got
}

test("the lens that stands beside the frame goes round the rim and in, not through the rim", () => {
  // While she is before the opening it is level with the frame, far out to one side; when she is through, it comes after her.
  let late = 0; const got = swim((her, got) => { if (her.z < 0) late += 1 / 60; const k = Math.min(1, late / 6), e = k * k * (3 - 2 * k); return [19 - 17 * e, -1, .3 + e * (her.z + 9)] }, {until: got => got.through})
  assert.ok(got.opened && got.through, "through the opening, like her"); assert.ok(got.least > .5, `${got.least.toFixed(2)} m from the frame`); assert.ok(got.fast < 16, `${got.fast.toFixed(1)} metres a second`)
})

test("an opening that waited unseen does not come into being around the lens", () => {
  // Its shaders are ready in the moment in which the lens is where the frame will stand.
  let stood = 0; const got = swim(her => { if (her.z > 34) return null; stood += 1 / 60; return [9.5, 0, -.5] }, {ready: () => stood > 1, until: got => got.gone || stood > 12})
  assert.ok(stood > 1); assert.ok(got.least > .2, `the frame stands ${got.least.toFixed(2)} m from the lens`)
})
