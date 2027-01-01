// Geometry for upside: one good chandelier, built once and instanced down
// a long avenue; one small figure; one column. The chandelier is built in
// its reflected pose: root at the mirror, stem running down, three rings
// of curved arms widening as they fall, a candle on each arm, strings of
// crystals in even curves between them. When the room turns over it
// stands on the floor like a tree of light, widest at the top, and
// nothing has to be rebuilt. Far chandeliers use a plainer copy of the
// same shape; their crystals and flames carry them as clusters of light.
const GOLD = [.62, .40, .16], DARK = [.16, .10, .045], IVORY = [.78, .72, .60]
function merged(THREE, parts) {
  const pos = [], nor = [], col = [], idx = []
  let base = 0
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3()
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    m.compose(new THREE.Vector3(...(part.at || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.rot || [0, 0, 0]))),
      new THREE.Vector3(...(part.scale || [1, 1, 1])))
    nm.getNormalMatrix(m)
    const p = g.attributes.position, n = g.attributes.normal, c = part.col || GOLD
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z)
      col.push(c[0], c[1], c[2])
    }
    for (let i = 0; i < p.count; i++) idx.push(base + i)
    base += p.count
    if (g !== part.geo) g.dispose()
    part.geo.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  out.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3))
  out.setIndex(idx)
  return out
}
// A thin rod between two points, for limbs.
function rod(THREE, a, b, r, col) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
  const len = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(.5)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
  const e = new THREE.Euler().setFromQuaternion(q)
  return {geo: new THREE.CylinderGeometry(r, r, len, 7, 1), at: [mid.x, mid.y, mid.z], rot: [e.x, e.y, e.z], col}
}
// The three tiers, shared by the geometry and by the crystal strings so
// the strings land exactly on the candle cups.
export const TIERS = [
  {r: 1.05, y: -3.15, n: 5},
  {r: 1.85, y: -4.55, n: 7},
  {r: 2.65, y: -5.95, n: 9}
]
export function chandelierGeo(THREE, rich) {
  const parts = []
  const seg = rich ? 20 : 12
  // Root boss at the mirror, slim stem, a turned vase body, a finial.
  parts.push({geo: new THREE.SphereGeometry(.42, seg, 10), at: [0, -.18, 0], scale: [1, .5, 1], col: DARK})
  parts.push({geo: new THREE.CylinderGeometry(.055, .075, 5.9, 8, 1), at: [0, -3.05, 0]})
  parts.push({geo: new THREE.SphereGeometry(.30, seg, 12), at: [0, -2.55, 0], scale: [1, 1.5, 1]})
  parts.push({geo: new THREE.SphereGeometry(.24, seg, 12), at: [0, -4.35, 0], scale: [1, 1.6, 1]})
  parts.push({geo: new THREE.SphereGeometry(.20, seg, 10), at: [0, -6.55, 0], scale: [1, 1.7, 1]})
  parts.push({geo: new THREE.TorusGeometry(.16, .045, 6, seg), at: [0, -1.55, 0], rot: [Math.PI / 2, 0, 0], col: DARK})
  parts.push({geo: new THREE.TorusGeometry(.14, .04, 6, seg), at: [0, -5.35, 0], rot: [Math.PI / 2, 0, 0], col: DARK})
  for (const tier of TIERS) {
    // The ring each tier hangs from, and a slimmer ring above it.
    parts.push({geo: new THREE.TorusGeometry(tier.r, .05, 5, rich ? 32 : 18), at: [0, tier.y, 0], rot: [Math.PI / 2, 0, 0]})
    parts.push({geo: new THREE.TorusGeometry(tier.r * .58, .032, 5, rich ? 24 : 14), at: [0, tier.y + .78, 0], rot: [Math.PI / 2, 0, 0], col: DARK})
    for (let i = 0; i < tier.n; i++) {
      const a = i / tier.n * Math.PI * 2 + tier.r * .7
      const x = Math.cos(a) * tier.r, z = Math.sin(a) * tier.r
      if (rich) {
        // One curved arm: out from the stem, dipping, then rising to the cup.
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, tier.y + 1.05, 0),
          new THREE.Vector3(x * .38, tier.y + .62, z * .38),
          new THREE.Vector3(x * .72, tier.y + .18, z * .72),
          new THREE.Vector3(x * .94, tier.y + .02, z * .94),
          new THREE.Vector3(x, tier.y + .16, z)
        ])
        parts.push({geo: new THREE.TubeGeometry(curve, 9, .042, 5, false)})
        // A fine stay from the ring above down to the cup.
        parts.push(rod(THREE, [x * .58, tier.y + .78, z * .58], [x, tier.y + .14, z], .016, DARK))
      }
      // Candle cup, then the candle itself pointing down in this pose.
      // Far chandeliers skip both: their flames are points already.
      if (rich) {
        parts.push({geo: new THREE.CylinderGeometry(.16, .055, .16, 10), at: [x, tier.y + .10, z], col: DARK})
        parts.push({geo: new THREE.CylinderGeometry(.052, .058, .46, 8), at: [x, tier.y - .20, z], col: IVORY})
      }
    }
  }
  return merged(THREE, parts)
}
export function figureGeo(THREE) {
  const parts = []
  // Feet at the origin, 1.72 tall: a long white dress, torso, head with
  // hair, arms a little away from her sides. Closed forms only.
  parts.push({geo: new THREE.CylinderGeometry(.16, .54, 1.06, 24, 3), at: [0, .53, 0], col: IVORY})
  parts.push({geo: new THREE.TorusGeometry(.53, .032, 7, 28), at: [0, .04, 0], rot: [Math.PI / 2, 0, 0], col: IVORY})
  parts.push({geo: new THREE.CylinderGeometry(.135, .17, .48, 16), at: [0, 1.28, 0], col: IVORY})
  parts.push({geo: new THREE.TorusGeometry(.175, .038, 7, 20), at: [0, 1.06, 0], rot: [Math.PI / 2, 0, 0], col: GOLD})
  parts.push({geo: new THREE.SphereGeometry(.13, 18, 14), at: [0, 1.63, 0], col: [.72, .58, .47]})
  parts.push({geo: new THREE.SphereGeometry(.142, 18, 14), at: [0, 1.685, -.035], scale: [1, 1.1, 1], col: [.20, .13, .09]})
  parts.push(rod(THREE, [-.16, 1.42, 0], [-.42, 1.00, .05], .042, IVORY))
  parts.push(rod(THREE, [.16, 1.42, 0], [.42, 1.00, .05], .042, IVORY))
  parts.push({geo: new THREE.SphereGeometry(.052, 10, 8), at: [-.42, .98, .05], col: [.72, .58, .47]})
  parts.push({geo: new THREE.SphereGeometry(.052, 10, 8), at: [.42, .98, .05], col: [.72, .58, .47]})
  return merged(THREE, parts)
}
export function columnGeo(THREE) {
  const parts = []
  const stone = [.10, .11, .15]
  parts.push({geo: new THREE.CylinderGeometry(.95, 1.05, .8, 18), at: [0, .4, 0], col: stone})
  parts.push({geo: new THREE.TorusGeometry(.78, .12, 7, 20), at: [0, .95, 0], rot: [Math.PI / 2, 0, 0], col: stone})
  parts.push({geo: new THREE.CylinderGeometry(.58, .68, 12.6, 18, 1), at: [0, 7.4, 0], col: stone})
  parts.push({geo: new THREE.TorusGeometry(.66, .09, 7, 20), at: [0, 13.75, 0], rot: [Math.PI / 2, 0, 0], col: GOLD})
  parts.push({geo: new THREE.CylinderGeometry(.92, .62, .9, 18), at: [0, 14.3, 0], col: stone})
  parts.push({geo: new THREE.CylinderGeometry(1.02, 1.02, .7, 18), at: [0, 15.1, 0], col: stone})
  return merged(THREE, parts)
}
// Wrap a base geometry as instanced, with per-instance place, size, phase.
export function instanced(THREE, base, places, sizes, phases) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = base.index
  g.setAttribute("position", base.attributes.position)
  g.setAttribute("normal", base.attributes.normal)
  g.setAttribute("aCol", base.attributes.aCol)
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(places), 3))
  g.setAttribute("aScale", new THREE.InstancedBufferAttribute(new Float32Array(sizes), 1))
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(new Float32Array(phases), 1))
  g.instanceCount = sizes.length
  return g
}
// The avenue: four rows of chandeliers below the mirror, near rows rich,
// far rows plain. Crystal strings follow even sagging curves between
// neighbouring cups and from the stem out to each cup; flames sit at the
// candle tips. Points carry their chandelier's centre so the sway in the
// shader moves frame, crystals and flames as one.
export function chandelierField(random, detail) {
  const near = {places: [], sizes: [], phases: []}
  const far = {places: [], sizes: [], phases: []}
  const centres = []
  const step = detail > .85 ? 12 : 14
  for (const x of [-8.4, -4.2, 4.2, 8.4]) {
    for (let z = -38; z >= -192; z -= step) {
      const zz = z - Math.abs(x) * .8 + (random() - .5) * 1.6
      const s = .92 + random() * .22
      const bucket = zz > -104 ? near : far
      bucket.places.push(x + (random() - .5) * .5, 0, zz)
      bucket.sizes.push(s); bucket.phases.push(random() * 6.28)
      centres.push({x: bucket.places[bucket.places.length - 3], z: zz, s})
    }
  }
  const crystal = {centre: [], off: [], seed: [], size: []}
  const flame = {centre: [], off: [], seed: [], size: []}
  const push = (data, c, ox, oy, oz, size) => {
    data.centre.push(c.x, 0, c.z)
    data.off.push(ox * c.s, oy * c.s, oz * c.s)
    data.seed.push(random() * 100); data.size.push(size)
  }
  for (const c of centres) {
    for (const tier of TIERS) {
      const cups = []
      for (let i = 0; i < tier.n; i++) {
        const a = i / tier.n * Math.PI * 2 + tier.r * .7
        cups.push([Math.cos(a) * tier.r, tier.y + .12, Math.sin(a) * tier.r])
        push(flame, c, cups[i][0], tier.y - .52, cups[i][2], 4.6 + random() * 1.6)
      }
      // Strings between neighbouring cups, sagging in one even curve.
      for (let i = 0; i < tier.n; i++) {
        const A = cups[i], B = cups[(i + 1) % tier.n]
        for (let k = 1; k < 7; k++) {
          const t = k / 7, sag = Math.sin(Math.PI * t) * .34
          push(crystal, c,
            A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag,
            A[2] + (B[2] - A[2]) * t, 1.7 + random() * 1.1)
        }
        // A string from high on the stem out to the cup.
        for (let k = 1; k < 5; k++) {
          const t = k / 5, sag = Math.sin(Math.PI * t) * .22
          push(crystal, c, A[0] * t, -1.55 + (A[1] + 1.55) * t - sag, A[2] * t,
            1.5 + random() * 1.0)
        }
      }
    }
    // Short drops under the widest ring.
    const tier = TIERS[2]
    for (let i = 0; i < tier.n; i++) {
      const a = i / tier.n * Math.PI * 2 + tier.r * .7
      for (let k = 1; k < 5; k++)
        push(crystal, c, Math.cos(a) * tier.r, tier.y - .1 - k * .24,
          Math.sin(a) * tier.r, 1.9 + random() * 1.2)
    }
  }
  return {near, far, crystal, flame, count: centres.length}
}
export function pointsGeo(THREE, data) {
  const g = new THREE.BufferGeometry()
  const n = data.seed.length
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute("aCentre", new THREE.Float32BufferAttribute(new Float32Array(data.centre), 3))
  g.setAttribute("aOff", new THREE.Float32BufferAttribute(new Float32Array(data.off), 3))
  g.setAttribute("aSeed", new THREE.Float32BufferAttribute(new Float32Array(data.seed), 1))
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(new Float32Array(data.size), 1))
  return g
}
// Round drops that hang in the air while we pass through the skin.
export function dropsGeo(THREE, random, count) {
  const data = {centre: [], off: [], seed: [], size: []}
  for (let i = 0; i < count; i++) {
    data.centre.push((random() - .5) * 17, -3.6 + random() * 7.2, -4 - random() * 42)
    data.off.push(0, 0, 0); data.seed.push(random() * 100)
    data.size.push(5 + random() * 6)
  }
  return pointsGeo(THREE, data)
}
