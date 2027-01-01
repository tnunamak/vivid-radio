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

// The lights of the stair belong to the drums. They rest, and a kick sends them all up by about the gap between two (5.8 m) in a quarter second; the first snare
// after it by a short hop (real snares come six in a second: to answer them all would be never to rest). On the big moment they race once round the middle, easing out. Without drums they drift. Every move is whole treads, so that they rest on a step,
// and only ever upward. Each move is a spring that never swings over: it starts and ends softly, and a second one may join while the first still runs.
const TREAD = L / 25, ROUND = L * 8, held = x => Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0
export function createClimb() {
  const spring = w => ({left: 0, v: 0, step(dt) { const e = Math.exp(-w * dt), j = (w * this.left - this.v) * dt, was = this.left; this.left = (was + j) * e; this.v = (this.v + w * j) * e; return was - this.left }})
  const leap = spring(20), race = spring(1.5); let clock = 9, at = 0, kickAt = -9, snareAt = -9, snareWas = 0, releaseWas = 0
  return ({dt, music}) => { clock += dt
    const loud = held(music.level), gentle = .3 + .7 * Math.min(1, loud / .45), kick = held(music.hitKick), snare = held(music.hitSnare), release = held(music.release)
    const big = release > .08 && releaseWas <= .08; releaseWas = release; if (big) race.left += ROUND
    // while they race a kick adds little: faster than half a gap a picture, they would seem to run backwards
    if (big || music.beat && kick > .12 && clock - kickAt >= .43) { kickAt = clock; leap.left += TREAD * Math.round((big ? 12 : 12 * gentle * (.75 + .25 * kick)) * Math.max(0, 1 - race.v / 40)) }
    else if (snare > .35 && snare > snareWas + .1 && snareAt < kickAt && clock - kickAt > .25) { snareAt = clock; leap.left += TREAD * Math.round(3 * gentle * Math.max(0, 1 - race.v / 40)) }
    snareWas = snare; const idle = Math.min(1, Math.max(0, (clock - Math.max(kickAt, snareAt) - 3) / 2))
    return at = (at + leap.step(dt) + race.step(dt) + .25 * idle * dt) % (L * 24) }
}

export function create(ctx) {
  const {THREE, water, seed} = ctx, object = new THREE.Group(), V = THREE.Vector3, up = new V(), to = new V(), side = new V(), goal = new THREE.Quaternion(), basis = new THREE.Matrix4(), WORLD = new V(0, 1, 0)
  const thing = (kind, part) => (object.add(part.object), part.object.visible = false, {kind, part, at: new V(), turn: new THREE.Quaternion(), id: 0, seed: 0, far: 1e9, here: false})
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
  const seat = (t, eye) => { if (t.id && water.match?.closed(t.at.x, t.at.y, t.at.z)) empty(t)
    const c = nearest(t.kind, eye); if (!c) { if (t.id && !sees(t, t.at)) empty(t); return }
    const id = 2e11 + ((c.i + 500) * 1e6 + (c.j + 500) * 1e3 + c.k + 500) * 2 + (t.kind === "stairs" ? 1 : 0); if (id === t.id || t.id && sees(t, t.at) || sees(t, c)) return; t.id = id; t.seed = hash(c.i, c.j, c.k, seed + 1); t.at.set(c.x, c.y, c.z)
    if (t.kind === "stairs") t.turn.copy(lean(t, eye)); else t.turn.setFromEuler(new THREE.Euler(.35 + t.seed * .5, t.seed * 6.283, .12)); t.part.place(t.at.x, t.at.y, t.at.z, t.turn) }
  const plane = createPlane(ctx), climb = ctx.reduced ? null : createClimb(); object.add(plane.object)
  let n = 0, spin = 0, openingRoom; const lens = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere()
  const survey = eye => { for (const t of things) seat(t, eye) }
  survey(ctx.camera.position)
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
      const {dt, music, life, camera} = frame; plane.step(frame)
      const eye = camera.position; if (n++ % 30 === 0) survey(eye)
      stairs.part.build(frame.t < .1 && water.stage?.id === stairs.id); const pulse = water.heart?.pulse ?? music.hitKick ?? 0
      for (const w of things) w.far = w.at.distanceTo(eye)
      // the fourth dimension turns slowly always, and lets go on a release
      const safe = (x, d = 0) => Number.isFinite(x) ? x : d, unit = x => Math.max(0, Math.min(1, safe(x))), h = rooms.rhythm ??= {raw: 0, last: frame.t, raised: false, waiting: false, plan: null, kicked: false}, slice = Math.max(0, safe(dt)), wake = unit(life)
      spin += ((.35 + .9 * unit(music.level) + 2.2 * unit(music.release)) - spin) * Math.min(1, slice * .8)
      let d = slice * Math.max(0, safe(water.pulse?.rate, 1)) / 46 * spin * (.6 + .8 * wake)
      const eased = p => p * (.3 + .7 * p * (3 - 2 * p)), visible = r => Math.floor(r) + eased(r - Math.floor(r)), raw = e => { const q = Math.floor(e), f = e - q; if (f < 1e-12) return q; let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (eased(m) < f) a = m; else b = m } return q + (a + b) / 2 }
      const at = visible(h.raw), near = !rooms.id || !(frame.lead?.position?.distanceTo(rooms.at) > rooms.part.size + 10) || !(camera.position.distanceTo(rooms.at) > rooms.part.size + 10), sounding = !!music.beat && unit(music.hitKick) > 0, kick = sounding && !h.kicked, rise = Number.isFinite(music.release) ? music.release > (h.raised ? .02 : .05) : h.raised
      h.kicked = sounding; if (kick) h.last = frame.t; if (rise && !h.raised && !ctx.reduced) h.waiting = true; h.raised = rise
      // The walls keep their old pace beside the swimmer. Only an outside beat can throw the house over.
      if (near || ctx.reduced) { if (h.plan?.release && !ctx.reduced) h.waiting = true; if (ctx.reduced) h.waiting = false; h.plan = null }
      else {
        if (h.waiting) { h.plan = {from: at, to: Math.floor(at + 1e-9) + 1, age: 0, span: .8, release: true}; h.waiting = false }
        else if (kick && !h.plan?.release) h.plan = {from: at, to: Math.max(at, h.plan?.to ?? at) + (2 + 2 * unit(music.hitKick)) / 90, age: 0, span: .25}
        if (h.plan) { const p = h.plan, x = Math.min(1, (p.age += slice) / p.span), target = p.from + (p.to - p.from) * x * x * (3 - 2 * x); d = Math.max(0, raw(target) - h.raw); if (x === 1) h.plan = null }
        else if (frame.t - h.last < 3) d = 0
      }
      rooms.part.turnBy(d); h.raw += d; rooms.part.own.uWake.value = wake; rooms.part.own.uPulse.value = safe(pulse)
      if (stairs.far > 72 && stairs.far < SEEN) { stairs.turn.rotateTowards(lean(stairs, eye), dt * .05); stairs.part.place(stairs.at.x, stairs.at.y, stairs.at.z, stairs.turn) }
      stairs.part.step({camera: eye, dt, beat: music.beat, life, pulse}); if (climb) stairs.part.own.uClimb.value = climb(frame)
    },
    // Just before the picture, when the camera stands still: draw only what the lens can see, and finely only what is near.
    draw({camera}) {
      camera.updateMatrixWorld(); lens.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const w of things) { w.far = w.at.distanceTo(camera.position); ball.center.copy(w.at); ball.radius = w.part.size + 12; w.seen = w.far < SEEN && lens.intersectsSphere(ball); w.part.object.visible = w.seen || !!water.throwsInto?.(ball.center, ball.radius) }
      openingRoom ??= rooms.seen
      rooms.part.draw(openingRoom); plane.draw()
      rooms.part.far(rooms.far > 40, rooms.seen, lens)
      if (rooms.seen) rooms.part.trim(camera)
      if (stairs.part.object.visible) stairs.part.choose(camera, lens)
    },
    dispose() { plane.dispose(); if (clear) water.clear = clear; if (places) water.places = places; for (const t of things) t.part.dispose() },
  }
}
