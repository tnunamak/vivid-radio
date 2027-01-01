// THE SONG BUILDS ITS OWN PLACE. Behind the one we follow, the music leaves a building that did not exist before it.
//   a beat        lays an arch, or in the quiet only steps in open air. It waits folded until we have left it behind
//   a kick        throws ONE waiting arch open, in stone, as tall and as thick as that kick was hard: the skyline is the song, hit by hit
//   a snare       fills one bay between two open arches: vault, glass, spires
//   a phrase      closes a hall with a great arch and raises a pair of towers
//   low notes     thicken the stone and hang roots under it.   high notes  open windows and hang lamps.   a voice  makes it flower
//   the character of the song decides the order of architecture: nave, shell, organ or canopy (ORDERS)
// Young, it is thread and light. As we leave it, it sets into stone, and it goes on breathing with every beat.
// As the song gathers, nothing opens; on its release every waiting arch does, one after another.
// Once in a song the arches unroll before a great release. The halls were folded wings: they are held high, and on the release
// they strike down and the whole building takes flight as one. It gathers where the lens looks, far enough off to be seen whole. After that each stroke waits for a kick.
//
// Everything about an arch is one row of numbers. They are made once when its beat lands, live in a ring of N, and are bent into
// form on the card (song-form.js). Published: water.song = {x, y, z, radius, ready 0..1, from: a good place for the lens, flying 0..1}.
import * as THREE from "/vendor/three-160.module.js"
import {createForms, N, ROWS} from "./song-form.js"
import {detailScale, level} from "./life-sight.js"
const {sin, cos, min, max, abs, PI, floor, exp, sqrt, atan2, pow} = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c)
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }, mix = (a, b, k) => a + (b - a) * k
const HARD = 1.32, SOFT = .6, STEP = 8, LEAD = 5, UNROLL = 4.2, REST = 2.1 // size of an arch by its hit | the most metres between two neighbours while nothing breaks the building off | seconds the flight is ready before its moment, in which the wings unroll, and between two strokes
// An arch thrown open: most of the way in a seventh of a second, a little too far, at rest after half a second.
const thrown = x => x <= 0 ? 0 : 1 - exp(-10 * x) * (cos(11 * x) + .9 * sin(11 * x))
const rnd = (i, k) => { const x = sin(i * 127.1 + k * 311.7) * 43758.5453; return x - floor(x) }

// lift, land = the angles of the arch at crown and foot. reach = its length. high = where the path runs below the crown (share of the height)
const ORDERS = {
  nave:   {lift: .66, land: 1.62, reach: 25, high: .56, roll: 0, bulge: .06, paint: 0, spires: "up", gap: 1.9},       // slow, near: tall pointed halls
  shell:  {lift: .02, land: 2.62, reach: 27, high: .52, roll: .115, bulge: .24, paint: 1, spires: "out", gap: 2.1},    // quick and bright: ribbed rings that wind like a screw
  organ:  {lift: .34, land: 1.72, reach: 19, high: .56, roll: 0, bulge: .02, paint: 2, spires: "up", gap: 1.8},        // heavy: pipes, each as tall as its beat
  canopy: {lift: -.10, land: 1.02, reach: 23, high: .75, roll: 0, bulge: -.12, paint: 3, spires: "out", gap: 2.4},     // airy: broad wings one behind another
}

// The flight's own great moment: the last one that no fall takes, with time before it for the building to stand again and after it to fly off.
// falls = seconds of the falls to come, open = before this there is no building, plane = when the sea is crossed. None free: undefined.
export const AWAY = {before: 24, far: 34, after: 28}
export function ownMoment(cues, {falls, open, plane = null}) {
  const free = before => cues.filter(c => c.t >= open && falls.every(d => c.t <= d - before || c.t >= d + AWAY.after) && (plane === null || plane <= c.t - 13 || plane >= c.t + 24)).pop()
  return free(AWAY.far) ?? free(AWAY.before)
}

export function create(ctx) {
  const {water, quality, seed, reduced} = ctx, phone = quality.name === "phone", data = new Float32Array(N * ROWS * 4), score = new THREE.DataTexture(data, N, ROWS, THREE.RGBAFormat, THREE.FloatType)
  // A whole arch changes on each step. Write its six texels straight into the score.
  const put = (i, x, y, z, w) => { data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = w }
  score.minFilter = score.magFilter = THREE.NearestFilter; score.needsUpdate = true
  const forms = createForms(ctx, score), arches = [], at = new THREE.Vector3(), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 30)
  let laid = 0, travel = 0, since = 0, last = null, before = null, phrase = {n: 0, id: 0, scale: 1, beats: 0, tint: 0}, order = null, fixed = false, roll = 0, silent = 0, beats = [], gaps = [], flight = null, lastFlight = -99, began = 0, releasing = false, opened = 0, give = 13, soft = .1, sweep = 0, hold = 0, shown = -1, leaps = 0, planned = water.cues, sinceKick = 9, sinceSnare = 9, snareWas = 0, tense = false
  const calmly = reduced ? 2.4 : 1, hits = [], eye = new THREE.Vector3(), turned = new THREE.Quaternion()
  const ear = {level: .4, low: .3, air: .2, pres: .2, kick: .3, hush: 0, intimacy: .4, harmonic: .5, airy: .5, spark: .3}, slow = {...ear}
  let eyeAt = at, takeoff, flown = false, landed = -99, fallAt = null
  // What dive.js means to do. Unknown yet, the largest moment is taken to be a fall.
  const largest = cues => cues.reduce((a, c) => c.size > a.size ? c : a), falls = cues => { const plan = water.dive?.plan ?? []; return [...plan, water.arc?.key ?? largest(cues).t] /* the song's one great moment (arc.js) stays free as well */ }
  // again = its moment was lost to a room, a temple or a building too small: it takes the next
  function book(cues, t, again = false) {
    const open = max(again ? t + LEAD + 1 : began + 40, landed + AWAY.after), plane = water.plane?.at ?? null, rest = max(t + (again ? 15 : 45), landed + AWAY.after)
    return ownMoment(cues, {falls: falls(cues), open, plane}) ?? {get t() { let x = max(largest(cues).t + 22, rest); if (water.dive?.next != null) for (const d of falls(cues)) if (x > d - AWAY.before && x < d + AWAY.after) x = d + AWAY.after; return x }}
  }
  const pub = water.song = {get next() { return takeoff?.t }, x: 0, y: 0, z: 0, radius: 30, ready: 0, flying: 0, from: {x: 0, y: 0, z: 0}, seen: false, arches, pose}

  const reachOf = (o, x) => { const k = o.land - o.lift; return {h: x * (cos(o.lift) - cos(o.land)) / k, w: x * (sin(o.land) - sin(o.lift)) / k} }
  const point = (a, side, v, out) => { const L = side > 0 ? a.R : a.L, k = a.land - a.lift, q = a.lift + k * v, d = a.crown - L * (cos(a.lift) - cos(q)) / k, o = side * L * (sin(q) - sin(a.lift)) / k, C = cos(a.roll), S = sin(a.roll); // up and across, rolled about the way
    const u = d * C - o * S, r = d * S + o * C; return out.set(a.px - a.s * r, a.py + u, a.pz + a.c * r) }
  // near or quiet songs get the nave; the rest go by their high notes. Weighed for six seconds, then kept to the end of the song.
  const choose = () => slow.intimacy > .27 || slow.level < .52 ? "nave" : slow.air > .38 ? "canopy" : slow.air > .27 || slow.airy > .55 ? "shell" : "organ"

  function lay(frame, beat) {
    const {lead, t, life} = frame, p = lead.position, m = frame.music, i = laid++ % N, id = laid
    let c = lead.velocity.x, s = lead.velocity.z; if (last) { c = c * .3 + (p.x - last.x); s = s * .3 + (p.z - last.z) } const l = hypot(c, s); if (l > .05) { c /= l; s /= l } else { c = last?.c ?? 1; s = last?.s ?? 0 }
    if (last) { let turn = atan2(last.c * s - last.s * c, last.c * c + last.s * s); const most = .14 * max(1, travel - last.arc) * .8; turn = clamp(turn, -most, most); const C = cos(turn), S = sin(turn); [c, s] = [last.c * C - last.s * S, last.s * C + last.c * S] } // halls turn gently
    if (!fixed && t - began > 6) { fixed = true; const o = choose(); if (o !== order) { order = o; roll = 0 } } else if (!order) order = choose()
    const O = ORDERS[order], e = clamp(ear.level * 1.15 - ear.hush * .55 - ear.intimacy * .22), strong = beat ? clamp(m.kick * .6 + m.hitKick * .5) : 0, h = rnd(id, seed)
    // a hall opens low behind its great arch and rises. In the organ every arch is as tall as its own beat
    const first = phrase.n === 0, swell = order === "shell" ? .40 + 1.05 * ss(-1, 11, phrase.n) : first ? 1.12 : mix(.74, 1, ss(0, 5, phrase.n)), size = O.reach * phrase.scale * swell * mix(.62, 1.05, e) * HARD
    let lift = O.lift + (rnd(phrase.id, 3) - .5) * .16, land = O.land + (rnd(phrase.id, 4) - .5) * .18; if (order === "shell") { roll += O.roll * (phrase.id % 2 ? -1 : 1) * mix(.4, 1, e); land -= (1 - e) * .9 }
    const hall = reachOf({lift, land}, size), a = {i, id, x: p.x, y: p.y, z: p.z, px: p.x, py: p.y, pz: p.z, c, s, lift, land, lift1: lift, land1: land, roll0: roll, roll, crown0: hall.h * O.high, crown: 0, R0: size, L0: size, R: 0, L: 0, arc: travel, birth: t, order, paint: O.paint + phrase.tint,
      low: ear.low, high: clamp(ear.air * 1.2 + ear.spark * .4), voice: ear.pres, e, strong, h, hit: 0, open: null, soft: false, filled: null, stone: 0, stair: 0, link: 0, set: 0, grow: 0, glow: 0, items: [], wild: O.bulge, gone: 0, away: false}
    // Keep clear of every solid: the arch reaches out only as far as there is room. Where it meets its own past, only the stair goes on.
    const clear = water.clear; a.crown = a.crown0
    let crossing = false; for (const b of arches) if (travel - b.arc > 34 && hypot(b.x - a.x, (b.y - a.y) * .8, b.z - a.z) < 15) crossing = true
    if (clear) { while (a.crown > 3.2) { if (clear(p.x, p.y + a.crown + 1, p.z) > 2.5) break; a.crown *= .82 }
      for (const side of [1, -1]) { a.R = a.L = size; let free = 1; for (let v = .15; v <= 1.01; v += .17) { point(a, side, v, at); if (clear(at.x, at.y, at.z) < 3) { free = v - .17; break } } a[side > 0 ? "R0" : "L0"] = free > .3 ? size * free : 0 } }
    if (last) { const near = 1.5; for (const k of ["R0", "L0"]) if (last[k] > 1) a[k] = min(a[k], last[k] * near + 2) }
    const free = min(a.R0, a.L0) / size, span = last ? hypot(a.x - last.x, a.y - last.y, a.z - last.z) : 99
    a.bare = crossing || !!flight && t - flight.t < 15 || max(a.R0, a.L0) < size * .3; if (a.bare) { a.R0 = a.L0 = 4.5; a.crown0 = a.crown = 3 } else a.crown0 = a.crown
    if (last) { last.link = span < 7.5 ? 1 : 0; last.mouth = first && order === "shell"; // a shell ends in an open mouth, and the next begins small inside it
      last.next = a }
    a.R = a.L = 0; a.crown = 0; a.R0 = max(a.R0, .01); a.L0 = max(a.L0, .01); a.free = free; a.great = first && order !== "shell" && e > .3 && !a.bare
    if (first && e > .3 && !a.bare && phrase.id) a.tower = clamp(.35 + .75 * e)
    if (a.bare) { a.open = t; a.soft = true } // only steps: they wait for nothing
    phrase.n++; if (arches.length >= N - 2) arches.shift(); arches.push(a); before = last; last = a; since = 0
  }

  // How hard this hit is beside the last sixteen: a machine's even drums stay in the middle.
  function weigh(m) {
    const x = m.kick * .6 + m.hitKick * .5; hits.push(x); if (hits.length > 16) hits.shift(); let mean = 0, wide = 0; for (const h of hits) mean += h / hits.length; for (const h of hits) wide += abs(h - mean) / hits.length
    return clamp(.5 + (x - mean) / max(.16, wide * 3.2))
  }
  // A waiting arch opens: now, at its full size for a hit of this strength. soft = nobody struck it, it unfolds by itself.
  // What is near fills the picture, and there a seventh of a second is no answer to a kick but a wall that suddenly stands: the nearer, the slower, down to a fifth of the pace.
  function throwOpen(a, t, hit, soft = false) {
    const k = mix(SOFT, HARD, hit) / HARD; a.open = t; a.hit = hit; a.soft = soft || !!reduced; a.strong = hit; a.pace = a.soft ? 1 : mix(.2, 1, ss(.8, 1.9, hypot(a.x - eyeAt.x, a.y - eyeAt.y, a.z - eyeAt.z) / max(a.R0 * k, a.L0 * k, 1)))
    a.R0 *= k; a.L0 *= k; a.crown0 *= k; if (max(a.R0, a.L0) > 2) for (const side of [1, -1]) if ((side > 0 ? a.R0 : a.L0) > 2) a.items.push(["rib", a.i, side, 0, 1, a.great || a.mouth ? 1.6 : hit * 1.2, 0, 0])
  }
  // How much of an arch stands in the picture, 0..6: points of it in the frame of the lens as it stood a step ago, beyond what gives way to the lens.
  const inSight = (a, camera) => { const k = a.open === null ? 1 / HARD : 1, {px, py, pz, R, L, crown} = a, high = Math.tan(camera.fov * PI / 360); let n = 0
    a.px = a.x; a.py = a.y; a.pz = a.z; a.R = a.R0 * k; a.L = a.L0 * k; a.crown = a.crown0 * k; turned.copy(camera.quaternion).invert()
    for (const side of [1, -1]) if ((side > 0 ? a.R : a.L) > 2) for (const v of [.2, .55, .9]) { eye.copy(point(a, side, v, at)).sub(camera.position); const far = eye.length(); if (far < give * 1.2 || far > 110) continue; eye.applyQuaternion(turned); if (eye.z < 0 && abs(eye.y) < -eye.z * high && abs(eye.x) < -eye.z * high * camera.aspect) n++ }
    Object.assign(a, {px, py, pz, R, L, crown}); return n }
  const best = (fits, camera) => { let to = null, most = 0; for (const a of arches) if (fits(a)) { const n = inSight(a, camera); if (n > most) { most = n; to = a } } return to } // the oldest of those that show most

  // What hangs between this arch and the one after it. Decided once, when both stand open.
  function dress(a, b) {
    const I = a.items, put = (...x) => I.push(x), O = ORDERS[a.order], closed = a.link && !a.mouth && !a.bare && !b.bare && a.e > .36, id = a.id, turn = abs(a.roll0 - b.roll0) < .4
    if (closed && turn) for (const side of [1, -1]) { if ((side > 0 ? min(a.R0, b.R0) : min(a.L0, b.L0)) < 5) continue
      const full = clamp(a.e * 1.25 - .25), r = rnd(id, side + 5)
      if (a.order === "shell" ? id % 5 > 1 || r < .3 : a.low + a.e > .72 || r < full) put("wall", a.i, side, 0, .36, 0, r, O.bulge)                                         // vault
      if (a.high + a.voice > .38 && a.great !== true) { put("wall", a.i, side, .36, .72, 1, rnd(id, side + 8), O.bulge); put("lace", a.i, side, .36, .72, .085, r, O.bulge) } // stained glass
      if (rnd(id, side + 12) < full * .55) { const glass = rnd(id, side + 15) < .4; if (glass) put("wall", a.i, side, .72, 1, a.order === "shell" ? 1 : 2, r, O.bulge); put("lace", a.i, side, .72, 1, .11, r, O.bulge) } }  // open arcade at the foot
    a.miss = []; for (const side of [1, -1]) for (const [from, to] of [[0, .36], [.36, .72], [.72, 1]]) if (!I.some(x => x[0] === "wall" && x[2] === side && x[3] === from)) a.miss.push([side, from, to])
    if (a.link) put("stair", a.i, 0, 0, 0, 2.6 + 3.6 * a.low + (a.great ? 2 : 0), rnd(id, 1), 0)
    if (!a.bare) {
      if (a.mouth) for (const side of [1, -1]) for (const v of [.1, .3, .5, .7, .9]) put("spire", a.i, side, v, 1, 4 + 5 * a.high, .55, 1)
      if (O.spires === "up" ? a.e > .3 : a.e > .4 && id % 3 === 0) { const tall = (O.spires === "up" ? 2.2 : 1.8) + 4.2 * a.high + 3.4 * a.strong, lean = O.spires === "up" ? 0 : 1; if (id % 2 === 0) put("spire", a.i, 1, 0, 1, tall, .42 + .3 * a.low, lean); for (const side of [1, -1]) if ((id + (side > 0 ? 0 : 1)) % 2 === 0) put("spire", a.i, side, .36, 1, tall * .72, .36, lean * .9 + .1) ; if (lean && id % 2) for (const side of [1, -1]) put("spire", a.i, side, .72, 1, tall * .8, .34, 1) }
      if (a.tower) for (const side of [1, -1]) if ((side > 0 ? a.R0 : a.L0) > 8) { put("spire", a.i, side, .60, 1, (15 + 17 * a.tower) * (side === (id % 2 ? 1 : -1) ? 1 : .72), 1.9 + .8 * a.low, O.spires === "up" ? 0 : .75) }
      if (a.low > .25) for (const side of [1, -1]) if (rnd(id, side + 20) < a.low * 1.1) put("spire", a.i, side, 1, -1, (3 + 11 * a.low * rnd(id, side + 24)) * (a.great ? 1.8 : 1), .5 + .8 * a.low, 0)                      // roots
      const lamps = floor(a.high * 4.5 * quality.detail + rnd(id, 30)); for (let k = 0; k < lamps; k++) put("lamp", a.i, (rnd(id, 31 + k) - .5) * 7, 1.5 + rnd(id, 41 + k) * 7, 0, .22 + .26 * rnd(id, 51 + k), rnd(id, 61 + k), (rnd(id, 71 + k) - .5) * 2)
      const heads = a.voice > .16 ? floor((1 + a.voice * 6) * quality.detail) : 0; for (let k = 0; k < heads; k++) { const r = rnd(id, 80 + k); put("bloom", a.i, k % 2 ? 1 : -1, .12 + .86 * rnd(id, 90 + k), 0, .45 + 1.5 * r * r + .5 * a.voice, rnd(id, 100 + k), rnd(id, 110 + k) < .62 ? 1 : -1) } }
  }

  // the middle of the flying one, go seconds after it leaves
  const leap = go => 9 * (1 - exp(-1.8 * go)) // the strike throws it up
  const centre = (f, go, open) => { const run = 1.8 * go + .11 * go * go - f.body * .3, u = min(80, 15 * open + leap(go) + .2 * go * go); return {x: f.x + f.c * run - f.s * f.side * u * .5, y: f.y + u, z: f.z + f.s * run + f.c * f.side * u * .5} }
  // Where it gathers: a clear place in the picture, [across, up] in half frames and metres from the lens, that nothing hides. It heads away and to one side.
  const SPOTS = [[.08, .12, 112], [-.08, .12, 112], [0, .26, 122], [.15, -.24, 116], [-.15, -.24, 116], [0, 0, 100], [.2, .4, 112], [-.2, .4, 112], [0, .62, 120], [0, -.5, 120]], spotAt = ([x, y, d], camera) => { const h = Math.tan(camera.fov * PI / 360) * d; return eye.set(x * h * camera.aspect, y * h, -d).applyQuaternion(camera.quaternion).add(camera.position) }
  // How much of what stands at q is hidden from e by the large things between, 0 = nothing. A gate counts as full: another place shows in it.
  const solids = [], hides = (n, e, x, y, z) => { const dx = x - e.x, dy = y - e.y, dz = z - e.z, far = hypot(dx, dy, dz); let sum = 0
    for (let i = 0; i < n; i++) { const o = solids[i], r = o.radius, ox = o.x - e.x, oy = o.y - e.y, oz = o.z - e.z, along = (ox * dx + oy * dy + oz * dz) / far; if (along > 3 && along < far - r * .5) sum += ss(r * 1.2, r * .6, sqrt(max(0, ox * ox + oy * oy + oz * oz - along * along))) * min(1, 3 * r / along) }
    return sum }
  function place(f, camera, dt, go = 0) { // go = seconds since the strike
    if (!go && f.age - f.asked > .5 || !f.spot) { f.asked = f.age; const e = camera.position, n = water.places?.(e.x, e.y, e.z, 105, solids) ?? 0; let most = -1e9, to = null
      for (const spot of SPOTS) for (const side of [1, -1]) { const q = spotAt(spot, camera), way = heading(camera) + side * .95, x = cos(way) * f.body * .4, z = sin(way) * f.body * .4; let score = (f.spot === spot && f.side === side ? 30 : 0) - 2 * SPOTS.indexOf(spot)
        score += min(20, water.clear?.(q.x, q.y, q.z) ?? 20) * 2 - 50 * hides(n, e, q.x, q.y, q.z) - 30 * hides(n, e, q.x + x, q.y, q.z + z) - 30 * hides(n, e, q.x - x, q.y, q.z - z)
        score += min(30, water.clear?.(q.x + 30 * cos(way), q.y + 20, q.z + 30 * sin(way)) ?? 30) * .5; if (score > most) { most = score; to = {spot, side} } } Object.assign(f, to) }
    const k = dt ? 1 - exp(-dt * 3 * (1 - ss(.3, 1.6, go))) : 1, want = heading(camera) + f.side * .95, now = atan2(f.s, f.c), turn = atan2(sin(want - now), cos(want - now)) * k; f.c = cos(now + turn); f.s = sin(now + turn)
    const q = spotAt(f.spot, camera), o = centre(f, 0, 1); f.x += (q.x - o.x) * k; f.y += (q.y - o.y) * k; f.z += (q.z - o.z) * k
  }
  const heading = camera => { at.set(0, 0, -1).applyQuaternion(camera.quaternion); return atan2(at.z, at.x) }
  // How high the wings are held at a time, 1 = raised, -1 = struck down. A stroke falls in half a second and is drawn up again slowly, then held.
  const wings = (f, x) => { let k = 0; while (k < f.strokes.length - 1 && f.strokes[k] > x) k++; const d = f.strokes[k]; if (d === undefined || d > x) return 1.45 * ss(f.t + .6, f.ready, x) // drawn up for the moment, higher than ever after
    const y = (x - d) / calmly, first = k === f.strokes.length - 1 && f.whole, top = first ? 1.45 : 1, low = first ? -1.3 : -.9; return mix(mix(top, low, first ? 1 - (1 - clamp(y / .5)) ** 2 /* the great one falls at once: a soft start is seen late */ : ss(0, .5, y)), 1, ss(.65, REST - .1, y)) }
  const beatAt = x => { let g = 0; for (const b of beats) { const d = x - b.t; if (d > 0 && d < 1.6) g = max(g, min(1, d / .09) * exp(-d * 3.4) * b.k) } return g }
  // The upper median beat gap is under half a second exactly when a majority are that short.
  const fast = () => { let short = 0; for (const gap of gaps) if (gap < .5) short++; return short * 2 > gaps.length }
  function step(frame) {
    const {t, dt, music: m, lead} = frame, p = lead.position
    for (const k in ear) { ear[k] += (m[k] - ear[k]) * min(1, dt * 3); slow[k] += (m[k] - slow[k]) * min(1, dt / 5) }
    if ((water.leap?.count ?? 0) !== leaps) { leaps = water.leap.count; landed = t; arches.length = 0; last = before = flight = null; began = t; phrase = {n: 0, id: phrase.id + 1, scale: 1, beats: 0, tint: 0}; pub.seen = false; pub.x = pub.y = pub.z = 0 } // the dive took us elsewhere: the song builds on from there
    travel += lead.velocity.length() * dt; since += dt; eyeAt = frame.camera?.position ?? at
    if (m.beat) { if (beats.length && t - beats[0].t < 1.6) { gaps.push(t - beats[0].t); if (gaps.length > 24) gaps.shift() } beats.unshift({t, k: clamp(.45 + m.kick * .6)}); if (beats.length > 14) beats.pop(); phrase.beats++ }
    const still = silent > 1.5; silent = m.level < .03 ? silent + dt : 0; if (silent > 1.5 && laid) { fixed = false; order = null; gaps = []; began = t; if (!still) phrase = {n: 0, id: phrase.id + 1, scale: 1, beats: 0, tint: 0} }
    sinceKick += dt; sinceSnare += dt; tense = m.gather > .3 && m.release < .05
    const up = m.release > .5 && !releasing; releasing = m.release > (releasing ? .25 : .5)
    if (phrase.beats >= (gaps.length > 4 && fast() ? 16 : 8) || up && phrase.n > 3) { const id = phrase.id + 1; phrase = {n: 0, id, beats: 0, scale: .74 + .56 * rnd(id, 7) + (up ? .22 : 0), tint: (k => (k < 0 ? -1 : 1) * clamp(.12 + abs(k), 0, .4))((ear.level - slow.level) * 1.6 + (id % 2 ? .2 : -.2) + (rnd(id, 9) - .5) * .3)} }
    pub.phrase = phrase.id // for whoever wants to begin something with a phrase
    if (up) opened = 1; opened *= exp(-dt * .5)
    const gone = last ? hypot(p.x - last.x, p.y - last.y, p.z - last.z) : 9
    const builds = !water.temple?.on && !water.match?.on // then the whole sea is the hall, and nothing is built in it
    if (builds && (m.beat && gone > ORDERS[order ?? "nave"].gap * .8 || gone > 5.6)) lay(frame, m.beat)
    // THE HITS. What is open is the song so far. Of the arches that wait, the oldest one in the picture takes the kick.
    const waits = a => a.open === null && !a.away && travel - a.arc > 4, sharp = m.hitSnare > .35 && m.hitSnare > snareWas + .1; snareWas = m.hitSnare
    if (m.beat) { const hit = weigh(m); if (!tense && sinceKick > .2) { const to = best(waits, frame.camera); if (to) { throwOpen(to, t, hit); sinceKick = 0 } } }
    if (up) { let n = 0; for (let k = arches.length - 1; k >= 0; k--) if (arches[k].open === null && !arches[k].away) throwOpen(arches[k], t + .07 * n++, 1) } // all that waited, from us outward
    if (sharp && !tense && sinceSnare > .24) { const to = best(a => a.filled === null && a.dressed && !a.bare && t - a.joined > .2, frame.camera); if (to) { to.filled = t; sinceSnare = 0 } }
    for (const a of arches) { const behind = travel - a.arc
      if (a.open === null && !a.away && !tense && behind > 42) throwOpen(a, t, a.e * .7, true) // no hit found it
      if (!a.dressed && a.open !== null && a.next && a.next.open !== null && t >= a.open && t >= a.next.open) { a.dressed = true; a.joined = t; dress(a, a.next) } }

    // the greatest release: known if the plan of the song is known, else the first big one after the building has a body
    const cues = water.cues, bodied = laid > 24 && arches.length > 20
    if (cues !== planned) { if (planned) { fixed = false; order = null; began = t; pub.seen = false; phrase = {n: 0, id: phrase.id + 1, scale: 1, beats: 0, tint: 0} } planned = cues; takeoff = undefined; flown = false } // another song: its own order, its own flight
    if (cues?.length && !flown && !flight) { const fall = water.dive?.next ?? null
      if (pub.next === undefined) takeoff = book(cues, t); else if (fall !== fallAt && cues.includes(takeoff) && ownMoment([takeoff], {falls: falls(cues), open: landed + AWAY.after}) === undefined || fall !== fallAt && !cues.includes(takeoff)) takeoff = book(cues, t) // a fall was put off, or has been
      else if (t > pub.next - LEAD * .55) takeoff = book(cues, t, true); fallAt = fall }
    if (!flight && silent < .5 && builds && bodied && last && !water.portal?.lead && t - lastFlight > 60 && (cues?.length ? !flown && t >= pub.next - LEAD : up && t - began > 34)) {
      const cue = cues?.find(c => c === takeoff && c.t > t + 1) ?? null; if (takeoff) takeoff = {t: takeoff.t} // the song can move a future release, never a flight under way
      arches.pop(); for (const a of arches) if (a.open === null) throwOpen(a, t, a.e * .7, true); const head = arches[arches.length - 1]; let long = 0; arches.forEach((a, k) => { a.along = long += k ? min(STEP, a.arc - arches[k - 1].arc) : 0 }) // where the building was broken off, for another world or a game, the body closes up
      flight = {t, high: max(t + LEAD * .6, pub.next ?? 0), ready: 0, cue, whole: true, strokes: [], to: head.id, side: 1, c: last.c, s: last.s, spot: null, asked: -9, age: 0, x: head.x, y: head.y, z: head.z, long, body: clamp(long * .5, 44, 62), k: rnd(phrase.id, 13)}; lastFlight = t; flown = true; flight.ready = flight.high - .5
      place(flight, frame.camera, 0); last = before = null; phrase = {n: 0, id: phrase.id + 1, scale: 1, beats: 0, tint: 0} }
    // The first stroke belongs to the release itself. Without one it waits, wings high, for a kick; so does every later stroke.
    if (flight) { const f = flight, first = !f.strokes.length; if (first && f.cue) { f.high = f.cue.t; if (silent < .15 && abs(f.high - t) > 8) { f.cue = null; f.high = t } } // a pause moves the release; a seek takes it away
      const since = t - (first ? f.high : f.strokes[0]), rest = first ? 0 : REST * calmly; if ((!first || silent < .15) && since >= rest && (m.beat || first && f.cue || since > rest + 2.4)) { f.strokes.unshift(t); if (f.strokes.length > 4) { f.strokes.pop(); f.whole = false } } }
    const F = flight ? t - flight.t : 0, go = flight?.strokes.length ? t - (flight.went ??= t) : 0, unroll = flight ? min(UNROLL, flight.ready - flight.t) : 1, open = flight ? ss(.1, unroll, F) : 0;
    if (flight && go < 1.6) { flight.age = F; place(flight, frame.camera, dt, go) } // it goes with the picture until the strike has been seen
    pub.flying = open * (go ? .85 + .15 * ss(1, 4, go) : .85); // whole only when the strike has been seen
    if (flight && F > 46) { for (let k = arches.length - 1; k >= 0; k--) if (arches[k].id <= flight.to) arches.splice(k, 1); flight = null }

    for (const a of arches) {
      const behind = travel - a.arc, age = t - a.birth, wave = beatAt(t - behind / 48) * (1 + .65 * (water.bold ?? 0)), D = a.i * 4
      const own = a.open === null ? -1 : (t - a.open) * (a.pace ?? 1), filled = a.filled === null ? 0 : ss(0, .45, t - a.filled), late = a.dressed ? ss(5, 11, t - a.joined) : 0 // no snare: it fills by itself
      const spread = a.bare ? ss(1, 13, behind) * ss(.05, 2.6, age) : own <= 0 ? 0 : a.soft ? ss(0, 2.6, own) : thrown(own)
      a.grow = a.away ? 0 /* out of a game's way: calm.js */ : spread; a.swell = own > 0 && !a.soft && !a.bare ? (.5 + 1.7 * a.hit) * exp(-own * 3) : 0; a.stone = a.bare ? ss(14, 26, age) : own <= 0 ? 0 : a.soft ? ss(.3, 4, own) : ss(0, .25, own)
      a.set = a.bare ? a.stone : max(filled, late) * a.stone; a.stair = a.bare ? a.grow : a.dressed ? ss(0, 1.2, t - a.joined) : 0; a.glow = wave * (.35 + .75 * a.hit) + .45 * a.swell
      const fly = flight && a.id <= flight.to ? open : 0, breath = (.010 + .012 * a.e) * wave + .012 * sin(t * .5 - behind * .03) + .05 * opened * ss(0, 20, behind) * (1 - fly)
      a.px = a.x; a.py = a.y; a.pz = a.z; let lift = a.lift1, land = a.land1, r = a.roll0
      let hc = a.c, hs = a.s, R0 = a.R0, L0 = a.L0; a.wing = 0
      if (fly) { // The ribs unroll from the crown, and the long building draws together into one body: head, two great wings, a tail.
        const q = clamp((flight.long - a.along) / flight.long), k = fly * ss(0, 1, F / unroll * 1.8 - q * .8), s = q * (.16 + .29 * ss(.6, 1.8, go)) /* the great stroke takes the whole body at once, later ones run down it */, stroke = wings(flight, t - s), tip = wings(flight, t - s - .2), beat1 = -.06 - .46 * stroke * k, way = 1.8 * go + .11 * go * go, up1 = min(80, 15 * k + leap(go) + .2 * go * go), run = way - q * flight.body, K = k * k * (3 - 2 * k)
        lift = mix(lift, beat1, k); land = mix(land, beat1 + .50 + .30 * clamp(stroke - tip, -1.2, 1), k); r = mix(r, 0, k)
        const span = (5 + 31 * pow(max(0, sin(PI * pow(min(1, q / .60), .62))), 1.15) + 13 * exp(-(((q - .91) / .07) ** 2))) * (1 + .04 * sin(a.id * 2.4)); R0 = mix(R0, span, k); L0 = mix(L0, span, k)
        a.px = mix(a.px, flight.x + flight.c * run, K) - flight.s * flight.side * up1 * .5; a.pz = mix(a.pz, flight.z + flight.s * run, K) + flight.c * flight.side * up1 * .5; a.py = mix(a.py, flight.y + 2.5 * sin(q * 5 - F * .5), K) + up1 - 2.6 * stroke * k * (1 - q * .5)
        const turn = atan2(a.c * flight.s - a.s * flight.c, a.c * flight.c + a.s * flight.s) * k, C = cos(turn), S = sin(turn); hc = a.c * C - a.s * S; hs = a.s * C + a.c * S; a.glow += (.3 + (go ? .7 * exp(-go * 2.5) : 0)) * k; a.stone = max(a.stone, k); a.set = max(a.set, k); a.gone = ss(34, 45, F); a.wing = k }
      a.lift = lift; a.land = max(land + breath * 1.2, lift + .06); a.roll = r; const g = a.grow * (1 - a.gone); a.R = max(.01, R0 * g * (1 + breath)); a.L = max(.01, L0 * g * (1 + breath)); a.crown = a.crown0 * g * (1 - a.wing)
      a.hc = hc; a.hs = hs; put(D, a.px, a.py, a.pz, a.birth); put(D + N * 4, hc, hs, a.roll, a.crown); put(D + N * 8, a.R, a.L, a.lift, a.land); put(D + N * 12, a.low, a.high, a.voice, a.e); put(D + N * 16, a.link, a.stone * (1 - a.gone), a.h, a.paint); put(D + N * 20, a.stair, a.set * (1 - a.gone), a.glow, a.wing)
    }
    // where to look back: the finished middle of it, and a place for the lens beside our own path
    const back = arches.length ? clamp((travel - arches[0].arc) * .5, 18, 62) : 0; let want = null; for (const a of arches) if (travel - a.arc < back) { want = a; break }
    if (want) { const k = min(1, dt * .8), y = want.py + want.crown * .4; if (!pub.ready && !pub.x) { pub.x = want.px; pub.y = y; pub.z = want.pz } pub.x += (want.px - pub.x) * k; pub.y += (y - pub.y) * k; pub.z += (want.pz - pub.z) * k; pub.from.x = p.x + (last?.s ?? 0) * -7; pub.from.y = p.y + 3; pub.from.z = p.z + (last?.c ?? 1) * 7 }
    if (flight) { Object.assign(pub, centre(flight, go, open)); pub.radius = 40 } else pub.radius = 30
    // To take flight the building folds into wings and goes from behind her, past the lens, to where the lens looks. Its bright windows would sweep through the whole picture, several in a
    // second: flashes. So while it is near it is nearly air, and it forms again where it has drawn away.
    let d = 1e9; if (flight) for (const a of arches) d = min(d, hypot(a.px - eyeAt.x, a.py - eyeAt.y, a.pz - eyeAt.z) - max(a.R, a.L)); sweep += ((flight ? .9 * (1 - ss(8, 40, d)) : 0) - sweep) * min(1, dt * (d < 8 ? 7 : 1.6))
    // Give way to the subject of the picture. Ours only when the director says so.
    const stage = water.stage, mine = !stage || stage.id === "song", other = stage && !mine && stage.focus !== "lead", u = forms.own, to = other ? stage.id : -1
    give += ((mine ? 9 : other ? clamp(frame.camera.position.distanceTo(p), 13, 34) /* what stands beyond the one we follow hides nobody: uStage keeps the line to the subject free */ : 13) - give) * min(1, dt * 1.1); soft += ((mine ? 0 : other ? .30 : .12) - soft) * min(1, dt); if (to !== shown) { hold -= dt * 1.5; if (hold <= 0) { hold = 0; shown = to } } else hold = min(1, hold + dt * 1.5)
    if (other && shown === to) u.uStage.value.set(stage.x, stage.y, stage.z, stage.radius * 1.08); u.uStageOn.value = shown === -1 ? 0 : ss(0, 1, hold); u.uGive.value = give; u.uSoft.value = max(soft, sweep, water.night?.veil ?? 0) /* out of another world she comes into dark water, and this comes out of it with all the rest */; u.uBack.value += ((mine ? 1.5 : 45) - u.uBack.value) * min(1, dt); u.uTrail.value.copy(p).addScaledVector(lead.forward, -4.5)
    const walls = arches.reduce((n, a) => n + (a.e > .3 && a.set > .6), 0); pub.ready = flight ? 1 - ss(20, 34, F) : ss(8, 20, walls); forms.own.uBeat.value = beatAt(t)
  }

  function draw({camera, lead}) {
    camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); forms.begin(); score.needsUpdate = true; forms.sight.look(camera, sight)
    const eye = camera.position, cap = phone ? 24 : 42, scale = detailScale(ctx)
    for (let k = 0; k < arches.length; k++) { const a = arches[k]; if (a.grow < .02 && !a.wing || a.gone > .99) continue
      ball.center.set(a.px, a.py + a.crown * .3, a.pz); const far = ball.center.distanceTo(eye); ball.radius = 22 + (a.tower ? 20 : 0) + a.wing * 26; if (far > 215 || far + 40 < give || !lens.intersectsSphere(ball)) continue
      const apparent = scale / max(far, .1), fade = 1 - a.gone
      a.ribLevel = level(a.ribLevel, apparent, [1 / cap]); a.bloomLevel = level(a.bloomLevel, apparent, [1 / (cap * .6)])
      const near = a.ribLevel === 0
      for (const x of a.items) { let name = x[0], w = fade, swell = 0 /* struck, it is thick and settles */
        if (name === "rib") { swell = a.swell; name = near ? "rib" : "ribFar"; if (a.id % 3) w *= 1 - .72 * a.wing }
        else if (name === "lace") { if (a.set < .3 || far > cap + 14) continue; w *= 1 - ss(cap, cap + 12, far) }
        else if (name === "spire") { if (a.set < .4) continue; name = near ? "spire" : "spireFar"; if (x[4] < 0) w *= 1 - a.wing; else w *= 1 - a.wing * (x[3] > 0 ? 1 : .2); if (w < .02) continue }
        else if (name === "lamp") { if (far > 110) continue; w *= (1 - ss(85, 108, far)) * (1 - a.wing) }
        else if (name === "stair") w *= 1 - a.wing
        else if (name === "bloom") { if (a.set < .5 || far > cap * 2.6) continue; w *= 1 - ss(cap * 2, cap * 2.6, far); name = a.bloomLevel === 0 ? "bloom" : "bloomFar" }
        if (w < .02) continue; forms.put(name, x[1], x[2], x[3], x[4], x[5] + swell, x[6], x[7], w); forms.see(name, a, x) }
      const b = arches[k + 1], feather = a.wing > .05 && a.miss && b?.wing > .05 ? a.wing * fade * (1 - ss(2, 3.2, hypot(a.px - b.px, a.py - b.py, a.pz - b.pz) / STEP)) : 0 // it grows from the one as the other draws near: between two that stand far apart it would be a band through the whole sea
      if (feather > .02) for (const [side, from, to] of a.miss) { forms.put("wall", a.i, side, from, to, 3, a.h, .03, feather); forms.see("wall", a, null) } }
    forms.end()
  }
  // for taking pictures only: --view=mode,back,across,up,ahead
  function pose(camera, [mode, back = 40, across = 0, up = 2, ahead = 8], frame) {
    if (water.stage) water.stage.id = "song"
    forms.group.visible = mode < 100; mode %= 100 // 100 more = the same view without the building, to weigh it
    if (mode === 7) [mode, back, across, up, ahead] = [[1, 45, 2, 1, 7], [9, 48, 52, 6, 12], [9, 40, -44, 26, 0], [9, 36, 26, -20, 6], [1, 75, 0, 0, -30], [9, 42, 5, 1, -7], [9, 52, 82, 8, 0], [8, 0, 32, -30, 66], [8, 0, 10, -48, 34], [8, 0, -72, 16, 18]][Math.round(frame.t * 10) % 10] ?? [1, 45, 2, 1, 7]
    if (mode === 8) { const f = flight ?? {c: last?.c ?? 1, s: last?.s ?? 0}; camera.position.set(pub.x + f.c * ahead - f.s * across, pub.y + up, pub.z + f.s * ahead + f.c * across); camera.lookAt(pub.x, pub.y, pub.z); return }
    const p = frame.lead.position, pick = d => { let best = arches[0]; for (const a of arches) if (abs(travel - a.arc - d) < abs(travel - best.arc - d)) best = a; return best }, a = arches.length ? pick(back) : null, b = arches.length ? pick(mode === 9 ? max(0, back - ahead) : 0) : null; if (!a) return
    camera.position.set(b.x + b.c * (mode === 9 ? 0 : ahead) - b.s * across, b.y + up, b.z + b.s * (mode === 9 ? 0 : ahead) + b.c * across); camera.lookAt(a.px, a.py + a.crown * .25, a.pz); void p }

  return {object: forms.group, step, draw, dispose() { forms.dispose(); score.dispose(); if (water.song === pub) delete water.song }}
}
