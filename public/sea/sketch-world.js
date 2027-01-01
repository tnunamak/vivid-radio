// What the page tells the first drawing (sketch.js) about the sea that is being built behind it.
//
// Two things: at the first step where the lens looks and in what light; and where the jellyfish is, with every picture for as long as lines lie over it.
const LAST = 6000, TRAILS = 40
const epoch = ms => (performance.timeOrigin + ms) / 1000

/** The sketch of this page, if there is one and it can draw. Every call does nothing without it. */
export function createSketchLink({dawn, sketch, reduced = false}) {
  if (!dawn || !sketch) return null
  const canvas = dawn.querySelector?.("canvas"); if (!canvas) return null
  const tell = (word, more) => sketch.postMessage({word, more})
  let world = null, lead = null, flesh = null, opened = -1, closed = false, bare = false, end = 0
  const gone = () => { if (link.gone) return; clearTimeout(end); sketch.terminate?.(); removeEventListener("resize", fit); dawn.remove(); link.gone = true; world = null }
  const fit = () => { const [w, h] = sizeOf(innerWidth, innerHeight, devicePixelRatio); tell("size", [w, h]) }
  addEventListener("resize", fit); sketch.onerror = () => { link.failed = true }
  const heard = sketch.onmessage; sketch.onmessage = e => { heard?.(e); if (e.data === "bare" || e.data === "busy") { bare = e.data === "bare"; canvas.style.visibility = bare ? "hidden" : "" } }

    const poseOf = strands => { // the live bell and all that trails, in the space of the lens
    const c0 = world.camera; c0.updateMatrixWorld(); const v = c0.matrixWorldInverse.elements, m = flesh.uTurn.value.elements, P = world.frame.lead.position, turn = new Float32Array(9)
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) turn[c * 3 + r] = v[r] * m[c * 3] + v[4 + r] * m[c * 3 + 1] + v[8 + r] * m[c * 3 + 2]
    const profile = flesh.uProfile.value.image.data, pose = {turn, hub: [0, 1, 2].map(r => v[r] * P.x + v[4 + r] * P.y + v[8 + r] * P.z + v[12 + r]), profile: profile.slice(0, profile.length * 2 / 3)}
    if (strands) { const {data, width} = flesh.uStrands.value.image, base = flesh.uStrandBase.value, chains = Math.min(TRAILS, data.length / width / 8), nodes = pose.nodes = new Float32Array(TRAILS * width * 3), bx = base.x - P.x, by = base.y - P.y, bz = base.z - P.z
      for (let c = 0; c < chains; c++) for (let i = 0; i < width; i++) { const q = (c * 2 * width + i) * 4, o = (c * width + i) * 3, x = data[q] + bx, y = data[q + 1] + by, z = data[q + 2] + bz; for (let r = 0; r < 3; r++) nodes[o + r] = v[r] * x + v[4 + r] * y + v[8 + r] * z } }
    return pose
  }
  const lookOf = () => { const u = world.water.uniforms, rows = u.uTable.value, q = world.camera.quaternion, list = v => [v.x, v.y, v.z], COUNT = rows.length / 4, at = {deep: 0, mid: 1, bright: 2, nightDeep: 3, nightMid: 4, nightBright: 5, moon: 7, beam: 12, far: 14}
    return {share: u.uShare.value[0].toArray(), dark: world.water.dark ?? 0, sun: list(u.uSun.value), life: u.uLife.value, turn: [q.x, q.y, q.z, q.w], table: [0, 1, 2, 3].map(m => Object.fromEntries(Object.entries(at).map(([name, r]) => [name, list(rows[m * COUNT + r])])))} }


  const link = {
    failed: false, gone: false,
    /** The world has done its first step and nothing of it has been drawn. */
    stepped(made) { if (link.failed || reduced) return; world = made; lead = made.scene.children.find(o => o.userData.lead); lead?.traverse(o => { if (o.material?.uniforms?.uProfile) flesh = o.material.uniforms }); if (!flesh) { world = null; return }
      made.scene.updateMatrixWorld(); tell("look", {...poseOf(false), look: lookOf()}) },
    /** The real picture lies under the drawing from now on. false: there is no drawing to lay over it. */
    open(made) { if (link.gone || link.failed || !link.drawn) { sketch.terminate?.(); removeEventListener("resize", fit); return false } opened = performance.now(); dawn.style.background = "none"; if (made && !world && !reduced) link.stepped(made); if (world) tell("pose", poseOf(true)); tell("open"); clearTimeout(end); end = setTimeout(gone, reduced ? 1800 : LAST); return true },
    /** With each picture of the sea. */
    picture() { if (link.gone || opened < 0) return; const ms = performance.now() - opened; if (ms > LAST || bare && closed && ms > 2000) gone(); else if (world && ms < 1700) tell("pose", poseOf(true)) },
    /** The near world stands: the currents may go. */
    close() { if (!closed) { closed = true; tell("close") } },
    /** The next beats: [{at (ms on the page's clock), size}] */
    beats(list) { if (!link.gone) tell("beats", list.map(b => ({at: epoch(b.at), size: b.size}))) },
    leave: gone,
  }
  link.drawn = !!sketch.drawn; const was = sketch.onmessage; sketch.onmessage = e => { if (e.data === "drawn") link.drawn = true; was(e) }
  return link
}
export function sizeOf(width, height, density = 1) { const k = Math.min(density || 1, Math.sqrt(560000 / (width * height))); return [Math.round(width * k), Math.round(height * k)] }
