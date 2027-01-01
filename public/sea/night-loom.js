// We hang in the warp of a loom as large as a night. Blue and violet threads
// run from all sides to one warm lamp, and before it, on a slender bridge,
// stands a weaver. In the quiet single threads light up like plucked strings.
// On the release the threads open like a mouth, the shuttle flies from side
// to side, each pass faster, and behind it a land is woven: hills, a river, a
// great moon. Then it lives: the moon climbs from thread to thread, the river
// runs, and the birds leave the cloth, each pulling a thread along.
import {ahead as comes} from "./night-clock.js"
import {BG_VERT, BG_FRAG, WARP_VERT, WARP_FRAG, CLOTH_VERT, CLOTH_FRAG} from "./night-loom-shaders.js"
import {
  CARD_VERT, LAMP_FRAG, WEAVER_FRAG, SHUTTLE_FRAG, WEFT_VERT, WEFT_FRAG,
  BIRD_VERT, BIRD_FRAG, TRAIL_VERT, TRAIL_FRAG,
} from "./night-loom-weave.js"

export const about = {name: "loom", says: "a weaver in a night of threads throws the shuttle, and a land with a moon grows up behind them until its birds fly out of the cloth"}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(x) ? x : 0))
const ease = x => { const k = clamp(x); return k * k * (3 - 2 * k) }
const lerp = (a, b, k) => a + (b - a) * k
const BOTTOM = -18, TOP = 17.2
// When each of the first passes begins, and how high the cloth stands after it.
const STARTS = [.34, .98, 1.50, 1.94, 2.30, 2.62, 2.90], HEIGHTS = [-9, -3.5, 2.5, 8.5, 13.5, TOP]
const PASSES = HEIGHTS.length

export function* create({THREE, quality, random, seed, width, height}) {
  const detail = clamp(quality?.detail ?? .7, .3, 1)
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(56, 1, .5, 900), made = []
  const lamp = new THREE.Vector3(3.1, 1.5, -60), feet = new THREE.Vector3(0, -3.5, -58)
  const WEAVER = 4.7
  const u = {
    uT: {value: 0}, uOpen: {value: 0}, uHalf: {value: 15}, uFellA: {value: BOTTOM}, uFellB: {value: BOTTOM},
    uShX: {value: -40}, uShDir: {value: 1}, uGap: {value: 0}, uBreath: {value: 0}, uPoint: {value: new THREE.Vector3(4.2, 1.9, -78)},
    uPx: {value: 800}, uWave: {value: 0}, uGather: {value: 0}, uLow: {value: 0}, uLevel: {value: 0}, uLamp: {value: 1},
    uLampPos: {value: lamp}, uLampDir: {value: new THREE.Vector3(0, 0, -1)}, uFresh: {value: 0}, uFull: {value: 0}, uDim: {value: 1},
    uMoonX: {value: 3.6}, uMoonY: {value: 7.6}, uLive: {value: 0}, uSeed: {value: (seed % 997) * .013}, uFly: {value: 0},
    uPluck: {value: [0, 1, 2].map(() => new THREE.Vector4(-9, 9, 0, 0))},
    uShuttle: {value: new THREE.Vector3()}, uShow: {value: 0}, uSwift: {value: 0},
  }
  const add = (geo, vertexShader, fragmentShader, order, opts = {}, own = null) => {
    const m = new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...opts})
    const mesh = new THREE.Mesh(geo, m)
    mesh.frustumCulled = false; mesh.renderOrder = order
    scene.add(mesh); made.push(geo, m)
    return mesh
  }
  const ribbon = n => { // x -1..1 across, y 0..1 along
    const pos = [], idx = []
    for (let j = 0; j <= n; j++) { pos.push(-1, j / n, 0, 1, j / n, 0); if (j < n) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
    return {pos, idx}
  }
  const many = (shape, count, attributes) => {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(shape.pos, 3)); g.setIndex(shape.idx)
    for (const k in attributes) g.setAttribute(k, new THREE.InstancedBufferAttribute(attributes[k][0], attributes[k][1]))
    g.instanceCount = count
    return g
  }

  yield; const sky = add(new THREE.SphereGeometry(700, 32, 20), BG_VERT, BG_FRAG, 0, {transparent: false, side: THREE.BackSide})

  // The warp. Six of ten threads are the upper layer that runs into the cloth.
  yield; const THREADS = Math.round(700 + 900 * detail), slots = []
  {
    const aS = new Float32Array(THREADS), aUp = new Float32Array(THREADS), aR = new Float32Array(THREADS), aTone = new Float32Array(THREADS), aPhase = new Float32Array(THREADS), aId = new Float32Array(THREADS)
    for (let i = 0; i < THREADS; i++) {
      aS[i] = random() * 2 - 1; aUp[i] = i % 10 < 6 ? 1 : -1; aR[i] = 9 + 24 * random()
      aTone[i] = random(); aPhase[i] = random(); aId[i] = i
      // Good strings to pluck: well in sight, not behind our companion.
      if (aR[i] < 20 && (aUp[i] > 0 ? Math.abs(aS[i]) < .8 : Math.abs(aS[i]) > .55)) slots.push(i)
    }
    add(many(ribbon(26), THREADS, {aS: [aS, 1], aUp: [aUp, 1], aR: [aR, 1], aTone: [aTone, 1], aPhase: [aPhase, 1], aId: [aId, 1]}), WARP_VERT, WARP_FRAG, 1)
  }

  yield; const card = new THREE.PlaneGeometry(1, 1); card.translate(.5, .5, 0)
  const cloth = (() => {
    const g = new THREE.PlaneGeometry(2, 1, 72, 56); g.translate(0, .5, 0)
    return add(g, CLOTH_VERT, CLOTH_FRAG, 2)
  })()
  yield; const still = {uTilt: {value: 0}}
  add(card, CARD_VERT, LAMP_FRAG, 3, {blending: THREE.AdditiveBlending}, {...still, uAt: {value: lamp}, uBox: {value: new THREE.Vector4(-6, -6, 6, 6)}, uSize: {value: 1}})
  const shTilt = {value: 0}, shuttle = add(card, CARD_VERT, SHUTTLE_FRAG, 5, {}, {uTilt: shTilt, uAt: u.uShuttle, uBox: {value: new THREE.Vector4(-1.02, -.16, 1.02, .2)}, uSize: {value: 4.6}, uDir: u.uShDir})
  yield; const weft = (() => { const s = ribbon(40), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(s.pos, 3)); g.setIndex(s.idx); return add(g, WEFT_VERT, WEFT_FRAG, 4) })()
  const arms = new THREE.Vector4(-.2, .4, .2, .4), lean = {value: 0}
  add(card, CARD_VERT, WEAVER_FRAG, 6, {}, {...still, uAt: {value: feet}, uBox: {value: new THREE.Vector4(-2.4, -.3, 2.4, 1.4)}, uSize: {value: WEAVER}, uArm: {value: arms}, uLean: lean,
    uLampAt: {value: new THREE.Vector2((lamp.x - feet.x) / WEAVER, (lamp.y - feet.y) / WEAVER)}})

  // Eleven birds, woven to the left of the moon, leaving one after the other.
  yield; const BIRDS = 11
  {
    const from = new Float32Array(BIRDS * 4), look = new Float32Array(BIRDS * 2)
    for (let i = 0; i < BIRDS; i++) {
      from.set([-10.5 + i * 1.28 + random() * .6, 14.2 - Math.abs(i - 3) * .78 + random() * .8 - (i > 7 ? .6 : 0), i % 2 ? 1 : -1, 2.2 + ((i * 4) % BIRDS) * .62 + random() * .25], i * 4)
      look.set([(i * .37 + random() * .2) % 1, (i * .618 + random() * .15) % 1], i * 2)
    }
    const pos = [], idx = [], chord = [[0, .36, -.44], [.25, .46, -.24], [.5, .54, -.10], [.8, .40, -.04], [1.08, .14, -.12], [1.36, -.26, -.32]]
    for (const s of [-1, 1]) for (let j = 0; j < chord.length; j++) {
      const b = pos.length / 3
      pos.push(s * chord[j][0], chord[j][1], 0, s * chord[j][0], chord[j][2], 0)
      if (j < chord.length - 1) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
    }
    const t = pos.length / 3
    pos.push(0, .86, 0, .11, .4, 0, -.11, .4, 0, 0, -.1, 0, .13, -.92, 0, -.13, -.92, 0); idx.push(t, t + 1, t + 2, t + 3, t + 4, t + 5)
    add(many({pos, idx}, BIRDS, {aFrom: [from, 4], aLook: [look, 2]}), BIRD_VERT, BIRD_FRAG, 8)
    add(many(ribbon(30), BIRDS, {aFrom: [from.slice(), 4], aLook: [look.slice(), 2]}), TRAIL_VERT, TRAIL_FRAG, 7)
  }

  yield; const EMPTY = {}, look = new THREE.Vector3(), hands = [0, 0]
  let age = -1, was = false, open = 0, low = 0, level = 0, gather = 0, build = 0, full = 0, near = 0, fresh = 0, swing = 0
  let pass = -1, passT = 0, passLong = 1, from = BOTTOM, to = BOTTOM, wait = 0, heard = false, turn = 0, sincePluck = 0, next = Math.floor(random() * 97), raise = 0, kick = 0, taken = true

  const begin = (height, long) => { pass++; passT = 0; passLong = long; from = to; to = height; u.uShDir.value = pass % 2 ? -1 : 1 }
  function step(frame) {
    const dt = clamp(frame.dt, 0, .05), m = frame.music || EMPTY, toward = r => 1 - Math.exp(-dt * r)
    const after = clamp(m.after)
    low += (clamp(m.low) - low) * toward(2); level += (clamp(m.level) - level) * toward(2)
    gather += (clamp(m.gather) - gather) * toward(2.5); build += (clamp(m.build) - build) * toward(1.2)
    u.uT.value += dt * (.7 + .6 * level)

    const on = clamp(m.release) > .15
    if (on && !was && age < 0) { age = 0; taken = false; pass = -1; from = to = BOTTOM; u.uLive.value = 0; u.uFly.value = 0 }
    was = on
    if (age >= 0) age += dt
    const ahead = age >= 0 && comes(m, age) // the song was taken back: the land goes sooner, to be woven anew
    const held = age >= 0 && !ahead && (age < 3.5 || after > .45); if (!held) taken = true // once the cloth is being taken back, it only comes again as the threads open
    open = clamp(open + (held ? dt / .95 : -dt / (ahead ? 2.4 : 3.2))); if (!held && open <= 0) { age = -1; to = from = BOTTOM }
    u.uOpen.value = ease(open)
    full += ((held ? 1 : 0) * ease((age - 1.2) / 1.6) - full) * toward(3); u.uFull.value = full
    u.uDim.value = !taken ? 1 : ease(open * 1.15)

    // The passes: six quick ones build the land, then a slow one now and then.
    if (held) {
      const due = pass + 1
      if (due < PASSES) { if (age >= STARTS[due]) begin(HEIGHTS[due], STARTS[due + 1] - STARTS[due]) }
      else if (passT >= 1) { wait += dt; if (wait > .55 && (m.beat || wait > 1.5)) { wait = 0; begin(Math.min(to + .42, TOP + 2.2), 1.15) } }
    }
    if (pass >= 0) passT = Math.min(1, passT + dt / passLong)
    const reach = u.uHalf.value * 1.2 + 6, dir = u.uShDir.value, run = passT * passT * (3 - 2 * passT) * .35 + passT * .65
    // At rest the cloth is taken back row by row while it withdraws.
    const kept = !taken ? 1 : ease(open * 1.1)
    u.uFellA.value = lerp(-9, from, kept); u.uFellB.value = lerp(-9, to, kept)
    u.uShX.value = pass < 0 ? -reach : dir * lerp(-reach, reach * 1.25, run)
    const sx = u.uShX.value, e = sx / u.uHalf.value, mouth = Math.sin(Math.PI * clamp(passT * 1.05))
    const first = age >= 0 ? Math.exp(-Math.max(0, age - .6) * 1.1) : 0
    u.uGap.value = u.uOpen.value * ((pass < 0 ? 0 : mouth * (1.6 + 1.4 * first)) + 9 * first * ease(age / .5))
    u.uShuttle.value.set(sx, lerp(Math.max(from, -8), Math.max(to, -7), .5) + 2.5 * e * e + 1.5 + .5 * mouth, -62 + 13 * e * e)
    shTilt.value = dir * (.05 + .04 * Math.sin(passT * 3.1)) + 5 * e / u.uHalf.value * .6
    const flying = (held || ahead) && pass >= 0 && passT < .995
    shuttle.visible = weft.visible = flying; u.uShow.value = flying ? ease(passT * 9) * ease((1 - passT) * 9) : 0
    u.uSwift.value = clamp(1.2 - passLong)
    fresh += ((flying ? 1 : .22) * (held ? 1 : 0) - fresh) * toward(5); u.uFresh.value = fresh
    cloth.visible = open > .001 && to > BOTTOM

    // It lives: everything after the moment moves by the music's fullness.
    const live = ease((age - 2.4) / 1.5) * (!taken ? 1 : held || ahead ? ease(open) : 0)
    u.uLive.value += dt * live * (.8 + .7 * level)
    if (age >= 0) u.uFly.value += dt
    u.uMoonY.value = 7.4 + 4.6 * (1 - Math.exp(-u.uLive.value * .16)); u.uBreath.value = live * (.5 + low)

    // Plucked threads: on the notes, or softly by themselves while it hushes.
    sincePluck += dt
    const hit = Math.max(clamp(m.hitKick), clamp(m.hitSnare), clamp(m.pres) * .5), note = hit > .42 && !heard
    heard = hit > .3 && (heard || note)
    if ((note && sincePluck > .45) || sincePluck > 1.6 - .8 * level) {
      sincePluck = 0; turn = (turn + 1) % 3; next = (next + 61) % slots.length
      u.uPluck.value[turn].set(slots[next], 0, 0, Math.floor(random() * 3))
    }
    for (const p of u.uPluck.value) { p.y += dt; p.z = ease(p.y / .3) * Math.exp(-Math.max(0, p.y - .3) * .62) * (1 - .6 * u.uOpen.value) }

    u.uWave.value = (.15 + .85 * level) * (1 - gather) * (1 - .5 * full); u.uGather.value = gather; u.uLow.value = low; u.uLevel.value = level * (1 - .55 * gather)
    kick += (clamp(m.hitKick) - kick) * toward(7)
    u.uLamp.value = (.85 + .25 * level + .55 * gather * (1 - u.uOpen.value) + .10 * kick) * (1 - .30 * u.uOpen.value)

    // The weaver: hands low in the quiet, rising with the breath, then the
    // arm on the side the shuttle flies to goes with it.
    raise += (Math.max(build * .35, gather) * (held ? 0 : 1) - raise) * toward(2.2)
    swing += ((flying ? dir * Math.sin(Math.PI * Math.min(1, passT * .8 + .25)) : 0) - swing) * toward(flying ? 13 : 3)
    lean.value = swing * .8 + .10 * Math.sin(u.uT.value * .7)
    const t = u.uT.value, ready = held ? .45 : 0
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, thrown = Math.max(0, swing * s), back = Math.max(0, -swing * s)
      const angle = lerp(-1.15 + .08 * Math.sin(t * 1.4 + i * 2), 1.05, Math.max(raise, ready * .6)) * (1 - thrown) + .42 * thrown - .9 * back
      const reachOut = .37 + .07 * thrown
      hands[i] = angle
      const x = s * (.095 + Math.cos(angle) * reachOut), y = .755 + Math.sin(angle) * reachOut
      if (i) { arms.z = x; arms.w = y } else { arms.x = x; arms.y = y }
    }

    // We travel in as it builds, are drawn a little back as it opens, and
    // then drift nearer to the cloth.
    near += (Math.max(build, full * .55) - near) * toward(.9)
    const back = u.uOpen.value, sway = Math.sin(t * .10)
    eye.position.set(.9 * sway, .5 + .5 * Math.sin(t * .077), lerp(7, -3, near) + 2.2 * back * (1 - ease((age - 3) / 9)))
    look.set(.45 * sway, -5.6 + 1.0 * back, -62)
    eye.lookAt(look)
    sky.position.copy(eye.position); u.uLampDir.value.copy(lamp).sub(eye.position).normalize()
  }
  function resize(w, h) {
    eye.aspect = w / Math.max(1, h)
    eye.fov = 56; eye.updateProjectionMatrix()
    const tan = Math.tan(eye.fov * Math.PI / 360)
    u.uPx.value = h / (2 * tan); u.uHalf.value = Math.max(15, 64 * tan * eye.aspect)
  }
  yield; resize(width, height); step({dt: 0, music: EMPTY})
  return {scene, eye, step, resize, dispose() { for (const r of new Set(made)) r.dispose() }}
}
