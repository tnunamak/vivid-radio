// Geometry for upside: one chandelier built once and instanced a hundred
// times, one small figure, one column. Everything is merged by hand so the
// whole hall is a handful of draws. The chandelier is built in its reflected
// pose: root at the mirror surface, stem running down, candles pointing
// down. When the room rolls half a turn it stands on the floor like a tree
// of light with its candles up, and nothing has to be rebuilt.
function merged(THREE, parts) {
  const pos = [], nor = [], idx = []
  let base = 0
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3()
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    m.compose(new THREE.Vector3(...(part.at || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(part.rot || [0, 0, 0]))),
      new THREE.Vector3(...(part.scale || [1, 1, 1])))
    nm.getNormalMatrix(m)
    const p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z)
    }
    for (let i = 0; i < p.count; i++) idx.push(base + i)
    base += p.count
    if (g !== part.geo) g.dispose()
    part.geo.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  out.setIndex(idx)
  return out
}
// A thin rod between two points, for arms and limbs.
function rod(THREE, a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
  const len = A.distanceTo(B), mid = A.clone().add(B).multiplyScalar(.5)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
  const e = new THREE.Euler().setFromQuaternion(q)
  return {geo: new THREE.CylinderGeometry(r, r, len, 5, 1), at: [mid.x, mid.y, mid.z], rot: [e.x, e.y, e.z]}
}
export function chandelierGeo(THREE) {
  const parts = []
  // Root boss at the mirror, stem down to the canopy.
  parts.push({geo: new THREE.SphereGeometry(.48, 10, 7), at: [0, -.25, 0], scale: [1, .55, 1]})
  parts.push({geo: new THREE.CylinderGeometry(.07, .11, 6.2, 6, 1), at: [0, -3.1, 0]})
  parts.push({geo: new THREE.SphereGeometry(.34, 10, 8), at: [0, -6.15, 0], scale: [1, 1.35, 1]})
  parts.push({geo: new THREE.ConeGeometry(.30, 1.1, 8), at: [0, -8.75, 0], rot: [Math.PI, 0, 0]})
  const tiers = [{r: 2.25, y: -6.65, n: 8, tube: .085}, {r: 1.38, y: -7.95, n: 6, tube: .065}]
  for (const tier of tiers) {
    parts.push({geo: new THREE.TorusGeometry(tier.r, tier.tube, 5, 24), at: [0, tier.y, 0], rot: [Math.PI / 2, 0, 0]})
    parts.push({geo: new THREE.TorusGeometry(tier.r * .62, tier.tube * .55, 4, 18), at: [0, tier.y + .42, 0], rot: [Math.PI / 2, 0, 0]})
    for (let i = 0; i < tier.n; i++) {
      const a = i / tier.n * Math.PI * 2 + tier.r
      const x = Math.cos(a) * tier.r, z = Math.sin(a) * tier.r
      // Arm from the heart out to the ring, then a candle pointing down.
      parts.push(rod(THREE, [0, -6.15, 0], [x, tier.y + .1, z], .045))
      parts.push({geo: new THREE.CylinderGeometry(.13, .05, .22, 8), at: [x, tier.y - .12, z]})
      parts.push({geo: new THREE.CylinderGeometry(.055, .055, .52, 6), at: [x, tier.y - .48, z]})
      const bx = Math.cos(a + .39) * tier.r, bz = Math.sin(a + .39) * tier.r
      parts.push(rod(THREE, [x, tier.y, z], [bx, tier.y - .55, bz], .022))
    }
  }
  return merged(THREE, parts)
}
export function figureGeo(THREE) {
  const parts = []
  // Feet at the origin, 1.7 tall: a wide white dress, torso, head, arms.
  parts.push({geo: new THREE.CylinderGeometry(.17, .58, 1.08, 26, 3, true), at: [0, .54, 0]})
  parts.push({geo: new THREE.TorusGeometry(.57, .035, 8, 30), at: [0, .03, 0], rot: [Math.PI / 2, 0, 0]})
  parts.push({geo: new THREE.CylinderGeometry(.145, .18, .46, 16), at: [0, 1.28, 0]})
  parts.push({geo: new THREE.TorusGeometry(.185, .04, 8, 22), at: [0, 1.07, 0], rot: [Math.PI / 2, 0, 0]})
  parts.push({geo: new THREE.SphereGeometry(.135, 18, 14), at: [0, 1.64, 0]})
  parts.push({geo: new THREE.SphereGeometry(.145, 18, 14), at: [0, 1.68, .045], scale: [1, 1.08, 1]})
  parts.push(rod(THREE, [-.17, 1.42, 0], [-.44, .98, .06], .045))
  parts.push(rod(THREE, [.17, 1.42, 0], [.44, .98, .06], .045))
  parts.push({geo: new THREE.SphereGeometry(.055, 10, 8), at: [-.44, .96, .06]})
  parts.push({geo: new THREE.SphereGeometry(.055, 10, 8), at: [.44, .96, .06]})
  return merged(THREE, parts)
}
export function columnGeo(THREE) {
  const parts = []
  parts.push({geo: new THREE.BoxGeometry(1.7, 1.0, 1.7), at: [0, .5, 0]})
  parts.push({geo: new THREE.CylinderGeometry(.62, .72, .7, 12), at: [0, 1.35, 0]})
  parts.push({geo: new THREE.CylinderGeometry(.50, .58, 13.6, 14, 1), at: [0, 8.5, 0]})
  parts.push({geo: new THREE.CylinderGeometry(.72, .54, .8, 12), at: [0, 15.7, 0]})
  parts.push({geo: new THREE.BoxGeometry(1.6, .9, 1.6), at: [0, 16.55, 0]})
  parts.push({geo: new THREE.BoxGeometry(1.9, .8, 1.9), at: [0, 17.4, 0]})
  return merged(THREE, parts)
}
// Wrap a base geometry as instanced, with per-instance place, size, phase.
export function instanced(THREE, base, places, sizes, phases) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = base.index
  g.setAttribute("position", base.attributes.position)
  g.setAttribute("normal", base.attributes.normal)
  g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(places), 3))
  g.setAttribute("aScale", new THREE.InstancedBufferAttribute(new Float32Array(sizes), 1))
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(new Float32Array(phases), 1))
  g.instanceCount = sizes.length
  return g
}
// Rows of chandeliers in the hall below the mirror, and the crystal and
// flame points that hang on them. Near rows keep to the sides so the calm
// dark centre behind the companion stays dark.
export function chandelierField(THREE, random, detail) {
  const places = [], sizes = [], phases = [], centres = []
  const rows = [-13.5, -8.5, -4.2, 4.2, 8.5, 13.5]
  const step = detail > .85 ? 7.5 : 9.5
  for (const x of rows) {
    for (let z = -34; z >= -196; z -= step) {
      const zz = z - Math.abs(x) * .55 + (random() - .5) * 2.2
      const s = .82 + random() * .5 + Math.max(0, (-zz - 90)) * .0016
      places.push(x + (random() - .5) * .8, 0, zz); sizes.push(s); phases.push(random() * 6.28)
      centres.push({x: places[places.length - 3], z: zz, s, ph: phases[phases.length - 1]})
    }
  }
  for (const x of [-15.5, 15.5]) for (let z = -16; z >= -30; z -= 7) {
    const s = .95 + random() * .35
    places.push(x, 0, z); sizes.push(s); phases.push(random() * 6.28)
    centres.push({x, z, s, ph: phases[phases.length - 1]})
  }
  const crystal = {centre: [], off: [], seed: [], size: []}
  const flame = {centre: [], off: [], seed: [], size: []}
  const per = detail > .85 ? 30 : 22
  for (const c of centres) {
    for (let i = 0; i < per; i++) {
      const tier = i % 3, r = (tier === 0 ? 2.25 : tier === 1 ? 1.38 : .8) * c.s
      const a = random() * Math.PI * 2
      const y = (tier === 0 ? -7.15 : tier === 1 ? -8.4 : -8.9) * c.s - random() * .5 * c.s
      crystal.centre.push(c.x, 0, c.z)
      crystal.off.push(Math.cos(a) * r, y, Math.sin(a) * r)
      crystal.seed.push(random() * 100); crystal.size.push(2.6 + random() * 3.4)
    }
    const tiers = [{r: 2.25, y: -7.45, n: 8}, {r: 1.38, y: -8.75, n: 6}]
    for (const tier of tiers) for (let i = 0; i < tier.n; i++) {
      const a = i / tier.n * Math.PI * 2 + tier.r
      flame.centre.push(c.x, 0, c.z)
      flame.off.push(Math.cos(a) * tier.r * c.s, tier.y * c.s, Math.sin(a) * tier.r * c.s)
      flame.seed.push(random() * 100); flame.size.push(5.5 + random() * 2.5)
    }
  }
  return {places, sizes, phases, crystal, flame, count: sizes.length}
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
export function scatter(THREE, random, count, box, sizeLo, sizeHi) {
  const data = {centre: [], off: [], seed: [], size: []}
  for (let i = 0; i < count; i++) {
    data.centre.push(box[0] + random() * (box[1] - box[0]), box[2] + random() * (box[3] - box[2]), box[4] + random() * (box[5] - box[4]))
    data.off.push(0, 0, 0); data.seed.push(random() * 100)
    data.size.push(sizeLo + random() * (sizeHi - sizeLo))
  }
  return pointsGeo(THREE, data)
}
