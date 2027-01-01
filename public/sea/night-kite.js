// A hundred metres of light: a child on a rise in a salt marsh holds a line into
// low cloud, and on the release a Weifang dragon kite — a hundred painted silk
// discs, lit from within — sinks out of the cloud and loops over the grass.
export const about = {name: "kite", says: "a child holds a line into the cloud, and a dragon of lanterns comes down it"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
const TAU = Math.PI * 2
// The rise the child stands on, and the marsh's gentle undulation. One function,
// used by the ground shader's twin below and by everything planted on it.
const heightAt = (x, z) => 2.1 * Math.exp(-((x + 3.2) * (x + 3.2) + (z + 20) * (z + 20)) / 190)
  + .38 * Math.sin(x * .045 + 1.7) * Math.cos(z * .038) * Math.exp(z / 160)
import {SKY_FRAG, GROUND_VERT, GROUND_FRAG, GRASS_VERT, GRASS_FRAG, DISC_VERT, DISC_FRAG,
  ROD_VERT, ROD_FRAG, PAINT_VERT, PAINT_FRAG, CHILD_FRAG} from "./night-kite-shaders.js"
const DISC_COUNT = 100
export function create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality?.detail ?? .7, .35, 1)
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 1600)
  const u = {
    uTime: {value: 0}, uWind: {value: .25}, uGlow: {value: .3}, uGlowSize: {value: .012},
    uGlowDir: {value: new THREE.Vector3(.1, .55, -.83)}, uReveal: {value: 0},
    uKitePos: {value: new THREE.Vector3(10, 58, -105)}, uKiteLight: {value: 0},
    uHeadGlow: {value: 0}, uSeed: {value: (seed % 997) * .037},
  }
  const mat = (vs, fs, opts = {}) => new THREE.ShaderMaterial(
    {uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...opts})
  const add = (geo, material, parent = scene) => {
    const m = new THREE.Mesh(geo, material); parent.add(m); return m
  }
  // Sky and low cloud.
  const sky = add(new THREE.SphereGeometry(900, 40, 24),
    mat(`varying vec3 vDir; void main(){ vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, SKY_FRAG,
      {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -2
  // The marsh.
  const groundGeo = new THREE.PlaneGeometry(780, 580, 110, 80)
  groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, 0, -200)
  add(groundGeo, mat(GROUND_VERT, GROUND_FRAG))
  // Tall thin grass, instanced, bending in long waves.
  const bladeRows = [[.5, 0], [.42, .34], [.25, .67], [.02, 1]]
  const bladePos = [], bladeIx = []
  bladeRows.forEach(([w, y], i) => { bladePos.push(-w, y, 0, w, y, 0)
    if (i < 3) { const a = i * 2; bladeIx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } })
  const grassCount = Math.round(6800 * detail)
  const gBase = new Float32Array(grassCount * 3), gData = new Float32Array(grassCount * 4)
  const gDir = new Float32Array(grassCount * 2)
  for (let i = 0; i < grassCount; i++) {
    let x = (random() * 2 - 1) * 54
    const z = 5 - Math.pow(random(), 1.3) * 82
    if (Math.abs(x - .5) < 2.8 && z > -16) x += x < .5 ? -3.4 : 3.4 // calm behind her
    gBase.set([x, heightAt(x, z) - .04, z], i * 3)
    gData.set([.65 + random() * .8, .05 + random() * .05, random() * TAU, random()], i * 4)
    const a = (random() - .5) * 1.25
    gDir.set([Math.cos(a), Math.sin(a)], i * 2)
  }
  const grassGeo = new THREE.InstancedBufferGeometry()
  grassGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bladePos), 3))
  grassGeo.setIndex(bladeIx)
  grassGeo.setAttribute("aBase", new THREE.InstancedBufferAttribute(gBase, 3))
  grassGeo.setAttribute("aData", new THREE.InstancedBufferAttribute(gData, 4))
  grassGeo.setAttribute("aDir", new THREE.InstancedBufferAttribute(gDir, 2))
  grassGeo.instanceCount = grassCount
  const grass = add(grassGeo, mat(GRASS_VERT, GRASS_FRAG, {side: THREE.DoubleSide}))
  grass.frustumCulled = false
  // Painted parts share one material; colour rides in a vertex attribute.
  const paintMat = mat(PAINT_VERT, PAINT_FRAG)
  const childMat = mat(PAINT_VERT, CHILD_FRAG)
  const paint = (geo, hex) => {
    const c = new THREE.Color(hex), n = geo.attributes.position.count
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3)
    geo.setAttribute("color", new THREE.BufferAttribute(arr, 3)); return geo
  }
  const limb = (parent, material, a, b, r0, r1, hex) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b)
    const len = va.distanceTo(vb)
    const geo = paint(new THREE.CylinderGeometry(r1, r0, len, 10, 1), hex)
    const m = add(geo, material, parent)
    m.position.copy(va).add(vb).multiplyScalar(.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      vb.sub(va).normalize())
    return m
  }
  // The child, tiny on the rise: coat, head, one arm up holding the line.
  const child = new THREE.Group()
  const childY = heightAt(-3.2, -20)
  child.position.set(-3.2, childY, -20); child.rotation.y = .45; scene.add(child)
  const coatPts = [[.30, .30], [.26, .48], [.19, .68], [.155, .86], [.10, .95]]
    .map(([r, y]) => new THREE.Vector2(r, y))
  add(paint(new THREE.LatheGeometry(coatPts, 20), 0x1a2438), childMat, child)
  const headBall = add(paint(new THREE.SphereGeometry(.135, 20, 16), 0x2a2018), childMat, child)
  headBall.position.set(0, 1.06, 0); headBall.scale.set(.92, 1.05, .95)
  const cap = add(paint(new THREE.SphereGeometry(.145, 20, 10, 0, TAU, 0, 1.25), 0x5a1f16),
    childMat, child)
  cap.position.set(0, 1.085, 0)
  limb(child, childMat, [-.11, .42, 0], [-.15, .02, .05], .075, .055, 0x141c2c)
  limb(child, childMat, [.11, .42, 0], [.17, .02, -.04], .075, .055, 0x141c2c)
  limb(child, childMat, [.15, .88, .02], [.44, 1.30, .20], .055, .042, 0x1a2438)
  limb(child, childMat, [-.15, .88, .02], [-.30, .55, -.06], .055, .042, 0x1a2438)
  const scarf = add(paint(new THREE.TorusGeometry(.115, .045, 10, 20), 0x7a2a18), childMat, child)
  scarf.position.set(0, .94, 0); scarf.rotation.x = Math.PI / 2 - .25
  const scarfTail = limb(child, childMat, [-.08, .92, -.08], [-.34, .78, -.30], .05, .035, 0x7a2a18)
  // The carved head: calm, kind, painted, lit from within. Forward is +Z.
  const head = new THREE.Group(); scene.add(head)
  const skull = add(paint(new THREE.SphereGeometry(1.15, 28, 22), 0xd8b98a), paintMat, head)
  skull.scale.set(.92, .88, 1.25)
  const snout = add(paint(new THREE.SphereGeometry(.72, 24, 18), 0xc9a06a), paintMat, head)
  snout.position.set(0, -.22, 1.25); snout.scale.set(1.05, .72, 1.15)
  const jaw = add(paint(new THREE.SphereGeometry(.58, 20, 14), 0xb98a52), paintMat, head)
  jaw.position.set(0, -.72, 1.05); jaw.scale.set(.95, .5, 1.25)
  const crest = add(paint(new THREE.ConeGeometry(.55, 1.5, 14), 0xa8230f), paintMat, head)
  crest.position.set(0, 1.05, -.35); crest.rotation.x = -.5; crest.scale.set(.45, 1, 1)
  for (const side of [-1, 1]) {
    const brow = add(paint(new THREE.TorusGeometry(.34, .11, 10, 18, Math.PI), 0xa8230f),
      paintMat, head)
    brow.position.set(side * .52, .38, .92); brow.rotation.set(.2, side * .5, side * .3)
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12),
      new THREE.MeshBasicMaterial({toneMapped: false}))
    eyeBall.position.set(side * .52, .22, 1.02); head.add(eyeBall)
    eyeBall.userData.isEye = true
    const hornPts = [new THREE.Vector3(side * .55, .78, -.2),
      new THREE.Vector3(side * 1.05, 1.45, -.75), new THREE.Vector3(side * 1.25, 2.05, -1.55)]
    add(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hornPts), 14, .13, 8),
      0x1d6b52), paintMat, head)
    const ear = add(paint(new THREE.ConeGeometry(.5, 1.25, 12), 0xd98a1e), paintMat, head)
    ear.position.set(side * 1.05, .05, -.45); ear.rotation.z = side * 1.85
    ear.scale.set(.35, 1, 1)
    const whiskerPts = [new THREE.Vector3(side * .55, -.35, 1.75),
      new THREE.Vector3(side * 1.5, -.15, 2.15), new THREE.Vector3(side * 2.3, .25, 1.55)]
    add(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(whiskerPts), 16, .035, 6),
      0xe8d9b0), paintMat, head)
    const nostril = add(paint(new THREE.SphereGeometry(.14, 12, 10), 0xa8230f), paintMat, head)
    nostril.position.set(side * .34, -.05, 1.95)
  }
  const eyes = head.children.filter(c => c.userData.isEye)
  // A hundred silk discs and their balance rods, instanced on one computed curve.
  const centers = new Float32Array(DISC_COUNT * 3), rights = new Float32Array(DISC_COUNT * 3)
  const ups = new Float32Array(DISC_COUNT * 3), datas = new Float32Array(DISC_COUNT * 4)
  const seeds = new Float32Array(DISC_COUNT)
  for (let i = 0; i < DISC_COUNT; i++) {
    seeds[i] = random()
    datas[i * 4] = seeds[i]
    datas[i * 4 + 1] = i % 7 === 3 ? 2 : (i % 2) // vermilion, saffron, a little jade
  }
  const inst = (arr, n) => new THREE.InstancedBufferAttribute(arr, n)
    .setUsage(THREE.DynamicDrawUsage)
  const aCenter = inst(centers, 3), aRight = inst(rights, 3), aUp = inst(ups, 3)
  const aData = inst(datas, 4)
  const discBase = new THREE.PlaneGeometry(2, 2, 10, 10)
  const discGeo = new THREE.InstancedBufferGeometry()
  discGeo.setAttribute("position", discBase.attributes.position)
  discGeo.setIndex(discBase.index)
  discGeo.setAttribute("aCenter", aCenter); discGeo.setAttribute("aRight", aRight)
  discGeo.setAttribute("aUp", aUp); discGeo.setAttribute("aData", aData)
  discGeo.instanceCount = DISC_COUNT
  const discs = add(discGeo, mat(DISC_VERT, DISC_FRAG, {side: THREE.DoubleSide}))
  discs.frustumCulled = false
  const rodPos = [], rodLocal = [], rodIx = []
  for (const ang of [.42, -.42]) {
    const base = rodPos.length / 3, ca = Math.cos(ang), sa = Math.sin(ang)
    for (const [lx, ly] of [[-1.38, -.028], [1.38, -.028], [1.38, .028], [-1.38, .028]]) {
      rodPos.push(lx * ca - ly * sa, lx * sa + ly * ca, 0); rodLocal.push(lx, ly)
    }
    rodIx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const rodGeo = new THREE.InstancedBufferGeometry()
  rodGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rodPos), 3))
  rodGeo.setAttribute("aLocal", new THREE.BufferAttribute(new Float32Array(rodLocal), 2))
  rodGeo.setIndex(rodIx)
  rodGeo.setAttribute("aCenter", aCenter); rodGeo.setAttribute("aRight", aRight)
  rodGeo.setAttribute("aUp", aUp); rodGeo.setAttribute("aData", aData)
  rodGeo.instanceCount = DISC_COUNT
  const rods = add(rodGeo, mat(ROD_VERT, ROD_FRAG, {side: THREE.DoubleSide}))
  rods.frustumCulled = false
  // The line: a long fine curve from the child's hand into the cloud.
  const LINE_N = 65
  const linePos = new Float32Array(LINE_N * 3), lineCol = new Float32Array(LINE_N * 3)
  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3)
    .setUsage(THREE.DynamicDrawUsage))
  lineGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3)
    .setUsage(THREE.DynamicDrawUsage))
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial(
    {vertexColors: true, transparent: true, opacity: .92,
     blending: THREE.AdditiveBlending, depthWrite: false}))
  line.frustumCulled = false; scene.add(line)
  const glintPos = new Float32Array(13 * 3)
  const glintGeo = new THREE.BufferGeometry()
  glintGeo.setAttribute("position", new THREE.BufferAttribute(glintPos, 3)
    .setUsage(THREE.DynamicDrawUsage))
  const glints = new THREE.Points(glintGeo, new THREE.PointsMaterial(
    {color: 0xffc98a, size: .55, transparent: true, opacity: .3,
     blending: THREE.AdditiveBlending, depthWrite: false}))
  glints.frustumCulled = false; scene.add(glints)
  // State. Everything is driven by the music's values, never by a clock.
  let elapsed = 0, reveal = 0, latched = false, resting = false, sinceLatch = 0
  let wind = .25, slack = 0, glow = .3, approach = 0, phase = 0, wavePhase = 0
  let lowSm = 0, levelSm = 0, kickPos = 2, kickAmp = 0, kiteLight = 0
  const glowCenter = new THREE.Vector3(10, 58, -105)
  const headPos = new THREE.Vector3().copy(glowCenter)
  const lightPos = new THREE.Vector3().copy(glowCenter)
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3()
  const tmpD = new THREE.Vector3(), tmpE = new THREE.Vector3(), look = new THREE.Vector3()
  const U = new THREE.Vector3(.88, .10, -.46), V = new THREE.Vector3(-.14, .96, .24)
  const curveAt = (s, out) => {
    const theta = s * TAU * 2.35 - phase
    let r = (12 - 5.5 * s) * (1 + .08 * Math.sin(s * 9 - phase))
    r *= 1 + .10 * Math.sin(s * 22 - wavePhase) * (.35 + levelSm)
    r *= 1 + .16 * kickAmp * Math.exp(-Math.pow((s - kickPos) * 6, 2))
    out.set(19 - 49 * s, 44 + 7 * Math.sin(s * Math.PI) - 4 * s, -72 - 58 * s)
    out.addScaledVector(U, Math.cos(theta) * r).addScaledVector(V, Math.sin(theta) * r)
    out.x += Math.sin(elapsed * .11) * 2.2 * reveal
    out.y += Math.sin(elapsed * .09 + 1.3) * 1.4 * reveal
    return out
  }
  const step = ({dt, music}) => {
    dt = clamp(Number.isFinite(dt) ? dt : 0, 0, .05); elapsed += dt
    const m = music || {}
    const after = sat(m.after), build = sat(m.build), gather = sat(m.gather)
    const hush = sat(m.hush), release = sat(m.release)
    lowSm += (sat(m.low) - lowSm) * Math.min(1, dt * 2.2)
    levelSm += (sat(m.level) - levelSm) * Math.min(1, dt * 1.6)
    if ((release > .2 || after > .55) && !latched) { latched = true; resting = false; sinceLatch = 0 }
    if (latched) {
      sinceLatch += dt
      if (after > .55) resting = false
      else if (after < .42 && hush > .30 && sinceLatch > 8) resting = true
    }
    const target = latched && !resting ? 1 : 0
    reveal += clamp(target - reveal, -dt / 7, dt / 6.5)
    let windTarget = .20 + .55 * build + .80 * after
    windTarget *= 1 - .82 * gather
    if (resting) windTarget = Math.min(windTarget, .38)
    wind += (windTarget - wind) * Math.min(1, dt * 1.1)
    slack += ((gather * .9 + (1 - wind) * .25) - slack) * Math.min(1, dt * 1.4)
    glow += ((.28 + .55 * build + .35 * lowSm) - glow) * Math.min(1, dt * .8)
    approach = Math.min(.94, approach + dt * .16 * Math.max(build, after, reveal * .8))
    phase += dt * (.10 + .24 * after + .14 * levelSm) * (0.35 + wind)
    wavePhase += dt * (2.2 + 3.2 * after)
    if (sat(m.hitKick) > .55 && kickAmp < .4) { kickPos = 0; kickAmp = sat(m.hitKick) }
    kickPos += dt * .5; kickAmp *= Math.exp(-dt * 1.1)
    // The glow drifts slowly inside the cloud, large and patient.
    glowCenter.set(10 + Math.sin(elapsed * .07) * 7, 58 + Math.sin(elapsed * .05) * 2.5, -105)
    // Discs: coiled dim in the cloud, then uncoiling head-first into great loops.
    for (let i = 0; i < DISC_COUNT; i++) {
      const s = i / (DISC_COUNT - 1)
      const ri = smooth(reveal * 1.28 - s * .28)
      curveAt(s, tmpA)
      const coilA = s * TAU * 3 + elapsed * .05, coilR = 2 + 7.5 * s
      tmpB.set(glowCenter.x + Math.cos(coilA) * coilR,
        glowCenter.y + Math.sin(coilA) * coilR * .55, glowCenter.z - s * 12)
      tmpA.lerpVectors(tmpB, tmpA, ri)
      centers.set([tmpA.x, tmpA.y, tmpA.z], i * 3)
      curveAt(Math.min(1, s + .012), tmpC); curveAt(Math.max(0, s - .012), tmpD)
      tmpC.sub(tmpD).normalize() // tangent, head to tail
      tmpD.set(-tmpC.x * .38 + Math.sin(elapsed * 2.1 + s * 40) * .07 * wind,
        .24 + Math.cos(elapsed * 1.7 + s * 34) * .05 * wind, 1).normalize()
      const right = tmpB.set(0, 1, 0).cross(tmpD).normalize()
      const up = tmpE.crossVectors(tmpD, right)
      const roll = seeds[i] * TAU + Math.sin(elapsed * .7 + s * 30) * .13 * wind
      const cr = Math.cos(roll), sr = Math.sin(roll)
      const radius = (2.05 - 1.2 * s) * (.16 + .84 * ri)
      rights.set([(right.x * cr + up.x * sr) * radius,
        (right.y * cr + up.y * sr) * radius, (right.z * cr + up.z * sr) * radius], i * 3)
      ups.set([(up.x * cr - right.x * sr) * radius,
        (up.y * cr - right.y * sr) * radius, (up.z * cr - right.z * sr) * radius], i * 3)
      const wave = Math.pow(.5 + .5 * Math.sin(s * 25 - wavePhase), 3) * (.35 + .65 * levelSm)
      const kickWave = kickAmp * Math.exp(-Math.pow((s - kickPos) * 6, 2))
      datas[i * 4 + 2] = Math.max(ri * (.52 + .55 * wave + .8 * kickWave),
        (1 - ri) * glow * .30)
      datas[i * 4 + 3] = ri
      if (i === 0) {
        headPos.copy(tmpA).addScaledVector(tmpC, -2.7 * (.16 + .84 * ri))
        head.position.copy(headPos)
        tmpD.copy(headPos).addScaledVector(tmpC, -10)
        head.lookAt(tmpD); head.rotateZ(Math.sin(phase) * .32 * reveal)
        head.scale.setScalar(Math.max(.02, .16 + .84 * ri))
        u.uHeadGlow.value = Math.max(ri, glow * .18)
        for (const e of eyes) e.material.color.setRGB(
          .4 + 2.0 * ri, .25 + 1.05 * ri, .10 + .30 * ri)
      }
      if (i === 22) lightPos.copy(tmpA)
    }
    aCenter.needsUpdate = true; aRight.needsUpdate = true
    aUp.needsUpdate = true; aData.needsUpdate = true
    const lightTarget = Math.max(reveal * (.55 + .5 * levelSm), glow * .16)
    kiteLight += (lightTarget - kiteLight) * Math.min(1, dt * 1.2)
    u.uKitePos.value.lerpVectors(glowCenter, lightPos, smooth(reveal * 1.3))
    u.uKiteLight.value = kiteLight
    // The line, trembling with the low notes, slack in the breath.
    const handX = -2.72 + Math.sin(elapsed * .6) * .03
    const handY = childY + 1.30, handZ = -20.0
    tmpA.lerpVectors(glowCenter, headPos, smooth(reveal * 1.45))
    const sag = (.015 + .13 * sat(slack)) * tmpA.distanceTo(tmpB.set(handX, handY, handZ))
    const tremble = (.05 + .55 * lowSm) * (1 - .7 * sat(slack))
    for (let i = 0; i < LINE_N; i++) {
      const t = i / (LINE_N - 1), bow = 4 * t * (1 - t)
      const x = handX + (tmpA.x - handX) * t + Math.sin(elapsed * 11 + t * 14) * tremble * bow * .35
      const y = handY + (tmpA.y - handY) * t - sag * bow
      const z = handZ + (tmpA.z - handZ) * t + Math.cos(elapsed * 9.3 + t * 11) * tremble * bow * .22
      linePos.set([x, y, z], i * 3)
      const b = .16 + .85 * t * t * (.35 + .65 * Math.max(reveal, glow * .5))
      lineCol.set([.62 * b, .46 * b, .26 * b], i * 3)
      if (i % 5 === 2 && i / 5 < 13) glintPos.set([x, y, z], Math.floor(i / 5) * 3)
    }
    lineGeo.attributes.position.needsUpdate = true
    lineGeo.attributes.color.needsUpdate = true
    glintGeo.attributes.position.needsUpdate = true
    glints.material.opacity = .18 + .5 * Math.max(reveal, glow * .4)
    scarfTail.rotation.z = -.25 * wind + Math.sin(elapsed * 2.4) * .08 * wind
    child.rotation.z = Math.sin(elapsed * .5) * .012
    // Camera: travel toward the rise through the verse, then tilt up and follow.
    eye.position.set(Math.sin(elapsed * .05) * 1.3 - approach * .6,
      2.7 + reveal * 1.5 + Math.sin(elapsed * .07) * .18, 12.5 - approach * 11.5)
    look.set(1.5 + Math.sin(elapsed * .04) * 1.6,
      15 + reveal * 10 - gather * 2.5, -90)
    eye.lookAt(look)
    sky.position.copy(eye.position)
    u.uGlowDir.value.copy(glowCenter).sub(eye.position).normalize()
    u.uTime.value = elapsed; u.uWind.value = wind; u.uReveal.value = reveal
    u.uGlow.value = glow * (1 - reveal * .75)
    u.uGlowSize.value = .010 + .020 * build + .012 * lowSm
  }
  step({dt: 0, music: {}})
  return {scene, eye, step,
    resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() },
    dispose() {
      scene.traverse(o => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) o.material.dispose()
      })
      discBase.dispose()
    }}
}
