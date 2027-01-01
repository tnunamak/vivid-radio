// Land and the small things on it, built by rule. No files, no textures.
// Colours are linear albedos; the prop shader does the lighting, and
// aSway bends grass and leaves in the vertex shader.
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

// One island: a gently domed top, a clean rim, and a tapering underside
// of ledged rock strata with a drifted point. aZone 0 = top, 1 = underside.
export function islandGeo(THREE, R, depth, seedN) {
  const seg = 56, pos = [], zone = [], top = [], idx = [], ringStart = []
  const wob = a => 1 + .085 * Math.sin(a * 3 + seedN * 7.) + .05 * Math.sin(a * 7 - seedN * 3.)
    + .028 * Math.sin(a * 13 + seedN * 11.)
  const topRings = [0, .26, .48, .68, .84, .94, 1]
  for (let ri = 0; ri < topRings.length; ri++) {
    ringStart.push(pos.length / 3)
    const f = topRings[ri]
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, rr = f * R * (f > .9 ? wob(a) : 1 + (wob(a) - 1) * f * .5)
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr
      const y = R * .115 * (1 - f * f) + (f > 0 ? .22 * Math.sin(a * 5 + seedN * 9.) * f : 0)
      pos.push(x, y, z); zone.push(0); top.push(x / R, z / R)
    }
  }
  const underSteps = 13
  for (let si = 1; si <= underSteps; si++) {
    ringStart.push(pos.length / 3)
    const t = si / underSteps
    const ledge = 1 + .095 * Math.sin(t * 30. + seedN * 4.) + .05 * Math.sin(t * 57.)
    const baseR = R * Math.pow(1 - t, .66) * ledge
    const drift = depth * .17 * t * t
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2
      const rr = Math.max(baseR * wob(a) * (1 + .16 * Math.sin(a * 9 + t * 7 + seedN * 5.)
        + .05 * Math.sin(a * 17 - t * 11.)), .001)
      pos.push(Math.cos(a) * rr + drift * Math.cos(seedN * 4.),
        -depth * Math.pow(t, 1.10), Math.sin(a) * rr + drift * Math.sin(seedN * 4.))
      zone.push(1); top.push(0, 0)
    }
  }
  const rings = ringStart.length
  for (let ri = 0; ri < rings - 1; ri++) {
    for (let i = 0; i < seg; i++) {
      const a = ringStart[ri] + i, b = a + 1, c = ringStart[ri + 1] + i, d = c + 1
      if (ri === 0) idx.push(a, d, c)
      else idx.push(a, b, c, b, d, c)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aZone', new THREE.Float32BufferAttribute(zone, 1))
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// A bag of small solid things merged into one geometry with vertex colour.
export class Bag {
  constructor(THREE) {
    this.THREE = THREE; this.pos = []; this.nor = []; this.col = []
    this.glow = []; this.sway = []
  }
  add(geo, x, y, z, sx, sy, sz, color, o = {}) {
    const THREE = this.THREE
    const g = geo.index ? geo.toNonIndexed() : geo
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)),
      new THREE.Vector3(sx, sy, sz))
    g.applyMatrix4(m)
    const p = g.attributes.position, n = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i)
      this.pos.push(px, py, pz)
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i))
      const v = .92 + .16 * hash(this.pos.length * .37 + (o.seed || 0))
      this.col.push(color[0] * v, color[1] * v, color[2] * v)
      this.glow.push(o.glow || 0)
      const sw = o.sway ? Math.max(0, Math.min(1, (py - (o.swayBase || 0)) / (o.swayH || 1))) : 0
      this.sway.push(sw * (o.sway || 0))
    }
    g.dispose(); if (g !== geo) geo.dispose()
    return this
  }
  box(w, h, d, x, y, z, color, o) { return this.add(new this.THREE.BoxGeometry(1, 1, 1), x, y, z, w, h, d, color, o) }
  ball(rx, ry, rz, x, y, z, color, o) { return this.add(new this.THREE.SphereGeometry(1, 14, 10), x, y, z, rx, ry, rz, color, o) }
  cone(r, h, x, y, z, color, o = {}) { return this.add(new this.THREE.ConeGeometry(1, 1, o.seg || 11), x, y, z, r, h, r, color, o) }
  cyl(r, h, x, y, z, color, o = {}) { return this.add(new this.THREE.CylinderGeometry(1, 1, 1, o.seg || 10), x, y, z, r, h, r, color, o) }
  // A gable roof: length along x, ridge along x, base at y.
  roof(len, wid, h, x, y, z, color, o = {}) {
    const THREE = this.THREE, L = len / 2, W = wid / 2
    const v = [[-L, 0, -W], [L, 0, -W], [L, 0, W], [-L, 0, W], [-L, h, 0], [L, h, 0]]
    const faces = [[4, 5, 1, 0], [5, 4, 3, 2], [4, 0, 3], [5, 2, 1], [0, 1, 2, 3]]
    const pos = [], nor = []
    for (const f of faces) {
      const tris = f.length === 4 ? [[f[0], f[1], f[2]], [f[0], f[2], f[3]]] : [f]
      for (const t of tris) {
        const A = v[t[0]], B = v[t[1]], C = v[t[2]]
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2]
        const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
        const il = 1 / Math.max(1e-6, Math.hypot(nx, ny, nz)); nx *= il; ny *= il; nz *= il
        for (const k of t) { pos.push(v[k][0], v[k][1], v[k][2]); nor.push(nx, ny, nz) }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    return this.add(g, x, y, z, 1, 1, 1, color, o)
  }
  build() {
    const g = new this.THREE.BufferGeometry()
    g.setAttribute('position', new this.THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new this.THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('aColor', new this.THREE.Float32BufferAttribute(this.col, 3))
    g.setAttribute('aGlow', new this.THREE.Float32BufferAttribute(this.glow, 1))
    g.setAttribute('aSway', new this.THREE.Float32BufferAttribute(this.sway, 1))
    return g
  }
}

const WHITE = [.66, .61, .54], VERMILION = [.60, .11, .05], DARKWOOD = [.17, .11, .065]
const MOSS_D = [.065, .155, .055], MOSS = [.135, .275, .10], LEAF = [.20, .36, .13]
const STONE = [.42, .40, .37], STONE_D = [.28, .26, .24]
const GOLD = [.58, .40, .13], BRONZE = [.46, .30, .12], INK = [.045, .04, .05]
const LAMP = [1.55, .98, .46]

function cypress(bag, x, z, h, y0 = 0) {
  bag.cyl(.22, 1.7, x, y0 + .85, z, DARKWOOD)
  bag.cone(1.2, h * .62, x, y0 + 1.3 + h * .31, z, MOSS_D, {sway: .25, swayBase: y0, swayH: h})
  bag.cone(.84, h * .5, x, y0 + 1.3 + h * .62, z, MOSS_D, {sway: .35, swayBase: y0, swayH: h})
  bag.cone(.44, h * .34, x, y0 + 1.3 + h * .88, z, MOSS, {sway: .5, swayBase: y0, swayH: h})
}
// Grass that moves: many small tapered tufts, tips swaying in the shader.
function grass(bag, R, random, count, avoid) {
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, rr = Math.sqrt(random()) * R * .92
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr
    if (avoid && avoid(x, z)) continue
    const h = .9 + random() * 1.15
    const c = random() < .22 ? [.36, .38, .15] : (random() < .5 ? MOSS : LEAF)
    bag.cone(.34 + random() * .22, h, x, h * .42, z, c,
      {seg: 5, rz: (random() - .5) * .3, seed: i * 1.7, sway: 1, swayBase: 0, swayH: h})
  }
}
// Roots gripping the rim and hanging into the air below it.
function roots(bag, R, random, count) {
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2
    const x = Math.cos(a) * R * .93, z = Math.sin(a) * R * .93
    const len = 3.6 + random() * 5.2
    bag.cyl(.15 + random() * .13, len, x, -len * .32, z, [.15, .105, .07],
      {seg: 5, rx: Math.sin(a) * .38, rz: -Math.cos(a) * .38, seed: i})
  }
}
function rocks(bag, R, random, count, y0 = 0) {
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2, rr = R * (.55 + random() * .4)
    const s = .7 + random() * 1.5
    bag.ball(s, s * .62, s * .8, Math.cos(a) * rr, y0 + s * .3, Math.sin(a) * rr,
      random() < .4 ? STONE_D : STONE, {ry: a, seed: i * 2.3})
  }
}

// The things standing on each island, by kind:
// 0 lit house, 1 one great old tree, 2 waterfall rock,
// 3 tiny railway halt, 4 bell tower, 5 the pool.
export function propsGeo(THREE, kind, R, random) {
  const bag = new Bag(THREE)
  if (kind === 0) {
    const y0 = R * .085
    bag.box(8.2, 5.0, 6.2, -2.2, 2.5 + y0, -1.2, WHITE)
    bag.roof(9.6, 7.6, 3.3, -2.2, 5.0 + y0, -1.2, VERMILION)
    bag.box(1.25, 2.5, .2, -2.2, 1.25 + y0, 1.95, DARKWOOD)
    for (const wx of [-5.4, 1.0]) {
      bag.box(1.35, 1.55, .18, wx, 3.15 + y0, 1.95, LAMP, {glow: 1.6})
      bag.box(.14, 1.55, .22, wx, 3.15 + y0, 1.95, DARKWOOD)
      bag.box(1.35, .14, .22, wx, 3.15 + y0, 1.95, DARKWOOD)
      bag.box(1.5, .16, .22, wx, 3.98 + y0, 1.95, DARKWOOD)
    }
    bag.box(.18, 1.3, 1.2, 1.95, 3.0 + y0, -1.2, LAMP, {glow: 1.3})
    bag.box(.85, 2.1, .85, 1.2, 7.4 + y0, -1.2, STONE)
    bag.box(3.4, .3, 2.2, -2.2, .15 + y0, 3.4, STONE_D)
    cypress(bag, 6.4, -4.2, 13.5)
    cypress(bag, 8.6, .6, 10)
    grass(bag, R, random, 150, (x, z) => Math.hypot(x + 2.2, z + 1.2) < 5.6)
    roots(bag, R, random, 24)
    rocks(bag, R, random, 6)
  } else if (kind === 1) {
    // One large old tree: leaning trunk, three great limbs, layered crown.
    const tx = -1.5, tz = -.5
    bag.cyl(1.05, 7.5, tx, 3.4, tz, [.20, .135, .085], {rz: .13, seg: 9})
    bag.cyl(.62, 6.4, tx + 2.3, 8.2, tz + .4, [.20, .135, .085], {rz: -.72, seg: 8})
    bag.cyl(.55, 6.0, tx - 2.6, 8.6, tz - .6, [.18, .12, .075], {rz: .82, seg: 8})
    bag.cyl(.48, 5.6, tx + .4, 9.6, tz - 1.8, [.18, .12, .075], {rx: .62, seg: 8})
    for (const [dx, dy, dz, s] of [[0, 12.2, 0, 6.9], [5.2, 10.0, 1.4, 5.1], [-5.6, 10.6, -1.6, 5.5],
        [2.0, 14.6, -2.4, 4.7], [-3.0, 14.0, 2.6, 4.3]]) {
      bag.ball(s, s * .58, s * .9, tx + dx, dy, tz + dz, MOSS,
        {seed: dx * 3 + dy, sway: .30, swayBase: 6, swayH: 12})
      bag.ball(s * .62, s * .40, s * .58, tx + dx + s * .4, dy + s * .34, tz + dz - s * .3, LEAF,
        {seed: dy * 2, sway: .42, swayBase: 6, swayH: 12})
    }
    for (let i = 0; i < 9; i++) {           // hanging moss strands
      const a = i / 9 * Math.PI * 2
      bag.cone(.30, 3.4 + hash(i * 4.1) * 2.2, tx + Math.cos(a) * 4.6, 8.3, tz + Math.sin(a) * 4.2,
        [.16, .30, .13], {seg: 5, rx: Math.PI, sway: .8, swayBase: 6, swayH: 8, seed: i})
    }
    bag.ball(.55, .42, .55, tx + 3.1, 5.9, tz + 2.6, LAMP, {glow: 1.5})   // a lantern in the branches
    grass(bag, R, random, 170, (x, z) => Math.hypot(x - tx, z - tz) < 2.0)
    roots(bag, R, random, 30)
    rocks(bag, R, random, 8)
  } else if (kind === 2) {
    // Layered rock with a spring at its lip; the fall itself is a ribbon.
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + .4
      const s = 1.6 + hash(i * 5.3) * 2.2
      bag.ball(s, s * .72, s * .85, Math.cos(a) * R * .62, s * .34, Math.sin(a) * R * .62,
        i % 2 ? STONE : STONE_D, {ry: a, seed: i * 3.1})
    }
    bag.ball(3.4, 2.0, 2.8, -R * .38, 1.1, -R * .30, STONE_D, {seed: 4})
    bag.ball(2.4, 1.5, 2.0, -R * .55, 2.2, -R * .18, STONE, {seed: 7})
    cypress(bag, -R * .62, R * .34, 9.5)
    cypress(bag, R * .30, -R * .66, 7.5)
    grass(bag, R, random, 80, (x, z) => Math.abs(x - R * .42) < 2.4 && z > 0)
    roots(bag, R, random, 32)
  } else if (kind === 3) {
    const y0 = R * .06
    bag.box(R * 1.7, 1.15, 5.4, 0, .58 + y0, R * .16, STONE)                 // platform
    bag.box(6.8, 3.9, 4.4, -R * .36, 3.1 + y0, R * .16, [.54, .47, .40])     // shelter
    bag.roof(7.8, 5.6, 1.7, -R * .36, 5.05 + y0, R * .16, [.26, .20, .18])
    bag.box(1.35, 1.6, .18, -R * .36, 3.5 + y0, R * .16 + 2.25, LAMP, {glow: 1.2})
    bag.box(3.6, .24, .95, R * .16, 2.0 + y0, R * .16, DARKWOOD)             // bench
    bag.box(.24, .85, .85, R * .16 - 1.4, 1.55 + y0, R * .16, INK)
    bag.box(.24, .85, .85, R * .16 + 1.4, 1.55 + y0, R * .16, INK)
    bag.cyl(.14, 6.2, R * .55, 4.2 + y0, R * .16, INK)                       // the one lamp
    bag.ball(.58, .68, .58, R * .55, 7.65 + y0, R * .16, LAMP, {glow: 2.4})
    bag.cone(.95, .9, R * .55, 8.55 + y0, R * .16, INK)
    bag.cyl(.12, 4.8, R * .82, 2.4 + y0, R * .16, DARKWOOD)                  // sign post
    bag.box(2.9, .85, .15, R * .82, 4.5 + y0, R * .16, WHITE)
    for (const dz of [-.92, .92])
      bag.box(R * 2.05, .24, .32, 0, .42 + y0, R * .16 + 4.3 + dz, [.34, .34, .37])
    for (let i = 0; i < 15; i++)
      bag.box(.6, .17, 2.9, -R * .98 + i * R * .14, .20 + y0, R * .16 + 4.3, DARKWOOD)
    cypress(bag, -R * .80, -R * .48, 9.5)
    grass(bag, R, random, 70, (x, z) => z > R * .02 && z < R * .75)
    roots(bag, R, random, 22)
  } else if (kind === 4) {
    // A bell tower of pale stone, arched openings, the bell showing.
    const y0 = R * .05, tx = -.6, tz = -.8
    bag.box(5.6, 1.4, 5.6, tx, .7 + y0, tz, STONE_D)
    bag.box(4.7, 8.6, 4.7, tx, 5.7 + y0, tz, [.56, .50, .43])
    bag.box(5.3, .8, 5.3, tx, 10.3 + y0, tz, STONE)
    for (const [ox, oz, ry] of [[0, 2.38, 0], [0, -2.38, 0], [2.38, 0, Math.PI / 2], [-2.38, 0, Math.PI / 2]]) {
      bag.box(1.7, 3.2, .22, tx + ox, 8.3 + y0, tz + oz, [.075, .06, .09], {ry})
      bag.cyl(.85, .22, tx + ox, 9.9 + y0, tz + oz, [.075, .06, .09], {rx: Math.PI / 2, ry})
    }
    bag.cone(1.25, 2.1, tx, 8.55 + y0, tz, BRONZE)                           // the bell
    bag.ball(1.08, .62, 1.08, tx, 7.7 + y0, tz, BRONZE)
    bag.box(1.15, 2.3, .2, tx, 2.3 + y0, tz + 2.38, DARKWOOD)
    bag.box(.95, 1.25, .18, tx + 1.45, 5.6 + y0, tz + 2.38, LAMP, {glow: 1.0})
    bag.cone(4.15, 4.4, tx, 12.8 + y0, tz, [.30, .16, .20], {seg: 4, ry: Math.PI / 4})
    bag.ball(.42, .42, .42, tx, 15.2 + y0, tz, GOLD)
    cypress(bag, R * .62, -R * .40, 10.5)
    cypress(bag, -R * .70, R * .42, 8)
    grass(bag, R, random, 90, (x, z) => Math.hypot(x - tx, z - tz) < 4.4)
    roots(bag, R, random, 24)
    rocks(bag, R, random, 5)
  } else {
    // Only a pool: a rim of wet rocks and reeds round still water.
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + hash(i * 6.7) * .16
      const s = .9 + hash(i * 3.9) * 1.5
      bag.ball(s, s * .6, s * .82, Math.cos(a) * R * .86, s * .30, Math.sin(a) * R * .86,
        i % 3 ? STONE : STONE_D, {ry: a, seed: i * 1.9})
    }
    for (let i = 0; i < 46; i++) {
      const a = random() * Math.PI * 2, rr = R * (.76 + random() * .16)
      const h = 2.0 + random() * 1.8
      bag.cone(.13, h, Math.cos(a) * rr, h * .45, Math.sin(a) * rr, [.17, .32, .13],
        {seg: 5, rz: (random() - .5) * .24, seed: i, sway: 1, swayBase: 0, swayH: h})
    }
    grass(bag, R, random, 40, (x, z) => Math.hypot(x, z) < R * .82)
    roots(bag, R, random, 26)
  }
  bag.add(new THREE.TorusGeometry(1, .10, 8, 20), 0, 2.4, 0, .85, .85, .85, GOLD)
  return bag.build()
}

// A small bird with swept wings, for the flock that goes up at the jump.
export function birdGeo(THREE) {
  const bag = new Bag(THREE)
  bag.ball(1.35, .48, .44, 0, 0, 0, [.11, .13, .22])
  bag.ball(.44, .40, .38, 1.28, .34, 0, [.15, .18, .30])
  bag.cone(.14, .95, 1.95, .30, 0, [.60, .40, .14], {rz: -Math.PI / 2})
  bag.box(1.5, .10, .78, -1.65, .10, 0, [.09, .11, .19], {rz: .16})
  for (const s of [-1, 1])
    bag.add(new THREE.ConeGeometry(1, 1, 9), -.1, .16, s * 1.95, 1.05, 3.7, .14,
      [.13, .16, .26], {rx: s * Math.PI / 2, rz: .22})
  return bag.build()
}


// A whole far mobile for the haze: one thread, gold rods, islands with
// rock undersides, a tree, a house. Scaled and placed by the caller.
export function farMobileGeo(THREE) {
    const bag = new Bag(THREE)
    bag.cyl(.17, 86, 0, 40, 0, GOLD)                       // the one thread
    bag.ball(1.5, 1.5, 1.5, 0, 0, 0, GOLD)                 // its bead
    for (let i = 0; i < 4; i++) {
      const y = -i * 15, len = 34 - i * 5, yaw = i * .85
      bag.cyl(.30, len * 2, 0, y, 0, GOLD, {rz: Math.PI / 2, ry: yaw})
      for (const s of [-1, 1]) {
        const ix = Math.cos(yaw) * len * s, iz = -Math.sin(yaw) * len * s
        bag.cyl(.13, 10, ix, y - 5, iz, GOLD)
        const ir = 10.5 - i * 1.6
        bag.cone(ir, 13 - i * 2, ix, y - 16.5 + i, iz,
          i % 2 ? [.34, .25, .20] : [.40, .29, .21], {rx: Math.PI, seg: 18, seed: i * 3 + s})
        bag.ball(ir * .96, 2.1, ir * .92, ix, y - 10.2 + i, iz,
          [.17, .29, .12], {seed: i + s})
        if (s < 0 && i < 2) bag.cone(2.6, 8.5, ix + 2, y - 4.6 + i, iz, [.10, .22, .09], {seg: 9})
        if (s > 0 && i === 0) {
          bag.box(6.5, 4.2, 5, ix - 1, y - 6.2, iz, [.62, .55, .47])
          bag.roof(7.6, 6, 2.8, ix - 1, y - 4.1, iz, [.52, .14, .07])
        }
      }
    }  return bag.build()
}
