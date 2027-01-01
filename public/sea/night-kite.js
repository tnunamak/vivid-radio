// The end of a storm over a wide steppe. A child on a low rise holds a line that goes up into a cloud with a light in it.
// On the release a dragon kite of a hundred lit silk discs comes out of the cloud, lies over the whole sky, looks down, and goes home.
import {NOISE, SKY_V, SKY_F, GROUND_V, GROUND_F, GRASS_V, GRASS_F, LINE_V, LINE_F, CHILD_V, CHILD_F, landAt} from "./night-kite-shaders.js"
import {createDragon} from "./night-kite-dragon.js"
export const about = {name: "kite", says: "a child holds a line into a glowing cloud, and a dragon of a hundred silk lanterns comes down it"}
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
  const eye0 = V3(0, 2.75, 0), dragon = yield* createDragon({THREE, scene, u, random, eye0}), heart = V3(0, 0, 0), childAt = V3(0, 0, 0), hand = V3(0, 0, 0), end = V3(0, 0, 0), a = V3(0, 0, 0), look = V3(0, 0, 0); const say = {t: 0, low: 0, level: 0, rest: 0, kick: 0}; let spread = 1
  function fit(w, h) {
    eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); u.uAspect.value = eye.aspect; u.uPix.value = 2 * .5206 / Math.max(300, h)
    spread = Math.max(.85, Math.min(2.5, eye.aspect / .4619)); dragon.lay(spread); const x = -2.45 * spread; u.uRise.value.set(x, -19); childAt.set(x, landAt(x, -19, x, -19) - .05, -19); child.position.copy(childAt); u.uHeart.value.set(.060 * spread, .345); heart.set(eye0.x + .060 * spread * 152, eye0.y + .345 * 152, -152)
  }
  yield; fit(width, height)
  let T = 0, wind = .3, glow = .35, low = 0, level = 0, build = 0, after = 0, gather = 0, near = 0, rest = 0, greet = 0, held = 0, loose = 0, last = false, shown = false
  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-dt * rate))
  function step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); T += dt; const m = music || EMPTY, on = sat(m.release) > .15
    if (on && !last) { dragon.go(); shown = true } last = on
    low = ease(low, sat(m.low), 1.4, dt); level = ease(level, sat(m.level), 1.2, dt); build = ease(build, sat(m.build), .8, dt); after = ease(after, sat(m.after), 1, dt); gather = ease(gather, sat(m.gather), 1.6, dt)
    rest = ease(rest, shown && sat(m.after) < .6 ? 1 : 0, .8, dt); greet = ease(greet, shown && rest > .5 ? 1 : 0, 1.5, dt)
    wind = ease(wind, (.30 + .40 * build + .55 * after) * (1 - .75 * gather), .9, dt); loose = ease(loose, gather * .8 + .2 * (1 - wind), 1.1, dt)
    glow = ease(glow, (.46 + .26 * build + .50 * low + .20 * gather) * (1 - .62 * sat(dragon.out * 1.3)), .9, dt); near = Math.min(1, near + dt * (.022 + .05 * Math.max(build, after)))
    const go = smooth(0, 1, near), up = smooth(0, 1, dragon.out * 1.6); held = ease(held, up, .5, dt)
    eye.position.set(.5 * Math.sin(T * .09) + .35 * Math.sin(T * .053), eye0.y + .12 * Math.sin(T * .17), 13 * (1 - go) - .8 * held)
    look.set(eye.position.x * .6 + .35 * Math.sin(T * .07), eye.position.y + 100 * (.030 + .052 * held), eye.position.z - 100); eye.lookAt(look); dome.position.copy(eye.position)
    say.t = T; say.low = low; say.level = level; say.rest = rest; say.kick = sat(m.hitKick); dragon.step(dt, say, eye.position, childAt)
    // from the hand up to the cloud, or to the kite that holds the line now
    hand.set(childAt.x + .365, childAt.y + 1.38, childAt.z); const own = u.uSeen.value; end.copy(heart); a.copy(dragon.headAt); a.y -= 1.1; end.lerp(a, smooth(0, 1, own)); const far = end.distanceTo(hand), sag = far * (.042 + .030 * loose) * (1 - .35 * own), shake = (.02 + .16 * low) * (1 - .6 * loose) * Math.min(1, far / 120)
    for (let i = 0; i <= M; i++) { const s = i / M, bow = 4 * s * (1 - s), o = i * 6, w = bow * shake * s * 1.4, x = hand.x + (end.x - hand.x) * s + w * Math.sin(T * 7.3 - s * 19) + bow * far * .012 * Math.sin(T * .31), y = hand.y + (end.y - hand.y) * s - sag * bow * (1.25 - .5 * s) + w * .6 * Math.sin(T * 6.1 - s * 15 + 1), z = hand.z + (end.z - hand.z) * s
      lp[o] = lp[o + 3] = x; lp[o + 1] = lp[o + 4] = y; lp[o + 2] = lp[o + 5] = z; if (i) { ln[o - 6] = ln[o - 3] = x; ln[o - 5] = ln[o - 2] = y; ln[o - 4] = ln[o - 1] = z } }
    const o = M * 6; for (let k = 0; k < 3; k++) ln[o + k] = ln[o + 3 + k] = 2 * lp[o + k] - lp[o - 6 + k]; aP.needsUpdate = aN.needsUpdate = true
    u.uT.value = T; u.uWave.value += dt * (3.2 + 11 * wind); u.uDrift.value += dt * (.055 + .09 * wind); u.uWind.value = wind; u.uFlap.value += dt * (.5 + 1.1 * wind); u.uGlow.value = glow; u.uCoil.value = smooth(.35, .9, build) * (1 - sat(dragon.out * 3)); u.uPull.value = .35 + .5 * wind; u.uGreet.value = greet; u.uLit.value = up; u.uGone.value = 1.02 + .14 * own
    u.uLamp.value = ease(u.uLamp.value, dragon.lit * (.8 + .5 * level), 1.5, dt); if (dragon.lit > .001) { u.uLampAt.value.lerp(dragon.lampAt, 1 - Math.exp(-dt * 2)); a.copy(u.uLampAt.value).sub(eye.position); u.uKiteAt.value.set(a.x / -a.z, a.y / -a.z) } u.uKite.value = u.uLamp.value
  }
  step({dt: 0, music: EMPTY})
  return {scene, eye, step, resize: fit, dispose() { dragon.dispose(); for (const x of made) x.dispose() }}
}
