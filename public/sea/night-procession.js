// A long line of lantern bearers walks through a forest of enormous pillars in the blue night.
// On the release the eye rises, and the pillars are the legs of giants full of stars, who walk with them and bow.
import {KINDS, bearerGeometry, giantGeometry, lampOf, road} from "./night-procession-kit.js"
import {BEARER, GIANT, GROUND, HALO, POOL, SKY, TRACE, VEIL} from "./night-procession-shaders.js"
import {createClock} from "./night-clock.js"
export const about = {name: "procession", says: "a line of lanterns walks through a forest of pillars, and the pillars are the legs of giants who bow to it"}
const clamp = x => x > 0 ? x < 1 ? x : 1 : 0, mix = (a, b, k) => a + (b - a) * k, soft = x => { x = clamp(x); return x * x * (3 - 2 * x) }
//               x     z    looks along x, z   size bow  steps after (s)
const GIANTS = [[36, -138, -.80, .60, 2.4, 1, 8.5], [-64, -238, -.10, .99, 2.2, .62, 5], [52, -335, .62, .78, 2.5, .8, 3.5], [-150, -470, .5, .87, 2.45, .6, 7],
  [112, -660, -.45, .89, 2.7, .7, 2.5], [-38, -800, .3, .95, 2.6, .5, 5], [-215, -700, .6, .8, 2.7, .6, 3], [235, -860, -.6, .8, 2.8, .7, 6], [160, -300, -.8, .6, 2.4, .7, 4], [-175, -340, .8, .6, 2.5, .8, 6]]
const FINE = 3, EVERY = 8.5
export function* create({THREE, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .5, 3000), made = [], keep = x => (made.push(x), x)
  const line = yield* road(THREE); keep(line.map)
  const u = {}; for (const [k, v] of Object.entries({uT: 0, uOpen: 0, uSeed: seed % 97 * .013, uSince: 0, uBow: 0, uFront: -900, uStars: 0, uGlow: 1, uRound: 1, uWalk: 0, uPace: 1, uRoad: line.map, uLong: new THREE.Vector2(line.long, line.size)})) u[k] = {value: v}
  // Everything keeps the order of the list below: first the world in the wet ground, then the ground, then the world.
  const material = (text, more = {}, own = {}) => keep(new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader: text.vertex, fragmentShader: text.fragment, transparent: true, blending: THREE.NoBlending, toneMapped: false, ...more}))
  let order = 0; const add = (geo, mat) => { const m = new THREE.Mesh(keep(geo), mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order++; scene.add(m); return m }
  const many = (geo, count, sets) => { geo.instanceCount = count; for (const [k, n, data] of sets) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(data), n)); return geo }
  const crowd = (geo, list) => many(geo, list.length, [["iPut", 4, list.flatMap(g => { const l = Math.hypot(g[2], g[3]); return [g[0], g[1], g[2] / l, g[3] / l] })], ["iHow", 4, list.flatMap(g => [g[4], g[5], g[6], g[7]])]])
  const giants = GIANTS.map(g => [...g, random()]), rough = yield* giantGeometry(THREE, random, false), fine = yield* giantGeometry(THREE, random, true)
  const all = new THREE.InstancedBufferGeometry(); all.index = rough.index; for (const k of ["position", "normal", "way"]) all.setAttribute(k, rough.attributes[k])
  // Who walks: mostly cloaked figures, now and then a heron, now and then a house.
  yield; const walkers = []; for (let i = 0, s = 190; s < line.long - 30; i++) { const kind = i % 9 === 4 ? 2 : i % 5 === 2 ? 3 : random() < .3 ? 1 : 0; walkers.push({kind, s, side: (random() - .5) * 1.6, size: kind === 2 ? 1.05 : .88 + random() * .34, seed: random()}); s += EVERY * (.85 + random() * .3) }
  const who = list => ["iWho", 4, list.flatMap(w => [w.s, w.side, w.size, w.seed])], lights = [who(walkers), ["iLamp", 3, walkers.flatMap(w => lampOf(KINDS[w.kind]))]]
  const card = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
  const shine = {blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}
  const sky = add(new THREE.SphereGeometry(2000, 40, 30), material(SKY, {side: THREE.BackSide, depthWrite: false}))
  add(crowd(all, giants.slice(0, 6)), material(GIANT, {side: THREE.BackSide}, {uMirror: {value: 1}}))
  add(many(card(), walkers.length, lights), material(TRACE, shine, {uRound: {value: 0}}))
  const ground = add(new THREE.PlaneGeometry(5000, 5000), material(GROUND, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})); ground.geometry.rotateX(-Math.PI / 2)
  add(many(card(), walkers.length, lights), material(POOL, {...shine, depthTest: false}))
  add(crowd(fine, giants.slice(0, FINE)), material(GIANT, {}, {uMirror: {value: 0}})); add(crowd(rough, giants.slice(FINE)), material(GIANT, {}, {uMirror: {value: 0}}))
  const near = w => w.s < 620
  yield; for (const [i, k] of KINDS.entries()) for (const close of [true, false]) { const list = walkers.filter(w => w.kind === i && near(w) === close && w.s < 1150); if (list.length) add(many(yield* bearerGeometry(THREE, k, close), list.length, [who(list)]), material(BEARER, {side: THREE.DoubleSide}, {uLamp: {value: new THREE.Vector3(...lampOf(k))}})) }
  add(many(card(), 4, [["iVeil", 4, [1400, 90, -760, .9, 900, 74, -420, .55, 600, 58, -275, .2, 420, 40, -183, .7]]]), material(VEIL, {blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide}))
  add(many(card(), walkers.length, lights), material(HALO, shine))
  const aim = new THREE.Vector3(); let age = 0, walk = 0, pace = .8, since = 0, free = false, build = 0, hold = 0, glow = .9, wide = 0
  const song = createClock()
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); wide = clamp((eye.aspect - .6) / 1.1); eye.updateProjectionMatrix() }; frame(width, height)
  return {scene, eye,
    step({dt, music: m}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); age += dt
      const ease = (from, to, rate) => from + (to - from) * (1 - Math.exp(-dt * rate))
      build = ease(build, clamp(m.build), .7); hold = ease(hold, clamp(m.gather), 2.5)
      if (clamp(m.release) > .1 || clamp(m.after) > .05) free = true
      if (free) since = song.step(since, dt, m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
      // They walk with the song; in the breath before the release all stand still together.
      pace = ease(pace, free ? 1 : mix(.55 + .45 * build, .06, hold), 1.6); walk += dt * 2.3 * pace
      glow = ease(glow, .80 + .25 * clamp(m.level) + .12 * clamp(m.hitKick) + (free ? .15 : -.22 * hold), 4)
      u.uT.value = age; u.uWalk.value = walk; u.uPace.value = pace; u.uGlow.value = glow; u.uSince.value = since
      u.uOpen.value = soft(since / 2.6); u.uBow.value = soft((since - .5) / 8); u.uStars.value = .25 * clamp(m.air) * (1 - u.uOpen.value) + u.uOpen.value * .45 + .55 * soft((since - 3) / 7)
      // The eye: near the ground, slowly nearer; then up and back, fast at first and ever slower, and never quite still.
      u.uFront.value = free ? 190 + 92 * Math.max(0, since - 4) - 700 * (1 - soft((since - 2.5) / 3)) : -900
      const k = since * since / (since + .45), r = 1 - (1 - clamp(k / 7.6)) ** 4, up = 1 - (1 - clamp(since * since / (since + .8) / 10.5)) ** 3, drift = since * .9
      const x = mix(-9 + 1.2 * Math.sin(age * .11), 1 + drift * 1.1, r), y = mix(4.6 + .25 * Math.sin(age * .23), 112 + drift * .5, up), z = mix(8 - 20 * build - age * .05, mix(174, 146, wide) + drift * .8, r)
      eye.position.set(x, y, z); aim.set(mix(x + 1, x * .55 + 2, r), y + mix(-12.5, mix(-2, 4, wide), r) + 37 * Math.sin(Math.PI * r), z - 100); eye.lookAt(aim); sky.position.copy(eye.position); sky.updateMatrix()
    },
    resize: frame, dispose() { for (const x of made) x.dispose() }}
}
