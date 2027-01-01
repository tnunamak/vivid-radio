// Pendulum, revised: ONE long row of forty great bronze balls looked along
// into the depth, the nearest large in the upper left, the farthest a point
// near the middle of the upper half. Left and right beyond it, in haze, the
// same row again four times. No floor, no horizon, no pale wall: dark violet
// depth below, kept calm behind the jellyfish in the lower middle.
//
// Exact pendulum-wave physics, computed from pendulum time tau alone. Ball i
// has omega_i = sqrt(g / L_i) = 1.099 + i * pi / 10, so each wire is a little
// shorter than the one before and the phases run apart evenly: the row by
// itself becomes a wave, a serpent, two and three crossing rows, chaos, and
// a line again. In the quiet tau runs slow and the angle is small, a slow
// serpent. While the song draws its breath the balls are drawn into one line
// and held at the far side at thirty-five degrees. On the release tau starts
// from zero and they all fall together, past the small hanging platform in
// the middle where somebody stands with a lamp, coat blown by the wind of it;
// three seconds in, the phase step is 54 degrees and the serpent is complete
// and wide across the picture, and at ten seconds the step is pi and every
// ball crosses the centre line together for a moment. Each ball trails a
// soft ribbon half a second long, amber on the left of its swing, pale blue
// on the right, so the figure is a drawing of light.
//
// Two colours only: night violet and warm bronze/amber, the lamp the one
// warm source. The camera drifts slowly in and up, with weight; nothing
// pops in, everything large was first seen small and far in the haze.
export const about = {name: "pendulum", says: "one row of forty bronze pendulums falls as a serpent of light"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const mixn = (a, b, k) => a + (b - a) * k
const smooth = x => { const k = sat(x); return k * k * (3 - 2 * k) }
const TAU = 6.2831853, AMP = .6109            // thirty-five degrees, in radians
const PLAT = [1.7, 2.4, -45]                  // the hanging platform, middle distance

import {BALL_V, BALL_F, WIRE_V, WIRE_F, TRAIL_V, TRAIL_F, SKY_V, SKY_F,
  DARK_V, DARK_F, GLOW_V, GLOW_F, DUST_V, DUST_F} from "./night-pendulum-shaders.js"
export function create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.3, Math.min(1, quality && quality.detail ? quality.detail : .7))
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .1, 900)
  const u = {
    uTau: {value: .6}, uAmp: {value: .10}, uAlign: {value: 0}, uLag: {value: .15},
    uLamp: {value: new THREE.Vector3(PLAT[0] + .8, PLAT[1] + 1.7, PLAT[2])},
    uAfter: {value: 0}, uGather: {value: 0}, uKick: {value: 0},
    uTrail: {value: .4}, uClock: {value: 0}, uPx: {value: height}
  }
  const disposables = []
  const keep = x => { disposables.push(x); return x }
  const mat = (vertexShader, fragmentShader, extra) => keep(new THREE.ShaderMaterial(
    Object.assign({uniforms: u, vertexShader, fragmentShader}, extra || {})))

  // ---- the rows -------------------------------------------------------------
  // The hero row first, then the same row four times beyond it, left and
  // right, set back and dimmed into haze. Forty balls each; wires shorten
  // and balls shrink a little with depth, perspective does the rest.
  const ROWS = [
    {x: 0, z: 0, dim: 1, phase: 0},
    {x: -17, z: -55, dim: .40, phase: 1.7},
    {x: 16, z: -70, dim: .34, phase: 3.4},
    {x: -30, z: -120, dim: .26, phase: 5.1},
    {x: 29, z: -135, dim: .22, phase: 2.6}
  ]
  const PER = 40, COUNT = ROWS.length * PER
  const anchors = new Float32Array(COUNT * 3), data = new Float32Array(COUNT * 4)
  const phases = new Float32Array(COUNT), wires = new Float32Array(COUNT)
  for (let r = 0; r < ROWS.length; r++) for (let i = 0; i < PER; i++) {
    const k = r * PER + i, s = i / (PER - 1)
    anchors[k * 3] = ROWS[r].x - 1.35 + i * .027 + (random() - .5) * .05
    anchors[k * 3 + 1] = 3 + i * .315
    anchors[k * 3 + 2] = ROWS[r].z - 14 - i * 2.65
    data[k * 4] = i
    data[k * 4 + 1] = ROWS[r].dim
    data[k * 4 + 2] = mixn(1.28, .92, s) * (.96 + random() * .08)
    data[k * 4 + 3] = mixn(3.5, 2.5, s)
    phases[k] = ROWS[r].phase
    wires[k] = mixn(48, 34, s)
  }
  const instanced = base => {
    const g = new THREE.InstancedBufferGeometry()
    if (base.index) g.setIndex(base.index)
    g.setAttribute("position", base.getAttribute("position"))
    if (base.getAttribute("normal")) g.setAttribute("normal", base.getAttribute("normal"))
    if (base.getAttribute("aSeg")) g.setAttribute("aSeg", base.getAttribute("aSeg"))
    g.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors, 3))
    g.setAttribute("aData", new THREE.InstancedBufferAttribute(data, 4))
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1))
    g.instanceCount = COUNT
    return keep(g)
  }
  const segW = detail > .8 ? 24 : 18, segH = detail > .8 ? 16 : 12
  const balls = new THREE.Mesh(instanced(keep(new THREE.SphereGeometry(1, segW, segH))),
    mat(BALL_V, BALL_F))
  balls.frustumCulled = false
  scene.add(balls)

  // Wires: one fine bright line per ball, running up out of the picture and
  // fading into the violet, so they hang from far above.
  {
    const anch = new Float32Array(COUNT * 2 * 3), dat = new Float32Array(COUNT * 2 * 4)
    const pha = new Float32Array(COUNT * 2), end = new Float32Array(COUNT * 2)
    const wir = new Float32Array(COUNT * 2), pos = new Float32Array(COUNT * 2 * 3)
    for (let i = 0; i < COUNT; i++) for (let e = 0; e < 2; e++) {
      const k = i * 2 + e
      anch.set(anchors.subarray(i * 3, i * 3 + 3), k * 3)
      dat.set(data.subarray(i * 4, i * 4 + 4), k * 4)
      pha[k] = phases[i]; wir[k] = wires[i]; end[k] = e
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.setAttribute("aAnchor", new THREE.BufferAttribute(anch, 3))
    g.setAttribute("aData", new THREE.BufferAttribute(dat, 4))
    g.setAttribute("aPhase", new THREE.BufferAttribute(pha, 1))
    g.setAttribute("aEnd", new THREE.BufferAttribute(end, 1))
    g.setAttribute("aWire", new THREE.BufferAttribute(wir, 1))
    const lines = new THREE.LineSegments(g, mat(WIRE_V, WIRE_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
    lines.frustumCulled = false; lines.renderOrder = 3
    scene.add(lines)
  }

  // Ribbons: half a second of each ball's path, drawn as soft light.
  {
    const SEGS = 16, pos = [], seg = [], idx = []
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
    const ribbons = new THREE.Mesh(instanced(base), mat(TRAIL_V, TRAIL_F,
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
       side: THREE.DoubleSide}))
    ribbons.frustumCulled = false; ribbons.renderOrder = 2
    scene.add(ribbons)
  }

  // ---- the air --------------------------------------------------------------
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(620, 32, 20)),
    mat(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false}))
  sky.frustumCulled = false; sky.renderOrder = -10
  scene.add(sky)
  {
    const N = Math.round(260 * detail), pos = new Float32Array(N * 3), sd = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (random() - .5) * 64
      pos[i * 3 + 1] = random() * 26
      pos[i * 3 + 2] = -10 - random() * 115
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

  // ---- the platform ---------------------------------------------------------
  // A small round deck hanging on its own wires in the middle distance, a
  // lamp on a stand, and somebody small beside it. It sways almost
  // imperceptibly about a point far above; the coat flutters when the balls
  // fall past and on the kick.
  const darkMat = mat(DARK_V, DARK_F)
  const hang = new THREE.Group()
  hang.position.set(PLAT[0], PLAT[1] + 46, PLAT[2])
  scene.add(hang)
  const deckY = -46
  const deck = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.6, 1.38, .24, 36)), darkMat)
  deck.position.y = deckY; hang.add(deck)
  const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(1.6, .055, 8, 40)), darkMat)
  rim.rotation.x = Math.PI / 2; rim.position.y = deckY + .34; hang.add(rim)
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU
    const post = new THREE.Mesh(keep(new THREE.CylinderGeometry(.022, .022, .34, 6)), darkMat)
    post.position.set(Math.cos(a) * 1.6, deckY + .17, Math.sin(a) * 1.6)
    hang.add(post)
  }
  const lathe = (pts, x, z, s) => {
    const m = new THREE.Mesh(keep(new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])), 20)), darkMat)
    m.position.set(x, deckY + .12, z); m.scale.setScalar(s)
    hang.add(m); return m
  }
  lathe([[.26, 0], [.23, .06], [.045, .16], [.035, .92], [.15, 1.06], [.17, 1.2], [.06, 1.31], [.015, 1.38]],
    .8, 0, 1)                                            // the lamp stand
  const figure = lathe([[.19, 0], [.20, .28], [.16, .58], [.19, .76], [.11, .88], [.07, .96], [.09, 1.05], [.015, 1.14]],
    -.35, .28, 1)                                        // the somebody
  const coat = new THREE.Mesh(keep(new THREE.ConeGeometry(.21, .62, 12)), darkMat)
  coat.scale.set(1, 1, .45)
  coat.position.set(-.52, deckY + .55, .28)
  hang.add(coat)
  {
    const pts = []
    for (let k = 0; k < 4; k++) {
      const a = (k + .5) / 4 * TAU
      pts.push(Math.cos(a) * 1.5, deckY + .06, Math.sin(a) * 1.5, 0, 2, 0)
    }
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3))
    const lineMat = keep(new THREE.LineBasicMaterial(
      {color: new THREE.Color(.30, .24, .55), transparent: true, opacity: .5}))
    const lines = new THREE.LineSegments(g, lineMat)
    lines.frustumCulled = false
    hang.add(lines)
  }
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), mat(GLOW_V, GLOW_F,
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}))
  glow.position.set(PLAT[0] + .8, PLAT[1] + 1.38, PLAT[2])
  glow.frustumCulled = false; glow.renderOrder = 6
  scene.add(glow)

  // ---- the song -------------------------------------------------------------
  // Everything is driven by the music values; dt only integrates them. Tau
  // is pendulum time: slow in the quiet, drawn to a standstill while the
  // breath is held, then restarted at the release so the fall, the complete
  // serpent at three seconds and the one line at ten are exact. Afterwards
  // tau keeps turning while the angle settles, so the world does not stand
  // still, and a new song is let in through the held line, never a jump.
  let tau = .6, amp = .10, align = 0, clock = 0
  let released = 0, resetting = 0, buildLatch = 0, afterLatch = 0
  let journey = 0, kickEnv = 0
  const toward = (v, target, rate, dt) => v + (target - v) * Math.min(1, dt * rate)
  function step(frame) {
    const dt = Math.min(.05, Math.max(0, frame.dt || 0)), m = frame.music || {}
    const build = sat(m.build), gather = sat(m.gather), after = sat(m.after)
    const hush = sat(m.hush), level = sat(m.level)
    clock += dt
    buildLatch = Math.max(buildLatch, build)
    afterLatch = Math.max(afterLatch, after)
    if (after > .03 && !released && !resetting) { released = 1; tau = 0 }
    if (released && hush > .55 && after < .05 && tau > 13) resetting = 1
    const gathering = gather > .02 && after < .02

    let rate, ampTarget, alignTarget
    if (resetting) {
      rate = .12; ampTarget = .10; alignTarget = 1
      if (align > .98) { tau = .6; released = 0; resetting = 0; buildLatch = 0; afterLatch = 0 }
    } else if (released) {
      const rest = sat(hush * 1.4) * (1 - after)
      rate = 1 - .62 * rest
      ampTarget = AMP * (1 - .72 * rest)
      alignTarget = 0
    } else if (gathering) {
      rate = .30 * (1 - smooth(gather)) + .015
      ampTarget = mixn(.16, AMP, smooth(gather))
      alignTarget = smooth(gather)
    } else {
      rate = .30 + .22 * build + .10 * level
      ampTarget = .10 + .07 * buildLatch
      alignTarget = 0
    }
    tau += rate * dt
    amp = toward(amp, ampTarget, gathering ? 1.4 : .55, dt)
    align = toward(align, alignTarget, gathering || resetting ? 1.6 : .8, dt)
    kickEnv = Math.max(sat(m.hitKick), kickEnv * Math.exp(-dt * 5))

    u.uTau.value = tau
    u.uAmp.value = amp
    u.uAlign.value = align
    u.uLag.value = .5 * Math.max(rate, .08)
    u.uAfter.value = after
    u.uGather.value = gather
    u.uKick.value = kickEnv * (1 - gather * .7)
    u.uTrail.value = .35 + .40 * buildLatch + .75 * after
    u.uClock.value = clock

    // The platform sways about its high hanging point; the lamp rides it,
    // and the coat is blown by the fall and by small kicks.
    hang.rotation.z = Math.sin(clock * .17) * .0042
    hang.rotation.x = Math.cos(clock * .13) * .0032
    const wind = after * .8 + kickEnv * .45
    coat.rotation.z = -.35 - wind * .75 + Math.sin(clock * 7.3) * .07 * wind
    figure.rotation.z = Math.sin(clock * .4) * .012 - wind * .03
    u.uLamp.value.set(
      PLAT[0] + .8 + 46 * Math.sin(hang.rotation.z),
      PLAT[1] + 1.7,
      PLAT[2] - 46 * Math.sin(hang.rotation.x))
    glow.position.set(u.uLamp.value.x, PLAT[1] + 1.38, u.uLamp.value.z)

    // Camera: low and a little to the right at first, the row small and
    // clear above us in the haze, travelling slowly in and up through the
    // verse so the near balls grow, then gliding on under them while the
    // song is full and settling back a little at rest. It looks up and
    // along the row the whole time; the lower middle stays dark and calm.
    const rest = released ? sat(hush * 1.4) * (1 - after) : 0
    journey = toward(journey, Math.min(1, .45 * buildLatch + .55 * afterLatch), .16, dt)
    const j = smooth(journey)
    eye.position.set(
      mixn(.5, -.2, j) + Math.sin(clock * .045) * .35,
      mixn(-.4, 1.0, j) - rest * .8,
      mixn(6, -2.5, j) + rest * 3)
    eye.lookAt(-.9 + Math.sin(clock * .03) * .4, 4.8, -70)
  }
  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = w > h ? 47 : 54
    eye.updateProjectionMatrix()
    u.uPx.value = h
  }
  resize(width, height)
  step({dt: 0, music: {}})
  return {scene, eye, step, resize,
    dispose() { for (const x of disposables) x.dispose() }}
}
