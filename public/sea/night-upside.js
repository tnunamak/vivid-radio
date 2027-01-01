// Upside: a ballroom that turns over. In the quiet, a long dark hall and a
// floor of black lacquer; in the floor, a better hall than the real one —
// a hundred lit chandeliers where the real ceiling is empty, and somebody
// tiny in a white dress standing on the other side, foot to foot with
// nothing. In the breath one ring runs over the still surface. On the
// release the whole room rolls half a turn about the line of sight, drops
// hang in the air as we pass through the skin of the mirror, and we stand
// in the other hall: the chandeliers are trees of light growing up from
// the floor, swaying like weeds in a slow stream, and she walks away on
// the ceiling above us, leaving rings with each step. At rest the surface
// stills and our first hall is small and cold in it.
import {chandelierGeo, figureGeo, columnGeo, instanced, chandelierField, pointsGeo, scatter} from "./night-upside-geo.js"
import {FOG, CHAND_V, CHAND_F, COLUMN_V, COLUMN_F, POINT_V, POINT_F, FLOOR_V, FLOOR_F, CEIL_F, WALL_F, FAR_F, FIGURE_V, FIGURE_F} from "./night-upside-shaders.js"
export const about = {name: "upside", says: "the ballroom in the floor is lovelier than the real one, and then the room turns over and we stand in it"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const ease = x => { const k = sat(x); return k * k * (3 - 2 * k) }
const smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 900)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const u = {
    uTime: {value: 0}, uGlow: {value: .35}, uSway: {value: .12}, uKick: {value: 0},
    uLow: {value: 0}, uBuild: {value: 0}, uAfter: {value: 0}, uRest: {value: 0},
    uRingR: {value: 0}, uRingA: {value: 0}, uStep: {value: 0}, uDrops: {value: 0},
    uPixel: {value: Math.max(.6, height / 892)}, uFig: {value: new THREE.Vector3(0, 0, -55)},
    uSeed: {value: (seed % 997) * .013}
  }
  const resources = []
  // The room rolls about the line of sight: a pivot on that line, the hall
  // hung under it, so half a turn swaps floor and ceiling exactly.
  const pivot = new THREE.Group(); scene.add(pivot)
  const world = new THREE.Group(); pivot.add(world)
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: FOG + fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (geo, material, at = [0, 0, 0], order = 1) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.position.set(...at); mesh.renderOrder = order; mesh.frustumCulled = false
    world.add(mesh); resources.push(geo); return mesh
  }
  // Chandeliers: one shared geometry, instanced, hanging in the hall below
  // the mirror. Their crystals and candle flames are points on the same
  // centres, so the sway carries all three together.
  const field = chandelierField(THREE, random, detail)
  add(instanced(THREE, chandelierGeo(THREE), field.places, field.sizes, field.phases),
    mat(CHAND_V, CHAND_F))
  const points = (data, kind, order) => {
    const m = add(pointsGeo(THREE, data),
      mat(POINT_V, POINT_F, {uKind: {value: kind}},
        {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), [0, 0, 0], order)
    return m
  }
  points(field.crystal, 0, 4)
  points(field.flame, 1, 4)
  // Columns of both halls: the real ones rise to the empty ceiling, the
  // other hall's hang below the mirror, shorter in the glass.
  const colPlaces = [], colSizes = [], colPhases = []
  for (const x of [-15, 15]) for (let z = -6; z >= -198; z -= 12) {
    colPlaces.push(x, 0, z); colSizes.push(1); colPhases.push(0)
    colPlaces.push(x, -18, z - 6); colSizes.push(1); colPhases.push(0)
  }
  add(instanced(THREE, columnGeo(THREE), colPlaces, colSizes, colPhases), mat(COLUMN_V, COLUMN_F))
  // The mirror floor: black lacquer, mostly glass. Near us it is calm and
  // dark behind her; far off it thins and the other hall shows through.
  const floorGeo = new THREE.PlaneGeometry(46, 270); floorGeo.rotateX(-Math.PI / 2); floorGeo.translate(0, 0, -105)
  add(floorGeo, mat(FLOOR_V, FLOOR_F, {}, {transparent: true, depthWrite: false, side: THREE.DoubleSide}), [0, 0, 0], 3)
  // Ceilings: ours empty and dark above, theirs below the glass. After the
  // turn hers carries the rings of her steps.
  const ceilGeo = new THREE.PlaneGeometry(46, 270); ceilGeo.rotateX(Math.PI / 2); ceilGeo.translate(0, 18, -105)
  add(ceilGeo, mat(FLOOR_V, CEIL_F, {uMode: {value: 0}}, {side: THREE.DoubleSide}))
  const ceil2Geo = new THREE.PlaneGeometry(46, 270); ceil2Geo.rotateX(-Math.PI / 2); ceil2Geo.translate(0, -18, -105)
  add(ceil2Geo, mat(FLOOR_V, CEIL_F, {uMode: {value: 1}}, {side: THREE.DoubleSide}))
  // Side walls with arched windows: cold blue in the real hall, candle-warm
  // in the other. The far arch is the one cold light from beyond.
  for (const side of [-1, 1]) {
    const wallGeo = new THREE.PlaneGeometry(270, 18); wallGeo.rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2)
    add(wallGeo, mat(FLOOR_V, WALL_F, {uMode: {value: 0}}, {side: THREE.DoubleSide}), [side * 18, 9, -105])
    const wall2Geo = new THREE.PlaneGeometry(270, 18); wall2Geo.rotateY(side < 0 ? Math.PI / 2 : -Math.PI / 2)
    add(wall2Geo, mat(FLOOR_V, WALL_F, {uMode: {value: 1}}, {side: THREE.DoubleSide}), [side * 18, -9, -105])
  }
  add(new THREE.PlaneGeometry(46, 40), mat(FLOOR_V, FAR_F, {}, {side: THREE.DoubleSide}), [0, 0, -208])
  // Her: first seen small in the glass, upside down, foot to foot with
  // nothing. She keeps her bearing in the picture while the room turns
  // round her, and ends walking away on the ceiling.
  const figure = add(figureGeo(THREE), mat(FIGURE_V, FIGURE_F, {}, {side: THREE.DoubleSide}), [0, 0, -55], 2)
  figure.rotation.z = Math.PI; figure.scale.setScalar(1.35)
  // Drops that hang in the air while we pass through the skin, and the
  // slow dust of the hall.
  const dropGeo = scatter(THREE, random, Math.round(420 * detail), [-9, 9, -.5, 7, -34, 4], 3, 7)
  add(dropGeo, mat(POINT_V, POINT_F, {uKind: {value: 2}},
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), [0, 0, 0], 5)
  const dustGeo = scatter(THREE, random, Math.round(500 * detail), [-15, 15, -14, 15, -150, 0], 1.2, 2.6)
  add(dustGeo, mat(POINT_V, POINT_F, {uKind: {value: 3}},
    {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), [0, 0, 0], 4)

  let elapsed = 0, build = 0, glow = .35, sway = .12, kick = 0, rest = 0
  let turning = false, turnT = 0, turn = 0, rung = false, ringT = 1, stepPhase = 0, walk = 0
  const EMPTY = {}
  eye.position.set(0, 2.4, 16); eye.lookAt(0, .2, -60)
  return {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); elapsed += dt
    const m = music || EMPTY
    const after = sat(m.after), gather = sat(m.gather), hush = sat(m.hush)
    build += (sat(m.build) - build) * (1 - Math.exp(-dt * .8))
    kick = Math.max(kick * Math.exp(-dt * 5), sat(m.hitKick))
    // The breath: one ring runs over the still surface, once.
    if (gather > .3 && !rung && !turning) { rung = true; ringT = 0 }
    if (gather < .08) rung = false
    if (ringT < 1) ringT = Math.min(1, ringT + dt / 4.2)
    u.uRingR.value = 3 + ease(ringT) * 78
    u.uRingA.value = Math.sin(Math.PI * ringT) * (1 - turn) * .9
    // The release: the room turns over, three seconds, with great weight.
    if (!turning && (sat(m.release) > .12 || after > .35)) turning = true
    if (turning && turnT < 1) turnT = Math.min(1, turnT + dt / 3.1)
    turn = ease(turnT)
    pivot.rotation.z = Math.PI * turn
    u.uDrops.value = Math.sin(Math.PI * turn) * .95
    // Glow and sway: held back in the quiet, overwhelming after, still in
    // the breath, settling at rest but never out.
    const glowGoal = .32 + .38 * build + .75 * after - .18 * gather - .3 * rest
    glow += (Math.max(.22, glowGoal) - glow) * (1 - Math.exp(-dt * 1.1))
    const swayGoal = (.10 + .55 * after) * (1 - .85 * gather) * (1 - .55 * rest)
    sway += (swayGoal - sway) * (1 - Math.exp(-dt * .9))
    rest += (hush * turn - rest) * (1 - Math.exp(-dt * .7))
    u.uTime.value = elapsed; u.uGlow.value = glow; u.uSway.value = sway
    u.uKick.value = kick; u.uLow.value = sat(m.low); u.uBuild.value = build
    u.uAfter.value = after * turn; u.uRest.value = rest
    // She sinks through the glass as the room turns, keeping her bearing,
    // then walks away on the ceiling, a ring at each step.
    if (turn >= 1) { walk = Math.min(1, walk + dt / 26); stepPhase += dt * .55 * (1 - rest * .7) }
    const figZ = -55 - 34 * ease(walk) - 6 * turn
    const figY = -18 * turn + (turn >= 1 ? Math.abs(Math.sin(stepPhase * Math.PI)) * .07 : 0)
    figure.position.set(Math.sin(elapsed * .11) * 1.6 * turn, figY, figZ)
    figure.rotation.z = Math.PI * (1 - turn)
    figure.rotation.x = turn >= 1 ? Math.sin(stepPhase * Math.PI * 2) * .045 : 0
    u.uFig.value.set(figure.position.x, figY, figZ)
    u.uStep.value = stepPhase
    // Camera: low and far in the quiet, travelling in through the verse,
    // dipping to the skin as the room turns, then gliding among the trees
    // of light for the full song and settling at rest.
    const travel = 16 - 22 * ease(build) - 16 * turn - 14 * ease(walk)
    const dip = Math.sin(Math.PI * turn) * 1.9
    const camY = 2.4 + 1.5 * turn - dip + .5 * Math.sin(elapsed * .09)
    const camX = Math.sin(elapsed * .07) * (1.1 + 1.6 * turn)
    eye.position.set(camX, camY, travel)
    eye.lookAt(camX * .4, .2 + 5.4 * turn - dip * .5, travel - 80)
  }, resize(w, h) {
    eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix()
    u.uPixel.value = Math.max(.6, h / 892)
  }, dispose() { for (const r of resources) r.dispose() }}
}
