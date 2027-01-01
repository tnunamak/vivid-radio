// A long wooded island with a few lit windows floats in a rose and violet dusk, with cloud above it and below it. We drift to it, along its village, down its cliff.
// The cliff breathes. On the release its lid lifts: an old, kind eye, as high as a house, with the whole sunset in it, finds us. Then the eye draws back, and the hill
// spreads two pairs of wings the sun shines through, and carries its woods and lamps away. The shape is in night-leviathan-body.js, the light in -skin.js and -air.js.
import {EYE_X, EYE_Y, bake, bodyGeometry, grid, ground, houses, many, pathZ, skin, treePicture, underAt, widthAt, woods} from "./night-leviathan-body.js"
import {sharing} from "./night-join.js"
import * as K from "./night-leviathan-skin.js"
import {MIST_FRAG, MIST_VERT, PUFF_FRAG, PUFF_VERT, SKY_FRAG, SKY_VERT, bakeMaterial} from "./night-leviathan-air.js"
import {createClock} from "./night-clock.js"
export const about = {name: "leviathan", says: "the wooded island in the dusk is alive: it opens an old kind eye, then spreads its wings and carries its lit windows away"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
const TAN = Math.tan(24 * Math.PI / 180)
// Plain arithmetic for all shaders: a power of a negative number, or a step from high to low, is left open by the language, and real chips answer with nothing at all.
const SUMS = "float sq(float x){return x*x;}float six(float x){x*=x;return x*x*x;}float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n"
export function* create({THREE, renderer, quality, random, seed, width, height, kept}) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(48, width / Math.max(1, height), .5, 4000), being = new THREE.Group(), detail = sat(quality?.detail ?? .7)
  being.rotation.order = "YXZ"; scene.add(being)
  const plane = () => new THREE.PlaneGeometry(2, 2), pictures = [], stamp = bakeMaterial(THREE, seed); for (const k of [0, 1, 2]) { stamp.uniforms.uKind.value = k; pictures.push(yield* bake(THREE, renderer, plane(), stamp, 512, 512, true, kept)) } stamp.dispose(); const trees = yield* treePicture(THREE, renderer, random, kept), E = V3(EYE_X, EYE_Y, skin(EYE_X, Math.asin(EYE_Y / 8.2))[2])
  const v = value => ({value}), u = {uT: v(0), uBreath: v(0), uSwim: v(0), uPhase: v(0), uFly: v(0), uWind: v(0), uDrift: v(seed % 83 * .037), uTurn: v(new THREE.Matrix3()), uRock: v(pictures[0].texture), uStones: v(pictures[1].texture), uCloud: v(pictures[2].texture), uTrees: v(trees.texture), uBeat: v(0), uMist: v(0), uOpen: v(0), uPupil: v(.5), uGaze: v(new THREE.Vector2()), uE: v(E), uCam: v(V3()), uFold: v(0), uFlap: v(0), uGlow: v(1), uLamp: v(V3()), uUp: v(V3(0, 1, 0)), uFall: v(-1), uPour: v(0)}
  const made = [], add = (geometry, vertexShader, fragmentShader, order, {more = {}, parent = being, ...extra} = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({uniforms: {...u, ...more}, vertexShader: SUMS + vertexShader, fragmentShader: SUMS + fragmentShader, toneMapped: false, ...extra})); m.frustumCulled = false; m.renderOrder = order; parent.add(m); made.push(m); return m }
  const veil = {transparent: true, depthWrite: false}, both = {side: THREE.DoubleSide}, unit = () => { const g = new THREE.PlaneGeometry(1, 1); g.translate(.5, .5, 0); return g }, free = {parent: scene}
  const between = (a, b) => a + (b - a) * random()
  add(new THREE.SphereGeometry(1, 24, 16), SKY_VERT, SKY_FRAG, 5, {...free, side: THREE.BackSide, depthWrite: false})
  yield "sky"; add(yield* bodyGeometry(THREE, detail), K.BODY_VERT, K.BODY_FRAG, 0)
  const wing = (side, pair, order) => add(grid(THREE, 22, 40), K.WING_VERT, K.WING_FRAG, order, {...both, transparent: true, more: {uSide: v(side), uPair: v(pair)}})
  wing(-1, 0, 7); wing(-1, 1, 8)
  yield "wings"; const village = houses(THREE); yield "houses"; add(village.geometry, K.HOUSE_VERT, K.HOUSE_FRAG, 1, {...both, transparent: true}) // nothing shines through it; so it can share a shader with the wings
  add(many(THREE, unit(), yield* woods(random, Math.round(190 + 130 * detail)), {aAt: 3, aTree: 3}), K.TREE_VERT, K.TREE_FRAG, 10, veil)
  // what hangs: roots, five falls of water, and smoke over the chimneys
  yield "trees"; const hang = []; for (let i = 0; i < 150; i++) { const x = between(-38, 72), z = between(-.8, .8) * widthAt(x), y = -underAt(x) * Math.sqrt(Math.max(.05, 1 - (z / widthAt(x)) ** 2)) * .86; hang.push([x, y, z, between(3, 15) * random() ** .6 * (x < -16 ? .45 : 1 - Math.max(0, x - 30) / 70), between(.06, .30), 0, random()]) }
  for (const [x, l] of [[-12.5, 25], [3, 34], [6.2, 22], [27, 29], [45, 20]]) hang.push([x, -2.2, widthAt(x) * 1.02, l, between(.55, 1.15), 1, random()])
  for (const [x, y, z, s, id] of village.smoke) hang.push([x, y, z, 8.5 * s, .62 * s, 2, id * .17])
  add(many(THREE, grid(THREE, 14, 1), hang, {aAt: 3, aHang: 4}), K.HANG_VERT, K.HANG_FRAG, 11, {...veil, ...both})
  add(many(THREE, plane(), [...village.glow.map(g => [g[0], g[1], g[2], g[3] * 1.9, g[4] * 1.25, g[5]]), [0, 0, 0, 1.5, 1.5, 9]], {aAt: 3, aGlow: 3}), K.GLOW_VERT, K.GLOW_FRAG, 14, {...veil, blending: THREE.AdditiveBlending})
  yield "falls"; const lashes = []; for (let i = 0; i < 46; i++) { const top = i < 25, n = top ? 25 : 21, at = mix(-3.45, 3.45, (top ? i : i - 25) / (n - 1)) + between(-.07, .07), row = [at, top ? between(.85, 1.55) : between(.45, 1.05), between(-.16, .16), top ? 1 : 0]; lashes.push([...row, 0, 0, 0, 0]); for (let k = 0; k < (top ? 3 : 4); k++) lashes.push([...row, between(.28, .78), (k % 2 ? 1 : -1) * between(.45, .85), between(.20, .42), random()]) }
  const lash = add(many(THREE, grid(THREE, 7, 1), lashes, {aLash: 4, aTwig: 4}), K.LASH_VERT, K.LASH_FRAG, 12, {...veil, ...both})
  const fall = add(many(THREE, plane(), Array.from({length: 84}, (_, i) => [between(-3.3, 3.3), between(0, 1.0) + (i % 5 === 0 ? 1.1 * random() : 0), random(), i % 3 ? 0 : 1]), {aDrop: 4}), K.DROP_VERT, K.DROP_FRAG, 13, veil)
  wing(1, 0, 15); wing(1, 1, 16)
  yield "lashes"; const mist = []; for (let i = 0; i < 18; i++) { const x = between(-22, 66); mist.push([x, -underAt(x) - between(-1, 7), between(-6, 12), between(9, 20), 0, random(), 0]) } for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, k = random(); mist.push([mix(24, 30, k), -2, s * mix(16, 62, k), between(6, 13), 0, random(), 1]) }
  add(many(THREE, plane(), mist, {aAt: 3, aMist: 4}), MIST_VERT, MIST_FRAG, 17, veil)
  const puffs = [[-120, -70, -260, 190, 60, .8], [150, -48, -230, 170, 52, .7], [-20, -120, -160, 210, 62, .4], [120, 86, -300, 150, 30, .9], [-130, 60, -340, 140, 26, 1], [-95, -96, 30, 120, 40, .18], [95, -110, 60, 130, 44, .15], [0, -150, 90, 150, 46, .05], [-70, -60, 190, 60, 20, .12], [80, -72, 210, 64, 20, .1]].map(([x, y, z, w, h, l]) => [x + between(-20, 20), y + between(-6, 6), z, w, h, random(), l]).sort((a, b) => a[2] - b[2])
  add(many(THREE, plane(), puffs, {aAt: 3, aPuff: 4}), PUFF_VERT, PUFF_FRAG, 6, {...free, ...veil})
  // Three shaders for the houses, the wings and the seven small things of these: most phones stop for every one
  const of = (...texts) => made.map(m => m.material).filter(m => texts.some(f => m.fragmentShader === SUMS + f)); yield "small things"; yield* sharing(of(K.GLOW_FRAG, K.DROP_FRAG, MIST_FRAG, PUFF_FRAG)); yield "small things"; yield* sharing(of(K.HANG_FRAG, K.LASH_FRAG, K.TREE_FRAG), THREE.DoubleSide); yield "small things"; yield* sharing(of(K.WING_FRAG, K.HOUSE_FRAG)); yield "small things"
  // the way we go
  const at = V3(), to = V3(), eyeNow = V3(), body = V3(), dir = V3(), tmp = V3(), inverse = new THREE.Matrix4(), MIDDLE = V3(20, 1, 0), HOME = V3(-12, 4.5, 5)
  let clock = 0, k = 0, drift = 0, age = -1, was = false, beat = 0, breath = 0, flap = 0, swim = 0, walk = 3, way = 1, low = 0, wide = 1, tide = 0, calm = 0
  const song = createClock()
  const shape = () => { const a = eye.aspect; wide = Math.max(.50, Math.min(1.15, .462 / a)) }; shape()
  const M3 = u.uTurn.value
  const step = ({dt, music: m}) => {
    dt = Math.max(0, Math.min(.05, dt || 0)); clock += dt
    const go = (m.release || 0) > .15 || (m.after || 0) > .5; if (go && !was && age < 0) age = 0; was = go
    if (age >= 0) age = song.step(age, dt, m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
    // near, by what the music draws together; a release that comes unannounced still finds the eye
    const want = age >= 0 ? 1 : sat(.60 * sat(m.build) + .46 * sat(m.gather)); k += (want - k) * (1 - Math.exp(-dt * (age >= 0 ? 4 : 2.6)))
    drift = Math.min(1, drift + dt * (.012 + .016 * sat(m.level))); low += (sat(m.low) - low) * (1 - Math.exp(-dt * 2)); beat = Math.max(sat(m.hitKick), beat * Math.exp(-dt * 3.5)); calm += ((age > 9 ? sat(1 - (m.after || 0)) : 0) - calm) * (1 - Math.exp(-dt * .5))
    tide += dt * mix(1.05, .8, k); breath = Math.sin(tide); u.uBreath.value = breath * mix(.5, 1.25, k)
    const open = age < 0 ? 0 : ease(.05, 2.0, age), back = age < 0 ? 0 : soft(3.7, 9.6, age), wings = age < 0 ? 0 : ease(4.6, 8.4, age), fly = age < 0 ? 0 : ease(5.5, 11, age), gone = Math.max(0, age - 9.5)
    flap += dt * wings * (.62 + .25 * low) * (1 - .25 * calm); swim += dt * (.3 + .6 * fly)
    u.uT.value = clock; u.uDrift.value += dt * (.0035 + .012 * fly); u.uSwim.value = mix(.06, .62, fly); u.uPhase.value = swim; u.uFly.value = fly; u.uWind.value = fly; u.uBeat.value = beat; u.uFold.value = wings; u.uFlap.value = .55 + flap; u.uOpen.value = open; u.uFall.value = age; u.uPour.value = ease(7, 10, age) * (age < 0 ? 0 : 1); u.uMist.value = ease(.72, 1, k) * (1 - ease(.1, .5, back))
    walk += dt * .55 * way; if (walk > 36 || walk < -21) way = -way; const wx = Math.max(-21, Math.min(36, walk)), wz = pathZ(wx); u.uLamp.value.set(wx, ground(wx, wz) + .75, wz)
    // the being itself
    being.rotation.set(.27 * fly, -.50 * fly - .6 * ease(9, 17, age), .05 * fly + .012 * Math.sin(clock * .31)); being.position.set(-gone * 3.2 - 6 * fly, .9 * Math.sin(tide * .5) * (1 - k) + 6 * fly + 1.0 * gone, -gone * 11)
    being.updateMatrixWorld(); M3.setFromMatrix4(being.matrixWorld); u.uUp.value.set(0, 1, 0).applyMatrix3(M3)
    eyeNow.copy(E).applyMatrix4(being.matrixWorld)
    // from far to the village, from the village down the cliff, and out again in one line
    const d0 = mix(640, 400, drift) * wide, dist = Math.exp(mix(mix(Math.log(d0), Math.log(13.2), k), Math.log((345 + 15 * gone) * wide), back)), v1 = ease(.02, .5, k), v2 = ease(.48, .94, k)
    body.set(27, 3, 0).applyMatrix4(being.matrixWorld)
    to.copy(MIDDLE).lerp(HOME, v1).lerp(eyeNow, v2); if (back > 0) { to.lerp(body, ease(.25, 1, back)) }
    dir.set(mix(mix(-.10, -.34, v1), 0, v2), mix(mix(.05, .17, v1), .02, v2), 1); dir.x = mix(dir.x, .02, back); dir.y = mix(dir.y, mix(.44, .10, soft(10.5, 17, age)), back); dir.normalize()
    const high = mix(mix(.19, .30, v1), .37, v2), lift = mix(high, .36, back)
    at.copy(to).addScaledVector(dir, dist); tmp.copy(to); tmp.y -= dist * TAN * lift
    at.x += .10 * Math.sin(clock * .23); at.y += .07 * Math.sin(clock * .31)
    eye.position.copy(at); eye.lookAt(tmp); eye.updateMatrixWorld()
    // the eye: it looks up into the air, finds us, and its pupil narrows
    const cam = u.uCam.value.copy(at).applyMatrix4(inverse.copy(being.matrixWorld).invert()).sub(E), find = ease(1.35, 2.15, age), gx = cam.x / cam.z, gy = cam.y / cam.z
    u.uGaze.value.set(mix(-.16, Math.max(-.35, Math.min(.35, gx * .8)) + .012 * Math.sin(clock * 1.7), find), mix(.30, Math.max(-.3, Math.min(.3, gy * .8)) - .07 + .010 * Math.sin(clock * 1.3 + 1), find)); u.uPupil.value = .60 - .13 * ease(2.0, 3.2, age) + .012 * beat
    lash.visible = dist < 90; fall.visible = age >= 0 && age < 4.5
  }
  step({dt: 0, music: {}})
  return {scene, eye, step, resize(w, h) { eye.aspect = Math.max(1, w) / Math.max(1, h); eye.updateProjectionMatrix(); shape() }, dispose() { for (const m of made) { m.geometry.dispose(); m.material.dispose() } for (const t of [...pictures, trees]) t.dispose(); scene.clear() }}
}
