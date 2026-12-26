import assert from "node:assert/strict"
import {test} from "node:test"
import * as THREE from "three"
import {WebGLAttributes} from "three/src/renderers/webgl/WebGLAttributes.js"
import {geometryUpload, meshUpload, UPLOAD_STRIP} from "../public/sea/mesh-upload.js"
import {createPace} from "../public/sea/pace.js"

const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

function countUploads() {
  const memory = new Map(), bound = new Map(), types = new WeakMap(), writes = []
  const gl = {
    COPY_WRITE_BUFFER: 1, ARRAY_BUFFER: 2, ELEMENT_ARRAY_BUFFER: 3, STATIC_DRAW: 4,
    FLOAT: 5, UNSIGNED_INT: 6, UNSIGNED_SHORT: 7, ELEMENT_ARRAY_BUFFER_BINDING: 8,
    createBuffer() { return {} },
    deleteBuffer(buffer) { memory.delete(buffer) },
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
  return {gl, memory, writes, renderer: {getContext: () => gl}}
}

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
