// What of the giant's skin the lens can see. Its shapes are drawn as depth, as whole surface and as soft edge, one after the other, and
// each time most of their triangles gave no dot at all: they lie outside the picture, on the side that faces away, or are whole where only
// the edge is asked for. So each shape is kept in patches (figure-form.js), and the card gets those that can show something.
//   whole   the depth and the surface itself       soft   the edge, where the skin goes over into weather
// The answer holds a little longer than for this one place of the lens: it is worked out anew after a metre or some three degrees.
import {PART} from "./figure-form.js"

const WHOLE = 1, SOFT = 2, STEP = .07, TURN = .05 // in the shape's own units, one of which is 14 m; and as the length between two unit vectors
const soft = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
// The two factors of there() in figure-cloth.js: along the shape's own axis, and by the height over the sleeper.
const ENDS = {head: [-.42, -.12, -.18, .02], hand: [-1.05, -.45, 0, .16]}

/** The same points under another index, so that the shape itself stays whole for whoever asks. */
export function under(THREE, source, more = {}) {
  const g = new THREE.BufferGeometry(), all = source.index.array
  g.setIndex(new THREE.BufferAttribute(new all.constructor(all.length), 1).setUsage(THREE.DynamicDrawUsage))
  g.boundingSphere = new THREE.Sphere(); g.userData.source = source; g.parameters = source.parameters
  source.addEventListener("dispose", function gone() { source.removeEventListener("dispose", gone); g.dispose() })
  return Object.assign(g, more)
}
export function follow(g) { const from = g.userData.source.attributes; for (const k in from) if (g.attributes[k] !== from[k]) g.setAttribute(k, from[k]) } // its points are sent in strips, and are other objects from then on
export function publish(g, end) { g.setDrawRange(0, end); if (!end) return; g.index.clearUpdateRanges(); g.index.addUpdateRange(0, Math.min(g.index.count, end + end % 2)) /* in whole words: an index is half of one */; g.index.needsUpdate = true }

export function skinVisibility(THREE) {
  const views = new WeakMap(), view = new THREE.Frustum(), m = new THREE.Matrix4(), back = new THREE.Matrix4(), eye = new THREE.Vector3()
  return {
    /** The two forms of `source` as the lens sees it on `group`. part: head or hand. split: false while one drawing does it all. */
    use(source, part, camera, group, own, split) {
      if (!source.index || !source.userData.parts) return {whole: source, soft: source} // not carved yet: an empty shape, which draws nothing
      let v = views.get(source); if (!v) views.set(source, v = {whole: under(THREE, source), soft: under(THREE, source), eye: new THREE.Vector3(1e9, 0, 0), planes: Array.from({length: 4}, () => new THREE.Vector3()), up: new THREE.Vector4(), split: null, shown: new Uint8Array(source.userData.parts.length / PART).fill(255)})
      follow(v.whole); follow(v.soft)
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld)); eye.copy(camera.position).applyMatrix4(back.copy(group.matrixWorld).invert())
      const e = m.multiplyMatrices(own, group.matrixWorld).elements, up = [e[2], e[6], e[10], e[14]], size = Math.hypot(up[0], up[1], up[2]) // the height over the sleeper of a point in this space
      if (v.split === split && v.eye.distanceTo(eye) < STEP && v.planes.every((n, i) => n.distanceTo(view.planes[i].normal) < TURN) && Math.abs(up[3] - v.up.w) < .01 && Math.hypot(up[0] - v.up.x, up[1] - v.up.y, up[2] - v.up.z) < .01) return v
      v.eye.copy(eye); v.split = split; v.up.set(...up); view.planes.slice(0, 4).forEach((p, i) => v.planes[i].copy(p.normal))
      const table = source.userData.parts, all = source.index.array, [lo, hi, low, high] = ENDS[part], slack = .02 + .01 * 3 // the pose may change by so much before we look again
      let changed = false
      const show = (i, how) => { if (v.shown[i / PART] !== how) { v.shown[i / PART] = how; changed = true } }
      each: for (let i = 0; i < table.length; i += PART) {
        const x = table[i + 2], y = table[i + 3], z = table[i + 4], r = table[i + 5], far = Math.hypot(x - eye.x, y - eye.y, z - eye.z)
        // Only the four sides: a portal moves the near plane, and nothing of it is ever as far as the last.
        for (let k = 0; k < 4; k++) { const {normal: n, constant} = view.planes[k]; if (n.x * x + n.y * y + n.z * z + constant < -r - STEP - TURN * far) { show(i, 0); continue each } }
        if ((x - eye.x) * table[i + 6] + (y - eye.y) * table[i + 7] + (z - eye.z) * table[i + 8] > table[i + 9] * far + r * 1.05 + STEP * 2) { show(i, 0); continue } // all of it faces away
        const h = up[0] * x + up[1] * y + up[2] * z + up[3], most = soft(lo, hi, table[i + 11] + .01) * soft(low, high, h + r * size + slack), least = soft(lo, hi, table[i + 10] - .01) * soft(low, high, h - r * size - slack)
        show(i, most <= .002 ? 0 /* there it has all gone over into weather */ : (!split || most > .73 ? WHOLE : 0) | (split && least < .76 ? SOFT : 0))
      }
      if (!changed) return v // the card has these very triangles already
      const put = (g, bit) => { const a = g.index.array; let at = 0; v.shown.forEach((how, k) => { if (how & bit) for (let j = table[k * PART], to = j + table[k * PART + 1]; j < to; j++) a[at++] = all[j] }); return at }, whole = put(v.whole, WHOLE), edge = put(v.soft, SOFT)
      publish(v.whole, whole); publish(v.soft, edge); return v
    },
  }
}
