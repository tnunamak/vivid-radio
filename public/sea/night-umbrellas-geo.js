// Geometry for the umbrellas part: canopy cloth with a true sag between
// ribs, somebody soft under it in a folded coat, and a dog on a lead.
// Origin is the canopy centre; local +z is south, toward the companion.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }

// Canopy cloth: a true curve, sagging between eight ribs, scalloped rim with
// the rib tips standing a little proud. uv = (angle round, radius out).
// The inside-out flower shape is made from this in the vertex shader.
export function canopyGeometry(THREE, around, rings) {
  const pos = [], uv = [], ix = []
  for (let i = 0; i <= rings; i++) {
    const r = i / rings
    for (let j = 0; j <= around; j++) {
      const th = j / around * Math.PI * 2
      const sag = .5 - .5 * Math.cos(th * 8)
      let rr = r * (1 - .05 * sag * r * r)
      rr += .04 * Math.pow(.5 + .5 * Math.cos(th * 8), 8) * smooth(.85, 1, r)
      const y = .40 * (1 - r * r) - .10 * r * r * r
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
// the cloth there blows in the wind.
function mergeParts(THREE, parts) {
  const pos = [], nrm = [], uv = []
  for (const part of parts) {
    let g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    if (part.fold) foldCoat(g, part.fold)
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
// A coat is not a cone: its radius is folded round, more toward the hem,
// and the hem itself waves. Done once, here, so the silhouette is soft.
function foldCoat(g, amount) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const r = Math.hypot(x, z)
    if (r < .001) continue
    const th = Math.atan2(z, x)
    const down = clamp((.31 - y) / .62, 0, 1)
    const k = 1 + amount * down * (.10 * Math.cos(th * 7 + .6) + .05 * Math.cos(th * 13))
    p.setX(i, x * k); p.setZ(i, z * k)
    p.setY(i, y + amount * down * down * .035 * Math.cos(th * 7 + .6))
  }
  g.computeVertexNormals()
}
function mat(THREE, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))
}
function limb(THREE, ax, ay, az, bx, by, bz, r, seg, r2) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz)
  const dir = b.clone().sub(a), len = dir.length()
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  const m = new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1))
  return {geo: new THREE.CylinderGeometry(r2 === undefined ? r * .85 : r2, r, len, seg), matrix: m}
}
function ball(THREE, x, y, z, r, sx, sy, sz, seg) {
  return {geo: new THREE.SphereGeometry(r, seg || 10, Math.max(6, (seg || 10) - 3)),
    matrix: mat(THREE, x, y, z, 0, 0, 0, sx, sy, sz)}
}
// Somebody under the canopy, a little south of the shaft so coat and legs
// show below the rim from above. One hand up on the shaft, the other down
// (or holding the lead). Legs bend at the knee; shoes are soft and long.
export function personGeometry(THREE, fine) {
  const coatFlut = y => clamp((-y - .55) / .62, 0, 1)
  const parts = [
    {geo: new THREE.CylinderGeometry(.016, .016, 1.05, 6), matrix: mat(THREE, 0, -.40, 0), part: 5},
    {geo: new THREE.ConeGeometry(.035, .18, 8), matrix: mat(THREE, 0, .47, 0), part: 5},
    {...ball(THREE, .02, -.40, .10, .105, .92, 1.12, .98, fine ? 12 : 8), part: 1},
    {geo: new THREE.CylinderGeometry(.155, .34, .66, fine ? 20 : 12, 3),
      matrix: mat(THREE, 0, -.90, .06, 0, 0, 0, 1, 1, .80), part: 0, fold: 1, flutter: coatFlut},
  ]
  if (fine) {
    parts.push(
      {...ball(THREE, .02, -.365, .045, .112, .98, .88, 1, 12), part: 2},
      {geo: new THREE.TorusGeometry(.115, .045, 7, 14),
        matrix: mat(THREE, .01, -.55, .07, Math.PI / 2.15, 0, .15), part: 6, flutter: () => .4},
      {...limb(THREE, .17, -.62, .06, .10, -.82, .10, .05, 7), part: 4},
      {...limb(THREE, .10, -.82, .10, .015, -.70, .03, .042, 7), part: 4},
      {...ball(THREE, .01, -.69, .03, .042, 1, 1.25, 1, 7), part: 1},
      {...limb(THREE, -.17, -.62, .06, -.27, -.86, .12, .05, 7), part: 4, flutter: () => .3},
      {...limb(THREE, -.27, -.86, .12, -.30, -1.10, .20, .04, 7), part: 4, flutter: () => .45},
      {...ball(THREE, -.30, -1.12, .21, .04, 1, 1.3, 1, 7), part: 1},
      {...limb(THREE, .09, -1.16, .05, .13, -1.48, .10, .065, 7), part: 3},
      {...limb(THREE, .13, -1.48, .10, .11, -1.82, .02, .05, 7), part: 3},
      {...ball(THREE, .11, -1.87, .075, .062, .85, .55, 1.9, 8), part: 7},
      {...limb(THREE, -.09, -1.16, .05, -.14, -1.47, -.02, .065, 7), part: 3},
      {...limb(THREE, -.14, -1.47, -.02, -.17, -1.80, -.10, .05, 7), part: 3},
      {...ball(THREE, -.17, -1.85, -.045, .062, .85, .55, 1.9, 8), part: 7},
    )
  } else {
    parts.push(
      {...limb(THREE, .09, -1.16, .05, .12, -1.80, .02, .058, 5), part: 3},
      {...limb(THREE, -.09, -1.16, .05, -.15, -1.78, -.06, .058, 5), part: 3},
      {...ball(THREE, .12, -1.85, .06, .06, .85, .55, 1.8, 6), part: 7},
      {...ball(THREE, -.15, -1.83, -.02, .06, .85, .55, 1.8, 6), part: 7},
    )
  }
  return mergeParts(THREE, parts)
}
// A dog floating beside its person, lead running up to the free hand.
// uv.y marks what paddles: legs, ears and tail.
export function dogGeometry(THREE) {
  const cx = .78, cy = -1.58, cz = .34
  const parts = [
    {...ball(THREE, cx, cy, cz, .17, 1.65, .92, .82, 12), part: 8},
    {...ball(THREE, cx + .30, cy + .10, cz + .02, .115, 1.05, .95, .9, 10), part: 8},
    {...ball(THREE, cx + .43, cy + .045, cz + .02, .07, 1.5, .72, .78, 8), part: 9},
    {...ball(THREE, cx + .52, cy + .07, cz + .02, .032, 1, .85, .9, 7), part: 10},
    {...ball(THREE, cx + .24, cy + .20, cz - .085, .075, .75, 1.5, .42, 8), part: 10, flutter: () => .8},
    {...ball(THREE, cx + .24, cy + .20, cz + .125, .075, .75, 1.5, .42, 8), part: 10, flutter: () => .8},
    {geo: new THREE.TorusGeometry(.105, .022, 6, 12),
      matrix: mat(THREE, cx + .24, cy + .07, cz + .02, 0, Math.PI / 2, .35), part: 11},
    {...limb(THREE, cx + .24, cy + .16, cz + .02, -.28, -1.08, .20, .011, 5, .011), part: 12},
    {...limb(THREE, cx - .26, cy + .06, cz, cx - .46, cy + .24, cz - .03, .035, 6, .02), part: 8, flutter: () => .7},
    {...limb(THREE, cx - .46, cy + .24, cz - .03, cx - .56, cy + .42, cz - .02, .02, 6, .012), part: 9, flutter: () => 1},
  ]
  for (const [dx, dz, bend] of [[.19, .09, .05], [.19, -.09, -.04], [-.20, .09, -.05], [-.20, -.09, .04]]) {
    parts.push(
      {...limb(THREE, cx + dx, cy - .10, cz + dz, cx + dx + bend, cy - .30, cz + dz, .038, 6), part: 8, flutter: () => .55},
      {...limb(THREE, cx + dx + bend, cy - .30, cz + dz, cx + dx + bend * 2.2, cy - .46, cz + dz, .03, 6), part: 9, flutter: () => .9},
    )
  }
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
