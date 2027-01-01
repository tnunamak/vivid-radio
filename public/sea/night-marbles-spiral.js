// Marbles, round two: the spiral itself, its wood, and the small people.
// One great helix of polished wood, twelve turns round an empty middle,
// seen from inside. Everything here is built by rule; no files, no clocks.
export const R = 72, TURNS = 12, PITCH = 13, TOP = 78, PHASE = 3.558
export const GAP_U = 6.76, GATE_U = 0.12, PERSON_U = 2.263
const TAU = Math.PI * 2

// A point on the track: u in turns from the top gate, lane across in metres.
export function helix(u, lane, out) {
  const th = PHASE + u * TAU, r = R + lane
  out.set(Math.cos(th) * r, TOP - PITCH * u, Math.sin(th) * r)
  return out
}
export function helixTheta(u) { return PHASE + u * TAU }

// The track: a broad polished ribbon with three grooves, a lit edge, thin
// skirts, and a true gap cut in the outer lane part-way down. One geometry;
// aInfo carries (turns along, across -1..1, kind: 0 top, 1 side, 2 underside).
export function buildTrack(THREE) {
  const per = 96, rings = TURNS * per + 1, half = 4.5
  const across = [-1, -0.78, -0.53, -0.27, 0, 0.27, 0.53, 0.78, 1]
  const lift = a => 0.55 * a + 0.34 * a * a -
    0.30 * Math.exp(-Math.pow((Math.abs(a) - 0.53) / 0.16, 2)) -
    0.22 * Math.exp(-Math.pow(a / 0.15, 2))
  const pos = [], nor = [], info = [], idx = []
  const P = new THREE.Vector3(), T = new THREE.Vector3()
  const ringStart = []
  for (let i = 0; i < rings; i++) {
    const u = i / per, th = helixTheta(u)
    ringStart.push(pos.length / 3)
    const radial = [Math.cos(th), 0, Math.sin(th)]
    for (const a of across) {           // top surface
      helix(u, a * half, P)
      pos.push(P.x, P.y + lift(a), P.z)
      nor.push(-radial[0] * 0.18, 1, -radial[2] * 0.18)
      info.push(u, a, 0)
    }
    for (const a of [-1, 1]) {          // skirts, then underside corners
      helix(u, a * half, P)
      pos.push(P.x, P.y + lift(a) - 1.15, P.z)
      nor.push(radial[0] * a, 0.12, radial[2] * a)
      info.push(u, a, 1)
    }
    for (const a of [-1, 1]) {
      helix(u, a * half, P)
      pos.push(P.x, P.y + lift(a) - 1.15, P.z)
      nor.push(0, -1, 0)
      info.push(u, a, 2)
    }
  }
  const W = across.length, SK = W, UN = W + 2
  for (let i = 0; i < rings - 1; i++) {
    const u = i / per, a0 = ringStart[i], b0 = ringStart[i + 1]
    const inGap = u > GAP_U - 0.017 && u < GAP_U + 0.016
    for (let j = 0; j < W - 1; j++) {
      if (inGap && across[j] > 0.2) continue   // the gap in the outer lane
      idx.push(a0 + j, b0 + j, a0 + j + 1, b0 + j, b0 + j + 1, a0 + j + 1)
    }
    // inner skirt, outer skirt, underside
    idx.push(a0, a0 + SK, b0, b0, a0 + SK, b0 + SK)
    idx.push(a0 + W - 1, b0 + W - 1, a0 + SK + 1,
      b0 + W - 1, b0 + SK + 1, a0 + SK + 1)
    idx.push(a0 + UN, b0 + UN, a0 + UN + 1, b0 + UN, b0 + UN + 1, a0 + UN + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 3))
  g.setIndex(idx)
  return g
}

// Small people and still woodwork, merged into one geometry with colours:
// a dark silhouette with a warm rim from the glow and the ball's light.
export function mergeParts(THREE, parts) {
  const pos = [], nor = [], col = []
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3()
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo
    m.compose(part.at, part.rot || new THREE.Quaternion(),
      part.scale || new THREE.Vector3(1, 1, 1))
    nm.getNormalMatrix(m)
    const p = g.getAttribute("position"), n = g.getAttribute("normal")
    const v = new THREE.Vector3(), w = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m)
      w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize()
      pos.push(v.x, v.y, v.z); nor.push(w.x, w.y, w.z)
      col.push(part.col[0], part.col[1], part.col[2])
    }
    if (g !== part.geo) g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3))
  return g
}

const q = (THREE, x, y, z) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z))

// One tiny person, feet at the origin, facing +z: coat, head, arms.
// `reach` lifts one arm, as if opening a gate or holding a basket up.
export function figureParts(THREE, coat, reach) {
  const skin = [0.30, 0.19, 0.12], dark = [0.05, 0.04, 0.05]
  const parts = [
    {geo: new THREE.CylinderGeometry(0.16, 0.34, 1.05, 10),
      at: new THREE.Vector3(0, 0.62, 0), col: coat},
    {geo: new THREE.SphereGeometry(0.21, 12, 9),
      at: new THREE.Vector3(0, 1.38, 0), col: skin},
    {geo: new THREE.CylinderGeometry(0.23, 0.25, 0.16, 10),
      at: new THREE.Vector3(0, 1.55, 0), col: dark},
    {geo: new THREE.CylinderGeometry(0.055, 0.07, 0.72, 6),
      at: new THREE.Vector3(-0.34, 0.92, 0.05), rot: q(THREE, 0.25, 0, 0.5),
      col: coat},
    {geo: new THREE.CylinderGeometry(0.055, 0.07, 0.72, 6),
      at: new THREE.Vector3(0.36, reach ? 1.28 : 0.92, 0.10),
      rot: q(THREE, reach ? -0.9 : 0.25, 0, reach ? -0.7 : -0.5), col: coat},
    {geo: new THREE.CylinderGeometry(0.07, 0.09, 0.42, 6),
      at: new THREE.Vector3(-0.13, 0.10, 0.02), col: dark},
    {geo: new THREE.CylinderGeometry(0.07, 0.09, 0.42, 6),
      at: new THREE.Vector3(0.13, 0.10, -0.02), col: dark},
  ]
  return parts
}

