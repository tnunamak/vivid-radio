// Somebody with a lantern stands at the end of a jetty on a black pool at the end of dusk. The pool is metal, and it is alive: spires as tall as towers rise out of it one after the other,
// lean together over the small light like a crown, open as one dark flower, and sink back without a sound. After Sachiko Kodama's ferrofluid works.
// As a place in the sea it stands at three quarters of the measure it was drawn in, so the somebody is a person and the opened crown is some 58 m across: a dark bowl of pool on the water,
// ringed from the first by horns of the same metal, the two at the gate tallest, the jetty running in between them to the lantern, and behind it the crown. She comes in over the jetty;
// the horns she can see stay standing, those behind her lens keep down to small cones, and afterwards the crown sinks slowly to half and stays standing, lit, with the pool round it.
import {LAMP_FS, LAMP_VS, POOL_FS, POOL_VS, SCALE, SKIN_FS, SKIN_VS, SOLID_FS, SOLID_VS} from "./night-ferro-shaders.js"
import {createHer} from "./night-her.js"
import {normals} from "./night-pieces.js"
export const about = {name: "ferro", says: "a lantern on a black pool: towers of living metal rise round it and close over it like a crown"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
// rings of spires from the lantern out: how many, how far, how tall, how thick, in the measure they were drawn in; SCALE turns it into the sea's metres
const RINGS = [[6, 9.5, 43, 3.3], [9, 16, 35, 3.5], [11, 23, 24, 3.2], [13, 30, 11, 2.5]], LAMP = [.92 * SCALE, 1.83 * SCALE, .06 * SCALE]

function* people(THREE) { // the jetty, the somebody and the lantern in one piece. kind: 0 wood, 1 skin, 2 coat, -1 light; and how far it moves in the wind
  const pos = [], nor = [], kind = [], put = (g, k, sway = () => 0) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); kind.push(k, sway(p.getY(i))) } g.dispose() }, box = (w, h, d, x, y, z, k = 0) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k)
  for (let i = 0; i < 41; i++) { box(1.7 + .16 * Math.sin(i * 7.1), .09, .62, .04 * Math.sin(i * 3.7), .62 + .03 * Math.sin(i * 5.3), -1 + i * .74); if (i % 5 === 1) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(.09, .11, 1.5 + .3 * Math.sin(i * 2.1 + s), 6).translate(s * .9, .45, -1 + i * .74), 0); if (i % 7 === 6) yield "jetty" } // planks to the gate, on two unbroken beams, with a pair of posts at the near end: it is a landing, not broken off
  for (const s of [-1, 1]) { box(.16, .14, 29.8, s * .78, .48, 13.8); put(new THREE.CylinderGeometry(.10, .12, 1.7, 6).translate(s * .9, .55, 28.6), 0) } yield "jetty"
  // the somebody: a long cloak with folds that trails a little, shoulders, a hood that falls to the nape, one arm that holds the lantern out
  const shape = [[.70, .50, 1], [.86, .455, 1], [1.1, .40, 1], [1.4, .35, 1.02], [1.7, .315, 1.06], [1.98, .305, 1.14], [2.17, .315, 1.24], [2.30, .30, 1.26], [2.39, .225, 1.2], [2.47, .13, 1], [2.56, .11, 1]], round = 30, at = (row, i) => { const [y, w, wide] = shape[row], a = i / round * Math.PI * 2, low = Math.max(0, 1 - (y - .7) / 1.5), fold = .15 * low ** 1.15 * Math.sin(a * 6 + y * 1.1) + .07 * low * Math.sin(a * 11 + 2), trail = .34 * low * low * Math.max(0, Math.cos(a)) ** 2; return [Math.sin(a) * w * wide * (1 + fold), y - .03 * low * Math.sin(a * 6 + 1), Math.cos(a) * w * .78 * (1 + fold + trail)] }
  const cp = [], ci = []; for (let j = 0; j < shape.length; j++) for (let i = 0; i <= round; i++) cp.push(...at(j, i)); for (let j = 0; j + 1 < shape.length; j++) for (let i = 0; i < round; i++) { const a = j * (round + 1) + i, b = a + round + 1; ci.push(a, a + 1, b, a + 1, b + 1, b) }
  const cloak = new THREE.BufferGeometry(); cloak.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3)); cloak.setIndex(ci); cloak.computeVertexNormals(); put(cloak, 2, y => Math.max(0, 1.7 - y) * .8); yield "somebody"
  const limb = (a, b, r0, r1, k) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(.5); put(g.translate(m.x, m.y, m.z), k) }, ball = (x, y, z, r, k, sx = 1, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 12, 9); g.scale(sx, sy, sz); put(g.translate(x, y, z), k) }
  ball(0, 2.69, -.035, .155, 1, 1, 1.12, 1); ball(0, 2.71, .025, .20, 2, .95, 1.14, 1); limb([0, 2.68, .09], [0, 2.36, .15], .165, .10, 2); ball(.29, 2.24, 0, .125, 2)
  limb([.30, 2.25, 0], [.58, 1.99, -.05], .12, .105, 2); ball(.58, 1.99, -.05, .105, 2); limb([.58, 1.99, -.05], [.86, 2.11, .04], .115, .085, 2); ball(.91, 2.125, .055, .058, 1)
  { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([.27, 2.2, .02, .24, 1.45, .02, .60, 1.93, -.04, .24, 1.45, .02, .47, 1.62, -.02, .60, 1.93, -.04, .60, 1.93, -.04, .47, 1.62, -.02, .80, 2.03, .02], 3)); g.computeVertexNormals(); put(g, 2) } // the sleeve hangs from the arm
  box(.016, .16, .016, .92, 2.04, .06); put(new THREE.ConeGeometry(.15, .11, 8).translate(.92, 1.965, .06), 0); put(new THREE.CylinderGeometry(.085, .095, .19, 8).translate(.92, 1.82, .06), -1); put(new THREE.CylinderGeometry(.13, .13, .035, 8).translate(.92, 1.70, .06), 0); for (const [x, z] of [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]]) box(.014, .24, .014, .92 + x, 1.82, .06 + z); yield "somebody"
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2)); return g
}
// The vessel: the liquid swells over its rim, curls down and hangs there in long drops, and dark metal closes it below
function* vessel(THREE) {
  const N = 264, rim = [[33.2, -.3], [33.7, .10], [34.5, .30], [35.4, .30], [36.1, .02], [36.45, -.45]], rows = 8, body = [[33.6, -1.3], [33, -3], [30.6, -5.4], [25.5, -7.8], [17, -9.7], [8, -10.5], [.01, -10.7]], M = rim.length + rows + body.length, p = [], ix = [], hash = x => { x = Math.sin(x * 91.7 + 3.1) * 4375.85; return x - Math.floor(x) }
  const drops = Array.from({length: 31}, (_, j) => ({a: (j + .5 + .7 * (hash(j) - .5)) / 31 * Math.PI * 2, long: .7 + 5.6 * hash(j + 40) ** 2.1, wide: .060 + .050 * hash(j + 80)}))
  for (let i = 0; i <= N; i++) { const a = i % N / N * Math.PI * 2, sx = Math.sin(a), cz = Math.cos(a); let hang = .55 + .25 * Math.sin(a * 7 + 1) + .15 * Math.sin(a * 17); for (const d of drops) { let x = Math.abs(a - d.a); x = Math.min(x, Math.PI * 2 - x); hang += d.long * Math.max(0, 1 - x / d.wide) ** 2.3 }
    const put = (w, y) => p.push(sx * w, y, cz * w); for (const [w, y] of rim) put(w + .10 * Math.sin(a * 11) + .07 * Math.sin(a * 29), y)
    for (let j = 1; j <= rows; j++) { const t = j / rows; put(36.45 + .18 * Math.sin(t * 3.14) - .16 * hang * t * t - (j === rows ? .35 : 0), -.45 - hang * Math.min(1, t * 1.02)) } // it falls free, and its tip turns in
    for (const [w, y] of body) put(w, y); if (i % 12 === 11) yield "vessel" }
  for (let i = 0; i < N; i++) { for (let j = 0; j + 1 < M; j++) { const q = i * M + j; ix.push(q, q + 1, q + M, q + 1, q + M + 1, q + M) } if (i % 60 === 59) yield "vessel" }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); yield* normals(THREE, g); const n = g.attributes.normal, last = N * M; for (let j = 0; j < M; j++) { const x = n.getX(j) + n.getX(last + j), y = n.getY(j) + n.getY(last + j), z = n.getZ(j) + n.getZ(last + j); n.setXYZ(j, x, y, z); n.setXYZ(last + j, x, y, z) }
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2).map((_, i) => i % 2 ? 0 : 3), 2)); return g
}
export function* create({THREE, seed, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .4, 3000), held = [], by = new THREE.Vector3(1.9, 1.5, 12), her = createHer(THREE, {by, reach: 4})
  const u = {uT: {value: 0}, uSun: {value: 0}, uGlow: {value: .7}, uSeed: {value: seed % 97}, uLean: {value: 0}, uFlare: {value: 0}, uRun: {value: -1}, uLamp: {value: 1}, uOwn: {value: 1}, uOpen: {value: 1}, uDusk: {value: 1}, uLampAt: {value: new THREE.Vector3(...LAMP)}, uRing: {value: Array.from({length: 5}, () => new THREE.Vector4())}, ...her.u}
  // every shader hands out premultiplied colour, so that the picture can lie over the sea where it is not solid
  const add = (geometry, order, options) => { const material = new THREE.ShaderMaterial({uniforms: u, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...options}), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); held.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2); add(quad, 0, {vertexShader: POOL_VS, fragmentShader: POOL_FS, depthTest: false, depthWrite: false}); yield "pool"
  const spires = []; RINGS.forEach(([n, r, h, b], ring) => { for (let i = 0; i < n; i++) { let a = (i + .5 + (random() - .5) * .34) / n * Math.PI * 2; const lane = Math.asin(Math.min(1, 5.6 / r)); if (Math.cos(a) > 0) a = Math.min(Math.PI * 2 - lane, Math.max(lane, a)) /* none stands before the jetty: from the gate one sees who is there */; const open = smooth((Math.min(a, Math.PI * 2 - a) - .62) / .72) // toward us they stay low, so that we see who stands there
    spires.push({a, r: r * (1 + (random() - .5) * .13), h: h * (.84 + .32 * random()) * mix([.045, .06, .10, .21][ring], 1, open), b: b * (.88 + .24 * random()) * mix(.62, 1, open), ring, seed: random(), side: 1, late: 0, size: 0, speed: 0}) } })
  for (const s of spires) { s.late = .05 + 1.5 * (.62 * Math.abs(s.a - Math.PI) / Math.PI + .38 * (s.ring / 3)) + .25 * s.seed // those farthest from us first, then round both sides toward us
    s.front = smooth((Math.cos(s.a) - .35) / .55); const tall = s.ring === 3 && Math.cos(s.a) > .9 ? 18 + (s.seed - .5) * 2 : [13, 12, 11, 9.5][s.ring] + (s.seed - .5) * 2.4 // the horns it stands with from the first, in the sea's metres: a ring round the pool, the gate pair tallest
    s.horn = tall / (s.h * SCALE); if (s.front < .5) s.horn = Math.min(1, s.horn); s.size = s.horn } // behind and beside her a horn is never taller than its tower will be, so the crown only grows
  spires.sort((p, q) => q.r * Math.cos(q.a) - p.r * Math.cos(p.a)); const COUNT = spires.length // the nearest first, so that what they hide is never painted
  const around = 22, rows = 30, v = [], f = [], skin = new THREE.InstancedBufferGeometry(); for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) v.push(i / around * Math.PI * 2, Math.pow(j / rows, 1.35), 0)
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; f.push(a, a + 1, b, a + 1, b + 1, b) }
  skin.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); skin.setIndex(f); skin.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(spires.flatMap(s => [s.a, s.r, s.h, s.b])), 4)); skin.setAttribute("aHow", new THREE.InstancedBufferAttribute(new Float32Array(spires.flatMap(s => [s.seed, s.side, s.ring])), 3))
  const grow = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(THREE.DynamicDrawUsage); skin.setAttribute("aGrow", grow); skin.instanceCount = COUNT
  const look = flip => ({vertexShader: SKIN_VS(flip), fragmentShader: SKIN_FS(flip), transparent: true, side: THREE.DoubleSide}); yield "spires"; const under = add(skin, 2, look(true)); yield "spires"; const over = add(skin, 5, look(false))
  yield "spires"; const who = yield* people(THREE), solid = {vertexShader: SOLID_VS, fragmentShader: SOLID_FS, side: THREE.DoubleSide}; add(who, 6, solid).scale.setScalar(SCALE); yield "somebody"; add(who, 3, solid).scale.set(SCALE, -SCALE, SCALE)
  const halo = new THREE.InstancedBufferGeometry(); halo.index = quad.index; halo.setAttribute("position", quad.attributes.position); halo.setAttribute("aUp", new THREE.InstancedBufferAttribute(new Float32Array([1, -1]), 1)); halo.instanceCount = 2; add(halo, 7, {vertexShader: LAMP_VS, fragmentShader: LAMP_FS, depthWrite: false})

  yield "lantern"; const bowl = add(yield* vessel(THREE), .5, {...solid, depthWrite: true}); bowl.scale.setScalar(SCALE); yield "vessel"; const beats = new Float32Array(256) // the low notes of the last seconds, sixty a second
  let time = 0, mark = 0, since = -1, was = 0, home = 0, low = 0, thump = 0, build = 0, gather = 0, sun = 0, glow = .7, lastRing = 9, ring = 0, run = -1, stroke = 0, lit = 0, mine = null, phaseOwn = 0
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), throwRing = (from, strength) => { const r = u.uRing.value[ring]; ring = (ring + 1) % 5; r.set(from, strength, strength, 0); lastRing = 0 }
  // As a place in the sea: the gate is the gap between the two low front spires, over the end of the jetty. From outside only the pool disc, the crown and the lantern stand;
  // its sky and the rest of the pool come with `open`, and its own haze is almost nothing there, for the sea lays its own before it
  const site = {gate: [0, 2.8, 22], box: [-29.5, -8.5, -28, 29.5, 29, 27.5], glow: .3, stay: false,
    see(e, own, open, she) {
      if (!mine) return; if (she) phaseOwn = own; u.uOwn.value = own; u.uOpen.value = open; u.uDusk.value = mix(.30, 1, smooth(own)); bowl.visible = open < .999; u.uGlow.value = mix(Math.max(mine.glow, .95), mine.glow, own); u.uLamp.value = mine.lamp * mix(2.1, 1, own) // from the sea, the sunset in the pool and the lantern carry it
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  const step = ({dt, music, her: h}) => {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; lastRing += dt; const m = music || {}, kick = Math.max(sat(m.hitKick), sat(m.hitSwell) * .8)
    if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0; throwRing(4, .09) } was = m.release ?? 0
    if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - smooth((sat(m.after) - .02) / .92); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } } // while it stays, the crown does not sink and the great picture is held
    const stay = since < 0 ? 0 : 1 - smooth(home), k60 = Math.floor(time * 60)
    low = toward(low, sat(m.low), 2, dt); thump = toward(thump, kick, kick > thump ? 9 : 2.6, dt); while (mark < k60) beats[++mark & 255] = thump
    build = toward(build, since < 0 ? sat(m.build) : 0, .9, dt); gather = toward(gather, since < 0 ? sat(m.gather) : 0, 2, dt)
    const ownK = smooth(phaseOwn)
    spires.forEach((s, i) => { // before: the horns stand, and the first tips come up round the jetty. After: each tower in its turn; on the way back the crown sinks to half and the horns come back
      const first = s.seed < .6 && s.ring > 0 && Math.cos(s.a) < .1 ? 1 : 0, tip = since < 0 ? first * (.07 * smooth(build * 2.2 - s.seed * 1.6) + .10 * smooth(gather * 1.5 - s.seed)) : 0
      const floor = mix(s.horn, Math.min(s.horn, .14), s.front * ownK), crown = since < s.late ? s.size : smooth(1 - (home * 1.5 - .5 * s.seed)), up = since < 0 ? Math.max(tip, floor) : Math.max(crown * mix(.5, 1, ownK), floor * (1 - ownK)) // in front, behind her lens once she is in, a horn keeps down to a small cone; what she sees never shrinks
      s.speed += (11 * (up - s.size) - 5.6 * s.speed) * dt; s.size = Math.max(0, s.size + s.speed * dt); grow.array[i * 2] = s.size; grow.array[i * 2 + 1] = beats[(k60 - Math.round(s.r * 2.6)) & 255] * .9 * stay + .12 * low * stay }); grow.needsUpdate = true
    under.visible = over.visible = true // the horns stand from the first, and their reflection with them
    if (since >= 0 && home < .5 && kick > .6 && lastRing > 1.9) { throwRing(6, .05); run = -.15 } if (since < 0 && lastRing > 5.5) throwRing(1.5, .030 + .03 * build); run = Math.min(2, run + dt * .75); u.uRun.value = run
    for (const r of u.uRing.value) { r.x += dt * 5.2; r.y = r.z * Math.exp(-Math.max(0, r.x - 8) * .05) * sat(r.x * .5) }
    sun = toward(sun, since < 0 ? 0 : stay, 1.3, dt); glow = toward(glow, .62 + .25 * build + .25 * (since < 0 ? 0 : stay), .8, dt)
    const k = since < 0 ? 0 : smooth((since - .1) / 2.9) * stay, t = Math.max(0, since), close = smooth((t - .8) / 2.4) * .52 + .48 * smooth((t - 3.4) / 3.4), wide = smooth((eye.aspect - .7) / .9)
    const wave = smooth((t - 7.5) / 4) * (.72 + .28 * Math.cos(Math.max(0, t - 11.5) * .33)); u.uLean.value = (close - .58 * wave) * (since < 0 ? 0 : 1); u.uFlare.value = .95 * wave // it opens as a flower, half closes again and opens, as slow as breath
    lit *= Math.exp(-dt * 1.8); u.uT.value = time; u.uSun.value = sun; u.uGlow.value = glow; u.uLamp.value = (.92 + .05 * Math.sin(time * 3.1) + .04 * Math.sin(time * 7.7)) * (1 + .25 * low * k) * (1 + .3 * lit)
    // We go round it in a slow arc, and up and down again, for as long as it stands
    const turn = .30 * smooth(t / 6) * Math.sin(t * .23) * k, rise = 5.5 * smooth(t / 7) * (.5 - .5 * Math.cos(t * .19)) * k, D = 38 - 4 * build * (1 - k) + mix(74, 62, wide) * k + .55 * Math.min(12, t) * k, x = 1.5 * Math.sin(time * .11) * (1 - k), pitch = mix(-.066, -.052, k) - rise / D * .8
    eye.position.set((x + Math.sin(turn) * D) * SCALE, (3.9 + 2.9 * k + rise + .1 * Math.sin(time * .4)) * SCALE, Math.cos(turn) * D * SCALE); eye.rotation.set(pitch, Math.atan2(x, D) * .9 + turn, 0, "YXZ"); eye.updateMatrixWorld()
    // She hangs low over the jetty at first, and out before the opened crown at last, still well over the pool; there her light is a quarter as strong. A stroke of hers sets a ring going and the lantern flares
    by.set(mix(1.9, Math.sin(turn) * 45, k), mix(1.5, 5.3 + rise * .5, k), mix(12, Math.cos(turn) * 45, k)); her.step(h, eye, dt); const light = u.uHerLight.value, quarter = mix(1, .25, k); light.x *= quarter; light.y *= quarter; light.z *= quarter
    if (her.pulse > .6 && stroke <= .6) { throwRing(2, .045); lit = 1 } stroke = her.pulse; mine = {glow: u.uGlow.value, lamp: u.uLamp.value}; u.uOwn.value = u.uOpen.value = u.uDusk.value = 1
  }
  return {scene, eye, step, place: site, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const x of new Set(held)) x.dispose(); quad.dispose() }}
}
