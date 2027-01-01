// Geometry helpers for foxfire: swept forms (the fox's body, head, tail
// and legs are all one profile swept along a spine), merging many small
// forms into one draw, baking colour, and placing forms in the land.
export function makeGeo(THREE) {
  // --- geometry helpers -------------------------------------------------
  // A swept form: elliptical rings along a spine, radius profile per point.
  // pts: [x, y, z, radiusY, radiusZ]. aT runs along it, aCol is baked colour.
  const sweep = (pts, radial, col) => {
    const pos = [], aT = [], aCol = [], idx = []
    const c = new THREE.Color(col)
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)]
      let tx = q[0] - r[0], ty = q[1] - r[1], tz = q[2] - r[2]
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl
      // Ring axes across the spine: start from up (or x for the vertical
      // leg spines), cross with the tangent, then cross back.
      let nx = Math.abs(ty) > .9 ? 1 : 0, ny = Math.abs(ty) > .9 ? 0 : 1, nz = 0
      let bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx
      const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl
      nx = by * tz - bz * ty; ny = bz * tx - bx * tz; nz = bx * ty - by * tx
      for (let j = 0; j <= radial; j++) {
        const a = j / radial * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
        pos.push(p[0] + (nx * ca * p[3] + bx * sa * p[4]),
                 p[1] + (ny * ca * p[3] + by * sa * p[4]),
                 p[2] + (nz * ca * p[3] + bz * sa * p[4]))
        aT.push(i / (pts.length - 1)); aCol.push(c.r, c.g, c.b)
      }
    }
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1
      idx.push(a, a + 1, b, b, a + 1, b + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1))
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(aCol, 3))
    g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  // Merge transformed geometries (all carrying aT/aCol) into one draw.
  const merge = parts => {
    const pos = [], nor = [], aT = [], aCol = []
    const v = new THREE.Vector3(), nm = new THREE.Matrix3()
    for (const {geo, m} of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo
      nm.getNormalMatrix(m)
      const P = g.getAttribute("position"), N = g.getAttribute("normal")
      const T = g.getAttribute("aT"), C = g.getAttribute("aCol")
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z)
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z)
        aT.push(T ? T.getX(i) : 0)
        aCol.push(C ? C.getX(i) : 1, C ? C.getY(i) : 1, C ? C.getZ(i) : 1)
      }
      if (g !== geo) g.dispose()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1))
    g.setAttribute("aCol", new THREE.Float32BufferAttribute(aCol, 3))
    return g
  }
  const paint = (geo, col) => {
    const c = new THREE.Color(col), n = geo.getAttribute("position").count
    const aCol = new Float32Array(n * 3), aT = new Float32Array(n)
    for (let i = 0; i < n; i++) { aCol.set([c.r, c.g, c.b], i * 3) }
    geo.setAttribute("aCol", new THREE.BufferAttribute(aCol, 3))
    geo.setAttribute("aT", new THREE.BufferAttribute(aT, 1))
    return geo
  }
  const xform = (x, y, z, ry = 0, s = 1, rz = 0, rx = 0) => new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).premultiply(new THREE.Matrix4().makeTranslation(x, y, z))
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
  return {sweep, merge, paint, xform}
}
