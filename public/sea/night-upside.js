// Upside: a ballroom that turns over. In the quiet the picture's upper
// half is a black mirror, and in it a lit hall hangs sharp but a little
// darker: an avenue of golden chandeliers where the real ceiling is
// empty, and somebody in white standing upside down in the glass, foot
// to foot with nothing. The near lacquer below is calm and dark. In the
// breath one ring runs over the still surface. On the release the room
// rolls half a turn about the line of sight over three seconds, slow at
// the start and heavy at the end; a thin skin of light runs down the
// mirror and a hundred round drops hang in the air as we pass through
// it, and then we stand in the other hall: the chandeliers are trees of
// light down a long avenue to a pale blue arch, swaying together like
// weeds in a stream, gold mirrored in the lacquer under them, and she
// walks on the ceiling above us, a great gold ring at each step.
import {chandelierGeo, figureGeo, columnGeo, instanced, chandelierField, pointsGeo, dropsGeo} from "./night-upside-geo.js"
import {FOG, CHAND_V, CHAND_F, COLUMN_V, COLUMN_F, POINT_V, POINT_F, PLANE_V, MIRROR_F, CEIL_F, WALL_F, FAR_F, FIGURE_V, FIGURE_F} from "./night-upside-shaders.js"
export const about = {name: "upside", says: "the ballroom in the mirror is lovelier than the real one, and then the room turns over and we stand in it"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0))
const ease = x => { const k = sat(x); return k * k * (3 - 2 * k) }
export function create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene()
  const eye = new THREE.PerspectiveCamera(55, width / Math.max(1, height), .1, 700)
  const detail = Math.max(.45, Math.min(1, quality?.detail ?? .7))
  const u = {
    uTime: {value: 0}, uGlow: {value: .34}, uSway: {value: .08}, uKick: {value: 0},
    uBuild: {value: 0}, uAfter: {value: 0}, uRest: {value: 0}, uTurn: {value: 0},
    uSkin: {value: 0}, uRingR: {value: 0}, uRingA: {value: 0}, uStep: {value: 0},
    uDrops: {value: 0}, uPixel: {value: Math.max(.6, height / 892)},
    uFig: {value: new THREE.Vector3(0, 0, -48)}, uSeed: {value: (seed % 997) * .013}
  }
  const resources = []
  const mat = (vs, fs, extra = {}, opts = {}) => {
    const m = new THREE.ShaderMaterial({uniforms: {...u, ...extra}, vertexShader: vs, fragmentShader: FOG + fs, toneMapped: false, ...opts})
    resources.push(m); return m
  }
  const add = (geo, material, at = [0, 0, 0], order = 1) => {
    const mesh = new THREE.Mesh(geo, material)
    mesh.position.set(...at); mesh.renderOrder = order; mesh.frustumCulled = false
    scene.add(mesh); resources.push(geo); return mesh
  }
  // The avenue: one chandelier, rich near us and plain far off, instanced
  // below the mirror. Crystals and flames are points on the same centres,
  // so the sway carries frame, strings and flames together.
  const field = chandelierField(random, detail)
  add(instanced(THREE, chandelierGeo(THREE, true), field.near.places, field.near.sizes, field.near.phases),
    mat(CHAND_V, CHAND_F))
  add(instanced(THREE, chandelierGeo(THREE, false), field.far.places, field.far.sizes, field.far.phases),
    mat(CHAND_V, CHAND_F))
  const points = (data, kind, order) => add(pointsGeo(THREE, data),
    mat(POINT_V, POINT_F, {uKind: {value: kind}},
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), [0, 0, 0], order)
  points(field.crystal, 0, 4)
  points(field.flame, 1, 4)
  // Columns in both halls, dark stone with one gold ring.
  const colPlaces = [], colSizes = [], colPhases = []
  for (const x of [-13.5, 13.5]) for (let z = -30; z >= -186; z -= 26) {
    colPlaces.push(x, 0, z); colSizes.push(1); colPhases.push(0)
    colPlaces.push(x, -16, z - 13); colSizes.push(1); colPhases.push(0)
  }
  add(instanced(THREE, columnGeo(THREE), colPlaces, colSizes, colPhases), mat(COLUMN_V, COLUMN_F))
  // Solid architecture, every face turned to the room it bounds: the
  // empty ceiling above, the other hall's floor below, dark walls with
  // recessed arches, and the far end with its one cold arch.
  const plane = (w, h, rx, ry, tx, ty, tz) => {
    const g = new THREE.PlaneGeometry(w, h)
    if (rx) g.rotateX(rx)
    if (ry) g.rotateY(ry)
    g.translate(tx, ty, tz); return g
  }
  add(plane(34, 240, Math.PI / 2, 0, 0, 16, -95), mat(PLANE_V, CEIL_F, {uMode: {value: 0}}))
  add(plane(34, 240, -Math.PI / 2, 0, 0, -16, -95), mat(PLANE_V, CEIL_F, {uMode: {value: 1}}))
  for (const side of [-1, 1]) {
    const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2
    add(plane(240, 16, 0, ry, side * 17, 8, -95), mat(PLANE_V, WALL_F, {uMode: {value: 0}}))
    add(plane(240, 16, 0, ry, side * 17, -8, -95), mat(PLANE_V, WALL_F, {uMode: {value: 1}}))
  }
  add(plane(34, 32, 0, 0, 0, 0, -215), mat(PLANE_V, FAR_F))
  // The mirror itself, one skin seen from above and one from below, so
  // no back face is ever drawn. Black lacquer, mostly glass.
  const mirrorOpts = {transparent: true, depthWrite: false}
  add(plane(34, 240, -Math.PI / 2, 0, 0, 0, -95), mat(PLANE_V, MIRROR_F, {}, mirrorOpts), [0, 0, 0], 3)
  add(plane(34, 240, Math.PI / 2, 0, 0, -.03, -95), mat(PLANE_V, MIRROR_F, {}, mirrorOpts), [0, 0, 0], 3)
  // Her: small and clear in the glass from the first second, upside
  // down; she sinks through as the room turns and ends walking away on
  // the ceiling, in the middle of the upper half.
  const figure = add(figureGeo(THREE), mat(FIGURE_V, FIGURE_F), [0, 0, -48], 2)
  figure.rotation.z = Math.PI; figure.scale.setScalar(2.65)
  // A hundred round drops that hang in the air while we pass through.
  add(dropsGeo(THREE, random, Math.round(110 * detail)),
    mat(POINT_V, POINT_F, {uKind: {value: 2}},
      {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), [0, 0, 0], 5)

  let elapsed = 0, build = 0, glow = .34, sway = .08, kick = 0, rest = 0
  let turning = false, turnT = 0, turn = 0, rung = false, ringT = 1, stepPhase = 0, walk = 0
  const EMPTY = {}, target = new THREE.Vector3()
  eye.position.set(0, 3.1, 15); eye.lookAt(0, -10.5, -70)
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
    u.uRingR.value = 3 + ease(ringT) * 62
    u.uRingA.value = Math.sin(Math.PI * ringT) * (1 - turn) * .85
    // The release: the room rolls half a turn about the line of sight,
    // three seconds, slow at the start and heavy at the end. The great
    // picture is complete as the turn completes.
    if (!turning && (sat(m.release) > .12 || after > .35)) turning = true
    if (turning && turnT < 1) turnT = Math.min(1, turnT + dt / 3)
    turn = ease(turnT)
    u.uTurn.value = turn; u.uSkin.value = turnT
    u.uDrops.value = Math.sin(Math.PI * turn)
    // Glow and sway: held back and still in the quiet, overwhelming
    // after, stilled in the breath, settling at rest but never out.
    rest += (hush * turn - rest) * (1 - Math.exp(-dt * .7))
    const glowGoal = .34 + .26 * build + .62 * after - .12 * gather - .34 * rest
    glow += (Math.max(.24, glowGoal) - glow) * (1 - Math.exp(-dt * 1.15))
    const swayGoal = (.07 + .85 * after) * (1 - .88 * gather) * (1 - .55 * rest)
    sway += (swayGoal - sway) * (1 - Math.exp(-dt * .9))
    u.uTime.value = elapsed; u.uGlow.value = glow; u.uSway.value = sway
    u.uKick.value = kick; u.uBuild.value = build
    u.uAfter.value = after * turn; u.uRest.value = rest
    // She sinks through the glass as the room turns, receding, then
    // walks away on the ceiling, a ring spreading at each step.
    if (turn >= 1) { walk = Math.min(1, walk + dt / 30); stepPhase += dt * .5 * (1 - rest * .65) }
    const figZ = -48 - 30 * turn - 18 * ease(walk)
    const bob = turn >= 1 ? Math.abs(Math.sin(stepPhase * Math.PI)) * .07 : 0
    const figY = -16 * turn + bob
    figure.position.set(Math.sin(elapsed * .10) * 1.4 * turn, figY, figZ)
    figure.rotation.z = Math.PI * (1 + turn)
    figure.rotation.x = turn >= 1 ? Math.sin(stepPhase * Math.PI * 2) * .04 : 0
    u.uFig.value.set(figure.position.x, figY, figZ)
    u.uStep.value = stepPhase
    // Camera: low over the lacquer in the quiet, the mirror and its lit
    // hall in the upper half, travelling in through the verse; then the
    // roll itself, eye crossing the skin as the room turns round the
    // line of sight; then gliding down the avenue of light trees for
    // the full song, still moving, and settling at rest.
    const eyeZ = 15 - 13 * ease(build) - 10 * turn - 13 * ease(walk)
    const eyeY = (3.1 - .5 * build) * Math.cos(Math.PI * turn) - .7 * turn * turn
    const eyeX = Math.sin(elapsed * .07) * (.8 + 1.3 * turn)
    eye.position.set(eyeX, eyeY, eyeZ)
    eye.up.set(-Math.sin(Math.PI * turn), Math.cos(Math.PI * turn), 0)
    target.set(eyeX * .35, -10.5 + 4 * turn, eyeZ - 85)
    eye.lookAt(target)
  }, resize(w, h) {
    eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix()
    u.uPixel.value = Math.max(.6, h / 892)
  }, dispose() { for (const r of resources) r.dispose() }}
}
