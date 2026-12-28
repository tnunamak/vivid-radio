import test from "node:test"
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import * as THREE from "three"

test("a world shaped only when something comes near answers as one shaped from the start", async () => {
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  const garden = await import("../public/sea/garden.js"), {createWater} = await import("../public/sea/water.js"), {createHelper} = await import("../public/sea/helper.js")
  hooks.deregister()
  const sea = seed => {
    const camera = new THREE.PerspectiveCamera(50, .5, .1, 400), water = createWater(); camera.position.set(0, 0, 8); camera.updateMatrixWorld()
    const part = garden.create({THREE, water, camera, quality: {name: "phone", amount: .1, detail: .3}, seed, patient: false, random: () => .5, make: createHelper(false), renderer: {properties: {get: () => ({})}}})
    const frame = {t: 0, n: 1, dt: 1 / 60, life: .5, music: {low: 0}, lead: {position: new THREE.Vector3(), forward: new THREE.Vector3(1, 0, 0)}}
    return {water, part, at(t) { frame.t = t; part.prepare(frame) }} // prepare sets the garden's time without building anything
  }
  let asked = 0, near = 0
  for (const seed of [1, 23, 57]) {
    const late = sea(seed), early = sea(seed)
    // Two places far from the lens whose lists share worlds. The second sea has every world there shaped beforehand.
    const places = [[203, 28, 14], [229, 40, 30]]
    for (const [x, y, z] of places) early.part.atlas.each(x, y, z, 150, () => {})
    let r = seed; const roll = () => (r = r * 48271 % 2147483647) / 2147483647
    const out = [[], []]
    for (let step = 1; step <= 150; step++) {
      for (const s of [late, early]) s.at(step / 60)
      for (let q = 0; q < 7; q++) {
        const [x, y, z] = places[roll() * 2 | 0].map(v => v + (roll() - .5) * (q < 4 ? 8 : 22)), a = late.water.clear(x, y, z), b = early.water.clear(x, y, z)
        asked++; if (b < 30) near++
        assert.equal(a, b, `seed ${seed}, step ${step}, at ${x.toFixed(0)} ${y.toFixed(0)} ${z.toFixed(0)}`)
      }
      if (step % 9 === 4) { const [x, y, z] = places[step % 2]; late.water.places(x, y, z, 130, out[0]); early.water.places(x, y, z, 130, out[1]) }
    }
  }
  assert.ok(near > asked / 20, "worlds stand near enough to matter: " + near + " of " + asked)
})
