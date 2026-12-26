import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {WebGLAttributes} from "three/src/renderers/webgl/WebGLAttributes.js"
import {WebGLGeometries} from "three/src/renderers/webgl/WebGLGeometries.js"
import {growPlants} from "../public/sea/garden-forms.js"
import {createShadow} from "../public/sea/light-shadow.js"
import {createPace} from "../public/sea/pace.js"

test("a caster can use its own geometry without changing the visible picture", () => {
  const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene()
  const eye = new THREE.Vector3(0, 1, 0), water = {uniforms: {uSun: {value: eye}}, glsl: "shade", shadeStub: "shade"}
  const geo = new THREE.InstancedBufferGeometry(), filtered = new THREE.InstancedBufferGeometry()
  geo.instanceCount = 9; filtered.instanceCount = 2
  const mat = new THREE.ShaderMaterial({vertexShader: "void main(){gl_Position=vec4(position,1.);}"})
  const mesh = new THREE.Mesh(geo, mat), frames = [], order = [], refreshed = new Set()
  mesh.userData.shadowForm = () => filtered
  scene.add(mesh)
  const renderer = {
    extensions: {has: () => true}, domElement: new EventTarget(),
    getRenderTarget: () => null, setRenderTarget() {}, getClearAlpha: () => 1,
    getClearColor() {}, setClearColor() {}, clear() {},
    getContext: () => ({invalidateFramebuffer: () => order.push("discard depth"), generateMipmap: () => order.push("make mips")}),
    state: {bindTexture() {}, unbindTexture() {}}, properties: {get: () => ({})},
    render(scene, cam) { refreshed.add(cam); order.push("draw"); frames.push([mesh.geometry, mesh.geometry.instanceCount, mesh.layers.mask, mesh.material.defines.CASTS]) },
  }
  const shadow = createShadow({THREE, camera, renderer, water, quality: {name: "phone"}, pace: createPace({phone: true})}, scene)
  try {
    shadow.draw({n: 1}); shadow.draw({n: 1})
    assert.equal(frames.length, 2)
    assert.deepEqual(order, ["draw", "discard depth", "make mips", "draw", "discard depth", "make mips"])
    // A phone may draw every other tick. Both maps must eventually move.
    refreshed.clear()
    for (let n = 3; n <= 13; n += 2) shadow.draw({n})
    for (const map of shadow.maps) assert.ok(refreshed.has(map.cam), "stale map at " + map.half)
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

test("growing a plant list releases only its own buffer, including in the shadow map", () => {
  const live = new Set(), gl = {
    createBuffer() { const b = {}; live.add(b); return b },
    deleteBuffer(b) { assert.ok(live.delete(b)) }, bindBuffer() {}, bufferData() {},
  }
  const attributes = WebGLAttributes(gl, {isWebGL2: true})
  const geometries = WebGLGeometries(gl, attributes, {memory: {geometries: 0}}, {releaseStatesOfGeometry() {}})
  const position = new THREE.Float32BufferAttribute([0, 0, 0], 3), index = new THREE.Uint16BufferAttribute([0], 1)
  const lists = [1024, 128].map(room => {
    const g = new THREE.InstancedBufferGeometry().setAttribute("position", position).setIndex(index)
    const list = {g}
    growPlants(THREE, list, room)
    return list
  })
  const upload = ({g}) => { geometries.get(null, g); geometries.update(g); attributes.update(g.index, gl.ELEMENT_ARRAY_BUFFER) }
  lists.forEach(upload)
  assert.equal(live.size, 4)
  for (const list of lists) {
    const old = attributes.get(list.buffer).buffer
    list.buffer.array[0] = 7
    growPlants(THREE, list, list.room * 2)
    assert.equal(live.has(old), false)
    assert.equal(list.buffer.array[0], 7)
    assert.equal(live.size, 3)
    upload(list)
    assert.equal(live.size, 4)
  }
  for (const list of lists) list.g.dispose()
  assert.equal(live.size, 0)
})
