import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {WebGLAttributes} from "three/src/renderers/webgl/WebGLAttributes.js"
import {WebGLGeometries} from "three/src/renderers/webgl/WebGLGeometries.js"
import {growPlants} from "../public/sea/garden-forms.js"
import {carve, rockShadows} from "../public/sea/garden-worlds.js"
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

test("reef blocks enclose every settled triangle and the light keeps its original triangle order", () => {
  const shape = {ext: [4, 4, 4], f: (x, y, z) => Math.hypot(x, y, z) - 4}
  const job = carve(shape, .16, {}); let result
  do result = job.next(); while (!result.done)
  const {position, index, lightBlocks} = result.value, {runs, radius} = lightBlocks
  let first = 0
  for (let part = 0; part < runs.length; part += 4) {
    const [end, x, y, z] = runs.subarray(part, part + 4)
    for (let i = first; i < end; i++) {
      const p = index[i] * 3
      assert.ok(Math.hypot(position[p] - x, position[p + 1] - y, position[p + 2] - z) <= radius, "a block encloses its vertices after settling")
    }
    first = end
  }
  assert.equal(first, index.length)
  const source = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(position, 3)).setIndex(new THREE.BufferAttribute(index, 1))
  source.userData.lightBlocks = lightBlocks
  const select = rockShadows(THREE, {at: [0, 0, 0], turn: [0, 0, 0, 1], shown: 1, R: 4})
  const near = (p, r) => Math.abs(p.x + 4) <= r + .5, trace = select(source, .06, near)
  assert.equal(trace.getAttribute("position"), source.getAttribute("position"))
  assert.ok(trace.drawRange.count > 0 && trace.drawRange.count < index.length)
  assert.equal(select(source, .06, near), trace)
  const used = trace.index.array.slice(0, trace.drawRange.count); let i = 0
  for (let j = 0; j < index.length && i < used.length; j += 3) if (index[j] === used[i] && index[j + 1] === used[i + 1] && index[j + 2] === used[i + 2]) i += 3
  assert.equal(i, used.length)
  assert.equal(select(source, .06, () => false).drawRange.count, 0)
  assert.equal(select(source, .06, () => true), source)
  source.dispose()
})
