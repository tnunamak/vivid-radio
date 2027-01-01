import assert from "node:assert/strict"
import {registerHooks} from "node:module"
import {test} from "node:test"
import * as THREE from "three"
import {WebGLAttributes} from "three/src/renderers/webgl/WebGLAttributes.js"
import {geometryUpload, lay, meshUpload, send, UPLOAD_STRIP} from "../public/sea/gpu-upload.js"
import {createPace} from "../public/sea/pace.js"
import {createSkin} from "../public/sea/garden-skin.js"

const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

function countUploads() {
  const memory = new Map(), bound = new Map(), types = new WeakMap(), writes = [], deleted = []
  const gl = {
    COPY_WRITE_BUFFER: 1, ARRAY_BUFFER: 2, ELEMENT_ARRAY_BUFFER: 3, STATIC_DRAW: 4,
    FLOAT: 5, UNSIGNED_INT: 6, UNSIGNED_SHORT: 7, ELEMENT_ARRAY_BUFFER_BINDING: 8,
    createBuffer() { return {} },
    deleteBuffer(buffer) { deleted.push(buffer); memory.delete(buffer) },
    getParameter(key) { assert.equal(key, gl.ELEMENT_ARRAY_BUFFER_BINDING); return bound.get(gl.ELEMENT_ARRAY_BUFFER) ?? null },
    bindBuffer(target, buffer) {
      if (buffer) {
        const type = types.get(buffer) ?? (target === gl.ELEMENT_ARRAY_BUFFER ? "index" : "other")
        if (target !== gl.COPY_WRITE_BUFFER) assert.equal(type, target === gl.ELEMENT_ARRAY_BUFFER ? "index" : "other")
        types.set(buffer, type)
      }
      bound.set(target, buffer)
    },
    bufferData(target, source) {
      memory.set(bound.get(target), typeof source === "number" ? Buffer.alloc(source) : Buffer.from(bytes(source)))
      if (typeof source !== "number") writes.push(source.byteLength)
    },
    bufferSubData(target, at, source, offset, length) {
      assert.equal(target, gl.COPY_WRITE_BUFFER)
      const part = bytes(source.subarray(offset, offset + length))
      part.copy(memory.get(bound.get(target)), at)
      writes.push(part.length)
    },
  }
  return {gl, memory, writes, deleted, renderer: {getContext: () => gl}}
}

test("room flowers can warm during upload and first draw with the walls and both outlines", async () => {
  const hooks = registerHooks({resolve: (name, from, next) => next(name === "/vendor/three-160.module.js" ? "three" : name, from)})
  let createRooms
  try { ({createRooms} = await import("../public/sea/geometry-rooms.js")) }
  finally { hooks.deregister() }
  const {renderer, writes, memory} = countUploads(), pace = createPace({phone: true})
  const jobs = new Map()
  const ctx = {THREE, renderer, pace, patient: true, random: () => .5,
    quality: {detail: .65}, water: {glsl: "", uniforms: {}}, make: (name, args, done) => jobs.set(name, done)}
  const source = {pos: new Float32Array(90000), nor: new Float32Array(90000),
    info: new Float32Array(90000), uv: new Float32Array(45000),
    index: new Uint32Array([0, 1, 2, 2, 1, 3]), thin: new Uint32Array([0, 1, 3])}
  const rooms = createRooms(ctx)
  const [wall, flowers, distantWall] = rooms.object.children
  try {
    rooms.far(false)
    assert.equal(wall.visible, true)
    assert.equal(flowers.visible, true, "the opening can discover the flower shader beside the stone shader")
    assert.equal(wall.geometry.drawRange.count, 0)
    assert.equal(flowers.geometry.drawRange.count, 0, "nothing draws ahead of the walls")
    jobs.get("walls")(source)
    pace.beginUploads(); rooms.draw()
    assert.equal(writes.reduce((sum, n) => sum + n, 0), pace.uploadBytes)
    assert.equal(wall.geometry.drawRange.count, 0)
    assert.equal(flowers.geometry.drawRange.count, 0)
    flowers.layers.mask = flowers.children[0].layers.mask = 0
    for (let i = 0; i < 8 && !wall.geometry.index; i++) { pace.beginUploads(); rooms.draw() }
    assert.ok(wall.geometry.index, "the walls have uploaded while the flower shaders warm")
    rooms.far(false)
    assert.equal(wall.geometry.drawRange.count, 0, "the walls wait for the flowers")
    flowers.layers.mask = 1; rooms.far(false)
    assert.equal(wall.geometry.drawRange.count, 0, "the flowers' depth pass also needs to be ready")
    flowers.children[0].layers.mask = 1; rooms.far(false)
    assert.equal(wall.geometry.drawRange.count, 6)
    assert.equal(flowers.geometry.drawRange.count, Infinity, "the same draw publishes the petals")
    // The opening releases the two details of the walls at different times. A room on show never goes away over that.
    for (const [far, wanted, other, count] of [[true, distantWall, wall, 6], [false, wall, distantWall, 3]]) for (const part of [wanted, wanted.children[0]]) {
      part.layers.mask = 0; rooms.far(far)
      assert.deepEqual([wanted.visible, other.visible, other.geometry.drawRange.count], [false, true, count], "the other detail stands in")
      assert.equal(flowers.geometry.drawRange.count, Infinity, "with its petals")
      part.layers.mask = 1; rooms.far(far)
      assert.deepEqual([wanted.visible, other.visible], [true, false], "until the wanted one may draw")
    }
    wall.layers.mask = distantWall.layers.mask = 0; rooms.far(true)
    assert.equal(distantWall.visible, true)
    assert.equal(flowers.geometry.drawRange.count, 0, "the flowers wait for the stone on a later approach")
    wall.layers.mask = 1; distantWall.layers.mask = 0; rooms.far(true, false)
    assert.deepEqual([wall.visible, distantWall.visible, distantWall.userData.casting], [false, false, true], "out of sight it only throws its shadow")
    distantWall.layers.mask = 1; rooms.far(true)
    assert.equal(distantWall.geometry.drawRange.count, 3)
    assert.equal(flowers.geometry.drawRange.count, Infinity)
  } finally {
    rooms.dispose()
  }
  assert.equal(memory.size, 0)

  const opening = createRooms(ctx)
  const [, openingFlowers, openingWall] = opening.object.children
  try {
    jobs.get("walls")(source)
    writes.length = 0; pace.beginUploads(false)
    opening.draw(true); opening.far(true)
    assert.equal(openingWall.geometry.index.isBufferAttribute, true)
    assert.equal(openingWall.geometry.drawRange.count, 3)
    assert.equal(openingFlowers.geometry.drawRange.count, Infinity)
    assert.deepEqual(writes, [], "a room already in view uses the normal Three upload")
  } finally {
    opening.dispose()
  }
})

test("preparing static meshes shares a frame budget and sends nothing on first draw", () => {
  const {gl, memory, writes, renderer} = countUploads(), pace = createPace({phone: true})
  const vertices = new THREE.BufferAttribute(new Float32Array(125001).fill(.75), 3)
  const indices = new THREE.BufferAttribute(new Uint32Array(50001).fill(6), 1)
  const plant = new THREE.BufferAttribute(new Float32Array(49998).fill(.25), 3)
  const rock = meshUpload({THREE, pace, renderer}, [vertices, indices])
  const other = meshUpload({THREE, pace, renderer}, [plant])
  const element = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, element)

  rock.draw(1); other.draw()
  assert.equal(writes.reduce((a, b) => a + b, 0), pace.uploadBytes)
  assert.equal(rock.ready, false)
  assert.equal(other.ready, false)
  pace.beginUploads()
  writes.length = 0
  rock.draw(1); other.draw()
  assert.equal(rock.attributes.length, 1)
  assert.equal(rock.ready, false)
  assert.ok(writes.reduce((a, b) => a + b, 0) <= pace.uploadBytes)
  assert.equal(other.ready, false)
  pace.beginUploads()
  writes.length = 0
  rock.draw(); other.draw()
  assert.ok(writes.every(n => n <= UPLOAD_STRIP))
  assert.ok(rock.ready && other.ready)
  assert.deepEqual(memory.get(rock.attributes[0].buffer), bytes(vertices.array))
  assert.deepEqual(memory.get(rock.attributes[1].buffer), bytes(indices.array))
  assert.deepEqual(memory.get(other.attributes[0].buffer), bytes(plant.array))
  assert.equal(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), element)

  writes.length = 0
  const three = WebGLAttributes(gl, {isWebGL2: true})
  three.update(rock.attributes[0], gl.ARRAY_BUFFER)
  three.update(rock.attributes[1], gl.ELEMENT_ARRAY_BUFFER)
  assert.equal(three.get(rock.attributes[1]).type, gl.UNSIGNED_INT)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, three.get(rock.attributes[1]).buffer)
  assert.deepEqual(writes, [])
  three.remove(rock.attributes[0]); three.remove(rock.attributes[1])
  rock.dispose(); other.dispose()
  assert.equal(memory.size, 0)
})

test("a cancelled upload releases buffers that Three never drew", () => {
  const {renderer, memory} = countUploads()
  const pace = createPace(), a = new THREE.BufferAttribute(new Float32Array(180000), 3)
  const upload = meshUpload({THREE, pace, renderer}, [a])
  upload.draw()
  assert.equal(upload.ready, false)
  assert.equal(memory.size, 1)
  upload.dispose()
  assert.equal(memory.size, 0)
})

test("a failed buffer allocation releases its handle and retries with storage", () => {
  const {gl, renderer, memory, deleted} = countUploads(), pace = createPace()
  const source = new THREE.BufferAttribute(new Float32Array([1, 2, 3]), 3)
  const upload = meshUpload({THREE, renderer, pace}, [source])
  const bufferData = gl.bufferData, failure = Error("buffer storage failed")
  gl.bufferData = () => { gl.bufferData = bufferData; throw failure }
  assert.throws(() => upload.draw(), error => error === failure)
  assert.equal(upload.attributes.length, 0)
  assert.equal(deleted.length, 1)
  pace.beginUploads(); upload.draw()
  const {buffer} = upload.attributes[0]
  assert.notEqual(buffer, deleted[0])
  assert.deepEqual(memory.get(buffer), bytes(source.array))
  assert.equal(upload.ready, true)
  upload.dispose()
})

test("typing an index restores the element binding even when binding throws", () => {
  const {gl, renderer, deleted} = countUploads(), pace = createPace()
  const previous = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, previous)
  const upload = meshUpload({THREE, renderer, pace}, [new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1)])
  const bindBuffer = gl.bindBuffer, failure = Error("index binding failed")
  gl.bindBuffer = (target, buffer) => {
    bindBuffer(target, buffer)
    if (target === gl.ELEMENT_ARRAY_BUFFER) { gl.bindBuffer = bindBuffer; throw failure }
  }
  assert.throws(() => upload.draw(), error => error === failure)
  assert.equal(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), previous)
  assert.equal(upload.attributes.length, 0)
  assert.equal(deleted.length, 1)
  assert.notEqual(deleted[0], previous)
  pace.beginUploads(); upload.draw()
  assert.equal(upload.ready, true)
  assert.equal(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING), previous)
  upload.dispose()
})

test("a mesh keeps its original draw range and stays pending until its shading is ready", () => {
  const {renderer, memory} = countUploads(), pace = createPace()
  const shape = new THREE.PlaneGeometry(1, 1, 110, 110), {index} = shape
  const position = shape.getAttribute("position"), normal = shape.getAttribute("normal")
  shape.setDrawRange(15, 300)
  const upload = geometryUpload({THREE, renderer, pace}, shape)
  upload.draw(2)
  assert.equal(shape.userData.uploading, true)
  assert.equal(shape.getAttribute("position"), position)
  assert.equal(shape.index, index)
  assert.equal(memory.size, 2)
  normal.array.fill(.5)
  pace.beginUploads()
  upload.draw()
  assert.equal(shape.userData.uploading, undefined)
  assert.equal(shape.getAttribute("position").isGLBufferAttribute, true)
  assert.equal(shape.index.isGLBufferAttribute, true)
  assert.deepEqual(shape.drawRange, {start: 15, count: 300})
  assert.deepEqual(memory.get(shape.getAttribute("normal").buffer), bytes(normal.array))
  shape.dispose()
  assert.equal(memory.size, 0)
})

test("the garden retries failed texture setup and publishes all skin layers and mips together", () => {
  const block = Uint8Array.from({length: 256 * 256 * 4 * 4}, (_, i) => i % 251)
  const packed = new Uint8Array(block.length), writes = [], resident = {}
  let mips = 0, allocated = 0
  const handles = [], deleted = [], gl = {
    TEXTURE_2D_ARRAY: 1, RGBA8: 2, RGBA: 3, UNSIGNED_BYTE: 4,
    createTexture() { const handle = {}; handles.push(handle); return handle },
    deleteTexture: handle => deleted.push(handle),
    pixelStorei() {}, bindBuffer() {}, texParameteri() {}, getExtension: () => null,
    texStorage3D(target, levels, format, w, h, layers) {
      assert.deepEqual([levels, w, h, layers], [9, 256, 256, 4]); allocated++
    },
    texSubImage3D(target, level, x, y, layer, w, h, depth, format, type, data, offset) {
      assert.deepEqual([level, x, w, depth], [0, 0, 256, 1])
      assert.equal(offset, (256 * layer + y) * 1024)
      assert.ok(y + h <= 256)
      const n = w * h * 4
      packed.set(data.subarray(offset, offset + n), offset)
      writes.push(n)
    },
    generateMipmap() { mips++ },
  }
  const renderer = {getContext: () => gl, properties: {get: () => resident},
    state: {bindTexture() {}, unbindTexture() {}}}
  const pace = createPace(), make = (name, args, done) => done(block)
  const skin = createSkin({THREE, renderer, pace, make, patient: true})
  for (const method of ["texStorage3D", "texParameteri"]) {
    const setup = gl[method], failure = Error("texture setup failed")
    gl[method] = () => { gl[method] = setup; throw failure }
    pace.beginUploads()
    assert.throws(() => skin.draw(), error => error === failure)
    assert.deepEqual(deleted, handles)
    assert.equal(resident.__webglTexture, undefined)
    assert.equal(writes.length, 0)
  }
  for (let frame = 0; frame < 4; frame++) {
    const before = writes.length
    pace.beginUploads(); skin.draw()
    assert.ok(writes.slice(before).reduce((sum, n) => sum + n, 0) <= pace.uploadBytes)
    if (frame < 3) { assert.equal(resident.__webglTexture, undefined); assert.equal(mips, 0) }
  }
  assert.ok(writes.every(n => n <= UPLOAD_STRIP))
  assert.deepEqual(packed, block)
  assert.equal(allocated, 2)
  assert.equal(mips, 1)
  assert.equal(handles.length, 3)
  assert.equal(resident.__webglTexture, handles[2])
  skin.dispose()
  assert.deepEqual(deleted, handles)
})

test("a list laid out again is sent only when a number in it changed, and a change that nobody saw yet still arrives", () => {
  const sent = [], card = new Float32Array(64), gl = {ARRAY_BUFFER: 1, FLOAT: 2, createBuffer: () => ({}), bindBuffer() {},
    bufferData(_, a) { card.set(a) }, bufferSubData(_, at, a, from, n) { card.set(a.subarray(from, from + n), at / 4); sent.push(n) }}
  const attributes = new WebGLAttributes(gl, {isWebGL2: true}), list = new THREE.InstancedBufferAttribute(new Float32Array(64), 4)
  const write = (...places) => { places.forEach((x, i) => lay(list, i * 4, x, .1, 2, 3)); send(list, places.length) }
  const picture = (...places) => { write(...places); attributes.update(list, gl.ARRAY_BUFFER); places.forEach((x, i) => assert.equal(card[i * 4], x)) }
  picture(5, 6, 7); sent.length = 0
  picture(5, 6, 7); picture(5, 6)
  assert.deepEqual(sent, [], "the same numbers were sent again")
  picture(5, 6, 8); assert.deepEqual(sent, [12])
  write(5, 9, 10, 11) // laid out, and the mesh is not drawn
  write(4) // fewer, and again not drawn
  picture(4, 9, 10, 11) // .1 is no number of a Float32Array: it must not count as new each time
  assert.deepEqual(sent, [12, 16])
})
