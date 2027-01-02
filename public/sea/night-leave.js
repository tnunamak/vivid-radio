// How a world gives way to its own outside when she leaves it, over dark water and over bright. Two things that are both half there show each other through: two suns, a roof with the floor in it.
// So never two at once. The outside comes in over the room, which stays solid; when it stands, what is left of the room grows dark and goes, all of it as one picture, without an edge.
const clamp = x => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }

/** gone: seconds since she leaves; late: seconds the outside waits. out: how much of the outside is there, room: how much of the room, light: what is left of the room's light. */
export const leaving = (gone, late = 0) => gone < 0 ? {out: 0, room: 1, light: 1} : {out: ease(.2 + late, 1.4 + late, gone), room: 1 - ease(1.4 + late, 3.0 + late, gone), light: 1 - .72 * ease(.9 + late, 2.3 + late, gone)}

/** She looks back, and the building must stand still. A world draws its eye back on the way out, so that all of the building is in the picture. It never gives that back: then the building would slide and leap in a sea
 *  that stands still. Instead, as soon as its eye is out there, the building simply has its place in the sea, one that does not change any more: the lens swims past it and turns away from it as from everything else, also when a
 *  listener holds the lens. from(eye, gone) before the world reckons its eye: the lens it starts from, which comes to rest. to(eye, seaAt, seaTurn) after it: the eye to draw with; the other two get where the sea's lens truly is, and the
 *  way from there to the eye comes back. Both may be called as often as one likes at the same moment. */
const SETTLE = 5.5, SETTLED = 8.5 // seconds after she leaves: before, the sea's lens is still coming over from the world's own eye, and the building is held before it. If the listener has the lens (eye.userData.free, from the stage) it gets its place sooner
export function createLookBack(THREE) {
  const pose = () => ({p: new THREE.Vector3(), q: new THREE.Quaternion()}), sea = pose(), past = pose(), held = pose(), turn = new THREE.Quaternion(), still = new THREE.Quaternion(), way = new THREE.Vector3(); let at = -1
  const put = (a, p, q) => { a.p.copy(p); a.q.copy(q) }
  return {
    from(eye, gone) {
      put(sea, eye.position, eye.quaternion); const free = eye.userData.free ?? 0, k = 1 - ease(SETTLE - 1.5 * free, SETTLED - 2.5 * free, gone)
      if (at < 0 || gone < at || k === 1) put(held, sea.p, sea.q)
      else if (gone > at && k > 0) { held.p.addScaledVector(way.subVectors(sea.p, past.p), k); turn.copy(past.q).invert().premultiply(sea.q); held.q.premultiply(still.identity().slerp(turn, k)).normalize() }
      put(past, sea.p, sea.q); at = gone; eye.position.copy(held.p); eye.quaternion.copy(held.q); eye.updateMatrixWorld()
    },
    to(eye, seaAt, seaTurn) {
      turn.copy(held.q).invert().premultiply(eye.quaternion).normalize(); eye.position.add(way.subVectors(sea.p, held.p).applyQuaternion(turn)); eye.quaternion.copy(turn).multiply(sea.q).normalize(); eye.updateMatrixWorld()
      seaAt?.copy(sea.p); seaTurn?.copy(sea.q); return way.subVectors(eye.position, sea.p)
    },
  }
}

const AFTER = 100 // the outside goes after everything of the room

/** The triangles of a geometry from the near ones (large z) to the far ones, in place: counted into slices, for a sort would stop the picture. */
function* nearFirst(geometry) {
  const ix = geometry.index.array, at = geometry.attributes.position, p = at.array, step = at.isInterleavedBufferAttribute ? at.data.stride : at.itemSize, from = at.offset ?? 0, start = geometry.drawRange.start, end = Math.min(ix.length, start + geometry.drawRange.count), n = (end - start) / 3 | 0, N = 512, PART = 4000
  const z = new Float32Array(n), count = new Uint32Array(N + 1); let low = Infinity, high = -Infinity
  for (let i = 0, k = start; i < n; i++, k += 3) { const v = z[i] = p[ix[k] * step + from + 2] + p[ix[k + 1] * step + from + 2] + p[ix[k + 2] * step + from + 2]; if (v < low) low = v; if (v > high) high = v; if (i % PART === PART - 1) yield }
  const slice = (N - 1) / Math.max(1e-6, high - low), was = ix.slice(start, start + 3 * n); yield
  for (let i = 0; i < n; i++) count[((high - z[i]) * slice | 0) + 1]++; yield
  for (let i = 0; i < N; i++) count[i + 1] += count[i]
  for (let i = 0; i < n; i++) { const k = start + 3 * count[(high - z[i]) * slice | 0]++; ix[k] = was[3 * i]; ix[k + 1] = was[3 * i + 1]; ix[k + 2] = was[3 * i + 2]; if (i % PART === PART - 1) yield }
  geometry.index.needsUpdate = true
}

/** outside: the things that come in over the room. solid: those of them that hide what is behind them. cleared: false when something stands both in the room and outside, and has to keep its depth; then `order` says where the room ends.
 *  The veil is small: a world can join it with another material of its own (night-join.js), then it is no shader more. like: that one. */
export function createLeave(THREE, scene, {outside = [], solid = outside, cleared = true, order = AFTER - 1, like = {}} = {}) {
  const light = new THREE.Color(1, 1, 1)
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "void main(){gl_FragColor=vec4(0.);}", side: like.side ?? THREE.FrontSide, toneMapped: like.toneMapped ?? false, transparent: cleared, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.ConstantColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ConstantAlphaFactor, blendColor: light, blendAlpha: 1}))
  veil.frustumCulled = veil.visible = false; veil.renderOrder = order; scene.add(veil)
  if (cleared) veil.onAfterRender = renderer => { renderer.state.buffers.depth.setMask(true); renderer.clearDepth() } // what comes now stands before all of the room
  const orders = outside.map(o => o.renderOrder)
  return {
    veil,
    /** Once, before anything of it was drawn: what stands nearer comes first, so that while it comes in it does not show its own back, and nothing has to be drawn twice. She leaves with her eye on the gate, so near is where z is large. A geometry with an order of its own says so: userData.ordered. */
    *prepare() { for (const o of solid) if (!o.isInstancedMesh && o.geometry.index && !o.geometry.userData.ordered) { yield* nearFirst(o.geometry); yield } },
    /** The same in one go, for an outside of a few thousand triangles. */
    ready() { for (const _ of this.prepare()); },
    /** room, light: what is left of the room and of its light. Only while the room goes or comes; else off(). */
    on(room, light_ = 1) {
      veil.visible = true; light.setScalar(room * light_); veil.material.blendColor.copy(light); veil.material.blendAlpha = room
      outside.forEach((o, i) => { o.renderOrder = AFTER + 1 + orders[i]; for (const m of [o.material].flat()) m.transparent = true })
      for (const o of solid) for (const m of [o.material].flat()) m.depthWrite = true
    },
    off() { if (!veil.visible) return; veil.visible = false; outside.forEach((o, i) => { o.renderOrder = orders[i] }) },
    dispose() { veil.geometry.dispose(); veil.material.dispose() },
  }
}
