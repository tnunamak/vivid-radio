// A small merged-geometry builder for the marble machine: rails swept as
// tubes, posts, planks, funnels, baskets, bells and wheels in one draw.
// Every vertex carries a tint, a pivot and a move kind for the shader.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = a => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const addScaled = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s,
  a[2] + b[2] * s]

export function makeBuilder() {
  const pos = [], nor = [], tint = [], pivot = [], move = [], idx = []
  let base = 0
  const vert = (p, n, t, piv, mv) => {
    pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2])
    tint.push(t[0], t[1], t[2])
    pivot.push(piv ? piv[0] : 0, piv ? piv[1] : 0, piv ? piv[2] : 0)
    move.push(mv ? mv[0] : 0, mv ? mv[1] : 0)
    return base++
  }
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d)

  // A box, turned about z then y, for planks, sleepers and platforms.
  function box(c, s, t, mv, piv, rotZ, rotY) {
    const cz = Math.cos(rotZ || 0), sz = Math.sin(rotZ || 0)
    const cy = Math.cos(rotY || 0), sy = Math.sin(rotY || 0)
    const turn = v => {
      const x = cz * v[0] - sz * v[1], y = sz * v[0] + cz * v[1]
      return [cy * x + sy * v[2], y, -sy * x + cy * v[2]]
    }
    const faces = [
      [[1, 0, 0], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]],
      [[-1, 0, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]],
      [[0, 1, 0], [-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]],
      [[0, -1, 0], [-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]],
      [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
      [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]
    for (const f of faces) {
      const ids = []
      for (let k = 1; k <= 4; k++) {
        const local = [f[k][0] * s[0] / 2, f[k][1] * s[1] / 2,
          f[k][2] * s[2] / 2]
        const r = turn(local)
        ids.push(vert([c[0] + r[0], c[1] + r[1], c[2] + r[2]],
          turn(f[0]), t, piv, mv))
      }
      quad(ids[0], ids[1], ids[2], ids[3])
    }
  }

  // An open cylinder between two points: posts, braces, spokes, pins.
  function rod(a, b, r, t, mv, piv, seg) {
    seg = seg || 6
    const axis = norm(sub(b, a))
    const ref = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    const side = norm(cross(axis, ref))
    const up = cross(side, axis)
    const ringA = [], ringB = []
    for (let i = 0; i <= seg; i++) {
      const th = i / seg * Math.PI * 2
      const n = [side[0] * Math.cos(th) + up[0] * Math.sin(th),
        side[1] * Math.cos(th) + up[1] * Math.sin(th),
        side[2] * Math.cos(th) + up[2] * Math.sin(th)]
      ringA.push(vert(addScaled(a, n, r), n, t, piv, mv))
      ringB.push(vert(addScaled(b, n, r), n, t, piv, mv))
    }
    for (let i = 0; i < seg; i++) {
      quad(ringA[i], ringB[i], ringB[i + 1], ringA[i + 1])
    }
  }

  // A tube swept along a list of points: the rails.
  function tube(points, r, t, mv, piv, seg) {
    seg = seg || 6
    const rings = []
    for (let j = 0; j < points.length; j++) {
      const p = points[j]
      const pPrev = points[Math.max(0, j - 1)]
      const pNext = points[Math.min(points.length - 1, j + 1)]
      const axis = norm(sub(pNext, pPrev))
      const ref = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
      const side = norm(cross(axis, ref))
      const up = cross(side, axis)
      const ring = []
      for (let i = 0; i <= seg; i++) {
        const th = i / seg * Math.PI * 2
        const n = [side[0] * Math.cos(th) + up[0] * Math.sin(th),
          side[1] * Math.cos(th) + up[1] * Math.sin(th),
          side[2] * Math.cos(th) + up[2] * Math.sin(th)]
        ring.push(vert(addScaled(p, n, r), n, t, piv, mv))
      }
      rings.push(ring)
    }
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let i = 0; i < seg; i++) {
        quad(rings[j][i], rings[j + 1][i], rings[j + 1][i + 1],
          rings[j][i + 1])
      }
    }
  }

  // A surface of revolution about y: funnels, baskets, bells, cups.
  // profile is a list of [radius, y] from bottom to top.
  function lathe(c, profile, t, mv, piv, seg) {
    seg = seg || 28
    const rings = []
    for (let j = 0; j < profile.length; j++) {
      const r0 = profile[j][0], y0 = profile[j][1]
      const pPrev = profile[Math.max(0, j - 1)]
      const pNext = profile[Math.min(profile.length - 1, j + 1)]
      const dr = pNext[0] - pPrev[0], dy = pNext[1] - pPrev[1]
      const nl = Math.hypot(dy, dr) || 1
      const ring = []
      for (let i = 0; i <= seg; i++) {
        const th = i / seg * Math.PI * 2
        const co = Math.cos(th), si = Math.sin(th)
        const n = [co * dy / nl, -dr / nl, si * dy / nl]
        ring.push(vert([c[0] + co * r0, c[1] + y0, c[2] + si * r0],
          n, t, piv, mv))
      }
      rings.push(ring)
    }
    for (let j = 0; j + 1 < rings.length; j++) {
      for (let i = 0; i < seg; i++) {
        quad(rings[j][i], rings[j + 1][i], rings[j + 1][i + 1],
          rings[j][i + 1])
      }
    }
  }

  // A ring in the xy plane: wheel rims, basket bands, funnel lips.
  function ring(c, bigR, r, t, mv, piv, seg) {
    seg = seg || 40
    const rings = []
    for (let j = 0; j <= seg; j++) {
      const th = j / seg * Math.PI * 2
      const co = Math.cos(th), si = Math.sin(th)
      const row = []
      for (let i = 0; i <= 6; i++) {
        const ph = i / 6 * Math.PI * 2
        const n = [co * Math.cos(ph), si * Math.cos(ph), Math.sin(ph)]
        row.push(vert([c[0] + (bigR + r * Math.cos(ph)) * co,
          c[1] + (bigR + r * Math.cos(ph)) * si, c[2] + r * Math.sin(ph)],
          n, t, piv, mv))
      }
      rings.push(row)
    }
    for (let j = 0; j < seg; j++) {
      for (let i = 0; i < 6; i++) {
        quad(rings[j][i], rings[j + 1][i], rings[j + 1][i + 1],
          rings[j][i + 1])
      }
    }
  }

  // A plain sphere, squashed if asked: pins, the watcher's head and hands.
  function ball(c, r, t, mv, piv, squashY) {
    const seg = 12, rows = 8, rings = []
    for (let j = 0; j <= rows; j++) {
      const ph = j / rows * Math.PI
      const row = []
      for (let i = 0; i <= seg; i++) {
        const th = i / seg * Math.PI * 2
        const n = [Math.sin(ph) * Math.cos(th), Math.cos(ph),
          Math.sin(ph) * Math.sin(th)]
        row.push(vert([c[0] + n[0] * r, c[1] + n[1] * r * (squashY || 1),
          c[2] + n[2] * r], n, t, piv, mv))
      }
      rings.push(row)
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < seg; i++) {
        quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1],
          rings[j + 1][i])
      }
    }
  }

  function build(THREE) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
    geo.setAttribute("aTint", new THREE.Float32BufferAttribute(tint, 3))
    geo.setAttribute("aPivot", new THREE.Float32BufferAttribute(pivot, 3))
    geo.setAttribute("aMove", new THREE.Float32BufferAttribute(move, 2))
    geo.setIndex(idx)
    return geo
  }
  return {box, rod, tube, lathe, ring, ball, build,
    get triangles() { return idx.length / 3 }}
}
