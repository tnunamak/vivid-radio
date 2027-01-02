// The host: the many. Invented swimmers of every size out to where the haze takes them, each on its own way through the world, in small
// companies. They come and go only at the far edge, where they are too small to be seen to come. With water.burst they stream in and
// sweep round the lead in one wide turn; when the song sinks they thin out. They never come near: that is for the parties.
// THE COMPANY: some of them, of every kind in turn, stay with the picture for as long as the song is loud (water.loud). Each crosses it on a way of
// its own at the distance where it stands 5 to 11 % of the picture high, goes round the lead, turns outside the frame and comes back. In a hush
// they wait just outside the frame, but for two far small ones, so that half a second is enough to be there.
import * as THREE from "/vendor/three-160.module.js"
import {steer} from "./life-reef.js"

const EDGE = 50, FADE = 13, KINDS = ["moth", "silk", "plume", "moth", "moth", "silk", "bone", "plume"]
export const hostSize = q => Math.round(96 * (.4 + .6 * q.amount))
export const spare = q => { const n = {}; for (let i = 0; i < hostSize(q); i++) { const k = KINDS[Math.floor(i / 4) % KINDS.length]; n[k] = (n[k] ?? 0) + 1 } return n }
// Where the strong stroke ends, in radians. The bone's little fins answer twice as often as its spine.
const down = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1}, TAU = 2 * Math.PI
const WAITS = .15, LIVELY = 1.6, QUICK = 4 // how fast a stroke runs, against its quiet pace: at the top until a beat comes, on the way up, and down with the beat
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function createHost(ctx, dreams) {
  const {random, water, quality: q} = ctx, V3 = () => new THREE.Vector3(), between = (a, b) => a + (b - a) * random(), N = hostSize(q), list = [], flocks = []
  for (let i = 0; i < N; i++) { const g = Math.floor(i / 4), kind = KINDS[g % KINDS.length], one = i % 4
    if (!one) flocks.push({dir: V3(), a: random() * 6.28, b: random() * 6.28, tone: Math.floor(random() * 6), big: g % 4 === 1 ? between(2.8, 4.4) : between(.7, 1.7)})
    const f = flocks[g], long = f.big * between(.7, 1.2) * (one && f.big > 2 ? .4 : 1); list.push({kind, flock: f, one, size: long / dreams[kind].long, long, seed: (f.tone + .1 + .8 * random()) / 6, at: ((g * 7) % (N / 4) + one * .2) / (N / 4), pos: V3(), vel: V3(), dir: new THREE.Vector3(1, 0, 0), off: V3(), show: 0, here: true, bank: 0, phase: random() * 60, drive: .5, turn: 0, rate: dreams[kind].rate / Math.sqrt(Math.max(.6, long)), a: random() * 6.28}) }
  const to = V3(), side = V3(), old = V3(), up = new THREE.Vector3(0, 1, 0), sight = V3(), course = V3()
  // a place r metres off, mostly on the side we look and go to
  const place = (f, L, view, r) => { const wide = random() < .8 ? 1 : 3, x = between(-1, 1) * wide * (.35 + .65 * view.wide), y = between(-.62, .62) * wide; return to.copy(view.B).addScaledVector(view.R, x).addScaledVector(view.U, y).normalize().multiplyScalar(r) }
  let begun = false
  const COMPANY = [], byKind = ["moth", "silk", "plume", "bone"].map(k => list.filter(f => f.kind === k && f.long > .6 && f.long < 3.2)); for (let i = 0; COMPANY.length < 14 && i < 40; i++) { const f = byKind[i % 4][Math.floor(i / 4) * 5 % Math.max(1, byKind[i % 4].length)]; if (f && !COMPANY.includes(f)) COMPANY.push(f) }
  COMPANY.forEach((f, i) => { f.stroke = f.phase; f.star = {i, x: between(-1, 1), y: (i % 2 ? 1 : -1) * between(.12, .74), way: i % 4 < 2 ? 1 : -1, pace: between(.15, .27), share: between(.055, .105), close: 1, pull: 0, glide: 0, last: V3(), dash: 0, rate: 1, beats: 0, late: -1, goes: false, echo: i % 4 === 2 ? .12 : 0} })
  const R = V3(), U = V3(), B = V3(), eye = V3(), pull = V3(), go = V3(); let lx = 0, ly = 0, lr = .3, tan = .47, wideness = 1.78, seen = false, active = 0
  // The drums of a song do not come evenly, so no clock is guessed: whoever has its wings up holds them there, and beats them down with
  // the next one. By their size some are ready for every second beat and some for every fourth, and a few answer a little later.
  let lastBeat = -99, beats = 0, weight = 0
  function listen(t, music, loud) {
    if (music?.beat && t - lastBeat >= .22) { lastBeat = t; beats++ }
    weight = clamp((loud - .3) / .35) * (1 - clamp((t - lastBeat - 1.2) / 1.5)) || 0 // what is no number would stay in the stroke for good
  }
  function stroke(f, dt, advance) {
    const s = f.star, cycle = f.kind === "bone" ? Math.PI : TAU, x = (f.stroke - down[f.kind]) / cycle + .5, u = x - Math.floor(x) // 0 wings up, half: down
    if (s.beats !== beats) { s.beats = beats; s.late = s.echo }
    if (s.late >= 0 && (s.late -= dt) < 0 && (u > .75 || u < .1)) s.goes = true
    if (s.goes && u > .45 && u < .75) s.goes = false
    const want = 1 + weight * ((s.goes ? QUICK : u > .85 ? Math.max(WAITS, LIVELY * (1 - (u - .85) / .1)) : u < .1 ? WAITS : LIVELY) - 1)
    s.rate += (want - s.rate) * Math.min(1, dt * (s.goes ? 40 : 9)); f.stroke += advance * s.rate
  }
  // where a member of the company should be now
  function seat(f, dt, n, loud) {
    const s = f.star, on = s.i < active, far = s.far = (s.far ?? 1) + ((loud < .3 && on ? 2.1 : 1) - (s.far ?? 1)) * Math.min(1, dt * 2.5)
    if (on) { s.dash = Math.max(0, s.dash - dt * 1.9); s.x += s.way * (s.pace + s.dash) * dt; if (Math.abs(s.x) > 1.12 && Math.sign(s.x) === s.way) { s.way = -s.way; s.y = (random() < .5 ? 1 : -1) * between(.12, .74); s.share = between(.055, .105) } }
    else { const out = (s.x < 0 ? -1 : 1) * 1.14; s.x += Math.max(-.5 * dt, Math.min(.5 * dt, out - s.x)); s.way = -Math.sign(out); s.dash = 1.05 + .5 * f.at } // called, it darts in and settles to its own pace
    const depth = Math.max(f.long / (2 * tan * .118), f.long / (2 * tan * s.share) * s.close) * far; let y = s.y + .07 * Math.sin(f.phase * .31 + f.a)
    const dx = (s.x - lx) * wideness; if (Math.abs(dx) < lr * 1.5) { const h = lr * 1.25 * Math.sqrt(1 - (dx / (lr * 1.5)) ** 2), up = s.y >= ly ? 1 : -1; if ((y - ly) * up < h) y = ly + up * h } // over or under the lead
    if (water.clear && (n + s.i) % 12 === 0) { let open = 9; for (const k of [.35, .55, .75, .9, 1]) { const d = depth * k; pull.copy(eye).addScaledVector(B, d).addScaledVector(R, s.x * d * tan * wideness).addScaledVector(U, y * d * tan); open = Math.min(open, water.clear(pull.x, pull.y, pull.z)) } const need = .5 + f.long * .5; s.pull = open < need ? -.65 : open > need * 1.5 ? .1 : 0 } // before what is solid, not behind it
    s.glide += (s.pull - s.glide) * Math.min(1, dt * 4); s.close = Math.min(1, Math.max(.4, s.close * (1 + s.glide * dt))) // it comes nearer in one glide: in steps, and back again, it would shake on the spot
    return pull.copy(eye).addScaledVector(B, depth).addScaledVector(R, s.x * depth * tan * wideness).addScaledVector(U, y * depth * tan)
  }
  return {
    list, want: .5, part: 1, room: 0, led: 0 /* 1 while the pieces of a place lead her there: most of the company waits outside the picture */,
    step({t, dt, lead, camera, n, music}, view) {
      const L = lead.position, b = water.burst ?? 0, speed = lead.velocity.length(); sight.copy(camera.position).sub(L); const len = sight.length(); sight.divideScalar(Math.max(len, .1)); course.copy(lead.velocity)
      const loud = water.loud ?? (b > .3 ? 1 : 0), bold = Math.min(1, Math.max(-1, water.bold ?? 0)); R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion); B.set(0, 0, -1).applyQuaternion(camera.quaternion); eye.copy(camera.position); tan = Math.tan(camera.fov * Math.PI / 360); wideness = camera.aspect
      if (!ctx.reduced) listen(t, music, loud)
      old.copy(L).sub(eye); { const z = Math.max(1, old.dot(B)); lx = old.dot(R) / (z * tan * wideness); ly = old.dot(U) / (z * tan); lr = Math.min(.6, Math.max(.26, 1.5 / (z * tan))) }
      active = loud > .3 && this.part >= .22 ? Math.max(2, Math.round((9.5 + 3.5 * bold) * Math.min(1, .35 + loud) * (1 - .65 * this.led))) : 2; this.company = COMPANY
      if (!seen) { seen = true; for (const f of COMPANY) { if (f.star.i >= active) f.star.x = (f.star.x < 0 ? -1 : 1) * 1.14 } }
      if (!begun) { begun = true; let at = V3(); for (const f of list) { if (!f.one) at = place(f, L, view, f.at < this.want ? between(26, 44) : EDGE - .5).clone(); f.off.set(between(-1, 1), between(-1, 1), between(-1, 1)).multiplyScalar(f.one ? 2.2 + f.long : 0); f.pos.copy(L).add(at).add(f.off); f.here = f.at < this.want } for (const f of COMPANY) f.star.last.copy(f.pos.copy(seat(f, 0, 1, loud))) }
      for (const g of flocks) { const a = g.a + .5 * Math.sin(t * .07 + g.b) + t * .02; g.dir.set(Math.cos(a), .35 * Math.sin(t * .09 + g.b), Math.sin(a)).normalize() }
      list.forEach((f, i) => {
        side.copy(f.pos).sub(L); let d = side.length()
        if (d > EDGE && !f.star) { f.here = f.at < this.want; const g = f.one ? list[i - f.one] : f, r = f.one && g.pos.distanceTo(L) > EDGE - 6 && g.here ? null : EDGE - .5 // a company comes back together
          if (r === null) f.pos.copy(g.pos).add(f.off); else f.pos.copy(L).add(place(f, L, view, EDGE - .5)); f.grown = f.veer = 0; f.dir.copy(L).sub(f.pos).normalize(); f.vel.copy(f.dir).multiplyScalar(1 + 9 * b); side.copy(f.pos).sub(L); d = side.length() }
        const radial = side.divideScalar(Math.max(d, .1)), base = (.5 + .35 * Math.sqrt(f.long)) * (1 + .5 * b)
        to.copy(f.flock.dir).multiplyScalar(base); to.x += .3 * Math.sin(t * .4 + f.a); to.y += .25 * Math.sin(t * .33 + f.a * 2)
        // in the burst: in from the edge, then round the lead in a wide turn
        const near = 33 + 8 * f.at + 3 * f.long, inward = Math.min(1, Math.max(-1, (d - near) / 12)), sweep = b * b * this.part
        if (sweep > .01) { old.crossVectors(radial, view.U).normalize(); to.addScaledVector(radial, -inward * (d > 28 ? 11 : 5) * sweep).addScaledVector(old, 3.4 * sweep).addScaledVector(lead.velocity, .55 * sweep) }
        if (f.star) { f.here = true; to.copy(seat(f, dt, n, loud)); go.copy(to).sub(f.star.last).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 26); f.star.last.copy(to); to.sub(f.pos).multiplyScalar(2.2).clampLength(0, 11).add(go) } // its place moves, and it keeps up with it
        else if (f.here && f.at > this.want + .06) f.here = false; else if (!f.here && f.at < this.want - .04) f.here = true
        if (!f.here) to.addScaledVector(radial, 6) // thinned out: away into the distance
        else if (!f.star && speed > 2.5 && radial.dot(course) < -.3 * speed) to.addScaledVector(radial, 2) // left behind, sooner met again ahead
        if (f.one && f.here && !f.star) { const g = list[i - f.one]; old.copy(g.pos).add(f.off).sub(f.pos).clampLength(0, 8); to.addScaledVector(old, .22) }
        const keep = 9.5 + 1.6 * f.long + Math.max(this.room, 22 * (1 - this.part)); if (d < (f.star ? 3.5 + f.long : keep)) to.addScaledVector(radial, Math.min(8, ((f.star ? 3.5 + f.long : keep) - d) * 1.1)) // not cast: out to the far distance
        // never across the lead, never into the lens
        old.copy(f.pos).sub(L); const al = old.dot(sight); if (al > 0 && al < len + 9) { old.addScaledVector(sight, -al); const e = old.length(), room = 4.5 + f.long * 1.2; if (e < room) to.addScaledVector(old, (room - e) / Math.max(e, .1) * 2.4) }
        // A distant swimmer ignores walls. Looking one up there can build a whole list of distant worlds for nothing.
        if (water.clear && (n + i) % 10 === 0) { const room = .8 + f.long * .7, s = .8, c = d < 40 ? water.clear(f.pos.x, f.pos.y, f.pos.z) : room; f.push = 0; if (c < room) { f.push = Math.min(4, room - c); (f.wall ??= V3()).set(water.clear(f.pos.x + s, f.pos.y, f.pos.z) - c, water.clear(f.pos.x, f.pos.y + s, f.pos.z) - c, water.clear(f.pos.x, f.pos.y, f.pos.z + s) - c); if (f.wall.lengthSq() > 1e-6) f.wall.normalize() } }
        if (f.wall) to.add((f.shove ??= V3()).lerp(old.copy(f.wall).multiplyScalar((f.push ?? 0) * 1.5), Math.min(1, dt * 5))) // the wall is felt six times a second, the push must not come in six knocks
        f.vel.lerp(to, Math.min(1, dt * (f.star ? 7 : 1.3))); f.pos.addScaledVector(f.vel, dt); const v = f.vel.length(); f.drive += (Math.min(1.5, .35 + v * .16) - f.drive) * dt * 2; const advance = dt * f.rate * (.6 + .7 * f.drive); f.phase += advance
        // Keep the little spatial bob and its seeded turns on their old clock; only the shape of the swimmer answers the beat.
        if (f.star) stroke(f, dt, advance)
        old.copy(f.dir); if (v > .05) steer(f, f.vel, 1.6, dt); side.crossVectors(f.dir, up).normalize(); const yaw = old.sub(f.dir).dot(side) / -dt; f.turn += (Math.max(-1, Math.min(1, yaw * .8)) - f.turn) * dt * 2.5; f.bank = f.turn * .5
        const x = Math.min(1, Math.max(0, (EDGE - f.pos.distanceTo(L)) / FADE)); f.grown = Math.min(1, (f.grown ?? 1) + dt / 1.5); f.show = x * x * (3 - 2 * x) * f.grown // one that joins its company again is nearer than the edge: it grows there
      })
    },
  }
}
