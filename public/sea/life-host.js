// The host: the many. Invented swimmers of every size out to where the haze takes them, each on its own way through the world, in small
// companies. They come and go only at the far edge, where they are too small to be seen to come. With water.burst they stream in and
// sweep round the lead in one wide turn; when the song sinks they thin out. They never come near: that is for the parties.
import * as THREE from "/vendor/three-160.module.js"

const EDGE = 50, FADE = 13, KINDS = ["moth", "silk", "plume", "moth", "moth", "silk", "bone", "plume"]
export const hostSize = q => Math.round(96 * (.4 + .6 * q.amount))
export const spare = q => { const n = {}; for (let i = 0; i < hostSize(q); i++) { const k = KINDS[Math.floor(i / 4) % KINDS.length]; n[k] = (n[k] ?? 0) + 1 } return n }
export function createHost(ctx, dreams) {
  const {random, water, quality: q} = ctx, V3 = () => new THREE.Vector3(), between = (a, b) => a + (b - a) * random(), N = hostSize(q), list = [], flocks = []
  for (let i = 0; i < N; i++) { const g = Math.floor(i / 4), kind = KINDS[g % KINDS.length], one = i % 4
    if (!one) flocks.push({dir: V3(), a: random() * 6.28, b: random() * 6.28, tone: Math.floor(random() * 6), big: g % 4 === 1 ? between(2.8, 4.4) : between(.7, 1.7)})
    const f = flocks[g], long = f.big * between(.7, 1.2) * (one && f.big > 2 ? .4 : 1); list.push({kind, flock: f, one, size: long / dreams[kind].long, long, seed: (f.tone + .1 + .8 * random()) / 6, at: ((g * 7) % (N / 4) + one * .2) / (N / 4), pos: V3(), vel: V3(), dir: new THREE.Vector3(1, 0, 0), off: V3(), show: 0, here: true, bank: 0, phase: random() * 60, drive: .5, turn: 0, rate: dreams[kind].rate / Math.sqrt(Math.max(.6, long)), a: random() * 6.28}) }
  const to = V3(), side = V3(), old = V3(), up = new THREE.Vector3(0, 1, 0), sight = V3(), course = V3()
  // a place r metres off, mostly on the side we look and go to
  const place = (f, L, view, r) => { const wide = random() < .8 ? 1 : 3, x = between(-1, 1) * wide * (.35 + .65 * view.wide), y = between(-.62, .62) * wide; return to.copy(view.B).addScaledVector(view.R, x).addScaledVector(view.U, y).normalize().multiplyScalar(r) }
  let begun = false
  return {
    list, want: .5, part: 1, room: 0,
    step({t, dt, lead, camera, n}, view) {
      const L = lead.position, b = water.burst ?? 0, speed = lead.velocity.length(); sight.copy(camera.position).sub(L); const len = sight.length(); sight.divideScalar(Math.max(len, .1)); course.copy(lead.velocity)
      if (!begun) { begun = true; let at = V3(); for (const f of list) { if (!f.one) at = place(f, L, view, between(15, 40)).clone(); f.off.set(between(-1, 1), between(-1, 1), between(-1, 1)).multiplyScalar(f.one ? 2.2 + f.long : 0); f.pos.copy(L).add(at).add(f.off); f.here = f.at < this.want } }
      for (const g of flocks) { const a = g.a + .5 * Math.sin(t * .07 + g.b) + t * .02; g.dir.set(Math.cos(a), .35 * Math.sin(t * .09 + g.b), Math.sin(a)).normalize() }
      list.forEach((f, i) => {
        side.copy(f.pos).sub(L); let d = side.length()
        if (d > EDGE) { f.here = f.at < this.want; const g = f.one ? list[i - f.one] : f, r = f.one && g.pos.distanceTo(L) > EDGE - 6 && g.here ? null : EDGE - .5 // a company comes back together
          if (r === null) f.pos.copy(g.pos).add(f.off); else f.pos.copy(L).add(place(f, L, view, EDGE - .5)); f.dir.copy(L).sub(f.pos).normalize(); f.vel.copy(f.dir).multiplyScalar(1 + 9 * b); side.copy(f.pos).sub(L); d = side.length() }
        const radial = side.divideScalar(Math.max(d, .1)), base = (.5 + .35 * Math.sqrt(f.long)) * (1 + .5 * b)
        to.copy(f.flock.dir).multiplyScalar(base); to.x += .3 * Math.sin(t * .4 + f.a); to.y += .25 * Math.sin(t * .33 + f.a * 2)
        // in the burst: in from the edge, then round the lead in a wide turn
        const near = 13 + 7 * f.at + 3 * f.long, inward = Math.min(1, Math.max(-1, (d - near) / 12)), sweep = b * b * this.part
        if (sweep > .01) { old.crossVectors(radial, view.U).normalize(); to.addScaledVector(radial, -inward * (d > 28 ? 11 : 5) * sweep).addScaledVector(old, 3.4 * sweep).addScaledVector(lead.velocity, .55 * sweep) }
        if (f.here && f.at > this.want + .06) f.here = false; else if (!f.here && f.at < this.want - .04) f.here = true
        if (!f.here) to.addScaledVector(radial, 6) // thinned out: away into the distance
        else if (speed > 2.5 && radial.dot(course) < -.3 * speed) to.addScaledVector(radial, 2) // left behind, sooner met again ahead
        if (f.one && f.here) { const g = list[i - f.one]; old.copy(g.pos).add(f.off).sub(f.pos).clampLength(0, 8); to.addScaledVector(old, .22) }
        const keep = 9.5 + 1.6 * f.long + Math.max(this.room, 22 * (1 - this.part)); if (d < keep) to.addScaledVector(radial, Math.min(8, (keep - d) * 1.1)) // not cast: out to the far distance
        // never across the lead, never into the lens
        old.copy(f.pos).sub(L); const al = old.dot(sight); if (al > 0 && al < len + 9) { old.addScaledVector(sight, -al); const e = old.length(), room = 4.5 + f.long * 1.2; if (e < room) to.addScaledVector(old, (room - e) / Math.max(e, .1) * 2.4) }
        if (water.clear && (n + i) % 10 === 0) { const c = water.clear(f.pos.x, f.pos.y, f.pos.z), room = .8 + f.long * .7, s = .8; f.push = 0; if (c < room && d < 40) { f.push = Math.min(4, room - c); (f.wall ??= V3()).set(water.clear(f.pos.x + s, f.pos.y, f.pos.z) - c, water.clear(f.pos.x, f.pos.y + s, f.pos.z) - c, water.clear(f.pos.x, f.pos.y, f.pos.z + s) - c); if (f.wall.lengthSq() > 1e-6) f.wall.normalize() } }
        if (f.push) to.addScaledVector(f.wall, f.push * 1.5)
        f.vel.lerp(to, Math.min(1, dt * 1.3)); f.pos.addScaledVector(f.vel, dt); const v = f.vel.length(); f.drive += (Math.min(1.5, .35 + v * .16) - f.drive) * dt * 2; f.phase += dt * f.rate * (.6 + .7 * f.drive)
        old.copy(f.dir); if (v > .05) { to.copy(f.vel).divideScalar(v); to.y = Math.max(-.8, Math.min(.8, to.y)); f.dir.lerp(to, Math.min(1, dt * 1.6)).normalize() } side.crossVectors(f.dir, up).normalize(); const yaw = old.sub(f.dir).dot(side) / -dt; f.turn += (Math.max(-1, Math.min(1, yaw * .8)) - f.turn) * dt * 2.5; f.bank = f.turn * .5
        const x = Math.min(1, Math.max(0, (EDGE - f.pos.distanceTo(L)) / FADE)); f.show = x * x * (3 - 2 * x)
      })
    },
  }
}
