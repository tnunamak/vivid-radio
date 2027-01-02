// A wooded island hangs in the dark water, a village on its hill, and before it stands a natural arch of rock with a lantern in it. She swims in by the arch, and a quiet
// evening street goes up between lit houses to a small church; the ground under it rises and falls a little, as if it breathed. On the release the lens slides along
// the slope to what was a fold in the rock, and the fold opens: an old, kind eye, as large as a house, with the whole sunset in it, finds us. The arch was the giant's own
// tail, laid round it in sleep. It stretches, spreads two pairs of wings that the sun shines through, and hangs there with its village on its back as long as she stays.
// Then the sea comes back round it, and it looks after her. The shape, asleep and awake, is in night-leviathan-body.js, the light in -skin.js and -air.js.
// The being is built 169 long, head at -x, the side we see at +z; S makes metres of the sea out of that.
import {EYE_X, EYE_Y, RING, bake, bodyGeometry, grid, ground, houses, many, pathZ, skin, treePicture, underAt, widthAt, woods} from "./night-leviathan-body.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import * as K from "./night-leviathan-skin.js"
import {PUFF_FRAG, PUFF_VERT, SKY_FRAG, SKY_VERT, bakeMaterial} from "./night-leviathan-air.js"
import {createClock} from "./night-clock.js"
export const about = {name: "leviathan", says: "the wooded island in the dusk is alive: it opens an old kind eye, then spreads its wings and carries its lit windows away"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const S = .42, GATE = [RING.x * S, RING.y * S, RING.z * S] // metres of the sea: the middle of the ring
const SHUT = [-21, -14, -9, 29, 14, 18], WIDE = [-25, -17, -43, 61, 43, 43], MIDDLE = [3, 4, 0], AWAY = 92 // what is seen from outside: asleep, and awake with its wings spread; what the lens looks at as she leaves, and from how far
// Plain arithmetic for all shaders: a power of a negative number, or a step from high to low, is left open by the language, and real chips answer with nothing at all.
const SUMS = "float sq(float x){return x*x;}float six(float x){x*=x;return x*x*x;}float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n"
export function* create({THREE, renderer, quality, random, seed, width, height, kept}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(48, width / Math.max(1, height), .2, 4000), being = new THREE.Group(), whole = new THREE.Group(), detail = sat(quality?.detail ?? .7)
  being.rotation.order = "YXZ"; whole.scale.setScalar(S); whole.add(being); scene.add(whole) // one scale round the whole of it
  const by = V3(0, 1, 2), her = createHer(THREE, {by, reach: 6})
  const plane = () => new THREE.PlaneGeometry(2, 2), pictures = [], stamp = bakeMaterial(THREE, seed); for (const k of [0, 1, 2]) { stamp.uniforms.uKind.value = k; pictures.push(yield* bake(THREE, renderer, plane(), stamp, 512, 512, true, kept)) } const trees = yield* treePicture(THREE, renderer, random, kept, stamp); stamp.dispose(); const E = V3(EYE_X, EYE_Y, skin(EYE_X, Math.asin(EYE_Y / 8.2))[2])
  const v = value => ({value}), u = {uT: v(0), uBreath: v(0), uSwim: v(0), uPhase: v(0), uFly: v(0), uWind: v(0), uDrift: v(seed % 83 * .037), uTurn: v(new THREE.Matrix3()), uRock: v(pictures[0].texture), uStones: v(pictures[1].texture), uCloud: v(pictures[2].texture), uTrees: v(trees.texture), uBeat: v(0), uLit: v(1), uOpen: v(0), uPupil: v(.5), uGaze: v(new THREE.Vector2()), uE: v(E), uCam: v(V3()), uFold: v(0), uFlap: v(0), uGlow: v(1), uLamp: v(V3()), uUp: v(V3(0, 1, 0)), uFall: v(-1), uSleep: v(1), uOpenSky: v(1), uFar: v(0), ...her.u}
  const made = [], add = (geometry, vertexShader, fragmentShader, order, {more = {}, parent = being, ...extra} = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...u, ...more}, vertexShader: SUMS + vertexShader, fragmentShader: SUMS + fragmentShader, toneMapped: false, ...extra})); m.frustumCulled = false; m.renderOrder = order; parent.add(m); made.push(m); return m }
  const veil = {transparent: true, depthWrite: false}, both = {side: THREE.DoubleSide}, unit = () => { const g = new THREE.PlaneGeometry(1, 1); g.translate(.5, .5, 0); return g }, free = {parent: scene}
  const between = (a, b) => a + (b - a) * random()
  const skyMesh = add(new THREE.SphereGeometry(1, 24, 16), SKY_VERT, SKY_FRAG, 5, {...free, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})
  yield "sky"; const skins = yield* bodyGeometry(THREE, detail); add(skins.rest, K.BODY_VERT, K.BODY_FRAG, 0); add(skins.face, K.BODY_VERT, K.FACE_FRAG, 0)
  const wing = (side, pair, order) => add(grid(THREE, 22, 40), K.WING_VERT, K.WING_FRAG, order, {...both, transparent: true, more: {uSide: v(side), uPair: v(pair)}})
  const wings4 = [wing(-1, 0, 7), wing(-1, 1, 8)]
  yield "wings"; const village = yield* houses(THREE); yield "houses"; add(village.geometry, K.HOUSE_VERT, K.HOUSE_FRAG, 1, {...both, transparent: true}) // nothing shines through it; so it can share a shader with the wings
  add(many(THREE, unit(), yield* woods(random, Math.round(190 + 130 * detail)), {aAt: 3, aTree: 3}), K.TREE_VERT, K.TREE_FRAG, 10, veil)
  // what hangs: roots, five falls of water, and smoke over the chimneys
  yield "trees"; const hang = []; for (let i = 0; i < 150; i++) { const x = between(-38, 72), z = between(-.8, .8) * widthAt(x), y = -underAt(x) * Math.sqrt(Math.max(.05, 1 - (z / widthAt(x)) ** 2)) * .86; hang.push([x, y, z, between(3, 15) * random() ** .6 * (x < -16 ? .45 : 1 - Math.max(0, x - 30) / 70), between(.06, .30), 0, random()]) }
  for (const [x, l] of [[14, 26], [33, 20]]) hang.push([x, -2.2, widthAt(x) * 1.02, l, between(.55, 1.15), 1, random()])
  for (const [x, y, z, s, id] of village.smoke) hang.push([x, y, z, 8.5 * s, .62 * s, 2, id * .17])
  add(many(THREE, grid(THREE, 14, 1), hang, {aAt: 3, aHang: 4}), K.HANG_VERT, K.HANG_FRAG, 11, {...veil, ...both})
  add(many(THREE, plane(), [...village.glow.map(g => [...g.slice(0, 6), g[6] * 1.9, g[7] * 1.25, g[8]]), [EYE_X, EYE_Y, E.z + .6, EYE_X, EYE_Y, E.z, 4.6, 9, 30], [0, 0, 0, 0, 0, 0, 1.5, 1.5, 99]], {aAt: 3, aFoot: 3, aGlow: 3}), K.GLOW_VERT, K.GLOW_FRAG, 14, {...veil, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}) // additive light adds to the colour, not to the alpha
  yield "falls"; const lashes = []; for (let i = 0; i < 46; i++) { const top = i < 25, n = top ? 25 : 21, at = mix(-3.45, 3.45, (top ? i : i - 25) / (n - 1)) + between(-.07, .07), row = [at, top ? between(.85, 1.55) : between(.45, 1.05), between(-.16, .16), top ? 1 : 0]; lashes.push([...row, 0, 0, 0, 0]); for (let k = 0; k < (top ? 3 : 4); k++) lashes.push([...row, between(.28, .78), (k % 2 ? 1 : -1) * between(.45, .85), between(.20, .42), random()]) }
  const lash = add(many(THREE, grid(THREE, 7, 1), lashes, {aLash: 4, aTwig: 4}), K.LASH_VERT, K.LASH_FRAG, 12, {...veil, ...both})
  const fall = add(many(THREE, plane(), Array.from({length: 84}, (_, i) => [between(-3.3, 3.3), between(0, 1.0) + (i % 5 === 0 ? 1.1 * random() : 0), random(), i % 3 ? 0 : 1]), {aDrop: 4}), K.DROP_VERT, K.DROP_FRAG, 13, veil)
  wings4.push(wing(1, 0, 15), wing(1, 1, 16))
  yield "lashes"; 
  const puffs = [[-120, -70, -260, 190, 60, .8], [150, -48, -230, 170, 52, .7], [-20, -120, -160, 210, 62, .4], [120, 86, -300, 150, 30, .9], [-130, 60, -340, 140, 26, 1], [-95, -96, 30, 120, 40, .18], [95, -110, 60, 130, 44, .15], [0, -150, 90, 150, 46, .05], [-70, -60, 190, 60, 20, .12], [80, -72, 210, 64, 20, .1]].map(([x, y, z, w, h, l]) => [x + between(-20, 20), y + between(-6, 6), z, w, h, random(), l]).sort((a, b) => a[2] - b[2])
  const puffMesh = add(many(THREE, plane(), puffs, {aAt: 3, aPuff: 4}), PUFF_VERT, PUFF_FRAG, 6, {...free, ...veil})
  // Three shaders for the houses, the wings and the seven small things of these: most phones stop for every one
  const of = (...texts) => made.map(m => m.material).filter(m => texts.some(f => m.fragmentShader === SUMS + f)); yield "small things"; yield* sharing(of(K.GLOW_FRAG, K.DROP_FRAG, PUFF_FRAG)); yield "small things"; const soft3 = of(K.HANG_FRAG, K.LASH_FRAG, K.TREE_FRAG), firm = of(K.WING_FRAG, K.HOUSE_FRAG); yield* sharing(soft3, THREE.DoubleSide); yield "small things"; yield* sharing(firm); K.finish(soft3, "vertexShader"); K.finish(firm, "vertexShader", "fragmentShader"); yield "small things"
  // the way we go: in by the arch, along the path to the village, down to the eye when it opens, then back and up until the whole creature stands in the picture.
  // It holds there, living slowly, however long she stays; only when she leaves (see called with own < 1 after the release) does it settle, wings half spread.
  const at = V3(), to = V3(), eyeNow = V3(), dir = V3(), side = V3(), tmp = V3(), inverse = new THREE.Matrix4(), LEFT = {release: 0, after: 1, build: 0}, of3 = ([x, y, z]) => V3(x, y, z).multiplyScalar(S)
  // in the being's own measure: through the ring and up the street; on the release between ring and slope along its side to the eye; then far back
  const WAY = new THREE.CatmullRomCurve3([[.3, 11.4, 30], [-6, 11.6, 26.5], [-14, 10.4, 26], [-26, 7, 29], [-36, 5, 28], [-39, 4.7, 25.6]].map(of3), false, "centripetal"), STREET_TO = of3([.1, 16.6, 13]), BACK = of3([-170, 54, 210]), BACK_TO = of3([10, -12, 0])
  const near = () => 1 - .25 * ease(.5, 1.4, eye.aspect) // a wide picture has room for the whole of it from nearer by
  let clock = 0, k = 0, age = -1, was = false, beat = 0, breath = 0, flap = 0, swim = 0, walk = 3, way = 1, low = 0, tide = 0, calm = 0, gone = -1 /* seconds since she left */, past = 1, leaving = false, ready = false
  const song = createClock()
  const M3 = u.uTurn.value
  // As a place in the sea: from afar the sleeping island, its arch and lantern and a few lit windows; no sky and no cloud banks until she is in by the gate.
  const site = {gate: GATE.slice(), box: SHUT.slice(), stay: false, glow: .08,
    see(e, own, open, she) {
      if (!ready) return
      const out = age >= 0 && own < .999; if (out && !leaving) { leaving = true; gone = 0 }
      if (out) { // the sea's lens goes aside with her: for a while the whole giant is kept before it, and then it lets it go
        const hold = ease(0, 4.5, gone) * (1 - ease(7.8, 11.2, gone)), f = near(); e.getWorldDirection(tmp); dir.set(0, 1, 0).applyQuaternion(e.quaternion); side.set(1, 0, 0).applyQuaternion(e.quaternion)
        if (gone < 7.8) past = to.set(...MIDDLE).sub(e.position).dot(side) > 0 ? -1 : 1 // it goes out of the picture on the side on which she leaves it
        tmp.multiplyScalar(-AWAY * f).addScaledVector(dir, -11 * f).add(to.set(...MIDDLE)).sub(e.position).multiplyScalar(hold).addScaledVector(side, past * 75 * ease(8.2, 12.6, gone)); e.position.add(tmp); e.updateMatrixWorld(); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - tmp.getComponent(i % 3)
        if (she) { she.x += tmp.x; she.y += tmp.y; she.z += tmp.z } }
      u.uOpenSky.value = open; u.uFar.value = (1 - own) * (age < 0 ? ease(16, 80, e.position.distanceTo(tmp.set(...GATE))) : .8); u.uLit.value = 1 + .35 * (1 - own) + 1.1 * u.uFar.value
      skyMesh.visible = puffMesh.visible = open > .01;
      lash.visible = own > .5 && at.distanceTo(eyeNow) < 30; fall.visible = own > .5 && age >= 0 && age < 4.5
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(c.w, .05) * mix(6, her.reach, own)) ** 2 } }
  const step = ({dt, music: m, her: h}) => {
    dt = Math.max(0, Math.min(.05, dt || 0)); clock += dt
    const go = (m.release || 0) > .15 || (m.after || 0) > .5; if (go && !was && age < 0) age = 0; was = go
    if (age >= 0) { age = song.step(age, dt, leaving ? LEFT : m); if (age === 0 && song.back && !leaving) age = -1 } // the song taken back: the eye closes again, unless she has already left it open
    if (age < 0) { leaving = false; gone = -1 }
    if (gone >= 0) gone += dt
    // near, by what the music draws together; a release that comes unannounced still finds the eye
    const want = age >= 0 ? 1 : sat(.60 * sat(m.build) + .46 * sat(m.gather)); k += (want - k) * (1 - Math.exp(-dt * (age >= 0 ? 4 : 2.6)))
    low += (sat(m.low) - low) * (1 - Math.exp(-dt * 2)); beat = Math.max(sat(m.hitKick), beat * Math.exp(-dt * 3.5)); calm += ((age > 9 ? sat(1 - (m.after || 0)) : 0) - calm) * (1 - Math.exp(-dt * .5))
    tide += dt * mix(1.05, .8, k); breath = Math.sin(tide); u.uBreath.value = breath * mix(.5, 1.25, k)
    const open = age < 0 ? 0 : ease(1.3, 3.35, age), back = age < 0 ? 0 : soft(3.7, 9.6, age), wings = age < 0 ? 0 : ease(4.6, 8.4, age), fly = (age < 0 ? 0 : ease(5.5, 11, age))
    const asleep = age < 0 ? 1 : 1 - soft(1.0, 4.4, age); u.uSleep.value = asleep
    flap += dt * wings * (.62 + .25 * low) * (1 - .25 * calm); swim += dt * (.3 + .6 * fly)
    u.uT.value = clock; u.uDrift.value += dt * (.0035 + .012 * fly); u.uSwim.value = mix(.06, .62, fly); u.uPhase.value = swim; u.uFly.value = fly; u.uWind.value = fly; u.uBeat.value = beat
    u.uFold.value = wings; for (const w of wings4) w.visible = wings > 0; u.uFlap.value = .55 + flap; u.uOpen.value = open; u.uFall.value = age;
    walk += dt * .55 * way; if (walk > 36 || walk < -21) way = -way; const wx = Math.max(-21, Math.min(36, walk)), wz = pathZ(wx); u.uLamp.value.set(wx, ground(wx, wz) + .75, wz)
    // the being itself: it lifts and turns a little as the wings spread, and settles back where it stood when she leaves. It never sails off by the clock.
    being.rotation.set(.10 * fly, .26 * fly, .05 * fly + .012 * Math.sin(clock * .31) * (1 - asleep)); being.position.set(0, 5 * fly + .9 * Math.sin(tide * .5) * (1 - k), 0)
    whole.updateMatrixWorld(); M3.setFromMatrix4(being.matrixWorld); u.uUp.value.set(0, 1, 0).applyMatrix3(M3)
    eyeNow.copy(E).applyMatrix4(being.matrixWorld)
    // the eye of the picture: behind the arch, looking up the path; as the music gathers it slides to the flank where the lid is; on the release the lid lifts
    // before it, and then it draws back and up, and the whole creature, wings spread and windows lit, stands in the upper picture over her. There it stays.
    const find = age < 0 ? 0 : soft(-.15, 2.7, age), look = age < 0 ? 0 : soft(0, 2.3, age)
    WAY.getPointAt(find, at); at.lerp(tmp.copy(BACK).sub(BACK_TO).multiplyScalar(near()).add(BACK_TO), back); at.z -= .5 * k * (1 - find)
    at.x += .10 * Math.sin(clock * .23) + back * 2.2 * Math.sin(clock * .045); at.y += .07 * Math.sin(clock * .31) + back * .8 * Math.sin(clock * .06 + 1)
    to.copy(STREET_TO).lerp(eyeNow, look * .94).lerp(BACK_TO, back)
    const fov = mix(mix(60, 48, find), 52, back); if (Math.abs(fov - eye.fov) > 1e-4) { eye.fov = fov; eye.updateProjectionMatrix() }
    eye.position.copy(at); eye.lookAt(to); eye.updateMatrixWorld()
    by.copy(at).lerp(to, .45); her.reach = mix(6, 9, back); her.step(h, eye, dt)
    // the eye: it looks up into the air, finds us, and its pupil narrows
    const cam = u.uCam.value.copy(at).applyMatrix4(inverse.copy(being.matrixWorld).invert()).sub(E), find2 = ease(1.35, 2.15, age), gx = cam.x / cam.z, gy = cam.y / cam.z
    u.uGaze.value.set(mix(-.16, Math.max(-.35, Math.min(.35, gx * .8)) + .012 * Math.sin(clock * 1.7), find2), mix(.30, Math.max(-.3, Math.min(.3, gy * .8)) - .07 + .010 * Math.sin(clock * 1.3 + 1), find2)); u.uPupil.value = .60 - .13 * ease(2.0, 3.2, age) + .012 * beat
    if (gone < 0) for (let i = 0; i < 6; i++) site.box[i] = mix(SHUT[i], WIDE[i], ease(0, .5, wings))
    ready = true; site.see(eye, 1, 1) // see() is not called while she is inside: step sets what the picture inside needs
  }
  step({dt: 0, music: {}})
  return {scene, eye, step, place: site, resize(w, h) { eye.aspect = Math.max(1, w) / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const m of made) { m.geometry.dispose(); m.material.dispose() } for (const t of [...pictures, trees]) t.dispose(); scene.clear() }}
}
