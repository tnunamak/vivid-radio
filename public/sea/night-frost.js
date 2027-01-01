// Frost: night on a frozen lake. Deep under the black ice somebody seems to carry a lamp. It comes to us and goes out in the
// breath; on the release it is below us and gigantic, a long kind being of light with slow veils for fins. It swims away
// under the ice, head, body, tail, and we rise a little to see it whole. Its glow stands over it in the mist like an
// aurora and shows, for the first time, the mountains round the lake. When it goes down, one crack runs to the horizon.
//
// The ice is one plane. Its shader (night-frost-shaders.js) bends the sight down into it: cracks are standing sheets cut by
// that line, bubbles lie at four depths, the being at a fifth. What the ice mirrors is really there, upside down, below it.
// The music's values drive everything; the clocks are sums of dt.
import {LONG, path, WORLD_VERT, SKY_FRAG, MOUNTAIN_FRAG, LAND_FRAG, WINDOW_FRAG, ICE_FRAG, VEIL_VERT, VEIL_FRAG, GRAIN_VERT, GRAIN_FRAG} from "./night-frost-shaders.js"
import {createMountains, createCape} from "./night-frost-land.js"
import {createClock} from "./night-clock.js"
export const about = {name: "frost", says: "a kind being of light, long as a river, swims away under the frozen lake, and mountains appear"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .3, 2600), used = []
  const u = {uT: {value: 0}, uSeed: {value: Math.abs(seed | 0) % 89 * .137}, uHead: {value: -200}, uLight: {value: 0}, uFront: {value: 0}, uSink: {value: 0}, uLamp: {value: .6}, uLampAt: {value: new THREE.Vector3(6, 0, -95)},
    uReveal: {value: 0}, uVeil: {value: 0}, uKick: {value: 0}, uDusk: {value: 1}, uRun: {value: 0}, uRunGlow: {value: 0}, uGoes: {value: new THREE.Vector2()}, uFoot: {value: new THREE.Vector3(60, 4, -380)}, uPx: {value: height}}
  // a field of chance numbers, read smoothly: one look instead of four sums in every noise of the shaders
  const dots = new Uint16Array(65536); for (let i = 0; i < dots.length; i++) { dots[i] = THREE.DataUtils.toHalfFloat(random()); if (i % 12288 === 12287) yield "grain" }
  const grain = new THREE.DataTexture(dots, 256, 256, THREE.RedFormat, THREE.HalfFloatType); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.minFilter = grain.magFilter = THREE.LinearFilter; grain.needsUpdate = true; used.push(grain); u.uGrain = {value: grain}
  const material = (vertexShader, fragmentShader, more) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more}); used.push(m); return m }
  const put = (geometry, m, order, mirrored) => { used.push(geometry); const list = mirrored ? [1, -1] : [1]; let first; for (const way of list) { const mesh = new THREE.Mesh(geometry, m); mesh.scale.y = way; mesh.frustumCulled = false; mesh.renderOrder = way < 0 ? order - 10 : order; scene.add(mesh); first ??= mesh } return first }
  const light = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}

  const sky = put(new THREE.SphereGeometry(2200, 32, 20), material(WORLD_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}), -8) // after the land, so nothing is painted twice
  yield; put(yield* createMountains({THREE, seed}), material(WORLD_VERT, MOUNTAIN_FRAG, {side: THREE.DoubleSide}), -10, true)
  yield; const cape = yield* createCape({THREE, random}), pane = new THREE.PlaneGeometry(22, 22); pane.translate(...cape.window)
  put(cape.geometry, material(WORLD_VERT, LAND_FRAG, {side: THREE.DoubleSide}), -9, true)
  put(pane, material(WORLD_VERT, WINDOW_FRAG, light), 4, true)
  yield // out = ice + what lies mirrored below it * how much the ice mirrors
  const plane = new THREE.PlaneGeometry(1800, 1500); plane.rotateX(-Math.PI / 2); plane.translate(0, 0, -560)
  put(plane, material(WORLD_VERT, ICE_FRAG, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor}), 0)
  const cloth = new THREE.PlaneGeometry(1, 1, 150, 7); cloth.translate(.5, .5, 0)
  for (const no of [0, 1]) { const m = material(VEIL_VERT, VEIL_FRAG, light); m.uniforms = {...u, uNo: {value: no}}; put(cloth, m, 6 + no, no === 0) }
  const many = Math.round(420 * Math.max(.5, quality?.detail ?? .7)), at = new Float32Array(many * 3); for (let i = 0; i < many; i++) { at[i * 3] = random() * 60; at[i * 3 + 1] = .2 + Math.pow(random(), 2.2) * 7; at[i * 3 + 2] = random() * 68 }
  const grains = new THREE.BufferGeometry(); grains.setAttribute("position", new THREE.BufferAttribute(at, 3)); used.push(grains)
  const air = new THREE.Points(grains, material(GRAIN_VERT, GRAIN_FRAG, light)); air.frustumCulled = false; air.renderOrder = 9; scene.add(air)

  const EMPTY = {}, want = new THREE.Vector3()
  let clock = 0, near = 0, dark = 0, since = -1, was = false, travel = 0, rise = 0, turn = 0, kick = 0, pitch = .155
  const song = createClock()
  const ease = (now, goal, dt, up, down = up) => now + (goal - now) * (1 - Math.exp(-dt * (goal > now ? up : down)))
  return {scene, eye, step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); const m = music || EMPTY, level = sat(m.level), after = sat(m.after), gather = sat(m.gather), on = sat(m.release) > .15
    clock += dt * (.62 + .45 * level + .25 * after); u.uT.value = clock
    if (since < 0 && (on && !was || after > .55)) since = 0; was = on
    if (since >= 0) since = song.step(since, dt * (.82 + .26 * Math.max(after, level)), m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
    const t = Math.max(0, since), out = since >= 0
    kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 5)); u.uKick.value = kick

    // the lamp: far off and small, nearer through the verse, out in the breath
    near = ease(near, out ? 1 : Math.max(sat(m.build) * .95, gather), dt, .7); dark = ease(dark, out ? 1 : gather, dt, 2.2, 1.2)
    const lamp = u.uLampAt.value; lamp.z = -(96 - 66 * near); lamp.x = 7 - 11 * near + (1 - near * .6) * 7 * Math.sin(clock * .19); u.uLamp.value = (.62 + .30 * near + .07 * Math.sin(clock * 1.3) + .08 * kick) * (1 - ramp(.25, .95, dark))

    // the being: it starts where the lamp went out and swims away from us
    const sink = ramp(10.6, 14.2, t); u.uHead.value = travel + 36 + 10 * t + .17 * t * t; u.uFront.value = out ? -10 + 46 * t : -60
    u.uLight.value = out ? ramp(0, 1.5, t) * (.92 + .10 * level) : 0; u.uSink.value = sink
    u.uReveal.value = ease(u.uReveal.value, out ? (1 - .45 * sink) * ramp(.3, 3.6, t) : 0, dt, 2, .6); u.uVeil.value = ramp(1, 5, t) * (1 - ramp(12, 16.5, t)); u.uDusk.value = .80 + .20 * level - .25 * dark * (out ? 1 - u.uReveal.value : 1)
    u.uRun.value = travel + 20 + 190 * ramp(11.6, 14.4, t) + 260 * ramp(12.6, 15.4, t); u.uRunGlow.value = ramp(11.6, 12.6, t) * (1 - .55 * ramp(15, 20, t))

    // we glide after it, low, and rise to see it whole
    travel = Math.min(120, travel + dt * (.55 + .5 * level + song.tempo * 4.2 * ramp(.5, 4, t) * (1 - ramp(9, 15, t)))); rise = ramp(.1, 5.5, t) * (1 - .72 * ramp(10.5, 16, t))
    pitch = ease(pitch, .150 + .115 * rise, dt, .9); const a = travel, x = out ? path(a + 46) * .30 : 0; turn = ease(turn, x, dt, .5)
    eye.position.set(turn + .8 * Math.sin(clock * .08), 2.5 + 16 * rise + .14 * Math.sin(clock * .21), -a); want.set(turn * 1.5 + 1.2 * Math.sin(clock * .05), eye.position.y - 60 * pitch, -a - 60); eye.lookAt(want); sky.position.set(eye.position.x, 0, eye.position.z)
    const mid = u.uHead.value - 24; u.uGoes.value.x = Math.atan2(path(mid) - eye.position.x, Math.max(20, mid - a)); u.uFoot.value.set(path(mid) + 90, 2, -Math.min(430, 250 + mid * .6))
  }, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect < .62 ? 60 : 52; u.uPx.value = h; eye.updateProjectionMatrix() }, dispose() { for (const d of used) d.dispose() }}
}
