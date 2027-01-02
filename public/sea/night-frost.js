// Frost: night on a frozen lake. Deep under the black ice somebody seems to carry a lamp. It comes to us and goes out in the
// breath; on the release it is below us and gigantic, a long kind being of light with slow veils for fins. It swims away
// under the ice, head, body, tail, and we rise a little to see it whole. Its glow stands over it in the mist like an
// aurora and shows, for the first time, the mountains round the lake. When it goes down, one crack runs to the horizon.
//
// The ice is one plane. Its shader (night-frost-shaders.js) bends the sight down into it: cracks are standing sheets cut by
// that line, bubbles lie at four depths, the being at a fifth. What the ice mirrors is really there, upside down, below it.
// The music's values drive everything; the clocks are sums of dt.
//
// As a place in the sea it is a piece broken out of a glacier, 30 m wide and 40 m high, that hangs in the dark (createBlock). She goes in by a high cleft between two of its faces, and the lake
// lies behind it. When she has left, the lake grows dark, and the block stands before us again, whole, with the being curled up in it, asleep and shining through the ice.
// Built in metres, unturned: the eye begins 5 m behind the gate over the ice, looking along -z.
import {path, WORLD_VERT, SKY_FRAG, MOUNTAIN_FRAG, LAND_FRAG, WINDOW_FRAG, ICE_FRAG, BEING_FRAG, VEIL_VERT, VEIL_FRAG, GRAIN_VERT, GRAIN_FRAG, BLOCK_VERT, BLOCK_FRAG} from "./night-frost-shaders.js"
import {createMountains, createCape, createBlock} from "./night-frost-land.js"
import {createHer} from "./night-her.js"
import {sharing} from "./night-join.js"
import {createLeave, leaving} from "./night-leave.js"
import {createClock} from "./night-clock.js"
export const about = {name: "frost", says: "a kind being of light, long as a river, swims away under the frozen lake, and mountains appear"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ramp = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }

export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .3, 2600), used = []
  const u = {uT: {value: 0}, uSeed: {value: Math.abs(seed | 0) % 89 * .137}, uHead: {value: -200}, uLight: {value: 0}, uFront: {value: 0}, uSink: {value: 0}, uLamp: {value: .6}, uLampAt: {value: new THREE.Vector3(6, 0, -95)},
    uReveal: {value: 0}, uVeil: {value: 0}, uKick: {value: 0}, uDusk: {value: 1}, uRun: {value: 0}, uRunGlow: {value: 0}, uOpen: {value: 1}, uRest: {value: 0}, uAt: {value: new THREE.Vector3()}, uGlowAt: {value: new THREE.Vector3()}, uBlock: {value: 0}, uCave: {value: .6}, uGoes: {value: new THREE.Vector2()}, uFoot: {value: new THREE.Vector3(60, 4, -380)}, uPx: {value: height}}
  // a field of chance numbers, read smoothly: one look instead of four sums in every noise of the shaders
  const dots = new Uint16Array(65536); for (let i = 0; i < dots.length; i++) { dots[i] = THREE.DataUtils.toHalfFloat(random()); if (i % 12288 === 12287) yield "grain" }
  const grain = new THREE.DataTexture(dots, 256, 256, THREE.RedFormat, THREE.HalfFloatType); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.minFilter = grain.magFilter = THREE.LinearFilter; grain.needsUpdate = true; used.push(grain); u.uGrain = {value: grain}
  const by = new THREE.Vector3(0, 3, -18), her = createHer(THREE, {by, reach: 6}); Object.assign(u, her.u) // she hangs over the ice before us; her light falls on the ice and on the block she passes
  const material = (vertexShader, fragmentShader, more) => { const m = new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more}); used.push(m); return m }
  const inside = [] // the lake and its sky: drawn only as it opens, never while the block stands shut in the sea
  const put = (geometry, m, order, mirrored) => { used.push(geometry); const list = mirrored ? [1, -1] : [1]; let first; for (const way of list) { const mesh = new THREE.Mesh(geometry, m); mesh.scale.y = way; mesh.frustumCulled = false; mesh.renderOrder = way < 0 ? order - 10 : order; scene.add(mesh); inside.push(mesh); first ??= mesh } return first }
  const light = {transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}

  const sky = put(new THREE.SphereGeometry(2200, 32, 20), material(WORLD_VERT, SKY_FRAG, {side: THREE.BackSide, depthWrite: false}), -8) // after the land, so nothing is painted twice
  yield; put(yield* createMountains({THREE, seed}), material(WORLD_VERT, MOUNTAIN_FRAG, {side: THREE.DoubleSide}), -10, true)
  yield; const cape = yield* createCape({THREE, random}), pane = new THREE.PlaneGeometry(22, 22); pane.translate(...cape.window)
  put(cape.geometry, material(WORLD_VERT, LAND_FRAG, {side: THREE.DoubleSide}), -9, true)
  const windowPane = put(pane, material(WORLD_VERT, WINDOW_FRAG, light), 4, true)
  yield // out = ice + what lies mirrored below it * how much the ice mirrors
  const plane = new THREE.PlaneGeometry(1800, 1500); plane.rotateX(-Math.PI / 2); plane.translate(0, 0, -560)
  put(plane, material(WORLD_VERT, ICE_FRAG, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}), 0)
  const over = new THREE.PlaneGeometry(216, 216); over.rotateX(-Math.PI / 2); const being = put(over, material(WORLD_VERT, BEING_FRAG, light), 1) // the being under the ice
  const cloth = new THREE.PlaneGeometry(1, 1, 150, 7); cloth.translate(.5, .5, 0)
  for (const no of [0, 1]) { const m = material(VEIL_VERT, VEIL_FRAG, light); m.uniforms = {...u, uNo: {value: no}}; put(cloth, m, 6 + no, no === 0) }
  const many = Math.round(420 * Math.max(.5, quality?.detail ?? .7)), at = new Float32Array(many * 3); for (let i = 0; i < many; i++) { at[i * 3] = random() * 60; at[i * 3 + 1] = .2 + Math.pow(random(), 2.2) * 7; at[i * 3 + 2] = random() * 68 }
  const grains = new THREE.BufferGeometry(); grains.setAttribute("position", new THREE.BufferAttribute(at, 3)); used.push(grains)
  const air = new THREE.Points(grains, material(GRAIN_VERT, GRAIN_FRAG, light)); air.frustumCulled = false; air.renderOrder = 9; scene.add(air); inside.push(air)
  yield; const made = yield* createBlock({THREE}), solid = material(BLOCK_VERT, BLOCK_FRAG, {transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), block = new THREE.Group(); scene.add(block)
  for (const [i, {geometry, planes}] of [...made.shards, {geometry: made.cave, planes: made.shards[0].planes}].entries()) { const m = i ? solid.clone() : solid; m.uniforms = {...u, uPlane: {value: planes}, uShard: {value: i === 3 ? -1 : i}}; const mesh = new THREE.Mesh(geometry, m); mesh.frustumCulled = false; mesh.renderOrder = [3.1, 3, 3, 3.2][i]; /* what stands nearer comes first: then nothing shows through it while the block comes in */ block.add(mesh); used.push(geometry, m) }
  const leave = createLeave(THREE, scene, {outside: block.children.slice(), like: windowPane.material}) // the block comes in over the lake, and then the lake grows dark and goes
  yield; yield* sharing([windowPane.material, air.material, being.material, leave.veil.material], THREE.DoubleSide) // the lit window, the snow grains, the being and what darkens the lake: one program between them
  leave.ready()

  const EMPTY = {}, want = new THREE.Vector3()
  let clock = 0, near = 0, dark = 0, since = -1, was = false, travel = 0, rise = 0, turn = 0, kick = 0, pitch = .155, gone = -1, released = false, herIn = null, lastDt = 1 / 60
  const song = createClock()
  const ease = (now, goal, dt, up, down = up) => now + (goal - now) * (1 - Math.exp(-dt * (goal > now ? up : down)))
  const mix = (a, b, k) => a + (b - a) * k
  // As a place in the sea: shut, only the block and the glow deep in its cleft; as it opens the lake and its sky close round her; inside, the block is gone. After the release she may stay as long as
  // she likes: only when see() comes with own < 1 is she leaving, and gone counts the seconds. By then we have gone far out over the lake, so the block then stands AWAY metres before where we are.
  const AWAY = 92, SHUT = [-19.5, -18, -14.5, 20.5, 27.5, 7.5], MIDDLE = new THREE.Vector3(0, 5.5, -2), stands = new THREE.Vector3(), ahead = new THREE.Vector3(), up = new THREE.Vector3(), aside = new THREE.Vector3(), way = new THREE.Vector3(); let past = 1
  const site = {gate: [0, 4.5, 5], box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, open, she) {
      if (own < 1 && released && gone < 0) { gone = 0; e.getWorldDirection(ahead); ahead.y = 0; ahead.normalize(); stands.copy(eye.position).addScaledVector(ahead, AWAY).add(way.set(0, 9, 0)) }
      const shut = gone < 0, left = !shut && own < 1, go = leaving(left ? gone : -1), openNow = shut ? open : go.room > .002 ? 1 : 0, at = u.uAt.value
      if (!shut) at.copy(stands).sub(MIDDLE); else at.set(0, 0, 0)
      if (left) { // the sea's lens goes aside with her: for a while the block is kept before it, and then it lets it go, on the side on which she leaves it
        const hold = ramp(0, 3.4, gone) * (1 - ramp(7.6, 11, gone)); e.getWorldDirection(ahead); up.set(0, 1, 0).applyQuaternion(e.quaternion); aside.set(1, 0, 0).applyQuaternion(e.quaternion)
        if (gone < 7.6) past = way.copy(stands).sub(e.position).dot(aside) > 0 ? -1 : 1
        way.copy(stands).addScaledVector(ahead, -AWAY).addScaledVector(up, -11).sub(e.position).multiplyScalar(hold).addScaledVector(aside, past * 80 * ramp(8, 12.4, gone)); e.position.add(way); e.updateMatrixWorld()
        for (let i = 0; i < 6; i++) site.box[i] = SHUT[i] + at.getComponent(i % 3) - way.getComponent(i % 3)
        if (she) { she.x += way.x; she.y += way.y; she.z += way.z } }
      u.uOpen.value = openNow; u.uBlock.value = shut ? 1 - ramp(.55, 1, own) : go.out; u.uRest.value = shut ? 0 : 1
      for (const mesh of inside) mesh.visible = openNow > .004
      if (u.uLight.value <= .002) being.visible = false
      block.visible = u.uBlock.value > .004; if (left && openNow) leave.on(go.room, go.light); else leave.off()
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(c.w, .05) * her.reach) ** 2 }}
  return {scene, eye, place: site, step({dt, music, her: h}) { herIn = h; lastDt = dt || 1 / 60; if (gone >= 0) gone += dt || 0
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); const m = music || EMPTY, level = sat(m.level), after = sat(m.after), gather = sat(m.gather), on = sat(m.release) > .15
    clock += dt * (.62 + .45 * level + .25 * after); u.uT.value = clock
    if (since < 0 && (on && !was || after > .55)) since = 0; was = on
    if (since >= 0) since = song.step(since, dt * (.82 + .26 * Math.max(after, level)), m) // the song was taken back: this clock runs back too, and waits at 0 for the next release
    const t = Math.max(0, since), out = since >= 0; released = out
    u.uGlowAt.value.set(1.5 * Math.sin(clock * .23) + .5 * Math.sin(clock * .11 + 2), 3.9 + 2.2 * Math.sin(clock * .17 + 1), -3.5 + 2.2 * Math.sin(clock * .13))
    kick = Math.max(sat(m.hitKick), kick * Math.exp(-dt * 5)); u.uKick.value = kick

    // the lamp: far off and small, nearer through the verse, out in the breath
    near = ease(near, out ? 1 : Math.max(sat(m.build) * .95, gather), dt, .7); dark = ease(dark, out ? 1 : gather, dt, 2.2, 1.2)
    const lamp = u.uLampAt.value; lamp.z = -(96 - 66 * near); lamp.x = 7 - 11 * near + (1 - near * .6) * 7 * Math.sin(clock * .19); u.uLamp.value = (.62 + .30 * near + .07 * Math.sin(clock * 1.3) + .08 * kick) * (1 - ramp(.25, .95, dark))

    // the being: it starts where the lamp went out and swims away from us. However long she stays inside, the great picture
    // holds: it slows as it goes far, and the veil and the mountains stay.
    const tHead = t < 8 ? t : 8 + 3 * (1 - Math.exp(-(t - 8) / 5))
    u.uHead.value = travel + 36 + 10 * tHead + .17 * tHead * tHead; u.uFront.value = out ? -10 + 46 * t : -60
    u.uLight.value = out ? ramp(0, 1.5, t) * (.92 + .10 * level) : 0; u.uSink.value = 0
    u.uReveal.value = ease(u.uReveal.value, out ? ramp(.3, 3.6, t) : 0, dt, 2, .6); u.uVeil.value = ramp(1, 5, t); u.uDusk.value = .80 + .20 * level - .25 * dark * (out ? 1 - u.uReveal.value : 1)
    const runT = t // the crack runs to the horizon and stays lit
    u.uRun.value = travel + 20 + 190 * ramp(11.6, 14.4, runT) + 260 * ramp(12.6, 15.4, runT); u.uRunGlow.value = ramp(11.6, 12.6, runT)
    u.uCave.value = out ? 1 : .55 + .45 * near

    // we glide after it, low, and rise to see it whole
    travel = Math.min(120, travel + dt * (.55 + .5 * level + song.tempo * 4.2 * ramp(.5, 4, t) * (1 - ramp(9, 15, t)))); rise = ramp(.1, 5.5, t)
    pitch = ease(pitch, .150 + .115 * rise, dt, .9); const a = travel, x = out ? path(a + 46) * .30 : 0; turn = ease(turn, x, dt, .5)
    eye.position.set(turn + .8 * Math.sin(clock * .08), 2.5 + 16 * rise + .14 * Math.sin(clock * .21), -a); want.set(turn * 1.5 + 1.2 * Math.sin(clock * .05), eye.position.y - 60 * pitch, -a - 60); eye.lookAt(want); sky.position.set(eye.position.x, 0, eye.position.z)
    being.position.set(path(u.uHead.value - 81), 0, 81 - u.uHead.value)
    const mid = u.uHead.value - 24; u.uGoes.value.x = Math.atan2(path(mid) - eye.position.x, Math.max(20, mid - a)); u.uFoot.value.set(path(mid) + 90, 2, -Math.min(430, 250 + mid * .6))
    by.set(turn * .5, Math.max(2.2, eye.position.y - 1), eye.position.z - 18); her.step(herIn, eye, lastDt)
    site.see(eye, 1, 1) // see() is not called while she is inside, so the step sets all the inside picture needs
  }, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect < .62 ? 60 : 52; u.uPx.value = h; eye.updateProjectionMatrix() }, dispose() { leave.dispose(); for (const d of used) d.dispose() }}
}
