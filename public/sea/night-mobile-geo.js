// Land and the small things on it, built by rule. No files, no textures.
// Colours are linear albedos; the prop shader does the lighting.
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

// One island: a gently domed top, a clean cut rim, and a tapering earth
// underside with a drifted point. aZone 0 = top, 1 = underside.
export function islandGeo(THREE, R, depth, seedN) {
  const seg = 44, pos = [], zone = [], top = [], idx = []
  const ringStart = []
  const wob = a => 1 + .07 * Math.sin(a * 3 + seedN * 7.) + .045 * Math.sin(a * 7 - seedN * 3.)
  const topRings = [0, .34, .62, .84, 1]
  for (let ri = 0; ri < topRings.length; ri++) {
    ringStart.push(pos.length / 3)
    const f = topRings[ri]
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, rr = f * R * (f > .9 ? wob(a) : 1)
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr
      const y = R * .11 * (1 - f * f) + (f > 0 ? .18 * Math.sin(a * 5 + seedN * 9.) * f : 0)
      pos.push(x, y, z); zone.push(0); top.push(x / R, z / R)
    }
  }
  const underSteps = 8
  for (let si = 1; si <= underSteps; si++) {
    ringStart.push(pos.length / 3)
    const t = si / underSteps
    const baseR = R * Math.pow(1 - t, .68)
    const drift = depth * .16 * t * t
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2
      const rr = Math.max(baseR * wob(a) * (1 + .10 * Math.sin(a * 9 + t * 6 + seedN * 5.)), .001)
      pos.push(Math.cos(a) * rr + drift * Math.cos(seedN * 4.), -depth * Math.pow(t, 1.12), Math.sin(a) * rr + drift * Math.sin(seedN * 4.))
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
  constructor(THREE) { this.THREE = THREE; this.pos = []; this.nor = []; this.col = []; this.glow = [] }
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
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i))
      const v = .94 + .12 * hash(this.pos.length * .37 + (o.seed || 0))
      this.col.push(color[0] * v, color[1] * v, color[2] * v)
      this.glow.push(o.glow || 0)
    }
    g.dispose(); if (g !== geo) geo.dispose()
    return this
  }
  box(w, h, d, x, y, z, color, o) { return this.add(new this.THREE.BoxGeometry(1, 1, 1), x, y, z, w, h, d, color, o) }
  ball(rx, ry, rz, x, y, z, color, o) { return this.add(new this.THREE.SphereGeometry(1, 12, 9), x, y, z, rx, ry, rz, color, o) }
  cone(r, h, x, y, z, color, o) { return this.add(new this.THREE.ConeGeometry(1, 1, 11), x, y, z, r, h, r, color, o) }
  cyl(r, h, x, y, z, color, o) { return this.add(new this.THREE.CylinderGeometry(1, 1, 1, 10), x, y, z, r, h, r, color, o) }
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
    return g
  }
}

const WHITE = [.62, .58, .52], VERMILION = [.55, .10, .05], DARKWOOD = [.16, .10, .06]
const MOSS_D = [.07, .16, .06], MOSS = [.13, .26, .10], STONE = [.38, .36, .34]
const GOLD = [.55, .38, .13], BRONZE = [.42, .28, .12], INK = [.05, .045, .05]

function cypress(bag, x, z, h) {
  bag.cyl(.22, 1.6, x, .8, z, DARKWOOD)
  bag.cone(1.15, h * .62, x, 1.2 + h * .31, z, MOSS_D)
  bag.cone(.8, h * .5, x, 1.2 + h * .62, z, MOSS_D)
  bag.cone(.42, h * .34, x, 1.2 + h * .88, z, MOSS)
}
function roundTree(bag, x, z, s) {
  bag.cyl(.34 * s, 3.2 * s, x, 1.6 * s, z, DARKWOOD, { rz: .08 })
  bag.ball(2.6 * s, 2.1 * s, 2.6 * s, x, 4.6 * s, z, MOSS)
  bag.ball(1.8 * s, 1.5 * s, 1.8 * s, x + 1.7 * s, 3.8 * s, z + .6 * s, MOSS_D)
  bag.ball(1.5 * s, 1.3 * s, 1.5 * s, x - 1.6 * s, 4.1 * s, z - .8 * s, [.18, .32, .13])
}
export function figureGeo(THREE, coat, armsUp) {
  const bag = new Bag(THREE)
  bag.cyl(.30, 1.05, 0, .95, 0, coat)                       // coat
  bag.ball(.30, .34, .30, 0, 1.78, 0, [.55, .38, .27])     // head
  bag.cyl(.46, .10, 0, 2.02, 0, [.20, .14, .09])            // hat brim
  bag.cyl(.28, .34, 0, 2.20, 0, [.20, .14, .09])            // hat crown
  const lift = armsUp ? 2.45 : .55
  bag.cyl(.11, 1.0, -.52, 1.35, 0, coat, { rz: lift })
  bag.cyl(.11, 1.0, .52, 1.35, 0, coat, { rz: -lift })
  bag.cyl(.13, .95, -.20, .28, 0, [.12, .11, .13])
  bag.cyl(.13, .95, .20, .28, 0, [.12, .11, .13])
  return bag.build()
}
export function sheepGeo(THREE, random) {
  const bag = new Bag(THREE)
  for (let i = 0; i < 9; i++) {
    const a = random() * Math.PI * 2, rr = 2.2 + random() * 4.6
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr * .8, ry = random() * Math.PI * 2
    const dx = Math.cos(ry), dz = -Math.sin(ry)
    bag.ball(1.05, .78, .72, x, 1.05, z, [.60, .57, .52], { ry, seed: i })
    bag.ball(.42, .38, .34, x + dx * 1.15, 1.18, z + dz * 1.15, [.22, .19, .17], { ry })
    for (const s of [-1, 1]) for (const t of [-1, 1])
      bag.cyl(.09, .75, x + dx * .55 * s - dz * .34 * t, .38, z + dz * .55 * s + dx * .34 * t, [.20, .17, .15])
  }
  return bag.build()
}

// The things standing on each island, by kind:
// 0 house, 1 wheat, 2 pond, 3 hill, 4 station, 5 bell rock.
export function propsGeo(THREE, kind, R, random) {
  const bag = new Bag(THREE)
  if (kind === 0) {
    bag.box(7.4, 4.6, 5.6, -1.5, 2.3 + R * .09, -1, WHITE)
    bag.roof(8.6, 6.8, 2.9, -1.5, 4.6 + R * .09, -1, VERMILION)
    bag.box(1.1, 2.2, .18, -1.5, 1.1 + R * .09, 1.85, DARKWOOD)
    for (const wx of [-4.2, 1.2]) bag.box(1.15, 1.3, .16, wx, 2.9 + R * .09, 1.85, [.85, .55, .22], { glow: .9 })
    bag.box(.7, 1.8, .7, 1.4, 6.6 + R * .09, -1, STONE)
    cypress(bag, 5.6, -3.4, 12.5)
    cypress(bag, 7.6, .8, 9.5)
    roundTree(bag, -8.6, 3.2, .8)
    for (let i = 0; i < 7; i++) bag.ball(.8 + hash(i * 3.1) * .7, .4, .7, -7 + i * 2.3, .25, 6.8 - i * .55, STONE, { seed: i })
  } else if (kind === 1) {
    for (let i = 0; i < 240; i++) {
      const a = random() * Math.PI * 2, rr = Math.sqrt(random()) * R * .88
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr
      if (Math.hypot(x - 2, z - 1) < 2.2) continue
      bag.cone(.30, 1.9 + random() * .8, x, 1.3, z, GOLD, { rz: (random() - .5) * .22, seed: i })
    }
    // The scarecrow.
    bag.cyl(.14, 4.6, 2, 2.3, 1, DARKWOOD)
    bag.cyl(.11, 3.4, 2, 3.7, 1, DARKWOOD, { rz: Math.PI / 2 })
    bag.cone(1.05, 2.2, 2, 3.1, 1, [.30, .22, .30])
    bag.ball(.42, .46, .42, 2, 4.85, 1, [.58, .46, .30])
    bag.cone(.85, .7, 2, 5.45, 1, GOLD)
    for (let i = 0; i < 6; i++) bag.cyl(.13, 1.5, -R * .8 + i * R * .32, .75, -R * .62, DARKWOOD)
    bag.cyl(.07, R * 1.7, 0, 1.25, -R * .62, DARKWOOD, { rz: Math.PI / 2 })
  } else if (kind === 2) {
    // The heron, standing in the shallows.
    const hx = R * .34, hz = R * .30
    bag.cyl(.07, 2.0, hx - .3, 1.0, hz, INK)
    bag.cyl(.07, 2.0, hx + .35, 1.0, hz + .2, INK)
    bag.ball(1.25, .62, .55, hx, 2.35, hz, [.42, .46, .50], { rz: -.18 })
    bag.cyl(.17, 1.7, hx + 1.05, 3.15, hz, [.48, .52, .55], { rz: -.55 })
    bag.ball(.42, .34, .30, hx + 1.75, 3.95, hz, [.52, .56, .58])
    bag.cone(.13, 1.5, hx + 2.6, 3.88, hz, [.60, .42, .14], { rz: -Math.PI / 2 })
    bag.cone(.5, 1.6, hx - 1.5, 2.5, hz, [.30, .34, .38], { rz: 1.15 })
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + hash(i * 7.7) * .2
      bag.cone(.16, 2.2 + hash(i * 3.3) * 1.4, Math.cos(a) * R * .60, 1.1, Math.sin(a) * R * .60, [.20, .34, .14], { seed: i })
    }
    roundTree(bag, -R * .68, -R * .42, .9)
    for (let i = 0; i < 5; i++) bag.ball(.9 + hash(i * 5.1), .5, .8, R * .72 - i * 1.8, .3, -R * .55 + i * .4, STONE, { seed: i })
  } else if (kind === 3) {
    roundTree(bag, -R * .45, -R * .38, 1.25)
    cypress(bag, R * .66, -R * .30, 8)
    for (let i = 0; i < 8; i++) bag.cyl(.13, 1.4, -R * .75 + i * R * .21, .7, R * .58, DARKWOOD)
    bag.cyl(.07, R * 1.55, 0, 1.15, R * .58, DARKWOOD, { rz: Math.PI / 2 })
    for (let i = 0; i < 6; i++) bag.ball(.7 + hash(i * 4.3) * .8, .45, .65, -R * .6 + i * R * .24, .28, -R * .68 + hash(i) * 2, STONE, { seed: i })
  } else if (kind === 4) {
    const py = R * .07
    bag.box(R * 1.55, 1.1, 5.2, 0, .55 + py, R * .30, STONE)              // platform
    bag.box(6.4, 3.6, 4.2, -R * .34, 1.8 + 1.1 + py, R * .30, [.50, .44, .38]) // shelter
    bag.box(7.6, .35, 5.4, -R * .34, 3.85 + 1.1 + py, R * .30, [.24, .20, .18])
    bag.box(1.2, 1.5, .16, -R * .34, 2.6 + 1.1 + py, R * .30 + 2.15, [.85, .55, .22], { glow: .9 })
    bag.box(3.4, .22, .9, R * .18, 1.75 + py, R * .30, DARKWOOD)          // bench
    bag.box(.22, .8, .8, R * .18 - 1.3, 1.35 + py, R * .30, INK)
    bag.box(.22, .8, .8, R * .18 + 1.3, 1.35 + py, R * .30, INK)
    bag.cyl(.13, 5.6, R * .52, 2.8 + 1.1 + py, R * .30, INK)              // the one lamp
    bag.ball(.52, .62, .52, R * .52, 5.9 + 1.1 + py, R * .30, [1.5, .95, .45], { glow: 2.2 })
    bag.cone(.85, .8, R * .52, 6.75 + 1.1 + py, R * .30, INK)
    bag.cyl(.11, 4.4, R * .78, 2.2 + py, R * .30, DARKWOOD)               // sign post
    bag.box(2.6, .8, .14, R * .78, 4.1 + py, R * .30, WHITE)
    for (const dz of [-.85, .85]) bag.box(R * 1.9, .22, .30, 0, .35 + py, R * .30 + 3.6 + dz, [.30, .30, .33])
    for (let i = 0; i < 13; i++) bag.box(.55, .16, 2.6, -R * .9 + i * R * .15, .16 + py, R * .30 + 3.6, DARKWOOD)
    cypress(bag, -R * .78, -R * .45, 9)
    roundTree(bag, R * .62, -R * .52, .75)
  } else {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2
      bag.ball(1.6 + hash(i * 6.1) * 1.6, 1.0 + hash(i * 2.9), 1.4, Math.cos(a) * R * .55, .5, Math.sin(a) * R * .55, STONE, { seed: i, ry: a })
    }
    bag.cyl(.30, 6.4, -2.6, 3.2, 0, DARKWOOD, { rz: .05 })
    bag.cyl(.30, 6.4, 2.6, 3.2, 0, DARKWOOD, { rz: -.05 })
    bag.cyl(.26, 6.6, 0, 6.35, 0, DARKWOOD, { rz: Math.PI / 2 })
    bag.cone(1.55, 2.6, 0, 4.35, 0, BRONZE)                                // the bell
    bag.ball(1.35, .8, 1.35, 0, 3.25, 0, BRONZE)
    bag.ball(.4, .4, .4, 0, 5.85, 0, BRONZE)
    bag.cyl(.05, 3.4, .9, 2.6, 0, [.45, .36, .24])
    cypress(bag, -R * .62, -R * .3, 7.5)
  }
  return bag.build()
}
