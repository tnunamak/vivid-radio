// A town on the inside of a tube: roofs below, beside and head down above. On the release down changes its side; the town tips half round, and then
// the tube opens along one seam and unrolls into a ribbon of roofs that winds through the air among other rolled, ringed and knotted towns.
import {sharing} from "./night-join.js"
import {BACK, BANDS, BODY, DOVE, GROUND, IRON, LAMPS, LOOSE, SEGS, SKY, SMOKE, STEP, THREAD, TOWN, WASH} from "./night-rollcity-shaders.js"
import {DECK, GIRTH, HUMP, LANES, PITCH, R, ROWS, TYPES, bridge, houses, layout, mason, person, plain, umbrella} from "./night-rollcity-kit.js"
import {BANDWAYS} from "./night-rollcity-bands.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "rollcity", says: "a town inside a tube tips over, lets go of its weight, and unrolls into the air"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
const CLOSER = 9, SPAN = 104, LEAN = .17 // rows of houses drawn with all their parts; how far off the bridge is at the release; how far the town leans then, and afterwards
export function* create({THREE, random, seed, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .5, 5200), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches), TIP = Math.PI * (less ? .25 : 1), SHIFT = -(Math.PI - TIP)
  const way = new Float32Array(SEGS * 3 * 4), tWay = keep(new THREE.DataTexture(way, SEGS, 3, THREE.RGBAFormat, THREE.FloatType)), bands = yield* BANDWAYS(THREE, rnd), tBand = keep(new THREE.DataTexture(bands.table, SEGS, BANDS * 3, THREE.RGBAFormat, THREE.FloatType)); tBand.needsUpdate = true
  const u = Object.fromEntries(Object.entries({uT: 0, uS: 0, uOpen: 0, uGlow: 0, uLit: .5, uLow: 0, uFloat: 0, uFlow: 0, uTurn: 0, uLoose: 0, uPx: 800, uNear: 0}).map(([k, value]) => [k, {value}]))
  Object.assign(u, {tWay: {value: tWay}, tBand: {value: tBand}, uFar: {value: new THREE.Vector3(0, 0, -1)}, uDown: {value: new THREE.Vector3(0, -1, 0)}, uBand: {value: bands.at}})
  const shade = ([vertexShader, fragmentShader], more, own) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, ...more})), VEIL = {transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const put = (g, m, order = 0, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }, slots = (g, name, size, list, live) => { const a = new THREE.InstancedBufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size); if (live) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
  const sown = (g, lists) => { for (const [name, [size, list]] of Object.entries(lists)) { slots(g, name, size, list); g.instanceCount = list.length / size } return g }, grid = function* (nx, ny, x0, x1, y0, y1, g = new THREE.BufferGeometry()) { const p = new Numbers(), ix = new Numbers(); for (let j = 0; j <= ny; j++) { for (let i = 0; i <= nx; i++) { p.push(mix(x0, x1, i / nx), mix(y0, y1, j / ny), 0); if (i < nx && j < ny) { const n = j * (nx + 1) + i; ix.push(n, n + 1, n + nx + 2, n, n + nx + 2, n + nx + 1) } } if (j % 16 === 15) yield "ground" } g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "ground"; g.setIndex(new THREE.BufferAttribute(yield* ix.array((nx + 1) * (ny + 1) > 65536 ? Uint32Array : Uint16Array), 1)); return g }

  put(new THREE.SphereGeometry(4000, 24, 16), shade(SKY, {side: THREE.BackSide, depthWrite: false}), 2); yield "sky"
  // the town itself
  const rows = yield* layout(rnd), town = shade(TOWN, {}, {uPlain: {value: 0}, uAfar: {value: 0}}), most = Math.max(...rows.map(r => r.length)), close = (yield* houses(THREE)).map(g => { const room = most * (CLOSER + 4), a = slots(g, "iA", 4, new Float32Array(room * 4), true), b = slots(g, "iB", 4, new Float32Array(room * 4), true); put(g, town); return {g, a, b, n: 0} })
  const distant = plain(THREE), far = {g: distant, a: slots(distant, "iA", 4, new Float32Array(most * 54 * 4), true), b: slots(distant, "iB", 4, new Float32Array(most * 54 * 4), true), c: slots(distant, "iC", 3, new Float32Array(most * 54 * 3), true), n: 0}; yield "houses"; put(distant, shade(TOWN, {}, {uPlain: {value: 1}, uAfar: {value: 0}})); yield "houses"
  let first = null
  const settle = s => { const from = Math.floor((s - 40) / PITCH); if (from === first) return; first = from; far.n = 0; for (const c of close) c.n = 0
    for (let i = 0; i < 53; i++) { const r = from + i, list = rows[((r % ROWS) + ROWS) % ROWS]; for (let j = 0; j < list.length; j++) { const h = list[j], t = TYPES[h[0]], near = i < CLOSER + 3, to = near ? close[h[0]] : far, n = to.n++, A = to.a.array, B = to.b.array
      A[n * 4] = h[1]; A[n * 4 + 1] = r * PITCH + h[2]; A[n * 4 + 2] = near ? h[3] : h[3] * t.w; A[n * 4 + 3] = near ? h[4] : h[4] * t.wall; B[n * 4] = near ? h[5] : h[5] * t.d; B[n * 4 + 1] = h[6]; B[n * 4 + 2] = h[7]; B[n * 4 + 3] = t.stiff
      if (!near) { const C = far.c.array; C[n * 3] = h[4] * t.top; C[n * 3 + 1] = t.turn; C[n * 3 + 2] = t.ridge } } }
    for (const c of close) { c.g.instanceCount = c.n; c.a.needsUpdate = c.b.needsUpdate = true } far.g.instanceCount = far.n; far.a.needsUpdate = far.b.needsUpdate = far.c.needsUpdate = true }
  put(yield* grid(40, SEGS - 1, -GIRTH / 2, GIRTH / 2, BACK, BACK + STEP * (SEGS - 1.01)), shade(GROUND, {side: THREE.DoubleSide}, {uAfar: {value: 0}})); yield "ground"
  { const at = []; for (let l = 0; l < LANES; l++) for (let j = -1; j < 24; j++) at.push(-GIRTH / 2 + l * GIRTH / LANES, j, 0); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at.length), 3)); g.setAttribute("iA", new THREE.BufferAttribute(new Float32Array(at), 3)); put(g, shade(LAMPS, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}), 4, THREE.Points) }
  // the bridge and the one on it
  yield "lamps"; const START = 62, spans = (yield* bridge(THREE)).map(([a, g]) => { let x = a + SHIFT * R; while (x < -GIRTH / 2) x += GIRTH; return put(g, shade(IRON, {side: THREE.DoubleSide}, {uAt: {value: new THREE.Vector2(x, START + SPAN)}})) })
  yield "bridge"; const who = put(person(THREE), shade(BODY, {side: THREE.DoubleSide}), 1); yield "bridge"
  { const a = [], b = []; for (let i = 0; i < 20; i++) { const lane = -GIRTH / 2 + Math.floor(rnd() * LANES) * GIRTH / LANES, s = Math.floor(rnd() * 16) * PITCH + 4 + rnd() * 6, h = 8 + rnd() * 2.5, n = 4; a.push(lane, s, h + .05, .14); b.push(9, rnd(), 1, 0); for (let j = 0; j < n; j++) { a.push(lane + (j - (n - 1) / 2) * 2, s, h, 2 + rnd() * 1.3); b.push(1.3 + rnd() * .4, rnd(), 0, 0) } } put(sown(yield* grid(2, 3, -.5, .5, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, a], iB: [4, b]}), shade(WASH, {side: THREE.DoubleSide})) }; yield "washing"
  { const a = []; for (let i = 0; i < 30; i++) a.push((rnd() - .5) * GIRTH * .94, rnd() * PITCH * 14, .7 + rnd() * .6, rnd()); put(sown(yield* grid(2, 10, -1, 1, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, a]}), shade(SMOKE, VEIL), 6) }; yield "smoke"
  const thread = put(yield* grid(4, 70, -1, 1, 30, 520), shade(THREAD, VEIL), 5); yield "thread"
  { const g = new THREE.InstancedBufferGeometry(), p = [0, 0, .75, .16, 0, -.25, -.16, 0, -.25, 0, .05, -.9, .1, 0, .3, 1.15, 0, .05, .1, 0, -.25, -.1, 0, .3, -.1, 0, -.25, -1.15, 0, .05, .25, 0, -.8, -.25, 0, -.8]; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 10, 11, 4, 5, 6, 7, 8, 9]); const o = []; for (let i = 0; i < 20; i++) o.push(rnd() * 6.28, 70 + rnd() * 90, 9 + rnd() * 13, rnd()); put(sown(g, {iO: [4, o]}), shade(DOVE, {side: THREE.DoubleSide}), 1) }
  yield "doves"; const adrift = []; { const sheet = yield* grid(3, 2, -.6, .6, -.45, .45, new THREE.InstancedBufferGeometry()); sheet.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(sheet.attributes.position.count * 3).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); const m = mason(THREE); umbrella(m, 0, 0, 0, 1.6); m.stick([0, -1.7, 0], [0, 1, 0], .08); const dome = m.done()
    for (const [g, n, kinds] of [[sheet, 64, 2], [dome, 13, 0]]) { const o = [], d = []; for (let i = 0; i < n; i++) { o.push(rnd() * 6.28, 46 + rnd() * (kinds ? 190 : 130), kinds ? .9 + rnd() * .8 : .95 + rnd() * .5, rnd()); d.push(kinds ? (rnd() < .6 ? 0 : 1) : 2, rnd() * 2 - 1, 0) } adrift.push(put(sown(g, {iO: [4, o], iD: [3, d]}), shade(LOOSE, {side: THREE.DoubleSide}), 1)); yield "adrift" } }
  // the other towns
  const others = [put(sown(plain(THREE), {iA: [4, bands.a], iB: [4, bands.b], iC: [3, bands.c]}), shade(TOWN, {}, {uPlain: {value: 1}, uAfar: {value: 1}})), put(sown(yield* grid(5, SEGS - 1, -1, 1, 0, 1, new THREE.InstancedBufferGeometry()), {iRow: [2, bands.rows]}), shade(GROUND, {side: THREE.DoubleSide}, {uAfar: {value: 1}}))]; yield "other towns"

  // Two shaders for these six kinds of small things, for most phones stop for every one
  const of = (...kinds) => scene.children.map(x => x.material).filter(m => kinds.some(([, f]) => m.fragmentShader === f)); yield* sharing(of(IRON, WASH, DOVE, LOOSE)); yield* sharing(of(SMOKE, THREAD))
  // the way through the air: bends along it, added up from where we are, forwards and back
  const pose = new Float32Array(12), HERE = -BACK / STEP
  const lay = (turn, open, wind) => { const bent = soft(open / 6.2)
    for (let dir = 1; dir >= -1; dir -= 2) { const q = pose; q.fill(0); q[5] = -1; q[6] = Math.sin(turn) * -1; q[7] = Math.cos(turn) // place, along, up
      for (let i = HERE; i >= 0 && i < SEGS; i += dir) { const s = BACK + i * STEP, o = i * 4, d = STEP * dir
        const t0 = sat((s - 250) / 140), e = sat((s - 150) / 300), far = sat((s - 420) / 500)
        const yaw = mix(.0062 * t0, .0052 * Math.sin((s - 130) / 125 + wind * .4) * e, bent), lift = mix(.0014 * t0, -.0009 * (1 - e) + .0016 * e * (1 - far) + .0005 * far, bent), roll = -.0050 * Math.sin((s - 130) / 125 + .5 + wind * .5) * e * bent
        const peel = ease((open - sat(s / 1000) * 2.4) / 4); way[o] = q[0]; way[o + 1] = q[1]; way[o + 2] = q[2]; way[o + 3] = mix(1 / R, .14 / R, peel)
        const a = o + SEGS * 4, b = a + SEGS * 4; way[a] = q[3]; way[a + 1] = q[4]; way[a + 2] = q[5]; way[a + 3] = 1 - .52 * bent * soft((s - 130) / 650); way[b] = q[6]; way[b + 1] = q[7]; way[b + 2] = q[8]
        // yaw and lift are meant as seen, not as the town is turned: right is x, up is y
        const ty = yaw * d, tl = lift * d, tx = q[3], tY = q[4], tz = q[5]; const sx = -tz, sz = tx; let nx = tx + sx * ty, ny = tY + tl, nz = tz + sz * ty, l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l
        let ux = q[6], uy = q[7], uz = q[8]; const bx = ny * uz - nz * uy, by = nz * ux - nx * uz, bz = nx * uy - ny * ux; ux += bx * roll * d; uy += by * roll * d; uz += bz * roll * d; const k = ux * nx + uy * ny + uz * nz; ux -= nx * k; uy -= ny * k; uz -= nz * k; l = Math.hypot(ux, uy, uz)
        q[0] += nx * d; q[1] += ny * d; q[2] += nz * d; q[3] = nx; q[4] = ny; q[5] = nz; q[6] = ux / l; q[7] = uy / l; q[8] = uz / l } }
    tWay.needsUpdate = true; return bent }

  let T = 0, turned = -TIP + LEAN + .40 * (less ? .4 : 1), push = 0, was = false, since = -1, tipFrom = 0, s = 0, v = 0, open = 0, low = 0, lit = .5, glow = 0, falling = false, hold = 0, left = SPAN, flow = 0, floats = 0
  const spot = new THREE.Vector3(), goal = new THREE.Vector3(), gaze = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1 ? 52 : 60; eye.updateProjectionMatrix(); u.uPx.value = h / 2 / Math.tan(eye.fov * Math.PI / 360) }
  const step = ({dt, music: m}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after), on = m.release > .15
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); glow += (full - glow) * Math.min(1, dt * .8); lit += (.36 + .14 * sat(m.level) + .22 * full - lit) * Math.min(1, dt * .9)
    if (on && !was && since < 0) { since = 0; tipFrom = turned } was = on
    if (since < 0) { push += (sat(m.hitKick) * .020 - push * 1.4) * Math.min(1, dt * 3); turned = Math.max(-TIP + LEAN - .06, turned + ((-TIP + LEAN - turned) * .034 - push * .5 * (less ? .4 : 1)) * dt) } else { since += dt; turned = tipFrom + TIP * (ease(since / 3) + 2 * soft(since / 3)) / 3 }
    // the quiet glide runs out by itself, so the bridge stands at the same place whenever the release comes
    const want = since < 0 ? (START - s) * .035 : mix(2, 14, soft((since - 1.2) / 3)) * mix(.45, 1, full); v += (want - v) * Math.min(1, dt * 1.6); s += v * dt; u.uS.value = s
    if (since > 7 && full < .55) falling = true; if (since > .7) open = falling ? Math.max(0, open - dt * 1.3) : Math.min(6.6, open + dt * 2.7)
    const bent = lay(turned, open, .25 * Math.sin(T * .07)), wide = soft((open - .2) / 4.2); settle(s)
    if (since > .35) { floats += dt; flow += v * dt } u.uFloat.value = floats; u.uFlow.value = flow; u.uOpen.value = wide; u.uT.value = T; u.uLow.value = low; u.uLit.value = lit; u.uGlow.value = glow * .5
    for (const x of adrift) x.visible = floats > 0; for (const x of others) x.visible = open > .3; thread.visible = wide < .98
    // down, as the washing feels it: it comes after the town, and for a while there is none
    const loose = since < 0 ? 0 : soft(since / .9) * (1 - soft((since - 3.5) / 4)); u.uLoose.value = loose; u.uDown.value.set(Math.sin(T * .5) * .12 * (1 + 3 * loose), -1 + loose * .9, 0)
    bands.move(T, flow)
    // the eye: a little under the middle, and it rises through it as we fall upward
    const rise = since < 0 ? 0 : soft((since - .2) / 3), y = mix(-5, 8, rise) + 12 * wide + 12 * soft((since - 3) / 14); eye.position.set(.6 * Math.sin(T * .11), y + .5 * Math.sin(T * .17), 0)
    const dip = mix(-.130, mix(-.215, -.10, wide), rise); gaze.set(.02 * Math.sin(T * .09), dip, -1).add(eye.position); eye.up.copy(UP); eye.lookAt(gaze)
    { const i = HERE + Math.round(mix(330, 400, wide) / STEP); goal.set(way[i * 4], way[i * 4 + 1], way[i * 4 + 2]).sub(eye.position).normalize(); spot.set(.10, .10, -1).normalize(); u.uFar.value.copy(goal).lerp(spot, wide).normalize() }
    { const a = (since < .45 ? turned : hold) + SHIFT, hi = DECK + HUMP + .9, go = since < .45 ? 0 : ease((since - .45) / 2.7), off = START + SPAN - s; if (since < .45) { hold = turned; left = off }
      spot.set(Math.sin(a) * hi, -Math.cos(a) * hi, -left); goal.set(-4.6 + 1.5 * Math.sin(T * .23), y + 4.6 + 1.1 * Math.sin(T * .31), -37); who.position.lerpVectors(spot, goal, go)
      who.rotation.set(.18 * go * Math.sin(T * .27), .5 * go * Math.sin(T * .19), mix(a + Math.PI, .20 * Math.sin(T * .33) + .16, go)) }
    eye.updateMatrixWorld() }
  yield "ready"; frame(width, height); step({dt: 0, music: {}}); yield "ready"
  return {scene, eye, step, resize: frame, dispose() { for (const x of kept) x.dispose() }}
}
