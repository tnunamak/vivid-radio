// Pendulum: a hall of a thousand pendulums, looked up at from within.
//
// No horizon and no walls: long fine wires come down out of a pale glow far
// above, each with a heavy polished ball of dark bronze, laid out in a wide
// golden spiral -- house-sized near us, seed-small far off, each wire a little
// shorter than the last so each truly swings a little faster (period from
// length, omega = sqrt(g/L)). Far below, one tiny lamp and somebody beside it
// who gives the first ball a push.
//
// In the verse they begin to swing one after another along the spiral, each at
// its own true time, and slow waves, snakes and double spirals form, dissolve
// and form again by themselves. In the breath every phase slides to the common
// one: they all arrive at the same side at the same moment and hang there. On
// the release they fall TOGETHER in one single wave, past us and out the other
// side; then the unison opens -- each swing plane turned a little further than
// the last -- into a turning flower, the balls leaving soft sheets behind them
// where they sweep. For ten seconds we rise through it. At rest the swings
// grow small and the balls are back in the spiral.
//
// Two tones only: night violet and warm bronze, one pale rim light from above,
// the lamp the one warm source. Heavy, calm, never a screen saver: the only
// motion is the physics, the slow camera, and small glints on the beat.
import {BALL_V, BALL_F, WIRE_V, WIRE_F, TRAIL_V, TRAIL_F, SKY_V, SKY_F,
  FLOOR_V, FLOOR_F, GLOW_V, GLOW_F, DARK_V, DARK_F, DUST_V, DUST_F} from "./night-pendulum-shaders.js"
export const about = {name: "pendulum", says: "a thousand bronze pendulums learn to fall as one, then open into a turning flower"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const mixn = (a, b, k) => a + (b - a) * k
const smooth = x => { const k = sat(x); return k * k * (3 - 2 * k) }
const G = 9.81, PIVOT_Y = 76, FLOOR_Y = -12
const LAMP = [-11, FLOOR_Y + 2.2, 9]
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.3, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / height, .1, 900)
  const u = {
    uPhi: {value: 0}, uDiverge: {value: 1}, uAmp: {value: .07}, uBuild: {value: 0},
    uGatherHold: {value: 0}, uPlane: {value: 1.5}, uFlower: {value: 0},
    uLamp: {value: new THREE.Vector3(LAMP[0], LAMP[1], LAMP[2])},
    uKick: {value: 0}, uSnare: {value: 0}, uGlow: {value: 1},
    uWire: {value: .8}, uTrail: {value: .3}, uTrailLen: {value: .55}, uPhiDir: {value: 1},
    uGlowSize: {value: 7}, uClock: {value: 0}, uPx: {value: height}
  }
  const disposables = []
  const keep = x => { disposables.push(x); return x }
  const mat = (vertexShader, fragmentShader, extra) => keep(new THREE.ShaderMaterial(
    Object.assign({uniforms: u, vertexShader, fragmentShader}, extra || {})))

  // ---- the thousand pendulums, laid out once --------------------------------
  // Golden-angle spiral: even spacing everywhere, a true spiral from above.
  // Wire length falls along the spiral, so frequency rises along it; the log
  // frequency ratio is what the shader needs for the phase.
  const COUNT = Math.round(700 * detail + 300)
  const anchors = new Float32Array(COUNT * 3), data = new Float32Array(COUNT * 4)
  const L0 = 62, RATIO = 1.34, omega0 = Math.sqrt(G / L0)
  for (let i = 0; i < COUNT; i++) {
    const a01 = i / (COUNT - 1)
    const ang = i * 2.399963 + (random() - .5) * .02
    const rad = 92 * Math.sqrt(a01) + (random() - .5) * .8
    const ratio = mixn(1, RATIO, a01)
    const len = L0 / (ratio * ratio)
    anchors[i * 3] = Math.cos(ang) * rad
    anchors[i * 3 + 1] = PIVOT_Y
    anchors[i * 3 + 2] = Math.sin(ang) * rad
    data[i * 4] = len
    data[i * 4 + 1] = (0.34 + 0.017 * rad) * (0.92 + random() * .16)
    data[i * 4 + 2] = a01
    data[i * 4 + 3] = Math.log(ratio)
  }
  // The first ball hangs low and large near the middle, over the lamp: it is
  // the one that was pushed, and the scale everything else is measured by.
  anchors[0] = -6; anchors[2] = 5; data[1] = 2.3

  const instanced = (base, from, to) => {
    const g = new THREE.InstancedBufferGeometry()
    if (base.index) g.setIndex(base.index)
    g.setAttribute("position", base.getAttribute("position"))
    if (base.getAttribute("normal")) g.setAttribute("normal", base.getAttribute("normal"))
    g.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors.subarray(from * 3, to * 3), 3))
    g.setAttribute("aData", new THREE.InstancedBufferAttribute(data.subarray(from * 4, to * 4), 4))
    g.instanceCount = to - from
    return keep(g)
  }
  const ballMat = mat(BALL_V, BALL_F)
  const NEAR = Math.min(90, COUNT)
  const nearBalls = new THREE.Mesh(instanced(keep(new THREE.SphereGeometry(1, 28, 18)), 0, NEAR), ballMat)
  const farBalls = new THREE.Mesh(instanced(keep(new THREE.IcosahedronGeometry(1, 1)), NEAR, COUNT), ballMat)
  nearBalls.frustumCulled = farBalls.frustumCulled = false
  scene.add(nearBalls, farBalls)

  // Wires: one fine line per pendulum, fading up into the glow.
  {
    const pos = new Float32Array(COUNT * 2 * 3), end = new Float32Array(COUNT * 2)
    const anch = new Float32Array(COUNT * 2 * 3), dat = new Float32Array(COUNT * 2 * 4)
    for (let i = 0; i < COUNT; i++) for (let e = 0; e < 2; e++) {
      const k = i * 2 + e
      anch.set(anchors.subarray(i * 3, i * 3 + 3), k * 3)
      dat.set(data.subarray(i * 4, i * 4 + 4), k * 4)
      end[k] = e
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aAnchor", new THREE.BufferAttribute(anch, 3))
    g.setAttribute("aData", new THREE.BufferAttribute(dat, 4))
    g.setAttribute("aEnd", new THREE.BufferAttribute(end, 1))
    const wires = new THREE.LineSegments(g, mat(WIRE_V, WIRE_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    wires.frustumCulled = false; wires.renderOrder = 3
    scene.add(wires)
  }

  // Sheets: ribbons along the arc just travelled, nearer balls only.
  {
    const SHEETS = Math.min(170, COUNT), SEGS = 12
    const pos = [], seg = [], idx = []
    for (let s = 0; s <= SEGS; s++) for (const side of [-1, 1]) {
      pos.push(0, 0, 0); seg.push(s / SEGS, side)
    }
    for (let s = 0; s < SEGS; s++) {
      const a = s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const base = new THREE.BufferGeometry()
    base.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3))
    base.setAttribute("aSeg", new THREE.BufferAttribute(new Float32Array(seg), 2))
    base.setIndex(idx)
    const g = new THREE.InstancedBufferGeometry()
    g.setIndex(base.index)
    g.setAttribute("position", base.getAttribute("position"))
    g.setAttribute("aSeg", base.getAttribute("aSeg"))
    g.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors.subarray(0, SHEETS * 3), 3))
    g.setAttribute("aData", new THREE.InstancedBufferAttribute(data.subarray(0, SHEETS * 4), 4))
    g.instanceCount = SHEETS
    keep(g)
    const sheets = new THREE.Mesh(g, mat(TRAIL_V, TRAIL_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}))
    sheets.frustumCulled = false; sheets.renderOrder = 2
    scene.add(sheets)
  }

  // ---- the hall: air, floor, lamp, the one who pushed -----------------------
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(620, 32, 20)),
    mat(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -10
  scene.add(sky)
  const floor = new THREE.Mesh(keep(new THREE.CircleGeometry(240, 48)), mat(FLOOR_V, FLOOR_F))
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y
  scene.add(floor)
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), mat(GLOW_V, GLOW_F,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  glow.frustumCulled = false; glow.renderOrder = 6
  scene.add(glow)
  const darkMat = mat(DARK_V, DARK_F)
  const lathe = (pts, x, z, s) => {
    const m = new THREE.Mesh(keep(new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])), 20)), darkMat)
    m.position.set(x, FLOOR_Y, z); m.scale.setScalar(s)
    scene.add(m); return m
  }
  // Lamp stand, and beside it a small standing figure, both nearly silhouette.
  lathe([[.55, 0], [.5, .12], [.09, .3], [.07, 1.7], [.3, 1.95], [.34, 2.2], [.12, 2.45], [.02, 2.6]],
    LAMP[0], LAMP[2], 1)
  lathe([[.34, 0], [.36, .5], [.30, 1.05], [.34, 1.35], [.20, 1.55], [.13, 1.68], [.16, 1.85], [.02, 2.02]],
    LAMP[0] + 1.7, LAMP[2] + .8, 1.05)

  // Dust in the air, so the depth between balls can be felt.
  {
    const N = Math.round(420 * detail), pos = new Float32Array(N * 3), sd = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const a = random() * 6.2832, r = 95 * Math.sqrt(random())
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -8 + random() * 78; pos[i * 3 + 2] = Math.sin(a) * r
      sd[i] = random()
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aSeed", new THREE.BufferAttribute(sd, 1))
    const dust = new THREE.Points(g, mat(DUST_V, DUST_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    dust.frustumCulled = false; dust.renderOrder = 4
    scene.add(dust)
  }

  // ---- the song, turned into state ------------------------------------------
  // Everything is driven by the music values; dt only integrates them. The
  // common phase advances at the slowest pendulum's true rate. During the
  // breath it is drawn to the next extreme and held there (the hang); on the
  // release it is let go, so a thousand weights fall as one.
  let phi = 0, diverge = 1, flower = 0, planeSpin = 0, journey = 0
  let buildLatch = 0, afterLatch = 0, released = 0, amp = .07, clock = 0
  let kickEnv = 0, snareEnv = 0
  const toward = (v, target, rate, dt) => v + (target - v) * Math.min(1, dt * rate)
  function step(frame) {
    const dt = Math.min(.05, Math.max(0, frame.dt || 0)), m = frame.music || {}
    const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
    const hush = sat(m.hush), level = sat(m.level)
    clock += dt
    buildLatch = Math.max(buildLatch, build)
    afterLatch = Math.max(afterLatch, after)
    if (after > .02) released = 1
    if (hush > .6 && after < .05 && released) {          // a new song: let go of the latches
      buildLatch = toward(buildLatch, 0, .25, dt)
      afterLatch = toward(afterLatch, 0, .25, dt)
      if (buildLatch < .05) released = 0
    }
    const rest = released ? sat(hush * 1.4) * (1 - after) : 0

    // Phase: free swing, drawn to the extreme in the breath, let go after.
    const gatherEase = smooth(gather)
    if (gather > .02 && after < .02) {
      const target = Math.ceil(phi / 6.2831853) * 6.2831853
      phi += (omega0 * (1 - gatherEase) + (target - phi) * 1.6 * gatherEase) * dt
      if (target - phi < .002) phi = target
    } else {
      const rate = (1 - .78 * rest) * (.82 + .18 * level)
      phi += omega0 * rate * dt
    }
    u.uPhiDir.value = 1

    // Divergence: full own-time in the verse, none in the breath, part way
    // back as the flower opens, small again at rest.
    const divTarget = gather > .02 && after < .02 ? 0
      : after > .02 ? .46 * (1 - .55 * rest)
      : released ? .2 : 1
    diverge = toward(diverge, divTarget, divTarget < diverge ? .8 : .09, dt)

    // The flower: swing planes turn progressively along the spiral after the
    // release, and the whole pattern slowly turns while the song is full.
    flower = toward(flower, after > .02 ? 1 : released ? .35 : 0, after > .02 ? .13 : .06, dt)
    planeSpin += dt * .045 * after
    u.uPlane.value = 1.5 + planeSpin
    u.uFlower.value = flower

    // Amplitude: one ball in the hush, growing through the verse, held high
    // in the breath, largest for the fall, small at rest.
    const ampTarget = (.065 + .075 * build + .045 * gather + .06 * after) * (1 - .74 * rest)
    amp = toward(amp, ampTarget, .8, dt)
    u.uAmp.value = amp
    u.uBuild.value = buildLatch
    u.uGatherHold.value = gatherEase * (1 - after)
    u.uPhi.value = phi
    u.uDiverge.value = diverge
    u.uTrail.value = .2 + .7 * after + .25 * build
    u.uTrailLen.value = .4 + .5 * after
    u.uWire.value = .5 + .35 * after
    u.uGlow.value = .8 + .7 * after + .3 * gather
    u.uClock.value = clock

    kickEnv = Math.max(sat(m.hitKick), kickEnv * Math.exp(-dt * 5))
    snareEnv = Math.max(sat(m.hitSnare), snareEnv * Math.exp(-dt * 5))
    u.uKick.value = kickEnv * (1 - gatherEase * .7)
    u.uSnare.value = snareEnv * after

    // Camera: far below and outside at first, travelling in through the verse
    // as the waves form, held in the breath, then rising through the hall for
    // the ten seconds after the release, settling among the balls at rest.
    const jTarget = Math.min(1, .42 * buildLatch + .62 * afterLatch)
    journey = toward(journey, jTarget, .16, dt)
    const j = smooth(journey)
    const ang = -.5 + j * 2.75 + Math.sin(clock * .05) * .03
    const rad = mixn(114, 37, j)
    const hgt = mixn(-1, 45, Math.pow(j, 1.25))
    eye.position.set(Math.cos(ang) * rad, hgt, Math.sin(ang) * rad)
    eye.lookAt(0, mixn(29, 38, j), 0)
  }
  function resize(w, h) {
    eye.aspect = w / h
    eye.fov = w > h ? 47 : 55
    eye.updateProjectionMatrix()
    u.uPx.value = h
  }
  resize(width, height)
  step({dt: 0, music: {}})
  return {scene, eye, step, resize,
    dispose() { for (const x of disposables) x.dispose() }}
}
