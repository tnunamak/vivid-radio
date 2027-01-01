// Pendulum, second round: a long glowing serpent of bronze balls, looked
// up at from below and along its length.
//
// About twenty-four rows of pendulums run away from us into the depth, the
// near balls house-sized and low, the far ones higher on shorter wires and
// dissolving into violet. In each row the phase steps evenly from ball to
// ball as it goes deeper, so the row itself is a wave. Already in the quiet
// a slow wave runs through them, once every ten seconds or so, each ball
// trailing a soft ribbon of light, amber on the one side of its swing and
// pale blue on the other. Somebody tiny stands with a lamp on a small round
// platform that hangs on its own wires in the upper half of the picture;
// below us there is only depth, no floor and no horizon.
//
// In the breath the wave is drawn out of them: every ball arrives at the
// same side together and hangs there, held. On the release they fall
// together, and because the phase step grows evenly with depth the line of
// them becomes a wave, then a snake winding away above us, then two arms,
// then -- as a twist across the rows and a turning of the swing planes
// grow and fade -- a double spiral. Ten seconds after the release the step
// has grown by a whole turn, they come together again in one straight line
// for a moment, and go on. The near balls never leave: the camera stays
// low, travels in under them and lets them cross the picture overhead,
// looking up and along the rows the whole time, never down on them.
//
// Two colours only, night violet and warm bronze, with the lamp the one
// warm source and a pale glow far above. The only motion is the physics,
// the slow camera, and small glints on the beat.
import {BALL_V, BALL_F, WIRE_V, WIRE_F, TRAIL_V, TRAIL_F, SKY_V, SKY_F,
  GLOW_V, GLOW_F, DARK_V, DARK_F, LINE_V, LINE_F, DUST_V, DUST_F}
  from "./night-pendulum-shaders.js"
export const about = {name: "pendulum", says: "a serpent of bronze pendulums falls as one wave, then opens into a double spiral"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const mixn = (a, b, k) => a + (b - a) * k
const smooth = x => { const k = sat(x); return k * k * (3 - 2 * k) }
const ROWS = 24, PIVOT_Y = 66, TAU = 6.2831853
const PLAT = [-6.6, 15, -29]            // the hanging platform, upper left
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.3, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / height, .1, 900)
  const DEPTH = Math.round(20 + 16 * detail)          // balls along each row
  const COUNT = ROWS * DEPTH
  const u = {
    uPhi: {value: 0}, uStep: {value: .24}, uRowPhase: {value: .045},
    uAmp: {value: 1}, uFlower: {value: 0}, uDepth: {value: DEPTH - 1},
    uLamp: {value: new THREE.Vector3(PLAT[0] + .9, PLAT[1] + 2.1, PLAT[2])},
    uKick: {value: 0}, uSnare: {value: 0}, uGlow: {value: 1},
    uWire: {value: .8}, uTrail: {value: .35}, uTrailLen: {value: .5},
    uGlowSize: {value: 3.4}, uClock: {value: 0}, uPx: {value: height}
  }
  const disposables = []
  const keep = x => { disposables.push(x); return x }
  const mat = (vertexShader, fragmentShader, extra) => keep(new THREE.ShaderMaterial(
    Object.assign({uniforms: u, vertexShader, fragmentShader}, extra || {})))

  // ---- the rows, laid out once ----------------------------------------------
  // Ordered by depth first, so the near balls -- the ones that must stay
  // large and cross the picture -- are the first instances and get the
  // roundest geometry. Wires shorten and balls shrink a little with depth;
  // perspective and haze do the rest.
  const anchors = new Float32Array(COUNT * 3), data = new Float32Array(COUNT * 4)
  for (let d = 0; d < DEPTH; d++) {
    const s = d / (DEPTH - 1)
    for (let r = 0; r < ROWS; r++) {
      const i = d * ROWS + r
      anchors[i * 3] = (r - (ROWS - 1) / 2) * 3.4 + (random() - .5) * .3
      anchors[i * 3 + 1] = PIVOT_Y
      anchors[i * 3 + 2] = 10 - d * 4.6 + (random() - .5) * .5
      data[i * 4] = mixn(54, 34, s)                       // wire length
      data[i * 4 + 1] = mixn(2.05, 1.12, s) * (.94 + random() * .12)
      data[i * 4 + 2] = d                                 // place along the row
      data[i * 4 + 3] = r                                 // row
    }
  }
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
  const NEAR = Math.min(ROWS * 6, COUNT)
  const nearBalls = new THREE.Mesh(instanced(keep(new THREE.SphereGeometry(1, 20, 14)), 0, NEAR), ballMat)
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

  // Ribbons: every ball trails a soft short wake along its arc.
  {
    const SEGS = 14, pos = [], seg = [], idx = []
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
    g.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors, 3))
    g.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4))
    g.instanceCount = COUNT
    keep(g)
    const ribbons = new THREE.Mesh(g, mat(TRAIL_V, TRAIL_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide}))
    ribbons.frustumCulled = false; ribbons.renderOrder = 2
    scene.add(ribbons)
  }

  // ---- the air, and the platform that hangs in it ---------------------------
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(620, 32, 20)),
    mat(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -10
  scene.add(sky)
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), mat(GLOW_V, GLOW_F,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  glow.frustumCulled = false; glow.renderOrder = 6
  scene.add(glow)

  // The platform hangs from far above on its own wires and sways almost
  // imperceptibly about that high point: a small round deck with a rim, a
  // lamp on a stand, and somebody standing beside it, a twentieth of the
  // picture's height, in its upper half.
  const darkMat = mat(DARK_V, DARK_F)
  const hang = new THREE.Group()
  hang.position.set(PLAT[0], PIVOT_Y, PLAT[2])
  scene.add(hang)
  const deckY = PLAT[1] - PIVOT_Y
  const deck = new THREE.Mesh(keep(new THREE.CylinderGeometry(2.6, 2.25, .38, 36)), darkMat)
  deck.position.y = deckY; hang.add(deck)
  const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(2.6, .09, 8, 40)), darkMat)
  rim.rotation.x = Math.PI / 2; rim.position.y = deckY + .55; hang.add(rim)
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU
    const post = new THREE.Mesh(keep(new THREE.CylinderGeometry(.035, .035, .55, 6)), darkMat)
    post.position.set(Math.cos(a) * 2.6, deckY + .28, Math.sin(a) * 2.6)
    hang.add(post)
  }
  const lathe = (pts, x, z, s) => {
    const m = new THREE.Mesh(keep(new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])), 20)), darkMat)
    m.position.set(x, deckY + .19, z); m.scale.setScalar(s)
    hang.add(m); return m
  }
  lathe([[.42, 0], [.38, .1], [.07, .26], [.055, 1.45], [.24, 1.68], [.27, 1.9], [.09, 2.08], [.02, 2.2]],
    .9, 0, 1)                                            // the lamp stand
  lathe([[.30, 0], [.32, .45], [.26, .95], [.30, 1.22], [.17, 1.4], [.115, 1.52], [.14, 1.67], [.02, 1.82]],
    -.55, .45, 1)                                        // the somebody
  {
    const pts = []
    for (let k = 0; k < 4; k++) {
      const a = (k + .5) / 4 * TAU
      pts.push(Math.cos(a) * 2.45, deckY + .1, Math.sin(a) * 2.45, 0, 14, 0)
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3))
    const lines = new THREE.LineSegments(g, mat(LINE_V, LINE_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    lines.frustumCulled = false; lines.renderOrder = 3
    hang.add(lines)
  }

  // Dust in the air along the rows, so the depth between balls can be felt.
  {
    const N = Math.round(380 * detail), pos = new Float32Array(N * 3), sd = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (random() - .5) * 72
      pos[i * 3 + 1] = 2 + random() * 42
      pos[i * 3 + 2] = 14 - random() * 135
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
  // common phase turns once in about ten seconds, so in the quiet the wave
  // runs through the rows at that pace. In the breath the phase is drawn to
  // the nearest extreme and the step between balls is drawn to nothing, so
  // they hang in straight rows at one side, held. After the release the
  // step grows by a whole turn over ten seconds of full song -- bow, wave,
  // snake, two arms, double spiral, and the straight line again -- while a
  // twist across the rows and a turning of the planes grow and fade inside
  // those ten seconds, so the line at the end is truly straight.
  const OMEGA = TAU / 10
  let phi = 0, stepPhase = .24, rowPhase = .045, flower = 0, amp = 1
  let buildLatch = 0, afterLatch = 0, released = 0, fullTau = 0, clock = 0
  let journey = 0, kickEnv = 0, snareEnv = 0
  let gatherHeld = null, stepAtRelease = 0, stepWrapped = 0
  const toward = (v, target, rate, dt) => v + (target - v) * Math.min(1, dt * rate)
  function step(frame) {
    const dt = Math.min(.05, Math.max(0, frame.dt || 0)), m = frame.music || {}
    const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
    const hush = sat(m.hush), level = sat(m.level)
    clock += dt
    buildLatch = Math.max(buildLatch, build)
    afterLatch = Math.max(afterLatch, after)
    if (after > .02 && !released) { released = 1; stepAtRelease = stepPhase; fullTau = 0; stepWrapped = 0 }
    if (hush > .6 && after < .05 && released) {          // a new song: let go
      buildLatch = toward(buildLatch, 0, .25, dt)
      afterLatch = toward(afterLatch, 0, .25, dt)
      if (buildLatch < .05) { released = 0; fullTau = 0 }
    }
    const rest = released ? sat(hush * 1.4) * (1 - after) : 0
    const gathering = gather > .02 && after < .02

    // Phase and step.
    if (gathering) {
      if (!gatherHeld) gatherHeld = {
        phi0: phi, phi1: Math.round(phi / Math.PI) * Math.PI,
        step0: stepPhase, row0: rowPhase
      }
      const k = smooth(gather)
      phi = mixn(gatherHeld.phi0, gatherHeld.phi1, k)
      stepPhase = gatherHeld.step0 * (1 - k)
      rowPhase = gatherHeld.row0 * (1 - k)
      flower = toward(flower, 0, 1.2, dt)
    } else {
      gatherHeld = null
      phi += OMEGA * (.82 + .35 * level) * (1 - .55 * rest) * dt
      if (released) {
        fullTau += dt
        const k = sat(fullTau / 10)
        const grown = TAU * Math.pow(k, 1.55)
        if (fullTau > 10.4 && !stepWrapped) { stepPhase -= TAU; stepWrapped = 1 }
        stepPhase = fullTau > 10.4
          ? toward(stepPhase, .24, .16, dt)
          : mixn(stepAtRelease, grown, smooth(fullTau / 1.2))
        const twist = Math.sin(Math.PI * sat((fullTau - 2) / 8))
        rowPhase = .26 * twist * (fullTau > 10.4 ? Math.max(0, 1 - (fullTau - 10.4)) : 1)
          + .045 * sat((fullTau - 10.4) / 3)
        flower = Math.max(0, twist)
      } else {
        stepPhase = toward(stepPhase, .24, .2, dt)
        rowPhase = toward(rowPhase, .045, .2, dt)
        flower = toward(flower, 0, .3, dt)
      }
    }

    // Amplitude in metres: a slow wave already in the quiet, held wide in
    // the breath, widest for the fall, settling small at rest.
    const ampTarget = gathering ? 3.1
      : (.95 + .55 * buildLatch + 1.85 * after) * (1 - .68 * rest)
    amp = toward(amp, ampTarget, gathering ? 1.1 : .65, dt)
    u.uPhi.value = phi
    u.uStep.value = stepPhase
    u.uRowPhase.value = rowPhase
    u.uFlower.value = flower
    u.uAmp.value = amp
    u.uTrail.value = .30 + .45 * buildLatch + .75 * after
    u.uTrailLen.value = .42 + .3 * after
    u.uWire.value = .62 + .3 * after
    u.uGlow.value = .85 + .55 * after + .25 * gather
    u.uClock.value = clock

    kickEnv = Math.max(sat(m.hitKick), kickEnv * Math.exp(-dt * 5))
    snareEnv = Math.max(sat(m.hitSnare), snareEnv * Math.exp(-dt * 5))
    u.uKick.value = kickEnv * (1 - gather * .7)
    u.uSnare.value = snareEnv * after

    // The platform sways about its high hanging point; the lamp rides it.
    hang.rotation.z = Math.sin(clock * .17) * .0042
    hang.rotation.x = Math.cos(clock * .13) * .0032
    u.uLamp.value.set(
      PLAT[0] + .9 + (PIVOT_Y - PLAT[1]) * Math.sin(hang.rotation.z),
      PLAT[1] + 2.1,
      PLAT[2] - (PIVOT_Y - PLAT[1]) * Math.sin(hang.rotation.x))

    // Camera: low and far at first, the rows small and clear above us,
    // travelling in through the verse under the near balls, then gliding
    // forward beneath them while the song is full so they cross the picture
    // overhead and the serpent winds away above. It looks up and along the
    // rows the whole time, and settles a little at rest.
    const jTarget = Math.min(1, .45 * buildLatch + .55 * afterLatch)
    journey = toward(journey, jTarget, .17, dt)
    const j = smooth(journey)
    const seg = (a, b, c, d) => j < .45 ? mixn(a, b, smooth(j / .45))
      : j < .72 ? mixn(b, c, smooth((j - .45) / .27))
      : mixn(c, d, smooth((j - .72) / .28))
    eye.position.set(
      seg(0, -2.5, 1.5, 0) + Math.sin(clock * .045) * .5,
      seg(-2, 1.5, 4, 5.5) - rest * 1.6,
      seg(34, 23, 16, 10) + rest * 5)
    eye.lookAt(seg(0, 0, -1, -1.5), seg(23, 24, 25, 26), -85)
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
