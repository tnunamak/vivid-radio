// A dandelion as high as a tower in a bright honey meadow, the low sun exactly
// behind its globe. On the release one long breath of wind lifts hundreds of
// silver parasols toward and past us, and under each hangs a tiny lit basket
// with somebody in it. We fly among them over rivers of mist; the stem stands
// bare at rest. Writing only: not seen, checked by hand.
import {SKY_VERT, SKY_FRAG, GROUND_VERT, GROUND_FRAG, SEED_VERT, SEED_FRAG,
  GRASS_VERT, GRASS_FRAG, FORM_VERT, FORM_FRAG, CLOCK_VERT, CLOCK_FRAG,
  MIST_VERT, MIST_FRAG} from "./night-dandelion-shaders.js"
export const about = {name: "dandelion", says: "a tower dandelion lets go of a hundred lit baskets into the morning"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const GLOBE = [0, 60, -128]
const SUN = (() => { const v = [4, 54, -162], l = Math.hypot(...v); return v.map(x => x / l) })()

export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality?.detail ?? .7, .35, 1)
  const rand = typeof random === "function" ? random : (() => { let s = (seed | 0) || 17; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } })()
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 2400)
  const resources = []
  const u = {
    uT: {value: 0}, uFly: {value: -10}, uLow: {value: 0}, uKick: {value: 0},
    uWind: {value: 0}, uSink: {value: 0}, uAfter: {value: 0}, uFocus: {value: 150},
    uSeed: {value: (seed % 997) * .041},
    uGlobe: {value: new THREE.Vector3(...GLOBE)},
    uCam: {value: new THREE.Vector3(0, 6, 34)},
    uSun: {value: new THREE.Vector3(...SUN)},
  }
  const mat = (vs, fs, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (geo, material, order = 0) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.renderOrder = order; mesh.frustumCulled = false
    scene.add(mesh); resources.push(geo); return mesh
  }

  // ---- sky and meadow country -------------------------------------------
  const sky = add(new THREE.SphereGeometry(1500, 40, 24), mat(SKY_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}), 0)
  const ground = add(new THREE.PlaneGeometry(1600, 1600, 1, 1), mat(GROUND_VERT, GROUND_FRAG), 1)
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -260)

  // ---- one seed: parasol rays, stalk, dark seed, threads, basket, rider --
  function seedGeometry() {
    const pos = [], part = [], edge = [], along = [], wide = [], idx = []
    const vert = (x, y, z, p, e, a, w) => { pos.push(x, y, z); part.push(p); edge.push(e); along.push(a); wide.push(...w); return pos.length / 3 - 1 }
    const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d)
    const RAYS = 18
    for (let k = 0; k < RAYS; k++) {
      const a = k / RAYS * Math.PI * 2, cx = Math.cos(a), sz = Math.sin(a)
      const tx = -sz, tz = cx                       // tangent: blade width direction
      const stations = [[.06, .02, .014], [.82, .30, .038], [1.58, .58, .009]]
      const rows = stations.map(([r, y, w], i) => [
        vert(cx * r - tx * w, y, sz * r - tz * w, 0, -1, i / 2, [-tx, 0, -tz]),
        vert(cx * r + tx * w, y, sz * r + tz * w, 0, 1, i / 2, [tx, 0, tz])])
      quad(rows[0][0], rows[0][1], rows[1][1], rows[1][0])
      quad(rows[1][0], rows[1][1], rows[2][1], rows[2][0])
    }
    // stalk from hub down to the seed
    quad(vert(-.03, 0, 0, 1, -1, 0, [-1, 0, 0]), vert(.03, 0, 0, 1, 1, 0, [1, 0, 0]),
         vert(.03, -1.5, 0, 1, 1, 1, [1, 0, 0]), vert(-.03, -1.5, 0, 1, -1, 1, [-1, 0, 0]))
    // dark seed: a small elongated diamond
    const seedTop = vert(0, -1.42, 0, 2, 0, 0, [0, 0, 0]), seedBot = vert(0, -2.18, 0, 2, 0, 1, [0, 0, 0])
    const ring = []
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; ring.push(vert(Math.cos(a) * .12, -1.78, Math.sin(a) * .12, 2, 0, .5, [0, 0, 0])) }
    for (let k = 0; k < 5; k++) { const n = (k + 1) % 5; idx.push(seedTop, ring[n], ring[k], seedBot, ring[k], ring[n]) }
    // threads to the basket rim
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI * 2 + .5, rx = Math.cos(a) * .36, rz = Math.sin(a) * .36
      quad(vert(-.012, -2.1, 0, 5, -1, 0, [-1, 0, 0]), vert(.012, -2.1, 0, 5, 1, 0, [1, 0, 0]),
           vert(rx + .012, -2.78, rz, 5, 1, 1, [1, 0, 0]), vert(rx - .012, -2.78, rz, 5, -1, 1, [-1, 0, 0]))
    }
    // woven basket cup
    const rim = [], base = []
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2
      rim.push(vert(Math.cos(a) * .37, -2.78, Math.sin(a) * .37, 3, 0, 0, [0, 0, 0]))
      base.push(vert(Math.cos(a) * .23, -3.18, Math.sin(a) * .23, 3, 0, 1, [0, 0, 0]))
    }
    const cupC = vert(0, -3.22, 0, 3, 0, 1, [0, 0, 0])
    for (let k = 0; k < 8; k++) { const n = (k + 1) % 8; quad(rim[k], rim[n], base[n], base[k]); idx.push(base[k], base[n], cupC) }
    // somebody: torso, head, wide hat
    const torso = []
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; torso.push(vert(Math.cos(a) * .17, -2.8, Math.sin(a) * .17, 4, 0, 1, [0, 0, 0])) }
    const chest = []
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; chest.push(vert(Math.cos(a) * .13, -2.38, Math.sin(a) * .13, 4, 0, .4, [0, 0, 0])) }
    for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; quad(torso[k], torso[n], chest[n], chest[k]) }
    const headT = vert(0, -2.06, 0, 4, 0, 0, [0, 0, 0]), headB = vert(0, -2.4, 0, 4, 0, .3, [0, 0, 0]), headRing = []
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; headRing.push(vert(Math.cos(a) * .14, -2.23, Math.sin(a) * .14, 4, 0, .15, [0, 0, 0])) }
    for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; idx.push(headT, headRing[n], headRing[k], headB, headRing[k], headRing[n]) }
    const hatC = vert(0, -2.13, 0, 4, 0, 0, [0, 0, 0]), hatRing = []
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; hatRing.push(vert(Math.cos(a) * .31, -2.16, Math.sin(a) * .31, 4, 0, .1, [0, 0, 0])) }
    for (let k = 0; k < 8; k++) idx.push(hatC, hatRing[k], hatRing[(k + 1) % 8])
    return {pos, part, edge, along, wide, idx}
  }
  const N = Math.round(780 * detail)
  const sg = seedGeometry()
  const seedGeo = new THREE.InstancedBufferGeometry()
  seedGeo.setAttribute("position", new THREE.Float32BufferAttribute(sg.pos, 3))
  seedGeo.setAttribute("aPart", new THREE.Float32BufferAttribute(sg.part, 1))
  seedGeo.setAttribute("aEdge", new THREE.Float32BufferAttribute(sg.edge, 1))
  seedGeo.setAttribute("aAlong", new THREE.Float32BufferAttribute(sg.along, 1))
  seedGeo.setAttribute("aWide", new THREE.Float32BufferAttribute(sg.wide, 3))
  seedGeo.setIndex(sg.idx)
  const aDir = [], aRand = [], aEnd = [], aCtrl = []
  for (let i = 0; i < N; i++) {
    // even globe: golden-angle spiral over the sphere
    const y = 1 - (i + .5) / N * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.399963
    const dir = [Math.cos(th) * r, y, Math.sin(th) * r]
    aDir.push(...dir)
    const phase = rand()
    let order = clamp(.5 + .5 * dir[0] + (rand() - .5) * .34, 0, 1)   // lifts first from one side
    if (rand() < .035) order = 2                                       // a few stay on the bare stem
    aRand.push(phase, order, (rand() - .5) * .9, .82 + rand() * .5)
    const hub = [GLOBE[0] + dir[0] * 11.6, GLOBE[1] + dir[1] * 11.6, GLOBE[2] + dir[2] * 11.6]
    let end
    const kind = rand()
    if (i === 0) end = [21, 3.5, -152]                                 // the one that lands close by
    else if (kind < .14) end = [4 + rand() * 20, 28 + rand() * 32, -55 - rand() * 95]   // past the camera's flight
    else if (kind < .38) end = [-55 + rand() * 110, 16 + rand() * 42, 6 + rand() * 55]  // toward and past us
    else end = [-95 + rand() * 190, 24 + rand() * 72, -150 - rand() * 150]              // over the country ahead
    aEnd.push(...end)
    aCtrl.push((hub[0] + end[0]) / 2 + (rand() - .5) * 26,
               Math.max(hub[1], end[1]) + 9 + rand() * 17,
               (hub[2] + end[2]) / 2 + (rand() - .5) * 20)
  }
  seedGeo.setAttribute("aDir", new THREE.InstancedBufferAttribute(new Float32Array(aDir), 3))
  seedGeo.setAttribute("aRand", new THREE.InstancedBufferAttribute(new Float32Array(aRand), 4))
  seedGeo.setAttribute("aEnd", new THREE.InstancedBufferAttribute(new Float32Array(aEnd), 3))
  seedGeo.setAttribute("aCtrl", new THREE.InstancedBufferAttribute(new Float32Array(aCtrl), 3))
  seedGeo.instanceCount = N
  add(seedGeo, mat(SEED_VERT, SEED_FRAG, {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 6)

  // ---- grass forest at the lower edge, and meadow tufts beyond ----------
  const bladePos = [], bladeEdge = [], bladeAlong = [], bladeIdx = []
  {
    const stations = [[0, .09], [.38, .075], [.72, .045], [1, .004]]
    const rows = stations.map(([y, w], i) => {
      bladePos.push(-w, y, 0, w, y, 0); bladeEdge.push(-1, 1); bladeAlong.push(y, y)
      return [i * 2, i * 2 + 1]
    })
    for (let i = 0; i < 3; i++) bladeIdx.push(rows[i][0], rows[i][1], rows[i + 1][1], rows[i][0], rows[i + 1][1], rows[i + 1][0])
  }
  const GN = Math.round(3000 * detail)
  const grassGeo = new THREE.InstancedBufferGeometry()
  grassGeo.setAttribute("position", new THREE.Float32BufferAttribute(bladePos, 3))
  grassGeo.setAttribute("aEdge", new THREE.Float32BufferAttribute(bladeEdge, 1))
  grassGeo.setAttribute("aAlong", new THREE.Float32BufferAttribute(bladeAlong, 1))
  grassGeo.setIndex(bladeIdx)
  const gPos = [], gRand = []
  for (let i = 0; i < GN; i++) {
    const fore = rand() < .62
    let x, z, h
    if (fore) {                       // tall dark forest flanking the approach
      x = (rand() - .5) * 95; if (Math.abs(x) < 4.5) x += Math.sign(x || 1) * 5
      z = 30 - rand() * 105; h = 4.5 + rand() * 6.5
    } else {                          // pale tufts across the meadow
      x = (rand() - .5) * 260; z = -70 - rand() * 190; h = 1.6 + rand() * 2.6
    }
    gPos.push(x, 0, z); gRand.push(h, rand(), rand(), 0)
  }
  grassGeo.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(gPos), 3))
  grassGeo.setAttribute("aRand", new THREE.InstancedBufferAttribute(new Float32Array(gRand), 4))
  grassGeo.instanceCount = GN
  add(grassGeo, mat(GRASS_VERT, GRASS_FRAG, {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 5)

  // ---- solid forms: stem, receptacle, basal leaves, child on a blade ----
  const formPos = [], formCol = [], formNor = [], formIdx = []
  const fvert = (x, y, z, c, n) => { formPos.push(x, y, z); formCol.push(...c); formNor.push(...n); return formPos.length / 3 - 1 }
  function tube(points, radii, color, sides = 9) {
    const rings = points.map((p, i) => {
      const q = points[Math.min(i + 1, points.length - 1)], o = points[Math.max(i - 1, 0)]
      let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl
      let ux = -tz, uz = tx; const ul = Math.hypot(ux, uz)
      if (ul < .01) { ux = 1; uz = 0 } else { ux /= ul; uz /= ul }
      const vx = ty * uz - tz * 0, vy = tz * ux - tx * uz, vz = -ty * ux
      const ring = []
      for (let k = 0; k < sides; k++) {
        const a = k / sides * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
        const nx = ux * ca + vx * sa, ny = vy * sa, nz = uz * ca + vz * sa
        ring.push(fvert(p[0] + nx * radii[i], p[1] + ny * radii[i], p[2] + nz * radii[i], color, [nx, ny, nz]))
      }
      return ring
    })
    for (let i = 0; i < rings.length - 1; i++)
      for (let k = 0; k < sides; k++) {
        const n = (k + 1) % sides
        formIdx.push(rings[i][k], rings[i][n], rings[i + 1][n], rings[i][k], rings[i + 1][n], rings[i + 1][k])
      }
  }
  const stemPts = [], stemRad = []
  for (let i = 0; i <= 10; i++) {
    const t = i / 10
    stemPts.push([Math.sin(t * 1.9) * 2.2 * t, t * 56, GLOBE[2] + Math.cos(t * 1.4) * 1.2 * t])
    stemRad.push(.95 - t * .45)
  }
  tube(stemPts, stemRad, [.16, .30, .10])
  // receptacle: the pale cup the globe sits in, left bare at rest
  tube([[0, 55.4, GLOBE[2]], [0, 57.2, GLOBE[2]], [0, 58.6, GLOBE[2]]], [1.1, 3.4, 4.6], [.30, .36, .16], 14)
  tube([[0, 58.6, GLOBE[2]], [0, 59.3, GLOBE[2]]], [4.6, 3.2], [.42, .42, .22], 14)
  // basal leaves: long arched ribbons at the foot of the tower
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + .4, dx = Math.cos(a), dz = Math.sin(a)
    const pts = [], rads = []
    for (let i = 0; i <= 5; i++) {
      const t = i / 5
      pts.push([dx * t * 17, Math.sin(t * 2.4) * 3.4 * (1 - t * .55), GLOBE[2] + dz * t * 17])
      rads.push(.55 * (1 - t * .8))
    }
    tube(pts, rads, [.07, .18, .05], 6)
  }
  // one bent blade in the right foreground, and a tiny child with a hat on it
  const bladePts = [[9, 0, -26], [11.5, 3.4, -29], [14.2, 6.1, -31.5], [17.5, 7.0, -34], [21, 6.2, -36.5]]
  tube(bladePts, [.16, .13, .10, .07, .03], [.05, .14, .04], 6)
  tube([[14.2, 6.15, -31.5], [14.25, 7.0, -31.55]], [.30, .20], [.10, .07, .09], 7)          // body
  tube([[14.25, 6.95, -31.55], [14.25, 7.42, -31.55]], [.20, .17], [.30, .18, .11], 7)      // head
  tube([[14.25, 7.34, -31.55], [14.25, 7.52, -31.55]], [.52, .30], [.48, .30, .10], 9)      // hat
  const formGeo = new THREE.BufferGeometry()
  formGeo.setAttribute("position", new THREE.Float32BufferAttribute(formPos, 3))
  formGeo.setAttribute("aCol", new THREE.Float32BufferAttribute(formCol, 3))
  formGeo.setAttribute("aNor", new THREE.Float32BufferAttribute(formNor, 3))
  formGeo.setIndex(formIdx)
  add(formGeo, mat(FORM_VERT, FORM_FRAG, {side: THREE.DoubleSide}), 2)

  // ---- a few far clocks, small in the haze, for the size ----------------
  const clockMat = mat(CLOCK_VERT, CLOCK_FRAG, {transparent: true, depthWrite: false})
  const farClocks = [[-72, 17, -235, 6.5], [88, 13, -265, 5], [-38, 10, -205, 4], [46, 21, -300, 7.5], [130, 15, -215, 5.5]]
  for (const [x, y, z, r] of farClocks) {
    const g = new THREE.SphereGeometry(r, 20, 14)
    const m = add(g, clockMat, 3); m.position.set(x, y, z)
    const stem = new THREE.CylinderGeometry(.22, .34, y, 6)
    const sm = add(stem, mat(FORM_VERT, FORM_FRAG), 2)
    // FORM shader needs aCol/aNor: give the cylinder plain ones
    const cnt = stem.attributes.position.count
    const cols = new Float32Array(cnt * 3), nors = new Float32Array(cnt * 3)
    for (let i = 0; i < cnt; i++) { cols.set([.14, .26, .09], i * 3); nors.set([stem.attributes.normal.getX(i), stem.attributes.normal.getY(i), stem.attributes.normal.getZ(i)], i * 3) }
    stem.setAttribute("aCol", new THREE.BufferAttribute(cols, 3))
    stem.setAttribute("aNor", new THREE.BufferAttribute(nors, 3))
    sm.position.set(x, y / 2, z)
  }

  // ---- low mist sheets over the meadow ----------------------------------
  for (const [y, z, w, d, s] of [[3.2, -150, 420, 190, .30], [6.5, -215, 560, 240, .24], [11, -300, 760, 320, .18]]) {
    const m = add(new THREE.PlaneGeometry(w, d), mat(MIST_VERT, MIST_FRAG, {transparent: true, depthWrite: false, side: THREE.DoubleSide}), 4)
    m.material = m.material.clone(); m.material.uniforms = {...u, uStrength: {value: s}}
    resources.push(m.material)
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, z)
  }

  // ---- the song ----------------------------------------------------------
  let elapsed = 0, approach = 0, fly = -1, fullSeen = false, rest = 0
  let lowS = 0, kickS = 0, afterS = 0, windS = 0, sinkS = 0, lastRelease = false
  const camStart = [-4, 6, 34], camPre = [-2, 17, -36], camFly = [15, 47, -116], camRest = [27, 37, -168]
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  function place() {
    const a = smooth(approach), f = fly < 0 ? 0 : smooth(fly / 10.5), r = smooth(rest / 5)
    let pos = mix3(camStart, camPre, a)
    pos = mix3(pos, camFly, f)
    pos = mix3(pos, camRest, r)
    pos[0] += Math.sin(elapsed * .11) * 1.1
    pos[1] += Math.sin(elapsed * .17 + 1.3) * .55
    let gaze = mix3([0, 33, GLOBE[2]], [0, 47, GLOBE[2]], a)          // globe in the upper half
    gaze = mix3(gaze, [-14, 66, -280], f)                              // up into the gold among seeds
    gaze = mix3(gaze, [0, 57, GLOBE[2]], r)                            // back to the bare stem
    eye.position.set(pos[0], pos[1], pos[2])
    eye.lookAt(gaze[0], gaze[1], gaze[2])
    u.uCam.value.copy(eye.position)
    sky.position.copy(eye.position)
    const globeDist = Math.hypot(GLOBE[0] - pos[0], GLOBE[1] - pos[1], GLOBE[2] - pos[2])
    u.uFocus.value = fly < 0 ? globeDist : Math.max(16, globeDist * (1 - f * .72))
  }
  place()
  return {
    scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05)
      elapsed += dt
      const m = music || {}
      const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
      const on = sat(m.release) > .15
      if ((on && !lastRelease) || (fly < 0 && after > .55)) fly = 0
      lastRelease = on
      if (fly >= 0) fly += dt
      if (after > .85) fullSeen = true
      if (fullSeen && after < .55) rest += dt
      const approachGoal = clamp(.62 * build + .38 * gather + after, 0, 1)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * .30))
      lowS += (sat(m.low) - lowS) * (1 - Math.exp(-dt * 2.2))
      kickS += (sat(m.hitKick) - kickS) * (1 - Math.exp(-dt * 7))
      afterS += (after - afterS) * (1 - Math.exp(-dt * .8))
      const windGoal = fly < 0 ? .12 + .3 * build : clamp(fly / 3, 0, 1) * (1 - smooth(rest / 6) * .75)
      windS += (windGoal - windS) * (1 - Math.exp(-dt * 1.1))
      sinkS += (smooth(rest / 5.5) - sinkS) * (1 - Math.exp(-dt * .7))
      u.uT.value = elapsed
      u.uFly.value = fly < 0 ? -10 : fly
      u.uLow.value = lowS; u.uKick.value = kickS; u.uAfter.value = afterS
      u.uWind.value = windS; u.uSink.value = sinkS
      place()
    },
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() { for (const r of resources) r.dispose() },
  }
}
