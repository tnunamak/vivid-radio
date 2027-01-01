// Geometry for the umbrellas part: canopy cloth with a true sag between
// ribs, and somebody hanging under it, coat blowing.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
// Canopy cloth: a true curve, sagging between eight ribs, scalloped rim with
// the rib tips standing a little proud. uv = (angle round, radius out).
export function canopyGeometry(THREE, around, rings) {
  const pos = [], uv = [], ix = []
  for (let i = 0; i <= rings; i++) {
    const r = i / rings
    for (let j = 0; j <= around; j++) {
      const th = j / around * Math.PI * 2
      const sag = .5 - .5 * Math.cos(th * 8)
      let rr = r * (1 - .05 * sag * r * r)
      rr += .035 * Math.pow(.5 + .5 * Math.cos(th * 8), 8) * smooth(.85, 1, r)
      const y = .38 * (1 - r * r) - .10 * r * r * r
        - .055 * Math.sin(Math.PI * Math.min(r * 1.12, 1)) * sag
      pos.push(Math.cos(th) * rr, y, Math.sin(th) * rr)
      uv.push(j / around, r)
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) {
    const a = i * (around + 1) + j, b = a + around + 1
    ix.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(ix); g.computeVertexNormals()
  return g
}

// Merge simple solids into one geometry; uv.x carries the part, uv.y how much
// the cloth there blows in the wind. Origin is the canopy centre.
function mergeParts(THREE, parts) {
  const pos = [], nrm = [], uv = []
  for (const part of parts) {
    let g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    g.applyMatrix4(part.matrix)
    const p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nrm.push(n.getX(i), n.getY(i), n.getZ(i))
      uv.push(part.part, part.flutter ? part.flutter(p.getY(i)) : 0)
    }
    g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  return g
}
function mat(THREE, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))
}
function limb(THREE, ax, ay, az, bx, by, bz, r, seg) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz)
  const dir = b.clone().sub(a), len = dir.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  const m = new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1))
  return {geo: new THREE.CylinderGeometry(r, r * .85, len, seg), matrix: m}
}
// Somebody hanging under the canopy, coat blowing, one hand up on the shaft.
// Local +z is south, toward the companion; the face is turned that way.
export function personGeometry(THREE, fine) {
  const coatFlut = y => clamp((-y - .55) / .62, 0, 1)
  const parts = [
    {geo: new THREE.CylinderGeometry(.016, .016, 1.0, 6), matrix: mat(THREE, 0, -.38, 0), part: 5},
    {geo: new THREE.ConeGeometry(.035, .17, 8), matrix: mat(THREE, 0, .44, 0), part: 5},
    {geo: new THREE.SphereGeometry(.10, fine ? 10 : 8, fine ? 7 : 6),
      matrix: mat(THREE, .02, -.38, .02, 0, 0, 0, 1, 1.15, 1), part: 1},
    {geo: new THREE.CylinderGeometry(.15, .32, .62, fine ? 14 : 10),
      matrix: mat(THREE, 0, -.86, 0, 0, 0, 0, 1, 1, .78), part: 0, flutter: coatFlut},
  ]
  if (fine) {
    parts.push(
      {geo: new THREE.SphereGeometry(.108, 10, 6),
        matrix: mat(THREE, .02, -.345, -.018, 0, 0, 0, 1, .85, 1), part: 2},
      {geo: new THREE.CylinderGeometry(.125, .165, .13, 12),
        matrix: mat(THREE, .01, -.52, .01), part: 6, flutter: () => .55},
      {...limb(THREE, .15, -.60, 0, .01, -.72, 0, .042, 7), part: 4},
      {...limb(THREE, -.15, -.60, 0, -.33, -1.06, .07, .042, 7), part: 4, flutter: () => .35},
      {...limb(THREE, .085, -1.12, 0, .10, -1.80, .03, .058, 7), part: 3},
      {...limb(THREE, -.085, -1.12, 0, -.12, -1.78, -.04, .058, 7), part: 3},
    )
  }
  if (!fine) parts.push(
    {...limb(THREE, .085, -1.12, 0, .10, -1.80, .03, .058, 5), part: 3},
    {...limb(THREE, -.085, -1.12, 0, -.12, -1.78, -.04, .058, 5), part: 3})
  return mergeParts(THREE, parts)
}
export function discGeometry(THREE) {
  const pos = [0, 0, 0], uv = [.5, .5], ix = [], seg = 20
  for (let j = 0; j <= seg; j++) {
    const th = j / seg * Math.PI * 2
    pos.push(Math.cos(th), 0, Math.sin(th)); uv.push(Math.cos(th) * .5 + .5, Math.sin(th) * .5 + .5)
  }
  for (let j = 1; j <= seg; j++) ix.push(0, j + 1, j)
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  return g
}

