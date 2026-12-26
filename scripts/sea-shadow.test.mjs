import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {createShadow} from "../public/sea/light-shadow.js"
import {createPace} from "../public/sea/pace.js"

test("a caster can use its own geometry without changing the visible picture", () => {
  const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene()
  const eye = new THREE.Vector3(0, 1, 0), water = {uniforms: {uSun: {value: eye}}, glsl: "shade", shadeStub: "shade"}
  const geo = new THREE.InstancedBufferGeometry(), filtered = new THREE.InstancedBufferGeometry()
  geo.instanceCount = 9; filtered.instanceCount = 2
  const mat = new THREE.ShaderMaterial({vertexShader: "void main(){gl_Position=vec4(position,1.);}"})
  const mesh = new THREE.Mesh(geo, mat), frames = [], order = []
  mesh.userData.shadowForm = () => filtered
  scene.add(mesh)
  const renderer = {
    extensions: {has: () => true}, domElement: new EventTarget(),
    getRenderTarget: () => null, setRenderTarget() {}, getClearAlpha: () => 1,
    getClearColor() {}, setClearColor() {}, clear() {},
    getContext: () => ({invalidateFramebuffer: () => order.push("discard depth"), generateMipmap: () => order.push("make mips")}),
    state: {bindTexture() {}, unbindTexture() {}}, properties: {get: () => ({})},
    render() { order.push("draw"); frames.push([mesh.geometry, mesh.geometry.instanceCount, mesh.layers.mask, mesh.material.defines.CASTS]) },
  }
  const shadow = createShadow({THREE, camera, renderer, water, quality: {name: "phone"}, pace: createPace({phone: true})}, scene)
  try {
    shadow.draw({n: 1}); shadow.draw({n: 1})
    assert.equal(frames.length, 2)
    assert.deepEqual(order, ["draw", "discard depth", "make mips", "draw", "discard depth", "make mips"])
    for (const [geometry, count, layers, casts] of frames) {
      assert.strictEqual(geometry, filtered)
      assert.equal(count, 2)
      assert.equal(layers, 129)
      assert.equal(casts, 1)
    }
    assert.strictEqual(mesh.geometry, geo)
    assert.strictEqual(mesh.material, mat)
    assert.equal(mesh.geometry.instanceCount, 9)
    assert.equal(mesh.layers.mask, 1)
  } finally { shadow.dispose() }
})
