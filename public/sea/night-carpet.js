// A huge old carpet hangs in the dark like a hill in folds, still half rolled: a thick roll 34 m long with its end towards us, the layers
// wound round and round like the rings of a tree, and from it a tongue falls in waves, deep red and blue with a golden pattern and a fringe.
// She goes in by the hollow middle of the roll, where there is lamplight and desert sand. Inside, a rolled carpet as high as a house lies
// in the desert at dusk, and someone sits by it with a lamp. On the release it rolls out beneath us and is the whole land, a Persian garden
// in plan; then the garden gets up: water, cypresses, blossom. On the way back the carpet floats open in slow waves, and a small garden
// stands on it, lit, under the roll drawn in above it.
import {sharing} from "./night-join.js"
import {Numbers} from "./night-pieces.js"
import {HW, STEP, CROSS, SKY, GROUND_V, GROUND_F, ROLL_V, ROLL_F, CAP_V, CAP_F, CYPRESS_V, CYPRESS_F, BLOSSOM_V, BLOSSOM_F, SPARK_V, SPARK_F, PETAL_V, PETAL_F, SEATED_V, SEATED_F, FLAME_V, FLAME_F, OUTSIDE_V, OUTSIDE_F} from "./night-carpet-shaders.js"
import {createHer} from "./night-her.js"
import {createClock} from "./night-clock.js"
export const about = {name: "carpet", says: "a carpet unrolls across the desert and its pattern gets up as a garden"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k) }, mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }
const REST = -38, POOL = CROSS
export function* create({THREE, quality, random, seed, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(54, width / Math.max(1, height), .2, 4200), detail = Math.max(.45, Math.min(1, quality?.detail ?? .7)), res = []
  const her = createHer(THREE, {by: new THREE.Vector3(0, 4.5, 20), reach: 6})
  const u = {uSeat: {value: new THREE.Vector3()}, uLamp: {value: new THREE.Vector3()}, uEye: {value: new THREE.Vector3()}, uSeed: {value: (seed % 97) * .041}, uYaw: {value: 0}, uMir: {value: 1}, uOut: {value: 0}, uOwn: {value: 1}}
  Object.assign(u, her.u)
  for (const k of ["T", "Dusk", "Star", "Low", "Kick", "Hl", "R", "RollX", "RollZ", "RollS", "Spin", "Back", "Thread", "Up", "Rise", "LampK", "Spread", "Air", "Near"]) u["u" + k] = {value: 0}
  const below = {...u, uMir: {value: -1}}, glowing = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, transparent: true}
  const add = (g, vertexShader, fragmentShader, order, opts = {}, uniforms = u) => { const m = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader, toneMapped: false, ...opts}), x = new THREE.Mesh(g, m); x.renderOrder = order; x.frustumCulled = false; scene.add(x); res.push(g, m); return x }
  const dome = add(new THREE.SphereGeometry(1900, 40, 24), "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", SKY + "varying vec3 vDir; void main(){ gl_FragColor=vec4(sky(vDir),1.); }", 0, {side: THREE.BackSide, depthWrite: false})
  yield "sky"
  // What is solid is drawn before the land, so that the cloth behind it costs nothing.
  // The land. Where there is water it lets through what was drawn upside down below it.
  const land = new THREE.PlaneGeometry(2600, 1900, 60, 100); yield "land"
  land.rotateX(-Math.PI / 2); land.translate(0, 0, -830)
  const ground = add(land, GROUND_V, GROUND_F, 2, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor})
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
  // The body in the sea, one shader for all of it. The gate is the hollow middle of the roll, 8.4 m wide and 9 m high.
  const shell = []
  const kinded = (g, kind, at = null) => { const n = g.attributes.position.count, kinds = new Float32Array(n).fill(kind), ats = new Float32Array(n * 4); if (at) for (let i = 0; i < n; i++) ats.set(at, i * 4); g.setAttribute("aKind", new THREE.BufferAttribute(kinds, 1)); g.setAttribute("aAt", new THREE.BufferAttribute(ats, 4)); return g }
  const shellOpts = {side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor}
  const part = (g, kind, order, opts = {}) => { const m = add(kinded(g, kind), OUTSIDE_V, OUTSIDE_F, order, {...shellOpts, ...opts}); shell.push(m); return m }
  const rollSide = new THREE.CylinderGeometry(9.5, 9.5, 34, 56, 1, true); rollSide.rotateX(Math.PI / 2); rollSide.scale(1, 1.07, 1); rollSide.translate(0, 4.5, -3); part(rollSide, 0, 1.6); yield "body"
  for (const z of [14, -20]) { const end = new THREE.RingGeometry(4.2, 9.5, 72, 1); end.scale(1, 1.07, 1); end.translate(0, 4.5, z); part(end, 1, 1.6); yield "body" }
  const hollow = new THREE.CylinderGeometry(4.2, 4.2, 34, 48, 1, true); hollow.rotateX(Math.PI / 2); hollow.scale(1, 1.07, 1); hollow.translate(0, 4.5, -3); part(hollow, 2, 1.7, {depthWrite: false}); yield "body"
  const deep = new THREE.CircleGeometry(4.2, 48); deep.scale(1, 1.07, 1); deep.translate(0, 4.5, -6); part(deep, 3, 1.7, {depthWrite: false}); yield "body"
  const tongue = new THREE.PlaneGeometry(30, 18, 64, 36); tongue.translate(0, -7, 13); part(tongue, 4, 1.6); yield "body"
  // The little garden that stands on it when it floats open, and its lamps, baked into two meshes
  const gp = new Numbers(), gn = new Numbers(), ga = new Numbers(), lp = new Numbers(), la = new Numbers()
  const stand = (src, x, s, h, w, phase) => { const g = src.index ? src.toNonIndexed() : src, base = [x, -5.5 - s * 2.5, 12.5 - s * 17, phase], pos = g.attributes.position.array, nor = g.attributes.normal.array
    for (let i = 0; i < pos.length; i += 3) { gp.push(base[0] + pos[i] * w, base[1] + pos[i + 1] * h, base[2] + pos[i + 2] * w); gn.push(nor[i], nor[i + 1], nor[i + 2]); ga.push(...base) } if (g !== src) g.dispose() }
  for (const [x, s] of [[-11, .38], [-7, .62], [-3.5, .34], [0, .68], [3.5, .36], [7, .64], [11, .40], [-9, .85], [9, .86], [0, .30]]) stand(shape, x, s, 5.2 + random() * 2.2, 1.15, 0)
  yield "garden on it"
  for (const [x, s] of [[-5.5, .48], [5.5, .50], [-12.5, .66], [12.5, .68], [0, .88]]) stand(bush, x, s, 3.4 + random(), 1.5, 1)
  yield "garden on it"
  for (const [x, s] of [[-13, .30], [-6.5, .78], [0, .52], [6.5, .80], [13, .32], [-10, .95], [10, .96]]) { const base = [x, -4.9 - s * 2.5, 12.5 - s * 17, random()]; for (const [dx, dy] of [[-.55, -.55], [.55, -.55], [.55, .55], [-.55, -.55], [.55, .55], [-.55, .55]]) { lp.push(dx, dy, 0); la.push(...base) } }
  const gardenGeo = new THREE.BufferGeometry(); gardenGeo.setAttribute("position", new THREE.BufferAttribute(yield* gp.array(), 3)); yield "garden on it"
  gardenGeo.setAttribute("normal", new THREE.BufferAttribute(yield* gn.array(), 3)); gardenGeo.setAttribute("aAt", new THREE.BufferAttribute(yield* ga.array(), 4)); yield "garden on it"
  gardenGeo.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(gardenGeo.attributes.position.count).fill(5), 1))
  const garden = add(gardenGeo, OUTSIDE_V, OUTSIDE_F, 1.65, shellOpts); shell.push(garden); yield "garden on it"
  const lampGeo = new THREE.BufferGeometry(); lampGeo.setAttribute("position", new THREE.BufferAttribute(yield* lp.array(), 3))
  lampGeo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(lp.length).fill(0), 3)); lampGeo.setAttribute("aAt", new THREE.BufferAttribute(yield* la.array(), 4)); yield "garden on it"
  lampGeo.setAttribute("aKind", new THREE.BufferAttribute(new Float32Array(lampGeo.attributes.position.count).fill(6), 1))
  const lamps = add(lampGeo, OUTSIDE_V, OUTSIDE_F, 8, {...shellOpts, depthWrite: false}); shell.push(lamps); yield "garden on it"
  // Two shaders for all that is small, for most phones stop for every one
  const of = (...texts) => [...trees, caps, seated, flame, petals].map(x => x.material).filter(m => texts.includes(m.fragmentShader)); yield "small things"; yield* sharing(of(CYPRESS_F, BLOSSOM_F, CAP_F), THREE.DoubleSide) /* not the one who sits there: they have one side only, and to throw the other away in the shader would keep a phone from leaving out the ground behind the trees */; yield* sharing(of(SPARK_F, FLAME_F, PETAL_F)); yield "small things"
  yield "petals"
  const EMPTY = {}; let clock = 0, age = -1, last = false, gone = -1, seenOwn = 0, ready = false, build = 0, gather = 0, low = 0, kick = 0, full = 0, up = 0, rise = 1, dusk = .1, way = 0, pace = 0, rollZ = REST, rollS = 0, wound = 0
  const song = createClock()
  const step = ({dt, music, her: h}) => {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); clock += dt; if (gone >= 0) gone += dt; const m = music || EMPTY, on = sat(m.release) > .15, near = (v, goal, rate) => v + (goal - v) * (1 - Math.exp(-dt * rate))
    if (on && !last && age < 0) { age = 0; wound = .05 * clock } last = on; const old = age
    if (age >= 0) age = song.step(age, dt, m); const tempo = song.tempo // the song was taken back: its clock runs back too, and waits at 0 for the next release
    build = near(build, age < 0 ? sat(m.build) : 0, age < 0 ? .9 : .9 * ease(0, 1.2, age)); gather = near(gather, age < 0 ? sat(m.gather) : 0, age < 0 ? 2 : 2 * ease(0, .6, age)) /* they let go softly: the eye hangs on them */; low = near(low, sat(m.low), 2.2); kick = near(kick, sat(m.hitKick), 9); full = near(full, sat(m.after), 1.2)
    const sounded = age >= 0, a = Math.max(0, age), run = Math.pow(sat(a / 3.1), 1.65), was = rollZ
    // The roll: it gathers itself, turns to face us, comes and passes beneath.
    rollZ = REST - .7 * gather * (sounded ? Math.exp(-a * 3) : 1) + 62 * run
    const big = ease(.15, 2.2, a), hl = mix(6, HW, Math.pow(ease(.95, 2.7, a), 1.6)), R = mix(3, 4.5, big)
    rollS += (rollZ - was) * HW / hl
    u.uRollZ.value = rollZ; u.uRollX.value = mix(-2.2, 0, ease(.9, 1.8, a)); u.uHl.value = hl; u.uR.value = R; u.uRollS.value = rollS; u.uSpin.value = -(rollZ - REST) / (R * 6.283) - .05 * clock * (sounded ? 0 : 1) - (sounded ? wound : 0); u.uYaw.value = .56 * (1 - ease(0, .9, a)) + .012 * Math.sin(clock * 1.9) * low * (sounded ? Math.exp(-a * 3) : 1)
    u.uBack.value = sounded ? REST - 1 - 1500 * ease(.3, 2.3, a) : 999; u.uSpread.value = ease(.3, 2.2, a); roll.visible = caps.visible = rollZ < 22
    // The garden gets up behind it, near to far, and lies down when the music rests.
    up = a <= 2.1 ? 0 : tempo < 0 ? up * Math.min(1, (a - 2.1) / (old - 2.1)) : up + dt * tempo * (34 + 16 * full); rise = near(rise, a > 7 && gone >= 0 ? sat((full - .35) / .45) : 1, 1.7) // it stands however long she stays; only her leaving lets it lie down
    for (const t of trees) t.visible = up > 0
    dome.renderOrder = up > 0 ? 0 : 5 // the water needs the sky below it; until there is water, only what the land leaves free is drawn
    u.uUp.value = up; u.uRise.value = rise; u.uAir.value = ease(3, 6, a) * (.25 + .75 * rise)
    dusk = near(dusk, sounded ? .35 + .55 * (gone >= 0 ? 1 - full : 0) * ease(5, 8, a) : .12 + .25 * gather, .5)
    // Whoever sits there stays by the lamp while the land grows from under them, and is found again at the pool.
    const grow = ease(1.15, 2.35, a); u.uSeat.value.set(mix(4.75, 6.3, grow), 0, mix(-32.4, POOL + 22.6, grow)); u.uLamp.value.copy(u.uSeat.value); u.uLamp.value.x -= 1.16
    u.uLampK.value = ((sounded ? mix(1, .72 + .5 * build, Math.exp(-a * 4)) : .72 + .5 * build) + .05 * Math.sin(clock * 5.3) + .03 * Math.sin(clock * 11.7)) * (1 + .25 * kick)
    pace = near(pace, a > 2.2 ? 7. * (.55 + .45 * full) : 0, .8); way = tempo < 0 ? way * (old > 0 ? a / old : 0) : way + pace * dt * tempo
    const high = mix(mix(2.5 + .25 * build, 14, ease(.45, 2.3, a)), 8.2, ease(2.7, 6.5, a)), x = mix(.9 - .5 * build, -.35 + .5 * Math.sin(clock * .17), ease(.8, 3, a)), z = mix(8, 6, sat(build)) - 1.5 * gather * (sounded ? Math.exp(-a) : 1) - way
    eye.position.set(x, high, z); eye.lookAt(x - .1 + .3 * Math.sin(clock * .11), high - 4.6 - 1.1 * Math.sin(Math.PI * ease(.6, 4, a)), z - 64)
    dome.visible = ground.visible = seated.visible = flame.visible = petals.visible = true // the inside picture; see() takes it away while she is outside
    u.uT.value = clock; u.uStar.value = ease(1.2, 2.6, a) * (.92 + .08 * Math.sin(clock * 1.3)); u.uDusk.value = dusk; u.uLow.value = low; u.uKick.value = kick; u.uThread.value = build * (1 - .8 * gather) * (sounded ? 1 - ease(0, .5, a) : 1); u.uNear.value = mix(44, 70, ease(1, 3, a)); u.uEye.value.copy(eye.position); dome.position.copy(eye.position)
    her.step(h, eye, dt); if (ready) site.see(eye, 1, 1) // see() is not called while she is inside, so the step leaves everything as the inside needs it
  }
  // As a place in the sea: the hollow middle of the roll is the gate, the eye begins just behind it. On the way back the tongue
  // floats open with its little garden standing on it, and the roll draws in above it, still lit.
  const AWAY = 92, SHUT = [-16, -17, -21, 16, 15, 16], WIDE = [-17, -17, -21, 17, 19, 16]
  const site = {gate: [0, 4.5, 14], box: SHUT.slice(), stay: false, glow: .25,
    see(e, own, openSea, she) {
      if (!ready) return
      if (gone < 0 && age >= 0 && own < seenOwn - 1e-5 && seenOwn > .5) gone = 0 // she has left, after the release
      if (own < 1 && own > seenOwn) seenOwn = own // not the restore to own=1 after a picture: that is not her being inside
      const t = gone, k = gone < 0 ? 0 : ease(.3, 3.8, t)
      if (own < 1 && gone >= 0) { // the sea's lens turns sideways with her: for a while the carpet stays before it, then it lets it go
        const fly = soft(0, 5.6, t), hold = ease(0, 3, t) * (1 - ease(7.2, 10.4, t)), dx = -e.position.x * hold, dy = 6 * fly, dz = AWAY * fly
        e.position.x += dx; e.position.y += dy; e.position.z += dz; e.updateMatrixWorld(); for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz } }
      u.uOwn.value = own; u.uOut.value = k
      for (const m of shell) m.visible = own < .995 || gone >= 0
      if (openSea <= .002) { dome.visible = ground.visible = seated.visible = flame.visible = petals.visible = roll.visible = caps.visible = false; for (const m of trees) m.visible = false } // no sky, no ground, while it is shut
      const c = u.uHerAt.value, l = u.uHerLight.value
      if (she) c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own))
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      l.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
    }}
  step({dt: 0, music: EMPTY}); ready = true; site.see(eye, 1, 1)
  return {scene, eye, place: site, step, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const r of res) r.dispose() }}
}
