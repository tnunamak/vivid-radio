// Solid forms for the hammers world: merged primitives with a part number
// per vertex (0 wood, 1 felt, 2 bronze, 3 red underfelt, 4 black felt).
// Nothing here is a bare card: every form has thickness and a rounded edge
// somewhere, so it holds when the camera glides close over the strings.

function makeBuilder() {
  const pos = [], nor = [], part = []
  const push = (p, n, k) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); part.push(k) }
  // transform: scale, then rotate about x, then z, then translate
  const xf = (p, o) => {
    let x = p[0] * (o.sx ?? 1), y = p[1] * (o.sy ?? 1), z = p[2] * (o.sz ?? 1)
    const ax = o.rx ?? 0, az = o.rz ?? 0
    let c = Math.cos(ax), s = Math.sin(ax); const y1 = y * c - z * s, z1 = y * s + z * c; y = y1; z = z1
    c = Math.cos(az); s = Math.sin(az); const x1 = x * c - y * s, y2 = x * s + y * c; x = x1; y = y2
    return [x + (o.x ?? 0), y + (o.y ?? 0), z + (o.z ?? 0)]
  }
  const nxf = (n, o) => {
    let x = n[0], y = n[1], z = n[2]
    const ax = o.rx ?? 0, az = o.rz ?? 0
    let c = Math.cos(ax), s = Math.sin(ax); const y1 = y * c - z * s, z1 = y * s + z * c; y = y1; z = z1
    c = Math.cos(az); s = Math.sin(az); const x1 = x * c - y * s, y2 = x * s + y * c; x = x1; y = y2
    const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]
  }
  const tri = (a, b, c, na, nb, nc, o, k) => { push(xf(a, o), nxf(na, o), k); push(xf(b, o), nxf(nb, o), k); push(xf(c, o), nxf(nc, o), k) }
  return {
    box(o, k) { // unit box centred on origin, scaled by o.sx/sy/sz (full sizes)
      const h = .5, F = [
        [[0, 0, 1], [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]],
        [[0, 0, -1], [h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]],
        [[1, 0, 0], [h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]],
        [[-1, 0, 0], [-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]],
        [[0, 1, 0], [-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]],
        [[0, -1, 0], [-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]]]
      for (const [n, a, b, c, d] of F) { tri(a, b, c, n, n, n, o, k); tri(a, c, d, n, n, n, o, k) }
    },
    cyl(o, k, seg = 9) { // unit cylinder along y, radius .5, height 1, capped
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1)
        const n0 = [c0, 0, s0], n1 = [c1, 0, s1]
        tri([c0 * .5, -.5, s0 * .5], [c1 * .5, -.5, s1 * .5], [c1 * .5, .5, s1 * .5], n0, n1, n1, o, k)
        tri([c0 * .5, -.5, s0 * .5], [c1 * .5, .5, s1 * .5], [c0 * .5, .5, s0 * .5], n0, n1, n0, o, k)
        tri([0, .5, 0], [c0 * .5, .5, s0 * .5], [c1 * .5, .5, s1 * .5], [0, 1, 0], [0, 1, 0], [0, 1, 0], o, k)
        tri([0, -.5, 0], [c1 * .5, -.5, s1 * .5], [c0 * .5, -.5, s0 * .5], [0, -1, 0], [0, -1, 0], [0, -1, 0], o, k)
      }
    },
    ball(o, k, seg = 11, rings = 8) { // unit sphere, scaled by o.sx/sy/sz (radii)
      for (let j = 0; j < rings; j++) {
        const p0 = j / rings * Math.PI, p1 = (j + 1) / rings * Math.PI
        for (let i = 0; i < seg; i++) {
          const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2
          const P = (p, a) => [Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a)]
          const A = P(p0, a0), B = P(p0, a1), C = P(p1, a1), D = P(p1, a0)
          tri(A, D, C, A, D, C, o, k); tri(A, C, B, A, C, B, o, k)
        }
      }
    },
    build(THREE) {
      const g = new THREE.BufferGeometry()
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3))
      g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1))
      return g
    }
  }
}

// One hammer, pivot at the flange (origin), neck rising 7.2, felt head on top.
// The vertex shader swings the whole form about x toward its string.
export function hammerGeometry(THREE) {
  const b = makeBuilder()
  b.box({sx: .62, sy: .55, sz: .8, y: .1}, 0)                    // flange block
  b.cyl({sx: .34, sy: .5, sz: .34, y: .45, rx: Math.PI / 2}, 2, 8) // pivot pin, bronze
  b.cyl({sx: .17, sy: 6.9, sz: .17, y: 3.85}, 0, 8)              // slender wooden neck
  b.cyl({sx: .3, sy: .5, sz: .3, y: 6.95}, 0, 8)                 // collar under the head
  b.ball({sx: .34, sy: .78, sz: .58, y: 7.62}, 1)                // white felt head
  b.ball({sx: .35, sy: .3, sz: .59, y: 7.12}, 3)                 // red underfelt band
  return b.build(THREE)
}

// One damper: black felt block that rests on its string, wire dropping away
// below it. Origin at the centre of the block; the shader lifts it.
export function damperGeometry(THREE) {
  const b = makeBuilder()
  b.box({sx: .56, sy: .95, sz: .85}, 4)
  b.ball({sx: .3, sy: .22, sz: .44, y: .5}, 4, 9, 6)             // softened top
  b.cyl({sx: .07, sy: 5.2, sz: .07, y: -3.05}, 2, 6)             // damper wire
  b.box({sx: .3, sy: .4, sz: .3, y: -5.75}, 0)                   // underlever block
  return b.build(THREE)
}

// The bronze iron-frame bridge the walker crosses: a curved beam of short
// box lengths following the soundboard's rise, so it is solid from above.
export function bridgeGeometry(THREE) {
  const b = makeBuilder(), N = 44
  for (let i = 0; i < N; i++) {
    const x0 = -50 + 100 * i / N, x1 = -50 + 100 * (i + 1) / N, xm = (x0 + x1) / 2
    const y = x => -1.55 + 4.6 * Math.pow(Math.abs(x) / 52, 2.6)
    const slope = Math.atan2(y(x1) - y(x0), x1 - x0)
    b.box({sx: (x1 - x0) * 1.06, sy: 2.5, sz: 2.1, x: xm, y: y(xm), rz: slope}, 2)
    b.box({sx: (x1 - x0) * 1.06, sy: .42, sz: 4.4, x: xm, y: y(xm) + 1.42, rz: slope}, 2) // top rail
  }
  return b.build(THREE)
}

// The tiny walker: coat, head, hat brim, one arm forward holding the lantern
// out. Legs are separate so they can swing; this is the body above the hips.
export function walkerGeometry(THREE) {
  const b = makeBuilder()
  b.cyl({sx: .52, sy: 1.05, sz: .4, y: .55}, 0, 10)              // long coat
  b.ball({sx: .3, sy: .34, sz: .3, y: 1.32}, 1, 10, 8)           // head
  b.cyl({sx: .62, sy: .07, sz: .62, y: 1.56}, 4, 12)             // hat brim
  b.cyl({sx: .36, sy: .34, sz: .36, y: 1.74}, 4, 10)             // hat crown
  b.cyl({sx: .13, sy: .85, sz: .13, x: .34, y: .82, rz: -.7}, 0, 7)  // arm to the lantern
  b.cyl({sx: .13, sy: .8, sz: .13, x: -.32, y: .72, rz: .35}, 0, 7)  // other arm
  b.box({sx: .56, sy: .16, sz: .44, y: .98}, 3)                  // scarf band
  return b.build(THREE)
}

export function legGeometry(THREE) {
  const b = makeBuilder()
  b.cyl({sx: .17, sy: .95, sz: .17, y: -.48}, 4, 7)
  b.box({sx: .2, sy: .12, sz: .42, y: -.97, z: .1}, 4)           // boot
  return b.build(THREE)
}
