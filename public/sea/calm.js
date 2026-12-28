// CALM WATER. A stretch of the sea is lent to a game that is played with the sea's own jellyfish, seen from above.
// The sea does not know this part. A page with such a game hands it in, before the game's own part: openSea({doors: {calm, ...}}). Without it there is no water.match.
// When it goes before its sea, all that it had moved or left out is back at once, whoever sees it.
//
//   water.match.ask({seconds, room}) -> true if it is taken up. room = {wide, along, high, back, above, speed}: metres round the lead's way, how far
//                      behind and above it the lens stands, and metres a second. While a game plays, asking again lengthens the same way.
//   water.match.state  "none" | "looking" | "ready" | "playing" | "back".   .refused: there was no such stretch
//   water.match.ready  null, or {from, way (unit, level), speed, seconds, length}
//   water.match.take() the game writes the lead, the lens and .gone (metres swum) from now on, after the director's step
//   water.match.watch({seconds, room}) keeps an eye out while nobody has asked, and holds nothing back. watch(null) ends it. Only a page that has such an invitation to show calls it.
//   water.match.near   null, or the seconds that asking now would take: then is the time to invite somebody
//   water.match.ends   seconds of frame.t when the way is swum
//   water.match.give() over or left, in every state, also twice
//
// Worlds stand every 34 m, so 150 m of open water hardly exist. But the lens looks down on the lead and never tilts: what stands in the way
// further on is outside its picture. So the search asks for a start from which nothing that stands in the way can be SEEN. A small world is out of
// the picture some 45 m ahead, a giant only some 90 m. From take() on a small world of those stands under the way instead (atlas.homes), where it is seen as it goes by, and one that finds no room there or is a giant
// stays out of the sea (atlas.hidden), each from a moment when no lens has it.
// The wonders' places are treated the same way (.closed). So are the arches of the song's building. The sun is passed by. While .on, no other part begins anything great.
import * as THREE from "/vendor/three-160.module.js"
import {ASIDE} from "./garden-worlds.js"

export const BUDGET = 200 // samples in one step, each about a microsecond: a look at a world's surface is one, a glance at forty middles is one
export const GLANCE = 60, SOON = 11, STAYS = 14 // samples in a step while nobody has asked; and the seconds of waiting that are worth an invitation, and that end one: it does not flicker
export const PATIENCE = 20, LONGEST = 60, HOME = 2, MOST = 1200 // seconds for the search, for all of it with what must end first, for the way back of the lens, and for one loan with all that lengthens it
const BEHIND = 2, SHEET = .8, LEFT = [.42, .60, .70], AIR = .002, PALE = .03 // metres behind the lead where the depth begins, and between its three sheets; and what is left of red, green and blue
const FOV = 62, WIDEST = 2.2 /* a picture as wide as any: a phone may be turned */, PAD = 6 /* metres for a shadow and a glow */, SPARE = 240 /* metres kept free behind the end, so that a longer loan finds them so */, GLIDE = 120 /* and beyond those, by which the start may still go along with the lead */, WAITING = 4 /* longer loans that may wait to be looked through: all of them take the game some 35 m at the most */
const TURNS = 24, REACH = 18 // headings that are looked along, and how far to the side of the lead a lane may lie
const CELL = 104, RISE = 95.68, AWAY = w => w.vast ? 124 : 84 /* garden.js draws none further off */, BOUND = 1.38
const {sqrt, abs, max, min, sin, cos, round, ceil, PI} = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = x => (x = clamp(x)) * x * x * (10 + x * (6 * x - 15)), mod = (a, n) => (a % n + n) % n, part = x => x - Math.floor(x), len = (a, b, c = 0) => sqrt(a * a + b * b + c * c)
const TILT = Math.tan(FOV * PI / 360), SLIM = .47 * TILT, MIDDLE = .42 // half the picture's height a metre before the lens, half its width on an upright phone, and how much of that, from the middle, stays free of what is set aside

/** How far a ball's middle is from the free space of a way, whose own axes are s along it, v up and l to the side. 0 = inside. */
export function beside(room, length, s, v, l) {
  const w = room.wide / 2, top = room.above + 1.5, a = abs(l), narrow = v <= room.high ? w : v >= top ? 1.5 : w + (1.5 - w) * (v - room.high) / (top - room.high)
  const q = v < -room.high ? len(max(0, a - w), v + room.high) : v > top ? len(max(0, a - 1.5), v - top) : max(0, a - narrow) * .9
  return len(q, max(0, -max(room.along, room.back + 1.5) - s, s - length - room.along))
}
/** Is a ball in the picture of the game's lens when the lead is at s = 0? */
export function pictured(room, s, v, l, R, broad = WIDEST) {
  const down = Math.atan2(room.above, room.back), x = s + room.back, y = v - room.above, deep = x * cos(down) - y * sin(down), up = x * sin(down) + y * cos(down), t = Math.tan(FOV * PI / 360), wide = t * broad
  return deep > -R && (abs(up) - deep * t) / sqrt(1 + t * t) < R && (abs(l) - deep * wide) / sqrt(1 + wide * wide) < R
}

// The same from the first 12 m of the way: a game may set off while its lens still comes over.
const soon = (room, w, [s, v, l], R) => [s, s - 12].some(s => { const far = len(s + room.back, v - room.above, l); return far - w.R < AWAY(w) && pictured(room, s, v, l, R + PAD + far * .04) })

export function create({camera, water, needed, stands = () => true, frame: now}) { // the last three only in a sea that this part joins later
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), pose = () => ({p: V(), q: Q(), fov: 50, lead: V(), v: V(), f: V()})
  const shown = pose(), before = pose(), raw = pose(), left = pose(), dir = V(), to = V(), turn = Q(), none = Q(), lens = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere()
  let state = "none", ready = null, room = null, seconds = 0, t = 0, dt = 1 / 60, waited = 0, asked = 0, work = null, plan = null, back = 0, reach = 0, adopt = false, host = 1, lead = null, spent = 0, watch = 0, n = 0, turns = 0, lined = 0, tidy = null, limit = BUDGET, eyes = null, glance = null, spied = null, again = null, near = null, quiet = 0
  const name = (x, y, z) => round(x) + "," + round(y) + "," + round(z), wanted = new Map(), out = new Map(), moved = new Map(), stays = new Set() // worlds that stand in the way, those of them that are left out by now, those that stand aside, and those of them whose old place lies in the way
  const steady = w => w.push ? 1.8 / (1 + w.R * .09) + 2 : 2 // it bobs, and the low notes lift it (pulse.js)
  const middle = w => [w.x + w.push[0], w.y + w.push[1], w.z + w.push[2]]

  const full = more => spent + more > limit // asked before the work, which then waits for the next step

  // ---- what stands in a way c = {x, y, z, wx, wz}. Everything here that takes time is a generator and says what it has spent
  const along = (c, x, y, z) => { const a = x - c.x, b = z - c.z; return [a * c.wx + b * c.wz, y - c.y, b * c.wx - a * c.wz] }
  const passes = (c, from, length, x, y, z, R) => { const [s, v, l] = along(c, x, y, z); return s + R > from && beside(room, length, s, v, l) < R }
  // Places of garden's lattice that are kept for wonders (garden-worlds.js), as worlds whose whole ball counts. The gates' own places are left out: none opens now.
  const wonders = (P, far, gates) => { const all = [], put = (x, y, z, R) => all.push({id: name(x, y, z), x, y, z, R, bound: R, vast: 1, wonder: true, form: {spin: 1}, at: [x, y, z], push: [0, 0, 0]}), J = round(P.y / RISE); for (let j = J - 1; j <= J + 2; j++) { const o = (j & 1) * .5, I = round(P.x / CELL - o), K = round(P.z / CELL - o), N = ceil(far / CELL)
    for (let i = I - N; i <= I + N; i++) for (let k = K - N; k <= K + N; k++) if (mod(i + j + k + 1, 3) === 0 && (gates || !(mod(i, 3) === 2 && mod(j, 3) === 2))) put((i + o) * CELL, j * RISE, (k + o) * CELL, mod(i, 3) === 0 && mod(j, 3) === 0 ? 50 /* the great figure */ : 28 /* rooms, stairs and dreams reach 26 at the most */) } spent += all.length / 8; return all }
  // Of all these places only the nearest of each kind has its wonder. The others are open water, and stay so from the moment they are wanted. Small worlds keep 50 m from the middle.
  const empty = w => { if (!w.wonder) return false; spent += 6; return (water.clear?.(w.x, w.y, w.z) ?? 60) > 30 }
  const fixed = (c, from, length) => {
    const S = water.sun; if (S?.radius && passes(c, from, length, S.x, S.y, S.z, S.radius * 1.2 + 2)) return true
    return false
  }
  // An arch of the song's building is a disc across the path on which it was laid. Twelve lines of the way are held against it.
  const arched = (a, c, from, length) => { const R = max(a.R0, a.L0) + (a.tower ? 20 : 7), across = c.wx * a.c + c.wz * a.s; if (!passes(c, from, length, a.x, a.y, a.z, R)) return false; if (abs(across) < .2) return true
    for (const i of [-1, 0, 1]) for (const h of [-room.high, 0, room.high, room.above]) { const k = i * room.wide / 2, dx = a.x - c.x + k * c.wz, dz = a.z - c.z - k * c.wx, hit = (dx * a.c + dz * a.s) / across; if (hit > max(from, -room.back - 5) && hit < length + room.along + 5 && len(hit * c.wx - dx, c.y + h - a.y, hit * c.wz - dz) < R) return true }
    return false }
  const arches = () => (water.song?.arches ?? []).map(a => ({id: "arch" + a.id, arch: a, x: a.x, y: a.y, z: a.z, R: max(a.R0, a.L0) + (a.tower ? 20 : 7), bound: 0, vast: 1, at: [a.x, a.y, a.z], push: [0, 0, 0]}))
  // Does its surface come into the way? Asked at its resting place, with room for its bob, its slow roll and the low notes.
  function* touches(w, c, from, length) {
    const atlas = water.atlas, [x, y, z] = middle(w), [s0] = along(c, x, y, z), M = steady(w)
    if (!w.form) { while (full(60)) yield; spent += 60 } atlas.pose(w, t)
    const R = w.bound + M; if (!passes(c, from, length, x, y, z, R)) return false
    if (w.form.spin || w.form.fold) return true // it turns or opens: the whole ball is its own
    const dx = w.at[0] - x, dy = w.at[1] - y, dz = w.at[2] - z, need = M + .06 * w.bound + w.fur + .3, top = room.above + 1.5, steep = max(1.4, (w.form.steep ?? 1.35) * 1.05) // its rule can say more metres than there are
    for (let v = -room.high; v <= top; v += 2.4) for (let i = -2; i <= 2; i++) { const l = i / 2 * (v <= room.high ? room.wide / 2 : room.wide / 2 + (1.5 - room.wide / 2) * (v - room.high) / (top - room.high))
      if (abs(v + c.y - y) > R) continue
      for (let s = max(from, -room.back - 1.5, s0 - R); s <= min(length + room.along, s0 + R);) { while (full(1)) yield; spent++; const X = c.x + c.wx * s - c.wz * l + dx, Y = c.y + v + dy, Z = c.z + c.wz * s + c.wx * l + dz, d = max(atlas.distance(w, X, Y, Z) / steep, len(X - w.at[0], Y - w.at[1], Z - w.at[2]) - w.bound); if (d < need) return true; s += max(1.6, d - need) } }
    return false
  }
  // The worlds in a block of water, by their middles only.
  const dear = far => 6 + ((far + (water.atlas.homes?.size ? ASIDE : 0)) / 17) ** 3 / 12, gather = (all, x, y, z, far) => { water.atlas.centres(x, y, z, far, t, w => all.set(w.id, w)); spent += dear(far) }

  function* search(glancing) {
    const L = seconds * room.speed, P = lead.position.clone(), all = new Map(wonders(P, 260).map(w => [w.id, w]))
    if (water.atlas) for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) for (let j = -1; j <= 1; j++) { while (full(dear(32))) yield; gather(all, P.x + i * 64, P.y + 6 + j * 64, P.z + k * 64, 32) }
    const near = [...all.values()], hall = arches(); for (const w of hall) w.bound = w.R
    // Along one heading all that stands there is laid on the plane across it. Then many lanes side by side are tried at the price of one. The soonest reached comes first.
    let yaw = 0; const found = []
    for (const ahead of [0, 24, 48]) for (let h = 0; h < TURNS; h++) {
      const off = (h + 1 >> 1) * (h & 1 ? 1 : -1) * 2 * PI / TURNS; while (full(near.length / 40)) yield; spent += near.length / 40
      P.copy(lead.position); yaw = Math.atan2(lead.velocity.z, lead.velocity.x) // it swims on while we look
      const b = yaw + off, o = {x: P.x, y: P.y, z: P.z, wx: cos(b), wz: sin(b)}, those = []
      for (const w of near) { const [s, v, l] = along(o, ...middle(w)), R = (w.form ? w.bound : w.R * BOUND) + steady(w); if (s < -45 - R || s > ahead + 175 || abs(l) > REACH + room.wide / 2 + R || v > REACH + room.above + R || v < -REACH - room.high - R) continue
        if (w.wonder) { if (w.asked === undefined) { while (full(6)) yield; w.asked = empty(w) } if (w.asked) continue }
        those.push({w, s, v, l, R, hard: w.wonder || w.vast || w.form?.spin || w.form?.fold}) }
      those.sort((a, b) => abs(a.s - ahead - 25) - a.R - abs(b.s - ahead - 25) + b.R) // what is in the way most often is asked first
      for (let dv = -REACH; dv <= REACH; dv += 3) for (let dl = -REACH; dl <= REACH; dl += 3) { const f = ahead + 1.2 * len(dv, dl), doubt = []; let bad = false; while (full(those.length / 10 + 1)) yield; spent++
        for (const a of those) { spent += .1; const s = a.s - f, v = a.v - dv, l = a.l - dl, d = beside(room, L + SPARE, s, v, l); if (d >= a.R || !soon(room, a.w, [s, v, l], a.R)) continue
          if (a.hard || d < a.w.R * .5 || doubt.length > 2) { bad = true; break } doubt.push(a.w) }
        if (!bad) found.push({cost: abs(off) * 2.5 + len(f, dv, dl) / 5.5 + doubt.length * .4, doubt, c: {x: P.x + o.wx * f - o.wz * dl, y: P.y + dv, z: P.z + o.wz * f + o.wx * dl, wx: o.wx, wz: o.wz}}) }
      const next = h + 1 < TURNS ? ahead / 5.5 + (h + 2 >> 1) * 5 * PI / TURNS : 99; found.sort((a, b) => a.cost - b.cost) // nothing sooner than that can come
      for (let tries = 0; found.length && found[0].cost < next + 1 && tries < 24; tries++) { const {c, doubt} = found.shift(); let bad = false
        while (full(4 + hall.length / 4)) yield; spent += 4 + hall.length / 4
        if (fixed(c, -99, L + 60) || hall.some(w => soon(room, w, along(c, w.x, w.y, w.z), w.R) && arched(w.arch, c, -99, L)) || !(yield* straight(lead.position, c))) continue
        for (const w of doubt) if (yield* touches(w, c, -99, L + SPARE)) { bad = true; break }
        if (bad || !(yield* bare(c, near))) continue
        if (glancing) return {c}
        forget(); yield* reserve(c, -40, L + SPARE + GLIDE); if (yield* still(c)) return {c, L} }
    }
    // Nothing here. Most often it is beside a wonder, for that is where a ride leads: away from what is largest and nearest, and then once more.
    if (glancing) return null
    dir.set(cos(yaw), 0, sin(yaw)); for (const w of near) { const x = P.x - w.x, z = P.z - w.z, far = len(x, P.y - w.y, z), k = w.R * w.R / max(far * far, 100) * 3 / max(1, len(x, z)); dir.x += x * k; dir.z += z * k } dir.normalize()
    match.aim = {x: P.x + dir.x * 60, y: P.y, z: P.z + dir.z * 60, way: {x: dir.x, y: 0, z: dir.z}}; return null
  }
  // Can the lead simply swim there?
  function* straight({x: X, y: Y, z: Z}, c) { const x = c.x - X, y = c.y - Y, z = c.z - Z, far = len(x, y, z); for (let r = 2; r < far;) { while (full(6)) yield; spent += 6; const d = water.clear?.(X + x * r / far, Y + y * r / far, Z + z * r / far) ?? 60; if (d < 2) return false; r += clamp(d / 1.4 - 1, 1.5, 8) } return true }
  // It swims on while we look, and all things bob. So the line counts only if the lead is still where it was looked at from.
  function* still(c) { for (let i = 0; i < 4; i++) { if (spent > 60) yield; const {x, y, z} = lead.position; if (!(yield* straight(lead.position, c))) return false; if (len(lead.position.x - x, lead.position.y - y, lead.position.z - z) < .5) return true } return false }
  // The last word belongs to the sea itself: is there water, but for what will be left out?
  function* bare(c, near) {
    for (let s = -room.back; s < 45; s += 4) for (let v = -room.high + 1; v < room.above; v += 4) for (const l of v > room.high ? [0] : [-room.wide / 2 + .5, 0, room.wide / 2 - .5]) {
      while (full(6)) yield; spent += 6
      const x = c.x + c.wx * s - c.wz * l, y = c.y + v, z = c.z + c.wz * s + c.wx * l, d = water.clear?.(x, y, z) ?? 60
      if (d < 1.2 && !near.some(w => { if (len(w.at[0] - x, w.at[1] - y, w.at[2] - z) > w.R * BOUND + 4) return false; return !soon(room, w, along(c, ...middle(w)), (w.form ? w.bound : w.R * BOUND) + steady(w)) })) return false }
    return true
  }
  const forget = () => { wanted.clear(); stays.clear() }
  function* reserve(c, from, to) {
    spent += (out.size + moved.size) / 40; for (const w of out.values()) if (!w.wonder && !w.arch && passes(c, from, to, ...middle(w), w.bound + steady(w))) wanted.set(w.id, w) // away since an earlier match: the sea does not name them
    for (const w of moved.values()) if (passes(c, from, to, ...w.first, w.bound + steady(w))) stays.add(w.id)
    for (let s = from + 100; s < to + 100; s += 200) { while (full(12)) yield; for (const w of wonders(new THREE.Vector3(c.x + c.wx * s, c.y, c.z + c.wz * s), 190)) if (passes(c, from, to, ...middle(w), w.R + 2)) wanted.set(w.id, w) } // in parts: a long way passes thousands of places
    for (const w of arches()) if (arched(w.arch, c, from, to)) wanted.set(w.id, w)
    if (water.atlas) for (let s = from; s < to + 90; s += 60) { while (full(dear(88))) yield; const all = new Map(); gather(all, c.x + c.wx * s, c.y + 5, c.z + c.wz * s, 88)
      for (const w of all.values()) if (!wanted.has(w.id) && passes(c, from, to, ...middle(w), (w.form ? w.bound : w.R * BOUND) + steady(w)) && (yield* touches(w, c, from, to))) wanted.set(w.id, w) }
  }

  // ---- worlds go and come where nobody sees it: outside the picture as it was last shown, or further off than any is drawn
  const farAt = (w, [x, y, z]) => len(x - shown.p.x, y - shown.p.y, z - shown.p.z) - w.R > AWAY(w), farOff = w => farAt(w, w.at)
  const unseen = (w, at = w.at) => { if (farAt(w, at)) return true; const R = w.form ? w.bound : w.R * BOUND, d = len(at[0] - shown.p.x, at[1] - shown.p.y, at[2] - shown.p.z); ball.center.set(...at); ball.radius = R + d * .04 + (d < 45 ? 1.5 : PAD); /* close by it goes at the last moment, even if its shadow is missed */ return !lens.intersectsSphere(ball) }
  // Where under the way a small world finds room: seen as the lens goes over it, at its natural distance from all others, also from those that are away and will be back.
  // The middle of the picture belongs to the lead and what is played there: a world goes by to the left or the right of it. As near to its old place as can be.
  const half = down => SLIM * (len(room.back, room.above) + down / .81), broad = w => max(w.R, w.bound) + 1 // half the picture's width so far below the lead, and what a world that bobs takes of it
  function* under(w, near) {
    if (!w.form) { while (full(60)) yield; spent += 60; water.atlas.pose(w, t) } // its true size counts
    const {c} = plan, own = w.bound + steady(w), need = own + w.fur + .5, home = w.first ?? [w.x, w.y, w.z], [own0, , l0] = along(c, w.x, w.y, w.z), s0 = near ?? own0, x0 = c.x + c.wx * s0, z0 = c.z + c.wz * s0
    const here = () => { const all = new Map(); gather(all, x0, c.y - 14, z0, 90)
      const those = [...all.values(), ...out.values()].filter(o => o.id !== w.id).map(o => [...middle(o), o.wonder || o.arch ? o.R : (o.form ? o.bound : o.R * BOUND) + 1]); for (const o of moved.values()) if (o.id !== w.id) those.push([...o.first, o.bound + 1])
      for (const o of wonders(new THREE.Vector3(x0, c.y, z0), 90, true)) those.push([o.x, o.y, o.z, o.R + 2]); for (const a of arches()) those.push([a.x, a.y, a.z, a.R]); const S = water.sun; if (S?.radius) those.push([S.x, S.y, S.z, S.radius * 1.2 + 4])
      return those.filter(o => len(o[0] - x0, o[1] - c.y + 14, o[2] - z0) < o[3] + own + 45) }
    const hits = (at, close) => close.some(o => len(o[0] - at[0], o[1] - at[1], o[2] - at[2]) < o[3] + own + 1.5)
    while (full(dear(90) + 14)) yield; const close = here(), price = close.length / 40, begun = n; let best = null, least = 1e9
    for (const deep of [0, 6, 14]) for (const side of l0 < 0 ? [-1, 1] : [1, -1]) for (const wider of [0, 3]) for (const ds of [0, 8, -8, 16, -16, 24]) {
      while (full(price)) yield; spent += price
      const down = room.high + need + deep, l = side * (broad(w) + MIDDLE * half(down) + wider), v = -room.high - sqrt(need * need - min(need, max(0, abs(l) - room.wide / 2)) ** 2) - deep, s = s0 + ds, spot = [c.x + c.wx * s - c.wz * l, c.y + v, c.z + c.wz * s + c.wx * l], cost = len(spot[0] - home[0], spot[1] - home[1], spot[2] - home[2])
      if (cost < least && cost < ASIDE && !hits(spot, close) && unseen(w, spot)) { best = spot; least = cost }
    }
    if (best && n > begun) { while (full(dear(90) + 16)) yield; if (hits(best, here())) return null } // it took some steps: is there still room?
    return best }
  const aside = (w, spot) => { const {atlas} = water; atlas.hidden ??= new Set(); moved.set(w.id, atlas.settle(w, spot, t)); stays.add(w.id); wanted.delete(w.id); atlas.changes++ }
  const leave = (id, w) => { const {atlas} = water; out.set(id, w); if (w.arch) w.arch.away = true; if (!w.wonder && !w.arch) { (atlas.hidden ??= new Set()).add(id); atlas.changes++ } }
  // While a game plays, one small world after the other is seen to, those that stand in the way first and in good time. Each takes as many steps as it needs.
  // Then the bare stretches: a lens that goes over nothing seems to stand still. A small world from close by that no phone would show stands there too.
  function* tend() {
    for (;; yield) {
      const {c} = plan; let next = null; spent += wanted.size / 40; for (const [id, w] of wanted) if (!w.wonder && !w.arch && !w.vast && !out.has(id) && along(c, w.x, w.y, w.z)[0] < match.gone + 170 && unseen(w)) { next = w; break }
      if (next) { const spot = yield* under(next); if (unseen(next)) { if (spot && unseen(next, spot)) aside(next, spot); else leave(next.id, next) } continue }
      const s = lined + 24; if (work || s > match.gone + 150 || s > plan.L + 40) continue; lined = s; while (full(dear(62) + 2)) yield
      const all = new Map(); gather(all, c.x + c.wx * s, c.y - 14, c.z + c.wz * s, 62); const those = [...all.values()].filter(w => !wanted.has(w.id)).map(w => { const [a, v, l] = along(c, ...middle(w)); return {w, v, l, a, far: len(a - s, v + 14, l)} })
      const shows = ({w, v, l}) => [0, 12, 24, 36].some(x => len(x + room.back, v - room.above, l) - w.R < 45 && pictured(room, x, v, l, w.R * .8, SLIM / TILT)) // some time, on an upright phone
      let moves = false; for (const {w, v, l, a} of those) if (abs(a - s) < 14 && !w.vast && v < -room.high && v > -45 && abs(l) < broad(w) + MIDDLE * half(-v)) { // it always stood there, and would pass right behind the lead
        const spot = moved.has(w.id) ? null : yield* under(w); if (spot && !out.has(w.id) && unseen(w) && unseen(w, spot)) { aside(w, spot); moves = true } }
      if (moves || those.some(o => abs(o.a - s) < 20 && shows(o))) continue
      for (const {w} of those.filter(o => !shows(o) && !o.w.vast && !moved.has(o.w.id) && o.w.R > 2.5 && o.far < ASIDE + 12).sort((a, b) => a.far - b.far).slice(0, 5)) {
        const spot = yield* under(w, s); if (spot && !out.has(w.id) && unseen(w) && unseen(w, spot)) { aside(w, spot); break } }
    } }
  const keep = () => {
    if (n % 10 || !(out.size || moved.size || plan)) return
    const {atlas} = water, sea = w => !w.wonder && !w.arch, stir = w => sea(w) && atlas.stir(w, t), open = plan ? [...wanted.values()].filter(w => w.wonder && !out.has(w.id)) : [], asks = new Set(); let changed = false; spent += (wanted.size + out.size + moved.size) / 20
    for (let i = min(8, open.length); i--;) asks.add(open[turns++ % open.length]) // a long way has dozens of wonders' places: some of them each time
    if (plan) for (const [id, w] of wanted) if (!out.has(id) && (state === "playing" || w.wonder)) { stir(w); if ((w.vast || w.arch) && (state === "playing" && unseen(w) || asks.has(w) && empty(w))) leave(id, w) } // the small ones: tend()
    if (!work) /* a search cannot see them, they would come back into its way */ for (const [id, w] of out) if (!wanted.has(id)) { stir(w); if (farOff(w)) { out.delete(id); if (w.arch) w.arch.away = false; if (sea(w)) { atlas.hidden.delete(id); changed = true } } }
    if (!work) for (const [id, w] of moved) if (!stays.has(id)) { stir(w); if (farOff(w) && farAt(w, w.first)) { atlas.settle(w, null, t); moved.delete(id); changed = true } }
    if (changed) atlas.changes++
  }

  // ---- the lens
  const write = o => { camera.position.copy(o.p); camera.quaternion.copy(o.q); if (camera.fov !== o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix() } camera.updateMatrixWorld() }
  const read = o => { o.p.copy(camera.position); o.q.copy(camera.quaternion); o.fov = camera.fov; if (lead) { o.lead.copy(lead.position); o.v.copy(lead.velocity); o.f.copy(lead.forward) } }
  const free = (P, d, far) => { for (let r = min(2.4, far); r < far;) { if (full(6)) return r; spent += 6; const room = water.clear?.(P.x + d.x * r, P.y + d.y * r, P.z + d.z * r) ?? 99; if (room < 1) return max(2.4, r - .5); r += max(1.1, room / 1.4 - 1) } return far }

  // What must come to its end first. Each of them ends by itself, for none begins anew while .on.
  const taken = () => !!(match.held || water.free > .02 || water.looks || water.dive?.active || water.dive?.k > 0 || water.portal?.lead || water.portal?.cam || water.plane?.active || water.door?.stage || water.pearls?.on) // we may yet be led elsewhere
  const beast = () => !!water.beasts?.some(b => len(b.x - lead.position.x, b.y - lead.position.y, b.z - lead.position.z) < 32)
  const gated = () => { const g = water.portal; return !!g && g.state !== "away" && g.gate?.open > .004 }
  const busy = () => !!(water.temple?.on || water.morph?.on || water.song?.flying > 0 || water.kit?.guests.some(x => x.state !== "gone" && x.home === "stand")) // it goes while the search runs
  // From s metres along the way: is anything of what must go in the picture? And: the way begins there now.
  const opens = (c, s) => { spent += wanted.size / 20; return !fixed(c, s - 99, s + plan.L) && ![...wanted.values()].some(w => { if (out.has(w.id)) return false; const at = along(c, ...middle(w)); at[0] -= s; return soon(room, w, at, (w.form ? w.bound : w.R * BOUND) + steady(w)) }) }
  const slide = s => { const {c} = plan; c.x += c.wx * s; c.z += c.wz * s; plan.to -= s; plan.sure -= s; ready.from.x = c.x; ready.from.z = c.z; Object.assign(match.aim, ready.from) }
  // What will begin of itself within so many seconds, before anybody can have asked.
  const comes = s => { const at = x => x != null && x > t - 1 && x - t < s; return at(water.dive?.next) || at(water.plane?.at - 14) || at(water.ends) }
  // While nobody has asked: is there a way close by, and is nothing great under way or due? With few samples in a step, so a look takes some seconds.
  const spy = () => {
    limit = min(BUDGET, spent + GLANCE); room = eyes.room; seconds = eyes.seconds
    if (spied && n % 10 === 0) { again ??= straight(lead.position, spied.c); const r = again.next(); if (r.done) { again = null; if (!r.value) spied = null } } // a whole look takes seconds, and meanwhile the way there may have closed
    else { glance ??= search(true); const r = glance.next(); if (r.done) { glance = again = null; spied = r.value ? {c: r.value.c, t} : null } } // what was free a while ago is no invitation
    limit = BUDGET
    const was = near; near = null; quiet = taken() || busy() || comes(12) ? 0 : quiet + dt; if (quiet < 1 || !spied || t - spied.t > 12) return
    const {c} = spied, P = lead.position, V = lead.velocity, turned = Math.acos(clamp((V.x * c.wx + V.z * c.wz) / max(.1, len(V.x, V.z)), -1, 1)), s = max(gated() ? 5 : 0, 1.5 + (water.sun?.still === false ? 2 : 0) + (beast() ? 3 : 0) + turned * 2.5 + len(c.x - P.x, c.y - P.y, c.z - P.z) / 5) /* the sun comes to rest, a beast swims off and a gate that nobody uses shuts as soon as somebody asks */; if (s < (was === null ? SOON : STAYS)) near = s
  }
  const drop = () => { ready = plan = work = tidy = match.aim = null; forget() } // the only way to give up a plan: work that is left over would go on with a plan that is gone
  const end = refused => { state = "none"; drop(); match.refused = refused }

  const until = () => { match.ends = t + (ready.length - match.gone) / ready.speed } // also when a loan grows: who plays hears of it in the same step
  const sizes = ({seconds = 155, room: space} = {}) => { const room = {wide: 12.1, along: 10.3, high: 7.3, back: 12.2, above: 17.1, speed: 5.2, ...space}, all = [seconds, ...Object.values(room)]; if (!all.every(x => Number.isFinite(x) && x > 0) || seconds > MOST || Object.values(room).some(x => x > 1e3)) return null; room.speed = clamp(room.speed, 2, 5.2); return {seconds, room} }
  const match = water.match = {
    refused: false, gone: 0, ends: 0, held: false, aim: null, get spent() { return spent },
    get state() { return state }, get ready() { return state === "ready" || state === "playing" ? ready : null },
    get near() { return state === "none" && stands() !== null ? near : null },
    watch(what) { if (what && stands() === null) return false; const o = what && sizes(what); if (what && !o) return false; eyes = o; glance = spied = again = near = null; return true },
    /** Nothing great begins, nothing new is set near the way. */
    get on() { return state !== "none" },
    /** So many metres of the way have been looked through. */
    get sure() { return plan?.sure ?? 0 },
    get kept() { return out.size + moved.size }, get aside() { return moved.size },
    /** Does the wonder of this place stay away for now? For the parts that seat the nearest one. */
    closed: (x, y, z) => out.size > 0 && out.has(name(x, y, z)),
    /** Is it in the picture as last shown, while a match is on? A part that seats only the nearest one changes nothing there: the old one stays, or the seat stays empty. */
    sees(x, y, z, R) { if (state === "none" && !out.size && !moved.size && !watch) return false; const d = len(x - shown.p.x, y - shown.p.y, z - shown.p.z); ball.center.set(x, y, z); ball.radius = R + PAD + d * .04; if (d - R > 130 || !lens.intersectsSphere(ball)) return false; watch = 60; return true }, // it asks twice a second, also when all else is over
    ask({seconds: more = 155, room: space} = {}) {
      if (stands() === null) { match.refused = true; return false }
      const what = sizes({seconds: more, room: space}), before = state === "playing" ? match.gone / ready.speed : 0; if (!lead || !what || before + more > MOST || state === "back") return false
      if (state === "ready" || state === "playing") { // straight on, from where the game is now
        const c = plan.c, from = ready.length, length = max(from, match.gone + more * ready.speed); if (length === from) return true
        if (plan.asks >= WAITING || plan.sure - match.gone < SPARE || fixed(c, from, length)) return false // so what is new is looked through, and what stands in it can go, long before the game is there: for the longest loan that takes under two seconds
        plan.asks++; ready.length = plan.L = length; seconds = ready.seconds = length / ready.speed; const old = work, here = {...c}, start = plan.to, to = plan.to = max(start, length + SPARE + GLIDE); work = function* () { if (old) yield* old; yield* reserve(here, start - 60, to) }(); until(); return true } // measured from here, wherever the start slides to meanwhile
      if (state === "looking") { if (more > seconds) { seconds = more; drop() } return true }
      room = what.room; seconds = more; glance = spied = again = near = null; state = "looking"; match.refused = false; match.gone = waited = asked = 0; host = 1; drop()
      for (const g of water.kit?.guests ?? []) g.leave(); return true
    },
    take() { if (state !== "ready") return false; state = "playing"; match.gone = 0; lined = 64; tidy = tend(); return true },
    give() {
      if (state === "looking" || state === "ready") return end(false)
      if (state !== "playing") return
      // Given in the middle of a step, before the game has written, the lens would stand where the director wants it for one picture.
      if (camera.position.equals(raw.p) && camera.quaternion.equals(raw.q)) { write(before); lead.position.copy(before.lead); lead.velocity.copy(before.v); lead.forward.copy(before.f) }
      read(left); state = "back"; drop(); back = 0; reach = -1; adopt = true
    },
    /** The director calls this first in its step, while the lens and the lead still are as they were last shown. own = what it goes on from. */
    before(own, frame) {
      lead = frame.lead; ({t, dt, n} = frame); spent = 0; if (state === "none" && !out.size && !moved.size && !watch) return; watch = max(0, watch - 1); lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      read(shown); before.p.copy(shown.p); before.q.copy(shown.q); before.fov = shown.fov; before.lead.copy(shown.lead); before.v.copy(shown.v); before.f.copy(shown.f)
      if (state === "playing" || adopt) { own.p.copy(shown.lead); own.v.copy(shown.v); own.f.copy(shown.f); adopt = false }
      keep()
    },
  }

  // ---- What lies behind the field lies deeper in the water while a match runs. Water swallows red first, so what is behind loses light, most in the reds, and the heart and the swimmers have those to themselves.
  // Three sheets across the whole picture stand behind the lead and are multiplied into it wherever the picture is deeper than they are. The card's own depth decides, and no other shader knows of it. Three, so that nothing is cut where it comes through.
  // The sun burns far above white and would shine through them, so it dims its own fire by water.deep (light-sun.js).
  const sheets = new THREE.BufferGeometry(); sheets.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 2].flatMap(i => [-1, -1, i, 3, -1, i, -1, 3, i]), 3))
  const veil = new THREE.Mesh(sheets, new THREE.ShaderMaterial({uniforms: {uBehind: {value: 23}, uLeft: {value: new THREE.Color(1, 1, 1)}, uMilk: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: `uniform float uBehind; void main(){ vec4 c=projectionMatrix*vec4(0.,0.,-uBehind-position.z*${SHEET},1.); gl_Position=vec4(position.xy,c.z/c.w,1.); }`, fragmentShader: "uniform mediump vec3 uLeft; uniform mediump float uMilk; void main(){ gl_FragColor=vec4(uLeft,uMilk); }"}))
  veil.name = "deep"; veil.frustumCulled = veil.visible = veil.userData.shadow = false; veil.renderOrder = -61 // over all that is solid, under the river and all that glows
  if (now) { ({lead, t, dt, n} = now); read(raw) } // it can be asked at once
  needed?.(() => state === "none" ? Infinity : 2) // for a sea that this part joined later: whoever has asked is there in some seconds, and then the whole match is drawn
  const field = new THREE.Vector3(), eye = new THREE.Vector3(); let sunk = 0
  const sink = () => { sunk = clamp(sunk + (state === "playing" ? dt : -dt) / HOME); water.deep = smooth(sunk); veil.visible = sunk > 0; if (state === "playing") field.copy(ready.from).addScaledVector(ready.way, match.gone) }
  const deeper = at => dir.subVectors(at, camera.position).dot(eye) // metres into the picture
  const draw = () => { if (!sunk) return; const u = veil.material.uniforms; eye.set(0, 0, -1).applyQuaternion(camera.quaternion)
    u.uBehind.value = max(1, deeper(field), deeper(lead.position)) + BEHIND; u.uMilk.value = water.deep * (AIR + PALE * (water.medium?.pale ?? 0)); u.uLeft.value.setRGB(...LEFT.map(x => x ** (water.deep / 3))) }

  return {
    object: veil, draw,
    step(frame) {
      if (sunk || state === "playing") sink()
      const never = stands() === null; if (state === "none") { if (eyes && !never) spy(); return }
      if (state === "looking" && never) return end(true) // the card will never draw it
      const P = lead.position; asked += dt; host = max(0, host - dt * .4); if (water.cast) water.cast.host = min(water.cast.host, host) // no great beast swims through
      if (state === "looking") {
        const waits = taken() || water.sun?.still === false; if (!waits && !plan) waited += dt
        if (waited > PATIENCE || asked > LONGEST) return end(true)
        if (!waits && !plan) { work ??= search(); const r = work.next(); if (r.done) { work = null; if (r.value) { const {c, L} = r.value; plan = {c, L, to: L + SPARE + GLIDE, sure: L + SPARE + GLIDE /* so far it has been looked through */, asks: 0, age: 0}; const from = {x: c.x, y: c.y, z: c.z}, way = {x: c.wx, y: 0, z: c.wz}; ready = {from, way, speed: room.speed, seconds, length: L}; match.aim = {...from, way, found: true} } } }
        if (plan && stands() && !waits && !gated() && !beast() && !busy()) { // anywhere on the way will do, if nothing that stands in it is seen from there
          const {c, L} = plan, [s, v, l] = along(c, P.x, P.y, P.z), off = len(v, l), on = max(0, s + min(10, off)); match.aim.x = c.x + c.wx * on; match.aim.z = c.z + c.wz * on // it joins the line where it can, for it turns slowly, and waits there: the further in, the more worlds are in the picture
          if (s > -7 && s < 60 && off < 7 && opens(c, max(0, s))) { state = "ready"; match.gone = 0; slide(max(0, s)) }
          else if (s > (off < 7 ? 6 : 45) || (plan.age += dt) > 18) drop() // swum past it, or not to be reached: another one, from here
        }
      } else if (state === "ready") { // the start goes along with the lead, which glides on and then waits, as long as the way is open from there too
        const {c, L} = plan, [s, v, l] = along(c, P.x, P.y, P.z), off = len(v, l), on = s > 0 && plan.sure - s >= L + SPARE && opens(c, s) ? s : 0; /* the whole way and what a longer loan needs stay known */ if (on > 0) slide(on)
        if (len(max(0, abs(s - on) - 3), off) > 11) { state = "looking"; drop(); waited = asked = 0 } // the listener has swum off
      }
      if (state === "ready" || state === "playing") { if (work?.next().done) { work = null; plan.sure = plan.to; plan.asks = 0 } if (state === "playing") tidy.next(); until() }
      if (state === "back") { // both lenses look after the same lead: from one to the other round it, never through it
        back += dt / HOME; const k = smooth(back), a = dir.subVectors(left.p, left.lead).length(), b = to.subVectors(camera.position, P).length()
        if (back >= 1) return end(false)
        turn.setFromUnitVectors(dir.divideScalar(a), to.divideScalar(b)); dir.applyQuaternion(turn.slerp(none.identity(), 1 - k)); const l = Math.exp(Math.log(a) * (1 - k) + Math.log(b) * k), now = free(P, dir, l)
        if (reach < 0) reach = 0; reach += (l - now - reach) * (1 - Math.exp(-dt * (l - now > reach ? 9 : 2))); const fov = left.fov + (camera.fov - left.fov) * k
        camera.position.copy(P).addScaledVector(dir, max(2.4, l - reach * min(1, 4 * (1 - k)))); camera.quaternion.copy(turn.copy(left.q).slerp(camera.quaternion, k)); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
      }
      read(raw)
    },
    dispose() {
      state = "none"; drop(); lead = null // whoever still holds the match hears no from now on, and moves nothing with it
      sheets.dispose(); veil.material.dispose(); water.deep = 0; if (water.match === match) delete water.match
      const {atlas} = water; for (const w of out.values()) if (w.arch) w.arch.away = false
      for (const w of moved.values()) try { atlas.settle(w, null, t) } catch (error) { console.warn("[jam] a world could not be put back", error) } // the others go home all the same
      atlas?.homes?.clear(); if (atlas?.hidden) { atlas.hidden.clear(); atlas.changes++ } out.clear(); moved.clear()
    },
  }
}
