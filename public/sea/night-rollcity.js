// A town on the inside of a tube: roofs below, beside and head down above. On the release down changes its side; the town tips half round, and then
// the tube opens along one seam and unrolls into a ribbon of roofs that winds through the air among other rolled, ringed and knotted towns.
// As a place in the sea it is half size, a great barrel lying in the water: in by its open, lit end, which faces +z, and after the unrolling the eye
// comes back out of the gate while the ribbon stays standing in the sea behind her.
import {sharing} from "./night-join.js"
import {BACK, BANDS, BODY, CAP, DOVE, FRONT, GROUND, IRON, LAMPS, LOOSE, SC, SEGS, SKY, SMOKE, STEP, THREAD, TOWN, WASH} from "./night-rollcity-shaders.js"
import {createHer} from "./night-her.js"
import {DECK, GIRTH, HUMP, LANES, PITCH, R, ROWS, TYPES, bridge, houses, layout, mason, person, plain, umbrella} from "./night-rollcity-kit.js"
import {BANDWAYS} from "./night-rollcity-bands.js"
import {Numbers} from "./night-pieces.js"
export const about = {name: "rollcity", says: "a town inside a tube tips over, lets go of its weight, and unrolls into the air"}
const sat = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0)), ease = x => { x = sat(x); return x * x * x * (x * (x * 6 - 15) + 10) }, soft = x => { x = sat(x); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
const CLOSER = 9, SPAN = 104, LEAN = .17, QUAY = 47.5 // rows of houses drawn with all their parts; how far off the bridge is at the release; how far the town leans then, and afterwards; where it stands while she comes, with no house near the gate's cut
export function* create({THREE, random, seed, width, height, plan}) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(60, width / Math.max(1, height), .2, 3000), rnd = random ?? (() => .5), kept = [], keep = x => { kept.push(x); return x }
  const less = !!(plan?.reduced || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches), TIP = Math.PI * (less ? .25 : 1), SHIFT = -(Math.PI - TIP)
  const way = new Float32Array(SEGS * 3 * 4), tWay = keep(new THREE.DataTexture(way, SEGS, 3, THREE.RGBAFormat, THREE.FloatType)), bands = yield* BANDWAYS(THREE, rnd), tBand = keep(new THREE.DataTexture(bands.table, SEGS, BANDS * 3, THREE.RGBAFormat, THREE.FloatType)); tBand.needsUpdate = true
  const u = Object.fromEntries(Object.entries({uT: 0, uS: 0, uOpen: 0, uGlow: 0, uLit: .5, uLow: 0, uFloat: 0, uFlow: 0, uTurn: 0, uLoose: 0, uPx: 800, uNear: 0, uOwn: 1, uPlace: 1, uFade: 1}).map(([k, value]) => [k, {value}]))
  const by = new THREE.Vector3(2, -7, -28), her = createHer(THREE, {by, reach: 4})
  Object.assign(u, {tWay: {value: tWay}, tBand: {value: tBand}, uFar: {value: new THREE.Vector3(0, 0, -1)}, uDown: {value: new THREE.Vector3(0, -1, 0)}, uBand: {value: bands.at}, uCut: {value: new THREE.Vector2(FRONT, 900)}}, her.u)
  const shade = ([vertexShader, fragmentShader], more, own) => keep(new THREE.ShaderMaterial({uniforms: own ? {...u, ...own} : u, vertexShader, fragmentShader, toneMapped: false, ...more})), VEIL = {transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, FADE = {transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}
  const put = (g, m, order = 0, Kind = THREE.Mesh) => { const x = new Kind(keep(g), m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x }, slots = (g, name, size, list, live) => { const a = new THREE.InstancedBufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), size); if (live) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
  const sown = (g, lists) => { for (const [name, [size, list]] of Object.entries(lists)) { slots(g, name, size, list); g.instanceCount = list.length / size } return g }, grid = function* (nx, ny, x0, x1, y0, y1, g = new THREE.BufferGeometry()) { const p = new Numbers(), ix = new Numbers(); for (let j = 0; j <= ny; j++) { for (let i = 0; i <= nx; i++) { p.push(mix(x0, x1, i / nx), mix(y0, y1, j / ny), 0); if (i < nx && j < ny) { const n = j * (nx + 1) + i; ix.push(n, n + 1, n + nx + 2, n, n + nx + 2, n + nx + 1) } } if (j % 16 === 15) yield "ground" } g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "ground"; g.setIndex(new THREE.BufferAttribute(yield* ix.array((nx + 1) * (ny + 1) > 65536 ? Uint32Array : Uint16Array), 1)); return g }

  const sky = put(new THREE.SphereGeometry(4000, 24, 16), shade(SKY, {side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}, {uPlace: {value: 1}, uGlow: {value: 0}}), 5); yield "sky"
  // the town itself
  const rows = yield* layout(rnd), town = shade(TOWN, FADE, {uPlain: {value: 0}, uAfar: {value: 0}}), most = Math.max(...rows.map(r => r.length)), close = (yield* houses(THREE)).map(g => { const room = most * (CLOSER + 4), a = slots(g, "iA", 4, new Float32Array(room * 4), true), b = slots(g, "iB", 4, new Float32Array(room * 4), true); put(g, town, 0); return {g, a, b, n: 0} })
  const distant = plain(THREE), far = {g: distant, a: slots(distant, "iA", 4, new Float32Array(most * 54 * 4), true), b: slots(distant, "iB", 4, new Float32Array(most * 54 * 4), true), c: slots(distant, "iC", 3, new Float32Array(most * 54 * 3), true), n: 0}; yield "houses"; put(distant, shade(TOWN, FADE, {uPlain: {value: 1}, uAfar: {value: 0}}), 0); yield "houses"
  let first = null, lastLim = null, lastBase = 0, seeOpen = 1, shrinks = 0, lastCut = 0 // shrinks: while the town rolls up, within how many metres of the two cuts its houses are small, so that none is left as a cut passes
  const settle = (s, lim = 1e4) => { const from = Math.floor((s - 40) / PITCH), limQ = Math.ceil(lim / PITCH) * PITCH; lastBase = s; const cut = u.uCut.value.x + u.uS.value, end = u.uCut.value.y + u.uS.value, edge = shrinks > 0 ? cut : 0; if (from === first && limQ === lastLim && edge === lastCut) return; lastCut = edge; first = from; lastLim = limQ; far.n = 0; for (const c of close) c.n = 0
    for (let i = 0; i < 53 && i * PITCH - 40 <= lim + PITCH; i++) { const r = from + i, list = rows[((r % ROWS) + ROWS) % ROWS]; for (let j = 0; j < list.length; j++) { const h = list[j], t = TYPES[h[0]], near = i < CLOSER + 3, to = near ? close[h[0]] : far, n = to.n++, A = to.a.array, B = to.b.array, size = shrinks > 0 ? Math.max(.01, soft(Math.min(r * PITCH + h[2] - cut, end - r * PITCH - h[2]) / shrinks)) : 1
      A[n * 4] = h[1]; A[n * 4 + 1] = r * PITCH + h[2]; A[n * 4 + 2] = (near ? h[3] : h[3] * t.w) * size; A[n * 4 + 3] = (near ? h[4] : h[4] * t.wall) * size; B[n * 4] = (near ? h[5] : h[5] * t.d) * size; B[n * 4 + 1] = h[6]; B[n * 4 + 2] = h[7]; B[n * 4 + 3] = t.stiff
      if (!near) { const C = far.c.array; C[n * 3] = h[4] * t.top * size; C[n * 3 + 1] = t.turn; C[n * 3 + 2] = t.ridge } } }
    for (const c of close) { c.g.instanceCount = c.n; c.a.needsUpdate = c.b.needsUpdate = true } far.g.instanceCount = far.n; far.a.needsUpdate = far.b.needsUpdate = far.c.needsUpdate = true }
  const groundRows = []; for (let s = BACK; s < BACK + STEP * (SEGS - 1); s += STEP) groundRows.push(s); groundRows.push(FRONT); groundRows.sort((a, b) => a - b)
  const groundMesh = put(yield* (function* () { const p = new Numbers(), ix = new Numbers(); for (let j = 0; j < groundRows.length; j++) { for (let i = 0; i <= 40; i++) { p.push(mix(-GIRTH / 2, GIRTH / 2, i / 40), groundRows[j], 0); if (i < 40 && j < groundRows.length - 1) { const n = j * 41 + i; ix.push(n, n + 1, n + 42, n, n + 42, n + 41) } } if (j % 16 === 15) yield "ground" } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(yield* p.array(), 3)); yield "ground"; g.setIndex(new THREE.BufferAttribute(yield* ix.array(Uint16Array), 1)); return g })(), shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {uAfar: {value: 0}}), 1); yield "ground"
  const groundRange = () => { const cut = u.uCut.value; let j0 = 0, j1 = groundRows.length - 2; while (j0 < j1 && groundRows[j0 + 1] <= cut.x) j0++; while (j1 > j0 && groundRows[j1] >= cut.y) j1--; groundMesh.geometry.setDrawRange(j0 * 240, (j1 - j0 + 1) * 240) }
  // the barrel's gate collar and its shut end, with the ground's own shader: position is across, along, and in from the wall. The collar stands proud of the
  // cut end; the cap is a disc at CAP, and it gives way as the place opens, so the town is seen to go on past it once she is near
  const skin = (parts) => { const p = [], ix = []; for (const [at, nx, ny, flip] of parts) { const base = p.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push(...at(i / nx, j / ny)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = base + j * (nx + 1) + i; if (flip) ix.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2); else ix.push(n, n + 1, n + nx + 1, n + 1, n + nx + 2, n + nx + 1) } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g }
  const noCut = () => ({uCut: {value: new THREE.Vector2(-1e4, 1e4)}})
  const rimMat = shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {...noCut(), uFade: {value: 1}, uAfar: {value: 0}})
  const rimMesh = put(skin([[(x, y) => [-GIRTH / 2 + x * GIRTH, FRONT - 6 + y * 6, -1.6], 128, 1, false], [(x, y) => [-GIRTH / 2 + x * GIRTH, FRONT, -1.6 + y * 1.6], 128, 1, true]]), rimMat, 4); yield "gate"
  const capMat = shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {...noCut(), uFade: {value: 0}, uAfar: {value: 0}})
  const cap = put(skin([[(x, y) => [-GIRTH / 2 + x * GIRTH, CAP, y * R], 64, 3, false]]), capMat, 4); cap.visible = false; yield "gate"
  { const at = []; for (let l = 0; l < LANES; l++) for (let j = -1; j < 24; j++) at.push(-GIRTH / 2 + l * GIRTH / LANES, j, 0); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at.length), 3)); g.setAttribute("iA", new THREE.BufferAttribute(new Float32Array(at), 3)); put(g, shade(LAMPS, {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor}), 6, THREE.Points) }
  // the bridge and the one on it
  yield "lamps"; const START = 62, spans = (yield* bridge(THREE)).map(([a, g]) => { let x = a + SHIFT * R; while (x < -GIRTH / 2) x += GIRTH; return put(g, shade(IRON, {side: THREE.DoubleSide}, {uAt: {value: new THREE.Vector2(x, START + SPAN)}})) })
  yield "bridge"; const who = put(person(THREE), shade(BODY, {side: THREE.DoubleSide}), 1); who.scale.setScalar(SC); yield "bridge"
  // a clock hangs in the hub where the spokes run together, so the gate has a thing in it and not only violet light; as the town unrolls it is hauled up into the sky, and lowered back as it rolls up again
  const clockMat = shade(BODY, {side: THREE.DoubleSide}), clock = (() => { const m = mason(THREE), N = 28, at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z]
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2
      m.quad(at(5.9, a, .4), at(5.9, b, .4), at(5.05, b, .4), at(5.05, a, .4), 2).quad(at(5.9, b, -.4), at(5.9, a, -.4), at(5.9, a, .4), at(5.9, b, .4), 1).quad([0, 0, .32], at(5.05, a, .32), at(5.05, b, .32), at(5.05, b, .32), 6) }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r0 = i % 3 ? 4.35 : 3.95; m.quad(at(r0, a - .035, .42), at(r0, a + .035, .42), at(4.85, a + .035, .42), at(4.85, a - .035, .42), 7) }
    m.stick([-3.6, 4.5, 0], [3.6, 4.5, 0], .22, 7); return put(m.done(false), clockMat, 1) })()
  const hand = (len, w, z) => { const m = mason(THREE); m.quad([-w, -len * .22, z], [w, -len * .22, z], [w * .45, len, z], [-w * .45, len, z], 7); return put(m.done(false), clockMat, 1) }
  const hourHand = hand(2.9, .30, .5), minuteHand = hand(4.3, .20, .58)
  const chains = (() => { const m = mason(THREE); for (const q of [-1, 1]) { m.stick([q * 3.6, 4.5, 0], [q * 5.2, 21.5, 0], .13, 7); for (let i = 1; i < 6; i++) m.stick([q * (3.6 + 1.6 * i / 6) - .3, 4.5 + 17 * i / 6, 0], [q * (3.6 + 1.6 * i / 6) + .3, 4.5 + 17 * i / 6, 0], .09, 7) } return put(m.done(false), clockMat, 1) })()
  yield "clock"
  { const a = [], b = []; for (let i = 0; i < 20; i++) { const lane = -GIRTH / 2 + Math.floor(rnd() * LANES) * GIRTH / LANES, s = Math.floor(rnd() * 16) * PITCH + 4 + rnd() * 6, h = 8 + rnd() * 2.5, n = 4; a.push(lane, s, h + .05, .14); b.push(9, rnd(), 1, 0); for (let j = 0; j < n; j++) { a.push(lane + (j - (n - 1) / 2) * 2, s, h, 2 + rnd() * 1.3); b.push(1.3 + rnd() * .4, rnd(), 0, 0) } } put(sown(yield* grid(2, 3, -.5, .5, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, a], iB: [4, b]}), shade(WASH, {side: THREE.DoubleSide})) }; yield "washing"
  { const a = []; for (let i = 0; i < 30; i++) a.push((rnd() - .5) * GIRTH * .94, rnd() * PITCH * 14, .7 + rnd() * .6, rnd()); put(sown(yield* grid(2, 10, -1, 1, 0, 1, new THREE.InstancedBufferGeometry()), {iA: [4, a]}), shade(SMOKE, VEIL), 8) }; yield "smoke"
  const thread = put(yield* grid(4, 70, -1, 1, 30, 520), shade(THREAD, VEIL), 7); yield "thread"
  { const g = new THREE.InstancedBufferGeometry(), p = [0, 0, .75, .16, 0, -.25, -.16, 0, -.25, 0, .05, -.9, .1, 0, .3, 1.15, 0, .05, .1, 0, -.25, -.1, 0, .3, -.1, 0, -.25, -1.15, 0, .05, .25, 0, -.8, -.25, 0, -.8]; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 10, 11, 4, 5, 6, 7, 8, 9]); const o = []; for (let i = 0; i < 20; i++) o.push(rnd() * 6.28, 70 + rnd() * 90, 9 + rnd() * 13, rnd()); put(sown(g, {iO: [4, o]}), shade(DOVE, {side: THREE.DoubleSide}), 1) }
  yield "doves"; const adrift = []; { const sheet = yield* grid(3, 2, -.6, .6, -.45, .45, new THREE.InstancedBufferGeometry()); sheet.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(sheet.attributes.position.count * 3).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); const m = mason(THREE); umbrella(m, 0, 0, 0, 1.6); m.stick([0, -1.7, 0], [0, 1, 0], .08); const dome = m.done()
    for (const [g, n, kinds] of [[sheet, 64, 2], [dome, 13, 0]]) { const o = [], d = []; for (let i = 0; i < n; i++) { o.push(rnd() * 6.28, 46 + rnd() * (kinds ? 190 : 130), kinds ? .9 + rnd() * .8 : .95 + rnd() * .5, rnd()); d.push(kinds ? (rnd() < .6 ? 0 : 1) : 2, rnd() * 2 - 1, 0) } adrift.push(put(sown(g, {iO: [4, o], iD: [3, d]}), shade(LOOSE, {side: THREE.DoubleSide}), 1)); yield "adrift" } }
  // the other towns
  const others = [put(sown(plain(THREE), {iA: [4, bands.a], iB: [4, bands.b], iC: [3, bands.c]}), shade(TOWN, FADE, {uPlain: {value: 1}, uAfar: {value: 1}, ...noCut(), uFade: {value: 1}}), 3), put(sown(yield* grid(5, SEGS - 1, -1, 1, 0, 1, new THREE.InstancedBufferGeometry()), {iRow: [2, bands.rows]}), shade(GROUND, {side: THREE.DoubleSide, ...FADE}, {uAfar: {value: 1}, ...noCut(), uFade: {value: 1}}), 2)]; yield "other towns"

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

  let T = 0, roll = 0, turned = -TIP + LEAN + .40 * (less ? .4 : 1), push = 0, was = false, since = -1, tipFrom = 0, s = QUAY, v = 0, open = 0, low = 0, lit = .5, glow = 0, falling = false, entered = false, going = 0, hold = 0, left = SPAN, flow = 0, floats = 0, out1 = false, gone = 0 // out1: the sea is coming back round her; gone: for how long
  const spot = new THREE.Vector3(), goal = new THREE.Vector3(), gaze = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
  const frame = (w, h) => { eye.aspect = w / Math.max(1, h); eye.fov = eye.aspect > 1 ? 52 : 60; eye.updateProjectionMatrix(); u.uPx.value = h / 2 / Math.tan(eye.fov * Math.PI / 360) }
  let mine = null
  const step = ({dt, music: m, her: h}) => { dt = Math.min(.05, Math.max(0, dt || 0)); T += dt; const full = sat(m.after), on = m.release > .15
    low += (sat(m.low) - low) * Math.min(1, dt * 2.5); glow += (full - glow) * Math.min(1, dt * .8); lit += (.36 + .14 * sat(m.level) + .22 * full - lit) * Math.min(1, dt * .9)
    if (on && !was && since < 0) { since = 0; tipFrom = turned } was = on
    if (since < 0) { push += (sat(m.hitKick) * .020 - push * 1.4) * Math.min(1, dt * 3); turned = Math.max(-TIP + LEAN - .06, turned + ((-TIP + LEAN - turned) * .034 - push * .5 * (less ? .4 : 1)) * dt) } else { since += dt; turned = tipFrom + TIP * (ease(since / 3) + 2 * soft(since / 3)) / 3 }
    // A house whose middle passes the gate's cut is gone at once. So the town glides only while she is inside: seen from without it stands, before and after.
    // The quiet glide runs out by itself, so the bridge stands at the same place whenever the release comes
    const want = since < 0 ? (START - s) * .035 * (entered || !site.stay) : mix(2, 14, soft((since - 1.2) / 3)) * mix(.45, 1, full); going += (want - going) * Math.min(1, dt * 1.6); v += ((out1 ? 0 : want) - v) * Math.min(1, dt * 1.6); if (roll >= 1) v = 0; s += v * dt; u.uS.value = s
    if (since > 7 && full < .55 && !site.stay) falling = true; if (since > .7) open = falling ? Math.max(0, open - dt * 1.3) : Math.min(6.6, open + dt * 2.7)
    if (out1) { gone += dt; roll = Math.min(1, roll + dt / 4.2) } // as long as she is inside the town stays unrolled, in some songs for half a minute. When the sea comes back round her it rolls itself up, and the whole wheel stands behind her
    const back = site.stay && since > 0 ? soft((since - 8) / 7) : 0 // by then the eye has gone back before the gate, so that the wheel closes in front of her and not round her
    const shut = ease(roll), openNow = open * (1 - shut), bent = lay(turned, openNow, .25 * Math.sin(T * .07)), wide = soft((openNow - .2) / 4.2); lastBase = s - 50 * back * (1 - shut); if (!out1) settle(lastBase, wide < .5 ? mix(CAP, 900, seeOpen * seeOpen) + PITCH : 1e4)
    if (since > .35) { floats += dt; flow += going * dt } u.uFloat.value = floats; u.uFlow.value = flow; u.uOpen.value = wide; u.uT.value = T; u.uLow.value = low; u.uLit.value = lit; u.uGlow.value = glow * .5
    const departing = site.stay && since > 0 && gone < 7
    for (const x of adrift) x.visible = floats > 0; for (const x of others) x.visible = openNow > .3 || departing; thread.visible = wide < .98 && roll < .5
    const shrink = soft(gone / 6); site.box[2] = mix(-58, -48, shrink); site.box[4] = mix(28, 34, shrink) // the box draws in with the far towns, to the wheel and the umbrella over it
    // down, as the washing feels it: it comes after the town, and for a while there is none
    const loose = since < 0 ? 0 : soft(since / .9) * (1 - soft((since - 3.5) / 4)); u.uLoose.value = loose; u.uDown.value.set(Math.sin(T * .5) * .12 * (1 + 3 * loose), -1 + loose * .9, 0)
    bands.move(T, flow, out1 ? 15 + gone : -1)
    // the eye: a little under the middle, just behind the gate, and it rises through it as we fall upward. While it stays, at the end it comes back
    // out of the gate and up, so the unrolled ribbon is left standing in the sea before it
    const rise = since < 0 ? 0 : soft((since - .2) / 3), y = mix(-5, 8, rise) + 12 * wide + 12 * soft((since - 3) / 14)
    eye.position.set(.6 * Math.sin(T * .11) * SC * (1 - shut), mix((y + .5 * Math.sin(T * .17)) * SC, 7 + 1.2 * Math.sin(T * .13), shut), mix(46 * back, 112, shut)) // as it rolls up the whole wheel comes to stand before her, with dark sea round it
    const dip = mix(-.130, mix(-.215, -.10, wide), rise); gaze.set(.02 * Math.sin(T * .09) * SC, dip * SC, -SC).add(eye.position); gaze.lerp(goal.set(0, 1, -16), shut); eye.up.copy(UP); eye.lookAt(gaze)
    { const lift = wide; clock.position.set(mix(0, -20, lift), mix(1, 26, lift), mix(-38, -85, lift)); const cs = mix(1, .75, lift); clock.scale.set(cs, cs, cs); clock.rotation.set(0, .3 * lift, .04 * Math.sin(T * .23) * (1 - lift))
      for (const [h, a] of [[hourHand, -T * Math.PI / 360 - 2.1], [minuteHand, -T * Math.PI / 60]]) { h.position.copy(clock.position); h.scale.set(cs, cs, cs); h.rotation.set(0, .3 * lift, a) }
      chains.position.copy(clock.position); chains.scale.set(cs, cs * Math.max(.02, 1 - lift), cs); chains.rotation.set(0, .3 * lift, clock.rotation.z); chains.visible = lift < .98 }
    by.set(mix(2, 0, wide), mix(-7, 3, wide), mix(-28, -45, wide)); her.step(h, eye, dt); const quarter = mix(1, .25, wide); u.uHerLight.value.x *= quarter; u.uHerLight.value.y *= quarter; u.uHerLight.value.z *= quarter
    mine = {barrel: 1 - wide, others: openNow > .3 || departing, othersFade: departing ? 1 : soft((openNow - .3) / 1.8)}; u.uCut.value.set(wide < .5 ? FRONT : -1e4, wide < .5 ? 900 : 1e4); groundRange(); u.uOwn.value = u.uPlace.value = 1; sky.visible = true; cap.visible = false; rimMat.uniforms.uFade.value = 1 - wide; rimMat.depthWrite = wide < .996; rimMesh.visible = wide < .996; for (const x of others) { x.material.uniforms.uFade.value = 1; x.material.depthWrite = true /* the sky comes after them, and see() is not asked while she is inside */ }
    { const i = HERE + Math.round(mix(330, 400, wide) / STEP); goal.set(way[i * 4] * SC, way[i * 4 + 1] * SC, way[i * 4 + 2] * SC).sub(eye.position).normalize(); spot.set(.10, .10, -1).normalize(); u.uFar.value.copy(goal).lerp(spot, wide).normalize() }
    { const a = (since < .45 ? turned : hold) + SHIFT, hi = DECK + HUMP + .9, go = since < .45 ? 0 : ease((since - .45) / 2.7), off = START + SPAN - s; if (since < .45) { hold = turned; left = off }
      spot.set(Math.sin(a) * hi, -Math.cos(a) * hi, -left); goal.set(-4.6 + 1.5 * Math.sin(T * .23), y + 4.6 + 1.1 * Math.sin(T * .31), -37); who.position.lerpVectors(spot, goal, go)
      who.position.multiplyScalar(SC); if (shut > 0) who.position.lerp(goal.set(7 * Math.sin(T * .07), 31 + 1.4 * Math.sin(T * .11), -6), shut) // the red umbrella sails on slowly above the wheel
      who.rotation.set(.18 * go * Math.sin(T * .27) + .10 * shut * Math.sin(T * .23), .5 * go * Math.sin(T * .19), mix(a + Math.PI, .20 * Math.sin(T * .33) + .16, go)) }
    if (out1) leaveRoom(seeOpen, mine.barrel); else { sky.material.uniforms.uPlace.value = 1; sky.material.uniforms.uGlow.value = u.uGlow.value }; eye.updateMatrixWorld() }
  // as a place in the sea: the barrel's open end is the gate, its walls are the ground strip cut to the barrel, and its sky and the far towns
  // grow only as the place opens. Her light is hers outside and the world's inside, as in the organ
  // The room is still solid while the wheel curls. Only after its cap and rim are solid does its dark sky go.
  // Do not use the stage's fading open for the exit cut or cap: that is only the approach reveal.
  const leaveRoom = (open, barrel) => {
    const shut = ease(roll), from = out1 ? mix(BACK, FRONT, shut) : barrel > .5 ? FRONT : -1e4,
      to = out1 ? mix(BACK + STEP * (SEGS - 1), CAP, shut) : barrel > .5 ? mix(CAP, 900, open * open) : 1e4
    u.uCut.value.set(from, to); groundRange(); shrinks = out1 ? 40 * (1 - roll) : 0; settle(lastBase, !out1 && barrel <= .5 ? 1e4 : to + PITCH)
    const a = out1 ? soft((gone - 3.0) / 1.1) : (1 - open) * barrel
    capMat.uniforms.uCut.value.set(out1 ? to : -1e4, 1e4) // the closing end disc follows the very same cut, not a separate plane
    capMat.uniforms.uFade.value = a; cap.visible = a > .01; capMat.depthWrite = a > .004
    const room = out1 ? 1 - soft((gone - 4.2) / 1.9) : open
    sky.material.uniforms.uPlace.value = room; sky.material.uniforms.uGlow.value = u.uGlow.value
    sky.visible = room > 0; sky.renderOrder = out1 ? -1 : 5
  }
  const site = {gate: [0, 0, 6], box: [-24.5, -24.5, -58, 24.5, 28, 6], glow: 0, stay: false, // the clock in the hub is the gate's own light
    see(e, own, open, she) {
      if (!mine) return; if (she && own < 1 && since > 5) out1 = true; if (she && own > 0) entered = true; seeOpen = open; u.uOwn.value = own; u.uPlace.value = open; leaveRoom(open, mine.barrel)
      for (const x of others) { x.material.uniforms.uFade.value = site.stay ? mine.othersFade : open * mine.othersFade; x.visible = mine.others && (open > .02 || site.stay); x.material.depthWrite = x.material.uniforms.uFade.value > .004 } // solid while they roll away: no see-through towns
      if (she) { const c = u.uHerAt.value; c.set(mix(she.x, her.at.x, own), mix(she.y, her.at.y, own), mix(she.z, her.at.z, own), mix(1.15, her.radius, own)); u.uHerLight.value.w = 1 / (c.w * her.reach) ** 2 }
      else { u.uHerAt.value.set(her.at.x, her.at.y, her.at.z, her.radius * her.here); u.uHerLight.value.w = 1 / (her.radius * her.reach) ** 2 } }}
  yield "ready"; frame(width, height); step({dt: 0, music: {}}); yield "ready"
  return {scene, eye, step, resize: frame, place: site, dispose() { for (const x of kept) x.dispose() }}
}
