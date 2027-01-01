// A house without an end, by night in the snow: behind every window somebody is alone with their evening. On the release all of them dance, and the house comes
// apart into its rooms, which float round us like lanterns; somebody steps over from the next room to the one who was alone.
import {FLOOR, LIVES, cloth, panes, pipes, props, rails, shell, sillcat, wings} from "./night-house-kit.js"
import {CLOTH, FOLK, LANTERNS, PANES, SHELL, SKY, SNOW, THINGS, WIDE, WINGS} from "./night-house-shaders.js"
import {FLARE, JOINTS, LHX, LHY, LHZ, NP, RHX, RHY, RHZ, between, body, dance, bit, figure, foot, grasp, hand, head, pair, pose, solve} from "./night-house-people.js"
import {WHO, live} from "./night-house-lives.js"
export const about = {name: "house", says: "a house without an end comes apart into its lit rooms, and everybody in them dances"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k, {sin, cos, hypot, PI} = Math
const CW = 3, CH = 3.2, WEST = -10, EAST = 11, LOW = -7, HIGH = 6, GREAT = 1.25, VARIANTS = 3, AIM = -.36, RISE = .36 // a cell; how far the rooms go; the great room's size; poses of each life; how the front stands to us; how far the lens is shifted
export function create({THREE, random, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(58, width / Math.max(1, height), .3, 900), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  // ---- the rooms
  const rooms = []; { const cats = [], last = {}
    const lives = ["piano", "wash", "stars", "cat", "sleepless", "table", "iron", "cello", "bath", "easel", "tea"]
    // near the great one each has its place; the rest is drawn by lot, never the same beside itself
    const set = {"2,0": ["easel", 4], "2,1": ["cello", 1], "0,1": ["piano", 0], "1,1": ["stars", 1], "-1,0": ["table", 1], "-1,1": ["wash", 0], "0,-1": ["iron", 2], "1,-1": ["cat", 0], "2,-1": ["bath", 3], "-1,-1": ["sleepless", 0], "0,2": ["bath", 1], "1,2": ["table", 0], "2,2": ["iron", 0], "-1,2": ["cello", 2], "3,0": ["wash", 1], "3,1": ["tea", 0]}
    for (let r = LOW; r <= HIGH; r++) for (let c = WEST; c <= EAST; c++) { if (r === 0 && c === 1) continue; const great = r === 0 && c === 0, own = set[c + "," + r], lots = lives.filter(l => l !== last[c] && l !== last.left), life = great ? "alone" : own ? own[0] : lots[Math.floor(rnd() * lots.length)]; last[c] = last.left = life
      const seed = great ? .05 : rnd(), h = rnd(), m = {c, r, great, life, v: great ? 0 : Math.floor(rnd() * VARIANTS), seed, hue: great ? 1 : own ? own[1] : h < .42 ? 0 : h < .72 ? 1 : h < .84 ? 4 : h < .93 ? 2 : 3, home: [great ? CW : c * CW + CW / 2, r * CH, great ? .55 : 0], s: great ? GREAT : 1, hw: great ? CW / GREAT : CW / 2, hh: great ? CH / GREAT : CH, arch: great ? .0 : ((c % 3) + 3) % 3 === 1 ? 1 : 0, rail: !great && rnd() < .17, ice: great ? 0 : rnd(), cat: !great && (life === "cat" || rnd() < .08), pipe: !great && ((c % 4) + 4) % 4 === 3}
      m.ww = great ? 1.38 : .74 + .05 * (((r % 2) + 2) % 2); m.sill = great ? .36 : m.rail ? FLOOR + .03 : .50 + .06 * (((c % 2) + 2) % 2); m.top = great ? 2.22 : 2.62
      m.lamp = great ? [.45, 2.0, -1.9] : [(seed - .5) * .9, 2.32, -1.7 - .4 * rnd()]; m.lit = rnd() < .60 || !!own ? 1 : 0; m.now = m.lit; m.wait = 0; m.a = [(rnd() - .5) * 1.15, (rnd() - .5) * .5, (rnd() - .5) * .32, rnd() * 6.28]; m.way = new Float32Array(3); m.p = new THREE.Vector3(); m.q = new THREE.Quaternion(); m.open = 0; m.i = rooms.length; rooms.push(m) } }
  const N = rooms.length, GR = rooms.find(m => m.great), NB = rooms.find(m => m.c === 2 && m.r === 0), EXTRA = 1, table = new Float32Array((N + EXTRA) * WIDE * 4), tRoom = keep(new THREE.DataTexture(table, WIDE, N + EXTRA, THREE.RGBAFormat, THREE.FloatType))
  const ROWS = LIVES.length * VARIANTS * 2 + 1, joints = new Float32Array(ROWS * JOINTS * 4), tPose = keep(new THREE.DataTexture(joints, JOINTS, ROWS, THREE.RGBAFormat, THREE.FloatType)), rowOf = (life, v, k) => (LIVES.indexOf(life) * VARIANTS + v) * 2 + k, LAST = ROWS - 1
  const write = (i, k, a, b, c, d) => { const n = (i * WIDE + k) * 4; table[n] = a; table[n + 1] = b; table[n + 2] = c; table[n + 3] = d }
  const u = Object.fromEntries(Object.entries({tRoom, tPose, uT: 0, uWide: 0, uAspect: 1, uFar: 60, uPx: 800, uGlow: 0, uFall: new THREE.Vector3(), uBox: new THREE.Vector3(26, 24, 15)}).map(([k, value]) => [k, {value}]))
  const shade = ([vertexShader, fragmentShader], more, own) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, side: THREE.DoubleSide, ...more})), ADD = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}
  const put = (g, m, order = 0, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }
  const lists = [], many = (g, m, order, most, size, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); g.instanceCount = 0; const l = {g, a, size, n: 0, mesh: put(g, m, order)}; lists.push(l); return l }
  const add = (l, a, b, c, d) => { const o = l.a.array, n = l.n++ * l.size; if (n >= o.length) { l.n--; return } o[n] = a; if (l.size > 1) { o[n + 1] = b; o[n + 2] = c; o[n + 3] = d } }
  // ---- what is drawn
  put(new THREE.PlaneGeometry(2, 2), shade(SKY, {depthWrite: false}), -10)
  { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 520; i++) { const d = 75 + 260 * Math.pow(rnd(), 1.2), x = (rnd() * 2 - 1) * .95, y = (rnd() * 2 - 1) * .68; a.push(x * d, y * d, -d, rnd()) } g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 4)); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.length / 4 * 3), 3)); var far = put(g, shade(LANTERNS, ADD), -9, THREE.Points) }
  const D = {shell: many(shell(THREE), shade(SHELL), 0, N, 1, "iR"), wings: many(wings(THREE), shade(WINGS), 1, N, 1, "iR"), cloth: many(cloth(THREE), shade(CLOTH, {transparent: true, depthWrite: true}), 6, N, 1, "iR"), panes: many(panes(THREE), shade(PANES, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), 7, N, 1, "iR")}
  const things = shade(THINGS, {}, {uHang: {value: 0}}), hang = k => shade(THINGS, {}, {uHang: {value: k}}), goods = {}
  for (const k of LIVES) goods[k] = many(props[k](THREE), things, 1, k === "alone" ? 1 : 60, 1, "iR"); D.common = many(props.common(THREE), things, 1, N, 1, "iR"); D.lamp = many(props.lamp(THREE), hang(1), 1, N, 1, "iR"); D.rails = many(rails(THREE), hang(-1), 1, 70, 1, "iR"); D.pipes = many(pipes(THREE), hang(-2), 1, 90, 1, "iR"); D.cats = many(sillcat(THREE), hang(-3), 1, 70, 1, "iR")
  const folk = shade(FOLK); D.near = many(figure(THREE, true), folk, 2, 48, 4, "iF"); D.far = many(figure(THREE, false), folk, 2, 420, 4, "iF")
  { const g = new THREE.BufferGeometry(), a = []; for (let i = 0; i < 900 * 4; i++) a.push(rnd()); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(a), 4)); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(2700), 3)); put(g, shade(SNOW, ADD), 9, THREE.Points) }

  // ---- where the eye hangs, and where each room goes when the house lets go
  const START = new THREE.Vector3(8.5, 2.0, 14.4), BACK = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -AIM * -1), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, "YXZ"), view = new THREE.Matrix4(), ball = new THREE.Sphere(), sight = new THREE.Frustum()
  const AHEAD = new THREE.Vector3(), SIDEWAYS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  const places = () => { const tv = Math.tan(eye.fov * PI / 360), th = tv * eye.aspect, yaw = -AIM; AHEAD.set(-sin(yaw), 0, -cos(yaw)); SIDEWAYS.set(cos(yaw), 0, -sin(yaw)); let k = 0
    const front = [[-.80, .02, 17], [.86, -.10, 18.5], [-.74, .84, 17.5], [.74, .90, 19], [-.90, -.66, 15], [.90, -.74, 15.5], [.02, 1.02, 24], [-.34, .0, 30], [.40, -.02, 33], [-.98, .46, 27], [.98, .52, 28], [-.52, -.30, 34], [.60, -.42, 30], [-.1, .72, 38], [.36, .66, 34]], taken = new Set(), spread = Math.max(1, eye.aspect / .46)
    if (spread > 1.6) for (let i = front.length - 1; i >= 0; i--) { const [x, y, z] = front[i]; front[i] = [Math.sign(x) * (.30 + .30 * Math.abs(x)), y, z]; front.push([Math.sign(x || 1) * (.66 + .34 * Math.abs(x)), ((y * 1.7 + 2.3) % 1.9) - .9, z + 2]) }
    const seen = rooms.map(m => { v1.set(...m.home).sub(START); v1.y += m.hh * m.s / 2; const z = Math.max(1, v1.dot(AHEAD)); return {m, x: v1.dot(SIDEWAYS) / z / th, y: v1.y / z / tv + RISE} }) // each goes to the place that is nearest to where we saw it
    for (const [x, y, z] of front) { let best = null, d = 1e9; for (const s of seen) { if (s.m.great || s.m === NB || taken.has(s.m)) continue; const e = hypot((s.x - x) * (eye.aspect > 1 ? 1.6 : .8), s.y - y); if (e < d) { d = e; best = s.m } } if (best) { taken.add(best); best.spot = [x, y, z] } }
    for (const {m, x, y} of seen) { let X, Y, Z
      if (m.great) { X = -.17; Y = .40; Z = 19.5 } else if (taken.has(m)) [X, Y, Z] = m.spot
      else { k++; X = ((k * .7548777) % 1 * 2 - 1) * 1.15; Y = ((k * .5698403) % 1 * 2 - 1) * 1.05 + .05; Z = 40 + 95 * Math.pow((k * .381966) % 1, .8); if (Math.abs(X) < .55 && Y < .04) { if (k % 3) X = Math.sign(X || 1) * (.55 + Math.abs(X)); else { Z = 130 + 30 * m.seed } } }
      m.way[0] = START.x + AHEAD.x * Z + SIDEWAYS.x * X * Z * th; m.way[1] = START.y + (Y - RISE) * Z * tv - m.hh * m.s / 2; m.way[2] = START.z + AHEAD.z * Z + SIDEWAYS.z * X * Z * th } }
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.updateProjectionMatrix(); eye.projectionMatrix.elements[9] = -RISE; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); // the lens is shifted up, as for a picture of a house: its lines stay upright
    u.uPx.value = h / 2 / Math.tan(eye.fov * PI / 360); u.uAspect.value = eye.aspect; places() }

  // ---- bodies
  const P = Array.from({length: ROWS}, () => 0), A = pose(), B = pose(), C = pose(), E = pose(), cast = []
  for (const life of LIVES) for (let v = 0; v < VARIANTS; v++) { const w = WHO[life]; cast.push({life, v, n: w.who.length, sizes: w.who.map(x => x[1]), floor: w.floor, style: {verve: .85 + .3 * rnd(), mirror: (v & 1) === 1, child: w.who[0][1] < .8}, wait: .1 + .22 * v + .2 * rnd(), ready: .15 + .6 * rnd(), phase: rnd(), guest: w.who.length === 1 && v !== 1 && life !== "alone", comes: 1.2 + 4.5 * rnd(), here: 0, wears: [bit.skirt | bit.slim | bit.bun, 0, bit.hat, bit.skirt | bit.slim | bit.long][Math.floor(rnd() * 4)]}) }
  let T = 0, q = 0, beat = 0, gap = .6, sinceBeat = 9, was = false, since = -1, joy = 0, wide = 0, falling = false, low = 0, build = 0, still = 0, fall = 0, drift = 0, toggle = 3, ring = 0, full = 0, company = 0
  const act = () => { const pulse = Math.exp(-((beat % 1 + 1) % 1) * 3.2)
    for (const c of cast) { if (c.life === "alone") continue; A[31] = E[31] = c.sizes[0]; B[31] = C[31] = c.sizes[1] ?? 1; const join = soft((build - c.ready) / .2) * (1 - still), k = since < 0 ? 0 : soft((since - c.wait) / .75) * (1 - soft((c.home ?? 0))), calm = k * joyful
      const r0 = rowOf(c.life, c.v, 0); live(c.life, c.v, q, pulse * join, A, B); const [x, z, face] = c.floor
      if (calm > .001) { if (c.n > 1) { pair(E, C, beat, x, z, c.phase * 6) } else dance(E, beat, x, z, face + (c.phase - .5) * .5, c.style); between(A, A, E, calm); if (c.n > 1) between(B, B, C, calm) }
      if (c.guest && since >= 0) { // somebody comes through the snow from another room, and stays
        const t = (since - c.comes) / 1.9, come = ease(t), up = sin(PI * sat(t)), by = soft((since - c.comes - 1.7) / .9) * joyful; B[31] = C[31] = 1; const sx = c.v ? -1 : 1, gx = mix(sx * 7.5, x + sx * .62, come), gz = mix(5.5, z + .05, come)
        body(B, gx, gz, mix(-sx * 1.5, -sx * .9, come), .02 - 1.3 * up * (1 - come * .6), .25 * up, -.05, .05); foot(B, 0, .10, .42 * up, .25 * up + 1.3 * up * (1 - come * .6)); foot(B, 1, -.10, -.50 * up, .34 * up + 1.3 * up * (1 - come * .6)); head(B, .1, -.05 - .1 * up, .06 * sin(q * .6)); hand(B, 0, mix(.16, .52, up), mix(-.24, .22, up), mix(.16, .12, up), .5); hand(B, 1, mix(-.16, -.52, up), mix(-.24, .18, up), mix(.16, .10, up), .5); const size = soft(t * 3.5); c.here = size
        if (by > 0) { pair(E, C, beat, x, z, c.phase * 6); between(A, A, E, by); between(B, B, C, by) } B[31] = Math.max(.01, size); solve(B, joints, r0 + 1) }
      solve(A, joints, r0); if (c.n > 1) solve(B, joints, r0 + 1) } }
  let joyful = 0
  const lone = () => { // the one at the great window, and who comes to them
    A[31] = E[31] = 1; B[31] = C[31] = 1.03; live("alone", 0, q, 0, A, B); const t = since < 0 ? 0 : since, meet = soft((t - 1.0) / 1.5), go = company > 0 ? 1 : ease((t - .9) / 1.9), dancing = company > 0 ? 1 : soft((t - 3.0) / 1.3)
    if (t > .2 || company) { // turns to the side where somebody comes, and holds out a hand
      body(E, mix(-.10, .0, meet), mix(-.72, -.80, meet), mix(-.6, 1.15, meet), .015, .03 * meet, -.03, .03, .1 * meet); foot(E, 0, .11, .06); foot(E, 1, -.11, -.05); head(E, .15 * meet, -.04, .10); hand(E, 1, -.12, -.16, .20, .2); grasp(E, 0, mix(.05, .46, meet), mix(1.05, 1.16, meet), mix(-.5, -.66, meet), .3); between(A, A, E, soft((t - .2) / .9) + (company ? 1 : 0) > 1 ? 1 : company ? 1 : soft((t - .2) / .9)) }
    // the other one: at the easel until the release, then over the gap in one long step
    live("easel", NB.v, q, 0, B, C); if (t > 0) { const leap = sin(PI * soft((go - .25) / .55)), x = mix(-.7, .78, 1), walk = go * 7; body(C, mix(-.55, .86, go), -.72, -PI / 2 + .25 * (1 - leap), .03, .10 + .10 * leap, 0, .02, .1 * sin(walk)); foot(C, 0, .09, .30 * sin(walk) + .28 * leap, .04 * Math.max(0, cos(walk)) + .16 * leap); foot(C, 1, -.09, -.30 * sin(walk) - .30 * leap, .04 * Math.max(0, -cos(walk)) + .14 * leap); head(C, 0, -.03, 0); hand(C, 1, -.28, -.12 + .25 * leap, mix(.16, .30, meet), .5); const reach = soft((go - .5) / .5); hand(C, 0, mix(.30, .16, reach), mix(-.2, -.12, reach), mix(.15, .42, reach), .3)
      if (go > .75) { const r = soft((go - .75) / .25); C[RHX] = mix(C[RHX], .46, r); C[RHY] = mix(C[RHY], 1.16, r); C[RHZ] = mix(C[RHZ], -.66, r) } between(B, B, C, soft(t / .7)) }
    if (dancing > .001) { pair(C, E, beat, .15, -.95, -1.2, .29); between(A, A, E, dancing); between(B, B, C, dancing) }
    solve(A, joints, rowOf("alone", 0, 0)); solve(B, joints, LAST); return go }

  const step = ({dt, music: m}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const on = m.release > .15; full = sat(m.after)
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); build += (sat(m.build) - build) * Math.min(1, dt * 2); still += (sat((sat(m.gather) - .45) * 2.2) - still) * Math.min(1, dt * 4); if (on && !was && since < 0) { since = 0; still = 0; beat = Math.round(beat / 8) * 8 } was = on
    // the beat as the house hears it: its own clock, drawn to the beats that come
    sinceBeat += dt; if (m.beat) { if (sinceBeat > .28 && sinceBeat < 1.3) { let g = sinceBeat; while (g < .44) g *= 2; while (g > .84) g /= 2; gap += (g - gap) * .35 } sinceBeat = 0; const off = beat - Math.round(beat); beat -= off * .3 } beat += dt / gap
    q += dt * (1 - .96 * still) * (.8 + .5 * sat(m.level)); fall += dt * (1 - .985 * still) * mix(.62, 1, full); if (since >= 0) since += dt
    if (since > 7 && full < .55) falling = true; joyful += ((since >= 0 && !falling ? 1 : falling ? .0 : 0) - joyful) * Math.min(1, dt * (falling ? .8 : 9)); if (since > 5) company = 1
    wide = since < 0 ? 0 : falling ? Math.max(0, wide - dt / 5.5) : Math.min(1, wide + dt / 2.9); u.uT.value = T; u.uWide.value = soft(wide * 1.15); u.uGlow.value = .35 + .5 * wide; u.uFar.value = mix(58, 105, soft(wide)); u.uFall.value.set(-.32 * fall, -1.05 * fall, .10 * fall); far.visible = wide > .02
    // the eye
    drift += dt * (since < 0 ? 0 : mix(.10, .36, soft((since - 1.5) / 3)) * (falling ? 0 : 1)); if (falling) drift *= Math.exp(-dt * .5); const near = 1.3 * soft(T / 26) * (1 - wide), less_ = less ? .3 : 1
    eye.position.copy(START).addScaledVector(AHEAD, near + drift).addScaledVector(SIDEWAYS, .35 * sin(T * .11) * less_); eye.position.y += .25 * sin(T * .14); eye.up.set(.02 * sin(T * .09), 1, 0); v1.copy(AHEAD).addScaledVector(SIDEWAYS, .012 * sin(T * .13)); v1.y += .004; v1.add(eye.position); eye.lookAt(v1); eye.updateMatrixWorld()
    view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); sight.setFromProjectionMatrix(view)
    // now and then, in the quiet, somebody puts a light on or out
    toggle -= dt * (1 - still); if (toggle < 0 && since < 0) { toggle = 1.1 + 1.5 * (ring * .618 % 1); ring++; const m = rooms[Math.floor((ring * .7548777 % 1) * N)]; if (!m.great && Math.abs(m.c) + Math.abs(m.r) > 3) m.lit = m.lit ? 0 : 1 }
    for (const l of lists) l.n = 0
    for (const m of rooms) { const i = m.i, far2 = hypot(m.home[0] - 3, m.home[1] + 1.6), wave = Math.min(1.5, far2 * .085), o = since < 0 ? 0 : soft((since - .05 - wave * .55) / .75) * (falling ? soft(wide * 1.6) : 1), go = falling ? ease(wide) : since < 0 ? 0 : ease((since - .15 - wave * .6) / 2.25)
      const wish = since >= 0 && !falling && since > wave * .9 ? 1.06 : m.lit * (m.dim ?? 1); m.now += Math.max(-dt * 1.3, Math.min(dt * 1.5, wish - m.now)); m.open = o
      if (m.great || m !== NB) { e1.set(m.a[1] * .8 + .07 * sin(T * .23 + m.a[3]), -AIM + m.a[0] + .30 * sin(T * .17 + m.a[3]), m.a[2] + .08 * sin(T * .2 + m.a[3] * 2)); if (m.great) e1.set(.05 + .02 * sin(T * .3), -AIM + .16 + .05 * sin(T * .21), -.035 + .02 * sin(T * .26)); q1.setFromEuler(e1); m.q.identity().slerp(q1, go); v2.set(...m.home); v1.set(m.way[0], m.way[1] + .45 * sin(T * .31 + m.a[3]) * go, m.way[2]); m.p.lerpVectors(v2, v1, go); m.p.addScaledVector(AHEAD, -3.2 * sin(PI * go) * (.5 + m.seed)) }
      m.glow = m.now * (1 + .03 * sin(T * 1.7 + m.seed * 60)) }
    { const g = GR, o = since < 0 ? 0 : falling ? ease(wide) : ease((since - .15) / 2.0), n = NB; v1.set(CW / 2 + 1.62 + CW / 2, -.12, .35).applyQuaternion(g.q).add(g.p); v2.set(...n.home); n.p.lerpVectors(v2, v1, o); e1.set(.02, -AIM - .10 + .03 * sin(T * .24), .05); q1.setFromEuler(e1); n.q.identity().slerp(q1, o) }
    const go = lone(); act()
    for (const m of rooms) { const i = m.i; write(i, 0, m.p.x, m.p.y, m.p.z, m.s); write(i, 1, m.q.x, m.q.y, m.q.z, m.q.w); write(i, 2, m.glow, m.open, m.hue, m.seed); write(i, 3, m.lamp[0], m.lamp[1], m.lamp[2], m.open * (.75 + .25 * sin(T * .9 + m.seed * 30)) * (1 - .35 * soft((since - 3) / 4))); write(i, 4, m.hw, m.hh, m.ww, m.arch); write(i, 5, m.sill, m.top, m.c * CW, m.r * CH); write(i, 6, ((m.r % 3) + 3) % 3 === 0 ? 1 : 0, 0, m.ice, m.open * (1.9 + .2 * sin(T * .8 + m.seed * 20)))
      ball.center.set(0, m.hh * m.s / 2, -1.65 * m.s).applyQuaternion(m.q).add(m.p); ball.radius = m.great ? 4.6 : 3.1; if (!sight.intersectsSphere(ball)) continue
      const d = ball.center.distanceTo(eye.position); add(D.shell, i); add(D.cloth, i); if (d < 62 && !m.great) { add(D.wings, i); if (m.open < .6) add(D.panes, i) } if (m.pipe) add(D.pipes, i); if (m.rail) add(D.rails, i); if (m.cat) add(D.cats, i); if (m.glow < .02) continue
      add(D.lamp, i); if (d < 60) add(D.common, i); if (d < 90) add(goods[m.life], i); const w = WHO[m.life], to = d < 24 ? D.near : D.far; if (m !== NB && d < 110) for (let k = 0; k < w.who.length; k++) add(to, i, rowOf(m.life, m.v, k), w.who[k][0], m.seed * .9 + k * .31); if (m !== NB && d < 90) { const c = cast[LIVES.indexOf(m.life) * VARIANTS + m.v]; if (c.guest && c.here > 0) add(to, i, rowOf(m.life, m.v, 1), c.wears, (m.seed * 3.7 + .4) % 1) } }
    { const a = NB, b = GR, i = N; for (let k = 0; k < WIDE * 4; k++) table[(i * WIDE) * 4 + k] = mix(table[a.i * WIDE * 4 + k], table[b.i * WIDE * 4 + k], go); q1.copy(a.q).slerp(b.q, go); write(i, 1, q1.x, q1.y, q1.z, q1.w); write(i, 2, mix(a.glow, b.glow, go), mix(a.open, b.open, go), go < .5 ? a.hue : b.hue, a.seed); add(D.near, i, LAST, WHO.easel.who[0][0] & (since > .5 ? ~32 : ~0), .62) }
    for (const l of lists) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.a.needsUpdate = true } tRoom.needsUpdate = tPose.needsUpdate = true }
  frame(width, height); step({dt: 0, music: {}})
  return {scene, eye, step, resize: frame, dispose() { for (const x of kept) x.dispose() }}
}
