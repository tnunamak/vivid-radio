// A night train comes over a plain under a hand of water. On the release its rails lift off the ground and it climbs in one great slow curve, and what
// looked like stars were the headlamps of other trains all along: a wheel of lit windows round the height of the sky.
import {CAR, CAR_NEAR, CAR_SKY, DOME, GLOW_NEAR, GLOW_SKY, LINES, LONG, LOOSE, PLACE, RINGS, STARS, WATER} from "./night-train-shaders.js"
import {COACH, LAMP, coach, engine, platform, strips, way} from "./night-train-kit.js"
export const about = {name: "train", says: "a night train climbs off the water into a sky that was full of trains all along"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * (3 - 2 * x) }
const LOOP = -74, HUB = [0, 138, -330], LEAN = .30, CARS = 9, NEAR = 7 // the loop of rail on the water; the middle of the wheel; coaches of our train and of the one that comes near

export function create({THREE, renderer, quality, random, seed, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(56, width / Math.max(1, height), .5, 2600), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const u = Object.fromEntries(Object.entries({uT: 0, uSeed: (seed ?? 17) % 97, uRose: 1, uLow: 0, uRun: 1, uFall: 0, uFlip: 1, uPx: 800, uTurn: 0, uWake: 0, uRest: 0, uLift: 0, uReveal: 0, uSolid: 0, uHeadS: 0, uHeadN: 0, uTail: CARS * COACH, uWait: 1, uLampOn: 1}).map(([k, value]) => [k, {value}]))
  Object.assign(u, {uCam: {value: new THREE.Vector3()}, uHead: {value: new THREE.Vector3()}, uLamp: {value: new THREE.Vector3()}, uRes: {value: new THREE.Vector2(width, height)}, uMirror: {value: null}, uLong: {value: null}})
  const shade = ([vertexShader, fragmentShader], more) => keep(new THREE.ShaderMaterial({uniforms: u, vertexShader, fragmentShader, toneMapped: false, ...more})), LIGHT = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true}, INK = {transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide}
  const put = (thing, order = 0) => { thing.frustumCulled = false; thing.renderOrder = order; scene.add(thing); return thing }

  // what is not in the mirror
  const dome = put(new THREE.Mesh(keep(new THREE.SphereGeometry(1900, 32, 20)), shade(DOME, {side: THREE.BackSide, depthWrite: false})), -3)
  const water = put(new THREE.Mesh(keep(new THREE.PlaneGeometry(3600, 1900).rotateX(-Math.PI / 2).translate(0, 0, -900)), shade(WATER)), -1)
  const spots = (rows, count) => { const g = keep(new THREE.BufferGeometry()); for (const [name, [size, list]] of Object.entries(rows)) g.setAttribute(name, new THREE.BufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size)); if (count) g.setDrawRange(0, count); return g }
  const sown = {position: [3, []], aStar: [2, []]}
  for (let i = 0; i < 520; i++) { const az = (rnd() - .5) * 2.6, h = .07 + .85 * rnd(), flat = Math.sqrt(1 - h * h); sown.position[1].push(Math.sin(az) * flat * 1800, h * 1800, -Math.cos(az) * flat * 1800); sown.aStar[1].push(Math.pow(rnd(), 3.2) * ease((h - .05) / .2), rnd()) }
  const stars = put(new THREE.Points(spots(sown), shade(STARS, LIGHT)), -2), unseen = [dome, water, stars]

  // the way: a long winding line from the horizon, the loop, one turn and a quarter up, and away to the middle of the wheel
  const points = [[108, .25, -470], [62, .25, -408], [-26, .25, -352], [-66, .25, -290], [-44, .25, -232], [8, .25, -196], [26, .25, -160], [8, .25, -130], [-9, .25, -106], [-15.6, .25, -84]], first = points.length, TURN = Math.PI * 2.5
  for (let i = 0; i <= 44; i++) { const a = -Math.PI / 2 + (TURN + Math.PI / 2) * i / 44, r = 16 + 4.5 * sat(a / TURN); points.push([Math.sin(a) * r, .25, LOOP + Math.cos(a) * r]) }
  const climb = [[21.5, -100, 46], [24, -150, 71], [30, -215, 104], [34.5, -280, 128]], hubAt = f => [Math.sin(f) * 34 + HUB[0], HUB[1] + Math.cos(f) * 34 * Math.sin(LEAN), HUB[2] + Math.cos(f) * 34 * Math.cos(LEAN)], tops = climb.map(c => c[2])
  for (const [x, z] of climb) points.push([x, .25, z]); const firstRound = points.length; for (let i = 0; i <= 40; i++) { const p = hubAt(Math.PI / 2 + i * .32); points.push([p[0], .25, p[2]]); tops.push(p[1]) }
  // how high each metre will stand: found by the place along the points
  const flat = way(THREE, points), P = new THREE.Vector3(), marks = []; { let s = 0, was = points[0]; for (const p of points) { let best = s, near = 1e9; const reach = Math.hypot(p[0] - was[0], p[2] - was[2]) * 1.35 + 3; was = p; for (let k = s; k < Math.min(flat.length, s + reach); k += .5) { const d = flat.at(k, 0, P).distanceToSquared(Q(p)); if (d < near) { near = d; best = k } } marks.push(s = best) } } function Q(p) { return new THREE.Vector3(...p) }
  const LIFTS = marks[first + Math.round(44 * .5 / 3)], TOP = marks[first + 44]
  const tall = (() => { const at = [], h = []; for (let i = 0; i <= 12; i++) { const k = i / 12; at.push(LIFTS + (TOP - LIFTS) * k); h.push(37 * k * k * 1.35 / (k + .35)) } climb.forEach((c, i) => { at.push(marks[first + 45 + i]); h.push(c[2]) }); for (let i = firstRound; i < points.length; i++) { at.push(marks[i]); h.push(tops[i - first - 45]) }
    return s => { if (s <= at[0]) return 0; let i = 1; while (i < at.length - 1 && at[i] < s) i++; const a = h[i - 1], b = h[i], w = at[i] - at[i - 1] || 1, f = sat((s - at[i - 1]) / w), m0 = i > 1 ? (b - h[i - 2]) / (at[i] - at[i - 2] || 1) * w : 0, m1 = i < at.length - 1 ? (h[i + 1] - a) / (at[i + 1] - at[i - 1] || 1) * w : 0; return (2 * f ** 3 - 3 * f * f + 1) * a + (f ** 3 - 2 * f * f + f) * m0 + (3 * f * f - 2 * f ** 3) * b + (f ** 3 - f * f) * m1 } })()
  const line = way(THREE, points, tall), swoop = way(THREE, [[-70, 128, -520], [-62, 104, -400], [-46, 78, -280], [-27, 52, -170], [-13, 36, -98], [-1, 30.5, -66], [13, 31, -62], [25, 36, -84], [36, 50, -140], [46, 74, -230], [52, 100, -330], [44, 124, -430], [10, 140, -520]])
  u.uSolid.value = LIFTS + 98

  // every line there is
  const rows = {aA: [3, []], aB: [3, []], aEnds: [4, []], aWay: [1, []]}, A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  const stroke = (a, b, ha, hb, wide, kind, s = 0) => { rows.aA[1].push(a.x, a.y, a.z); rows.aB[1].push(b.x, b.y, b.z); rows.aEnds[1].push(ha, hb, wide, kind); rows.aWay[1].push(s) }, across = (on, s, lift) => S.crossVectors(UP, T.subVectors(on.at(s + .6, lift, B), on.at(s - .6, lift, A))).normalize()
  for (const [on, kind] of [[line, 1], [swoop, 3]]) for (const side of [-.8, .8]) { const a = new THREE.Vector3(), b = new THREE.Vector3(); let has = false; for (let s = 1, step; s < on.length - 1; s += step) { step = on === swoop ? 5 : s > TOP + 20 ? 7 : s > marks[first - 3] ? 1.5 : 4; across(on, s, 0); on.at(s, 0, b).addScaledVector(S, side); if (has) stroke(a, b, on.rise(s - step), on.rise(s), .13, kind, s); a.copy(b); has = true } }
  for (let s = marks[first - 2]; s < TOP + 60; s += 1.15) { across(line, s, 0); const at = line.at(s, 0, P), a = at.clone().addScaledVector(S, -1.35), b = at.clone().addScaledVector(S, 1.35); a.y = b.y = .14; stroke(a, b, line.rise(s), line.rise(s), .26, 2, s) }
  { let before = null; for (let s = 24; s < marks[first] - 6; s += 21) { across(line, s, 0); const foot = line.at(s, 0, P).clone().addScaledVector(S, 3.4), top = foot.clone(); foot.y = -.2; top.y = 6.6 + rnd() * .5; top.x += (rnd() - .32) * 1.5; top.z += (rnd() - .5) * 1; stroke(foot, top, 0, 0, .17, 0)
    const l = top.clone().addScaledVector(S, -.8), r = top.clone().addScaledVector(S, .8); l.y = r.y = top.y - .5; stroke(l, r, 0, 0, .13, 0)
    if (before) for (const [a, b] of [[before[0], l], [before[1], r]]) { const from = new THREE.Vector3().copy(a), to = new THREE.Vector3(); for (let k = 1; k <= 6; k++) { to.lerpVectors(a, b, k / 6); to.y -= Math.sin(k / 6 * Math.PI) * .9; stroke(from, to, 0, 0, .035, 0); from.copy(to) } } before = [l, r] } }
  put(new THREE.Mesh(keep(strips(THREE, rows)), shade(LINES, INK)), 3)

  // the wheel: rings round one middle, each with its trains; the further off, the sooner it wakes
  const rings = {aA: [3, []], aB: [3, []], aPhase: [4, []], aWhen: [2, []]}, mid = [], ring = [], ride = [], lead = {mid: [], ring: [], ride: []}, all = {mid: [], ring: [], ride: []}
  const sizes = [[50, 2], [67, 2], [87, 3], [110, 4], [138, 4], [172, 5], [212, 6], [262, 6], [325, 7], [400, 8]]
  const wakes = d => 2.5 * (1 - sat((d - 150) / 520)), place = (r, lean, roll, f, out) => { const x = Math.sin(f) * r, z = Math.cos(f) * r, y = z * Math.sin(lean), zz = z * Math.cos(lean); return out.set(HUB[0] + x * Math.cos(roll) - y * Math.sin(roll), HUB[1] + x * Math.sin(roll) + y * Math.cos(roll), HUB[2] + zz) }
  sizes.forEach(([r, trains], i) => { const lean = LEAN + (rnd() - .5) * .07, roll = (rnd() - .5) * .10, speed = 6.5 + r * .045, start = rnd() * 6.28, cars = 5 + Math.floor(rnd() * 3), parts = Math.round(56 + r * .32), a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let k = 0; k < parts; k++) { const f = k / parts * Math.PI * 2, g = (k + 1) / parts * Math.PI * 2; place(r, lean, roll, f, a); place(r, lean, roll, g, b); rings.aA[1].push(a.x, a.y, a.z); rings.aB[1].push(b.x, b.y, b.z); rings.aPhase[1].push((f + g) / 2, trains, start, speed / r); rings.aWhen[1].push(wakes(a.length()), cars * COACH / r) }
    for (let t = 0; t < trains; t++) { const f = start + t / trains * Math.PI * 2, d = place(r, lean, roll, f, a).length(), strength = .35 + .65 * rnd(); for (let c = 0; c < cars; c++) for (const to of [c ? {mid, ring, ride} : lead, all]) { to.mid.push(...HUB); to.ring.push(r, lean, roll, speed); to.ride.push(f, c * COACH, wakes(d), strength) } } })
  put(new THREE.Mesh(keep(strips(THREE, rings)), shade(RINGS, INK)), 2)
  const body = keep(coach(THREE)), front = keep(engine(THREE)), instanced = (from, lists) => { const g = keep(new THREE.InstancedBufferGeometry()); g.instanceCount = lists.mid.length / 3; for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); for (const [name, list, size] of [["aMid", lists.mid, 3], ["aRing", lists.ring, 4], ["aRide", lists.ride, 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size)); return g }
  const carSky = shade([CAR_SKY, CAR], {side: THREE.DoubleSide}), carNear = shade([CAR_NEAR, CAR], {side: THREE.DoubleSide})
  put(new THREE.Mesh(instanced(body, {mid, ring, ride}), carSky)); put(new THREE.Mesh(instanced(front, lead), carSky)); put(new THREE.Points(spots({position: [3, new Array(all.mid.length).fill(0)], aMid: [3, all.mid], aRing: [4, all.ring], aRide: [4, all.ride]}), shade(GLOW_SKY, LIGHT)), 4)

  // our train and the one that comes near
  const M = new THREE.Matrix4(), some = (from, count) => { const g = keep(from.clone()), glow = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1); g.setAttribute("aGlow", glow); const m = put(new THREE.InstancedMesh(g, carNear, count)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); keep(m); return m }
  const coaches = some(body, CARS + NEAR), engines = some(front, 2), GLOWS = CARS + NEAR + 5, glowAt = new Float32Array(GLOWS * 3), spot = new Float32Array(GLOWS * 4), hue = new Float32Array(GLOWS * 3), glows = put(new THREE.Points(spots({position: [3, glowAt], aSpot: [4, spot], aHue: [3, hue]}), shade(GLOW_NEAR, LIGHT)), 5)
  const shine = (i, p, lift, size, least, much, r, g, b) => { glowAt[i * 3] = p.x; glowAt[i * 3 + 1] = p.y + lift; glowAt[i * 3 + 2] = p.z; spot[i * 4] = size; spot[i * 4 + 1] = least; spot[i * 4 + 2] = much; hue[i * 3] = r; hue[i * 3 + 1] = g; hue[i * 3 + 2] = b }
  const stand = (on, s, lift, sway) => { on.at(s - 3.4, lift, A); on.at(s + 3.4, lift, B); T.subVectors(B, A).normalize(); S.crossVectors(UP, T).normalize(); S.y += sway; S.normalize(); const U = V.crossVectors(T, S); P.addVectors(A, B).multiplyScalar(.5); return M.makeBasis(S, U, T).setPosition(P) }, V = new THREE.Vector3()

  // the platform inside the loop: the train passes before it, and then nobody waits there any more
  const place0 = put(new THREE.Mesh(keep(platform(THREE)), shade(PLACE, {side: THREE.DoubleSide}))); place0.position.set(-8.4, 0, LOOP + 8.4); place0.rotation.y = -.42; place0.scale.setScalar(1.16); place0.updateMatrixWorld(); u.uLamp.value.set(...LAMP).applyMatrix4(place0.matrixWorld)
  let here = LIFTS; { let near = 1e9; for (let s = marks[first - 1]; s < LIFTS + 10; s++) { const d = line.at(s, 0, P).distanceTo(place0.position); if (d < near) { near = d; here = s } } }

  // drops and steam: born here, and then their own way in the shader
  const DROPS = 620, PUFFS = 70, LOOSES = DROPS + PUFFS, born = new Float32Array(LOOSES * 3), move = new Float32Array(LOOSES * 3), go = new Float32Array(LOOSES * 4).fill(-99), loose = put(new THREE.Points(spots({position: [3, born], aMove: [3, move], aGo: [4, go]}), shade(LOOSE, LIGHT)), 6); let drop = 0, puff = 0, owedDrops = 0, owedPuffs = 0
  for (let i = 0; i < LOOSES; i++) { go[i * 4 + 1] = 1; go[i * 4 + 3] = i < DROPS ? 0 : 1 }
  let dice = ((seed ?? 17) * 2654435761) >>> 0; const roll = () => { dice = (dice * 1664525 + 1013904223) >>> 0; return dice / 4294967296 }
  const free = (i, x, y, z, a, b, c, t, life, size) => { born[i * 3] = x; born[i * 3 + 1] = y; born[i * 3 + 2] = z; move[i * 3] = a; move[i * 3 + 1] = b; move[i * 3 + 2] = c; go[i * 4] = t; go[i * 4 + 1] = life; go[i * 4 + 2] = size }

  // the mirror
  const target = () => keep(new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType, depthBuffer: true})), mirror = target(), long = target(); u.uMirror.value = mirror.texture; u.uLong.value = long.texture
  const pull = {scene: new THREE.Scene(), eye: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)}, sheet = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), shade(LONG, {depthTest: false, depthWrite: false, uniforms: {uMirror: {value: mirror.texture}}})); sheet.frustumCulled = false; pull.scene.add(sheet)
  let tallPx = height; const fit = (w, h) => { tallPx = h; eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect < 1 ? 56 : 46; eye.updateProjectionMatrix(); u.uRes.value.set(w, h); u.uPx.value = h * .5 * eye.projectionMatrix.elements[5]; for (const t of [mirror, long]) t.setSize(Math.max(2, Math.ceil(w / 2)), Math.max(2, Math.ceil(h / 4))) }; fit(width, height)

  // the journey. The song's plan says when the release will be, so that the train is at the loop then; the music itself lets it go
  let due = plan ? plan.findIndex(r => r.release > .15) : -1; if (due < 0) due = 24 * 60
  let n = 0, t = 0, s = Math.max(CARS * COACH * .3, LIFTS - 4 - due / 60 * 11.5), v = 11.5, gone = 0, full = 0, rest = 0, low = 0, near = 130, lift = 0, tilt = 0
  const toward = (now, goal, rate, dt) => now + (goal - now) * (1 - Math.exp(-dt * rate))
  function step({dt, music}) {
    dt = Math.min(.05, Math.max(0, Number.isFinite(dt) ? dt : 0)); const m = music ?? {}; n++; t += dt; low = toward(low, sat(m.low), 1.2, dt); if (sat(m.release) > .15 && !gone) gone = 1e-4; if (gone) gone += dt
    full = toward(full, gone ? sat(m.after) : 0, .9, dt); if (gone > 5) rest = Math.min(1, Math.max(rest, rest + dt * .30 * (sat(m.after) < .55 ? 1 : 0)))
    const left = (due - n) / 60, want = gone ? 19 + 16 * ease((s - TOP + 15) / 90) : left > .5 ? Math.max(3, Math.min(20, (LIFTS - 4 - s) / left)) : 9
    v = toward(v, want, gone ? .9 : 1.5, dt); s = Math.min(line.length - 12, s + v * dt); lift = ease(gone / 4.2); near += gone ? dt * 29 : 0; tilt = toward(tilt, gone ? 1 : 0, .55, dt)
    u.uT.value = t; u.uLow.value = low; u.uTurn.value += dt * (.12 + .88 * ease(gone / 4)); u.uWake.value = gone; u.uRest.value = rest; u.uLift.value = lift; u.uReveal.value = gone ? LIFTS + 40 + gone * 105 : 0; u.uHeadS.value = s + 4; u.uHeadN.value = near + 4; u.uRose.value = 1 - .38 * tilt; u.uWait.value = s > here + 34 ? 0 : 1; u.uLampOn.value = .85 + .1 * low
    const bright = .86 + .2 * low, wake = ease((gone - .6) / 2) * (1 - rest), out = 1 - ease(rest * 1.2)
    for (let i = 0; i < CARS + 1; i++) { M; stand(line, s - i * COACH, lift, Math.sin(t * 1.7 + i * 1.3) * .006); i ? coaches.setMatrixAt(i - 1, M) : engines.setMatrixAt(0, M); const a = (i ? coaches : engines).geometry.attributes.aGlow; a.array[i ? i - 1 : 0] = bright * (i ? ease(out * 2 - i * .1) : 1); if (i) shine(i - 1, P, 2.3, 15, 3, .08 * bright * out, 1, .40, .10); else { u.uHead.value.copy(P); shine(CARS, P.addScaledVector(T, 5), 3.3, 9, 13, .8, 1.9, 1.12, .48); shine(CARS + 1, P, 3.3, 34, 44, .055, 1, .48, .16) } }
    for (let i = 0; i < NEAR + 1; i++) { stand(swoop, near - i * COACH, 0, Math.sin(t * 1.5 + i) * .005); if (near - i * COACH < 6 || near > swoop.length - 6) M.makeScale(0, 0, 0); i ? coaches.setMatrixAt(CARS + i - 1, M) : engines.setMatrixAt(1, M); const a = (i ? coaches : engines).geometry.attributes.aGlow, w = ease(wake * 2.2 - i * .16); a.array[i ? CARS + i - 1 : 1] = w * .95; if (wake < .002) (i ? coaches : engines).setMatrixAt(i ? CARS + i - 1 : 1, M.makeScale(0, 0, 0)); if (i) shine(CARS + 2 + i, P, 2.3, 13, 2, .13 * w, 1, .40, .10); else shine(CARS + 2, P.addScaledVector(T, 5), 3.3, 9, 9, .25 + .75 * wake, .5 + 1.4 * wake, .6 + .5 * wake, .9 - .4 * wake) }
    shine(CARS + NEAR + 3, u.uLamp.value, 0, 7, 9, .62, 1.3, .58, .17); shine(CARS + NEAR + 4, u.uLamp.value, -1, 17, 20, .09, 1, .42, .11)
    for (const g of [coaches, engines]) { g.instanceMatrix.needsUpdate = true; g.geometry.attributes.aGlow.needsUpdate = true } for (const k of ["position", "aSpot", "aHue"]) glows.geometry.attributes[k].needsUpdate = true
    // water from the wheels while it climbs; steam always
    let fresh = false; const sheds = gone && s - LIFTS > 6 ? Math.exp(-Math.max(0, s - LIFTS - 110) * .012) * (1 - rest) : 0; owedDrops += dt * 210 * sheds
    for (; owedDrops >= 1; owedDrops--) { const back = s + 3 - roll() * CARS * COACH; if (line.rise(back) * lift < .5) continue; across(line, back, lift); line.at(back, lift, P); const side = (roll() < .5 ? -1 : 1) * (.8 + roll() * .4); free(drop, P.x + S.x * side, P.y, P.z + S.z * side, T.x * 2 + (roll() - .5), -.3 - roll(), T.z * 2 + (roll() - .5), t, 1.5 + roll() * 1.4, .10 + .16 * roll() * roll()); drop = (drop + 1) % DROPS; fresh = true }
    for (owedPuffs += dt * (8 + 3 * ease(gone)) * (1 - .8 * rest); owedPuffs >= 1; owedPuffs--) { stand(line, s, lift, 0); free(DROPS + puff, P.x + T.x * 3.5, P.y + 4.9, P.z + T.z * 3.5, T.x * v * .25 + (roll() - .5) * .8, 1.5 + roll() * .8, T.z * v * .25 + (roll() - .5) * .8, t, 5 + roll() * 2, 1.3 + roll()); puff = (puff + 1) % PUFFS; fresh = true }
    if (fresh) for (const k of ["position", "aMove", "aGo"]) loose.geometry.attributes[k].needsUpdate = true
    // we stand still and look up
    const up = ease(tilt), x = Math.sin(t * .09) * .9; eye.position.set(x, 4 + .25 * Math.sin(t * .21) + 1.2 * up, 3 - Math.min(5, t * .07) - 3 * up); eye.lookAt(x * .7 + Math.sin(t * .13) * up * 1.2, eye.position.y - 3 + (17.5 + 1.2 * Math.sin(t * .17)) * up, eye.position.z - 100); u.uCam.value.copy(eye.position); dome.position.set(eye.position.x, 0, eye.position.z); stars.position.copy(dome.position)
  }
  return {scene, eye, step,
    draw() { const was = renderer.getRenderTarget(); eye.updateMatrixWorld(); for (const o of unseen) o.visible = false; u.uFlip.value = -1; u.uPx.value *= .5
      try { renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(mirror); renderer.render(scene, eye) } finally { for (const o of unseen) o.visible = true; u.uFlip.value = 1; u.uPx.value = tallPx * .5 * eye.projectionMatrix.elements[5] }
      renderer.setRenderTarget(long); renderer.render(pull.scene, pull.eye); renderer.setRenderTarget(was) },
    resize: fit, dispose() { for (const x of kept) x.dispose() }}
}
