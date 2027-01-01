// Somebody in a long red dress dances slowly on a small round stage under one lamp, and fine threads go up from the wrists, the shoulders and the head into the dark.
// On the release the light climbs the threads and we climb with it: two hands of evening cloud hold them. Then the hands let go, the threads fall like slow rain, and the dancer turns freely on the full moon, which was the stage.
// The hands are in night-marionette-hands.js; the stage, the dancer, the threads and the air in night-marionette-stage.js.
import * as H from "./night-marionette-hands.js"
import * as S from "./night-marionette-stage.js"
export const about = {name: "marionette", says: "a dancer on a small stage hangs on fine threads; far above two hands of evening cloud hold them, and let go, and the stage is the full moon"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 40, TAN = Math.tan(FOV * Math.PI / 360), TAU = Math.PI * 2, UP = 62 * Math.PI / 180, SIN = Math.sin(UP), COS = Math.cos(UP)
const LOW = .30, HIGH = .13 // where the dancer, and later the moon, stands in the picture: -1 the lower edge, 1 the upper
const LETGO = 5.3 // so long after the release the hands open

// An arm in the dancer's own room, as out to the side, up, and forward: two points that draw it, and the hand
const ARM = {
  low: [.30, 1.18, .05, .37, .98, .15, .27, .88, .25], side: [.34, 1.42, .03, .56, 1.35, .10, .75, 1.25, .14], high: [.30, 1.55, 0, .36, 1.86, .03, .15, 2.03, .07],
  front: [.30, 1.24, .14, .36, 1.22, .38, .12, 1.31, .48], wing: [.34, 1.50, -.03, .60, 1.57, -.05, .85, 1.68, -.03],
}
const LEFT = [ARM.low, ARM.side, ARM.high, ARM.side, ARM.front, ARM.low], RIGHT = [ARM.front, ARM.low, ARM.side, ARM.wing, ARM.low, ARM.side]
const PLUCK = [1, 7, 2, 6, 3, 8, 4, 9, 0, 5] // which finger plays next: 0 to 4 the left hand in the picture, from its thumb; 5 to 9 the right one

export function create({THREE, renderer, random, width, height}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), many = n => Array.from({length: n}, () => V3()), scene = new THREE.Scene(), cloudScene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .1, 200), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uMoon: 0, uWarm: 1, uRose: 0, uRoseAt: V3(0, 1, 0), uHaloSize: S.RADIUS / .20, uStretch: 1, uCone: 1, uAt: V3(), uTwist: V3(), uSwing: V3(), uFlare: .45, uFly: 0, uLift: 0, uBone: many(20), uFront: V3(0, 0, 1),
    uAnchor: many(5), uTip: many(10), uFall: 0, uPixel: .002, uClimb: -.3, uOn: 1, uRun: 2, uRunGlow: 0, uKey: V3(0, 1, 0), uSize: 1, uShow: 0, uGlow: 0, uPlay: 0, uAspect: 1, uHands: null, uKnuckle: H.KNUCKLES.map(k => V3(...k))}).map(([k, value]) => [k, {value}]))
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...more.uniforms}, side: THREE.DoubleSide, transparent: true, depthTest: more.test ?? true, depthWrite: more.write ?? false, toneMapped: false,
      ...(more.plain ? {blending: THREE.NoBlending} : {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; (more.into ?? scene).add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), solid = {write: true}
  add(quad, S.SKY_VERT, S.SKY_FRAG, 0, {test: false})
  const halo = add(quad, S.HALO_VERT, S.HALO_FRAG, 1, {test: false})
  add(S.net(THREE, 10, 144), S.STAGE_VERT, S.STAGE_FRAG, 2, solid)
  add(S.net(THREE, 40, 176), S.SKIRT_VERT, S.SKIRT_FRAG, 3, solid)
  add(S.net(THREE, 24, 14, 5), S.BODY_VERT, S.BODY_FRAG, 4, solid)
  const cone = add(quad, S.CONE_VERT, S.CONE_FRAG, 5)

  // the hands have a small picture of their own, half as wide and half as high
  const target = new THREE.WebGLRenderTarget(Math.max(2, Math.round(width / 2)), Math.max(2, Math.round(height / 2)), {type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, generateMipmaps: false}); owned.push(target); u.uHands.value = target.texture
  const hand = H.handGeometry(THREE), hands = [-1, 1].map(side => ({side, base: V3(), matrix: new THREE.Matrix4(), bend: new Float32Array(5)}))
  for (const h of hands) add(hand, H.HAND_VERT, H.HAND_FRAG, 0, {write: true, plain: true, into: cloudScene, uniforms: {uHand: {value: h.matrix}, uBend: {value: h.bend}, uSide: {value: h.side}}})
  const laid = add(quad, H.FLAT_VERT, H.LAY_FRAG, 6, {test: false}); laid.visible = false

  // two strands from every fingertip: the thumbs hold the head, the next two fingers a wrist, the last two a shoulder
  const lines = S.net(THREE, 44, 1, 1, THREE.InstancedBufferGeometry), what = new Float32Array(S.LINES * 4)
  for (let i = 0; i < S.LINES; i++) { const tip = i % 10, f = tip % 5, h = tip < 5 ? 0 : 1; what.set([f === 0 ? 4 : f < 3 ? h : 2 + h, tip, (i + .15 + .7 * random()) / S.LINES, i < 10 ? 0 : 1], i * 4) }
  lines.setAttribute("what", new THREE.InstancedBufferAttribute(what, 4)); lines.instanceCount = S.LINES; add(lines, S.LINE_VERT, S.LINE_FRAG, 7)

  // The great picture is laid out for the eye that will see it: x and y in half heights from the middle, d how far from the eye. a, b, c: right, up, and towards the eye.
  const world = (out, a, b, c) => out.set(a, b * COS + c * SIN, c * COS - b * SIN)
  const X = V3(), Y = V3(), Z = V3(), p = V3(), aim = V3(); let FAR = 34, aspect = 1
  const place = (out, x, y, d) => world(out, x * TAN * d, (y - HIGH) * TAN * d, FAR - d)
  const lay = () => {
    aspect = width / Math.max(1, height); const broad = ease(.7, 1.6, aspect), narrow = Math.min(1, aspect / .46)
    FAR = S.RADIUS / (TAN * mix(.14, .165, broad) * narrow); const d = FAR * .60, size = mix(.300, .335, broad) * narrow * TAN * d, lean = .20, away = .22
    for (const h of hands) {
      const yx = -h.side * Math.sin(lean) * Math.cos(away), yy = -Math.cos(lean) * Math.cos(away), yz = -Math.sin(away), zx = -yx * yz, zy = -yy * yz, zz = 1 - yz * yz, l = Math.hypot(zx, zy, zz)
      world(Y, yx, yy, yz); world(Z, zx / l, zy / l, zz / l); X.crossVectors(Y, Z).multiplyScalar(h.side); place(h.base, h.side * mix(.236, .44, broad) * narrow, .80, d)
      h.matrix.set(X.x * size, Y.x * size, Z.x * size, h.base.x, X.y * size, Y.y * size, Z.y * size, h.base.y, X.z * size, Y.z * size, Z.z * size, h.base.z, 0, 0, 0, 1)
    }
    u.uSize.value = size; world(u.uKey.value, -.70, .45, .55).normalize(); place(u.uRoseAt.value, 0, 1.0, 1).sub(world(p, 0, 0, FAR)).normalize()
    u.uAspect.value = aspect; u.uPixel.value = 2 * TAN / Math.max(1, height)
  }
  lay()

  const arms = [new Float32Array(LEFT[0]), new Float32Array(RIGHT[0])], played = new Float32Array(10).fill(9), at = V3(), speed = V3(), swing = V3(), pull = V3(), clear = new THREE.Color()
  let since = -1, home = 0, was = 0, wasKick = 0, wait = 9, next = 0, run = 9, fall = 0, low = 0, level = 0, hush = 0, gather = 0, build = 0, phase = random() * 2, turn = 0, spin = 0, base = 0, round = 0, fly = 0, lift = 0, lifted = 0, tw1 = 0, tw2 = 0, bow = .1
  // a point of the dancer, given to the side, up and forward
  const own = (out, x, y, z) => { const c = Math.cos(turn), s = Math.sin(turn); return out.set(at.x + x * c + z * s, y, at.z + z * c - x * s) }
  const along = (out, i, s) => { const b = u.uBone.value, m = 1 - s; return out.set(0, 0, 0).addScaledVector(b[i], m * m * m).addScaledVector(b[i + 1], 3 * m * m * s).addScaledVector(b[i + 2], 3 * m * s * s).addScaledVector(b[i + 3], s * s * s) }

  const step = ({dt: dt0, age, music: m}) => {
    const dt = Math.max(0, Math.min(.05, dt0 || 0)), near = rate => 1 - Math.exp(-dt * rate)
    if (since < 0 && m.release > .05 && was <= .05) { since = 0; home = 0 } was = m.release || 0
    if (since >= 0) { since += dt; if (since > 4) { const back = 1 - ease(.02, .94, m.after); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && !(m.after > .01)) { since = -1; home = 0; fall = 0 } } }
    const on = since >= 0, stay = on ? 1 - soft(0, 1, home) : 0, k = on ? soft(0, 2.9, since) * stay : 0, lit = on ? ease(.15, 2.5, since) * stay : 0
    low += (sat(m.low) - low) * near(2.5); level += (sat(m.level) - level) * near(1); hush += (sat(m.hush) - hush) * near(1); gather += ((on ? 0 : sat(m.gather)) - gather) * near(2.2); build += ((on ? 0 : sat(m.build)) - build) * near(1.5)

    // the hands play until they let go; the way home finds the dancer alone, and new threads come down from the dark
    const open = on ? ease(LETGO - .2, LETGO + 2.2, since) * (1 - ease(.12, .50, home)) : 0, free = on ? ease(LETGO + .1, LETGO + 2.6, since) * (1 - ease(.10, .70, home)) : 0
    if (on && since > LETGO && home < .5) fall += dt; else if (home >= .5) fall = 0
    u.uFall.value = fall; u.uOn.value = !on ? 1 : home < .5 ? 1 - ease(0, .42, home) : ease(.55, .98, home)
    u.uClimb.value = on && home < .5 ? mix(-.3, 1.3, ease(0, 1.9, since)) : -.3
    wait += dt; run += dt; const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick || 0
    for (let i = 0; i < 10; i++) played[i] += dt
    if (kick && wait > 1.5) { wait = 0; run = 0; played[PLUCK[next]] = 0; played[PLUCK[(next + 1) % 10]] = -.18; next = (next + 2) % 10 }
    u.uRun.value = 1.2 - run * .95; u.uRunGlow.value = (on ? .75 : .45) * (1 - ease(.9, 1.4, run))

    // the dance: on the threads only a slow turning to and fro; free, one turn after the other in a wide circle
    phase += dt * (.30 + .26 * level) * (1 - .75 * gather); lifted = mix(lifted, .05 * gather + .05 * free + .016 * low + .035 * sat(m.hitSwell), near(3)); lift = lifted + .012 * Math.sin(phase * 3.1)
    if (free > .25) { spin += (1.55 + .5 * level - spin) * near(.8); base = Math.round((turn + spin * .9) / TAU) * TAU }
    else { const to = base + .62 * Math.sin(phase * .83) * (1 - .6 * gather); spin += ((to - turn) * 1.5 - 2.3 * spin) * dt }
    turn += spin * dt; tw1 += (turn - tw1) * near(5.5); tw2 += (tw1 - tw2) * near(4.2); u.uTwist.value.set(turn, tw1, tw2)
    round += dt * .50 * free; const stretch = mix(1, 1 / SIN, k), ring = .84 * free, px = at.x, pz = at.z
    at.set(Math.sin(round) * ring + .11 * Math.sin(phase * .61) * (1 - free), 0, Math.cos(round) * ring * stretch + .07 * Math.sin(phase * .47 + 1) * (1 - free)); u.uAt.value.copy(at); u.uStretch.value = stretch
    fly += (sat(.06 + .16 * level + .22 * build + .30 * gather + .72 * free + .12 * sat(m.hitSwell) - .10 * hush) - fly) * near(1.5); u.uFly.value = fly; u.uFlare.value = mix(.45, .82, fly); u.uLift.value = lift
    // the hem is a weight on a spring: it stays behind, and swings on
    if (dt > 1e-4) { pull.set((px - at.x) / dt * .30 + .045 * Math.sin(phase * 1.24), 0, (pz - at.z) / dt * .30 + .03 * Math.cos(phase * .9)).clampLength(0, .25); speed.addScaledVector(pull.sub(swing), 11 * dt).multiplyScalar(Math.exp(-dt * 2.4)); swing.addScaledVector(speed, dt) } u.uSwing.value.copy(swing)

    // the body: trunk, neck and head, the knot of hair, two arms
    const b = u.uBone.value, sway = .035 * Math.sin(phase * .83 + .7), side = .030 * Math.sin(phase * .52)
    bow += ((on ? mix(-.35, .75, home) : mix(.75, -.35, ease(.1, .6, gather))) - bow) * near(.9) // the head hangs a little, and is raised to what comes from above
    own(b[0], 0, .95 + lift, 0); own(b[1], -sway, 1.09 + lift, .02); own(b[2], sway, 1.26 + lift, .03 + .012 * bow); own(b[3], sway * 1.2, 1.44 + lift, .02 * bow)
    const hx = sway * 1.3 + side, hz = .055 * bow, hy = 1.72 + lift - .018 * Math.abs(bow)
    own(b[4], sway * 1.2, 1.41 + lift, .02 * bow); own(b[5], sway * 1.25, 1.51 + lift, .02 * bow); own(b[6], mix(sway * 1.3, hx, .6), 1.61 + lift, hz * .6 + .01); own(b[7], hx, hy, hz + .015)
    for (let i = 0; i < 4; i++) own(b[8 + i], hx, hy - .085 + .008 * i + .02 * bow, hz - .050 - .030 * i)
    const beat = phase * .55, n = Math.floor(beat), f = soft(.08, .92, beat - n), fast = near(2.6), reach = soft(0, 1, gather), tug = .05 * u.uRunGlow.value * ease(.5, 1.3, run)
    for (let a = 0; a < 2; a++) { const list = a ? RIGHT : LEFT, from = list[n % list.length], to = list[(n + 1) % list.length], s = a ? 1 : -1, arm = arms[a], i0 = 12 + a * 4
      for (let i = 0; i < 9; i++) { let x = mix(from[i], to[i], f); x = mix(x, mix(ARM.high[i], ARM.wing[i], .35), reach * .85); x = mix(x, mix(ARM.wing[i], a ? ARM.high[i] : ARM.side[i], .30 + .30 * Math.sin(phase * .8 + a * 2)), free); if (i % 3 === 1) x += .02 * Math.sin(phase * 2.1 + a * 2 + i) + (i > 1 ? tug : 0); arm[i] += (x - arm[i]) * fast }
      own(b[i0], s * .112 + sway, 1.365 + lift, .01); for (let i = 0; i < 3; i++) own(b[i0 + 1 + i], s * arm[i * 3] + sway, arm[i * 3 + 1] + lift, arm[i * 3 + 2]) }
    u.uFront.value.set(Math.sin(turn), 0, Math.cos(turn))

    // the fingers, each in its own slow time; the one that plays dips and comes up again
    const seen = on ? 1 - ease(.10, .75, home) : 0
    for (let j = 0; j < 2; j++) { const h = hands[j], e = h.matrix.elements, rise = open * (1.1 + .05 * Math.min(Math.max(since, 0), 20))
      for (let i = 0; i < 5; i++) { const o = j * 5 + i, t = played[o]; h.bend[i] = mix(.075 * Math.sin(age * (.55 + .06 * o) + o * 1.9) * (1 + .7 * low) + .26 * ease(0, .32, t) * (1 - ease(.35, 1.5, t)), -.30 + .03 * Math.sin(age * .5 + o), open) }
      e[12] = h.base.x + h.side * (.10 * Math.sin(age * .31) + .35 * open); e[13] = h.base.y + .14 * Math.sin(age * .43 + j * 1.3) + rise; e[14] = h.base.z
      if (fall === 0) for (let i = 0; i < 5; i++) { const K = H.KNUCKLES[i], T = H.TIPS[i], c = Math.cos(h.bend[i]), s = Math.sin(h.bend[i]), y = T[1] - K[1], z = T[2] - K[2]; u.uTip.value[j * 5 + i].set(T[0], K[1] + c * y + s * z, K[2] + c * z - s * y).applyMatrix4(h.matrix) } }
    if (fall === 0) { const A = u.uAnchor.value; along(A[0], 12, .90); along(A[1], 16, .90); own(A[2], -.10 + sway, 1.405 + lift, 0); own(A[3], .10 + sway, 1.405 + lift, 0); own(A[4], hx, hy + .005, hz) }

    u.uTime.value = age; u.uMoon.value = lit; u.uWarm.value = mix(.86 + .10 * level + .06 * build, .16, lit); u.uCone.value = 1 - ease(.02, .55, k); cone.visible = u.uCone.value > .005; halo.visible = lit > .003
    u.uShow.value = on ? ease(.45, 1.5, since) * seen : 0; u.uGlow.value = on ? ease(.7, 2.7, since) * (.94 + .10 * level) : 0; u.uRose.value = on ? ease(.7, 2.7, since) * seen : 0; u.uPlay.value = (1 - open) * (.7 + .3 * low); laid.visible = u.uShow.value > .003

    // the eye: low before the stage, then back and up along the threads in one long breath, until it looks down over the hands
    const late = on ? ease(3, 17, since) * stay : 0, D = Math.exp(mix(Math.log(9.3 - .7 * build - .7 * gather), Math.log(FAR * (1 + .06 * late)), k)), up = mix(.25 + .015 * Math.sin(age * .13), UP, k), round1 = mix(.07 * Math.sin(age * .10), .035 * Math.sin(age * .08) * ease(3, 8, since), k)
    aim.set(0, .86 * (1 - k), 0); eye.position.set(Math.sin(round1) * Math.cos(up) * D, aim.y + Math.sin(up) * D, Math.cos(round1) * Math.cos(up) * D); eye.aspect = aspect; eye.fov = FOV; eye.lookAt(aim)
    eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -mix(LOW, HIGH, k); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
  }
  return {scene, eye, step,
    draw() {
      if (!laid.visible) return
      const before = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(clear)
      renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.autoClear = false; renderer.clear(true, true, false); renderer.render(cloudScene, eye)
      renderer.setRenderTarget(before); renderer.setClearColor(clear, alpha); renderer.autoClear = auto
    },
    resize(w, h) { width = w; height = h; target.setSize(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); lay(); eye.aspect = aspect; eye.updateProjectionMatrix() },
    dispose() { for (const o of new Set(owned)) o.dispose() }}
}
