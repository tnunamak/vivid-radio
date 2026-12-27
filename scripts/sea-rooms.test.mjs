import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"
import * as THREE from "three"

const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
const {createRooms} = await import("../public/sea/geometry-rooms.js")
hooks.deregister()

test("a room can miss the lens and the close light but still shade the wide view", () => {
  const water = {uniforms: {uHeroPos: {value: new THREE.Vector3()}}, glsl: ""}
  const rooms = createRooms({THREE, quality: {detail: .55}, water, random: () => .5, make() {}})
  const [wall, flowers, farWall] = rooms.object.children
  const camera = new THREE.OrthographicCamera(-16, 16, 16, -16, 0, 100)
  const lens = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const light = half => (at, radius) => Math.abs(at.x) <= half + radius
  try {
    // The broad search for wonders still finds the room at x=41. Even its
    // closest possible corner is clear of the right edge of this picture.
    for (const far of [true, false]) {
      const stone = far ? farWall : wall, other = far ? wall : farWall
      rooms.place(41, 0, -40, new THREE.Quaternion())
      flowers.children[0].layers.mask = 0
      rooms.far(far, true, lens)
      assert.ok(stone.visible && flowers.visible, "keep the opening order while the outline warms")
      flowers.children[0].layers.mask = 1
      rooms.far(far, true, lens)
      assert.ok(rooms.object.children.every(o => !o.visible), "skip both colour and depth")
      assert.ok(!other.userData.casting)
      for (const mesh of [stone, flowers]) {
        assert.ok(mesh.userData.casting)
        assert.equal(mesh.userData.sift(light(16)), false)
        assert.equal(mesh.userData.sift(light(64)), true)
      }
      water.pulse = {reach: (near, far) => {
        const d = Math.hypot(41, 40)
        assert.ok(near <= d - 23 && far >= d + 23)
        return 4
      }}
      rooms.far(far, true, lens)
      assert.ok(stone.visible && flowers.visible, "the music can carry a room back into view")
      assert.equal(stone.userData.sift(light(16)), false, "the light sees the unmoved stone")
      delete water.pulse
      rooms.place(39, 0, -40, new THREE.Quaternion())
      rooms.far(far, true, lens)
      assert.ok(stone.visible && flowers.visible && !other.visible, "keep a grazing edge")
      assert.ok(stone.userData.sift(light(16)))
    }
  } finally { rooms.dispose() }
})

test("turning the room changes how far its stone and petals can reach past the side of the view", () => {
  const water = {uniforms: {uHeroPos: {value: new THREE.Vector3()}}, glsl: ""}
  const rooms = createRooms({THREE, quality: {name: "phone", detail: .55}, water, random: () => .5, make() {}})
  const camera = new THREE.OrthographicCamera(-16, 16, 16, -16, 0, 100)
  const lens = new THREE.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const [wall, flowers] = rooms.object.children, spin = new THREE.Quaternion()
  try {
    // A sphere touches this edge. With the axes square to the camera, the room cannot.
    rooms.place(36.5, 0, -40, spin); rooms.far(false, true, lens)
    assert.ok(!wall.visible && !flowers.visible)
    assert.equal(wall.userData.sift(() => true, false, camera), false)
    water.pulse = {reach: () => 6}; rooms.far(false, true, lens)
    assert.ok(wall.visible && flowers.visible)
    assert.equal(wall.userData.sift(() => true, false, camera), false, "the lights ignore the sway")
    delete water.pulse
    spin.setFromUnitVectors(new THREE.Vector3(1, 1, 1).normalize(), new THREE.Vector3(1, 0, 0))
    rooms.place(36.5, 0, -40, spin); rooms.far(false, true, lens)
    assert.ok(wall.visible && flowers.visible, "a turned corner reaches back across the edge")
    assert.equal(wall.userData.sift(() => true, false, camera), true)
    // Project a corner with the shader's formula and put it just inside the lens.
    // Neither lens may reject the room as it turns through the fourth direction.
    const q = new THREE.Vector4(), p = new THREE.Vector3()
    for (let i = 0; i < 64; i++) {
      rooms.turnBy(.074)
      spin.setFromEuler(new THREE.Euler(i * .19, i * .73, i * .37))
      q.set(.5, -.5, .5, .5).multiplyScalar(.28 + .36 / (.5 ** 8 * 4) ** .125).applyMatrix4(rooms.own.uTurn4.value)
      p.set(q.x, q.y, q.z).multiplyScalar(18 / (1.12 - q.w)).applyQuaternion(spin)
      rooms.place((p.x > 0 ? -15.99 : 15.99) - p.x, -p.y, -40 - p.z, spin)
      rooms.far(false, true, lens)
      assert.ok(wall.visible && flowers.visible && wall.userData.sift(() => true, false, camera))
    }
  } finally { rooms.dispose() }
})
