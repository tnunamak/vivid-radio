// A quiet garden in the mist, somebody hanging out the washing. Then the mist sinks: the garden is one of fifty islands on a mobile as large as a sky.
import {HOME, TREE, brink, garden, seasons, sheets, somebody} from "./night-mobile-land.js"
import {BANK_F, BANK_V, FALL_F, FALL_V, LAMP_F, LAMP_V, LAND_F, LAND_V, LINEN_F, LINEN_V, LINE_F, LINE_V, MOTE_F, MOTE_V, SKY_F, SKY_V} from "./night-mobile-shaders.js"
import {createHer} from "./night-her.js"

export const about = {name: "mobile", says: "a garden in the mist is one of fifty islands that hang in balance on one mobile"}
const sat = x => x > 0 ? x < 1 ? x : 1 : 0, ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, mix = (a, b, k) => a + (b - a) * k
// The stem everything hangs on, from the light down; heights are above the garden.
const WHO = [1.9, -1.2] // where the somebody stands, before the gap in the linen
const STEM = {x: 10, z: -9}, APEX = 53, KNOT = 17, LINES = 640, FALLS = 106 /* every island could have one, and the garden's own comes last */

export function* create({THREE, quality, random, width, height}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .5, 1200), gone = [], kept = [], keep = x => (gone.push(x), x)
  const u = {uT: {value: 0}, uEve: {value: 0}, uLevel: {value: 200}, uNear: {value: 34}, uTip: {value: 0}, uAir: {value: 0}, uGleam: {value: 0}, uHalf: {value: .001}, uOpen: {value: 1}, uOut: {value: 0}, uGateK: {value: 0}, uMist: {value: 1}, uAwayA: {value: 0}, uSince: {value: 0}, uShow: {value: 0}, uThread: {value: 0}, uHome: {value: new THREE.Vector3()}, uApex: {value: new THREE.Vector3(STEM.x, APEX, STEM.z)}}, by = new THREE.Vector3(), her = createHer(THREE, {by, reach: 4.5}); Object.assign(u, her.u)
  const paint = (vertexShader, fragmentShader, more = {}, own = {}) => keep(new THREE.ShaderMaterial({uniforms: {...u, ...own}, vertexShader, fragmentShader, toneMapped: false, ...more}))
  const show = (g, m, parent = scene) => { const o = new THREE.Mesh(keep(g), m); o.frustumCulled = false; parent.add(o); return o }
  const light = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor} // it adds light and covers nothing
  const sky = show(new THREE.SphereGeometry(900, 24, 16), paint(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false})); sky.renderOrder = .2 // after all that is solid, so that only what is left open is painted

  // the tree of rods. A rod: at, drop below what it hangs on, arms, and at each end an island or another rod
  let islands = 0; const perKind = [0, 0, 0, 0, 0], nodes = []
  const leaf = (size, drop, kind = Math.floor(random() * 5)) => { perKind[kind]++; const o = {size, drop, kind, turn: random() * 6.28, fall: random() < .24, seed: random()}; nodes.push(o); islands++; return o }
  const rod = (left, right, a, b, drop, yaw, spin, depth) => { const o = {left, right, a, b, drop, yaw, spin, depth, amp: .1 + .1 * random(), pace: .5 + .25 * random(), phase: random() * 6.28, bow: (a + b) * .07, way: random() < .5 ? 1 : -1}; nodes.push(o); return o }
  const chain = (n, yaw, depth) => { // a cascade: at every rod one island weighs against all that hangs below
    const size = depth === 2 ? 1.02 + .3 * random() : .62 + .42 * random(), one = random() < .22 ? rod(leaf(.5 + .25 * random(), 5), leaf(.5 + .25 * random(), 7), 6, 7, 7, random() * 3, .2, depth + 1) : leaf(size, 5 + 3 * random())
    return rod(one, n ? chain(n - 1, yaw + 2.5 + random() * 1.2, depth + 1) : leaf(.6 + .4 * random(), 7), 7 + 4 * random(), 6 + 3 * random(), 9 + 6 * random(), yaw, (depth % 2 ? -1 : 1) * (.05 + .05 * random()), depth)
  }
  const beams = [[47, 47, 31, .5], [41.5, 39, 25, -.45], [36.5, 35, 21, .1]].map(([y, a, b, yaw], i) => ({y, rod: rod(chain(3 + i % 2, yaw, 2), chain(3, yaw + 2, 2), a, b, 0, yaw, (i % 2 ? -1 : 1) * .035, 1)}))
  beams.forEach(({rod: r}, i) => { r.way = i % 2 ? -1 : 1; r.amp = .13; r.phase = i * 2.4; r.pace = .45 + .09 * i; r.bow *= 1.25 - i * .3 })
  const others = [[-26, 54, -95, 2.7], [34, 44, -120, .5], [2, 30, -160, 1.6]].map(([x, y, z, yaw], i) => ({x, y, z, rod: rod(chain(2, yaw, 3), chain(2, yaw + 2, 3), 20 + i * 6, 17 + i * 5, 0, yaw, .05, 2)}))
  const homeLeaf = {home: true, drop: 0}, homeRod = rod(homeLeaf, chain(2, 1.2, 3), 13.5, 19, 0, .22, 0, 1); homeRod.amp = .1; homeRod.way = -1; homeRod.homeBar = true

  const landPaint = paint(LAND_V, LAND_F), kinds = (yield* seasons(THREE)).map((g, i) => { const m = new THREE.InstancedMesh(keep(g), landPaint, Math.max(1, perKind[i])); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aOn", new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, perKind[i])), 1).setUsage(THREE.DynamicDrawUsage)); scene.add(m); return m })
  const land = (g, parent) => { if (!g.attributes.aOn) g.setAttribute("aOn", new THREE.InstancedBufferAttribute(new Float32Array([-1]), 1)); const o = new THREE.InstancedMesh(keep(g), landPaint, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.frustumCulled = false; kept.push(o); parent.add(o); return o } // one of a kind, drawn as the many are, so that one shader does for all
  const home = new THREE.Group(); scene.add(home);
  // Keep the identical triangle stream and material, but give the guest's four-dot
  // warm-up three separately uploadable pages. Each has at most 48000 * 24 bytes.
  // The complete, original sphere is used for sorting every page, so equal-depth
  // opaque triangles stay in their former order (by consecutive object ids).
  const gardenGeometry = yield* garden(THREE, random), position = gardenGeometry.attributes.position
  const bounds = new THREE.Box3(), point = new THREE.Vector3(), sphere = new THREE.Sphere()
  for (let i = 0; i < position.count; i++) {
    bounds.expandByPoint(point.fromBufferAttribute(position, i))
    if (i % 8192 === 8191) yield "garden bounds"
  }
  bounds.getCenter(sphere.center); let r2 = 0
  for (let i = 0; i < position.count; i++) {
    r2 = Math.max(r2, sphere.center.distanceToSquared(point.fromBufferAttribute(position, i)))
    if (i % 8192 === 8191) yield "garden bounds"
  }
  sphere.radius = Math.sqrt(r2)
  for (let start = 0; start < position.count; start += 48000) {
    const end = Math.min(start + 48000, position.count), page = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(gardenGeometry.attributes))
      page.setAttribute(name, new THREE.BufferAttribute(a.array.subarray(start * a.itemSize, end * a.itemSize), a.itemSize, a.normalized).setUsage(a.usage))
    page.boundingSphere = sphere.clone()
    land(page, home)
  }
  gardenGeometry.dispose()
  show(sheets(THREE), paint(LINEN_V, LINEN_F, {side: THREE.DoubleSide}), home)
  const made = yield* somebody(THREE), who = new THREE.Group(); home.add(who); who.position.set(WHO[0], 1.05, WHO[1]); land(made.body, who)
  const arms = [-1, 1].map(q => { const up = land(made.arm, who), low = land(made.fore, up); up.position.set(q * .205, 1.50, 0); low.position.y = .34; return {up, low, q} }); land(made.basket, home).position.set(WHO[0] + 1.15, 1.05, WHO[1] + .5)

  yield // lines and falls: two instanced strips
  const strip = (rows, count, names) => { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= rows; i++) p.push(-1, i / rows, 0, 1, i / rows, 0); for (let i = 0; i < rows; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const out = {g}; for (const [n, k] of names) { out[n] = new THREE.InstancedBufferAttribute(new Float32Array(count * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, out[n]) } g.instanceCount = 0; return out }
  const lines = strip(14, LINES, [["aA", 3], ["aB", 3], ["aS", 4]]), falls = strip(14, FALLS, [["aA", 3], ["aS", 4]])
  show(lines.g, paint(LINE_V, LINE_F, {side: THREE.DoubleSide})); show(falls.g, paint(FALL_V, FALL_F, {side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})).renderOrder = 2
  const moved = [lines.aA, lines.aB, lines.aS, falls.aA, falls.aS]; let nLine = 0, nFall = 0
  const line = (ax, ay, az, bx, by, bz, r, bow, gold, seed) => { if (nLine >= LINES || !r) return; const i = nLine++, A = lines.aA.array, B = lines.aB.array, S = lines.aS.array; A[i * 3] = ax; A[i * 3 + 1] = ay; A[i * 3 + 2] = az; B[i * 3] = bx; B[i * 3 + 1] = by; B[i * 3 + 2] = bz; S[i * 4] = r; S[i * 4 + 1] = bow; S[i * 4 + 2] = gold; S[i * 4 + 3] = seed }
  const fall = (x, y, z, long, wide, lean, seed) => { if (nFall >= FALLS) return; const i = nFall++, A = falls.aA.array, S = falls.aS.array; A[i * 3] = x; A[i * 3 + 1] = y; A[i * 3 + 2] = z; S[i * 4] = long; S[i * 4 + 1] = wide; S[i * 4 + 2] = lean; S[i * 4 + 3] = seed }
  const lamp = show(new THREE.PlaneGeometry(2, 2), paint(LAMP_V, LAMP_F, light, {uSize: {value: 30}, uOn: {value: 0}, uBeat: {value: 0}})); lamp.position.copy(u.uApex.value); lamp.renderOrder = 1
  const count = Math.round(260 * (quality?.detail ?? 1)), mg = new THREE.BufferGeometry(), mp = new Float32Array(count * 3), mm = new Float32Array(count * 4); for (let i = 0; i < count; i++) { mp[i * 3] = (random() - .5) * 130; mp[i * 3 + 1] = 0; mp[i * 3 + 2] = (random() - .5) * 150; for (let k = 0; k < 4; k++) mm[i * 4 + k] = random() }
  mg.setAttribute("position", new THREE.BufferAttribute(mp, 3)); mg.setAttribute("aM", new THREE.BufferAttribute(mm, 4)); const px = {value: height * .5}, over = Math.atan2(13.6, -7.5), edge = brink(over) - .5; const motes = new THREE.Points(keep(mg), paint(MOTE_V, MOTE_F, light, {uPx: px})); motes.frustumCulled = false; motes.renderOrder = 3; scene.add(motes)

  const banks = new THREE.InstancedBufferGeometry(); { const q = new THREE.PlaneGeometry(2, 2, 14, 2); banks.index = q.index; banks.setAttribute("position", q.attributes.position); const b = [[-11.9, 4.4, 4.6, .95], [-5.9, 4.5, 4.0, .98], [-1.9, 2.5, 1.5, .55], [2.6, 2.1, 1.3, .36], [7.5, 1.6, .9, .22]]; banks.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(b.flat()), 4)); banks.instanceCount = b.length }
  const bank = show(banks, paint(BANK_V, BANK_F, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor})); bank.renderOrder = .5

  yield // one step of the balance
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), look = new THREE.Vector3(), from = new THREE.Vector3()
  let open1 = 0, clock = 0, turn = 0, open = 0, fired = false, since = 0, begun = 0, veil = 0, going = 0, rest = false, full = false, airS = 0, gatherS = 0, kickS = 0, beatS = 0, levelS = 0, slow = 0, hx = 0, hy = 0, hz = 0, tipS = 0
  const tilt = r => { // how far the left arm is down now: a slow sway, and after the release one great swing that runs down the tiers
    const own = r.amp * (.35 + .9 * open) * Math.sin(turn * r.pace + r.phase), a = since - .15 * r.depth; return own + (a > 0 ? (r.depth === 1 ? .36 : .44) * r.way * Math.exp(-a / 11) * (1 - Math.exp(-a * 1.2)) * Math.sin(a * (r.depth === 1 ? .58 : .8)) : 0) }
  // On the way back the other islands turn away and sail off one after another, far to near, growing small; their bars follow them. The garden stays.
  let awayT = -1
  const dep = o => { if (awayT < 0 || o.t0 === undefined) return [0, 0, 0, 1]; const k = ease((awayT - o.t0) / 2), far = 12 * k + 55 * k * k; return [o.dir[0] * far, o.dir[1] * far, o.dir[2] * far, 1 - k] }
  const startAway = () => {
    const all = nodes.filter(o => o.p); awayT = 0
    for (const o of all) { const dx = o.p[0] - hx, dy = o.p[1] - hy - 6, dz = o.p[2] - hz; o.eff = Math.hypot(dx, dy, dz) - (o.a ? 25 : 0); const l = Math.hypot(dx, dz) || 1; o.dir = [dx / l * .93, .38, dz / l * .93] }
    all.sort((a, b) => b.eff - a.eff); all.forEach((o, i) => o.t0 = all.length > 1 ? i / (all.length - 1) * 3.6 : 0)
  }
  const hangLeaf = (l, x, y, z, lean, tr = 1) => {
    if (l.home) { hx = x; hy = y - KNOT; hz = z; return }
    l.p = [x, y, z]; const [ox, oy, oz, s0] = dep(l), sc = tr * s0; if (sc < .002) return // it has sailed off: nothing of it is drawn any more, for all of them together are twice as many corners as the garden
    const mesh = kinds[l.kind], i = mesh.count++, R = 6 * l.size, top = y - l.drop, yaw = l.turn + turn * (l.seed * 11.7 % 1 < .4 ? l.seed * 5.3 % 1 < .5 ? .20 : -.16 : .04) + (1 - s0) * 2.2
    E.set(0, yaw, lean * .35, "ZYX"); Q.setFromEuler(E); P.set(x + ox, y + oy - (l.drop + R * 1.1) * sc, z + oz); S.setScalar(l.size * sc); M.compose(P, Q, S); mesh.setMatrixAt(i, M); mesh.geometry.attributes.aOn.array[i] = l.seed * 7.3 % 1
    line(x + ox, y + oy, z + oz, x + ox, y + oy - (l.drop - R * .5) * sc, z + oz, .07 * sc, 0, 0, l.seed)
    for (let i = 0; i < 3; i++) { const a = -yaw + i * 2.094; line(x + ox, y + oy - (l.drop - R * .5) * sc, z + oz, x + ox + Math.cos(a) * R * .9 * sc, y + oy - (l.drop + R * 1.06) * sc, z + oz + Math.sin(a) * R * .9 * sc, .05 * sc, 0, 0, l.seed) }
    if (l.fall) fall(x + ox + R * .55 * sc, y + oy - (l.drop + R * 1.12) * sc, z + oz + R * .74 * sc, (15 + 14 * l.seed) * sc, R * .2 * sc, lean * .35, l.seed)
  }
  const hangRod = (r, x, y, z, tr = 1) => {
    r.p = [x, y, z]
    const t = tilt(r), yaw = r.yaw + (r.depth === 1 ? .3 * Math.sin(r.spin * turn * 3) : r.b && r.right.a ? .6 * Math.sin(r.spin * turn * 2 + r.phase) : r.spin * 2 * turn), c = Math.cos(yaw) * Math.cos(t), s = Math.sin(yaw) * Math.cos(t), up = Math.sin(t), lx = x - c * r.a, ly = y - r.bow - up * r.a, lz = z - s * r.a, rx = x + c * r.b, ry = y - r.bow + up * r.b, rz = z + s * r.b
    const [ox, oy, oz, s0] = dep(r), sc = tr * s0, at = (px, py, pz) => [x + ox + (px - x) * sc, y + oy + (py - y) * sc, z + oz + (pz - z) * sc], L = at(lx, ly, lz), Rr = at(rx, ry, rz)
    line(L[0], L[1], L[2], Rr[0], Rr[1], Rr[2], (r.depth === 1 ? .27 : .16) * sc, r.bow * sc, r.homeBar ? 2 : r.depth === 1 ? 1 : .45, r.phase)
    if (r.left.home) hangLeaf(r.left, lx, ly, lz); else hang(r.left, L[0], L[1], L[2], t, sc)
    hang(r.right, Rr[0], Rr[1], Rr[2], t, sc)
  }
  const hang = (o, x, y, z, lean, tr = 1) => {
    if (!o.a) return hangLeaf(o, x, y, z, lean, tr)
    const [ox, oy, oz, s0] = dep(o), sc = tr * s0, cx = x + ox, cy = y - o.drop + oy, cz = z + oz
    line(cx + (x - cx) * sc, cy + (y - cy) * sc, cz + (z - cz) * sc, cx, cy, cz, .08 * sc, 0, 0, o.phase); hangRod(o, x, y - o.drop, z, tr)
  }
  const resize = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); px.value = h * .55; u.uHalf.value = .95 / Math.max(400, h) }
  resize(width, height)
  // As a place in the sea: the garden island hangs there with light in its gate; the rest of the mobile is seen only from inside (uOpen in the shaders).
  // The garden hangs at about (-3.2, 14.7, -11.9) and sways a little round it; the gate is in its fence at the front rim. Scale 1, no turn.
  let lastShe = -9, gateK = 0, left = false // left: she swims out, the sea comes back round her
  const entryFrom = new THREE.Vector3(-3.18, 18.93, -1.27), entryLook = new THREE.Vector3(-3.18, 17.03, -21.27)
  const site = {gate: [-3.18, 18.23, 2.73], box: [-20.18, -13.28, -28.95, 16.0, 34.5, 5.05], glow: .35, stay: false,
    see(e, own, open, she) {
      if (she && fired && since - begun > 2) left = true; u.uOpen.value = open; sky.visible = open > 0; motes.visible = open > 0; lamp.visible = open > 0 && u.uEve.value > 0 && lamp.material.uniforms.uOn.value > 0; bank.visible = open > 0 && u.uEve.value < .999; u.uOut.value = 1 - own
      if (she) { const d = Math.hypot(she.x - site.gate[0], she.y - site.gate[1], she.z - site.gate[2]); gateK = ease((28 - d) / 18); u.uGateK.value = gateK * (1 - open1); u.uMist.value = Math.max(ease((20 - d) / 20), own) }
      if (she) { lastShe = clock; const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  return {scene, eye, islands, place: site,
    step({dt, music: m, her: h}) {
      dt = Math.min(.05, Math.max(0, dt || 0)); clock += dt; const near = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s))
      airS = near(airS, sat(m.air), 1); gatherS = near(gatherS, sat(m.gather), .5); kickS = near(kickS, sat(m.hitKick), .12); beatS = near(beatS, sat(m.hitSwell) + .4 * sat(m.hitKick), .25); levelS = near(levelS, sat(m.level), 1.2)
      turn += dt * (.55 + .9 * levelS) * (1 - .5 * gatherS) * (1 + .5 * open)
      if (m.release > .02 && (!fired || rest)) { fired = true; rest = full = false; begun = since; awayT = -1; left = false; u.uAwayA.value = 0 } // also after a seek back
      if (fired) since += dt; if (since - begun > 3 && m.after > .7) full = true; if (!site.stay && (full && m.after < .45 || since - begun > 40)) rest = true // while stay holds, the great picture is not given back
      going = sat(going + dt * (rest ? -1 / 7 : fired ? 1 / 2.7 : 0)); open = ease(going); if (open > .999) slow = site.stay ? Math.min(slow + dt, 15) : slow + dt // held: the eye stays before the whole mobile, and does not go round it
      if (awayT < 0 && left) startAway(); if (awayT >= 0) { awayT += dt; u.uAwayA.value = sat(awayT / .5) }
      veil = sat(rest ? Math.min(veil, going * 1.15) : fired ? veil + dt / 2.1 : 0); const mistGone = ease(veil)
      open1 = open; u.uShow.value = !left && (clock - lastShe < .1 || site.stay && gateK < .5) ? 0 : /* not while she is outside, also when nobody looks at it */ Math.min(1, u.uShow.value + dt / 3.5); for (const k of kinds) k.visible = u.uShow.value > 0; u.uGateK.value = gateK * (1 - open); u.uSince.value = fired ? since - begun : 0; u.uThread.value = sat(open * 8); u.uT.value = clock; u.uAir.value = airS + .5 * beatS; u.uEve.value = mistGone; bank.visible = mistGone < .999; lamp.visible = mistGone > 0; u.uLevel.value = mix(190, -230, mistGone); u.uNear.value = 29 + 5 * airS - 4 * gatherS + 260 * open; u.uGleam.value = .16 + 1.2 * gatherS + .45 * kickS * (1 - open) + .25 * beatS
      nLine = nFall = 0; for (const k of kinds) k.count = 0; const top = u.uApex.value, gone1 = 1 - ease(awayT / 3) // the light in the sky and what hangs from it go with the first islands
      line(top.x, top.y, top.z, top.x, 34, top.z, .16 * gone1, 0, .6, .1)
      for (const b of beams) hangRod(b.rod, STEM.x, b.y, STEM.z)
      for (const f of others) { line(top.x, top.y, top.z, f.x, f.y, f.z, .1 * gone1, 0, 0, .3); hangRod(f.rod, f.x, f.y, f.z) }
      hangRod(homeRod, STEM.x, 34, STEM.z)
      // the garden: three threads from its rim to one knot; the ground tips a little, and only the washing tells
      const lean = tilt(homeRod), want = lean * .16 + (1 - open) * (.02 * Math.sin(clock * .45) + gatherS * .035 * Math.sin(clock * 1.1)); tipS = near(tipS, want, .4); home.position.set(hx, hy, hz); u.uHome.value.set(hx, hy, hz); home.rotation.set(tipS * .5, 0, tipS); u.uTip.value = -tipS
      for (let i = 0; i < 4; i++) { const a = .6 + i * 1.57; line(hx, hy + KNOT, hz, hx + Math.cos(a) * HOME * .96, hy + Math.cos(a) * HOME * tipS, hz + Math.sin(a) * HOME * .96, .07, 0, 1.6, .2 * i) }
      line(hx, hy + KNOT, hz, hx + TREE[0] - .6, hy + 7, hz + TREE[1], .05, 0, 1.6, .5);
      P.set(Math.cos(over) * edge, .22, Math.sin(over) * edge).applyEuler(home.rotation).add(home.position); fall(P.x, P.y, P.z, 46, 1.9, tipS * 2.2, 2.37) // it runs over the edge, also when the ground tips
      // one arm goes up to the line, smooths the cloth along it and comes down again; the other holds the hem. The whole body goes with it
      const w = clock % 9.5, reach = ease((w - .6) / 1.9) * (1 - ease((w - 5.4) / 1.8)), along = Math.sin((w - 2.5) * 1.3) * reach, sigh = Math.sin(clock * .9)
      who.rotation.set(.05 * reach, Math.PI + .30 * Math.sin(clock * .23) - .12 * along, -tipS + .035 * along); who.position.set(WHO[0] + .22 * Math.sin(clock * .21), 1.05 + .045 * reach, WHO[1])
      for (const {up, low, q} of arms) { const k = q > 0 ? reach : .32 * reach; up.rotation.set(mix(2.62, .42, k) + .03 * sigh, 0, -q * mix(.20, .12, k) - (q > 0 ? .30 * along : 0)); low.rotation.set(mix(-.75, -.22, k), 0, q * .10) }
      for (const a of moved) a.needsUpdate = true; lines.g.instanceCount = nLine; falls.g.instanceCount = nFall; for (const k of kinds) { k.instanceMatrix.needsUpdate = k.geometry.attributes.aOn.needsUpdate = true; k.visible &&= k.count > 0 }
      const lm = lamp.material.uniforms; lm.uOn.value = mistGone * gone1; lamp.visible &&= gone1 > 0; lm.uBeat.value = beatS
      // we: at the garden's near edge; then out and back until the whole mobile is there, and slowly on round it
      const wide = eye.aspect > 1 ? .96 : 1, far = Math.exp(mix(Math.log(20.5), Math.log((128 + Math.min(22, slow * 1.5)) * wide), open)), round = .05 * Math.sin(clock * .12) * (1 - open) - open * (.10 + slow * .012), high = mix(4.2, 13, open)
      const keepX = mix(hx, hx * .45, open), keepY = mix(hy, hy * .35, open), aimX = mix(.5, 3, open)
      from.set(keepX + aimX + Math.sin(round) * far, keepY + 1.6 + high, hz * (1 - open) + Math.cos(round) * far - 5); look.set(keepX + aimX, keepY + mix(1.3, eye.aspect > 1 ? 2 : -5, open), hz * (1 - open) - 5)
      const entry = sat(1 - (clock - lastShe) / 6) * (1 - open) // while she is outside or coming in, the eye waits just behind the gate looking in; then it drifts to its quiet stand
      if (entry > 0) { from.lerp(entryFrom, entry); look.lerp(entryLook, entry) }
      // It does not stop there: in ten seconds it goes in among the islands, until the garden hangs whole before it, roots to bar, and swings slowly round that for as long as she is here. So she finds the sea again from close by, whenever that is
      const long = since - begun, back = open > 0 && fired ? ease((long - 5.5) / 9) * open : 0; if (back > 0) { const q = .34 * Math.sin((long - 5.5) * .157) * back, far1 = 84; from.lerp(P.set(hx + 4 + Math.sin(q) * far1, hy + 12 + 5 * Math.sin((long - 5.5) * .11), hz + Math.cos(q) * far1), back); look.lerp(P.set(hx + 1.5, hy + 3, hz), back) }
      eye.position.copy(from); eye.fov = mix(60, 50, open); eye.updateProjectionMatrix(); eye.lookAt(look); eye.rotateZ(.006 * Math.sin(clock * .23)); sky.position.copy(from)
      by.set(mix(hx + 1, 2, open), mix(hy + 2.8, 10, open), mix(hz + 8, 30, open)); her.step(h, eye, dt) // low over the garden in the quiet picture; before the whole mobile, at a quarter of her strength, in the great one
      const hs = mix(1, .25, open); u.uHerLight.value.x *= hs; u.uHerLight.value.y *= hs; u.uHerLight.value.z *= hs
    }, resize, dispose() { for (const g of gone) g.dispose(); for (const k of [...kinds, ...kept]) k.dispose() }}
}
