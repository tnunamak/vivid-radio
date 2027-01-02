import {createWarm} from "./warm.js"
// What a far world can use to hand over its making in pieces (night-stage-guest.js): with yield* in function* create. Each gives exactly the numbers that the call in one piece gives.

/** geometry.computeVertexNormals() of three.js, so many triangles at a time. */
export function* normals(THREE, geometry, some = 900) {
  const index = geometry.index, P = geometry.attributes.position, V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), n = V(), m = V(); let N = geometry.attributes.normal
  if (!N) geometry.setAttribute("normal", N = new THREE.BufferAttribute(new Float32Array(P.count * 3), 3)); else for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 0, 0)
  const add = i => { n.fromBufferAttribute(N, i).add(m); N.setXYZ(i, n.x, n.y, n.z) }
  for (let i = 0, count = index ? index.count : P.count; i < count; i += 3) {
    const i0 = index ? index.getX(i) : i, i1 = index ? index.getX(i + 1) : i + 1, i2 = index ? index.getX(i + 2) : i + 2
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); m.subVectors(c, b); a.sub(b); m.cross(a)
    if (index) { add(i0); add(i1); add(i2) } else for (const k of [i0, i1, i2]) N.setXYZ(k, m.x, m.y, m.z)
    if (i % (3 * some) === 3 * (some - 1)) yield "normals"
  }
  for (let i = 0; i < N.count; i++) { n.fromBufferAttribute(N, i).normalize(); N.setXYZ(i, n.x, n.y, n.z); if (i % (4 * some) === 4 * some - 1) yield "normals" }
  N.needsUpdate = true
}

/** Array.from({length: n}, (_, i) => f(i)), so many at a time. f may itself be a function* */
export function* each(n, f, some = 1) {
  const out = []; for (let i = 0; i < n; i++) { const v = f(i); out.push(typeof v?.next === "function" ? yield* v : v); if (i % some === some - 1) yield } return out
}

/** Before a world draws a picture for itself: the shaders for it are built while the sea goes on (renderer.compile, and then a look once a picture), not in the draw, which would wait. */
export function* built(renderer, scene, eye, target) {
  const all = new Set(), things = [], objects = []; scene.traverse(o => { if (!o.material || !o.geometry) return; objects.push(o); const own = [o.material].flat(); if (own.some(m => !all.has(m))) things.push(o); for (const m of own) all.add(m) })
  for (const o of things) { yield "a shader"; const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile({traverse: f => f(o), traverseVisible() {}}, eye, scene); renderer.setRenderTarget(was) }
  const waits = () => [...all].some(m => { const p = renderer.properties.get(m).currentProgram; return p && !p.isReady() })
  yield "asked for shaders"; for (let n = 0; n < 600 && waits(); n++) yield false
  // Some worlds bake a picture before their create() is finished. Warm their invisible
  // version and drain its uploads here, rather than deferring the actual bake.
  const warm = createWarm(renderer), uploads = createUploads(renderer)
  try { for (const o of objects) { uploads.capture(() => warm.draw(o, eye, target)); while (uploads.pending) { yield false; uploads.next() } yield false } }
  finally { uploads.dispose(); warm.dispose() }
}

/** A list of numbers for push and length, in place of []. A long [] now and then moves to a larger place, all of it at once; this one never moves. Afterwards: yield* list.array() */
export class Numbers {
  blocks = []; length = 0
  push(...values) { for (let i = 0; i < values.length; i++) { const k = this.length++ & 8191; if (k === 0) this.blocks.push(new Float64Array(8192)); this.blocks[this.blocks.length - 1][k] = values[i] } }
  *array(Kind = Float32Array) { const out = new Kind(this.length); for (let i = 0; i < this.blocks.length; i++) { const at = i * 8192; out.set(at + 8192 > this.length ? this.blocks[i].subarray(0, this.length - at) : this.blocks[i], at); if (i % 8 === 7) yield "a list" } return out }
}

// The renderer still owns every buffer/texture and its version. While warming an unseen draw,
// let it allocate and remember the resource normally, but queue the data transfer itself.
// Never capture a visible draw: only createWarm's tiny throw-away picture. All queued slices
// have to be drained before any real picture using the resource, including a world's own bake.
export const UPLOAD_LIMIT = 600 * 1024
export function createUploads(renderer) {
  const gl = renderer.getContext(), queue = [], textures = new Set()
  // The paper renderer does not have numerical GL enums or a real buffer binding. The measuring
  // card does have symbolic enum names; the same paths count transfers there.
  const supported = typeof gl.ARRAY_BUFFER === "number" || typeof gl.ARRAY_BUFFER === "string"
  const valid = k => typeof k === "number" || typeof k === "string"
  const unpack = ["UNPACK_ALIGNMENT", "UNPACK_FLIP_Y_WEBGL", "UNPACK_PREMULTIPLY_ALPHA_WEBGL", "UNPACK_COLORSPACE_CONVERSION_WEBGL", "UNPACK_ROW_LENGTH", "UNPACK_SKIP_ROWS", "UNPACK_SKIP_PIXELS", "UNPACK_IMAGE_HEIGHT", "UNPACK_SKIP_IMAGES"].map(k => gl[k]).filter(valid)
  const pixelState = () => unpack.map(k => [k, gl.getParameter(k)])
  const setPixels = p => { for (const [k, v] of p) gl.pixelStorei(k, v) }
  const withTexture = (texture, pixels, f) => {
    const was = gl.getParameter(gl.TEXTURE_BINDING_2D), before = pixelState(), pbo = valid(gl.PIXEL_UNPACK_BUFFER_BINDING) ? gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING) : null
    try { gl.bindTexture(gl.TEXTURE_2D, texture); if (valid(gl.PIXEL_UNPACK_BUFFER)) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); setPixels(pixels); f() }
    finally { setPixels(before); if (valid(gl.PIXEL_UNPACK_BUFFER)) gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, pbo); gl.bindTexture(gl.TEXTURE_2D, was) }
  }
  const binding = target => target === gl.ARRAY_BUFFER ? gl.ARRAY_BUFFER_BINDING : target === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : null
  const buffer = (handle, at, array, from, count) => {
    if (!count) return
    const word = array.BYTES_PER_ELEMENT, max = Math.max(1, Math.floor(UPLOAD_LIMIT / word)); let sent = 0
    queue.push(() => {
      const n = Math.min(count - sent, max), was = gl.getParameter(gl.COPY_WRITE_BUFFER_BINDING)
      try { gl.bindBuffer(gl.COPY_WRITE_BUFFER, handle); gl.bufferSubData(gl.COPY_WRITE_BUFFER, at + sent * word, array, from + sent, n) }
      finally { gl.bindBuffer(gl.COPY_WRITE_BUFFER, was) }
      sent += n; return sent === count
    })
  }
  const rows = (handle, pixels, a, typed) => {
    const [target, level, x, y] = a, image = a[typed ? 8 : 6], width = typed ? a[4] : image.width, height = typed ? a[5] : image.height
    const offset = typed ? (a[9] ?? 0) : 0, rowBytes = typed ? (image.byteLength - offset * image.BYTES_PER_ELEMENT) / height : width * 4
    // We only split contiguous 2D rows; leave other overloads to Three. No claim about PBOs,
    // compressed, cube or 3D textures. All seven named worlds use ordinary buffers and 2D canvases.
    if (!width || !height || !Number.isInteger(rowBytes) || rowBytes > UPLOAD_LIMIT || (typed && rowBytes % image.BYTES_PER_ELEMENT)) return false
    const per = Math.max(1, Math.floor(UPLOAD_LIMIT / rowBytes)), flip = !typed && pixels.some(([k,v]) => k === gl.UNPACK_FLIP_Y_WEBGL && (v === true || v === 1))
    let sent = 0; textures.add(handle)
    queue.push(() => {
      const n = Math.min(per, height - sent)
      withTexture(handle, pixels, () => {
        if (typed) {
          const count = rowBytes / image.BYTES_PER_ELEMENT, part = image.subarray(offset + sent * count, offset + (sent + n) * count)
          gl.texSubImage2D(target, level, x, y + sent, width, n, a[6], a[7], part)
        } else {
          // 1:1 canvas copy on the same colour space, preserving the original WebGL unpack
          // flip and premultiply rules: no CPU conversion to another format.
          const tile = document.createElement("canvas"); tile.width = width; tile.height = n
          const space = image.getContext("2d")?.getContextAttributes?.()?.colorSpace; const ctx = tile.getContext("2d", space ? {colorSpace: space} : undefined); ctx.globalCompositeOperation = "copy"; ctx.imageSmoothingEnabled = false
          ctx.drawImage(image, 0, sent, width, n, 0, 0, width, n)
          gl.texSubImage2D(target, level, x, y + (flip ? height - sent - n : sent), a[4], a[5], tile)
        }
      })
      sent += n; return sent === height
    }); return true
  }
  let disposed = false
  const lost = () => typeof gl.isContextLost === "function" && gl.isContextLost() === true
  return {
    get pending() { return queue.length > 0 },
    capture(f) {
      if (disposed || lost()) throw Error("World upload stopped: graphics context lost or disposed")
      if (!supported) return f()
      let installing = true; const original = {}, saved = {}, hook = (name, fn) => {
        saved[name] = Object.getOwnPropertyDescriptor(gl, name); original[name] = gl[name]
        Object.defineProperty(gl, name, {configurable: true, writable: true, value: fn})
      }, callOriginal = (name, a) => original[name].apply(gl, a)
      try {
        hook("bufferData", (...a) => {
          const [target, data, usage] = a, key = binding(target)
          if (!key || !ArrayBuffer.isView(data) || !data.BYTES_PER_ELEMENT || a.length !== 3) return callOriginal("bufferData", a)
          const handle = gl.getParameter(key); if (handle == null) return callOriginal("bufferData", a)
          callOriginal("bufferData", [target, data.byteLength, usage]); buffer(handle, 0, data, 0, data.length)
        })
        hook("bufferSubData", (...a) => {
          const [target, at, data, from = 0, length = 0] = a, key = binding(target)
          if (!key || !ArrayBuffer.isView(data) || !data.BYTES_PER_ELEMENT) return callOriginal("bufferSubData", a)
          const handle = gl.getParameter(key); if (handle == null) return callOriginal("bufferSubData", a)
          buffer(handle, at, data, from, length || data.length - from)
        })
        hook("texSubImage2D", (...a) => {
          if (a[0] !== gl.TEXTURE_2D) return callOriginal("texSubImage2D", a)
          const typed = a.length >= 9 && ArrayBuffer.isView(a[8]) && a[8].BYTES_PER_ELEMENT, canvas = a.length === 7 && a[6]?.getContext && typeof document !== "undefined"
          const handle = gl.getParameter(gl.TEXTURE_BINDING_2D), pixels = pixelState()
          if ((!typed && !canvas) || handle == null || pixels.some(([k,v]) => [gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_ROWS,gl.UNPACK_SKIP_PIXELS].includes(k) && typeof v === "number" && v !== 0 && typeof k === "number") || !rows(handle, pixels, a, typed)) return callOriginal("texSubImage2D", a)
        })
        hook("generateMipmap", (...a) => {
          const handle = gl.getParameter(gl.TEXTURE_BINDING_2D)
          if (a[0] !== gl.TEXTURE_2D || !textures.has(handle)) return callOriginal("generateMipmap", a)
          const pixels = pixelState(); queue.push(() => { withTexture(handle, pixels, () => gl.generateMipmap(...a)); return true })
        })
        installing = false; return f()
      } catch (error) { if (!installing) throw error /* a non-extensible GL object falls back to the old warm draw */ }
      finally {
        for (const name in saved) { const desc = saved[name]; if (desc) Object.defineProperty(gl, name, desc); else delete gl[name] }
      }
      return f()
    },
    next() {
      if (disposed || lost()) { queue.length = 0; textures.clear(); throw Error("World upload stopped: graphics context lost or disposed") }
      if (queue[0]?.()) queue.shift()
      if (!queue.length) textures.clear()
    },
    dispose() { disposed = true; queue.length = 0; textures.clear() },
  }
}
