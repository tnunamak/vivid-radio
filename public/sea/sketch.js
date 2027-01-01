// The first drawing of a visit. It is there before the sea is, and the sea grows out of it.
//
// While a phone builds the world, its page stands still for a third of a second at a time. So a worker draws meanwhile, on a canvas of
// its own: the light of this very visit opens in the dark, the jellyfish is drawn into it stroke by stroke with the bell, the arms and
// the swimming of the real one (hero-shape.js, hero-strands.js), at the place in the picture where the real one will be, and currents of
// light bend round it. When the first step of the world is done, the page tells where its camera looks and what stands there (sketch-world.js):
// the currents then swing over into the outlines of the coming things. The real picture comes up under the lines with the same jellyfish in
// the same stroke, fills them, and they go out.
//
// Everything here is lines on a 2D canvas, so the card has no shader to build for it. The file is a worker when the page starts it as one,
// and a module for a browser that has no canvas for workers. Lengths are metres in the space of the camera: x right, y up, z towards us.
import {MEDIA, DARKS} from "./media.js"
import {createShape, ROWS} from "./hero-shape.js"
import {createStrands, ARMS, NODES} from "./hero-strands.js"
import {depthOf, linesOf} from "./sketch-trace.js"

const FAR = 26.1, LEAN = [-.45, .82, .35], VIEW = Math.tan(25 * Math.PI / 180) // the greeting of hand.js, through a lens of 50 degrees
const SILKS = 7, STREAMS = 98, KNOTS = 26, TENTACLES = 36, GROUND = [7, 3, 16]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x7F4A7C15 | 0, 0xC2B2AE35); h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39); return ((h ^ h >>> 15) >>> 0) / 4294967296 }
const mixed = (a, b, k) => a.map((x, i) => mix(x, b[i], k)), scaled = (a, k) => a.map(x => x * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = a => scaled(a, 1 / (Math.hypot(...a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

// The little of three.js that the bell and the strands ask for.
class Vec { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z) } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this } copy(v) { return this.set(v.x, v.y, v.z) } getComponent(k) { return k ? k > 1 ? this.z : this.y : this.x }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z } length() { return Math.sqrt(this.dot(this)) } divideScalar(k) { return this.set(this.x / k, this.y / k, this.z / k) } normalize() { return this.divideScalar(this.length() || 1) } addScaledVector(v, k) { return this.set(this.x + v.x * k, this.y + v.y * k, this.z + v.z * k) } }
const SMALL = {Vector3: Vec, DataTexture: class { constructor(data) { this.image = {data} } dispose() {} }}

/** The colours in which a visit opens, before a song has a word in it: as director.js draws them from the number of the visit. night, white, gold, violet and which dark. */
export function openingOf(seed) {
  let h = Math.imul(2166136261 ^ seed, 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h = (h ^ h >>> 16) >>> 0
  const n = h % 9973 + seed % 9973, lean = i => { let h = Math.imul(n * 4 + i, 2654435761); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296 }
  const score = [.84, .015, .052, .84].map((x, i) => x + .8 * lean(i)), order = [0, 1, 2, 3].sort((a, b) => score[b] - score[a]), k = clamp(.76 + (score[order[0]] - score[order[1]]) * .4, .76, .94), share = [0, 0, 0, 0]
  share[order[0]] = k; share[order[1]] = 1 - k
  return {share, dark: (h >>> 9) % 4 === 0 ? 0 : 1 + (h >>> 12) % 3}
}

// The open distance in one direction, as water.js scatters it and post.js prints it, for the dark media a visit opens in.
const LOOKS = ["nightDeep", "nightMid", "nightBright", "deep", "mid", "bright", "moon", "beam", "far"], TURNS = [[-.85, .22, -.30, -.22], -.32, -.40, .95]
export function tableOf(dark) {
  return Object.values(MEDIA).map((medium, m) => Object.fromEntries(LOOKS.map(row => { const [x, y, z] = (m ? medium : DARKS[dark])[row]; if (row === "far" || row === "moon") return [row, [x, y, z]]
    const lean = (m ? TURNS[m] : TURNS[0][dark]) * .1892, c = Math.cos(lean), s = Math.sin(lean) * .57735, o = (1 - c) * (x + y + z) / 3
    return [row, [Math.max(0, x * c + o + (z - y) * s), Math.max(0, y * c + o + (x - z) * s), Math.max(0, z * c + o + (y - x) * s)]] })))
}
export function lightAlong(rd, {share, table, sun, life = .16}, across = 0) {
  const sin = Math.sin, w4 = (() => { if (Math.max(...share) > .997) return share
    const q = [0, 1, 2].map(i => rd[i] + .3 * sin(rd[(i + 1) % 3] * 2.7 + [.4, 2.1, 4][i])), f = [0, 1, 2].map(i => sin(q[(i + 2) % 3] * 5.3 + q[(i + 1) % 3] * 2.2)), p = q.map((x, i) => x + .13 * f[i] + .06 * sin(q[(i + 1) % 3] * 13 + f[i] * 2))
    const home = [[-.62, -.45, -.64], [.75, .38, .54], [-.7, .1, .7], [.62, -.22, -.75]], w = share.map((x, i) => ss(0, .08, x) * Math.exp(9 * (x - 1) + 5 * dot(p, home[i]))), sum = w.reduce((a, b) => a + b); return w.map(x => x / sum) })()
  const row = name => [0, 1, 2].map(c => w4.reduce((a, w, m) => a + w * table[m][name][c], 0)), day = ss(0, .85, life), look = row("far"), pale = look[2], toward = dot(rd, sun)
  const k = [rd[0] + .17 * sin(rd[2] * 5.3 + 1) + .07 * sin(rd[1] * 11 + 2), rd[1] + .17 * sin(rd[0] * 5.3 + 3) + .07 * sin(rd[2] * 11), rd[2] + .17 * sin(rd[1] * 5.3 + 5) + .07 * sin(rd[0] * 11 + 4)]
  let fold = sin(k[0] * 4.1 + k[1] * 1.7 + 1.6 * sin(k[1] * 2.6 + .6) + 1.3 * sin(k[2] * 3.1 + 2)) * .5 + .5; fold = mix(fold, fold * fold * (3 - 2 * fold), .5)
  const up = clamp((toward * .5 + .5) * .62 + (fold - .36) * .46), side = clamp(dot(rd, [.77, -.36, .53]), -1, 1) * .5 + .5, hi = ss(.5, 1, up), q = Math.max(toward, 0), s2 = q * q, s4 = s2 * s2
  const mid = mixed(row("nightMid"), row("mid"), day).map((x, i) => x * mix(1, mix([1.25, .72, 1.06][i], mix([.8, 1.08, 1][i], [.92, 1.02, 1][i], pale), side), 1 - .35 * pale))
  let c = mixed(mixed(row("nightDeep"), row("deep"), day), mid, ss(.1, .72, up)); c = mixed(c, mixed(row("nightBright"), row("bright"), day), hi * hi * .72)
  const breath = ss(.45, 0, up); c = c.map((x, i) => x + mix([.004, .003, .016][i], [.02, .004, .034][i], day) * breath)
  const folds = 1 + look[1] * .22 * sin(rd[0] * 2.6 + 1.7 * sin(rd[1] * 2.1 + .6)) * sin(rd[2] * 2.9 - 1.3 * rd[1] + .9), beam = mixed(row("moon"), row("beam"), day), b = s4 * s2 * .022 + s4 * s4 * s4 * s4 * .1
  return printed(c.map((x, i) => x * folds + beam[i] * b), across)
}
function printed(c, across) {
  const Y = [.2126, .7152, .0722]; c = scaled(c, 1.27); let l = dot(c, Y); const lift = l / (l + .35)
  c = c.map((x, i) => x * mix([1.1, .96, 1.12][i], [1.02, 1, 1.03][i], lift) * [.93, 1, 1.13][i]); c = c.map(x => Math.max(0, mix(l, x, .964)) * (1 - .2 * ss(.12, .8, across)) * .92)
  l = dot(c, Y); c = scaled(c, 1 - mix(1, .42, ss(.1, .6, (c[0] - c[2]) / Math.max(c[0], 1e-4))) * mix(.18, .58, ss(.14, .9, l)))
  const k = 1.3276, bend = Math.pow(1 + Math.pow(Math.max(...c) / .9, 3), (1 - k) / (3 * k)); c = scaled(c, bend); const y = Math.max(dot(c, Y), 1e-5)
  c = c.map(x => mix(x * Math.pow(y / .072, k - 1), .072 * Math.pow(Math.max(x, 1e-5) / .072, k), .5) * 1.12); const x = Math.min(...c), low = x < .08 ? x - 6.25 * x * x : .04
  return c.map(x => { x = clamp(x - low); return x < .0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - .055 })
}

// What the lines are drawn with in each opening: the flesh of the jellyfish, its bright edge, and the light that runs in the currents.
const PENS = [[[182, 112, 255], [168, 224, 255], [86, 206, 226]], [[255, 84, 176], [255, 196, 214], [255, 106, 132]], [[255, 116, 196], [255, 214, 226], [214, 156, 214]], [[244, 128, 206], [240, 236, 178], [176, 206, 98]], [[214, 88, 255], [226, 190, 255], [142, 108, 255]]]
const ink = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a).toFixed(3)})`

/** canvas: 2D, of any kind. sheet(w, h): another small canvas. seed: the number of the visit. Everything else comes as a word (see tell). */
export function createSketch({canvas, sheet, seed, reduced = false}) {
  const g = canvas.getContext("2d"), number = Math.floor(hash(seed, 1) * 1e6), chance = (() => { let n = 0; return () => hash(number, 99 + n++) })()
  const first = openingOf(seed), pens = PENS[first.share[3] > .5 ? 4 : first.dark].map(c => [...c])
  const shape = createShape(SMALL), strands = createStrands(SMALL, chance, TENTACLES), roots = strands.info.map(() => ({p: new Vec(), d: new Vec(), side: new Vec()}))
  let w = 0, h = 0, unitPx = 1, middle = 0, t = 0, squeeze = 0, spin = hash(number, 2) * 6.28, handed = -1, hurry = 1, beat = 0, beats = [], marks = 0 // marks: how much is in this picture
  // the lead swims on through open water, so that its arms trail; only its pose is drawn, always at the same place
  const lead = {position: new Vec(), forward: new Vec(...unit(LEAN)), velocity: 1}
  let axis = unit(LEAN), sideways = unit(cross(axis, [0, 0, 1])), ahead = cross(sideways, axis), pose = null, near = 0, camera = null // near: how far ours has become the real one
  const hub = [0, 0, -FAR], drift = () => reduced ? 4 : t
  const own = {profile: new Float32Array(ROWS * 8), nodes: new Float32Array((ARMS + TENTACLES) * NODES * 3)}, drawn = {profile: new Float32Array(ROWS * 8), nodes: new Float32Array(own.nodes.length)}

  // ---- the light ----
  const COLS = 26, LINES = 48, sheets = []
  const paintLight = look => { const s = sheet(COLS, LINES), c = s.getContext("2d"), image = c.createImageData(COLS, LINES), q = look.turn ?? [0, 0, 0, 1], [x, y, z, r] = q, sx = VIEW * w / h
    for (let j = 0; j < LINES; j++) for (let i = 0; i < COLS; i++) {
      const u = i / (COLS - 1), v = j / (LINES - 1), a = [(u * 2 - 1) * sx, (1 - v * 2) * VIEW, -1], b = cross([x, y, z], a), e = cross([x, y, z], b), rd = unit(a.map((k, n) => k + 2 * (r * b[n] + e[n]))), out = lightAlong(rd, look, ((u - .5) ** 2 + (v - .5) ** 2) * 2), o = (j * COLS + i) * 4
      image.data[o] = out[0] * 255; image.data[o + 1] = out[1] * 255; image.data[o + 2] = out[2] * 255; image.data[o + 3] = 255
    }
    c.putImageData(image, 0, 0); sheets.push({s, from: t}); if (sheets.length > 2) sheets.shift() }
  const guess = {share: first.share, table: tableOf(first.dark), sun: unit([.35, .9, .25]), turn: [0, .29 * (hash(number, 3) < .5 ? -1 : 1), 0, .957]}

  // ---- the jellyfish ----
  const sway = new Vec(); const seat = (r, y, a, to) => { const c = Math.cos(a + spin) * r, s = Math.sin(a + spin) * r; to[0] = axis[0] * y + sideways[0] * c + ahead[0] * s; to[1] = axis[1] * y + sideways[1] * c + ahead[1] * s; to[2] = axis[2] * y + sideways[2] * c + ahead[2] * s; return to }
  const place = [0, 0, 0], swim = dt => {
    // one long stroke and a glide, and with music a stroke on its beats
    const cycle = t * .56 % 1, stroke = ss(0, .2, cycle) * (1 - ss(.24, .8, cycle)), calm = pose ? Math.exp(-(t - pose.at) * 2.2) : 1
    squeeze = Math.max(stroke * .8 * calm, beat * .9); beat *= Math.exp(-dt * 4.5); shape.step(squeeze, .45, dt); if (!pose) spin += dt * .035
    lead.velocity += (1.15 + 1.7 * squeeze - lead.velocity) * dt * 3; lead.position.addScaledVector(lead.forward, lead.velocity * dt)
    strands.info.forEach((s, c) => { const {p, d, side} = roots[c]; let r, y, dr, dy
      if (s.arm) { r = .1; y = shape.at(.04)[1] - .5; dr = .28; dy = -1 } else { const [r1, y1] = shape.at(.905, 1), [r0, y0] = shape.at(.84, 1), n = Math.hypot(r1 - r0, y1 - y0) || 1; r = r1 + shape.flick * .06; y = y1; dr = (r1 - r0) / n; dy = (y1 - y0) / n - .6 }
      seat(r, y, s.angle, place); p.set(...place).addScaledVector(lead.position, 1); d.set(...seat(dr, dy, s.angle, place)).normalize(); side.set(...seat(0, 0, 0, place).map((_, i) => sideways[i])) })
    strands.step(roots, lead, .45, squeeze, t, dt)
  }
  const settle = () => { strands.write(roots); const from = strands.texture.image.data, base = strands.base, P = lead.position; own.profile.set(shape.texture.image.data.subarray(0, ROWS * 8))
    for (let c = 0; c < ARMS + TENTACLES; c++) for (let i = 0; i < NODES; i++) { const q = (c * 2 * NODES + i) * 4, o = (c * NODES + i) * 3; own.nodes[o] = from[q] + base.x - P.x; own.nodes[o + 1] = from[q + 1] + base.y - P.y; own.nodes[o + 2] = from[q + 2] + base.z - P.z } }
  const blend = k => { for (const name of ["profile", "nodes"]) { const a = own[name], b = pose?.[name], to = drawn[name]; if (name === "nodes") k = handed < 0 ? 0 : ss(0, .45, t - handed); if (!b || !k) to.set(a); else for (let i = 0; i < to.length; i++) to[i] = a[i] + (b[i] - a[i]) * k } }

  // ---- the currents, and what they turn into ----
  // The currents are a few sheets of silk, each a dozen threads side by side that widen, cross over and close again.
  const silks = Array.from({length: SILKS}, (_, i) => { const r = n => hash(number, i * 16 + n); return {turn: i * 2.4 + r(1), ring: .30 + 1.25 * (i + .5 * r(2)) / SILKS, long: 1.7 + 1.5 * r(3), climb: (r(4) - .5) * .9, tall: .60 + .35 * r(5), pace: (.045 + .05 * r(6)) * (i % 3 === 2 ? -1 : 1), wide: .16 + .26 * r(7), twist: 1 + 1.8 * r(8), phase: r(9) * 6.28} })
  const streams = Array.from({length: STREAMS}, (_, i) => { const silk = silks[i % SILKS], n = Math.ceil(STREAMS / SILKS), off = (Math.floor(i / SILKS) + .5) / n * 2 - 1; return {silk, off, ring: silk.ring, faint: .16 + .34 * Math.pow(Math.abs(off), 3) + .14 * hash(number, i + 500), at: .10 + .55 * silk.ring + .20 * Math.abs(off) + .10 * hash(number, i + 900), pen: i % SILKS % 3, to: null, gone: 0} })
  const stood = new Set(), runs = [] // the lines of the world, in its own metres: {points, from, done, stream}
  const flow = ({silk: c, off}, k, to) => { // a point of a thread, k 0..1 along it: round the jellyfish, pulled out into the way it swims
    const now = drift(), a = c.turn + now * c.pace + (k + off * .05) * c.long, open = c.wide * Math.sin(k * Math.PI * .86 + .22) * Math.cos(k * c.twist * 3.1 + c.phase + now * .16), r = (c.ring + c.climb * (k - .5)) * (1 + .10 * Math.sin(a * 3 + c.phase + now * .13)) + off * open + .05 * squeeze * Math.exp(-2 * c.ring), x = Math.cos(a) * r, y = Math.sin(a) * r * c.tall
    to[0] = x * .872 - y * .49; to[1] = x * .42 + y * .872 + .06 * Math.sin(k * 5 + off * .8 + now * .2 + c.phase) }
  const seen = (x, y, z, to) => { const v = camera.view, a = v[0] * x + v[4] * y + v[8] * z + v[12], b = v[1] * x + v[5] * y + v[9] * z + v[13], d = -(v[2] * x + v[6] * y + v[10] * z + v[14]); if (d < .1) return false
    to[0] = w / 2 + a / d * camera.lens[0] * w / 2; to[1] = h / 2 - b / d * camera.lens[1] * h / 2; return true }
  const wanted = [], // the outlines that are being looked for, a piece with each picture
    trace = function* ({things, view, lens}) { const W = 152, H = Math.round(W * h / w), lines = linesOf(yield* depthOf(things, view, lens, W, H), W, H), free = streams.filter(s => !s.to && !s.gone)
    const back = invert(view), hub = [.5, middle / h]
    const found = lines.map(({line, id}) => { const n = line.length / 3, points = new Float32Array(KNOTS * 3); let close = 9
      for (let i = 0; i < KNOTS; i++) { const f = i * (n - 1) / (KNOTS - 1), j = Math.min(n - 2, Math.floor(f)), k = f - j, x = mix(line[j * 3], line[j * 3 + 3], k), y = mix(line[j * 3 + 1], line[j * 3 + 4], k), d = 1 / mix(line[j * 3 + 2], line[j * 3 + 5], k), a = (x * 2 - 1) / lens[0] * d, b = (1 - y * 2) / lens[5] * d; close = Math.min(close, Math.hypot((x - hub[0]) * w / h, y - hub[1]))
        for (let r = 0; r < 3; r++) points[i * 3 + r] = back[r] * a + back[4 + r] * b - back[8 + r] * d + back[12 + r] }
      return {id, points, close, near: 1 / line[Math.floor(n / 2) * 3 + 2]} }).sort((a, b) => a.close - b.close)
    free.sort((a, b) => a.ring - b.ring)
    found.forEach((f, i) => { const s = free[Math.floor(i * free.length / Math.max(found.length, free.length))]; const run = {...f, from: t + f.close * 1.1 / hurry + .012 * i, stream: s && !s.to ? s : null, end: stood.has(f.id) ? t + 1.6 : -1}; if (run.stream) run.stream.to = run; runs.push(run) }) }

  // ---- drawing ----
  const put = (x, y, z) => { const d = Math.max(.3, -hub[2] - z); return [w / 2 + (hub[0] + x) / d * unitPx, middle - (hub[1] + y) / d * unitPx] }
  const point = [0, 0], stroke = (points, n, upTo = 1) => { // points: x, y in pixels. upTo: how much of it is drawn so far
    const last = clamp(upTo) * (n - 1), whole = Math.floor(last); if (last <= 0) return; g.moveTo(points[0], points[1])
    for (let i = 1; i <= whole; i++) { const x = points[i * 2], y = points[i * 2 + 1]; if (i < whole) g.quadraticCurveTo(x, y, (x + points[i * 2 + 2]) / 2, (y + points[i * 2 + 3]) / 2); else g.lineTo(x, y) }
    if (whole < n - 1) { const f = last - whole; point[0] = mix(points[whole * 2], points[whole * 2 + 2], f); point[1] = mix(points[whole * 2 + 1], points[whole * 2 + 3], f); g.lineTo(point[0], point[1]) } else { point[0] = points[n * 2 - 2]; point[1] = points[n * 2 - 1] } }
  const draw = (color, wide, a) => { marks++; g.strokeStyle = ink(color, a); g.lineWidth = wide; g.stroke() }
  const spark = (x, y, r, color, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, ink(color, a)); s.addColorStop(.35, ink(color, a * .3)); s.addColorStop(1, ink(color, 0)); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2) }
  const buffer = new Float32Array(128)

  function light(alpha) {
    g.globalCompositeOperation = "copy"; g.globalAlpha = 1; g.fillStyle = ink(GROUND, alpha); g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"
    if (!alpha) return
    sheets.forEach(({s, from}, i) => { g.globalAlpha = alpha * (i ? ss(0, .7, t - from) : ss(-.12, .35, t)); g.drawImage(s, 0, 0, w, h) }); g.globalAlpha = 1
    const open = ss(-.25, 1.4, t * hurry), reach = h * mix(.22, 1.25, open), dark = (1 - ss(.55, 1, open)) * alpha; if (dark > 0) { const s = g.createRadialGradient(w / 2, middle, reach * .12, w / 2, middle, reach); s.addColorStop(0, ink(GROUND, 0)); s.addColorStop(1, ink(GROUND, dark)); g.fillStyle = s; g.fillRect(0, 0, w, h) }
  }
  function currents(alpha) {
    const px = Math.min(w, h) * .46, wide = Math.max(1, h / 900)
    for (const s of streams) { const grown = reduced ? 1 : clamp((t * hurry - s.at) / 1.3), swing = s.to ? ss(0, .75, (t - s.to.from) * hurry) : 0; if (grown <= 0) continue
      let a = alpha * s.faint * ss(0, .4, grown); if (s.gone) a *= 1 - ss(0, 1.1, t - s.gone); if (a < .01 && !swing) continue
      if (s.to && swing >= 1) continue // drawn as a line of the world
      for (let i = 0; i < KNOTS; i++) { flow(s, i / (KNOTS - 1), point); buffer[i * 2] = w / 2 + point[0] * px; buffer[i * 2 + 1] = middle + point[1] * px }
      if (swing) { let ok = true; for (let i = 0; i < KNOTS && ok; i++) { const p = s.to.points; ok = seen(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], point); buffer[i * 2] = mix(buffer[i * 2], point[0], swing); buffer[i * 2 + 1] = mix(buffer[i * 2 + 1], point[1], swing) } if (!ok) continue; a = mix(a, alpha * .8, swing) }
      g.beginPath(); stroke(buffer, KNOTS, 1 - Math.pow(1 - grown, 2)); draw(pens[(s.pen + 2) % 3], wide * .8, a * .55); g.beginPath(); const from = Math.round(KNOTS * .2), to = Math.round(KNOTS * .8); stroke(buffer.subarray(from * 2), to - from, (1 - Math.pow(1 - grown, 2)) * 1.7 - .35); draw(pens[(s.pen + 2) % 3], wide * .8, a * .8)
      if (grown < 1 && Math.abs(s.off) > .9) spark(point[0], point[1], 5 * wide, pens[1], a * 1.6) }
  }
  function outlines(alpha) {
    const wide = Math.max(1, h / 900), pulse = (1 + .7 * beat) * (handed < 0 ? 1 : 1 - ss(6, 7.5, t - handed)) // what has not come by then is not waited for
    for (const r of runs) { const age = (t - r.from) * hurry, grown = r.stream ? age >= .75 ? 1 : 0 : clamp(age / .8); if (grown <= 0) continue
      const a = alpha * (r.end < 0 ? 1 : 1 - ss(0, .9, t - r.end)) * clamp(1.25 - r.near / 90, .3, 1) * pulse; if (a < .01) continue
      let ok = true; for (let i = 0; i < KNOTS && ok; i++) { ok = seen(r.points[i * 3], r.points[i * 3 + 1], r.points[i * 3 + 2], point); buffer[i * 2] = point[0]; buffer[i * 2 + 1] = point[1] } if (!ok) continue
      g.beginPath(); stroke(buffer, KNOTS, 1 - Math.pow(1 - grown, 2)); const thick = wide * clamp(26 / r.near, .7, 1.9); draw(pens[2], thick * 4, a * .2); draw(mixed(pens[2], pens[1], .35), thick, a * .85)
      if (grown < 1) spark(point[0], point[1], 6 * wide, pens[1], a) }
  }
  function jelly(alpha) {
    const age = t * hurry, wide = Math.max(1, h / 900), P = drawn.profile, at = (row, wall) => { const o = (ROWS * wall + row) * 4; return [P[o], P[o + 1]] }
    const flesh = ss(.5, 1.4, age), [cx, cy] = put(0, 0, 0), size = unitPx / -hub[2]
    spark(cx, cy, size * mix(1.2, 3.1, ss(0, .9, age)) * (1 + .1 * squeeze), pens[0], alpha * (.34 + .16 * squeeze + .2 * beat) * ss(0, .5, age))
    // the bell: sixteen lappets, eight of them a little longer, as in hero-shape.js
    const rim = a => 1 - .09 * (1 - Math.pow(Math.abs(Math.sin(a * 8)), .5)) - .015 * (1 - Math.abs(Math.sin(a * 4))), down = i => ROWS * i, line = new Float32Array(130), front = a => { seat(1, 0, a, place); return place[2] }
    const body = down => { g.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, [r, y] = at(Math.round(down * rim(a) * (ROWS - 1)), 0), [x2, y2] = put(...seat(r, y, a, place)); if (i) g.lineTo(x2, y2); else g.moveTo(x2, y2) } }
    if (flesh > 0) { // the gel: the crown over the mouth, seen through
      for (const down of [.35, .55, .72, .86, 1]) { body(down); g.fillStyle = ink(pens[0], alpha * flesh * .085); g.fill() } }
    // canals from the crown to the rim, one after the other
    for (let c = 0; c < 32; c++) { const a = (c + .5) / 32 * Math.PI * 2, grown = clamp((age - .012 * ((c * 7) % 32)) / .45); if (grown <= 0) continue; const facing = front(a), end = rim(a)
      for (let i = 0; i < 12; i++) { const [r, y] = at(Math.round((.05 + .95 * i / 11) * end * (ROWS - 1)), 0), [x2, y2] = put(...seat(r, y, a, place)); line[i * 2] = x2; line[i * 2 + 1] = y2 }
      g.beginPath(); stroke(line, 12, 1 - Math.pow(1 - grown, 2)); const a2 = alpha * mix(.3, .8, clamp(facing * .5 + .5)) * (c % 2 ? .5 : 1); draw(pens[0], wide * 2.6, a2 * .3); draw(mixed(pens[0], pens[1], c % 2 ? .15 : .55), wide * .9, a2)
      if (grown < 1) spark(point[0], point[1], 5 * wide, pens[1], alpha * .8) }
    { const grown = clamp((age - .32) / .55), n = 65; if (grown > 0) for (const [down, a2] of [[1, .95], [.72, .3]]) { for (let i = 0; i < n; i++) { const a = i / (n - 1) * Math.PI * 2, [r, y] = at(Math.round(down * rim(a) * (ROWS - 1)), 0), [x2, y2] = put(...seat(r, y, a, place)); line[i * 2] = x2; line[i * 2 + 1] = y2 } g.beginPath(); stroke(line, n, grown); draw(pens[0], wide * 3, alpha * a2 * .3); draw(pens[1], wide, alpha * a2) } }
    // four horseshoes, glowing through the crown
    if (flesh > 0) for (let c = 0; c < 4; c++) { for (let i = 0; i < 10; i++) { const a = c * Math.PI / 2 + .55 + (i / 9 - .5) * 1.15, out = .2 + .23 * Math.sin(i / 9 * Math.PI), y = at(Math.round(.2 * ROWS), 1)[1] - .08, [x2, y2] = put(...seat(out * 1.25, y, a, place)); line[i * 2] = x2; line[i * 2 + 1] = y2 } g.beginPath(); stroke(line, 10, flesh); draw(pens[1], wide * 2.6, alpha * .35 * flesh); draw(pens[1], wide * 1.1, alpha * .7 * flesh) }
    // what trails
    const N = drawn.nodes; for (let c = 0; c < ARMS + TENTACLES; c++) { const arm = c < ARMS, grown = clamp((age - .4 - (arm ? 0 : .012 * ((c * 5) % 36))) / 1); if (grown <= 0) continue; const half = NODES / 2
      for (let i = 0; i < half; i++) { const o = (c * NODES + Math.min(NODES - 1, i * 2 + (i === half - 1 ? 1 : 0))) * 3, curl = arm ? .05 * Math.sin(i * 2.1 + c * 2 + drift() * .8) * i / half * (1 - near) : 0, [x2, y2] = put(N[o] + curl, N[o + 1] + curl, N[o + 2]); line[i * 2] = x2; line[i * 2 + 1] = y2 }
      const eased = 1 - Math.pow(1 - grown, 2.4); g.beginPath(); stroke(line, half, eased); if (arm) { draw(pens[0], wide * 4.4, alpha * .16); draw(pens[0], wide * 1.7, alpha * .55) } else draw(mixed(pens[0], pens[1], .2), wide * .8, alpha * .52)
      if (!arm) { g.beginPath(); stroke(line, half, Math.min(eased, .45)); draw(mixed(pens[0], pens[1], .4), wide * .9, alpha * .3) }
      if (grown < 1) spark(point[0], point[1], 4 * wide, pens[1], alpha * .6) }
  }

  let last = 0, owed = 0
  return {
    /** nothing is drawn any more until another word comes */ get idle() { return !wanted.length && !runs.some(r => t < r.from + 1 || r.end >= 0 && t < r.end + 1) },
    size(width, height) { canvas.width = w = width; canvas.height = h = height; unitPx = h / 2 / VIEW; middle = h / 2; sheets.length = 0; paintLight(pose?.look ?? guess) },
    /** What the page has to tell.
     * look: the light, and the pose of the first step. pose: the live jellyfish and lens, with each picture. things: what will stand there, seen by this lens.
     * stands: those things are in the picture now. open: the real picture is under the drawing. beats: when the next beats are heard. close: the near world stands. */
    tell(word, more) {
      if (word === "look") { pose = {...more, at: t}; sheets.length && paintLight(more.look); const violet = more.look.share[3] > .5; PENS[violet ? 4 : more.look.dark].forEach((c, i) => { pens[i] = c }); camera = more.camera; aim(more) }
      if (word === "pose") { if (more.profile) { Object.assign(pose ??= {at: t}, more); aim(more) } camera = more.camera }
      if (word === "things") { camera = more.camera; wanted.push(trace(more)) }
      if (word === "stands") { stood.add(more); for (const r of runs) if (r.id === more && r.end < 0) r.end = Math.max(t, r.from + 1) + .25 }
      if (word === "open" && handed < 0) { handed = t; hurry = Math.max(hurry, 2.4) }
      if (word === "beats") beats = more
      if (word === "close") for (const s of streams) s.gone ||= t + .2 * (1 + s.off)
    },
    /** One picture. now: seconds, from any beginning. */
    picture(now) {
      if (!w) return
      const dt = last ? clamp(now - last, 0, .1) : 1 / 60; last = now; t = Math.max(t + dt, reduced ? 4 : 0); marks = 0
      while (beats.length && beats[0].at <= now) { const b = beats.shift(); if (now - b.at < .15) beat = Math.max(beat, b.size) }
      if (!reduced || !squeeze) for (owed += dt; owed > 0; owed -= 1 / 60) swim(1 / 60)
      if (pose) { spin -= spin * Math.min(1, dt * (handed < 0 ? .5 : 6)); near = handed >= 0 ? near + (1 - near) * Math.min(1, dt * 9) : ss(0, .8, t - pose.at) * .75; if (handed >= 0 && t - handed > .5) { near = 1; spin = 0 } pose.hub?.forEach((x, i) => { hub[i] = mix([0, 0, -FAR][i], x, near) }) }
      for (const until = performance.now() + 5; wanted.length && performance.now() < until;) if (wanted[0].next().done) wanted.shift()
      settle(); blend(near)
      const since = handed < 0 ? -1 : t - handed, air = (reduced ? 1 : ss(0, .5, t)) * (since < 0 ? 1 : 1 - ss(.05, .75, since)), body = since < 0 ? 1 : 1 - ss(.25, 1.5, since)
      light(air); g.lineCap = g.lineJoin = "round"; g.globalCompositeOperation = "lighter"
      currents(1); if (camera) outlines(1); if (body > .005) jelly(body); g.globalCompositeOperation = "source-over"; return marks > 0 || air > 0
    },
  }
  // The real jellyfish points as ours does, but may have turned round itself. Its arms are four alike, so the rest of the turn is less than an eighth.
  function aim({turn}) { if (!turn) return; axis = [turn[3], turn[4], turn[5]]; const x = [turn[0], turn[1], turn[2]], z = [turn[6], turn[7], turn[8]], a = Math.atan2(dot(x, ahead), dot(x, sideways)); sideways = x; ahead = z; spin -= a; spin -= Math.round(spin / Math.PI * 2) * Math.PI / 2 }
}

/** The sketch at work on a canvas of the page, wherever this file runs. say(word): "drawn" with the first picture, "bare" and "busy" when nothing is left to show and when there is again. Gives back whom to tell. */
export function serve(say) {
  let sketch = null, frame = 0, drawn = false, bare = false; const now = () => (performance.timeOrigin + performance.now()) / 1000
  const next = f => typeof requestAnimationFrame === "function" ? requestAnimationFrame(f) : setTimeout(f, 16)
  const cancel = f => typeof cancelAnimationFrame === "function" ? cancelAnimationFrame(f) : clearTimeout(f)
  const picture = () => { frame = 0; const something = sketch.picture(now()); if (!drawn) { drawn = true; say("drawn") } if (bare === something) { bare = !something; say(bare ? "bare" : "busy") } if (!(bare && sketch.idle)) frame = next(picture) }
  return ({word, more}) => {
    if (word === "begin") { const {width, height} = more; sketch = createSketch({...more, sheet: (w, h) => typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), {width: w, height: h})}); sketch.size(width, height) }
    else if (word === "end") { cancel(frame); sketch = null; frame = 0 } else if (word === "size") sketch?.size(...more); else sketch?.tell(word, more)
    if (sketch && !frame) frame = next(picture)
  }
}
if (typeof WorkerGlobalScope === "function" && self instanceof WorkerGlobalScope) { const hear = serve(word => postMessage(word)); onmessage = ({data}) => hear(data) }
function invert(m) { const o = new Float32Array(16); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = m[r * 4 + c]; for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]); o[15] = 1; return o } // a lens only turns and moves
