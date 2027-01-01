// Tea: a landscape in the steam of a cup. A bright paper morning, one
// small dark bowl on a long low table, a thread of steam. In the verse
// a curl of steam looks for a moment like a ridge; in the breath it
// stands still; on the release the steam opens and IS a land, ridge
// behind ridge in ink washes kilometres high above the bowl, pines,
// a waterfall thread, a pavilion lantern, one walker on a bridge, and
// one cinnabar sun. The eye rises into it as mist parts between the
// ridges. At rest it thins back to steam over the bowl.
import {PAPER_V, PAPER_F, RIDGE_V, RIDGE_F, MIST_V, MIST_F, FEAT_V, FEAT_F,
  FALL_V, FALL_F, STEAM_V, STEAM_F, SUN_V, SUN_F, TABLE_V, TABLE_F,
  BOWL_V, BOWL_F, TEA_F} from "./night-tea-shaders.js"

export const about = {name: "tea", says: "a landscape in the steam of a cup"}

const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) }
const lerp = (a, b, k) => a + (b - a) * k

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(46, width / height, 0.1, 400)
  eye.position.set(0, 1.5, 15); eye.lookAt(-0.7, 2.3, -6)
  const detail = Math.max(0.35, Math.min(1, quality && quality.detail ? quality.detail : 0.7))
  const seedBase = (seed | 0) || 17
  let s = seedBase
  const rnd = random || (() => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 })
  const owned = [], keep = o => (owned.push(o), o)
  const shared = {
    uOpen: {value: 0}, uTime: {value: 0}, uCurl: {value: 0.4},
    uBowl: {value: new THREE.Vector2(-1.6, 0.55)},
    uKick: {value: 0}, uSnare: {value: 0}, uLow: {value: 0.2},
    uSteam: {value: 0.5}, uSun: {value: 0}, uLantern: {value: 0.3},
    uWalk: {value: 0}, uFlow: {value: 1}
  }
  const mat = (v, f, extra, more) => keep(new THREE.ShaderMaterial({
    vertexShader: v, fragmentShader: f, toneMapped: false,
    uniforms: Object.assign({}, shared, extra || {}), ...(more || {})
  }))

  // Paper morning behind everything.
  const paper = new THREE.Mesh(keep(new THREE.PlaneGeometry(430, 250)),
    mat(PAPER_V, PAPER_F, null, {depthWrite: false}))
  paper.position.set(0, 36, -95); paper.renderOrder = -10; paper.frustumCulled = false
  scene.add(paper)

  // The one cinnabar sun, upper right, a pale seal stamp until release.
  const sun = new THREE.Mesh(keep(new THREE.CircleGeometry(3.1, 48)),
    mat(SUN_V, SUN_F, null, {transparent: true, depthWrite: false}))
  sun.position.set(10.5, 23.5, -68); sun.renderOrder = -9; scene.add(sun)

  // Ridge layers, far to near. Pillar peaks over a rolling base; the
  // near layer dips in the middle so the eye can travel through.
  const layers = [
    {z: -58, wide: 150, base: 15.5, roll: 5.0, peak: 9.0, pw: 7.5, ink: [0.205, 0.225, 0.210], alpha: 0.40},
    {z: -44, wide: 118, base: 12.5, roll: 4.4, peak: 8.0, pw: 6.0, ink: [0.145, 0.165, 0.150], alpha: 0.50},
    {z: -32, wide: 92, base: 10.0, roll: 3.8, peak: 7.2, pw: 4.6, ink: [0.095, 0.112, 0.100], alpha: 0.60},
    {z: -22, wide: 68, base: 7.6, roll: 3.2, peak: 6.4, pw: 3.4, ink: [0.055, 0.068, 0.058], alpha: 0.72},
    {z: -14, wide: 48, base: 5.2, roll: 2.5, peak: 5.6, pw: 2.3, ink: [0.028, 0.036, 0.030], alpha: 0.85},
    {z: -8, wide: 34, base: 3.4, roll: 1.8, peak: 5.2, pw: 1.5, ink: [0.014, 0.018, 0.015], alpha: 0.95}
  ]
  const hash2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7 + (seedBase % 89)) * 43758.5453; return n - Math.floor(n) }
  const vnoise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy)
    return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), fx),
                lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), fx), fy)
  }
  const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 3, y * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3 + 7) * 0.17
  layers.forEach((L, i) => {
    L.peaks = []
    const count = 9 + i * 2
    for (let k = 0; k < count; k++)
      L.peaks.push({x: (rnd() * 2 - 1) * L.wide * 0.42, w: L.pw * (0.55 + rnd() * 0.9), h: L.peak * (0.45 + rnd() * 0.75)})
  })
  function crestY(i, x) {
    const L = layers[i]
    let y = L.base + (fbm(x * 0.045 + i * 9.1, i * 3.7) - 0.42) * 2 * L.roll
    let p = 0
    for (const pk of L.peaks) { const d = (x - pk.x) / pk.w; p += pk.h * Math.exp(-d * d) }
    if (i === 5) p *= 0.45 + 0.55 * smooth(Math.abs(x) / 5.5)
    if (i === 4) p *= 0.70 + 0.30 * smooth(Math.abs(x) / 6.5)
    const crest = 1 - Math.abs(2 * vnoise(x * 0.35 + i * 5, i) - 1)
    return y + p + crest * crest * L.roll * 0.35
  }

  const seg = Math.max(110, Math.round(210 * detail)), rows = 20
  layers.forEach((L, i) => {
    const pos = [], av = [], al = [], idx = []
    for (let cx = 0; cx <= seg; cx++) {
      const x = (cx / seg - 0.5) * L.wide, top = crestY(i, x)
      const depth = top * 0.9 + 7
      for (let r = 0; r <= rows; r++) {
        const v = r / rows
        pos.push(x, top - v * depth, L.z); av.push(v); al.push(i)
      }
    }
    for (let cx = 0; cx < seg; cx++) for (let r = 0; r < rows; r++) {
      const a = cx * (rows + 1) + r, b = a + rows + 1
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("aV", new THREE.Float32BufferAttribute(av, 1))
    g.setAttribute("aLayer", new THREE.Float32BufferAttribute(al, 1))
    g.setIndex(idx)
    const m = new THREE.Mesh(g, mat(RIDGE_V, RIDGE_F,
      {uInk: {value: new THREE.Vector3(...L.ink)}, uAlpha: {value: L.alpha}},
      {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
    m.renderOrder = i * 2; m.frustumCulled = false; scene.add(m)

    // Mist lying in front of this ridge, behind the next.
    if (i < 5) {
      const mist = new THREE.Mesh(keep(new THREE.PlaneGeometry(L.wide * 0.95, 5.2)),
        mat(MIST_V, MIST_F, {uSeedOff: {value: i * 13.7}},
          {transparent: true, depthWrite: false}))
      mist.position.set(0, L.base - 1.2, L.z + 3.2)
      mist.renderOrder = i * 2 + 1; mist.frustumCulled = false; scene.add(mist)
    }
  })

  // Ink features, grouped by the layer they stand on.
  function featureGroup(layer, order) {
    const pos = [], kind = [], lay = [], uv = []
    const tri = (a, b, c, k) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); kind.push(k); lay.push(layer); uv.push(p[3] || 0, p[4] || 0) } }
    const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k) }
    const bar = (x1, y1, x2, y2, w, z, k) => {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1
      const nx = -dy / len * w, ny = dx / len * w
      quad([x1 - nx, y1 - ny, z], [x1 + nx, y1 + ny, z], [x2 + nx, y2 + ny, z], [x2 - nx, y2 - ny, z], k)
    }
    return {pos, kind, lay, uv, tri, quad, bar,
      build() {
        const g = keep(new THREE.BufferGeometry())
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
        g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1))
        g.setAttribute("aLayer", new THREE.Float32BufferAttribute(lay, 1))
        g.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2))
        const m = new THREE.Mesh(g, mat(FEAT_V, FEAT_F, null,
          {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
        m.renderOrder = order; m.frustumCulled = false; scene.add(m)
      }}
  }
  function pine(F, x, y, z, sc) {
    F.bar(x, y - 0.15 * sc, x + 0.10 * sc, y + 0.62 * sc, 0.035 * sc, z, 0)
    for (let t = 0; t < 4; t++) {
      const fy = y + (0.42 + t * 0.30) * sc, w = (0.85 - t * 0.17) * sc
      const lean = (rnd() - 0.5) * 0.22 * sc
      F.tri([x - w, fy, z], [x + w, fy + 0.05 * sc, z], [x + lean, fy + 0.42 * sc, z], t % 2)
    }
  }
  // Pines along the crests of the three nearer ridges.
  for (const [layer, sc, count] of [[3, 1.7, 16], [4, 1.15, 20], [5, 0.8, 14]]) {
    const F = featureGroup(layer, layer * 2 + 1)
    const z = layers[layer].z + 0.25
    for (let k = 0; k < count; k++) {
      const x = (rnd() * 2 - 1) * (layer === 5 ? 9 : 12)
      if (layer === 4 && x > -3.4 && x < 1.4) continue // keep the bridge clear
      if (layer === 3 && Math.abs(x - 3.4) < 1.6) continue // pavilion shoulder
      pine(F, x, crestY(layer, x) - 0.12, z, sc * (0.75 + rnd() * 0.6))
    }
    if (layer === 3) {
      // Pavilion with a lit lantern on a shoulder, right of centre.
      const px = 3.4, py = crestY(3, px), pz = z, s2 = 1.55
      F.quad([px - 0.95 * s2, py, pz], [px + 0.95 * s2, py, pz],
             [px + 0.80 * s2, py + 0.16 * s2, pz], [px - 0.80 * s2, py + 0.16 * s2, pz], 1)
      for (const dx of [-0.72, -0.25, 0.25, 0.72])
        F.bar(px + dx * s2, py + 0.1 * s2, px + dx * s2, py + 1.05 * s2, 0.045 * s2, pz, 0)
      F.quad([px - 1.25 * s2, py + 1.02 * s2, pz], [px + 1.25 * s2, py + 1.02 * s2, pz],
             [px + 0.55 * s2, py + 1.62 * s2, pz], [px - 0.55 * s2, py + 1.62 * s2, pz], 0)
      F.bar(px - 0.62 * s2, py + 1.66 * s2, px + 0.62 * s2, py + 1.66 * s2, 0.05 * s2, pz, 0)
      const lx = px, ly = py + 0.62 * s2
      F.quad([lx - 0.13 * s2, ly - 0.17 * s2, pz], [lx + 0.13 * s2, ly - 0.17 * s2, pz],
             [lx + 0.13 * s2, ly + 0.17 * s2, pz], [lx - 0.13 * s2, ly + 0.17 * s2, pz], 2)
      const hs = 1.5 * s2
      F.quad([lx - hs, ly - hs, pz, 0, 0], [lx + hs, ly - hs, pz, 1, 0],
             [lx + hs, ly + hs, pz, 1, 1], [lx - hs, ly + hs, pz, 0, 1], 5)
    }
    if (layer === 4) {
      // Arched bridge left of centre, one walker with a staff crossing.
      const x0 = -3.1, x1 = 0.5, z2 = z
      const deck = Math.max(crestY(4, x0), crestY(4, x1)) + 0.25
      const arcY = x => deck + 0.55 * (1 - Math.pow((x - (x0 + x1) / 2) / ((x1 - x0) / 2), 2))
      const steps = 14
      for (let k2 = 0; k2 < steps; k2++) {
        const xa = x0 + (x1 - x0) * k2 / steps, xb = x0 + (x1 - x0) * (k2 + 1) / steps
        F.bar(xa, arcY(xa), xb, arcY(xb), 0.055, z2, 0)
        F.bar(xa, arcY(xa) + 0.42, xb, arcY(xb) + 0.42, 0.028, z2, 1)
      }
      for (const px of [x0 + 0.35, (x0 + x1) / 2, x1 - 0.35])
        F.bar(px, arcY(px) - 2.4, px, arcY(px), 0.05, z2, 0)
      const wx = (x0 + x1) / 2, wy = arcY(wx), ws = 0.62
      F.tri([wx - 0.09 * ws, wy + 0.78 * ws, z2], [wx + 0.09 * ws, wy + 0.78 * ws, z2],
            [wx, wy + 0.98 * ws, z2], 4)
      F.bar(wx, wy + 0.80 * ws, wx + 0.05 * ws, wy + 0.38 * ws, 0.075 * ws, z2, 4)
      F.bar(wx + 0.03 * ws, wy + 0.40 * ws, wx - 0.16 * ws, wy, 0.045 * ws, z2, 4)
      F.bar(wx + 0.03 * ws, wy + 0.40 * ws, wx + 0.20 * ws, wy + 0.02 * ws, 0.045 * ws, z2, 4)
      F.bar(wx + 0.30 * ws, wy, wx + 0.22 * ws, wy + 0.95 * ws, 0.025 * ws, z2, 4)
      F.bar(wx + 0.04 * ws, wy + 0.66 * ws, wx + 0.26 * ws, wy + 0.55 * ws, 0.04 * ws, z2, 4)
    }
    F.build()
  }

  // Waterfall thread down the pavilion ridge's left face.
  {
    const fx = -3.8, top = crestY(3, fx) - 0.15, bot = top - 7.6, fz = layers[3].z + 0.3
    const pos = [], al = [], uvA = [], idx = [], frows = 26
    for (let r = 0; r <= frows; r++) {
      const v = r / frows, y = lerp(top, bot, v), cx = fx + Math.sin(v * 2.4) * 0.14
      pos.push(cx - 0.16, y, fz, cx + 0.16, y, fz)
      al.push(3, 3); uvA.push(0, v, 1, v)
      if (r < frows) { const a = r * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("aLayer", new THREE.Float32BufferAttribute(al, 1))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvA, 2))
    g.setIndex(idx)
    const fall = new THREE.Mesh(g, mat(FALL_V, FALL_F, null,
      {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
    fall.renderOrder = 7; fall.frustumCulled = false; scene.add(fall)
  }

  // The long low table, dark and calm across the lower picture.
  const table = new THREE.Mesh(keep(new THREE.BoxGeometry(24, 1.15, 4.8)),
    mat(TABLE_V, TABLE_F))
  table.position.set(0, -0.575, 0.3); scene.add(table)
  const apron = new THREE.Mesh(keep(new THREE.BoxGeometry(21, 2.6, 0.35)),
    mat(TABLE_V, TABLE_F))
  apron.position.set(0, -2.4, 2.35); scene.add(apron)

  // One small dark tea bowl, left of centre, tea catching the light.
  const profile = [[0.01, 0.02], [0.30, 0.02], [0.33, 0.08], [0.46, 0.13],
    [0.62, 0.32], [0.70, 0.50], [0.72, 0.60], [0.68, 0.62], [0.63, 0.54]]
    .map(p => new THREE.Vector2(p[0], p[1]))
  const bowl = new THREE.Mesh(keep(new THREE.LatheGeometry(profile, 42)),
    mat(BOWL_V, BOWL_F, null, {side: THREE.DoubleSide}))
  bowl.position.set(-1.6, 0, 0.4); scene.add(bowl)
  const tea = new THREE.Mesh(keep(new THREE.CircleGeometry(0.62, 36)),
    mat(BOWL_V, TEA_F))
  tea.rotation.x = -Math.PI / 2; tea.position.set(-1.6, 0.53, 0.4); scene.add(tea)

  // Steam ribbons rising from the bowl.
  const steamMats = []
  for (let k = 0; k < 3; k++) {
    const g = keep(new THREE.PlaneGeometry(0.95 - k * 0.18, 7.6, 1, 48))
    g.translate(0, 3.8, 0)
    const m = mat(STEAM_V, STEAM_F,
      {uPhase: {value: k * 2.2}, uTall: {value: 0.55}},
      {transparent: true, depthWrite: false, side: THREE.DoubleSide})
    steamMats.push(m)
    const wisp = new THREE.Mesh(g, m)
    wisp.position.set(-1.6, 0.55, 0.4); wisp.rotation.y = k * 1.05
    wisp.renderOrder = 20 + k; wisp.frustumCulled = false; scene.add(wisp)
  }

  let open = 0, phase = 0, kick = 0, snare = 0, lantern = 0.3, walk = 0
  const target = new THREE.Vector3()
  return {
    scene, eye,
    step({dt, music}) {
      const m = music || {}
      const build = m.build || 0, gather = m.gather || 0, after = m.after || 0
      const low = m.low || 0, level = m.level || 0, hush = m.hush || 0
      phase += dt * (0.55 + level * 0.7)
      // The land opens on the release, folds back at rest; in the verse
      // a miniature ridge already shows inside the steam.
      const goal = Math.max(after, build * 0.14 * (1 - gather))
      const rate = (goal > open ? 0.34 : 0.17) * (1 - gather * 0.85)
      open += (goal - open) * (1 - Math.exp(-dt * rate))
      open = clamp(open)
      kick = Math.max(m.hitKick || 0, kick * Math.exp(-dt * 5))
      snare = Math.max(m.hitSnare || 0, snare * Math.exp(-dt * 6))
      lantern += ((0.25 + 0.75 * smooth(open)) - lantern) * Math.min(1, dt * 1.4)
      walk = Math.sin(phase * 0.055) * 1.15
      const curl = clamp(0.15 + low * 0.9 + build * 0.35) * (1 - gather * 0.92)
      shared.uOpen.value = open
      shared.uTime.value = phase
      shared.uCurl.value = curl
      shared.uKick.value = kick
      shared.uSnare.value = snare
      shared.uLow.value = low
      shared.uSun.value = smooth((open - 0.08) / 0.8)
      shared.uLantern.value = lantern * (0.85 + 0.35 * kick)
      shared.uWalk.value = walk
      shared.uFlow.value = 0.5 + level * 1.3 + after * 0.8
      const steamA = clamp(0.34 + build * 0.75 + hush * 0.25) * (1 - open * 0.62)
      shared.uSteam.value = steamA
      const tall = 0.42 + build * 0.62 + after * 0.25 - gather * 0.08
      for (const sm of steamMats) sm.uniforms.uTall.value = tall
      // Camera: still before the bowl, then rising slowly into the land
      // as it opens, mist parting; settling back as it thins to steam.
      const rise = smooth((open - 0.04) / 0.92)
      const drift = Math.sin(phase * 0.045) * 0.5
      eye.position.set(drift * (1 - rise * 0.5), lerp(1.5, 10.6, rise), lerp(15, 4.2, rise))
      target.set(lerp(-0.7, 0.4, rise), lerp(2.3, 13.2, rise), lerp(-6, -22, rise))
      eye.lookAt(target)
    },
    resize(w, h) { eye.aspect = w / h; eye.updateProjectionMatrix() },
    dispose() { for (const o of owned) o.dispose && o.dispose() }
  }
}
