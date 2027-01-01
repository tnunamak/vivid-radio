// What the lens can see, and how much detail each animal needs there. Triangles are spent by size on the screen: an animal behind the
// lens or outside the picture is not drawn, a small one is drawn from a coarser form of the same body.
import * as THREE from "/vendor/three-160.module.js"
import {lay, send} from "./gpu-upload.js"

const F = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), eye = {x: 0, y: 0, z: 0, tx: 1, ty: 1, sx: 1, sy: 1, focal: 700}
const REFERENCE_HEIGHT = 678
const focal = (camera, renderer) => (renderer?.domElement?.height || REFERENCE_HEIGHT) * .5 * camera.projectionMatrix.elements[5]
const PHONE_FOCAL = REFERENCE_HEIGHT * .5 / Math.tan(50 * Math.PI / 360)
// The old detail distances were composed for a 678-pixel tall picture and a 50-degree lens.
export const detailScale = ({camera, renderer}) => focal(camera, renderer) / PHONE_FOCAL
// How the lens flies, in metres a second, from one picture to the next.
const fly = {x: 0, y: 0, z: 0, v: 0, t: null, at: new THREE.Vector3()}
function flight(t, p) {
  const dt = t - fly.t; if (dt === 0) return
  if (!(dt > 0 && dt < .5) || p.distanceTo(fly.at) > 6) { if (!(dt > 0 && dt < .5)) fly.x = fly.y = fly.z = 0 } // a leap to another place is no flight
  else { const k = Math.min(1, dt * 6); for (const a of ["x", "y", "z"]) fly[a] += ((p[a] - fly.at[a]) / dt - fly[a]) * k }
  fly.t = t; fly.at.copy(p); fly.v = Math.hypot(fly.x, fly.y, fly.z)
}
const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Whoever is in the way of the flying lens is drawn a little aside, as if it stepped off a railway line in time. Else, for one picture, there is nothing but the inside of a
 *  flower. It is the flight that counts and not the look: who only turns round may look at somebody close by. r: metres that it is wide. Changes `p` and returns it. */
export function aside(p, r) {
  const need = r + 1.2, ahead = 3 + fly.v * .9, x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z; if (x * x + y * y + z * z > (need + ahead) ** 2) return p
  if (fly.v > 1) { const a = fly.x / fly.v, b = fly.y / fly.v, c = fly.z / fly.v, on = x * a + y * b + z * c, w = soft(1, 4, fly.v) * (1 - soft(need * .7, need * .7 + ahead, on)) * soft(-need - 5, -need, on); let u = x - a * on, v = y - b * on, h = z - c * on, e = Math.hypot(u, v, h)
    if (e < need * w) { if (e < .05) { u = -c; v = .8; h = a; const k = u * a + v * b + h * c; u -= a * k; v -= b * k; h -= c * k; e = Math.hypot(u, v, h) } const to = need * w; p.x = eye.x + a * on + u / e * to; p.y = eye.y + b * on + v / e * to; p.z = eye.z + c * on + h / e * to } }
  return p
}
// call once per picture and part, before asking
export function look(ctx, camera) {
  flight(ctx.water?.uniforms?.uTime?.value ?? 0, camera.position)
  F.set(0, 0, -1).applyQuaternion(camera.quaternion); R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion)
  const ty = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1), tx = ty * camera.aspect
  Object.assign(eye, {x: camera.position.x, y: camera.position.y, z: camera.position.z, tx, ty, sx: Math.hypot(1, tx), sy: Math.hypot(1, ty), focal: focal(camera, ctx.renderer)})
}
export const sees = (x, y, z, r) => { x -= eye.x; y -= eye.y; z -= eye.z; const d = x * F.x + y * F.y + z * F.z
  return d > -r && Math.abs(x * R.x + y * R.y + z * R.z) - d * eye.tx < r * eye.sx && Math.abs(x * U.x + y * U.y + z * U.z) - d * eye.ty < r * eye.sy }
export const distance = (x, y, z) => Math.hypot(x - eye.x, y - eye.y, z - eye.z)
export const pixels = (size, d) => size * eye.focal / Math.max(d, .3)
// 0 is the finest form. borders are pixels, largest first; a form is kept until the size is clearly past the border
export function level(now, px, borders) { let k = 0; while (k < borders.length && px < borders[k] * (now === undefined ? 1 : now > k ? 1.15 : .87)) k++; return k }

const MOVES = ["iPos", "iDir", "iMove"]
// Animals told by iPos, iDir, iMove. begin, put those that are seen, end.
export function forms(geos, material, n, borders) {
  const object = new THREE.Group(), sets = geos.map(geo => { const at = MOVES.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a })
    const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.visible = false; object.add(mesh); return {geo, mesh, at, count: 0, long: 0, reach: 0, coarse: []} }), spot = new THREE.Vector3()
  // In the light's own picture they are as fine as their size there asks, never finer than in the view, and a mesh of which nobody stands in it is left out.
  const coarser = (s, k) => { if (!s.coarse[k]) { const g = s.coarse[k] = new THREE.InstancedBufferGeometry(), from = sets[k].geo; g.setIndex(from.index); for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, MOVES.includes(name) ? s.geo.attributes[name] : a) } s.coarse[k].instanceCount = s.count; return s.coarse[k] }
  sets.forEach((s, own) => {
    s.mesh.userData.shadowForm = (_, texel) => { const k = Math.min(level(undefined, s.long / texel, borders), sets.length - 1); return k > own ? coarser(s, k) : s.geo }
    s.mesh.userData.sift = sees => { for (let i = 0; i < s.count; i++) if (sees(spot.fromArray(s.at[0].array, i * 4), s.reach)) return true; return false }
  })
  return {
    object, begin() { for (const s of sets) s.count = s.long = s.reach = 0 },
    // `who` remembers its form. long: its size in metres, reach: how far any part of it may be from its place
    put(who, x, y, z, size, long, reach, dx, dy, dz, bank, a, b, c, d) {
      if (size <= 0) return; aside(spot.set(x, y, z), reach * .8); x = spot.x; y = spot.y; z = spot.z; if (!sees(x, y, z, reach)) return
      const k = who.form = level(who.form, pixels(long, distance(x, y, z)), borders), s = sets[Math.min(k, sets.length - 1)], i = s.count++ * 4, [p, q, m] = s.at; s.long = Math.max(s.long, long); s.reach = Math.max(s.reach, reach)
      lay(p, i, x, y, z, size); lay(q, i, dx, dy, dz, bank); lay(m, i, a, b, c, d) },
    end() { for (const {geo, mesh, at, count} of sets) { mesh.visible = count > 0; if (!count) continue; geo.instanceCount = count; for (const list of at) send(list, count) } },
    dispose() { for (const g of [...geos, ...sets.flatMap(s => s.coarse.filter(Boolean))]) g.dispose(); material.dispose() },
  }
}
