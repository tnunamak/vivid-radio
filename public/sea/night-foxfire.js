// Foxfire: the fox that makes the northern lights. A rust-red fox trots
// over a pale snow land at blue hour, its tail brushing green sparks from
// the snow; on the release it runs the ridge in long bounds and the sparks
// climb into curtains of green and rose that briefly hold the form of an
// immense running fox, tail across the whole sky. Then it curls up to
// sleep under the last curtain.
import {SKY_VS, SKY_FS, FORM_VS, FORM_FS, GROUND_FS, SPARK_VS, SPARK_FS, TRACK_VS, TRACK_FS, SHADOW_VS, SHADOW_FS} from "./night-foxfire-shaders.js"
import {makeGeo} from "./night-foxfire-geo.js"
export const about = {name: "foxfire", says: "a fox runs the snow and its tail sweeps the aurora into the sky"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = k => { k = sat(k); return k * k * (3 - 2 * k) }
// The land: softly rolling snow, a ridge running across the middle distance.
const hill = (x, z) => 2.1 * Math.sin(x * .042 + 1.3) * Math.cos(z * .05)
  + 1.3 * Math.sin(z * .085 + x * .018) + .7 * Math.sin(x * .11 - z * .06)
  + 3.2 * smooth((-z - 6) / 60) - 1.1 * smooth((z - 4) / 26)
// Firs: heavy, snow-laden, framing the land without crowding her.
const TREES = [[-17, -26, 1.05], [15, -30, 1.25], [27, -22, .85], [-29, -44, 1.55],
  [5, -50, 1.2], [-9, -62, 1.8], [35, -54, 1.45], [-41, -30, .95], [21, -40, 1.0], [-15, -16, .8]]
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 2000)
  const detail = clamp(quality?.detail ?? .7, .35, 1)
  const resources = []
  const u = {
    uT: {value: 0}, uAurora: {value: .04}, uFoxSky: {value: 0}, uFoxSkyX: {value: -.3},
    uSeed: {value: (seed % 997) * .041}, uFlex: {value: 0}, uTailWave: {value: 0},
    uTailAmp: {value: 0}, uIsTail: {value: 0}, uKind: {value: 0},
    uCamPos: {value: new THREE.Vector3()}, uTailPos: {value: new THREE.Vector3(-40, 2, -60)},
    uFoxVel: {value: new THREE.Vector3()}, uSpark: {value: 0}, uSparkClock: {value: 0},
    uPx: {value: Math.max(1, height) / 892}, uTrack: {value: 0},
    uTrees: {value: TREES.map(t => new THREE.Vector3(t[0], t[1], t[2]))},
  }
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const mesh = (geo, material, parent = scene) => {
    const x = new THREE.Mesh(geo, material); parent.add(x); resources.push(geo); return x
  }
  const {sweep, merge, paint, xform} = makeGeo(THREE)
  // --- sky ---------------------------------------------------------------
  const sky = mesh(new THREE.SphereGeometry(900, 40, 24), mat(SKY_VS, SKY_FS, {}, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2
  // --- snow land ---------------------------------------------------------
  const seg = Math.round(110 * detail)
  const groundGeo = new THREE.PlaneGeometry(440, 440, seg, seg)
  groundGeo.rotateX(-Math.PI / 2)
  {
    const P = groundGeo.getAttribute("position")
    for (let i = 0; i < P.count; i++) P.setY(i, hill(P.getX(i), P.getZ(i)))
    groundGeo.computeVertexNormals()
    paint(groundGeo, 0xffffff)
  }
  const ground = mesh(groundGeo, mat(FORM_VS, GROUND_FS, {uKind: {value: 2}}))
  ground.frustumCulled = false
  // --- firs --------------------------------------------------------------
  {
    const parts = []
    for (const [tx, tz, ts] of TREES) {
      const base = hill(tx, tz) - .3, lean = (random() - .5) * .05, turn = random() * 6.28
      const trunk = paint(new THREE.CylinderGeometry(.14, .3, 2.6, 7), 0x2a1d16)
      parts.push({geo: trunk, m: xform(tx, base + 1.1 * ts, tz, turn, ts, lean)})
      const tiers = 5
      for (let i = 0; i < tiers; i++) {
        const k = i / (tiers - 1), r = (2.5 - 1.75 * k) * ts, y = base + (1.7 + i * 1.45) * ts
        const cone = paint(new THREE.ConeGeometry(r, 2.5 * ts, 11), 0x14283a)
        parts.push({geo: cone, m: xform(tx, y + 1.1 * ts, tz, turn + i * .6, 1, lean)})
        // Snow lying on each tier: a flatter, paler cone just above it.
        const cap = paint(new THREE.ConeGeometry(r * .82, 1.15 * ts, 11), 0x8d94c4)
        parts.push({geo: cap, m: xform(tx, y + 1.55 * ts, tz, turn + i * .6 + .3, 1, lean)})
      }
    }
    const firs = mesh(merge(parts), mat(FORM_VS, FORM_FS, {uKind: {value: 1}}))
    firs.frustumCulled = false
  }
  // --- the fox -----------------------------------------------------------
  const RUST = 0xb34a1c, DARK = 0x2e1a12
  const foxMat = mat(FORM_VS, FORM_FS)
  const tailMat = mat(FORM_VS, FORM_FS, {uIsTail: {value: 1}})
  const fox = new THREE.Group(); scene.add(fox)
  const bodyG = new THREE.Group(); fox.add(bodyG)
  // One smooth body from a swept profile: chest, waist, hips.
  const body = mesh(sweep([
    [-.62, .02, 0, .01, .009], [-.58, .02, 0, .045, .04], [-.5, .05, 0, .16, .135], [-.34, .07, 0, .215, .165],
    [-.1, .06, 0, .20, .15], [.14, .05, 0, .215, .16], [.36, .06, 0, .225, .17],
    [.5, .10, 0, .17, .135], [.58, .14, 0, .10, .085], [.62, .15, 0, .02, .018],
  ], 18, RUST), foxMat, bodyG)
  // Head: a tapered sweep to a fine snout, ears up, dark nose.
  const headG = new THREE.Group(); headG.position.set(.52, .13, 0); bodyG.add(headG)
  mesh(sweep([
    [-.06, 0, 0, .115, .10], [.06, .02, 0, .135, .115], [.18, .01, 0, .105, .09],
    [.30, -.015, 0, .062, .052], [.40, -.03, 0, .032, .028], [.45, -.035, 0, .012, .011], [.47, -.037, 0, .004, .004],
  ], 16, RUST), foxMat, headG)
  const ears = []
  for (const side of [-1, 1]) {
    const earGeo = paint(new THREE.ConeGeometry(.055, .21, 9), DARK)
    earGeo.scale(1, 1, .45)
    const ear = mesh(earGeo, foxMat, headG)
    ear.position.set(.05, .20, side * .085); ear.rotation.set(side * .28, 0, -.12)
    ears.push(ear)
  }
  const nose = mesh(paint(new THREE.SphereGeometry(.028, 10, 8), 0x140c0a), foxMat, headG)
  nose.position.set(.45, -.035, 0); nose.scale.set(1.3, .8, .9)
  // The great tail: broad, soft, cream-tipped, waving in the shader.
  const tailG = new THREE.Group(); tailG.position.set(-.54, .07, 0); bodyG.add(tailG)
  mesh(sweep([
    [0, 0, 0, .075, .065], [-.28, -.05, 0, .145, .125], [-.55, -.13, 0, .175, .15],
    [-.82, -.22, 0, .155, .135], [-1.05, -.30, 0, .105, .09], [-1.18, -.34, 0, .04, .035], [-1.24, -.36, 0, .008, .007],
  ], 16, RUST), tailMat, tailG)
  // Legs: upper, lower, paw; dark stockings below.
  const legs = []
  const legAt = (x, z, hind) => {
    const hip = new THREE.Group(); hip.position.set(x, -.13, z); bodyG.add(hip)
    mesh(sweep([[0, .06, 0, hind ? .105 : .08, hind ? .085 : .065], [0, -.16, 0, .062, .05], [0, -.34, 0, .042, .036]], 12, RUST), foxMat, hip)
    const knee = new THREE.Group(); knee.position.set(0, -.34, 0); hip.add(knee)
    mesh(sweep([[0, .02, 0, .04, .034], [0, -.18, 0, .03, .026], [0, -.33, 0, .024, .021]], 10, DARK), foxMat, knee)
    const paw = mesh(sweep([[0, -.33, 0, .026, .023], [.07, -.365, 0, .022, .02], [.13, -.37, 0, .014, .013]], 10, DARK), foxMat, knee)
    paw.position.y = .01
    legs.push({hip, knee, hind, side: Math.sign(z)})
    return legs[legs.length - 1]
  }
  legAt(.38, .13, false); legAt(.38, -.13, false); legAt(-.40, .14, true); legAt(-.40, -.14, true)
  // Soft shadow under the fox.
  const shadowGeo = new THREE.PlaneGeometry(3.4, 1.5); shadowGeo.rotateX(-Math.PI / 2)
  const shadow = mesh(shadowGeo,
    mat(SHADOW_VS, SHADOW_FS, {}, {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
  shadow.renderOrder = 2
  // --- tracks along the whole journey ------------------------------------
  // The path: far slope, down to the listening place, then the ridge run.
  const pathPts = []
  {
    const A = [-40, -66], B = [-5, -16], C = [30, -21]
    for (let i = 0; i <= 60; i++) {
      const k = i / 60, e = smooth(k)
      pathPts.push([lerp(A[0], B[0], e) + Math.sin(k * 9) * 1.6 * (1 - k), lerp(A[1], B[1], e), k * .55])
    }
    for (let i = 1; i <= 50; i++) {
      const k = i / 50
      pathPts.push([lerp(B[0], C[0], k), lerp(B[1], C[1], k) + Math.sin(k * 5.2) * 1.1, .55 + k * .45])
    }
  }
  const pathPos = [0, 0]
  const pathAt = k => {
    const f = clamp(k, 0, 1) * (pathPts.length - 1), i = Math.min(pathPts.length - 2, Math.floor(f)), r = f - i
    const a = pathPts[i], b = pathPts[i + 1]
    pathPos[0] = lerp(a[0], b[0], r); pathPos[1] = lerp(a[1], b[1], r)
    return pathPos
  }
  {
    const pos = [], uv = [], order = [], idx = []
    let vi = 0
    for (let i = 2; i < pathPts.length - 1; i += 1) {
      const [x, z, ord] = pathPts[i], [nx, nz] = pathPts[i + 1]
      let dx = nx - x, dz = nz - z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl
      const side = i % 2 ? 1 : -1, px = x - dz * side * .14, pz = z + dx * side * .14
      const w = .11, l = .19
      const corners = [[-l, -w], [l, -w], [l, w], [-l, w]]
      for (const [cl, cw] of corners) {
        const wx = px + dx * cl - dz * cw, wz = pz + dz * cl + dx * cw
        pos.push(wx, hill(wx, wz) + .035, wz); uv.push(cl / (2 * l) + .5, cw / (2 * w) + .5); order.push(ord)
      }
      idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3); vi += 4
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setAttribute("aOrder", new THREE.Float32BufferAttribute(order, 1))
    g.setIndex(idx)
    const tracks = mesh(g, mat(TRACK_VS, TRACK_FS, {}, {transparent: true, depthWrite: false, side: THREE.DoubleSide}))
    tracks.renderOrder = 1; tracks.frustumCulled = false
  }
  // --- sparks ------------------------------------------------------------
  const sparkCount = Math.round(900 * detail)
  {
    const pos = new Float32Array(sparkCount * 3), seedArr = new Float32Array(sparkCount * 4)
    for (let i = 0; i < sparkCount; i++) {
      seedArr.set([random(), random(), random(), random()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(seedArr, 4))
    const sparks = new THREE.Points(g, mat(SPARK_VS, SPARK_FS, {},
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    sparks.frustumCulled = false; sparks.renderOrder = 4
    scene.add(sparks); resources.push(g)
  }
  // --- the song ----------------------------------------------------------
  let elapsed = 0, approach = 0, aurora = .04, runK = 0, runTime = 0, curl = 0
  let gait = 0, brush = 0, burst = 0, sparkClock = 0, look = 0, fullSeen = false, released = false
  let prevX = -40, prevZ = -66, heading = -.95, speed = 0, earTwitch = 0
  const EMPTY = {}
  eye.position.set(0, 3.4, 16)
  return {
    scene, eye,
    step({dt, music}) {
      dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05); elapsed += dt
      const m = music || EMPTY
      const after = sat(m.after), gather = sat(m.gather), build = sat(m.build)
      const low = sat(m.low), kick = sat(m.hitKick), snare = sat(m.hitSnare)
      if (sat(m.release) > .15 || after > .5) released = true
      if (after > .85) fullSeen = true
      // Approach through the verse; stand and listen in the breath.
      const approachGoal = released ? 1 : clamp(build * 1.3 + gather * .5, 0, 1)
      approach += (approachGoal - approach) * (1 - Math.exp(-dt * (released ? 1.4 : .45)))
      look += ((gather > .45 && !released ? 1 : 0) - look) * (1 - Math.exp(-dt * 2.2))
      // The run: long bounds along the ridge while the song is full.
      const resting = fullSeen && after < .42
      if (released && !resting && runTime < 12.5) {
        runTime += dt
        const pace = smooth(runTime / 1.6) * (1 - smooth((runTime - 9.5) / 3))
        runK = clamp(runK + dt * pace / 9.2, 0, 1)
      }
      curl += ((resting || runTime >= 12.5 ? 1 : 0) - curl) * (1 - Math.exp(-dt * .55))
      // Aurora kindles over about four seconds, then lies over the land.
      const auroraGoal = released ? lerp(1, .48, curl) : .04 + .10 * build
      aurora += (auroraGoal - aurora) * (1 - Math.exp(-dt * (auroraGoal > aurora ? .42 : .30)))
      // The sky-fox holds for a few seconds of the run, then melts to curtain.
      const foxSky = released ? smooth((runTime - 1.4) / 1.6) * (1 - smooth((runTime - 6.2) / 2.4)) : 0
      u.uFoxSky.value = foxSky * clamp(aurora * 1.6, 0, 1)
      u.uFoxSkyX.value = lerp(-.34, .30, smooth(runTime / 8))
      // Where the fox is, how fast, which way it faces.
      const journey = clamp(approach * .55 + runK * .45, 0, 1)
      const pp = pathAt(journey), fx = pp[0], fz = pp[1]
      const vx = dt > 0 ? (fx - prevX) / dt : 0, vz = dt > 0 ? (fz - prevZ) / dt : 0
      speed = lerp(speed, Math.hypot(vx, vz), 1 - Math.exp(-dt * 3))
      if (speed > .25) {
        const want = Math.atan2(-vz, vx)
        let turn = want - heading
        while (turn > Math.PI) turn -= Math.PI * 2
        while (turn < -Math.PI) turn += Math.PI * 2
        heading += turn * (1 - Math.exp(-dt * 2.4))
      }
      prevX = fx; prevZ = fz
      const groundY = hill(fx, fz)
      const gallop = clamp((speed - 1.6) / 2.6, 0, 1) * (1 - curl)
      gait += dt * (speed > .2 ? 3.4 + speed * 1.55 : 0)
      const bob = Math.sin(gait * 2) * .035 * clamp(speed, 0, 1) + Math.sin(gait) * .09 * gallop
      fox.position.set(fx, groundY + .82 - .38 * curl + bob, fz)
      fox.rotation.y = heading
      bodyG.rotation.z = Math.sin(gait - .7) * .13 * gallop + .05 * curl
      bodyG.rotation.x = Math.sin(gait * .5) * .02 * gallop
      bodyG.scale.y = 1 + .018 * Math.sin(elapsed * 1.25) * curl
      u.uFlex.value = Math.sin(gait - .4) * gallop
      // Head: listening in the breath, stretched in the gallop, tucked at rest.
      headG.rotation.y = -look * .55 - curl * .9
      headG.rotation.z = -.10 * look - .16 * gallop + .34 * curl + Math.sin(gait - 1.1) * .06 * gallop
      earTwitch = Math.max(earTwitch * Math.exp(-dt * 7), kick * look)
      ears[0].rotation.z = -.12 - earTwitch * .35
      ears[1].rotation.z = -.12 - earTwitch * .2
      // Tail: brushes the snow on the low notes in the verse, streams in the
      // run, wraps round the curled fox at rest.
      brush = Math.max(brush * Math.exp(-dt * 3.2), kick * (released ? .35 : 1) * clamp(low * 1.6, 0, 1))
      tailG.rotation.z = .22 * brush - .38 * gallop - .10 * curl
      tailG.rotation.y = curl * 1.15
      u.uTailWave.value = gait * .9 + elapsed * (1.2 + 2.4 * gallop)
      u.uTailAmp.value = gallop
      // Legs: diagonal trot in the verse, rotary gallop on the release.
      for (const leg of legs) {
        const diag = (leg.hind ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI)
        const rotary = leg.hind ? (leg.side > 0 ? 0 : .55) : (Math.PI + (leg.side > 0 ? .55 : 0))
        const phase = gait + lerp(diag, rotary, gallop)
        const swing = Math.sin(phase) * lerp(.42, .78, gallop) * clamp(speed * .8, 0, 1)
        const fold = Math.max(0, Math.sin(phase - 1.9)) * lerp(.5, 1.15, gallop) * clamp(speed * .8, 0, 1)
        leg.hip.rotation.z = swing * (leg.hind ? -1 : 1) * .9 + curl * (leg.hind ? .85 : -.7)
        leg.knee.rotation.z = (leg.hind ? fold * .8 : -fold) + curl * (leg.hind ? -1.5 : 1.35)
      }
      // Sparks: small and green off the brush, then the curtain's seed.
      burst = Math.max(burst * Math.exp(-dt * 2.6), kick)
      const sparkGoal = clamp(brush * .85 + gallop * .9 + burst * .3 + snare * .15, 0, 1) * (1 - curl * .85)
      u.uSpark.value += (sparkGoal - u.uSpark.value) * (1 - Math.exp(-dt * 5))
      sparkClock += dt * (.35 + speed * .22 + aurora * .5)
      u.uSparkClock.value = sparkClock
      const backX = Math.cos(heading), backZ = -Math.sin(heading)
      u.uTailPos.value.set(fx - backX * 1.55, groundY + .30 + .55 * gallop, fz - backZ * 1.55)
      u.uFoxVel.value.set(vx, 0, vz)
      u.uTrack.value = journey
      shadow.position.set(fx - backX * .3, groundY + .06, fz - backZ * .3)
      shadow.rotation.y = heading
      // Camera: low and far in the quiet, travelling in through the verse,
      // rising and tilting up to the curtain on the release, still moving
      // while the song is full, settling over the sleeping fox.
      const camK = smooth(approach), runCam = smooth(runTime / 7)
      const camX = lerp(1.5, -1.5, camK) + fx * .55 * runCam + Math.sin(elapsed * .07) * .8
      const camY = lerp(3.6, 2.5, camK) + 2.6 * runCam + curl * .8
      const camZ = lerp(17, 7.5, camK) - 1.5 * runCam
      eye.position.set(camX, Math.max(camY, hill(camX, camZ) + 1.6), camZ)
      const lookX = lerp(fx * .55, fx * .97, runCam)
      const lookY = lerp(groundY + 2.2, groundY + 16, clamp(aurora, 0, 1)) - curl * 3.5
      eye.lookAt(lookX, lookY, fz - 26)
      sky.position.copy(eye.position)
      u.uCamPos.value.copy(eye.position)
      u.uT.value = elapsed
      u.uAurora.value = aurora + sat(m.hitSwell) * .06
    },
    resize(w, h) {
      eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix()
      u.uPx.value = Math.max(1, h) / 892
    },
    dispose() { for (const r of resources) r.dispose() },
  }
}
