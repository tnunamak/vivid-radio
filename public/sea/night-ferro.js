// Somebody with a lantern stands at the end of a jetty on a black pool at the end of dusk. The pool is metal, and it is alive: spires as tall as towers rise out of it one after the other,
// lean together over the small light like a crown, open as one dark flower, and sink back without a sound. After Sachiko Kodama's ferrofluid works.
// As a place in the sea it stands at three quarters of the measure it was drawn in, so the somebody is a person and the opened crown is some 58 m across: a disc of black pool on the water,
// the jetty running in between the two low front spires to the lantern, and behind it the crown. She comes in over the jetty; afterwards the crown stays standing, lit, with the pool round it.
import {LAMP_FS, LAMP_VS, POOL_FS, POOL_VS, SCALE, SKIN_FS, SKIN_VS, SOLID_FS, SOLID_VS} from "./night-ferro-shaders.js"
import {createHer} from "./night-her.js"
export const about = {name: "ferro", says: "a lantern on a black pool: towers of living metal rise round it and close over it like a crown"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), smooth = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
// rings of spires from the lantern out: how many, how far, how tall, how thick, in the measure they were drawn in; SCALE turns it into the sea's metres
const RINGS = [[6, 9.5, 43, 3.3], [9, 16, 35, 3.5], [11, 23, 24, 3.2], [13, 30, 11, 2.5]], LAMP = [1.15 * SCALE, 2.15 * SCALE, .1 * SCALE]

function* people(THREE) { // the jetty, the somebody and the lantern in one piece. kind: 0 wood, 1 skin, 2 coat, -1 light; and how far it moves in the wind
  const pos = [], nor = [], kind = [], put = (g, k, sway = () => 0) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); kind.push(k, sway(p.getY(i))) } g.dispose() }, box = (w, h, d, x, y, z, k = 0) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k)
  for (let i = 0; i < 28; i++) { box(1.7 + .16 * Math.sin(i * 7.1), .09, .62, .04 * Math.sin(i * 3.7), .62 + .03 * Math.sin(i * 5.3), -1 + i * .74); if (i % 5 === 1) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(.09, .11, 1.5 + .3 * Math.sin(i * 2.1 + s), 6).translate(s * .9, .45, -1 + i * .74), 0); if (i % 7 === 6) yield "jetty" }
  const V = (x, y) => new THREE.Vector2(x, y), coat = new THREE.LatheGeometry([V(.58, .68), V(.44, 1.3), V(.27, 1.95), V(.31, 2.3), V(.24, 2.55), V(.08, 2.66)], 12); coat.scale(1, 1, .8); put(coat, 2, y => Math.max(0, 1.9 - y)); put(new THREE.SphereGeometry(.21, 10, 8).translate(0, 2.84, 0), 1); const hood = new THREE.SphereGeometry(.26, 10, 8); hood.scale(1, 1.08, 1); put(hood.translate(0, 2.88, .05), 2)
  const arm = new THREE.CylinderGeometry(.07, .10, 1.05, 6); arm.rotateZ(1.22); put(arm.translate(.66, 2.34, .05), 2); box(.03, .30, .03, 1.15, 2.42, .1); put(new THREE.CylinderGeometry(.13, .15, .30, 6).translate(1.15, 2.13, .1), -1); put(new THREE.ConeGeometry(.19, .14, 6).translate(1.15, 2.35, .1), 0)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 2)); return g
}
export function* create({THREE, seed, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(50, width / Math.max(1, height), .4, 3000), held = [], by = new THREE.Vector3(1.9, 1.5, 12), her = createHer(THREE, {by, reach: 4})
  const u = {uT: {value: 0}, uSun: {value: 0}, uGlow: {value: .7}, uSeed: {value: seed % 97}, uLean: {value: 0}, uFlare: {value: 0}, uRun: {value: -1}, uLamp: {value: 1}, uOwn: {value: 1}, uOpen: {value: 1}, uLampAt: {value: new THREE.Vector3(...LAMP)}, uRing: {value: Array.from({length: 5}, () => new THREE.Vector4())}, ...her.u}
  // every shader hands out premultiplied colour, so that the picture can lie over the sea where it is not solid
  const add = (geometry, order, options) => { const material = new THREE.ShaderMaterial({uniforms: u, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...options}), mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); held.push(geometry, material); return mesh }
  const quad = new THREE.PlaneGeometry(2, 2); add(quad, 0, {vertexShader: POOL_VS, fragmentShader: POOL_FS, depthTest: false, depthWrite: false}); yield "pool"
  const spires = []; RINGS.forEach(([n, r, h, b], ring) => { for (let i = 0; i < n; i++) { const a = (i + .5 + (random() - .5) * .34) / n * Math.PI * 2, open = smooth((Math.min(a, Math.PI * 2 - a) - .28) / .85) // toward us they stay low, so that we see who stands there
    spires.push({a, r: r * (1 + (random() - .5) * .13), h: h * (.84 + .32 * random()) * mix([.10, .13, .22, .5][ring], 1, open), b: b * (.88 + .24 * random()) * mix(.62, 1, open), ring, seed: random(), side: 1, late: 0, size: 0, speed: 0}) } })
  for (const s of spires) s.late = .05 + 1.5 * (.62 * Math.abs(s.a - Math.PI) / Math.PI + .38 * (s.ring / 3)) + .25 * s.seed // those farthest from us first, then round both sides toward us
  spires.sort((p, q) => q.r * Math.cos(q.a) - p.r * Math.cos(p.a)); const COUNT = spires.length // the nearest first, so that what they hide is never painted
  const around = 22, rows = 30, v = [], f = [], skin = new THREE.InstancedBufferGeometry(); for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) v.push(i / around * Math.PI * 2, Math.pow(j / rows, 1.35), 0)
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; f.push(a, a + 1, b, a + 1, b + 1, b) }
  skin.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); skin.setIndex(f); skin.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(spires.flatMap(s => [s.a, s.r, s.h, s.b])), 4)); skin.setAttribute("aHow", new THREE.InstancedBufferAttribute(new Float32Array(spires.flatMap(s => [s.seed, s.side, s.ring])), 3))
  const grow = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(THREE.DynamicDrawUsage); skin.setAttribute("aGrow", grow); skin.instanceCount = COUNT
  const look = flip => ({vertexShader: SKIN_VS(flip), fragmentShader: SKIN_FS(flip), transparent: true, side: THREE.DoubleSide}); yield "spires"; const under = add(skin, 2, look(true)); yield "spires"; const over = add(skin, 5, look(false))
  yield "spires"; const who = yield* people(THREE), solid = {vertexShader: SOLID_VS, fragmentShader: SOLID_FS, side: THREE.DoubleSide}; add(who, 6, solid).scale.setScalar(SCALE); yield "somebody"; add(who, 3, solid).scale.set(SCALE, -SCALE, SCALE)
  const halo = new THREE.InstancedBufferGeometry(); halo.index = quad.index; halo.setAttribute("position", quad.attributes.position); halo.setAttribute("aUp", new THREE.InstancedBufferAttribute(new Float32Array([1, -1]), 1)); halo.instanceCount = 2; add(halo, 7, {vertexShader: LAMP_VS, fragmentShader: LAMP_FS, depthWrite: false, depthTest: false})

  yield "lantern"; const beats = new Float32Array(256) // the low notes of the last seconds, sixty a second
  let time = 0, mark = 0, since = -1, was = 0, home = 0, low = 0, thump = 0, build = 0, gather = 0, sun = 0, glow = .7, lastRing = 9, ring = 0, run = -1, stroke = 0, lit = 0, mine = null
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), throwRing = (from, strength) => { const r = u.uRing.value[ring]; ring = (ring + 1) % 5; r.set(from, strength, strength, 0); lastRing = 0 }
  // As a place in the sea: the gate is the gap between the two low front spires, over the end of the jetty. From outside only the pool disc, the crown and the lantern stand;
  // its sky and the rest of the pool come with `open`, and its own haze is almost nothing there, for the sea lays its own before it
  const site = {gate: [0, 2.8, 22], box: [-29.5, -7, -28, 29.5, 29, 26], stay: false,
    see(e, own, open, she) {
      if (!mine) return; u.uOwn.value = own; u.uOpen.value = open; u.uGlow.value = mix(Math.max(mine.glow, .95), mine.glow, own); u.uLamp.value = mine.lamp * mix(1.6, 1, own) // from the sea, the sunset in the pool and the lantern carry it
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  const step = ({dt, music, her: h}) => {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); time += dt; lastRing += dt; const m = music || {}, kick = Math.max(sat(m.hitKick), sat(m.hitSwell) * .8)
    if (m.release > .05 && was <= .05 && since < 0) { since = 0; home = 0; throwRing(4, .09) } was = m.release ?? 0
    if (since >= 0) { since += dt; if (since > 4 && !site.stay) { const back = 1 - smooth((sat(m.after) - .02) / .92); home += Math.max(0, Math.min(back - home, dt / 7.5)); if (home > .995 && m.after < .01) since = -1 } } // while it stays, the crown does not sink and the great picture is held
    const stay = since < 0 ? 0 : 1 - smooth(home), k60 = Math.floor(time * 60)
    low = toward(low, sat(m.low), 2, dt); thump = toward(thump, kick, kick > thump ? 9 : 2.6, dt); while (mark < k60) beats[++mark & 255] = thump
    build = toward(build, since < 0 ? sat(m.build) : 0, .9, dt); gather = toward(gather, since < 0 ? sat(m.gather) : 0, 2, dt)
    spires.forEach((s, i) => { // before: the first tips come up round the jetty. After: each tower in its turn
      const first = s.seed < .6 && s.ring > 0 && Math.cos(s.a) < .1 ? 1 : 0, tip = since < 0 ? first * (.07 * smooth(build * 2.2 - s.seed * 1.6) + .10 * smooth(gather * 1.5 - s.seed)) : 0, up = since < 0 ? tip : since < s.late ? s.size : smooth(1 - (home * 1.5 - .5 * s.seed))
      s.speed += (11 * (up - s.size) - 5.6 * s.speed) * dt; s.size = Math.max(0, s.size + s.speed * dt); grow.array[i * 2] = s.size; grow.array[i * 2 + 1] = beats[(k60 - Math.round(s.r * 2.6)) & 255] * .9 * stay + .12 * low * stay }); grow.needsUpdate = true
    under.visible = over.visible = since >= 0 || build + gather > .002
    if (since >= 0 && home < .5 && kick > .6 && lastRing > 1.9) { throwRing(6, .05); run = -.15 } if (since < 0 && lastRing > 5.5) throwRing(1.5, .030 + .03 * build); run = Math.min(2, run + dt * .75); u.uRun.value = run
    for (const r of u.uRing.value) { r.x += dt * 5.2; r.y = r.z * Math.exp(-Math.max(0, r.x - 8) * .05) * sat(r.x * .5) }
    sun = toward(sun, since < 0 ? 0 : stay, 1.3, dt); glow = toward(glow, .62 + .25 * build + .25 * (since < 0 ? 0 : stay), .8, dt)
    const k = since < 0 ? 0 : smooth((since - .1) / 2.9) * stay, t = Math.max(0, since), close = smooth((t - .8) / 2.4) * .52 + .48 * smooth((t - 3.4) / 3.4), wide = smooth((eye.aspect - .7) / .9)
    u.uLean.value = (close - .50 * smooth((t - 7.5) / 4)) * (since < 0 ? 0 : 1); u.uFlare.value = .95 * smooth((t - 7.5) / 4) * (.9 + .1 * Math.sin(time * .6))
    lit *= Math.exp(-dt * 1.8); u.uT.value = time; u.uSun.value = sun; u.uGlow.value = glow; u.uLamp.value = (.92 + .05 * Math.sin(time * 3.1) + .04 * Math.sin(time * 7.7)) * (1 + .25 * low * k) * (1 + .3 * lit)
    const D = 38 - 4 * build * (1 - k) + mix(74, 62, wide) * k + .55 * Math.min(12, t) * k, x = 1.5 * Math.sin(time * .11) * (1 - k) + k * (4 * Math.sin(time * .07)), pitch = mix(-.066, -.052, k)
    eye.position.set(x * SCALE, (3.9 + 2.9 * k + .1 * Math.sin(time * .4)) * SCALE, D * SCALE); eye.rotation.set(pitch, Math.atan2(x, D) * .9, 0, "YXZ"); eye.updateMatrixWorld()
    // She hangs low over the jetty at first, and out before the opened crown at last, still well over the pool; there her light is a quarter as strong. A stroke of hers sets a ring going and the lantern flares
    by.set(mix(1.9, 0, k), mix(1.5, 5.3, k), mix(12, 45, k)); her.step(h, eye, dt); const light = u.uHerLight.value, quarter = mix(1, .25, k); light.x *= quarter; light.y *= quarter; light.z *= quarter
    if (her.pulse > .6 && stroke <= .6) { throwRing(2, .045); lit = 1 } stroke = her.pulse; mine = {glow: u.uGlow.value, lamp: u.uLamp.value}; u.uOwn.value = u.uOpen.value = 1
  }
  return {scene, eye, step, place: site, resize(w, h) { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix() }, dispose() { for (const x of new Set(held)) x.dispose(); quad.dispose() }}
}
