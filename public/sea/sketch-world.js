// What the page tells the first drawing (sketch.js) about the sea that is being built behind it.
//
// Three things: at the first step where the lens looks, in what light, and the shapes of all that stands near; with every picture where the
// lens and the jellyfish are, for as long as lines lie over them; and when a thing has come into the picture, so that its lines may go.
const REACH = 75, HEAVY = 170000, MOST = 420000, LAST = 25000, TRAILS = 40
const epoch = ms => (performance.timeOrigin + ms) / 1000

/** The sketch of this page, if there is one and it can draw. Every call does nothing without it. */
export function createSketchLink({dawn, sketch, reduced = false}) {
  if (!dawn || !sketch) return null
  const canvas = dawn.querySelector?.("canvas"); if (!canvas) return null
  const tell = (word, more, hand) => sketch.postMessage({word, more}, hand ?? [])
  let world = null, lead = null, flesh = null, opened = -1, closed = false, looked = 0, pictures = 0, ids = 0, bare = false; const told = new Map() // told: thing -> {id, stands}
  const gone = () => { sketch.terminate?.(); removeEventListener("resize", fit); dawn.remove(); link.gone = true; world = null }
  const fit = () => { const [w, h] = sizeOf(innerWidth, innerHeight, devicePixelRatio); tell("size", [w, h]) }
  addEventListener("resize", fit); sketch.onerror = () => { link.failed = true }
  const heard = sketch.onmessage; sketch.onmessage = e => { heard?.(e); if (e.data === "bare" || e.data === "busy") { bare = e.data === "bare"; canvas.style.visibility = bare ? "hidden" : "" } }

  const numbers = m => Float32Array.from(m.elements)
  const lensOf = () => { const c = world.camera; c.updateMatrixWorld(); return {view: numbers(c.matrixWorldInverse), lens: [c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]]} }
  const poseOf = strands => { // the live bell and all that trails, in the space of the lens
    const camera = lensOf(), v = camera.view, m = flesh.uTurn.value.elements, P = world.frame.lead.position, turn = new Float32Array(9)
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) turn[c * 3 + r] = v[r] * m[c * 3] + v[4 + r] * m[c * 3 + 1] + v[8 + r] * m[c * 3 + 2]
    const profile = flesh.uProfile.value.image.data, pose = {camera, turn, hub: [0, 1, 2].map(r => v[r] * P.x + v[4 + r] * P.y + v[8 + r] * P.z + v[12 + r]), profile: profile.slice(0, profile.length * 2 / 3)}
    if (strands) { const {data, width} = flesh.uStrands.value.image, base = flesh.uStrandBase.value, chains = Math.min(TRAILS, data.length / width / 8), nodes = pose.nodes = new Float32Array(TRAILS * width * 3), bx = base.x - P.x, by = base.y - P.y, bz = base.z - P.z
      for (let c = 0; c < chains; c++) for (let i = 0; i < width; i++) { const q = (c * 2 * width + i) * 4, o = (c * width + i) * 3, x = data[q] + bx, y = data[q + 1] + by, z = data[q + 2] + bz; for (let r = 0; r < 3; r++) nodes[o + r] = v[r] * x + v[4 + r] * y + v[8 + r] * z } }
    return pose
  }
  const lookOf = () => { const u = world.water.uniforms, rows = u.uTable.value, q = world.camera.quaternion, list = v => [v.x, v.y, v.z], COUNT = rows.length / 4, at = {deep: 0, mid: 1, bright: 2, nightDeep: 3, nightMid: 4, nightBright: 5, moon: 7, beam: 12, far: 14}
    return {share: u.uShare.value[0].toArray(), dark: world.water.dark ?? 0, sun: list(u.uSun.value), life: u.uLife.value, turn: [q.x, q.y, q.z, q.w], table: [0, 1, 2, 3].map(m => Object.fromEntries(Object.entries(at).map(([name, r]) => [name, list(rows[m * COUNT + r])])))} }

  // What stands near and has its shape on the page. Whatever a shader bends far from where its corners are has corners of another kind (iAt, seat).
  const sighted = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true }
  const things = () => { const P = world.frame.lead.position, at = P.clone(), found = []; let left = MOST
    const each = o => { if (o === lead) return; for (const c of o.children) each(c); if (!o.isMesh || told.has(o)) return
      const g = o.geometry, places = g.attributes.position, count = (g.index?.count ?? places?.count ?? 0) / 3; if (!places?.array?.length || places.isInterleavedBufferAttribute || count < 40 || count > HEAVY || g.isInstancedBufferGeometry || g.userData.uploading || !sighted(o)) return
      if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere; if (!s || !(s.radius < 400)) return
      const away = at.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(P) - s.radius; if (away < REACH) found.push({o, away, count: count * (o.isInstancedMesh ? o.count : 1)}) }
    each(world.scene); return found.sort((a, b) => a.away - b.away).filter(f => (left -= f.count) > 0) }
  const show = () => { const found = things(); if (!found.length) return; const camera = lensOf(), hand = []
    const list = found.map(({o}) => { const g = o.geometry, id = ++ids, p = g.attributes.position.array.slice(), i = g.index?.array.slice() ?? null, each = o.isInstancedMesh ? o.instanceMatrix.array.slice(0, o.count * 16) : null; for (const a of [p, i, each]) if (a) hand.push(a.buffer); told.set(o, {id, stands: false}); return {id, p, i, m: numbers(o.matrixWorld), each} })
    tell("things", {camera, view: camera.view, lens: numbers(world.camera.projectionMatrix), things: list}, hand) }

  const link = {
    failed: false, gone: false,
    /** The world has done its first step and nothing of it has been drawn. */
    stepped(made) { if (link.failed || reduced) return; world = made; lead = made.scene.children.find(o => o.userData.lead); lead?.traverse(o => { if (o.material?.uniforms?.uProfile) flesh = o.material.uniforms }); if (!flesh) { world = null; return }
      made.scene.updateMatrixWorld(); tell("look", {...poseOf(false), look: lookOf()}); show() },
    /** The real picture lies under the drawing from now on. false: there is no drawing to lay over it. */
    open(made) { if (link.failed || !link.drawn) { sketch.terminate?.(); removeEventListener("resize", fit); return false } opened = performance.now(); dawn.style.background = "none"; if (made && !world && !reduced) link.stepped(made); if (world) tell("pose", poseOf(true)); tell("open"); if (reduced) setTimeout(gone, 1800); return true },
    /** With each picture. dawn: how far the light has uncovered the world. */
    picture() { if (!world || opened < 0) return; const ms = performance.now() - opened; pictures++
      if (ms > LAST) { gone(); return }
      if (pictures % 12 === 0 && ms < LAST - 5000) show()
      const seen = world.water.uniforms.uDawn.value; for (const [o, thing] of told) if (!thing.stands && o.layers.mask && sighted(o)) { const s = o.geometry.boundingSphere, P = world.frame.lead.position, near = s ? P.clone().sub(s.center.clone().applyMatrix4(o.matrixWorld)).length() - s.radius * .4 : 0; if (seen > near) { thing.stands = true; tell("stands", thing.id) } }
      if (ms < 1700) tell("pose", poseOf(true)); else if (!bare) tell("pose", {camera: lensOf()}) },
    /** The near world stands: the currents have nothing more to become. */
    close() { if (!closed) { closed = true; tell("close") } },
    /** The next beats: [{at (ms on the page's clock), size}] */
    beats(list) { tell("beats", list.map(b => ({at: epoch(b.at), size: b.size}))) },
    leave: gone,
  }
  link.drawn = !!sketch.drawn; const was = sketch.onmessage; sketch.onmessage = e => { if (e.data === "drawn") link.drawn = true; was(e) }
  return link
}
export function sizeOf(width, height, density = 1) { const k = Math.min(density || 1, Math.sqrt(560000 / (width * height))); return [Math.round(width * k), Math.round(height * k)] }
