// Somebody in a long red dress dances slowly on a small round stage under one lamp, and fine threads go up from the wrists, the shoulders and the head into the dark.
// On the release the light climbs the threads and we climb with it: two hands of evening cloud hold them. Then the hands let go, the threads fall like slow rain, and the dancer turns freely on the full moon, which was the stage.
// The hands are in night-marionette-hands.js; the stage, the dancer, the threads, the air and the theatre in night-marionette-stage.js.
// As a place in the sea it is a small old opera house alone in the dark, its curtain drawn apart: she goes in by it to the dancer on her threads. The house thins away as the eye climbs to the hands.
// On the way out it stands again, and now the whole house hangs on the threads, from the two hands of cloud over its roof.
import * as H from "./night-marionette-hands.js"
import * as S from "./night-marionette-stage.js"
import {built} from "./night-pieces.js"
import {sharing} from "./night-join.js"
import {createLeave, leaving as leaveMix} from "./night-leave.js"
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
export const about = {name: "marionette", says: "a dancer on a small stage hangs on fine threads; far above two hands of evening cloud hold them, and let go, and the stage is the full moon"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const FOV = 40, TAN = Math.tan(FOV * Math.PI / 360), TAU = Math.PI * 2, UP = 62 * Math.PI / 180, SIN = Math.sin(UP), COS = Math.cos(UP)
const LOW = .30, HIGH = .09 // where the dancer, and later the moon, stands in the picture: -1 the lower edge, 1 the upper
const LETGO = 4.5 // so long after the release the hands open

// An arm in the dancer's own room, as out to the side, up, and forward: two points that draw it, and the hand
const ARM = {
  low: [.30, 1.18, .05, .37, .98, .15, .27, .88, .25], side: [.34, 1.42, .03, .56, 1.35, .10, .75, 1.25, .14], high: [.30, 1.55, 0, .36, 1.86, .03, .15, 2.03, .07],
  front: [.30, 1.24, .14, .36, 1.22, .38, .12, 1.31, .48], wing: [.34, 1.50, -.03, .60, 1.57, -.05, .85, 1.68, -.03],
}
const LEFT = [ARM.low, ARM.side, ARM.high, ARM.side, ARM.front, ARM.low], RIGHT = [ARM.front, ARM.low, ARM.side, ARM.wing, ARM.low, ARM.side]
const PLUCK = [1, 7, 2, 6, 3, 8, 4, 9, 0, 5] // which finger plays next: 0 to 4 the left hand in the picture, from its thumb; 5 to 9 the right one

export function* create({THREE, renderer, random, width, height, kept = []}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), many = n => Array.from({length: n}, () => V3()), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), .2, 600), owned = []
  const u = Object.fromEntries(Object.entries({uTime: 0, uMoon: 0, uWarm: 1, uCommonLight: 1, uRose: 0, uStretch: 1, uAt: V3(), uTwist: V3(), uSwing: V3(), uFlare: .45, uFly: 0, uLift: 0, uBone: many(20), uFront: V3(0, 0, 1),
    uAnchor: many(5), uTip: many(10), uFall: 0, uPixel: .002, uClimb: -.3, uOn: 1, uRun: 2, uRunGlow: 0, uSize: 1, uShow: 0, uGlow: 0, uOpen: 1, uOwn: 1, uTheatre: 1, uReach: -3, uGone: 0, uRoof: 1, uBare: 0, uDusk: 1e3, uAbove: 0, uEdge: 0, uTop: 3.55, uCloth: new THREE.Vector4(), uMiddle: V3(), uBase: new Float32Array(4), uField: null, uPuff: null, uBox: new THREE.Vector4(...H.BOX)}).map(([k, value]) => [k, {value}]))
  const her = createHer(THREE, {by: V3(0, 5, 20), reach: 7}); Object.assign(u, her.u) // she hangs between the curtain and the dancer; her light falls on both
  const add = (geometry, vertexShader, fragmentShader, order, more = {}) => {
    const material = new THREE.ShaderMaterial({vertexShader, fragmentShader, uniforms: {...u, ...more.uniforms}, side: THREE.DoubleSide, transparent: true, depthTest: more.test ?? true, depthWrite: more.write ?? false, toneMapped: false,
      ...(more.plain ? {blending: THREE.NoBlending} : {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})})
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; (more.into ?? scene).add(mesh); owned.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2), solid = {write: true}
  const sky = add(quad, S.SKY_VERT, S.SKY_FRAG, 0, {test: false})
  // While the house comes and goes it is one skin over the stage and the dancer, never its walls through each other: first only its depths are laid down, then its light
  const theatre = add(yield* S.theatre(THREE), S.THEATRE_VERT, S.THEATRE_FRAG, 5, solid), depths = new THREE.Mesh(theatre.geometry, theatre.material.clone()); depths.material.uniforms = {...theatre.material.uniforms, uBare: {value: 1}}; depths.material.colorWrite = false; depths.frustumCulled = depths.visible = false; depths.renderOrder = 4.5; scene.add(depths); owned.push(depths.material)
  const stage = add(yield* S.net(THREE, 10, 144), S.STAGE_VERT, S.STAGE_FRAG, 2, solid)
  const skirt = add(yield* S.net(THREE, 40, 176), S.SKIRT_VERT, S.SKIRT_FRAG, 3, solid)
  const body = add(yield* S.net(THREE, 24, 14, 5), S.BODY_VERT, S.BODY_FRAG, 4, solid)

  // the hands: each is looked through into its half of a small picture, and that is laid over the sky as cloud
  const puff = yield* H.billows(THREE, random), target = new THREE.WebGLRenderTarget(H.WIDE * 2, H.TALL, {type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false}); owned.push(puff, target); u.uPuff.value = puff
  const hands = [-1, 1].map(side => { const own = {uSide: {value: side}, uJoint: {value: new Float32Array(100)}, uPalm: {value: new Float32Array(24)}}, into = new THREE.Scene(); add(quad, H.FIELD_VERT, H.FIELD_FRAG, 0, {test: false, plain: true, into, uniforms: own})
    return {side, pose: side < 0 ? H.POSES.left : H.POSES.right, play: new Float32Array(5), open: new Float32Array(5), into, own} })
  const cloud = add(quad, H.LAY_VERT, H.LAY_FRAG, 6, {test: false}); cloud.visible = false
  // The existing depths mesh is already the theatre's twin; do not ask the shared leave helper for a second one.
  const leave = createLeave(THREE, scene, {outside: [depths, theatre], solid: [], like: sky.material}); kept.push(leave.veil.geometry, leave.veil.material)
  yield* sharing([sky.material, cloud.material, leave.veil.material]); leave.ready(); yield "the shared way out" // one program for all three full-frame pictures
  u.uField.value = target.texture

  // two strands from every fingertip: the thumbs hold the head, the next two fingers a wrist, the last two a shoulder
  const lines = yield* S.net(THREE, 44, 1, 1, THREE.InstancedBufferGeometry), what = new Float32Array(S.LINES * 4)
  for (let i = 0; i < S.LINES; i++) { const tip = i % 10, f = tip % 5, h = tip < 5 ? 0 : 1; what.set([f === 0 ? 4 : f < 3 ? h : 2 + h, tip, (i + .15 + .7 * random()) / S.LINES, Math.floor(i / 10)], i * 4) }
  lines.setAttribute("what", new THREE.InstancedBufferAttribute(what, 4)); lines.instanceCount = S.LINES; const threads = add(lines, S.LINE_VERT, S.LINE_FRAG, 7)

  // The great picture is laid out for the eye that will see it: x and y in half heights from the middle, d how far from the eye. a, b, c: right, up, and towards the eye.
  const world = (out, a, b, c) => out.set(a, b * COS + c * SIN, c * COS - b * SIN)
  const X = V3(), Y = V3(), Z = V3(), p = V3(), aim = V3(), middle = V3(), OVER = V3(0, 23.5, 10), lens = new THREE.Matrix4(); let big = 1, cloth = 1, FAR = 34, aspect = 1, apart = 1.14
  const place = (out, x, y, d) => world(out, x * TAN * d, (y - HIGH) * TAN * d, FAR - d)
  const lay = () => {
    aspect = width / Math.max(1, height); const broad = ease(.7, 1.6, aspect), narrow = Math.min(1, aspect / .46)
    FAR = S.RADIUS / (TAN * mix(.18, .20, broad) * narrow); const d = FAR * .84, unit = mix(.214, .25, broad) * narrow; apart = mix(1.14, 1.75, broad)
    world(u.uMiddle.value, 0, 0, FAR - d); middle.copy(u.uMiddle.value.multiplyScalar(S.S)); big = u.uSize.value = unit * TAN * d * S.S; cloth = Math.max(3.2, aspect * 1.4 / unit); u.uCloth.value.set(0, 2.1, cloth, 3.7); u.uPixel.value = 2 * TAN / Math.max(1, height)
  }
  lay()

  const arms = [new Float32Array(LEFT[0]), new Float32Array(RIGHT[0])], played = new Float32Array(10).fill(9), at = V3(), speed = V3(), swing = V3(), pull = V3()
  let shift = 0, since = -1, home = 0, leaving = false, gone = -1 /* seconds since she left */, seenOwn = 0, was = 0, wasKick = 0, wait = 9, next = 0, run = 9, fall = 0, low = 0, level = 0, hush = 0, gather = 0, build = 0, phase = random() * 2, turn = 0, spin = 0, base = 0, round = 0, fly = 0, lift = 0, lifted = 0, tw1 = 0, tw2 = 0, bow = .1, theatreBase = 1; for (const T of u.uTip.value) T.set(0, 13, 0)
  // a point of the dancer, given to the side, up and forward
  const own = (out, x, y, z) => { const c = Math.cos(turn), s = Math.sin(turn); return out.set(at.x + x * c + z * s, y, at.z + z * c - x * s) }
  const along = (out, i, s) => { const b = u.uBone.value, m = 1 - s; return out.set(0, 0, 0).addScaledVector(b[i], m * m * m).addScaledVector(b[i + 1], 3 * m * m * s).addScaledVector(b[i + 2], 3 * m * s * s).addScaledVector(b[i + 3], s * s * s) }

  const clock = createClock()
  const step = ({dt: dt0, age, music: m, her: h}) => {
    const dt = Math.max(0, Math.min(.05, dt0 || 0)), near = rate => 1 - Math.exp(-dt * rate)
    if (since < 0 && m.release > .05 && was <= .05) { since = 0; home = 0; leaving = false; gone = -1; seenOwn = 0 } was = m.release || 0
    // The clock can run back if the song is taken back; the way home begins only when she leaves (see below), never by the time since the release, however long she stays
    if (gone >= 0) gone += dt
    if (since >= 0) { if (leaving) { since += dt; home = ease(.3, 3.8, gone) } else { since = clock.step(since, dt, m); if (since === 0 && clock.back) { since = -1; fall = 0 } } } // by gone = 4 the theatre stands whole again, curtain open, hands over its roof
    const on = since >= 0, stay = on ? 1 - soft(0, 1, home) : 0, k = on ? soft(0, 2.9, since) * stay : 0, lit = on ? ease(.15, 2.5, since) * stay : 0
    low += (sat(m.low) - low) * near(2.5); level += (sat(m.level) - level) * near(1); hush += (sat(m.hush) - hush) * near(1); gather += ((on ? 0 : sat(m.gather)) - gather) * near(2.2); build += ((on ? 0 : sat(m.build)) - build) * near(1.5)

    // the hands play until they let go; the way home finds the dancer alone, and new threads come down from the dark
    const closing = 1 - ease(.48, .70, home), free = on ? ease(LETGO + .9, LETGO + 3.2, since) * (1 - ease(.10, .70, home)) : 0, cup = on ? soft(LETGO + 1.3, LETGO + 4.9, since) * closing : 0
    let open = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) open += .1 * (hands[j].open[i] = on ? ease(LETGO - .1 + i * .26 + j * .14, LETGO + 1.3 + i * .26 + j * .14, since) * closing : 0)
    if (on && since > LETGO && home < .5) fall += dt; else if (home >= .5) fall = 0
    u.uFall.value = fall; const handsGone = 1-ease(.7,1.4,gone); u.uOn.value = (!on ? 1 : home < .5 ? 1 - ease(0, .42, home) : ease(.55, .98, home))*handsGone; threads.visible = u.uOn.value > .003
    u.uClimb.value = on && home < .5 ? mix(-.3, 1.3, ease(0, 1.9, since)) : -.3
    wait += dt; run += dt; const kick = m.hitKick > .5 && wasKick <= .5; wasKick = m.hitKick || 0
    for (let i = 0; i < 10; i++) played[i] += dt
    if (kick && wait > 1.5) { wait = 0; run = 0; played[PLUCK[next]] = 0; played[PLUCK[(next + 1) % 10]] = -.18; next = (next + 2) % 10 }
    const still = on ? ease(LETGO - 1.9, LETGO - 1.0, since) * (1 - home) : 0 // one long breath in which nothing plays, before the hands open
    u.uRun.value = 1.2 - run * .95; u.uRunGlow.value = (on ? .75 : .45) * (1 - ease(.9, 1.4, run)) * (1 - still)

    // the dance: on the threads only a slow turning to and fro; free, one turn after the other in a wide circle
    phase += dt * (.30 + .26 * level) * (1 - .75 * gather) * (1 - .8 * still * (1 - free)); lifted = mix(lifted, .05 * gather + .05 * free + .016 * low + .035 * sat(m.hitSwell), near(3)); lift = lifted + .012 * Math.sin(phase * 3.1)
    if (free > .25) { spin += (1.55 + .5 * level - spin) * near(.8); base = Math.round((turn + spin * .9) / TAU) * TAU }
    else { const to = base + .62 * Math.sin(phase * .83) * (1 - .6 * gather); spin += ((to - turn) * 1.5 - 2.3 * spin) * dt }
    turn += spin * dt; tw1 += (turn - tw1) * near(5.5); tw2 += (tw1 - tw2) * near(4.2); u.uTwist.value.set(turn, tw1, tw2)
    round += dt * .50 * free; const stretch = mix(1, 1 / SIN, k), ring = .58 * free, px = at.x, pz = at.z
    at.set(Math.sin(round) * ring + .11 * Math.sin(phase * .61) * (1 - free), 0, Math.cos(round) * ring * stretch + .07 * Math.sin(phase * .47 + 1) * (1 - free)); u.uAt.value.copy(at); u.uStretch.value = stretch
    fly += (sat(.06 + .16 * level + .22 * build + .30 * gather + .72 * free + .12 * sat(m.hitSwell) - .10 * hush) - fly) * near(1.5); u.uFly.value = fly; u.uFlare.value = mix(.45, .92, fly) + .26 * free * ease(6, 13, since); u.uLift.value = lift
    // the hem is a weight on a spring: it stays behind, and swings on
    if (dt > 1e-4) { pull.set((px - at.x) / dt * .30 + .045 * Math.sin(phase * 1.24), 0, (pz - at.z) / dt * .30 + .03 * Math.cos(phase * .9)).clampLength(0, .25); speed.addScaledVector(pull.sub(swing), 11 * dt).multiplyScalar(Math.exp(-dt * 2.4)); swing.addScaledVector(speed, dt) } u.uSwing.value.copy(swing)

    // the body: trunk, neck and head, the knot of hair, two arms
    const b = u.uBone.value, sway = .035 * Math.sin(phase * .83 + .7), side = .045 * Math.sin(phase * .52 + .8)
    bow += ((on ? mix(-.35, .75, home) : mix(.75, -.35, ease(.1, .6, gather))) - bow) * near(.9) // the head hangs a little, and is raised to what comes from above
    own(b[0], 0, .95 + lift, 0); own(b[1], -sway, 1.09 + lift, .02); own(b[2], sway, 1.26 + lift, .03 + .012 * bow); own(b[3], sway * 1.2, 1.44 + lift, .02 * bow)
    const hx = sway * 1.3 + side, hz = .085 * bow, hy = 1.72 + lift - .018 * Math.abs(bow)
    own(b[4], sway * 1.2, 1.41 + lift, .02 * bow); own(b[5], sway * 1.25, 1.51 + lift, .02 * bow); own(b[6], mix(sway * 1.3, hx, .6), 1.61 + lift, hz * .6 + .01); own(b[7], hx, hy, hz + .015)
    for (let i = 0; i < 4; i++) own(b[8 + i], hx, hy - .085 + .008 * i + .02 * bow, hz - .050 - .030 * i)
    const beat = phase * .55, n = Math.floor(beat), f = soft(.08, .92, beat - n), fast = near(2.6), reach = soft(0, 1, gather), tug = .05 * u.uRunGlow.value * ease(.5, 1.3, run)
    for (let a = 0; a < 2; a++) { const list = a ? RIGHT : LEFT, from = list[n % list.length], to = list[(n + 1) % list.length], s = a ? 1 : -1, arm = arms[a], i0 = 12 + a * 4
      for (let i = 0; i < 9; i++) { let x = mix(from[i], to[i], f); x = mix(x, mix(ARM.high[i], ARM.wing[i], .35), reach * .85); x = mix(x, mix(ARM.wing[i], a ? ARM.high[i] : ARM.side[i], .30 + .30 * Math.sin(phase * .8 + a * 2)), free); if (i % 3 === 1) x += .02 * Math.sin(phase * 2.1 + a * 2 + i) + (i > 1 ? tug : 0); arm[i] += (x - arm[i]) * fast }
      own(b[i0], s * .112 + sway, 1.365 + lift, .01); for (let i = 0; i < 3; i++) own(b[i0 + 1 + i], s * arm[i * 3] + sway, arm[i * 3 + 1] + lift, arm[i * 3 + 2]) }
    u.uFront.value.set(Math.sin(turn), 0, Math.cos(turn))

    const seen = on ? 1 - ease(.10, .75, home) : 0
    if (on && home >= .5) S.HANG.forEach((q, i) => u.uAnchor.value[i].set(...q)); // outside it is the theatre itself that hangs on the threads
    else if (fall === 0) { const A = u.uAnchor.value; along(A[0], 12, .97); along(A[1], 16, .97); own(A[2], -.10 + sway, 1.405 + lift, 0); own(A[3], .10 + sway, 1.405 + lift, 0); own(A[4], hx, hy + .005, hz); for (const a of A) a.multiplyScalar(S.S) } // anchors in metres, as the fingertips are

    u.uTime.value = age; u.uMoon.value = lit; u.uWarm.value = mix(.86 + .10 * level + .06 * build, .16, lit);
    // Once she is outside, dusk comes over the house from behind until only the arch round the curtain stands in the light, and the hands fray away, and their threads with them
    const thin = on ? ease(2.4, 5.7, gone) : 0; u.uDusk.value = on && gone >= 0 ? mix(60, 9, ease(.3, 3.5, gone)) : 1e3
    u.uShow.value = on ? ease(.35, 1.2, since) * (1 - ease(.35, .97, thin))*handsGone : 0; u.uAbove.value = on ? ease(.3, 1, home) * (1 - thin)*handsGone : 0; u.uEdge.value = on ? ease(0, .8, gone) : 0; theatreBase = Math.max(1 - ease(.10, .75, k), ease(0, .7, home)); u.uGlow.value = .94 + .10 * level; u.uReach.value = on ? mix(-.4, 6.5, ease(.9, 2.9, since)) : -.4; u.uGone.value = on ? .55 * ease(.06, .46, home) * (1 - ease(.5, .95, home)) + .7 * thin : 0; u.uRose.value = on ? ease(.7, 2.7, since) * seen : 0

    // the eye: low before the stage, then back and up along the threads in one long breath, until it looks down over the hands
    const late = on ? ease(3, 17, since) * stay : 0, D = Math.exp(mix(Math.log(11.8 - 1.0 * build - .7 * gather), Math.log(FAR * (1 + .06 * late)), k)), up = mix(.25 + .015 * Math.sin(age * .13), UP, k), round1 = mix(.07 * Math.sin(age * .10), .035 * Math.sin(age * .08) * ease(3, 8, since), k)
    shift = k; aim.set(0, .86 * (1 - k), 0); eye.position.set(Math.sin(round1) * Math.cos(up) * D, aim.y + Math.sin(up) * D, Math.cos(round1) * Math.cos(up) * D).multiplyScalar(S.S); aim.multiplyScalar(S.S); eye.aspect = aspect; eye.fov = FOV; eye.lookAt(aim); her.step(h, eye, dt)
    eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -mix(LOW, HIGH, k); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()

    // the fingers, each in its own slow time; the one that plays dips and comes up again. The threads hold on to the fingertips as the eye sees them
    const E = home > .5 ? lens.elements : eye.matrixWorld.elements, held = Math.max(on ? ease(.10, .62, k) : 0, ease(.1, .8, home)) // on the way back the threads end in the fingers above the theatre
    const out = soft(.12, .85, home); u.uMiddle.value.lerpVectors(middle, OVER, out); u.uSize.value = mix(big, 7, out); u.uCloth.value.z = mix(cloth, 3.7, out) // on the way out the hands come to stand over the roof
    const size = u.uSize.value, M = u.uMiddle.value, W = u.uBase.value, breath = Math.sin(age * .9) * cup
    for (let j = 0; j < 2; j++) { const h = hands[j], J = h.own.uJoint.value
      for (let i = 0; i < 5; i++) { const o = j * 5 + i, t = played[o]; h.play[i] = .05 * Math.sin(age * (.55 + .06 * o) + o * 1.9) * (1 + .7 * low) * (1 - still) + .20 * ease(0, .32, t) * (1 - ease(.35, 1.5, t)) * (1 - still) + cup * (.035 * breath + .025 * Math.sin(age * .5 + o)) }
      H.pose(h.pose, h.side, h.open, cup, h.play, J, h.own.uPalm.value)
      W[j * 2] = h.side * (mix(apart + .22 * open, 1.54, cup) + .03 * Math.sin(age * .31 + j) + .03 * breath); W[j * 2 + 1] = mix((j ? 3.50 : 3.28) + .12 * open, j ? 2.02 : 1.86, cup) + .05 * Math.sin(age * .43 + j * 1.3) + .03 * breath
      for (let i = 0; i < 5; i++) { if (fall > i * .26 + j * .14) continue; const n = (i * 5 + 4) * 4, x = (W[j * 2] + J[n]) * size, y = (W[j * 2 + 1] + J[n + 1]) * size, T = u.uTip.value[j * 5 + i], f = i / 4 - .5
        T.set(M.x + E[0] * x + E[4] * y, M.y + E[1] * x + E[5] * y, M.z + E[2] * x + E[6] * y); p.set(h.side * (1.15 + 1.5 * f), 13, -.4).multiplyScalar(S.S); T.lerp(p, 1 - held) } }
    cloud.visible = u.uShow.value > .003; site.see(eye, 1, 1) // see() is not called while she is inside, so the step sets all the inside picture needs
  }
  const cam = new THREE.Camera(); let turnOf = 2, strip = 0; const held = hands.map(() => new Float32Array(100))
  // How far the hands moved since the last picture, and round which places of each (to the side, up): a finger that plucks a thread is quick, the rest of the hand is not
  const quick = hands.map(() => [9, 9, -9, -9]), grown = (B, x, y) => { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y) }
  const moves = () => { let most = 0; hands.forEach((h, j) => { const J = h.own.uJoint.value, K = held[j]; for (let i = 0; i < 100; i += 4) { const d = Math.max(Math.abs(J[i] - K[i]), Math.abs(J[i + 1] - K[i + 1]), Math.abs(J[i + 2] - K[i + 2])); if (d > most) most = d; if (d > .0012) { grown(quick[j], J[i], J[i + 1]); grown(quick[j], K[i], K[i + 1]) } } K.set(J) }); return most > .002 } // more than an eighth of a dot of their small picture
  kept.push(...owned, quad); for (const h of hands) yield* built(renderer, h.into, cam, target)
  // One hand into its half of the small picture, or only what lies between these places of it and a little round them
  const look = (h, B = null, row = 0, rows = 1) => { const j = h.side < 0 ? 0 : 1, dot = (x, k, n) => Math.max(0, Math.min(n, ((x - H.BOX[k]) / H.BOX[k + 2] * .5 + .5) * n)), x0 = B ? Math.floor(dot(B[0] - .55, 0, H.WIDE)) : 0, x1 = B ? Math.ceil(dot(B[2] + .55, 0, H.WIDE)) : H.WIDE, y0 = Math.max(B ? Math.floor(dot(B[1] - .55, 1, H.TALL)) : 0, row * H.TALL / rows), y1 = Math.min(B ? Math.ceil(dot(B[3] + .55, 1, H.TALL)) : H.TALL, (row + 1) * H.TALL / rows)
    if (x1 <= x0 || y1 <= y0) return; target.viewport.set(j * H.WIDE, 0, H.WIDE, H.TALL); target.scissor.set(j * H.WIDE + x0, y0, x1 - x0, y1 - y0); target.scissorTest = true; renderer.setRenderTarget(target); renderer.render(h.into, cam) }
  const reach = h => { const B = [9, 9, -9, -9]; for (const P of [h.own.uJoint.value, h.own.uPalm.value]) for (let i = 0; i < P.length; i += 4) grown(B, P[i], P[i + 1]); return B } // what is further from the hand is only how far it is, and that stays
  // The way out: the sea's lens turns aside after her, so for a while it is carried back with the whole theatre before it, hands and all, and then lets it go on the side on which she leaves it. The box goes the other way by as much.
  const AWAY = 118, SHUT = [-18, -13, -9, 18, 32.5, 37], WIDE = [-29, -13, -9, 29, 67, 37], CENTRE = V3(0, 24, 14), off = V3(), side = V3(); let past = 1
  const site = {gate: [0, 5.5, 29.2], box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, open, she) { const mine = own < 1, t = Math.max(gone, 0)
      if (mine && gone < 0 && since > 3) { if (own < seenOwn - 1e-5 && seenOwn > .5) { gone = 0; leaving = true } seenOwn = own } // gone starts only after the release, when own first falls
      if (mine && gone >= 0) { const hold = ease(0, 4.5, t) * (1 - ease(9.2, 12.4, t)); e.getWorldDirection(off); side.set(1, 0, 0).applyQuaternion(e.quaternion); if (t < 9.2) past = p.copy(CENTRE).sub(e.position).dot(side) > 0 ? -1 : 1
        off.multiplyScalar(-AWAY).add(CENTRE).sub(e.position).multiplyScalar(hold).addScaledVector(side, past * 80 * ease(9.4, 13, t)); e.position.add(off); e.updateMatrixWorld(); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - off.getComponent(i % 3)
        if (she) { she.x += off.x; she.y += off.y; she.z += off.z } lens.copy(e.matrixWorld) }
      else if (mine) for (let i = 0; i < 6; i++) site.box[i] = (since > 3 ? WIDE : SHUT)[i] // the stage holds this very list
      // Draw the outside over one closed room, and only then let that room go as a single picture.
      const left=mine&&gone>=0, go=leaveMix(left?gone:-1), cover=left?(go.room>.002?1:0):open*(gone<0?1:1-ease(.3,3.8,t))
      u.uOwn.value=own;u.uRoof.value=mine?1:0;u.uOpen.value=cover;u.uTheatre.value=left?go.out:theatreBase
      theatre.visible=u.uTheatre.value>.004;depths.visible=theatre.visible&&u.uTheatre.value<.998
      const veiled=left&&go.room>.002,whole=mine&&u.uTheatre.value>=.998
      if(veiled){leave.on(go.room,go.light,go.out);sky.renderOrder=0;sky.material.depthTest=false;sky.visible=true}
      else {leave.off();theatre.renderOrder=whole?1:5;sky.renderOrder=whole?5:0;sky.material.depthTest=whole;sky.visible=cover>0&&(mine||u.uTheatre.value<.99)}
      // The solid stage and dancer belong to both pictures. They keep their old order until the roof is closed
      // and the clouds are gone, then stand behind the exterior's depth pass instead of fading/reappearing with the sky.
      const common=veiled&&go.out>=.998,first=common?theatre.renderOrder-4:2;stage.renderOrder=first;skirt.renderOrder=first+1;body.renderOrder=first+2
      u.uCommonLight.value=common?mix(go.room*go.light,1,1-go.room):1
      // Hands and their luminous strings belong to the going room, never to the closed roof.
      cloud.visible=u.uShow.value>.003&&(!left||go.out<.998);threads.visible=u.uOn.value>.003&&(!left||go.out<.998)
      const c = u.uHerAt.value, l = u.uHerLight.value; if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 }}
  return {scene, eye, place: site, step,
    draw() {
      if (!cloud.visible) { turnOf = 2; return }
      const before = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false
      const fast = moves()
      if (turnOf < 2 && gone >= 0) { // on the way out the hands hardly move: a quarter of one of them in each picture, and of a finger that is quick all there is
        if (fast) { look(hands[turnOf], quick[turnOf]); quick[turnOf] = [9, 9, -9, -9]; turnOf = 1 - turnOf } const h = hands[strip & 1]; look(h, reach(h), strip >> 1, 4); strip = (strip + 1) % 8 }
      else if (turnOf === 2) { look(hands[0]); look(hands[1]); turnOf = 0 } else { look(hands[turnOf]); turnOf = 1 - turnOf } // one of them in each picture: they move slowly
      renderer.setRenderTarget(before); renderer.autoClear = auto
    },
    resize(w, h) { width = w; height = h; lay(); eye.aspect = aspect; eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -mix(LOW, HIGH, shift); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert() },
    dispose() { leave.dispose(); for (const o of new Set(owned)) o.dispose() }}
}
