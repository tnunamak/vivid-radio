// Impossible geometry: colossal things that can only exist in passing. They stand in the empty colossal cells the garden leaves.
//   rooms   a form of four dimensions in worn stone. The music turns it through the fourth; its rooms swallow one another. Swim through it.
//   stairs  a stair that climbs for ever and arrives where it began, until we go by.
// Each cell always holds the same thing, so there is only ever one of each to draw: the nearest.
import {createRooms} from "./geometry-rooms.js"
import {createStairs} from "./geometry-stairs.js"
import {createPlane} from "./geometry-plane.js"
import {L} from "./stairs-form.js"

const CELL = 104, RISE = 95.68, SEEN = 150
const mod = (a, n) => ((a % n) + n) % n, hash = (i, j, k, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
// The figure keeps the cells where i and j are multiples of 3 (figure.js); a third of the empty cells stay empty, so that these stay rare.
export const kindOf = (i, j, k, seed = 0) => mod(i + j + k + 1, 3) ? null : [null, "rooms", "stairs"][mod(i - j, 3) && (mod(i - j, 3) + mod(seed, 2)) % 2 + 1]

// A move that starts and ends softly and never swings over. left is what it still has to go.
const spring = w => ({left: 0, v: 0, step(dt) { const e = Math.exp(-w * dt), j = (w * this.left - this.v) * dt, was = this.left; this.left = (was + j) * e; this.v = (this.v + w * j) * e; return was - this.left }})

// The lights of the stair belong to the drums. They rest, and a kick sends them all up by about the gap between two (5.8 m) in a quarter second; the first snare
// after it by a short hop (real snares come six in a second: to answer them all would be never to rest). On the big moment they race once round the middle, easing out. Without drums they drift. Every move is whole treads, so that they rest on a step,
// and only ever upward. Each move is a spring that never swings over: it starts and ends softly, and a second one may join while the first still runs.
const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback
const TREAD = L / 25, ROUND = L * 8, held = x => Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
export function createClimb() {
  const leap = spring(20), race = spring(1.5); let clock = 9, at = 0, kickAt = -9, snareAt = -9, snareWas = 0, releaseWas = 0
  return ({dt, music}) => { dt = finite(dt); clock += dt
    const loud = held(music.level), gentle = .3 + .7 * Math.min(1, loud / .45), kick = held(music.hitKick), snare = held(music.hitSnare), release = held(music.release)
    const big = release > .08 && releaseWas <= .08; releaseWas = release; if (big) race.left += ROUND
    // while they race a kick adds little: faster than half a gap a picture, they would seem to run backwards
    if (big || music.beat && kick > .12 && clock - kickAt >= .43) { kickAt = clock; leap.left += TREAD * Math.round((big ? 12 : 12 * gentle * (.75 + .25 * kick)) * Math.max(0, 1 - race.v / 40)) }
    else if (snare > .35 && snare > snareWas + .1 && snareAt < kickAt && clock - kickAt > .25) { snareAt = clock; leap.left += TREAD * Math.round(3 * gentle * Math.max(0, 1 - race.v / 40)) }
    snareWas = snare; const idle = Math.min(1, Math.max(0, (clock - Math.max(kickAt, snareAt) - 3) / 2))
    return at = (at + leap.step(dt) + race.step(dt) + .25 * idle * dt) % (L * 24) }
}

// The house of four dimensions belongs to the drums too. It rests; a kick turns it a few degrees through the fourth dimension in a quarter second, and it rests again.
// On the big moment it finishes its quarter turn and goes on through one whole turn more: one room swallows the others. Only then, and never backwards.
// at counts quarter turns as the eye sees them. turnBy() eases each one, weakest at its ends, so equal kicks would look unequal: partOf undoes that.
// free: 1 while lead and lens are well outside, 0 when one is among the walls. There it only drifts: what is not free is lost, never owed.
const KICK = 6 / 90, eased = p => p * (.3 + p * (2.1 - 1.4 * p))
const partOf = at => { let a = 0, b = 1; const whole = Math.floor(at); at -= whole; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (eased(m) < at) a = m; else b = m } return whole + (a + b) / 2 }
export function createTurning() {
  const leap = spring(20), great = spring(1.5); let at = 0, clock = 9, kickAt = -9, releaseWas = 0
  return ({dt, music}, drift, free) => { dt = finite(dt); drift = finite(drift); free = finite(free); clock += dt
    const loud = held(music.level), kick = held(music.hitKick), release = held(music.release), big = release > .08 && releaseWas <= .08; releaseWas = release
    if (big || music.beat && kick > .12 && clock - kickAt >= .3) { kickAt = clock; leap.left += KICK * (big ? 1 : (.3 + .7 * Math.min(1, loud / .45)) * (.75 + .25 * kick) * Math.max(0, 1 - great.v / .25)) }
    if (big && free > .5 && great.left < .1) { const to = at + leap.left; great.left = Math.ceil(to) + 1 - to }
    const idle = Math.min(1, Math.max(0, (clock - kickAt - 3) / 2)), was = partOf(at)
    at += (leap.step(dt) + great.step(dt)) * free + drift * dt * Math.max(idle, 1 - free)
    const by = partOf(at) - was; at %= 1; return by }
}

// Turns the direction b (x, y, z) toward the direction to, by `most` radians at most. The lamp may find a new place anywhere, also straight behind: its light then sweeps over and never jumps.
export function swing(b, to, most) {
  const along = Math.min(1, Math.max(-1, b.x * to.x + b.y * to.y + b.z * to.z)), left = Math.acos(along); if (left <= most) { b.x = to.x; b.y = to.y; b.z = to.z; return }
  let x = to.x - b.x * along, y = to.y - b.y * along, z = to.z - b.z * along, l = Math.hypot(x, y, z)
  if (l < 1e-4) { const flat = Math.abs(b.y) < .9; x = flat ? b.z : 0; y = flat ? 0 : b.z; z = flat ? -b.x : -b.y; l = Math.hypot(x, y, z) } // straight behind: any side will do
  const c = Math.cos(most), s = Math.sin(most) / l; x = b.x * c + x * s; y = b.y * c + y * s; z = b.z * c + z * s; l = Math.hypot(x, y, z); b.x = x / l; b.y = y / l; b.z = z / l
}

export function create(ctx) {
  const {THREE, water, seed} = ctx, object = new THREE.Group(), V = THREE.Vector3, up = new V(), to = new V(), side = new V(), goal = new THREE.Quaternion(), basis = new THREE.Matrix4(), WORLD = new V(0, 1, 0)
  const thing = (kind, part) => (object.add(part.object), part.object.visible = false, {kind, part, at: new V(), turn: new THREE.Quaternion(), id: 0, seed: 0, far: 1e9, here: false, seen: false, share: 1, time: 1, goes: false})
  const rooms = thing("rooms", createRooms(ctx)), stairs = thing("stairs", createStairs(ctx)), things = [rooms, stairs]
  // The extra depth draws only help on the near steps. Their colours stand alone.
  if (ctx.prepare) stairs.part.object.traverse(o => {
    if (o.material?.colorWrite === false) ctx.prepare(o, () => stairs.far < 62 ? 8 : Infinity)
  })
  const nearest = (kind, p) => { let best = null, bd = 1e18; const I = Math.round(p.x / CELL), J = Math.round(p.y / RISE), K = Math.round(p.z / CELL)
    for (let j = J - 2; j <= J + 2; j++) for (let i = I - 3; i <= I + 3; i++) for (let k = K - 3; k <= K + 3; k++) { if (kindOf(i, j, k, seed) !== kind) continue; const o = (j & 1) * .5, x = (i + o) * CELL, y = j * RISE, z = (k + o) * CELL, d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2; if (d < bd) { bd = d; best = {i, j, k, x, y, z} } } return best && water.match?.closed(best.x, best.y, best.z) ? null : best }
  // the stair shows its steps to whoever comes: its top leans toward them by the angle at which the trick is clearest
  const lean = (t, eye) => { to.subVectors(eye, t.at).normalize(); side.copy(WORLD).addScaledVector(to, -WORLD.dot(to)); if (side.lengthSq() < .01) side.set(1, 0, 0).addScaledVector(to, -to.x); side.normalize(); up.copy(to).multiplyScalar(.68).addScaledVector(side, .733); side.crossVectors(up, to).normalize(); to.crossVectors(side, up); return goal.setFromRotationMatrix(basis.makeBasis(side, up, to)) }
  // While water is lent to a game (calm.js) a seat changes only out of its picture. Until then the old one stays, but never where the game wants to swim.
  const sees = (t, p) => !!water.match?.sees(p.x, p.y, p.z, t.part.size), empty = t => { if (t.id) { t.id = 0; t.at.set(0, 1e6, 0); t.part.place(0, 1e6, 0, t.turn) } }
  // Both clear the air before them, and with it the dark that all else comes out of. So nothing else hides how they come and go: they unfold, and they fold up.
  // Far off by the distance alone; when another one becomes the nearest, in time; and for another world (night-stage.js) they make way, and come back when the dawn has reached them.
  let dawns = false
  const unfold = (w, her, dt) => { const night = water.night, hidden = night?.state === "inside" || night?.state === "home", dawn = water.uniforms.uDawn?.value ?? 1e4; if (hidden) dawns = true; else if (dawn > 999) dawns = false
    const most = hidden ? 0 : Math.min(1 - held(night?.bare ? 0 : night?.k), held((SEEN - w.far) / 26)), waits = dawns && dawn < w.at.distanceTo(her) - w.part.size
    w.time = hidden ? 0 : w.goes ? Math.max(0, w.time - dt / 1.6) : waits ? w.time : Math.min(1, w.time + dt / 2.8); const k = Math.min(most, w.time), share = k * k * (3 - 2 * k); if (share !== w.share) w.part.show(w.share = share) }
  const seat = (t, eye, cut) => { if (t.id && water.match?.closed(t.at.x, t.at.y, t.at.z)) empty(t)
    const c = nearest(t.kind, eye); if (!c) { if (t.id && !sees(t, t.at)) empty(t); return }
    const id = 2e11 + ((c.i + 500) * 1e6 + (c.j + 500) * 1e3 + c.k + 500) * 2 + (t.kind === "stairs" ? 1 : 0); if (id === t.id || t.id && sees(t, t.at) || sees(t, c)) return
    if (t.id && t.seen && t.share > 0 && !cut) { t.goes = true; return } // nobody sees it go from one picture to the next
    t.goes = false; ball.center.copy(c); ball.radius = t.part.size + 12; t.time = cut || !lens.intersectsSphere(ball) ? 1 : 0; t.id = id; t.seed = hash(c.i, c.j, c.k, seed + 1); t.at.set(c.x, c.y, c.z)
    if (t.kind === "stairs") t.turn.copy(lean(t, eye)); else t.turn.setFromEuler(new THREE.Euler(.35 + t.seed * .5, t.seed * 6.283, .12)); t.part.place(t.at.x, t.at.y, t.at.z, t.turn) }
  const plane = createPlane(ctx), climb = ctx.reduced ? null : createClimb(), turning = ctx.reduced ? null : createTurning(); object.add(plane.object)
  // The one light of the stair is the lamp of the picture (light-place.js). uBeam: the way from the stair to it, and how much it rules; a white world is lit from all sides.
  const beam = (t, own, dt) => { const S = water.sun; if (S) to.set(S.x, S.y, S.z).sub(t.at); else to.copy(water.uniforms.uSun.value); if (!(to.lengthSq() > .01)) return
    swing(own.uBeam.value, to.normalize(), t.lit === t.id ? dt * .5 : Math.PI); t.lit = t.id; own.uBeam.value.w = 1 - .7 * finite(water.medium?.pale) }
  let n = 0, spin = 0, openingRoom; const stood = new V().copy(ctx.camera.position), lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  const survey = (eye, cut) => { for (const t of things) seat(t, eye, cut) }
  survey(stood, true)
  for (const w of things) ctx.expect?.(w.part.object, () => ctx.arrival(w.at, SEEN))

  const clear = water.clear, places = water.places
  water.clear = (x, y, z) => { let d = clear ? clear(x, y, z) : 60; for (const t of things) { const l = Math.hypot(x - t.at.x, y - t.at.y, z - t.at.z) - 32; if (l < d) d = Math.min(d, l > 6 ? l : t.part.clear(x, y, z)) } return d }
  water.standAt = (id, at) => { if (id === stairs.id) stairs.part.stand(at) }
  water.places = (x, y, z, reach, out) => { let count = places ? places(x, y, z, reach, out) ?? out.length : 0
    for (const t of things) { const d = Math.hypot(t.at.x - x, t.at.y - y, t.at.z - z); if (d > reach) continue; const o = out[count] ?? {}; o.id = t.id; o.x = t.at.x; o.y = t.at.y; o.z = t.at.z; o.radius = t.part.size; o.kind = "wonder"; o.seed = t.seed; o.focus = undefined
      let i = count++; for (; i > 0 && Math.hypot(out[i - 1].x - x, out[i - 1].y - y, out[i - 1].z - z) > d; i--) out[i] = out[i - 1]; out[i] = o }
    return count }

  return {
    object,
    step(frame) {
      const {music, camera} = frame, dt = finite(frame.dt), life = finite(frame.life); plane.step(dt === frame.dt ? frame : {...frame, dt})
      const eye = camera.position, cut = stood.distanceTo(eye) > 20 /* the lens was set down in another place */; stood.copy(eye); if (n++ % 30 === 0 || cut) survey(eye, cut)
      stairs.part.build(frame.t < .1 && water.stage?.id === stairs.id); const pulse = finite(water.heart?.pulse, finite(music.hitKick))
      for (const w of things) { w.far = w.at.distanceTo(eye); unfold(w, frame.lead.position, dt); if (w.goes && w.share === 0) seat(w, eye) }
      // how fast the house drifts through the fourth dimension when no drum moves it
      spin += ((.35 + .9 * finite(music.level) + 2.2 * finite(music.release)) - spin) * Math.min(1, dt * .8)
      const drift = finite(water.pulse?.rate, 1) / 46 * spin * (.6 + .8 * life)
      // however it turns, its stone ends 23.4 m from its middle (radius in geometry-rooms.js): who is farther out cannot be touched
      const out = Math.min(1, Math.max(0, (Math.min(rooms.far, rooms.at.distanceTo(frame.lead.position)) - 27) / 6))
      rooms.part.turnBy(turning ? turning(frame, drift, out * out * (3 - 2 * out)) : dt * drift); rooms.part.grow(dt); rooms.part.own.uWake.value = life; rooms.part.own.uPulse.value = pulse
      if (stairs.far > 72 && stairs.far < SEEN) { stairs.turn.rotateTowards(lean(stairs, eye), dt * .05); stairs.part.place(stairs.at.x, stairs.at.y, stairs.at.z, stairs.turn) }
      stairs.part.step({camera: eye, dt, beat: music.beat, life, pulse}); if (climb) stairs.part.own.uClimb.value = climb(frame); beam(stairs, stairs.part.own, dt)
    },
    // Just before the picture, when the camera stands still: draw only what the lens can see, and finely only what is near.
    draw({camera}) {
      camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const w of things) { w.far = w.at.distanceTo(camera.position); ball.center.copy(w.at); ball.radius = w.part.size + 12; w.seen = w.far < SEEN && lens.intersectsSphere(ball); w.part.object.visible = w.share > 0 && (w.seen || !!water.throwsInto?.(ball.center, ball.radius)) }
      openingRoom ??= rooms.seen
      rooms.part.draw(openingRoom); plane.draw()
      rooms.part.far(rooms.far > 40, rooms.seen, lens)
      if (rooms.seen) rooms.part.trim(camera)
      if (stairs.part.object.visible) stairs.part.choose(camera, lens)
    },
    dispose() { plane.dispose(); if (clear) water.clear = clear; if (places) water.places = places; for (const t of things) t.part.dispose() },
  }
}
