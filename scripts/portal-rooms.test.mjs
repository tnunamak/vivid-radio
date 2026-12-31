// The room behind an opening: each kind has shaders of its own, one kind is drawn at a time, and the world outside is painted only when the opening can be seen.
import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import test from "node:test"

import {ROOMS, roomGLSL, roomText} from "../public/sea/portal-room.js"

function canvas() {
  const canvas = {width: 372, height: 678, addEventListener(){}, removeEventListener(){}, setAttribute(){}, getContext: () => gl}
  const noop = () => {}, make = () => ({})
  const gl = new Proxy({
    canvas, constructor: WebGL2RenderingContext, getContextAttributes: () => ({alpha: false}),
    getShaderPrecisionFormat: () => ({precision: 23}), getExtension: k => k === "EXT_color_buffer_float" || k === "OES_texture_float_linear" ? {} : null,
    getParameter: k => k === "VERSION" ? "WebGL 2.0" : k === "SCISSOR_BOX" || k === "VIEWPORT" ? [0, 0, 372, 678] : 16,
    getProgramParameter: (_, k) => k === "LINK_STATUS", getShaderParameter: () => true,
    getProgramInfoLog: () => "", getShaderInfoLog: () => "", getUniformLocation: () => null,
  }, {get(o, k) { return k in o ? o[k] : /^[A-Z]/.test(k) ? k : k.startsWith("create") ? make : noop }})
  return canvas
}

test("a room's shaders are told which room they are in, and nothing else in them changes", () => {
  for (const [as, is] of Object.entries(ROOMS)) {
    const text = roomText(as); for (const [k, v] of Object.entries(is)) { assert.match(text, new RegExp(`const float [^;]*\\b${k}=${v}\\.`)); assert.doesNotMatch(text, new RegExp(`uniform[^;]*\\b${k}\\b`)) }
    assert.equal(text.slice(text.indexOf(";", text.indexOf("const float"))), roomGLSL.slice(roomGLSL.indexOf(";")))
  }
})

test("only the room that is on is drawn, and the outside only when the opening can be seen", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({items: []}))
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  globalThis.WebGL2RenderingContext = class WebGL2RenderingContext {}
  globalThis.self = {cancelAnimationFrame(){}}
  t.after(() => { hooks.deregister(); delete globalThis.WebGL2RenderingContext; delete globalThis.self })
  const {createSea} = await import("../public/sea/sea.js")
  const THREE = await import("three")
  for (const [seed, mood] of [[23, "white"], [28, "dark"]]) {
    const sea = createSea({canvas: canvas(), width: 372, height: 678, quality: "phone", seed, only: ["light", "hero", "garden", "life", "portal"]})
    try {
      sea.water.portal.mood = mood
      sea.water.portal.call()
      for (let i = 0; i < 600 && sea.water.portal.gate?.open !== 1; i++) sea.step()
      const {gate, picture} = sea.water.portal
      assert.equal(gate.open, 1, "fixture reaches the fully open portal")
      const root = sea.scene.children.find(o => o.children.some(c => c.renderOrder === -99))
      assert.ok(root, "portal pass root exists")
      const labels = new Map(sea.scene.children.map((o, i) => [o, ["sky", "director", "hero", "garden", "life", "portal"][i] ?? "other"]))
      labels.set(root, "portal")
      const rows = {}, rooms = new Set()
      let phase = ""
      const original = sea.renderer.renderBufferDirect
      sea.renderer.renderBufferDirect = function(camera, scene, geometry, material, object, group) {
        const target = this.getRenderTarget()
        const pass = target === picture ? "behind" : target === sea.post.scene ? "main" : sea.lit.parts.shadow.maps.some(m => m.target === target) ? "shadow" : null
        const own = /const float uPlay=(.)\.,uDark=(.)\.,uWhite=(.)\./.exec(material.fragmentShader); if (own && pass) rooms.add(own.slice(1).join())
        if (pass) {
          let node = object
          while (node.parent && node.parent !== sea.scene) node = node.parent
          let part = labels.get(node) ?? "other"
          if (node === root) { for (let o = object; o && o !== root; o = o.parent) { if (o.renderOrder === -99) part = "portal-quad"; if (o.renderOrder === -55) part = "portal-frame"; if (o.renderOrder === -60) part = "portal-toys" } }
          const key = phase + "/" + pass + "/" + part
          const row = rows[key] ??= {calls: 0, triangles: 0}
          const before = this.info.render.triangles
          original.call(this, camera, scene, geometry, material, object, group)
          row.calls++; row.triangles += this.info.render.triangles - before
        } else original.call(this, camera, scene, geometry, material, object, group)
      }
      const portal = sea.water.portal
      const p = new THREE.Vector3()
      for (const [name, inside, turn] of [["outside", false, 0], ["inside", true, 0], ["inside-edge", true, 1.0], ["inside-away", true, 2.5]]) {
        phase = name
        portal.cam = +inside; portal.lead = +inside; gate.uniforms.uWorld.value = +inside
        sea.camera.position.copy(gate.at).addScaledVector(gate.N, inside ? -25 : 25)
        p.copy(gate.at).sub(sea.camera.position).normalize().applyAxisAngle(gate.Y, turn)
        sea.camera.lookAt(p.add(sea.camera.position))
        sea.camera.updateMatrixWorld()
        for (const map of sea.lit.parts.shadow.maps) map.drawn = -1 // same shadow cadence for each pose
        sea.draw()
      }
      assert.deepEqual([...rooms], [Object.values(ROOMS[mood]).join()])
      assert.ok(Object.keys(rows).some(k => k.startsWith("outside/behind/")), "open outside has behind pass")
      assert.ok(Object.keys(rows).some(k => k.startsWith("inside/main/portal-quad")), "inside compositing quad")
      assert.ok(Object.keys(rows).some(k => k.startsWith("inside/behind/")), "a room camera facing the opening still sees the outside")
      for (const pose of ["inside-edge", "inside-away"]) assert.equal(Object.keys(rows).some(k => k.startsWith(pose + "/behind/")), false, "an aperture outside the room camera cone needs no outside picture")
    } finally { sea.dispose() }
  }
})

// A point on the wavy aperture that the shader's ray cone can reach is a witness
// that the outside has to be painted there, even before the near plane
// or beyond the far plane.
test("aperture bound never rejects a witnessed ray, including near-plane crossings", async () => {
  const THREE = await import("three")
  const {createGate, rimAt} = await import("../public/sea/portal-gate.js")
  const {openingBox} = await import("../public/sea/portal-pass.js")
  const gate = createGate(THREE), camera = new THREE.PerspectiveCamera(50, 372 / 678, .05, 220)
  const scratch = new THREE.Vector3(), point = new THREE.Vector3(), direction = new THREE.Vector3()
  let excluded = 0, witnessed = 0
  for (const [W, H] of [[372, 678], [678, 372]]) {
    const aspect = W / H
    camera.aspect = aspect; camera.updateProjectionMatrix()
    for (const opening of [.004, .2, 1]) for (const distance of [.01, 2, 25, 350]) {
      gate.at.set(13, -4, -9); gate.face(direction.set(.34, .25, .9)); gate.open = opening
      const rim = gate.uniforms.uRim.value; rim.set(-.2, .06, .06, 3.2)
      camera.position.copy(gate.at).addScaledVector(gate.N, -distance)
      for (let i = 0; i < 24; i++) {
        direction.copy(gate.at).sub(camera.position).normalize().applyAxisAngle(gate.Y, i * Math.PI / 12)
        camera.lookAt(point.copy(camera.position).add(direction)); camera.updateMatrixWorld()
        const box = openingBox(camera, gate, W, H, scratch), canSee = box !== false
        if (!canSee) excluded++
        const e = camera.projectionMatrix.elements
        for (let angle = 0; angle < 64; angle++) for (const fraction of [0, .5, .99]) {
          const a = angle * Math.PI / 32, r = rimAt(rim, gate.R, a) * fraction
          point.copy(gate.at).addScaledVector(gate.X, Math.cos(a) * r * opening).addScaledVector(gate.Y, Math.sin(a) * r).applyMatrix4(camera.matrixWorldInverse)
          if (point.z < 0 && Math.abs(point.x * e[0]) < -point.z && Math.abs(point.y * e[5]) < -point.z) {
            witnessed++
            assert.ok(canSee, "a reachable aperture point cannot be rejected")
            if (box) { const x = (point.x * e[0] / -point.z + 1) / 2 * W, y = (point.y * e[5] / -point.z + 1) / 2 * H; assert.ok(x >= box[0] && x <= box[0] + box[2] && y >= box[1] && y <= box[1] + box[3], "nor fall outside the box") }
          }
        }
      }
    }
  }
  assert.ok(excluded > 0 && witnessed > 0, "test includes both rejection and real visible witnesses")
})
