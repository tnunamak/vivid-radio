// The kit pours large resources a strip at a time. Static meshes can do the
// same, then hand Three buffers that already contain their final data.
export const UPLOAD_STRIP = 1 << 17

export function bindUploadTexture(renderer, target, texture) {
  const gl = renderer.getContext()
  renderer.state.bindTexture(target, texture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
}

/** A picture with its own depth gets another size, and the depth the same size at once. three.js would do that only when the picture is next drawn into:
 *  whoever reads the depth before that makes it at the old size, for good, and WebGL draws nothing into a picture whose parts differ in size. */
export function sizePicture(target, w, h) {
  if (target.width === w && target.height === h) return
  target.setSize(w, h); target.depthTexture.dispose(); Object.assign(target.depthTexture.image, {width: w, height: h})
}

/** A list that is laid out anew for every picture, four numbers to a place, mostly with what stood there before. lay writes one place,
 *  send gives the card the first n places, and only if one of them changed. A change that three.js has not sent yet, because nobody saw the mesh, keeps waiting. */
export function lay(list, i, x, y, z, w) {
  const d = list.array, a = d[i], b = d[i + 1], c = d[i + 2], e = d[i + 3]; d[i] = x; d[i + 1] = y; d[i + 2] = z; d[i + 3] = w
  if (d[i] !== a || d[i + 1] !== b || d[i + 2] !== c || d[i + 3] !== e) list.changed = true
}
export function send(list, n) {
  if (!list.changed) return
  const waits = list.updateRanges.reduce((most, r) => Math.max(most, r.start + r.count), 0)
  list.changed = false; list.clearUpdateRanges(); list.addUpdateRange(0, Math.max(waits, n * 4)); list.needsUpdate = true
}

export function meshUpload({THREE, renderer, pace}, source) {
  const gl = renderer.getContext(), target = gl.COPY_WRITE_BUFFER
  const attributes = []
  let next = 0, at = 0
  return {
    attributes,
    get ready() { return next === source.length },
    // The caller publishes the mesh only after all of its attributes are ready.
    // A part of the source may still be under construction while the rest is sent.
    draw(end = source.length, immediate = false) {
      try {
        while (next < end) {
          const {array, itemSize, count, normalized} = source[next], width = array.BYTES_PER_ELEMENT
          const n = Math.min(UPLOAD_STRIP, array.byteLength - at)
          const size = immediate ? n : pace.claimUpload(n, width)
          if (n && !size) return
          let attribute = attributes[next]
          if (!attribute) {
            const type = array instanceof Float32Array ? gl.FLOAT : array instanceof Uint32Array ? gl.UNSIGNED_INT : array instanceof Uint16Array ? gl.UNSIGNED_SHORT : null
            if (type === null) throw Error("A static mesh upload expects float vertices or unsigned indices")
            const buffer = gl.createBuffer()
            try {
              if (type !== gl.FLOAT) {
                // The first binding sets the WebGL buffer type. Preserve the
                // active vertex array's element binding after typing this buffer.
                const previous = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)
                try { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer) }
                finally { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, previous) }
              }
              gl.bindBuffer(target, buffer); gl.bufferData(target, array.byteLength, gl.STATIC_DRAW)
              attribute = new THREE.GLBufferAttribute(buffer, type, itemSize, width, count)
              attribute.array = array; attribute.normalized = normalized
              attributes[next] = attribute
            } catch (error) {
              gl.deleteBuffer(buffer)
              throw error
            }
          } else gl.bindBuffer(target, attribute.buffer)
          if (size) gl.bufferSubData(target, at, array, at / width, size / width)
          at += size
          if (at === array.byteLength) { next++; at = 0 }
        }
      } finally { gl.bindBuffer(target, null) }
    },
    // A cancelled mesh might never have been seen by Three's attribute cache.
    dispose() { for (const attribute of attributes) gl.deleteBuffer(attribute.buffer); attributes.length = 0 },
  }
}

// Fill an existing indexed geometry without changing its draw range or publishing
// any partially filled attributes. The index and position can go first.
export function geometryUpload(ctx, geometry, indices = true) {
  const names = Object.keys(geometry.attributes), offset = indices ? 1 : 0
  const source = Object.values(geometry.attributes)
  if (indices) source.unshift(geometry.index)
  const upload = meshUpload(ctx, source)
  geometry.userData.uploading = true
  geometry.addEventListener("dispose", function release() {
    geometry.removeEventListener("dispose", release)
    delete geometry.userData.uploading
    upload.dispose()
  })
  return {
    get ready() { return upload.ready },
    draw(end) {
      if (upload.ready) return
      upload.draw(end)
      if (!upload.ready) return
      if (!geometry.boundingSphere) geometry.computeBoundingSphere()
      if (indices) geometry.setIndex(upload.attributes[0])
      names.forEach((name, i) => geometry.setAttribute(name, upload.attributes[i + offset]))
      delete geometry.userData.uploading
    },
  }
}
