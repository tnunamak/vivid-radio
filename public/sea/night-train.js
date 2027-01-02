// A night train comes over a plain under a hand of water. In the sea it is a place: a small old station hall stands alone in the dark like a lantern, its open
// end a high arch of iron and glass with a clock over it, and under the arch the platform, the rails and the waiting train; through its far arch, open from
// the first moment, the evening sea. She swims in through the arch; on the release she glides out under the far arch and the hall is gone behind her, and on
// the way back it stands lit again, a chain of lit windows climbing out of its far end. On the release its rails lift off the ground and it
// climbs in one great slow curve, and what
// looked like stars were the headlamps of other trains all along: a wheel of lit windows round the height of the sky.
import {share} from "./night-join.js"
import {createLookBack} from "./night-leave.js"
import {CAR, CAR_NEAR, CAR_SKY, DOME, GLOW_NEAR, GLOW_SKY, LINES, LONG, LOOSE, PLACE, RINGS, STARS, WATER} from "./night-train-shaders.js"
import {COACH, LAMP, coach, engine, hall, platform, strips, way} from "./night-train-kit.js"
import {createHer} from "./night-her.js"
import {createFolk} from "./night-folk.js"
import {Numbers, built} from "./night-pieces.js"
export const about = {name: "train", says: "a night train climbs off the water into a sky that was full of trains all along"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * (3 - 2 * x) }, soft = (a, b, x) => { const k = sat((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10) }, ease2 = (a, b, x) => ease((x - a) / (b - a))
const LOOP = -74, HUB = [0, 138, -330], LEAN = .30, CARS = 9 // the loop of rail on the water; the middle of the wheel; coaches of our train

export function* create({THREE, renderer, quality, random, seed, width, height, plan, kept = []}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .5, 2600), rnd = random ?? (() => .5), keep = x => { kept.push(x); return x }
  const u = Object.fromEntries(Object.entries({uT: 0, uSeed: (seed ?? 17) % 97, uRose: 1, uLow: 0, uRun: 1, uReach: 0, uFlip: 1, uPx: 800, uTurn: 0, uWake: 0, uRest: 0, uLift: 0, uReveal: 0, uSolid: 0, uHeadS: 0, uTail: CARS * COACH, uWait: 1, uLampOn: 1, uOwn: 1, uOpen: 1, uHallLit: 1, uLeftK: 0, uDepart: 0, uDay: 1, uShut: 1}).map(([k, value]) => [k, {value}]))
  const by = new THREE.Vector3(0, 4, -8), her = createHer(THREE, {by, reach: 7}); Object.assign(u, her.u)
  Object.assign(u, {uCam: {value: new THREE.Vector3()}, uHead: {value: new THREE.Vector3()}, uLamp: {value: new THREE.Vector3()}, uRes: {value: new THREE.Vector2(width, height)}, uMirror: {value: null}, uLong: {value: null}})
  const shade = ([vertexShader, fragmentShader], more) => keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more})), ROOM = {...u, uDay: {value: 1}, uShut: {value: 1}} /* what stands there whether the evening does or not: the hall and its train */, SHEET = {transparent: true, premultipliedAlpha: true}, LIGHT = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true}, INK = {transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide}
  const put = (thing, order = 0) => { thing.frustumCulled = false; thing.renderOrder = order; scene.add(thing); return thing }

  // what is not in the mirror
  const dome = put(new THREE.Mesh(keep(new THREE.SphereGeometry(1900, 32, 20).scale(-1, 1, 1)), shade(DOME, {...SHEET, depthWrite: false})), -3) // turned inside out, so that it can have one shader with the water
  const sea = keep(new THREE.PlaneGeometry(3600, 1940, 1, 2).rotateX(-Math.PI / 2)); [-1850, -22, 90].forEach((z, i) => { sea.attributes.position.setZ(i * 2, z); sea.attributes.position.setZ(i * 2 + 1, z) }) // two sheets: the evening sea behind the hall, and the water beside its floor, which is seen only on the way in
  const water = put(new THREE.Mesh(sea, shade(WATER, SHEET)), -4)
  const spots = (rows, count) => { const g = keep(new THREE.BufferGeometry()); for (const [name, [size, list]] of Object.entries(rows)) g.setAttribute(name, new THREE.BufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size)); if (count) g.setDrawRange(0, count); return g }
  const sown = {position: [3, []], aStar: [2, []]}
  for (let i = 0; i < 520; i++) { const az = (rnd() - .5) * 2.6, h = .07 + .85 * rnd(), flat = Math.sqrt(1 - h * h); sown.position[1].push(Math.sin(az) * flat * 1800, h * 1800, -Math.cos(az) * flat * 1800); sown.aStar[1].push(Math.pow(rnd(), 1.9) * ease((h - .05) / .2), rnd()); if (i % 128 === 127) yield "stars" }
  const stars = put(new THREE.Points(spots(sown), shade(STARS, LIGHT)), -2), unseen = [dome, water, stars]; yield "stars"

  // the way: a long winding line from the horizon, the loop, one turn and a quarter up, and away to the middle of the wheel
  const points = [[84, .25, -470], [56, .25, -412], [6, .25, -356], [-34, .25, -300], [-32, .25, -240], [4, .25, -198], [22, .25, -162], [8, .25, -131], [-8, .25, -106], [-14.2, .25, -84]], first = points.length, TURN = Math.PI * 2.5
  for (let i = 0; i <= 44; i++) { const a = -Math.PI / 2 + (TURN + Math.PI / 2) * i / 44, r = 14.6 + 1.4 * sat(a / TURN); points.push([Math.sin(a) * r, .25, LOOP + Math.cos(a) * r]) }
  // from the top of the turn it curls over, like a fern, into the eye of the wheel
  const climb = [[13.5, -98, 50], [0, -120, 69], [-13, -152, 88], [-15, -205, 110], [-5, -272, 130], [0, -345, 142], [3, -430, 152], [0, -560, 168]]; for (const [x, z] of climb) points.push([x, .25, z])
  // how high each metre will stand: found by the place along the points
  const flat = yield* way(THREE, points), P = new THREE.Vector3(), marks = []; { let s = 0, was = points[0], n = 0; for (const p of points) { let best = s, near = 1e9; const reach = Math.hypot(p[0] - was[0], p[2] - was[2]) * 1.35 + 3; was = p; for (let k = s; k < Math.min(flat.length, s + reach); k += .5) { const d = flat.at(k, 0, P).distanceToSquared(Q(p)); if (d < near) { near = d; best = k } } marks.push(s = best); if (++n % 4 === 0) yield "the way" } } function Q(p) { return new THREE.Vector3(...p) }
  const LIFTS = marks[first + Math.round(44 * .5 / 3)], TOP = marks[first + 44]
  const tall = (() => { const at = [], h = []; for (let i = 0; i <= 12; i++) { const k = i / 12; at.push(LIFTS + (TOP - LIFTS) * k); h.push(37 * k * k * 1.35 / (k + .35)) } climb.forEach((c, i) => { at.push(marks[first + 45 + i]); h.push(c[2]) });
    return s => { if (s <= at[0]) return 0; let i = 1; while (i < at.length - 1 && at[i] < s) i++; const a = h[i - 1], b = h[i], w = at[i] - at[i - 1] || 1, f = sat((s - at[i - 1]) / w), m0 = i > 1 ? (b - h[i - 2]) / (at[i] - at[i - 2] || 1) * w : 0, m1 = i < at.length - 1 ? (h[i + 1] - a) / (at[i + 1] - at[i - 1] || 1) * w : 0; return (2 * f ** 3 - 3 * f * f + 1) * a + (f ** 3 - 2 * f * f + f) * m0 + (3 * f * f - 2 * f ** 3) * b + (f ** 3 - f * f) * m1 } })()
  const line = yield* way(THREE, points, tall)
  u.uSolid.value = LIFTS + 98

  // every line there is
  const rows = {aA: [3, new Numbers()], aB: [3, new Numbers()], aEnds: [4, new Numbers()], aWay: [1, new Numbers()]}, A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  const stroke = (a, b, ha, hb, wide, kind, s = 0) => { rows.aA[1].push(a.x, a.y, a.z); rows.aB[1].push(b.x, b.y, b.z); rows.aEnds[1].push(ha, hb, wide, kind); rows.aWay[1].push(s) }, across = (on, s, lift) => S.crossVectors(UP, T.subVectors(on.at(s + .6, lift, B), on.at(s - .6, lift, A))).normalize()
  for (const side of [-.8, .8]) { const a = new THREE.Vector3(), b = new THREE.Vector3(); let has = false, n = 0; for (let s = 1, step; s < line.length - 1; s += step) { step = s > TOP + 20 ? 7 : s > marks[first - 3] ? 1.5 : 4; across(line, s, 0); line.at(s, 0, b).addScaledVector(S, side); if (has) stroke(a, b, line.rise(s - step), line.rise(s), .13, 1, s); a.copy(b); has = true; if (++n % 64 === 0) yield "rails" } }
  { let n = 0; for (let s = marks[first - 2]; s < TOP + 24; s += 1.5) { across(line, s, 0); const at = line.at(s, 0, P), a = at.clone().addScaledVector(S, -1.35), b = at.clone().addScaledVector(S, 1.35); a.y = b.y = .14; stroke(a, b, line.rise(s), line.rise(s), .22, 2, s); if (++n % 32 === 0) yield "sleepers" } }
  { let before = null; for (let s = 24; s < marks[first] - 6; s += 21) { across(line, s, 0); const foot = line.at(s, 0, P).clone().addScaledVector(S, 3.4), top = foot.clone(); foot.y = -.2; top.y = 6.6 + rnd() * .5; top.x += (rnd() - .32) * 1.5; top.z += (rnd() - .5) * 1; stroke(foot, top, 0, 0, .17, 0)
    const l = top.clone().addScaledVector(S, -.8), r = top.clone().addScaledVector(S, .8); l.y = r.y = top.y - .5; stroke(l, r, 0, 0, .13, 0)
    if (before) for (const [a, b] of [[before[0], l], [before[1], r]]) { const from = new THREE.Vector3().copy(a), to = new THREE.Vector3(); for (let k = 1; k <= 6; k++) { to.lerpVectors(a, b, k / 6); to.y -= Math.sin(k / 6 * Math.PI) * .9; stroke(from, to, 0, 0, .035, 0); from.copy(to) } } before = [l, r]; yield "poles" } }
  const lines = put(new THREE.Mesh(keep(yield* strips(THREE, rows)), shade(LINES, INK)), 3); yield "lines"

  // the wheel: rings round one middle, each with its trains; the further off, the sooner it wakes
  const rings = {aA: [3, new Numbers()], aB: [3, new Numbers()], aPhase: [4, new Numbers()], aWhen: [2, new Numbers()]}, all = {mid: [], ring: [], ride: []}
  const sizes = [[46, 2], [58, 3], [72, 3], [89, 4], [108, 4], [131, 5], [158, 6], [190, 7], [228, 8], [275, 9], [335, 10], [410, 12]]
  const wakes = d => 2.5 * (1 - sat((d - 150) / 520)), place = (r, lean, roll, f, out) => { const x = Math.sin(f) * r, z = Math.cos(f) * r, y = z * Math.sin(lean), zz = z * Math.cos(lean); return out.set(HUB[0] + x * Math.cos(roll) - y * Math.sin(roll), HUB[1] + x * Math.sin(roll) + y * Math.cos(roll), HUB[2] + zz) }
  for (const [r, trains] of sizes) { const lean = Math.min(LEAN + (rnd() - .5) * .20, Math.asin(Math.min(1, 86 / r))), roll = (rnd() - .5) * .30 * Math.min(1, 110 / r), speed = 6.5 + r * .045, start = rnd() * 6.28, cars = 7, parts = Math.round(56 + r * .32), a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let k = 0; k < parts; k++) { const f = k / parts * Math.PI * 2, g = (k + 1) / parts * Math.PI * 2; place(r, lean, roll, f, a); place(r, lean, roll, g, b); rings.aA[1].push(a.x, a.y, a.z); rings.aB[1].push(b.x, b.y, b.z); rings.aPhase[1].push((f + g) / 2, trains, start, speed / r); rings.aWhen[1].push(wakes(a.length()), cars * COACH / r) }
    for (let t = 0; t < trains; t++) { const f = start + t / trains * Math.PI * 2, d = place(r, lean, roll, f, a).length(), strength = Math.pow(rnd(), .8), own = 4 + Math.floor(rnd() * 5); for (let c = 0; c < own; c++) { all.mid.push(...HUB); all.ring.push(r, lean, roll, speed); all.ride.push(f, c * COACH, wakes(d), strength) } } yield "the wheel" }
  const ringMesh = put(new THREE.Mesh(keep(yield* strips(THREE, rings)), shade(RINGS, INK)), 2); yield "rings"
  const body = keep(yield* coach(THREE)), front = keep(yield* engine(THREE)), instanced = (from, lists) => { const g = keep(new THREE.InstancedBufferGeometry()); g.instanceCount = lists.mid.length / 3; for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); for (const [name, list, size] of [["aMid", lists.mid, 3], ["aRing", lists.ring, 4], ["aRide", lists.ride, 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); return g }
  const carSky = shade([CAR_SKY, CAR], {side: THREE.DoubleSide}), carNear = shade([CAR_NEAR, CAR], {side: THREE.DoubleSide}), carRoom = shade([CAR_NEAR, CAR], {side: THREE.DoubleSide, uniforms: ROOM})
  const skyCoaches = put(new THREE.Mesh(instanced(body, all), carSky)); yield "sky trains"; const skyGlow = put(new THREE.Points(spots({position: [3, new Array(all.mid.length).fill(0)], aMid: [3, all.mid], aRing: [4, all.ring], aRide: [4, all.ride]}), shade(GLOW_SKY, LIGHT)), 4); yield "sky trains"

  // our train
  const M = new THREE.Matrix4(), some = (from, count, stuff = carNear) => { const g = keep(from.clone()), glow = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1); g.setAttribute("aGlow", glow); const m = put(new THREE.InstancedMesh(g, stuff, count)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); keep(m); return m }
  const coaches = some(body, CARS), engines = some(front, 1), GLOWS = CARS + 4, glowAt = new Float32Array(GLOWS * 3), spot = new Float32Array(GLOWS * 4), hue = new Float32Array(GLOWS * 3), glows = put(new THREE.Points(spots({position: [3, glowAt], aSpot: [4, spot], aHue: [3, hue]}), shade(GLOW_NEAR, LIGHT)), 5)
  const shine = (i, p, lift, size, least, much, r, g, b) => { glowAt[i * 3] = p.x; glowAt[i * 3 + 1] = p.y + lift; glowAt[i * 3 + 2] = p.z; spot[i * 4] = size; spot[i * 4 + 1] = least; spot[i * 4 + 2] = much; hue[i * 3] = r; hue[i * 3 + 1] = g; hue[i * 3 + 2] = b }
  const stand = (on, s, lift, sway) => { on.at(s - 3.4, lift, A); on.at(s + 3.4, lift, B); T.subVectors(B, A).normalize(); S.crossVectors(UP, T).normalize(); S.y += sway; S.normalize(); const U = V.crossVectors(T, S); P.addVectors(A, B).multiplyScalar(.5); return M.makeBasis(S, U, T).setPosition(P) }, V = new THREE.Vector3()

  // the platform inside the loop: the train passes before it, and then nobody waits there any more
  const place0 = put(new THREE.Mesh(keep(yield* platform(THREE)), shade(PLACE, {side: THREE.DoubleSide, transparent: true}))); place0.position.set(-7.5, 0, LOOP + 7.4); place0.rotation.y = -.42; place0.scale.setScalar(1.16); place0.updateMatrixWorld(); u.uLamp.value.set(...LAMP).applyMatrix4(place0.matrixWorld)
  const hallMesh = put(new THREE.Mesh(keep(yield* hall(THREE)), shade(PLACE, {side: THREE.DoubleSide, transparent: true, uniforms: ROOM})), 2); yield "the hall"
  // who is in the hall: at the end of the wet floor, beside the rails, an old one and a child look out over the water, and the child waves to the trains; a traveller waits under the lamp, somebody sits on the bench
  const folk = yield* createFolk(THREE, {count: 4, seed: seed ?? 17, kinds: [3, 2, 1, 4], glow: false, order: 2.5}); scene.add(folk.group); kept.push(folk); folk.uniforms.uHerAt = u.uHerAt; folk.uniforms.uHerLight = u.uHerLight
  folk.uniforms.uSide.value.set(.55, .45, .70); folk.uniforms.uSky.value.set(.050, .050, .105); folk.uniforms.uRim.value.set(.52, .24, .25)
  folk.set(0, {at: [3.45, .065, -17.6], turn: 3.35, tall: 1.66, kind: 3, act: "stand"}); folk.set(1, {at: [2.55, .065, -18.0], turn: 2.95, tall: 1.16, kind: 2, act: "wave"}); folk.set(2, {at: [13.5, 1.03, -6.62], turn: -.1, tall: 1.68, kind: 1, act: "sit"}); folk.set(3, {at: [10.0, .955, -9.7], turn: -.6, tall: 1.78, kind: 4, act: "stand", coat: [.42, .36, .25]})
  const waiting = some(body, 3, carRoom), waitingEngine = some(front, 1, carRoom), chain = some(body, 6, carRoom); chain.visible = false
  let here = LIFTS; { let near = 1e9; for (let s = marks[first - 1]; s < LIFTS + 10; s++) { const d = line.at(s, 0, P).distanceTo(place0.position); if (d < near) { near = d; here = s } } }

  // drops and steam: born here, and then their own way in the shader
  const DROPS = 620, PUFFS = 84, LOOSES = DROPS + PUFFS, born = new Float32Array(LOOSES * 3), move = new Float32Array(LOOSES * 3), go = new Float32Array(LOOSES * 4).fill(-99), loose = put(new THREE.Points(spots({position: [3, born], aMove: [3, move], aGo: [4, go]}), shade(LOOSE, LIGHT)), 6); let drop = 0, puff = 0, owedDrops = 0, owedPuffs = 0
  for (let i = 0; i < LOOSES; i++) { go[i * 4 + 1] = 1; go[i * 4 + 3] = i < DROPS ? 0 : 1 }
  let dice = ((seed ?? 17) * 2654435761) >>> 0; const roll = () => { dice = (dice * 1664525 + 1013904223) >>> 0; return dice / 4294967296 }
  const free = (i, x, y, z, a, b, c, t, life, size) => { born[i * 3] = x; born[i * 3 + 1] = y; born[i * 3 + 2] = z; move[i * 3] = a; move[i * 3 + 1] = b; move[i * 3 + 2] = c; go[i * 4] = t; go[i * 4 + 1] = life; go[i * 4 + 2] = size }

  share(scene.children.filter(o => o.isPoints).map(o => o.material)) // one shader for all lights, for most phones stop for every one
  share([lines.material, ringMesh.material]) // and one for every line there is, the rails of the ground and of the sky together
  // the mirror
  const target = () => keep(new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, depthBuffer: true})), mirror = target(), long = target(); u.uMirror.value = mirror.texture; u.uLong.value = long.texture
  const pull = {scene: new THREE.Scene(), eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)}, sheet = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), shade(LONG, {...SHEET, depthTest: false, depthWrite: false, uniforms: {uMirror: {value: mirror.texture}}})); sheet.frustumCulled = false; pull.scene.add(sheet)
  share([water.material, sheet.material, dome.material]) // the sky, the water and the sheet that draws its mirror long share one shader
  let tallPx = height; const fit = (w, h) => { tallPx = h; eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect < 1 ? 56 : 46; eye.updateProjectionMatrix(); u.uRes.value.set(w, h); u.uPx.value = h * .5 * eye.projectionMatrix.elements[5]; for (const t of [mirror, long]) t.setSize(Math.max(2, Math.ceil(w / 2)), Math.max(2, Math.ceil(h / 4))) }; fit(width, height); yield* built(renderer, pull.scene, pull.eye, long)

  // the journey. The song's plan says when the release will be, so that the train is at the loop then; the music itself lets it go
  let due = plan ? plan.findIndex(r => r.release > .15) : -1; if (due < 0) due = 24 * 60
  let n = 0, t = 0, departT = 0, depart = 0, leftS = -1, seenOwn = 0, s = Math.max(CARS * COACH * .3, LIFTS - 4 - due / 60 * 11.5), v = 11.5, gone = 0, full = 0, rest = 0, low = 0, lift = 0, tilt = 0
  const toward = (now, goal, rate, dt) => now + (goal - now) * (1 - Math.exp(-dt * rate))
  // The waiting train stands at the platform, engine toward the far arch. It does not leave by the clock: only when she is on her way out (see with own < 1
  // after the release) does it draw out of the far end and climb, its coaches and a chain of lit windows behind it, inside the box.
  // Behind the hall it bends to the right, climbs, and comes back over the roof, so that from before the station one sees its lit side and never its dark end.
  const overRoof = yield* way(THREE, [[-6.5, .25, -24], [-6, 1, -34], [0, 4, -46], [9, 10, -51], [14, 18, -48], [11, 25.5, -43], [2, 30, -42], [-7, 33, -44], [-13.5, 36.5, -48]])
  const pathAt = (d, out) => d <= 0 ? out.set(-6.5, .25, -24 - d) : overRoof.at(d, 0, out)
  const standAt = d => { pathAt(d, P); pathAt(d + 1.2, B); pathAt(d - 1.2, A); T.subVectors(B, A).normalize(); S.crossVectors(UP, T).normalize(); const U = V.crossVectors(T, S); return M.makeBasis(S, U, T).setPosition(P) }
  function placeWaiting() {
    const run = depart * (overRoof.length - 1.5)
    for (let i = 0; i < 4; i++) { standAt(run - i * COACH); (i ? waiting : waitingEngine).setMatrixAt(i ? i - 1 : 0, M); (i ? waiting : waitingEngine).geometry.attributes.aGlow.array[i ? i - 1 : 0] = .92 }
    for (let j = 0; j < 6; j++) { const d = run - (4 + j) * COACH; if (d > 0) standAt(d); else M.makeScale(0, 0, 0); chain.setMatrixAt(j, M); chain.geometry.attributes.aGlow.array[j] = .85 * ease(d / 9) * (1 - j * .09) }
    chain.visible = depart > .02
    for (const g of [waiting, waitingEngine, chain]) { g.instanceMatrix.needsUpdate = true; g.geometry.attributes.aGlow.needsUpdate = true }
    u.uDepart.value = depart
  }
  // As a place in the sea: from outside only the hall, its platform and the waiting train; no sky, no water, nothing that fills the picture. Inside, the
  // hall is round her and its glass is clearer. see() is not called while she is inside, so step() ends by calling it for the inside picture.
  const AWAY = 100, SHUT = [-17.5, -2, -32, 17.5, 26, 12], WIDE = [-17.5, -2, -58, 17.5, 42, 12] // metres the lens flies back on the way out; what is seen of the hall, and of the hall with the chain climbing out of it
  // The people are drawn only where one can read them: within READ metres of the lens, and not while it is beyond them. Further off they are neither drawn nor moved.
  const lookBack = createLookBack(THREE), READ = 60, THERE = -17.6; let lensZ = 0, since = 99
  const site = {gate: [0, 7, 10], box: SHUT.slice(), stay: false, glow: .2,
    see(e, own, open, she) {
      // The way out, as the finished music box does it: left counts from when own first falls after the release, and the sea's lens is flown back
      // before the whole hall, so that from 18 s after the release the picture is never empty. Then the hall has its place, and she swims past it.
      if (own < 1 && leftS < 0) { if (gone && own < seenOwn - 1e-5 && seenOwn > .5) { leftS = 0; if (!departT) departT = 1e-4 } seenOwn = own }
      const k = leftS < 0 ? 0 : ease2(.3, 3.3, leftS); u.uLeftK.value = k
      if (own < 1 && leftS >= 0) { lookBack.from(e, leftS); const fly = soft(0, 5.6, leftS); e.position.x *= 1 - ease2(0, 3, leftS); e.position.y += 7 * fly; e.position.z += AWAY * fly; const {x: dx, y: dy, z: dz} = lookBack.to(e)
        for (let i = 0; i < 6; i++) site.box[i] = WIDE[i] - [dx, dy, dz][i % 3]
        if (she) { she.x += dx; she.y += dy; she.z += dz } }
      else if (leftS < 0) for (let i = 0; i < 6; i++) site.box[i] = SHUT[i]
      if (own < 1) { lensZ = e.position.z; since = 0 }
      u.uOwn.value = own; u.uOpen.value = open; u.uHallLit.value = (1.3 - .3 * own) * (1 + .3 * depart) * (1 + .25 * k); u.uCam.value.copy(e.position)
      // The evening in the arch comes in two steps: first it is a dark that closes before the sea, whole and even, then the light rises in it. So it is never there all at once, over no sea, and nothing shines through anything else.
      // On the way out it stays lit, with its trains, until the station stands closed before it, and then it goes as it is, all of it as one picture
      const day = u.uDay.value = leftS < 0 ? ease2(.34, 1, open) : 1, shut = u.uShut.value = leftS < 0 ? ease2(0, .36, open) : 1 - ease2(3.1, 4.3, leftS) ** 2; dome.visible = shut > .003; water.visible = dome.visible && day > .002 // while it is dark the dome alone closes all of it
      for (const o of [stars, lines, ringMesh, skyCoaches, skyGlow, coaches, engines, glows, loose, place0]) o.visible = water.visible
      // On the way in the lens may still stand eighty metres out: floor, rails and water reach under it, else they end in a straight edge with black below.
      u.uReach.value = leftS < 0 ? 57 * open * (2 - open) : 21 * open * (1 - k); sea.setDrawRange(0, leftS < 0 && own < 1 ? 12 : 6)
      const hallGone = gone > 2.5 && leftS < 0 // after the release she has glided out under the far arch; nothing of the hall until she leaves, when it stands again
      hallMesh.visible = waiting.visible = waitingEngine.visible = !hallGone; folk.group.visible = !hallGone && e.position.z > THERE - 1 && read > 0; chain.visible = depart > .02 && !hallGone
      const c = u.uHerAt.value; if (she) c.set(she.x + (her.at.x - she.x) * own, she.y + (her.at.y - she.y) * own, she.z + (her.at.z - she.z) * own, 1.15 + (her.radius - 1.15) * own)
      else c.set(her.at.x, her.at.y, her.at.z, her.radius * her.here)
      u.uHerLight.value.w = 1 / (Math.max(.01, c.w) * her.reach) ** 2
    }}
  let read = 1
  placeWaiting()
  function step({dt, music, her: h}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); const m = music ?? {}; n++; t += dt; low = toward(low, sat(m.low), 1.2, dt); if (sat(m.release) > .15 && !gone) gone = 1e-4; if (gone) gone += dt
    full = toward(full, gone ? sat(m.after) : 0, .9, dt); if (leftS >= 0) { leftS += dt; rest = Math.min(1, rest + dt / 6) } // nothing of the great picture fades by the clock, however long she stays: only her leaving begins the way back
    const left = (due - n) / 60, want = gone ? 19 + 13 * ease((s - TOP) / 90) : left > .5 ? Math.max(3, Math.min(20, (LIFTS - 4 - s) / left)) : 9
    v = toward(v, want, gone ? .9 : 1.5, dt); s = Math.min(line.length - 12, s + v * dt); lift = ease(gone / 4.2); tilt = toward(tilt, gone ? 1 : 0, .55, dt); if (departT) { departT += dt; depart = ease(departT / 6) } placeWaiting()
    since++; const near = since > 40 || lensZ - THERE < READ // 40 steps without the sea's lens: she is inside
    if (near) read = 1; else if (read > 0) read = Math.max(0, read - dt * .8) // time enough to fade, then they rest
    if (read > 0 && (gone <= 2.5 || leftS >= 0)) { const warm = u.uHallLit.value, show = near ? 1 : 0; folk.uniforms.uColour.value.set(1.05 * warm, .60 * warm, .30 * warm); folk.set(0, {act: gone && leftS < 0 ? "look up" : "stand", show}); folk.set(1, {act: gone && leftS < 0 ? "look up" : "wave", show}); folk.set(2, {show}); folk.set(3, {show}); folk.step(t) }
    u.uT.value = t; u.uLow.value = low; u.uTurn.value += dt * (.12 + .88 * ease(gone / 4)); u.uWake.value = gone; u.uRest.value = rest; u.uLift.value = lift; u.uReveal.value = gone ? LIFTS + 40 + gone * 105 : 0; u.uHeadS.value = s + 4; u.uRose.value = 1 - .38 * tilt; u.uWait.value = s > here + 34 ? 0 : 1; u.uLampOn.value = .85 + .1 * low
    const bright = .86 + .2 * low, out = 1 - ease(rest * 1.5 - .5)
    if (u.uShut.value > .003 || leftS < 0) { // once the sky of the inside is gone nobody sees its trains, and they are not reckoned either
    for (let i = 0; i < CARS + 1; i++) { stand(line, s - i * COACH, lift, Math.sin(t * 1.7 + i * 1.3) * .006); i ? coaches.setMatrixAt(i - 1, M) : engines.setMatrixAt(0, M); const a = (i ? coaches : engines).geometry.attributes.aGlow; a.array[i ? i - 1 : 0] = bright * (i ? ease(out * 2 - i * .1) : 1); if (i === CARS) shine(i - 1, P.addScaledVector(T, -5.5 * rest), 2.3, 15 - 9 * rest, 3 + 9 * rest, .08 * bright + .62 * rest, 1 + .9 * rest, .40 + .7 * rest, .10 + .36 * rest); else if (i) shine(i - 1, P, 2.3, 15, 3, .08 * bright * out, 1, .40, .10); else { u.uHead.value.copy(P); shine(CARS, P.addScaledVector(T, 5), 3.3, 6, 13, .7, 1.9, 1.12, .48); shine(CARS + 1, P, 3.3, 34, 44, .055, 1, .48, .16) } }
    shine(CARS + 2, u.uLamp.value, 0, 7, 9, .62, 1.3, .58, .17); shine(CARS + 3, u.uLamp.value, -1, 1, 1, 0, 0, 0, 0) // no large pale disc of lamplight hanging in the picture
    for (const g of [coaches, engines]) { g.instanceMatrix.needsUpdate = true; g.geometry.attributes.aGlow.needsUpdate = true } for (const k of ["position", "aSpot", "aHue"]) glows.geometry.attributes[k].needsUpdate = true
    // water from the wheels while it climbs; steam always
    let fresh = false; const sheds = gone && s - LIFTS > 6 ? Math.exp(-Math.max(0, s - LIFTS - 110) * .012) * (1 - rest) : 0; owedDrops += dt * 260 * sheds
    for (; owedDrops >= 1; owedDrops--) { const back = s + 3 - roll() * CARS * COACH; if (line.rise(back) * lift < .5) continue; across(line, back, lift); line.at(back, lift, P); const side = (roll() < .5 ? -1 : 1) * (.8 + roll() * .4); free(drop, P.x + S.x * side, P.y, P.z + S.z * side, T.x * 2 + (roll() - .5), -.3 - roll(), T.z * 2 + (roll() - .5), t, 1.5 + roll() * 1.4, .13 + .22 * roll() * roll()); drop = (drop + 1) % DROPS; fresh = true }
    for (owedPuffs += dt * 13 * (1 - .8 * rest); owedPuffs >= 1; owedPuffs--) { stand(line, s, lift, 0); free(DROPS + puff, P.x + T.x * 3.5, P.y + 4.9, P.z + T.z * 3.5, T.x * v * .25 + (roll() - .5) * .8, 1.1 + roll() * .6, T.z * v * .25 + (roll() - .5) * .8, t, 4.5 + roll() * 1.5, .7 + .6 * roll()); puff = (puff + 1) % PUFFS; fresh = true }
    if (fresh) for (const k of ["position", "aMove", "aGo"]) loose.geometry.attributes[k].needsUpdate = true
    }
    // we stand still and look up
    const up = ease(tilt), x = Math.sin(t * .09) * .9, glide = gone ? soft(0, 2.2, gone) : 0 // on the release she and the lens glide out under the far arch (z = -28) in the first two seconds
    by.z = -8 - 29 * glide // her place glides with her, so she is not left behind in the hall
    eye.position.set(x, 4 + .25 * Math.sin(t * .21) + 1.2 * up, 3 - Math.min(3, t * .07) + 4 * up - 41 * glide); eye.lookAt(x * .7 + Math.sin(t * .13) * up * 1.2, eye.position.y - 3 + (17.5 + 1.2 * Math.sin(t * .17)) * up, eye.position.z - 100); u.uCam.value.copy(eye.position); dome.position.set(eye.position.x, 0, eye.position.z); stars.position.copy(dome.position); her.step(h, eye, dt); site.see(eye, 1, 1)
  }
  return {scene, eye, step, place: site,
    draw() { if (u.uOpen.value < .99) return; const was = renderer.getRenderTarget(); eye.updateMatrixWorld(); const stood = hallMesh.visible; hallMesh.visible = folk.group.visible = false; /* the hall has a floor of its own, and the water begins behind it */ for (const o of unseen) o.visible = false; u.uFlip.value = -1; u.uPx.value *= .5
      try { renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(mirror); renderer.render(scene, eye) } finally { hallMesh.visible = folk.group.visible = stood; for (const o of unseen) o.visible = true; u.uFlip.value = 1; u.uPx.value = tallPx * .5 * eye.projectionMatrix.elements[5] }
      renderer.setRenderTarget(long); renderer.render(pull.scene, pull.eye); renderer.setRenderTarget(was) },
    resize: fit, dispose() { for (const x of kept) x.dispose() }}
}
