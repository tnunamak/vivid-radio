// A swing that hangs from the moon. Two threads as thin as hair come down out of a glowing cloud
// and hold a small swing with a child on it. On the release the cloud opens: the threads are tied to
// the horns of an immense crescent, and it is the moon that swings, slow and heavy, from side to
// side of the sky. It is the only light, so every shadow on the hill turns with it.
// As a place in the sea it stands first as THE MOON: one great bright crescent lying like a boat,
// 36 m from horn to horn, the same craters as the moon inside, two thin ropes from near its horns
// to a swing in its bow, and in the bow the blue night of the land, first dim. The gate is the bow
// itself: she goes in through the open curve between the horns, under the ropes and over the
// moon's near edge. Afterwards the crescent hangs whole by itself in the dark, the swing still
// moving under it. Seven shader programs: the three paintings, sky-and-land, everything solid,
// all the glows, and the shadows.
import {FULL, CLOTH, MOON_HEIGHT, MOON_LIGHT, SKY_VERT, SKY, THREAD_VERT, THREAD, CHILD_VERT, CHILD, CHILD_SHADE, DUST_VERT, DUST, GLOW_VERT, GLOW} from "./night-moonswing-shaders.js"
import {createLand, landAt, HOUSE} from "./night-moonswing-land.js"
import {sharing} from "./night-join.js"
import {built} from "./night-pieces.js"
import {createHer} from "./night-her.js"

export const about = {name: "moonswing", says: "a swing hangs from the moon, and it is the moon that swings"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
const FAR = -60, EYE = 8, MOON = 10.2, ROPE = 18, HALF = Math.PI / 7.2 // the plane of the swing, the height of the eye, the moon's radius, the threads, half a swing in 7.2 s

export function* create({THREE, renderer, quality, random, seed, width, height, kept = []}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .5, 600), made = [], keep = x => (made.push(x), kept.push(x), x)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7)), size = detail > .8 ? 1280 : 1024, V = (...a) => ({value: a.length === 2 ? new THREE.Vector2(...a) : a.length === 3 ? new THREE.Vector3(...a) : new THREE.Vector4(...a)}), N = (value = 0) => ({value})
  const u = {uT: N(), uSeed: N(seed % 89 + 1), uOpen: N(), uShow: N(), uWarm: N(), uLow: N(), uFar: N(60), uAt: V(0, 22, MOON, 0), uTilt: V(1, 0), uBack: N(new THREE.Matrix4()), uCloth: N(null), uMoon: N(null), uShade: N(null), uRaw: N(null), uGrain: N(1 / size),
    uSeat: V(0, 4, .8, 0), uHorns: V(0, 0, 0, 0), uLean: V(0, 0), uPix: N(.06), uPx: N(height), uPlane: N(FAR), uRun: N(), uPlace: V(0, 4, 1), uRoll: N(), uSize: N(1.5), uStand: N(), uKick: N(.4), uHair: N(.5), uBoard: N(), uEye: N(EYE),
    uLight: V(0, 42, -150), uWind: N(), uFront: N(140), uGlowX: N(), uSpan: N(.3), uIn: N(1), uOwn: N(1), uFade: N(1), uSway: N(.25)}
  const her = createHer(THREE, {by: new THREE.Vector3(0, 7, -6), reach: 6}); Object.assign(u, her.u)
  // painted once
  const soft = {depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4}
  const cloth = keep(new THREE.WebGLRenderTarget(512, 512, soft)), raw = keep(new THREE.WebGLRenderTarget(size, size, {depthBuffer: false, type: THREE.HalfFloatType})), face = keep(new THREE.WebGLRenderTarget(size, size, {depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter}))
  u.uCloth.value = cloth.texture; u.uMoon.value = face.texture; u.uRaw.value = raw.texture
  const flat = new THREE.Camera(), sheet = keep(new THREE.PlaneGeometry(2, 2)), paint = f => keep(new THREE.ShaderMaterial({uniforms: f === CLOTH ? u : {...u, uSeed: N(18)}, vertexShader: FULL, // the moon always turns its best face to us
    fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false}))
  const works = [[cloth, paint(CLOTH), 1], [raw, paint(MOON_HEIGHT), 8], [face, paint(MOON_LIGHT), 4]], board = new THREE.Scene(), card = new THREE.Mesh(sheet, works[0][1]); card.frustumCulled = false; board.add(card); let work = 0, strip = 0; yield "works"
  // the sky and the swing
  const mesh = (g, vertexShader, fragmentShader, order, more) => { const m = keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, depthWrite: false, ...more})), x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }
  const sky = mesh(sheet, SKY_VERT, SKY, -2, {depthFunc: THREE.LessEqualDepth}); yield "sky" // after the land, so it is only worked out where it shows
  const land = yield* createLand({THREE, scene, u, random, detail, childShade: CHILD_SHADE, kept}); yield "land"
  const line = keep(new THREE.BufferGeometry()), at = [], ix = []; for (const side of [-1, 1]) for (let i = 0; i <= 40; i++) { const k = at.length / 3; at.push(i / 40, side, -1, i / 40, side, 1); if (i < 40) ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  line.setAttribute("aT", new THREE.Float32BufferAttribute(at, 3)); line.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(at.length), 3)); line.setIndex(ix)
  const clear = {transparent: true, side: THREE.DoubleSide}; const threads = mesh(line, THREAD_VERT, THREAD, 3, clear); yield "threads"
  const own = (place, roll, boardOnly) => ({...u, uPlace: place, uRoll: roll, uBoard: N(boardOnly)}), seatAt = V(0, 4, 1), seatRoll = N()
  const plank = mesh(sheet, CHILD_VERT, CHILD, 4, clear), child = mesh(sheet, CHILD_VERT, CHILD, 5, clear); plank.material.uniforms = own(seatAt, seatRoll, 1); child.material.uniforms = u; yield "child"
  // dust from the lower horn
  const COUNT = 130, grain = []; for (let i = 0; i < COUNT; i++) { grain.push({x: 0, y: -99, vx: 0, vy: 0, age: 9, life: 1, size: .5 + random() * random() * 1.3, turn: random() * 6}); if (i % 64 === 63) yield "dust" } const pos = new Float32Array(COUNT * 3), life = new Float32Array(COUNT * 2), dust = keep(new THREE.BufferGeometry())
  const posA = new THREE.BufferAttribute(pos, 3), lifeA = new THREE.BufferAttribute(life, 2); posA.setUsage(THREE.DynamicDrawUsage); lifeA.setUsage(THREE.DynamicDrawUsage); dust.setAttribute("position", posA); dust.setAttribute("aLife", lifeA)
  const specks = new THREE.Points(dust, keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: DUST_VERT, fragmentShader: DUST, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false}))); specks.frustumCulled = false; specks.renderOrder = 6; scene.add(specks)

  // the glows: the blue night in the bow, the halo behind the crescent, the house window
  const glowGeo = keep(new THREE.BufferGeometry()), gP = [], gK = [], gL = [], gI = []
  const disc = (cx, cy, cz, rx, ry, kind) => { const o = gP.length / 3; gP.push(cx, cy, cz); gK.push(kind); gL.push(0, 0)
    for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2; gP.push(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, cz); gK.push(kind); gL.push(Math.cos(t), Math.sin(t)) }
    for (let i = 0; i < 40; i++) gI.push(o, o + 1 + i, o + 2 + i) }
  disc(0, 12.8, 9.6, 16.5, 8.2, 0); disc(0, 11, 9.3, 19.5, 8.5, 1); yield "glow"
  { const o = gP.length / 3, [hx, hy, hz] = HOUSE; for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { gP.push(hx - .9 + dx * .55, hy + dy * .75, hz + 2.85); gK.push(2); gL.push(dx, dy) } gI.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  glowGeo.setAttribute("position", new THREE.Float32BufferAttribute(gP, 3)); glowGeo.setAttribute("aKind", new THREE.Float32BufferAttribute(gK, 1)); glowGeo.setAttribute("aLocal", new THREE.Float32BufferAttribute(gL, 2)); glowGeo.setIndex(gI)
  const glow = mesh(glowGeo, GLOW_VERT, GLOW, 2, {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}); yield "glow"
  // fewer kinds of material: one program for sky and land, one for everything solid (the switch
  // is in an attribute), one for all the glows, one for the shadows; the three paintings stay alone
  yield* sharing([sky.material, land.mats.ground, land.mats.blades], THREE.DoubleSide)
  yield* sharing([land.mats.gate, land.mats.wood, child.material, plank.material, threads.material])
  yield* sharing([specks.material, glow.material], THREE.DoubleSide)
  yield* sharing(land.mats.shade, THREE.DoubleSide)

  const EMPTY = {}, toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-dt * rate))
  let T = 0, free = false, was = false, age = 0, left = false, x = 0, vx = 0, bx = 0, vb = 0, near = 0, tilt = 0, rest = 0, low = 0, stand = 0, held = 0, next = 0, turn = 0, vh = 0, hair = .5, wide = 1
  const fit = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uPx.value = h; u.uSpan.value = Math.tan(eye.fov * Math.PI / 360) * eye.aspect * 1.35 + .04; wide = Math.min(1.7, Math.max(1, eye.aspect / .55)) }
  fit(width, height); yield* built(renderer, board, flat, cloth); yield* built(renderer, land.under, flat, land.shade)
  // As a place in the sea: the gate is the bow of the crescent, between its horns, under the
  // ropes and over its near edge; the eye begins behind it looking along -z, and the box is the
  // crescent and its swing. The crescent fades softly as she goes in and as she comes out again
  // -- a soft passage, never thinned by dots.
  const site = {gate: [0, 13, 11], box: [-20, 0, 8, 20, 21, 15.5], stay: false, glow: .2,
    see(e, own, open, she) {
      if (own < 1 && free) left = true // she is leaving: from here it stands whole and lit, and nothing of it fades by the clock
      u.uOwn.value = own; u.uIn.value = open
      const k = Math.max(0, Math.min(1, (own - .45) / .5)); u.uFade.value = 1 - k * k * (3 - 2 * k)
      sky.visible = open > 0; for (const part of land.parts) part.visible = open > 0
      threads.visible = plank.visible = child.visible = specks.visible = open > 0
      land.gate.visible = u.uFade.value > .004; glow.visible = true
      const c = u.uHerAt.value, mix = (a, b) => a + (b - a) * own
      if (she) c.set(mix(she.x, her.at.x), mix(she.y, her.at.y), mix(she.z, her.at.z), mix(1.15, her.radius))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      u.uHerLight.value.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 }}
  return {scene, eye, place: site, step({dt, music, her: h}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); T += dt
    const m = music || EMPTY, after = sat(m.after), build = sat(m.build), gather = sat(m.gather), on = sat(m.release) > .15, reach = 8.1 * wide, pole = reach / .40
    low = toward(low, sat(m.low), 1.3, dt); held = toward(held, gather, 3.5, dt)
    if ((on && !was || after > .55) && !free) { free = true; age = 0 }
    was = on
    // Before: the hidden moon barely sways; in the breath it is drawn to its highest point. After: a free pendulum, each arc calmer.
    if (!free) { const goal = -reach * .98 * ease(held * 1.05) + (1 - held) * (.5 + 1.2 * low) * Math.sin(T * .55), w = 1.9; vx += (w * w * (goal - x) - 2 * w * vx) * dt }
    else { age += dt; const calm = after > .3 || age < 6 ? .085 : .20; vx += (-HALF * HALF * x - calm * vx) * dt; if (age < 2.6) vx += (HALF * Math.sqrt(Math.max(0, reach * reach * 1.1 - x * x)) - vx) * dt * 1.1 } // wherever the release finds it, it falls into the full arc
    x += vx * dt
    // The child follows late, and a little wider.
    vb += (2.1 * (x * 1.20 - bx) - 1.05 * vb) * dt; bx += vb * dt
    rest = toward(rest, free && age > 7 ? 1 - after : 0, .55, dt)
    const open = free ? sat(age / 4.2) : 0, show = ease(sat((age - .25) / 2.9)) * (free ? 1 : 0), slow = ease(open)
    near = toward(near, Math.max(build, free ? 1 : 0), .22, dt); tilt = toward(tilt, free ? 1 : 0, .75, dt)
    const a = Math.asin(Math.max(-.9, Math.min(.9, x / pole))), my = 22 + (1 - Math.cos(a)) * pole - 2.6 * rest, c = Math.cos(a), s = Math.sin(a)
    u.uAt.value.set(x, my, MOON, 0); u.uTilt.value.set(c, s) // up points to the far pole: (-s, c)
    const hx = MOON * .965, hy = -MOON * .13; u.uHorns.value.set(x - c * hx - s * hy, my - s * hx + c * hy, x + c * hx - s * hy, my + s * hx + c * hy)
    const dx = bx - x, by = my - Math.sqrt(Math.max(40, ROPE * ROPE - dx * dx)) + .020 * bx * bx - .9 * rest, roll = Math.atan2(bx - x * .4, 26) * .9
    u.uSize.value = 2.7 - 1.2 * show; // in the quiet the swing and the person on it are larger and nearer; as the moon is revealed they settle to their true size
    u.uSway.value = toward(u.uSway.value, left || free ? 1.15 : .25, .5, dt) // on the way out the swing still moves under the crescent
    const half = .66 * u.uSize.value; u.uSeat.value.set(bx, by, Math.cos(roll) * half, Math.sin(roll) * half); u.uLean.value.set(-vb * .55, 0)
    seatAt.value.set(bx, by, 1); seatRoll.value = roll
    // At rest the child stands in the grass and looks up at the empty swing.
    stand = free && rest > .42 ? Math.min(1, stand + dt / 1.9) : Math.max(0, stand - dt); const k = ease(stand), gx = 2.6, gz = landAt(gx, FAR) - EYE
    u.uPlace.value.set(bx + (gx - bx) * k, by + (gz - by) * k + 5 * k * (1 - k), 1); u.uRoll.value = roll * (1 - k); u.uStand.value = ease(stand * 1.4 - .3)
    u.uKick.value = toward(u.uKick.value, sat(.45 + vb * .16 + .12 * Math.sin(T * 1.1)), 1.8, dt); hair = toward(hair, Math.max(-1, Math.min(1, (stand > .5 ? .45 : .30) + vb * .24)), 2, dt); u.uHair.value = hair
    u.uT.value = T; u.uOpen.value = slow; u.uShow.value = show; u.uWarm.value = rest * .9; u.uLow.value = low; u.uGlowX.value = x; u.uRun.value = (u.uRun.value + dt * (.10 + .10 * low)) % 1
    u.uWind.value += dt * (.8 + 1.3 * low + .9 * show); u.uFront.value = free ? 120 - 112 * ease((age - .5) / 5.2) : 140
    u.uLight.value.set(x * 4.6, EYE + 31 - 5 * rest, -150)
    // dust
    const right = u.uHorns.value.w < u.uHorns.value.y, ox = right ? u.uHorns.value.z : u.uHorns.value.x, oy = right ? u.uHorns.value.w : u.uHorns.value.y
    next -= dt * show * (.35 + Math.abs(vx) * .28); for (let i = 0; i < COUNT; i++) { const g = grain[i]
      if (g.age >= g.life && next < 0) { next += .11; g.turn = (g.turn * 7.3 + 1.7) % 6.283; g.x = ox + Math.sin(g.turn * 5) * 2.1; g.y = oy - .4 + Math.cos(g.turn * 3) * .7; g.vx = vx * .30 + Math.sin(g.turn) * .30; g.vy = -.9; g.age = 0; g.life = 8 + 2.5 * Math.sin(g.turn * 3) }
      if (g.age < g.life) { g.age += dt; g.vx += (.22 * Math.sin(T * .7 + g.turn) - g.vx * .5) * dt; g.vy += (-1.9 - g.vy) * .55 * dt; g.x += g.vx * dt; g.y += g.vy * dt }
      const q = Math.min(1, g.age / g.life); pos[i * 3] = g.x; pos[i * 3 + 1] = g.y; pos[i * 3 + 2] = FAR; life[i * 2] = q >= 1 ? 0 : Math.min(1, q * 8) * (1 - q) * (.65 + .35 * Math.sin(T * 3 + g.turn * 9)); life[i * 2 + 1] = 1.5 + 1.7 * g.size }
    posA.needsUpdate = lifeA.needsUpdate = true
    // the eye: a slow walk toward the swing, then it looks up
    turn = toward(turn, bx * .0016, .8, dt); eye.position.set(.5 * Math.sin(T * .06), EYE, 7 - 7 * ease(near)); const up = .073 * ease(tilt) + .004 * Math.sin(T * .13); eye.lookAt(eye.position.x + turn * 60, EYE + Math.tan(up) * 60, eye.position.z - 60); eye.updateMatrixWorld()
    u.uFar.value = eye.position.z - FAR; u.uPix.value = 2 * Math.tan(eye.fov * Math.PI / 360) * u.uFar.value / u.uPx.value; u.uBack.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse)
    her.step(h, eye, dt); site.see(eye, 1, 1) // see() is not called while she is inside, so the inside picture is set here
  }, draw() {
    const before = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false
    if (work < works.length) { const [to, m, strips] = works[work]; card.material = m; to.scissorTest = true; to.scissor.set(0, Math.floor(strip * to.height / strips), to.width, Math.ceil(to.height / strips)); renderer.setRenderTarget(to); renderer.render(board, flat); if (++strip >= strips) { strip = 0; work++ } }
    if (u.uIn.value > 0) { renderer.setRenderTarget(land.shade); const alpha = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.clear(true, false, false); renderer.setClearAlpha(alpha); renderer.render(land.under, flat) }
    renderer.setRenderTarget(before); renderer.autoClear = auto
  }, resize: fit, dispose() { land.dispose(); for (const r of made) r.dispose() }}
}
