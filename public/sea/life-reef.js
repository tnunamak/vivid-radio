// Small parties: the invented swimmers, and one of each kind at the wrong size.
// Each party has a home that stays put in the world: open water, or the skin of a floating world when one is near. On a world, down is
// that world's own middle. The bolder ones come out to look at the lead, keep it company and go home. What is left far behind is
// found again in the haze on the way ahead. As the sea falls asleep they leave for the distance, and swim in again when it wakes.
import {look} from "./life-sight.js"
import {dreamMesh, dreams} from "./life-dream.js"

// How each kind takes the lead: bold ones send one of them to look, mates swim along together, shy ones fold and hide, wary ones keep off
const temper = {moth: "bold", plume: "mate", silk: "mate", petal: "shy", bone: "wary"}
const OUT = 30, ways = ["ring", "file", "cloud", "spiral"]

// Turn a heading the way a swimmer goes, as a turn to the side and a pitch, never through straight up or down: there the drawn body would whirl
// round its own length. f keeps how fast it turns (f.veer), so that a way that changes its mind does not reach the body as a knock.
export function steer(f, way, rate, dt, steep = .8) {
  const flat = Math.hypot(way.x, way.z), all = Math.hypot(flat, way.y); if (!(all > 1e-6)) return
  const yaw = Math.atan2(f.dir.z, f.dir.x), pitch = Math.asin(Math.max(-1, Math.min(1, f.dir.y))); let to = Math.atan2(way.z, way.x) - yaw; to -= Math.round(to / 6.283185) * 6.283185; if (Math.abs(to) > 2.4 && to * (f.veer ?? 0) < 0) to += to < 0 ? 6.283185 : -6.283185 // nearly behind it: once begun, it turns on to the same side
  const most = 1.9, sure = Math.min(1, flat / all * 2.5) // going nearly straight up it has no side to turn to, and keeps the one it has
  f.veer = (f.veer ?? 0) + (Math.max(-most, Math.min(most, to * rate * sure)) - (f.veer ?? 0)) * Math.min(1, dt * 5)
  const p = pitch + (Math.asin(Math.max(-steep, Math.min(steep, way.y / all))) - pitch) * Math.min(1, dt * rate), y = yaw + f.veer * dt, c = Math.cos(p); f.dir.set(Math.cos(y) * c, Math.sin(p), Math.sin(y) * c)
}

// The fall at a song's greatest moment sets the lead down somewhere else, and the lens one step later. Whoever is along is carried over as the lens saw them.
// Gives the move (a matrix) in such a step, else null.
export function carrier(THREE) {
  const V = () => new THREE.Vector3(), M = () => new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), L0 = V(), C0 = V(), Q0 = new THREE.Quaternion(), lag = V(), jump = V(), move = M(), eye = M(), now = M(); let begun = false
  return (L, camera) => {
    const fell = begun && L.distanceTo(L0) > 20, cut = begun && camera.position.distanceTo(C0) > 20; move.identity(); begun = true
    if (fell) { jump.copy(L).sub(L0); lag.add(jump); move.makeTranslation(jump.x, jump.y, jump.z) }
    if (cut) { eye.compose(C0.add(lag), Q0, one).invert(); move.premultiply(eye).premultiply(now.compose(camera.position, camera.quaternion, one)); lag.set(0, 0, 0) }
    L0.copy(L); C0.copy(camera.position); Q0.copy(camera.quaternion); return fell || cut ? move : null
  }
}

// THE DRUMS. Who has its wings up holds them there and beats them down with the next kick: no clock is guessed, for the drums of a song do not come evenly.
// down: where the strong stroke ends, in radians. The petals have no such stroke: they start at the snare and open again.
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1}, HOLD = .12, LIFT = 3, BEAT = 5 // against its quiet pace: wings up and waiting, on the way up, and down with the kick
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

export function createParties(ctx, glow, spare_ = {}) { // spare_: how many more of a kind others will ask to have drawn
  const {THREE, random, water, quality: q} = ctx, object = new THREE.Group(), fine = q.detail > .8, V3 = () => new THREE.Vector3()
  const between = (a, b) => a + (b - a) * random(), parties = [], kinds = []
  for (const [name, spec] of Object.entries(dreams)) kinds.push({name, ...spec, fish: []})
  for (let j = kinds.length - 1; j > 0; j--) { const k = Math.floor(random() * (j + 1)); [kinds[j], kinds[k]] = [kinds[k], kinds[j]] }
  // three parties of each kind, one after another, so that those awake together are alike
  for (let i = 0; i < kinds.length * 3; i++) {
    const kind = kinds[Math.floor(i / 3)], huge = i % 3 === 2 ? between(3.6, 5) * 1.3 / kind.long : 1, tone = (i * 5 + Math.floor(i / 3)) % 6, n = huge > 1 ? 1 : Math.round(between(kind.group[0] - .4, kind.group[1] + .4) * (.6 + .4 * q.amount)) || 1
    const p = {kind, on: false, huge, home: V3(), axis: V3(), away: V3(), world: null, awake: null, visit: 0, rest: 3 + random() * 9, guest: -1, stay: 0, scare: 0, hide: null, temper: temper[kind.name], spin: random() < .5 ? 1 : -1, way: random() * 6.28, style: ways[Math.floor(random() * 4)], slot: random(), fish: []}
    for (let k = 0; k < n; k++) { const f = {k, pos: V3(), vel: V3(), dir: new THREE.Vector3(1, 0, 0), bank: 0, lean: 0, turn: 0, beats: 0, goes: false, quick: 1, surge: 0, start: 0, fold: 0, eye: 0, phase: random() * 60, seed: (tone + .1 + .8 * random()) / 6, size: kind.size * (huge > 1 ? huge : 1.45) * between(.8, 1.15), a: random() * 6.28, b: random() * 6.28, drive: .5}; f.long = f.size * kind.long; p.fish.push(f); kind.fish.push(f) }
    parties.push(p)
  }
  for (const kind of kinds) {
    kind.drawn = dreamMesh(ctx, kind.name, kind.fish.length + (spare_[kind.name] ?? 0), fine, glow); object.add(kind.drawn.object)
  }
  const want = V3(), to = V3(), side = V3(), old = V3(), up = new THREE.Vector3(0, 1, 0), e1 = V3(), e2 = V3(), course = V3(), spare = []
  const anywhere = v => { const h = random() * 2 - 1, a = random() * 6.28, r = Math.sqrt(1 - h * h); return v.set(Math.cos(a) * r, h, Math.sin(a) * r) }
  // a new home: in any direction at first, later out in the haze on the side we are heading for
  const settle = (p, L, r) => {
    anywhere(p.home); if (r > 20) { const c = p.home.dot(course); if (c < 0) p.home.addScaledVector(course, -2 * c) } p.home.multiplyScalar(Math.max(r, p.huge > 1 ? 12 : 4)).add(L); anywhere(p.axis); p.axis.y = Math.abs(p.axis.y) + .7; p.axis.normalize(); p.world = null
    if (!water.places) return
    const n = water.places(p.home.x, p.home.y, p.home.z, 16, spare), w = (typeof n === "number" ? n : spare.length) ? spare[0] : null
    if (w && w.radius > .7 && w.radius < 16 && p.huge === 1 && p.slot * 10 % 1 < .75) p.world = {x: w.x, y: w.y, z: w.z, r: w.radius}
    if (w && !p.world) { side.set(p.home.x - w.x, p.home.y - w.y, p.home.z - w.z); const d = side.length(), need = w.radius + 3 + p.huge; if (d < need) p.home.addScaledVector(side, (need - d) / Math.max(d, .1)) }
  }
  // called up: a place in sight, some way off, that travels with the lead as company does
  const call = (p, L, view) => { const big = p.huge > 1, s = random() < .5 ? 1 : -1; p.spot = [s * between(big ? 7 : 4, big ? 11 : 6) + (big ? 0 : p.fish[0].long * .9), between(-2.6, 2.8) * (big ? 1.7 : 1), between(big ? 9 : 0, big ? 15 : 4)]; if (p.temper === "shy" && !big) p.spot = [s * between(5, 7), between(-2, 3), between(1, 5)]; p.world = null; p.rest = 5 + random() * 8; p.home.copy(L).addScaledVector(view.R, p.spot[0] * view.wide).addScaledVector(view.U, p.spot[1]).addScaledVector(view.B, p.spot[2])
    for (const f of p.fish) if (f.gone !== false) { p.away.copy(view.R).multiplyScalar(s).addScaledVector(view.B, .9).normalize(); f.gone = true } }
  const seat = (p, f, t, visiting, L, view, out) => { // where this one would like to be
    const k = p.kind, a = p.way + (visiting ? f.k * .3 : 0) + Math.sin(t * .13 + f.a) * .5
    if (visiting) { const off = Math.sin(a * .8) * 1.9, r = 2.5 + .5 * f.long + .22 * f.k; return out.copy(L).addScaledVector(view.B, Math.cos(off) * r).addScaledVector(view.R, Math.sin(off) * r).addScaledVector(view.U, -.4 + Math.sin(a * .7 + f.b) * 1.3) }
    e1.set(p.axis.y, -p.axis.x, 0).normalize(); e2.crossVectors(p.axis, e1)
    if (p.world) { const w = p.world, u = a * .5 + f.k * .16 / Math.max(1, w.r * .3), lift = w.r + .5 + f.long * .6 + .5 * Math.sin(t * .2 + f.b) + .3 * (f.k % 3), sway = .35 * Math.sin(u * 2.3 + f.b) + ((f.k * 7) % 5 - 2) * .35 / w.r
      side.copy(e1).multiplyScalar(Math.cos(u)).addScaledVector(e2, Math.sin(u)).addScaledVector(p.axis, sway).normalize(); return out.set(w.x, w.y, w.z).addScaledVector(side, lift) }
    const R = k.roam * (.55 + .06 * p.fish.length) * (p.huge > 1 ? 2.6 : 1); let u = a, r = R, h = Math.sin(t * .21 + f.b) * .4
    if (p.style === "file") { u = a + f.k * f.long * 1.5 / R; r = R * (1 + .35 * Math.sin(u * 2)); h = Math.sin(u * 3) * R * .3 }
    else if (p.style === "ring") u = a + f.k * 6.283 / p.fish.length
    else if (p.style === "cloud") { r = R * .55; out.set(Math.sin(f.a * 5), Math.sin(f.b * 7), Math.sin(f.a * 9 + f.b)).multiplyScalar(.35 * f.long * Math.cbrt(p.fish.length) * 2.2); return out.add(p.home).addScaledVector(e1, Math.cos(p.way * .7) * R).addScaledVector(e2, Math.sin(p.way * .7) * R) }
    else { u = a + f.k * .8; h = (f.k - p.fish.length / 2) * f.long * .8; r = R * (.7 + .06 * f.k) }
    return out.copy(p.home).addScaledVector(e1, Math.cos(u) * r).addScaledVector(e2, Math.sin(u) * r).addScaledVector(p.axis, h)
  }
  const carry = carrier(THREE); let beats = 0, beatAt = -99, weight = 0, snare = -99, calm = 1
  const listen = (t, m) => {
    if (m.beat && t - beatAt >= .22) { beatAt = t; beats++ } if (m.hitSnare > .4 && t - snare >= .2) snare = t
    weight = ctx.reduced ? 0 : clamp(((water.loud ?? m.level ?? 0) - .15) / .3) * (1 - clamp((t - beatAt - 1.2) / 1.5)) || 0; calm = .65 + .35 * clamp((m.level ?? 1) * 2) || 1 }
  const stroke = (f, p, t, dt, advance) => { // the small answer every kick or every second one, the great every fourth
    const at = down[p.kind.name]; if (!at) { const hit = ctx.reduced ? 0 : Math.exp(-Math.max(0, t - snare - .05 * f.k) * 5) * (t >= snare + .05 * f.k); f.start += (hit - f.start) * Math.min(1, dt * 16); f.phase += advance * calm; return }
    const cycle = p.kind.name === "bone" ? Math.PI : 6.283185, x = (f.phase - at) / cycle + .5, u = x - Math.floor(x) // 0 wings up, half: down
    if (f.beats !== beats) { f.beats = beats; if (u > .8 || u < .12) f.goes = true } if (f.goes && u > .45 && u < .7) f.goes = false
    const pace = f.goes ? (p.huge > 1 ? BEAT : Math.max(BEAT, 13 * dt / Math.max(advance, 1e-4))) : u > .75 ? Math.max(HOLD, LIFT * (1 - (u - .75) / .18)) : u < .12 ? HOLD : LIFT
    f.quick += (calm + weight * (pace - calm) - f.quick) * Math.min(1, dt * (f.goes ? 20 : 14)); f.phase += advance * f.quick
    f.surge += ((f.goes ? weight : 0) - f.surge) * Math.min(1, dt * (f.goes ? 11 : 4)) } // the stroke carries it on
  return {
    object, parties, kinds, more: [],
    step({t, dt, lead, camera, life, music: m, n}, view) {
      const L = lead.position, C = camera.position, move = carry(L, camera); listen(t, m)
      if (move) for (const p of parties) if (p.awake !== null) { p.world = p.hide = null; p.home.applyMatrix4(move); for (const f of p.fish) { f.pos.applyMatrix4(move); f.vel.transformDirection(move).multiplyScalar(.3); f.dir.transformDirection(move); f.dir.y = clamp(f.dir.y, -.8, .8); f.dir.normalize(); f.veer = 0 } }
      course.lerp(lead.velocity, dt * .5); if (n < 2) course.copy(lead.velocity); const pace = course.length(), heading = pace > .05
      if (heading) course.divideScalar(pace)
      for (const p of parties) {
        const first = p.awake === null, k = p.kind; let lost = false
        if (first) { settle(p, L, 4 + 20 * ((p.slot * 7.3) % 1)); p.awake = p.on; if (p.on) call(p, L, view) } else if (p.awake !== p.on) { if (p.on) call(p, L, view); p.awake = !p.awake; p.away.copy(p.home).sub(L).normalize() }
        if (p.world) p.home.set(p.world.x, p.world.y, p.world.z)
        if (p.on && p.spot) { const nigh = 1 - .5 * (p.creep ?? 0) + (p.scare > 0 && !p.hide ? .7 : 0); want.copy(L).addScaledVector(view.R, p.spot[0] * view.wide * nigh).addScaledVector(view.U, p.spot[1]).addScaledVector(view.B, p.spot[2] * nigh); p.home.addScaledVector(lead.velocity, dt * .9).addScaledVector(want.sub(p.home).clampLength(0, 9), dt * .16); if (water.clear) { const c = water.clear(p.home.x, p.home.y, p.home.z), room = 1.6 + p.huge; if (c < room) { const e = .8; side.set(water.clear(p.home.x + e, p.home.y, p.home.z) - c, water.clear(p.home.x, p.home.y + e, p.home.z) - c, water.clear(p.home.x, p.home.y, p.home.z + e) - c); if (side.lengthSq() > 1e-6) p.home.addScaledVector(side.normalize(), (room - c) * dt * 1.5) } } }
        const far = p.home.distanceTo(L) - (p.world ? p.world.r : 0)
        if (far > OUT + 4) { settle(p, L, OUT); lost = true }
        p.rest -= dt; p.visit -= dt
        // swum at: the lead's own way points here
        side.copy(p.home).sub(L); const swumAt = heading && pace > .4 && far < 15 && side.dot(course) > far * .85
        if (p.temper === "bold" && p.huge === 1) { // one of them comes to look it in the face, then swims along, then goes back to the others
          if (p.guest < 0 && p.awake && far < 18 && !parties.some(o => o.guest >= 0) && (p.rest <= 0 || (swumAt && p.rest < 9))) { p.guest = Math.floor(random() * p.fish.length); p.stay = 0; p.hand = side.dot(view.R) < 0 ? -1 : 1 }
          if (p.guest >= 0) { const g = p.fish[p.guest]; p.stay += g.pos.distanceTo(L) < 4.4 + g.long || p.stay > 0 ? dt : 0; if (p.stay > 14 || !p.awake) { p.guest = -1; p.rest = 9 + random() * 9 } } }
        if (p.temper === "shy" && p.huge === 1 && p.awake) { // it creeps nearer, then one start is enough for all of them
          p.scare = Math.max(0, p.scare - dt); if (p.spot && p.scare <= 0) { p.creep = Math.min(1, (p.creep ?? 0) + dt / 11) } let near = 99; for (const f of p.fish) if (!f.gone) near = Math.min(near, f.pos.distanceTo(L))
          if (p.scare < 3 && (near < 5.2 || (swumAt && near < 8))) { p.scare = 8 + random() * 3; p.creep = 0; p.hide = null; p.fright = t; const c = water.places ? water.places(L.x + (p.home.x - L.x) * .6, L.y + (p.home.y - L.y) * .6, L.z + (p.home.z - L.z) * .6, 20, spare) : 0, m = typeof c === "number" ? c : spare.length
            for (let i = 0; i < m; i++) if (spare[i].radius > 1.2 && spare[i].radius < 16) { p.hide = {x: spare[i].x, y: spare[i].y, z: spare[i].z, r: spare[i].radius}; break } } }
        if (p.rest <= 0 && p.awake && p.huge === 1 && far < 14 && p.temper === "mate") { p.visit = 9 + random() * 8; p.rest = p.visit + 14 + random() * 14 }
        const visiting = p.visit > 0 && p.awake; p.way += dt * p.spin * (k.speed + .4) * (p.world ? 1.1 / Math.max(1, p.world.r * .5) : visiting ? .32 : .26) / Math.sqrt(p.huge)
        const top0 = k.speed * (p.huge > 1 ? 1.5 : 1)
        for (const f of p.fish) {
          if (p.awake || p.world) seat(p, f, t, visiting, L, view, want); else want.copy(L).addScaledVector(p.away, OUT + 8).addScaledVector(p.axis, f.k * f.long * .7)
          if (p.world && !p.awake) want.lerp(p.home, .28) // it slips in among the growth and sleeps there
          if (first) p.away.copy(p.home).sub(L).normalize()
          f.gone = !p.awake && (f.gone || first || (p.world ? f.pos.distanceTo(p.home) < p.world.r * .9 : f.pos.distanceTo(L) > OUT - 4)) // out in the haze it waits, unseen, for the sea to wake
          if (f.gone) { if (!p.world) f.pos.copy(L).addScaledVector(p.away, OUT).addScaledVector(p.axis, f.k * f.long * .7); else f.pos.copy(p.home); f.vel.set(0, 0, 0); f.dir.copy(p.away).negate(); if (f.dir.y > .8) f.dir.y = .8; f.dir.normalize(); continue }
          if (first || lost) { f.pos.copy(want); anywhere(f.dir); f.dir.y *= .3; f.dir.normalize(); f.vel.copy(f.dir).multiplyScalar(.2) }
          const guest = p.guest === f.k && !f.gone, shut = p.scare > 1.2 && t - p.fright > f.k * .13; let look = 0, still = false
          if (guest) { const face = p.stay < 4.2, a = p.stay * .8; look = face ? 1 : 0 // before its face, then at its side
            want.copy(L).addScaledVector(view.R, p.hand * ((face ? 2.3 : 2.5) + f.long * .55)).addScaledVector(course, face ? 1.5 : .2 + .7 * Math.sin(a)).addScaledVector(view.U, face ? .3 : .5 + .5 * Math.sin(a * 1.3)) }
          if (p.scare > 0 && p.hide && t - p.fright > f.k * .13) { const h = p.hide, peek = p.scare < 3.5 ? .25 : .95; still = true; e2.set(h.x - L.x, h.y - L.y, h.z - L.z).normalize(); side.set(f.pos.x - h.x, f.pos.y - h.y, f.pos.z - h.z); side.addScaledVector(e2, -side.dot(e2)); if (side.lengthSq() < .01) side.copy(view.R); side.normalize() // round to the far side, and later one eye past the edge
            want.set(h.x, h.y, h.z).addScaledVector(e2, peek * (h.r + .8)).addScaledVector(side, (1.15 - .55 * peek) * (h.r + .7 + .3 * f.k)) }
          f.fold += ((shut ? 1 : 0) - f.fold) * dt * (shut ? 7 : .9); f.eye += (look - f.eye) * dt * 1.8
          to.copy(want).sub(f.pos); const gap = to.length(), top = top0 * (guest ? 5 : p.scare > 5 ? 7 : visiting ? 2.6 : p.awake ? 1.5 + m.release * .6 : 3) * (gap > 5 ? Math.min(6, 1 + gap * .25) : 1), sp = Math.min(top, gap * .9)
          to.multiplyScalar(sp / Math.max(gap, 1e-3)); if (p.awake && !still) to.addScaledVector(lead.velocity, visiting || guest ? 1 : .9)
          if (view.whale?.out) { const w = view.whale; side.copy(f.pos).sub(w.pos); const along = Math.max(-11, Math.min(11, side.dot(w.dir))); side.addScaledVector(w.dir, -along); const d = side.length(), room = 4.2 + f.long * .6; if (d < room) to.addScaledVector(side, (room - d) / Math.max(d, .2) * 1.3) } // room for the whale
          for (const o of p.fish) if (o !== f) { side.copy(f.pos).sub(o.pos); const d = side.length(), near = (f.long + o.long) * .62; if (d < near) to.addScaledVector(side, (near - d) / near / Math.max(d, .05) * .6) }
          const keep = 2.1 + (p.temper === "wary" ? 2 : 0) + f.long * (p.huge > 1 ? 1.1 : .2); side.copy(f.pos).sub(L); let d = side.length(); if (d < keep) to.addScaledVector(side, (keep - d) / Math.max(d, .1) * 1.4) // never brush the lead
          want.copy(C).sub(L); const len = want.length(); want.divideScalar(len); const al = side.dot(want) // or cover it, or meet the lens
          if (al > 0 && al < len + 2) { side.addScaledVector(want, -al); d = side.length(); const tube = keep - .4; if (d < tube) to.addScaledVector(side, (tube - d) / Math.max(d, .1) * 1.6) }
          else if (al < 0 && al > -14 && !guest && !visiting) { side.addScaledVector(want, -al); d = side.length(); const room = 2 + f.long * .7; if (d < room) to.addScaledVector(side, (room - d) / Math.max(d, .1) * 1.2) } // nor stand right behind it: the lead keeps a clear outline
          f.vel.lerp(to, dt * (p.huge > 1 ? .7 : 1.7)); f.pos.addScaledVector(f.vel, dt)
          const v = f.vel.length(), drive = Math.min(1.6, .3 + v / (k.speed * 1.6)); f.drive += (drive - f.drive) * dt * 2; stroke(f, p, t, dt, dt * (1 - .85 * f.fold) * k.rate / Math.sqrt(p.huge) * (.55 + .75 * f.drive)); f.pos.addScaledVector(f.dir, f.surge * Math.min(2.4, 1.3 * f.long) * dt)
          old.copy(f.dir); if (v > .03) { want.copy(f.vel).divideScalar(v); if (k.speed < .4 && !p.world) want.y *= .5; if (f.eye > .01) { e1.copy(L).sub(f.pos).normalize(); want.lerp(e1, f.eye) } steer(f, want, (p.huge > 1 ? .8 : 1.9) * Math.min(1, v / k.speed + .25), dt) }
          side.crossVectors(f.dir, up).normalize(); const yaw = old.sub(f.dir).dot(side) / -dt; f.turn += (Math.max(-1.1, Math.min(1.1, yaw * .85)) - f.turn) * dt * 3
          let roll = 0; if (p.world && !visiting) { want.set(f.pos.x - p.world.x, f.pos.y - p.world.y, f.pos.z - p.world.z); e1.crossVectors(side, f.dir); roll = Math.atan2(want.dot(side), want.dot(e1)) } // its down is the middle of its world
          let turnTo = roll - f.lean; turnTo -= Math.round(turnTo / 6.2832) * 6.2832; f.lean += turnTo * Math.min(1, first || lost ? 1 : dt * 1.6); f.bank = f.lean + f.turn * .4
        }
      }
    },
    draw({camera}) {
      look(ctx, camera)
      for (const {name, fish, drawn, long} of kinds) {
        drawn.begin(); for (const f of fish) if (!f.gone) drawn.put(f, f.pos.x, f.pos.y, f.pos.z, f.size, f.long, f.long * 1.3 + 1, f.dir.x, f.dir.y, f.dir.z, f.bank, f.phase, name === "petal" ? Math.max(f.fold, .7 * f.start) : f.drive, f.turn, f.seed)
        for (const list of this.more) for (const f of list) if (f.kind === name && f.show > 0) { const l = f.size * long; drawn.put(f, f.pos.x, f.pos.y, f.pos.z, f.size * f.show, l * f.show, l * 1.3 + 1, f.dir.x, f.dir.y, f.dir.z, f.bank, f.stroke ?? f.phase, name === "petal" ? 0 : f.drive, f.turn, f.seed) } drawn.end() }
    },
    dispose() { for (const k of kinds) k.drawn.dispose() },
  }
}
