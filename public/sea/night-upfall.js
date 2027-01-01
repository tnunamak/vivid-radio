// Upfall: a bright round gorge of basalt columns and thin falls, a rope
// bridge with one person in a red coat before the largest fall. In the
// breath the water stands still like glass; on the release every fall
// turns round, rises, bends inward and gathers into a lake in the sky,
// seen from beneath, with something large and kind swimming in it. The
// eye rises along the largest fall as house-sized drops float past, the
// world upside down in them. At rest the lake lets go as fine rain.
import {COMMON,SKY_FRAG,WALL_FRAG,POOL_FRAG,FALL_VERT,FALL_FRAG,LAKE_FRAG,
  MIST_FRAG,DROP_FRAG,WOOD_FRAG,RAIN_VERT,RAIN_FRAG,BASIC_VERT,SKY_VERT,
  DROP_VERT,WOOD_VERT} from "./night-upfall-shaders.js"
export const about = {name: "upfall",
  says: "the waterfalls turn round and gather into a lake in the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const smooth = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k

export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), 0.1, 900)
  const detail = Math.max(0.4, Math.min(1, quality?.detail ?? 0.7))
  const u = {uT: {value: 0}, uFlow: {value: 0}, uUp: {value: 0},
    uLake: {value: 0}, uRain: {value: 0}, uGather: {value: 0},
    uLow: {value: 0}, uKick: {value: 0}, uSnare: {value: 0},
    uSwell: {value: 0}, uBuild: {value: 0}, uSeed: {value: (seed % 97) * 0.37}}
  const resources = []
  const mat = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs,
      fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (geo, material, order = 0) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.renderOrder = order; mesh.frustumCulled = false
    scene.add(mesh); resources.push(geo); return mesh
  }

  // pale daylight sky, sun high, a bow in the rest rain
  add(new THREE.SphereGeometry(420, 40, 24),
    mat(SKY_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}), -3)
  // the gorge wall of hexagonal basalt columns, mossy toward the rim
  const wallGeo = new THREE.CylinderGeometry(96, 72, 92, 144, 20, true)
  wallGeo.translate(0, 12, 0)
  add(wallGeo, mat(BASIC_VERT, WALL_FRAG, {side: THREE.BackSide}), -2)
  // mossy rim lip
  const rimGeo = new THREE.RingGeometry(95, 170, 96, 1)
  rimGeo.rotateX(-Math.PI / 2); rimGeo.translate(0, 57.5, 0)
  add(rimGeo, mat(BASIC_VERT, WALL_FRAG.replace("vPos.y+34.0", "vPos.y+34.0"),
    {side: THREE.DoubleSide}), -2)
  // the misty pool far below, calm and dark behind her
  const poolGeo = new THREE.CircleGeometry(76, 72)
  poolGeo.rotateX(-Math.PI / 2); poolGeo.translate(0, -33, 0)
  add(poolGeo, mat(BASIC_VERT, POOL_FRAG), -1)

  // all the falls as one merged set of curved ribbons
  const falls = []
  falls.push({ang: 0, w: 15, a: 1})
  for (let i = 1; i <= 6; i++) {
    falls.push({ang: i * 0.36 + (random() - 0.5) * 0.1,
      w: 4.5 + random() * 4, a: 0.55 + random() * 0.3})
    falls.push({ang: -i * 0.36 + (random() - 0.5) * 0.1,
      w: 4.5 + random() * 4, a: 0.55 + random() * 0.3})
  }
  const SEG = 44, ACROSS = 8
  const pos = [], uv = [], info = [], idx = []
  let base = 0
  for (const f of falls) {
    const dirX = Math.sin(f.ang), dirZ = -Math.cos(f.ang)
    const sideX = Math.cos(f.ang), sideZ = Math.sin(f.ang)
    for (let j = 0; j <= SEG; j++) {
      const v = j / SEG
      const r = lerp(69, 93, Math.pow(v, 0.8)) - Math.sin(v * Math.PI) * 5
      const y = lerp(-32, 57, v)
      const wid = f.w * (1.18 - 0.42 * v)
      for (let i = 0; i <= ACROSS; i++) {
        const uu = i / ACROSS, off = (uu - 0.5) * wid
        const bulge = (1 - Math.pow(uu * 2 - 1, 2)) * 1.6
        pos.push(dirX * (r - bulge) + sideX * off, y,
          dirZ * (r - bulge) + sideZ * off)
        uv.push(uu, v); info.push(f.ang, f.w, f.a)
      }
    }
    for (let j = 0; j < SEG; j++) for (let i = 0; i < ACROSS; i++) {
      const a0 = base + j * (ACROSS + 1) + i, b0 = a0 + ACROSS + 1
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
    }
    base += (SEG + 1) * (ACROSS + 1)
  }
  const fallGeo = new THREE.BufferGeometry()
  fallGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
  fallGeo.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2))
  fallGeo.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 3))
  fallGeo.setIndex(idx)
  add(fallGeo, mat(FALL_VERT, FALL_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 4)

  // the lake in the sky, seen from beneath
  const lakeGeo = new THREE.CircleGeometry(135, 72)
  lakeGeo.rotateX(Math.PI / 2); lakeGeo.translate(0, 102, 0)
  add(lakeGeo, mat(BASIC_VERT, LAKE_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 3)
  // drifting rainbow mist in the gorge
  const mistGeo = new THREE.CylinderGeometry(80, 74, 52, 72, 1, true)
  mistGeo.translate(0, -8, 0)
  add(mistGeo, mat(BASIC_VERT, MIST_FRAG,
    {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 5)

  // merge helper for the bridge: planks, posts, ropes, the red figure
  const merge = parts => {
    const P = [], N = [], K = [], I = []; let b = 0
    for (const {geo, kind} of parts) {
      const p = geo.attributes.position, n = geo.attributes.normal
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i))
        N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(kind)
      }
      const ix = geo.index
      for (let i = 0; i < ix.count; i++) I.push(ix.getX(i) + b)
      b += p.count; geo.dispose()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3))
    g.setAttribute("aKind", new THREE.Float32BufferAttribute(K, 1))
    g.setIndex(I); return g
  }
  const deckY = x => 11 - 4.2 * (1 - Math.pow(x / 27, 2))
  const parts = []
  for (let i = 0; i < 34; i++) {
    const x = -26 + i * (52 / 33)
    const g = new THREE.BoxGeometry(1.35, 0.16, 2.3)
    g.rotateZ(Math.atan((deckY(x + 0.8) - deckY(x - 0.8)) / 1.6))
    g.translate(x, deckY(x), -62); parts.push({geo: g, kind: 0})
    if (i % 4 === 0) for (const s of [-1, 1]) {
      const post = new THREE.CylinderGeometry(0.06, 0.06, 1.15, 5)
      post.translate(x, deckY(x) + 0.55, -62 + s * 1.05)
      parts.push({geo: post, kind: 0})
    }
  }
  for (const s of [-1, 1]) for (const lift of [1.12, 0.55]) {
    const pts = []
    for (let i = 0; i <= 16; i++) {
      const x = -27 + i * (54 / 16)
      pts.push(new THREE.Vector3(x, deckY(x) + lift, -62 + s * 1.05))
    }
    parts.push({geo: new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts), 48, 0.055, 5), kind: 0})
  }
  // one person in a red coat, standing still at the middle
  const profile = [[0.01, 0], [0.30, 0.02], [0.34, 0.5], [0.24, 1.0],
    [0.27, 1.32], [0.13, 1.48], [0.15, 1.66], [0.01, 1.82]]
    .map(([r, y]) => new THREE.Vector2(r, y))
  const figure = new THREE.LatheGeometry(profile, 14)
  figure.translate(2.5, deckY(2.5) + 0.08, -62)
  parts.push({geo: figure, kind: 1})
  add(merge(parts), mat(WOOD_VERT, WOOD_FRAG), 1)

  // house-sized drops that float past on the rise
  const dropMat = mat(DROP_VERT, DROP_FRAG,
    {transparent: true, depthWrite: false})
  const dropGeo = new THREE.SphereGeometry(1, 26, 18)
  resources.push(dropGeo)
  const drops = []
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat)
    m.renderOrder = 6; m.frustumCulled = false; scene.add(m)
    drops.push({mesh: m, seed: random(), x: (random() - 0.5) * 46,
      y: random() * 34, speed: 0.55 + random() * 0.7,
      size: 2.2 + random() * 3.4})
  }

  // fine rain when the lake lets go
  const rainCount = Math.floor(1100 * detail)
  const rainPos = new Float32Array(rainCount * 3)
  const rainSeed = new Float32Array(rainCount)
  for (let i = 0; i < rainCount; i++) {
    const a = random() * Math.PI * 2, r = Math.sqrt(random()) * 84
    rainPos[i * 3] = Math.cos(a) * r
    rainPos[i * 3 + 1] = random() * 120
    rainPos[i * 3 + 2] = Math.sin(a) * r
    rainSeed[i] = random()
  }
  const rainGeo = new THREE.BufferGeometry()
  rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3))
  rainGeo.setAttribute("aSeed", new THREE.BufferAttribute(rainSeed, 1))
  const rain = new THREE.Points(rainGeo, mat(RAIN_VERT,
    COMMON + RAIN_FRAG, {transparent: true, depthWrite: false}))
  rain.renderOrder = 7; rain.frustumCulled = false; scene.add(rain)
  resources.push(rainGeo)

  const EMPTY = {}, look = new THREE.Vector3()
  let elapsed = 0, flow = 0, up = 0, rainAmt = 0, gather = 0, low = 0
  let build = 0, fullSeen = false, returnAge = -1, upTime = 0

  return {scene, eye,
    step({dt, music}) {
      dt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0))
      elapsed += dt
      const m = music || EMPTY
      const after = sat(m.after), gath = sat(m.gather)
      gather += (gath - gather) * Math.min(1, dt * 2.2)
      low += (sat(m.low) - low) * Math.min(1, dt * 3)
      build += (sat(m.build) - build) * Math.min(1, dt * 1.2)
      if (after > 0.86) fullSeen = true
      if (fullSeen && after < 0.7 && returnAge < 0) { returnAge = 0; fullSeen = false }
      if (returnAge >= 0) returnAge += dt
      if (sat(m.release) > 0.1 || after > 0.05) returnAge = -1
      // the turn itself: slow, with majesty, over about seven seconds
      const upTarget = returnAge >= 0 ? 0.32
        : (after > 0.03 || sat(m.release) > 0.05) ? 1 : 0
      up += (upTarget - up) * Math.min(1, dt * (upTarget > up ? 0.30 : 0.10))
      upTime += dt * up
      const rainTarget = returnAge >= 0 ? smooth(0.5, 4.5, returnAge) : 0
      rainAmt += (rainTarget - rainAmt) * Math.min(1, dt * 0.8)
      // water speed: pulsing down in the verse, glass-still in the
      // breath, then upward ever faster as the falls turn round
      const down = (0.55 + low * 0.95 + build * 0.35) * (1 - gather * 0.985)
      const speed = lerp(down, -1.75, smooth(0.08, 0.75, up))
      flow += dt * speed * 1.35
      u.uT.value = elapsed; u.uFlow.value = flow
      u.uUp.value = smooth(0, 1, up)
      u.uLake.value = smooth(0.38, 0.92, up) * (1 - rainAmt * 0.45)
      u.uRain.value = rainAmt; u.uGather.value = gather
      u.uLow.value = low; u.uBuild.value = build
      u.uKick.value = sat(m.hitKick); u.uSnare.value = sat(m.hitSnare)
      u.uSwell.value = sat(m.hitSwell)
      // drops: first seen small by the great fall, then house-large
      // floating past as the eye rises; scale closes at both ends
      for (const d of drops) {
        const s = (d.seed + upTime * 0.028 * d.speed) % 1
        const grow = Math.pow(Math.sin(Math.PI * s), 0.35) * smooth(0.15, 0.6, up)
        const size = d.size * (0.25 + 1.5 * s) * grow
        d.mesh.scale.set(size, size * 1.28, size)
        d.mesh.position.set(d.x * (1 + s * 0.9),
          -6 + d.y + s * 78, lerp(-72, 30, Math.pow(s, 1.6)))
        d.mesh.visible = size > 0.02
      }
      // camera: a slow approach through the verse, then ten seconds
      // rising along the largest fall toward the lake surface
      const rise = smooth(0.05, 0.95, up)
      const approach = build * 0.7 + (1 - sat(m.intimacy)) * 0.3
      eye.position.set(Math.sin(elapsed * 0.05) * 3.5 * (1 - rise * 0.5),
        1 + approach * 6 + rise * 36 - rainAmt * 12,
        63 - approach * 13 - rise * 34 + rainAmt * 14)
      look.set(0, 15 + rise * 42 - rainAmt * 16, -72 + rise * 34)
      eye.lookAt(look)
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() }}
}
