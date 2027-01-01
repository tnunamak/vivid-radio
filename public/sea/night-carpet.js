// A rolled carpet as high as a house lies in the desert at dusk, and someone sits by it with a lamp. On the release it rolls out beneath us
// and is the whole land, a Persian garden in plan; then the garden gets up: water, cypresses, blossom. At rest it lies down and is a carpet again.
import {sharing} from "./night-join.js"
import {Numbers} from "./night-pieces.js"
import {HW, STEP, CROSS, SKY, GROUND_V, GROUND_F, ROLL_V, ROLL_F, CAP_V, CAP_F, CYPRESS_V, CYPRESS_F, BLOSSOM_V, BLOSSOM_F, SPARK_V, SPARK_F, PETAL_V, PETAL_F, SEATED_V, SEATED_F, FLAME_V, FLAME_F} from "./night-carpet-shaders.js"
import {createClock} from "./night-clock.js"
export const about = {name: "carpet", says: "a carpet unrolls across the desert and its pattern gets up as a garden"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, mix = (a, b, k) => a + (b - a) * k
const REST = -38, POOL = CROSS
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .2, 4200), detail = Math.max(.45, Math.min(1, quality?.detail ?? .7)), res = []
  const u = {uSeat: {value: new THREE.Vector3()}, uLamp: {value: new THREE.Vector3()}, uEye: {value: new THREE.Vector3()}, uSeed: {value: (seed % 97) * .041}, uYaw: {value: 0}, uMir: {value: 1}}
  for (const k of ["T", "Dusk", "Star", "Low", "Kick", "Hl", "R", "RollX", "RollZ", "RollS", "Spin", "Back", "Thread", "Up", "Rise", "LampK", "Spread", "Air", "Near"]) u["u" + k] = {value: 0}
  const below = {...u, uMir: {value: -1}}, glowing = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, transparent: true}
  const add = (g, vertexShader, fragmentShader, order, opts = {}, uniforms = u) => { const m = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, toneMapped: false, ...opts}), x = new THREE.Mesh(g, m); x.renderOrder = order; x.frustumCulled = false; scene.add(x); res.push(g, m); return x }
  const dome = add(new THREE.SphereGeometry(1900, 40, 24), "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", SKY + "varying vec3 vDir; void main(){ gl_FragColor=vec4(sky(vDir),1.); }", 0, {side: THREE.BackSide, depthWrite: false})
  yield "sky"
  // What is solid is drawn before the land, so that the cloth behind it costs nothing.
  // The land. Where there is water it lets through what was drawn upside down below it.
  const land = new THREE.PlaneGeometry(2600, 1900, 60, 100); yield "land"
  land.rotateX(-Math.PI / 2); land.translate(0, 0, -830)
  add(land, GROUND_V, GROUND_F, 2, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor})
  yield "land"
  const wrap = new THREE.PlaneGeometry(2, 1, 30, 72); yield "roll"
  wrap.translate(0, .5, 0); const roll = add(wrap, ROLL_V, ROLL_F, 1.8, {side: THREE.DoubleSide})
  yield "roll"
  const cap = new THREE.BufferGeometry(), cp = [], cs = []
  for (const side of [-1, 1]) for (let i = 0; i < 64; i++) { const a = i / 32 * Math.PI, b = (i + 1) / 32 * Math.PI; cp.push(0, 0, 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0); cs.push(side, side, side) }
  cap.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3)); cap.setAttribute("aSide", new THREE.Float32BufferAttribute(cs, 1)); const caps = add(cap, CAP_V, CAP_F, 1.8, {side: THREE.DoubleSide})
  yield "caps"
  // Someone sitting cross-legged in a cloak, and the lamp.
  const join = function* (parts) { const p = new Numbers(), n = new Numbers(); for (const g of parts) { const f = g.index ? g.toNonIndexed() : g; p.push(...f.attributes.position.array); n.push(...f.attributes.normal.array); g.dispose(); if (f !== g) f.dispose(); yield "seated" } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "seated"; g.setAttribute("normal", new THREE.BufferAttribute(yield* n.array(), 3)); yield "seated"; return g }
  const body = new THREE.LatheGeometry([[.50, 0], [.52, .10], [.40, .26], [.30, .48], [.27, .66], [.20, .78], [.08, .84], [.07, .90]].map(a => new THREE.Vector2(...a)), 18); yield "seated"
  const head = new THREE.SphereGeometry(.135, 14, 10), knees = new THREE.SphereGeometry(.5, 16, 8), can = new THREE.CylinderGeometry(.10, .13, .1, 10)
  head.scale(.92, 1.12, 1); head.translate(-.05, .99, 0); knees.scale(1.3, .34, .8); knees.translate(-.16, .12, .05); can.translate(-.95, .05, 0)
  yield "seated"; const seated = add(yield* join([body, head, knees, can]), SEATED_V, SEATED_F, 1.8); yield "seated"
  const quad = () => new THREE.PlaneGeometry(2, 2), flame = add(quad(), FLAME_V, FLAME_F, 9, glowing)
  yield "lamp"
  // The garden that gets up. One slot of the avenue is 11 m, as it is woven.
  const cyp = [], blo = [], sparks = []
  for (let k = -5; k <= 2; k++) for (let i = 1; i <= 6; i++) for (const sx of [-1, 1]) {
    const z = CROSS + k * STEP + (i + 1) * 11 - .6; if (z > -8) continue
    if (i % 2 && (k % 2 || i > 1)) sparks.push([sx * 5.9, .75, z + .6, 1.5])
    if (k % 2 === 0 && (i === 1 || i === 6)) continue // the pool lies there
    (i % 2 ? blo : cyp).push([sx * 8.1, i % 2 ? 8.6 + random() * 1.6 : 18 + random() * 7, z, i % 2 ? 1 : 1.5 + random() * .25, random(), 1])
  }
  yield "garden"
  for (const k of [-2, 0]) for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 2 * Math.PI; sparks.push([Math.cos(a) * 23.2, .75, CROSS + k * STEP + Math.sin(a) * 23.2, 1.5]) }
  const avenue = [cyp.length, blo.length]
  yield "garden"
  for (let k = -3; k <= 1; k++) for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) for (const sx of [-1, 1]) { const z = CROSS + k * STEP + 22 + j * 22 + 2, x = sx * (22 + i * 22); if (z > -30) continue; (i + j) % 2 ? blo.push([x, 8 + random() * 2, z, 1, random(), 0]) : cyp.push([x, 12 + random() * 5, z, 1.5, random(), 0]) }
  yield "garden"
  const planted = (g, list, n = list.length) => { const i = new THREE.InstancedBufferGeometry(); i.index = g.index; for (const k in g.attributes) i.setAttribute(k, g.attributes[k]); i.instanceCount = n; i.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(a => a.slice(0, 4))), 4)); if (list[0].length > 4) i.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(a => a.slice(4, 6))), 2)); return i }
  const shape = new THREE.LatheGeometry(Array.from({length: 17}, (_, i) => { const t = i / 16; return new THREE.Vector2(i === 16 ? 0 : i < 2 ? .15 : Math.pow(Math.sin(Math.PI * Math.pow((t - .05) / .95 * .93 + .07, .40)), .80) * (1 + (i % 2 ? .035 : -.035)), i < 2 ? i * .055 : t) }), 11); res.push(shape)
  yield "cypress"
  // A blossom tree: a trunk that divides, and flowers of five petals knotted to the ends.
  const bp = new Numbers(), bn = new Numbers(), bt = new Numbers(), bb = new Numbers(), put = (p, n, t, b) => { bp.push(...p); bn.push(...n); bt.push(...t); bb.push(b) }
  const limb = (a, b, r0, r1) => { for (let s = 0; s < 5; s++) { const v = [s, s + 1].map(k => [Math.cos(k / 5 * 2 * Math.PI), Math.sin(k / 5 * 2 * Math.PI)]), at = (e, r, c) => [e[0] + c[0] * r, e[1], e[2] + c[1] * r]; for (const [e, r, c] of [[a, r0, v[0]], [a, r0, v[1]], [b, r1, v[1]], [a, r0, v[0]], [b, r1, v[1]], [b, r1, v[0]]]) put(at(e, r, c), [c[0], 0, c[1]], [0, 0, 0], -1) } }
  const flowers = Math.round(85 + 75 * detail); limb([0, 0, 0], [.18, .24, 0], .24, .18); limb([.18, .24, 0], [-.05, .46, .05], .18, .12); limb([-.05, .46, .05], [.1, .8, 0], .12, .05)
  for (let i = 0; i < 9; i++) { const a = i * 2.4, h = .30 + .05 * i; limb([.05, h, 0], [Math.cos(a) * (2.3 - .16 * i), h + .17, Math.sin(a) * (2.5 - .16 * i)], .09, .03) }
  yield "blossom"
  for (let i = 0; i < flowers; i++) { const a = i * 2.39996, t = (i + .5) / flowers, h = 1 - t * 1.25, r = Math.sqrt(Math.max(0, 1 - h * h)) * (.72 + .33 * random()), c = [Math.cos(a) * r * 3.1, .67 + h * .33 + .05 * (random() - .5), Math.sin(a) * r * 3.1], n = [Math.cos(a) * r, h * .6, Math.sin(a) * r], turn = random() * 6.28, big = .24 + .19 * random(), b = random()
    for (let p = 0; p < 5; p++) { const q = p / 5 * 2 * Math.PI; for (const [d, w] of [[.0, 0], [1, -.52], [1, .52]]) put(c, n, [Math.cos(q + w) * d * big, Math.sin(q + w) * d * big, turn], b) }
    if (i % 8 === 7) yield "blossom" }
  const bush = new THREE.BufferGeometry(); for (const [k, a, n] of [["position", bp, 3], ["normal", bn, 3], ["aTurn", bt, 3], ["aBloom", bb, 1]]) { bush.setAttribute(k, new THREE.BufferAttribute(yield* a.array(), n)); yield "blossom" } res.push(bush)
  const two = {side: THREE.DoubleSide}, trees = []
  trees.push(add(planted(shape, cyp, avenue[0]), CYPRESS_V, CYPRESS_F, 1, two, below)); yield "trees"
  trees.push(add(planted(bush, blo, avenue[1]), BLOSSOM_V, BLOSSOM_F, 1, two, below)); yield "trees"
  trees.push(add(planted(quad(), sparks), SPARK_V, SPARK_F, 1.5, {...glowing, transparent: false}, below)); yield "trees"
  trees.push(add(planted(shape, cyp), CYPRESS_V, CYPRESS_F, 1.8, two)); yield "trees"
  trees.push(add(planted(bush, blo), BLOSSOM_V, BLOSSOM_F, 1.8, two)); yield "trees"
  trees.push(add(planted(quad(), sparks), SPARK_V, SPARK_F, 8, glowing)); yield "trees"
  const petalList = []; for (let i = 0, n = Math.round(150 + 130 * detail); i < n; i++) { petalList.push([random(), random(), random(), random()]); if (i % 64 === 63) yield "petals" }
  const petals = add(planted(quad(), petalList), PETAL_V, PETAL_F, 7, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, transparent: true})
  // Two shaders for all that is small, for most phones stop for every one
  const of = (...texts) => [...trees, caps, seated, flame, petals].map(x => x.material).filter(m => texts.includes(m.fragmentShader)); yield "small things"; yield* sharing(of(CYPRESS_F, BLOSSOM_F, CAP_F), THREE.DoubleSide) /* not the one who sits there: they have one side only, and to throw the other away in the shader would keep a phone from leaving out the ground behind the trees */; yield* sharing(of(SPARK_F, FLAME_F, PETAL_F)); yield "small things"
  yield "petals"
  const EMPTY = {}; let clock = 0, age = -1, last = false, build = 0, gather = 0, low = 0, kick = 0, full = 0, up = 0, rise = 1, dusk = .1, way = 0, pace = 0, rollZ = REST, rollS = 0, wound = 0
  const song = createClock()
  const step = ({dt, music}) => {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); clock += dt; const m = music || EMPTY, on = sat(m.release) > .15, near = (v, goal, rate) => v + (goal - v) * (1 - Math.exp(-dt * rate))
    if (on && !last && age < 0) { age = 0; wound = .05 * clock } last = on; const old = age
    if (age >= 0) age = song.step(age, dt, m); const tempo = song.tempo // the song was taken back: its clock runs back too, and waits at 0 for the next release
    build = near(build, age < 0 ? sat(m.build) : 0, age < 0 ? .9 : .9 * ease(0, 1.2, age)); gather = near(gather, age < 0 ? sat(m.gather) : 0, age < 0 ? 2 : 2 * ease(0, .6, age)) /* they let go softly: the eye hangs on them */; low = near(low, sat(m.low), 2.2); kick = near(kick, sat(m.hitKick), 9); full = near(full, sat(m.after), 1.2)
    const gone = age >= 0, a = Math.max(0, age), run = Math.pow(sat(a / 3.1), 1.65), was = rollZ
    // The roll: it gathers itself, turns to face us, comes and passes beneath.
    rollZ = REST - .7 * gather * (gone ? Math.exp(-a * 3) : 1) + 62 * run
    const big = ease(.15, 2.2, a), hl = mix(6, HW, Math.pow(ease(.95, 2.7, a), 1.6)), R = mix(3, 4.5, big)
    rollS += (rollZ - was) * HW / hl
    u.uRollZ.value = rollZ; u.uRollX.value = mix(-2.2, 0, ease(.9, 1.8, a)); u.uHl.value = hl; u.uR.value = R; u.uRollS.value = rollS; u.uSpin.value = -(rollZ - REST) / (R * 6.283) - .05 * clock * (gone ? 0 : 1) - (gone ? wound : 0); u.uYaw.value = .56 * (1 - ease(0, .9, a)) + .012 * Math.sin(clock * 1.9) * low * (gone ? Math.exp(-a * 3) : 1)
    u.uBack.value = gone ? REST - 1 - 1500 * ease(.3, 2.3, a) : 999; u.uSpread.value = ease(.3, 2.2, a); roll.visible = caps.visible = rollZ < 22
    // The garden gets up behind it, near to far, and lies down when the music rests.
    up = a <= 2.1 ? 0 : tempo < 0 ? up * Math.min(1, (a - 2.1) / (old - 2.1)) : up + dt * tempo * (34 + 16 * full); rise = near(rise, a > 7 ? sat((full - .35) / .45) : 1, 1.7)
    for (const t of trees) t.visible = up > 0
    dome.renderOrder = up > 0 ? 0 : 5 // the water needs the sky below it; until there is water, only what the land leaves free is drawn
    u.uUp.value = up; u.uRise.value = rise; u.uAir.value = ease(3, 6, a) * (.25 + .75 * rise)
    dusk = near(dusk, gone ? .35 + .55 * (1 - full) * ease(5, 8, a) : .12 + .25 * gather, .5)
    // Whoever sits there stays by the lamp while the land grows from under them, and is found again at the pool.
    const grow = ease(1.15, 2.35, a); u.uSeat.value.set(mix(4.75, 6.3, grow), 0, mix(-32.4, POOL + 22.6, grow)); u.uLamp.value.copy(u.uSeat.value); u.uLamp.value.x -= 1.16
    u.uLampK.value = ((gone ? mix(1, .72 + .5 * build, Math.exp(-a * 4)) : .72 + .5 * build) + .05 * Math.sin(clock * 5.3) + .03 * Math.sin(clock * 11.7)) * (1 + .25 * kick)
    pace = near(pace, a > 2.2 ? 7. * (.55 + .45 * full) : 0, .8); way = tempo < 0 ? way * (old > 0 ? a / old : 0) : way + pace * dt * tempo
    const high = mix(mix(2.5 + .25 * build, 14, ease(.45, 2.3, a)), 8.2, ease(2.7, 6.5, a)), x = mix(.9 - .5 * build, -.35 + .5 * Math.sin(clock * .17), ease(.8, 3, a)), z = mix(9, 0, sat(build)) - 1.5 * gather * (gone ? Math.exp(-a) : 1) - way
    eye.position.set(x, high, z); eye.lookAt(x - .1 + .3 * Math.sin(clock * .11), high - 4.6 - 1.1 * Math.sin(Math.PI * ease(.6, 4, a)), z - 64)
    u.uT.value = clock; u.uStar.value = ease(1.2, 2.6, a) * (.92 + .08 * Math.sin(clock * 1.3)); u.uDusk.value = dusk; u.uLow.value = low; u.uKick.value = kick; u.uThread.value = build * (1 - .8 * gather) * (gone ? 1 - ease(0, .5, a) : 1); u.uNear.value = mix(44, 70, ease(1, 3, a)); u.uEye.value.copy(eye.position); dome.position.copy(eye.position)
  }
  step({dt: 0, music: EMPTY})
  return {scene, eye, step, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const r of res) r.dispose() }}
}
