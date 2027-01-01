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
  const all = new Set(), things = []; scene.traverse(o => { if (!o.material) return; const own = [o.material].flat(); if (own.some(m => !all.has(m))) things.push(o); for (const m of own) all.add(m) })
  for (const o of things) { yield "a shader"; const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile({traverse: f => f(o), traverseVisible() {}}, eye, scene); renderer.setRenderTarget(was) }
  const waits = () => [...all].some(m => { const p = renderer.properties.get(m).currentProgram; return p && !p.isReady() })
  yield "asked for shaders"; for (let n = 0; n < 600 && waits(); n++) yield false
}

/** A list of numbers for push and length, in place of []. A long [] now and then moves to a larger place, all of it at once; this one never moves. Afterwards: yield* list.array() */
export class Numbers {
  blocks = []; length = 0
  push(...values) { for (let i = 0; i < values.length; i++) { const k = this.length++ & 8191; if (k === 0) this.blocks.push(new Float64Array(8192)); this.blocks[this.blocks.length - 1][k] = values[i] } }
  *array(Kind = Float32Array) { const out = new Kind(this.length); for (let i = 0; i < this.blocks.length; i++) { const at = i * 8192; out.set(at + 8192 > this.length ? this.blocks[i].subarray(0, this.length - at) : this.blocks[i], at); if (i % 8 === 7) yield "a list" } return out }
}
