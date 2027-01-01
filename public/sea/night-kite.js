// The end of a storm over a wide steppe. A child on a low rise holds a line that goes up into a cloud with a light in it.
// On the release the evening sky uncoils: the cloud was a dragon of silk and paper as large as the night, its light the lantern in the dragon's chest. It bows to the child, and lies in the clouds again.
import {NOISE, SKY_V, SKY_F, GROUND_V, GROUND_F, GRASS_V, GRASS_F, LINE_V, LINE_F, CHILD_V, CHILD_F, landAt} from "./night-kite-shaders.js"
import {createDragon} from "./night-kite-dragon.js"
export const about = {name: "kite", says: "a child holds a line into a glowing cloud, and the whole evening sky was a dragon of lit silk, which bows its head to the child"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x) }, EMPTY = {}
export function* create({THREE, quality, random, seed, width, height}) {
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7)), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 2400), made = [], keep = x => (made.push(x), x)
  const grain = new Uint8Array(128 * 128 * 4); for (let i = 0; i < grain.length; i++) { grain[i] = random() * 256; if (i % 32768 === 32767) yield "grain" }
  const noise = keep(new THREE.DataTexture(grain, 128, 128, THREE.RGBAFormat)); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true
  const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), u = {uN: {value: noise}, uSeed: {value: seed % 37}, uT: {value: 0}, uPix: {value: 0}, uAspect: {value: 1}, uRise: {value: V2(-2.6, -19)}, uWave: {value: 0}, uWind: {value: .3}, uHeart: {value: V2(.06, .345)}, uKiteAt: {value: V2(0, .3)}, uGlow: {value: .4}, uCoil: {value: 0}, uKite: {value: 0}, uDrift: {value: 0},
    uLampAt: {value: V3(18, 54, -150)}, uLamp: {value: 0}, uLit: {value: 0}, uGone: {value: 1}, uPull: {value: 0}, uGreet: {value: 0}, uFlap: {value: 0}}
  const add = (g, vs, fs, order, more) => { const m = new THREE.Mesh(keep(g), keep(new THREE.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...more}))); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  const dome = add(new THREE.SphereGeometry(2000, 32, 20), SKY_V, SKY_F, 2, {side: THREE.BackSide, depthWrite: false})
  // the ground: fine near us, wide far away
  yield; const nx = 70, nz = 120, gp = [], gi = []; for (let j = 0; j <= nz; j++) { const q = j / nz, z = 22 - 900 * Math.pow(q, 2.4), span = 26 + Math.max(0, 22 - z) * 1.15; for (let i = 0; i <= nx; i++) { const s = i / nx * 2 - 1; gp.push((.45 * s + .55 * s * s * s) * span, 0, z) } }
  yield "ground"; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; gi.push(a, a + 1, b, a + 1, b + 1, b) }
  const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); add(gg, GROUND_V, GROUND_F, 0, {side: THREE.DoubleSide})
  // long grass, blade by blade, as far as a blade can be seen
  yield "ground"; const wide = Math.max(.5, Math.min(2.1, width / Math.max(1, height))), count = Math.round(15500 * detail * Math.min(1.35, .62 + wide * .6)), home = new Float32Array(count * 4), kind = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) { const back = 9 * random() * random(), far = 2.5 + 92 * Math.pow(random(), 1.5) + 13 * Math.pow(random(), 3), x = (random() * 2 - 1) * (far * .5206 * wide * 1.12 + 2.2); home.set([x, 1 + back - far, .42 + .42 * random(), random()], i * 4); kind.set([random() * 2 - 1, .006 + .006 * random()], i * 2); if (i % 2500 === 2499) yield "grass" }
  const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, .36, 0, 1, .36, 0, -1, .70, 0, 1, .70, 0, 0, 1, 0], 3)); bg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]); bg.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 4)); bg.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 2)); bg.instanceCount = count
  add(bg, GRASS_V, GRASS_F, 1, {side: THREE.DoubleSide})
  const child = add(new THREE.PlaneGeometry(2.6, 2), CHILD_V, CHILD_F, 4, {transparent: true, depthWrite: false}); child.geometry.translate(.15, .9, 0)
  // the line
  const M = 120, lp = new Float32Array((M + 1) * 6), ln = new Float32Array((M + 1) * 6), la = [], li = []; for (let i = 0; i <= M; i++) { la.push(i / M, -1, i / M, 1); if (i < M) li.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) }
  const lg = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(lp, 3).setUsage(THREE.DynamicDrawUsage), aN = new THREE.BufferAttribute(ln, 3).setUsage(THREE.DynamicDrawUsage); lg.setAttribute("position", aP); lg.setAttribute("aOn", aN); lg.setAttribute("aAt", new THREE.Float32BufferAttribute(la, 2)); lg.setIndex(li); add(lg, LINE_V, LINE_F, 5, {transparent: true, side: THREE.DoubleSide, depthWrite: false})
  const eye0 = V3(0, 2.75, 0), dragon = yield* createDragon({THREE, scene, u, random, eye0}), heart = V3(), childAt = V3(), hand = V3(), end = V3(), a = V3(), look = V3(), say = {t: 0, low: 0, level: 0, open: 0, look: 0, kick: 0, gone: 0}; let spread = 1, tall = height
  function fit(w, h) {
    tall = h; eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = eye.aspect; u.uPix.value = 2 * .5206 / Math.max(300, h)
    spread = Math.max(.85, Math.min(2.5, eye.aspect / .4619)); dragon.lay(spread); const x = -2.45 * spread; u.uRise.value.set(x, -19); childAt.set(x, landAt(x, -19, x, -19) - .05, -19); child.position.copy(childAt)
  }
  yield; fit(width, height)
  let T = 0, wind = .3, glow = .35, low = 0, level = 0, build = 0, gather = 0, near = 0, loose = 0, last = false, since = -1, homing = 0, open = 0
  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-dt * rate)), soft = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }
  function step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); T += dt; const m = music || EMPTY, on = sat(m.release) > .05
    if (on && !last && since < 0) { since = 0; homing = 0 } last = on
    if (since >= 0) { since += dt; if (since > 4) { const back = 1 - smooth(.02, .94, sat(m.after)); homing += Math.max(0, Math.min(back - homing, dt / 7.5)); if (homing > .995 && sat(m.after) < .01) { since = -1; homing = 0 } } }
    const stay = since < 0 ? 0 : 1 - soft(homing), after = since < 0 ? 0 : smooth(0, 2.5, since) * stay
    low = ease(low, sat(m.low), 1.4, dt); level = ease(level, sat(m.level), 1.2, dt); build = ease(build, sat(m.build), .8, dt); gather = ease(gather, sat(m.gather), 1.6, dt)
    wind = ease(wind, (.30 + .40 * build + .45 * after) * (1 - .6 * gather), .9, dt); loose = ease(loose, gather * .8 + .2 * (1 - wind), 1.1, dt); near = Math.min(1, near + dt * (.022 + .05 * build))
    open = since < 0 ? 0 : .5 * soft(since / 3) + .5 * smooth(0, 1, Math.sqrt(sat(since / 3)) ** 1.3); const gone = since < 0 ? 0 : homing
    const go = smooth(0, 1, near), down = soft(since < 0 ? 0 : since / 2.5) * stay, up = soft(since < 0 ? 0 : since / 1.7) * stay; glow = ease(glow, (.46 + .26 * build + .50 * low + .20 * gather) * (1 - .50 * down), 1.4, dt)
    // back, down into the grass, and up
    eye.position.set(.5 * Math.sin(T * .09) + .35 * Math.sin(T * .053) + .75 * down * spread, eye0.y + .12 * Math.sin(T * .17) - 1.35 * down, 13 * (1 - go) * (1 - down) + 3.6 * down)
    look.set(eye.position.x + (1 - up) * (.35 * Math.sin(T * .07) - eye.position.x * .4), eye.position.y + 100 * (.030 + .100 * up), eye.position.z - 100); eye.lookAt(look); dome.position.copy(eye.position)
    const hx = .060 * spread, hy = .345; say.t = T; say.low = low; say.level = level; say.open = open; say.gone = gone; say.look = since < 0 ? 0 : smooth(3.2, 7, since) * stay; say.kick = sat(m.hitKick); dragon.step(dt, say)
    // the light in the cloud was the lantern in its chest: it goes there with it, and the line with it
    const k = (since < 0 ? 0 : soft(since / 2.8)) * (1 - smooth(.35, 1, homing)); u.uHeart.value.set(hx + (u.uChest.value.x - hx) * k, hy + (u.uChest.value.y - hy) * k); heart.set(eye0.x + hx * 152, eye0.y + hy * 152, -152)
    hand.set(childAt.x + .365, childAt.y + 1.38, childAt.z); end.copy(heart).lerp(dragon.chestAt, k); const far = end.distanceTo(hand), sag = far * (.042 + .030 * loose) * (1 - .45 * k), shake = (.02 + .16 * low) * (1 - .6 * loose) * Math.min(1, far / 120)
    for (let i = 0; i <= M; i++) { const s = i / M, bow = 4 * s * (1 - s), o = i * 6, w = bow * shake * s * 1.4, x = hand.x + (end.x - hand.x) * s + w * Math.sin(T * 7.3 - s * 19) + bow * far * .012 * Math.sin(T * .31), y = hand.y + (end.y - hand.y) * s - sag * bow * (1.25 - .5 * s) + w * .6 * Math.sin(T * 6.1 - s * 15 + 1), z = hand.z + (end.z - hand.z) * s
      lp[o] = lp[o + 3] = x; lp[o + 1] = lp[o + 4] = y; lp[o + 2] = lp[o + 5] = z; if (i) { ln[o - 6] = ln[o - 3] = x; ln[o - 5] = ln[o - 2] = y; ln[o - 4] = ln[o - 1] = z } }
    const o = M * 6; for (let j = 0; j < 3; j++) ln[o + j] = ln[o + 3 + j] = 2 * lp[o + j] - lp[o - 6 + j]; aP.needsUpdate = aN.needsUpdate = true
    u.uT.value = T; u.uWave.value += dt * (3.2 + 11 * wind); u.uDrift.value += dt * (.055 + .09 * wind + .10 * after * (1 - smooth(2, 5, since))); u.uWind.value = wind; u.uFlap.value += dt * (.5 + 1.1 * wind); u.uGlow.value = glow; u.uCoil.value = smooth(.35, .9, build) * (1 - sat(open * 4)) * (since < 0 || homing < .5 ? 1 : 0); u.uPull.value = .35 + .5 * wind; u.uGreet.value = since < 0 ? 0 : smooth(4, 6, since) * stay; u.uLit.value = k; u.uGone.value = 1.02 + .14 * k
    u.uLamp.value = after * (1.0 + .6 * level); u.uLampAt.value.copy(childAt).add(a.set(13, 20, -26)); u.uKiteAt.value.set(0, .40); u.uKite.value = u.uLamp.value
  }
  step({dt: 0, music: EMPTY})
  return {scene, eye, step, resize: fit, dispose() { dragon.dispose(); for (const x of made) x.dispose() }}
}
