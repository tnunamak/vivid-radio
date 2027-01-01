// The listener's hand. Untouched, the director films. The first touch takes the lens from it, whole: from then on nothing but the hand turns
// the view, not the director and not the music. The lead swims on and the lens goes along, looking the way the listener left it.
// Hold, and the lead swims where the lens looks while the finger steers. Let go, and it rests there. The ride goes on when it is asked for, or
// after a long time without a touch. The view turns all the way round, over the top and under the bottom too.
// On a phone each thumb has one job, as in the games people know: on the left a stick stands where the thumb lands, and the lead swims where it is pushed,
// seen from the lens. Anywhere else a finger turns the view and nothing but the view.
// With a mouse the first thing is simpler: the lead comes to it and follows it, with the weight of something that swims, and where the finger goes
// to the edge the world turns that way. Let go, and it glides out and the ride takes it up again by itself. A tap keeps the ride: the lead turns
// its head and leans over to the place. `finger` says where the finger is, for whoever answers it in the picture (answers.js).
import * as THREE from "/vendor/three-160.module.js"

export const WIDE = Math.log(1.45), LONG = 90, REST = 1.5, SOON = 15, HOME = 3.5 // SOON: as LONG, for whoever swam with a thumb: the lead only waits there.
// REST: as LONG, for whoever only led it by the finger. how much further back than the director films, seconds without a touch before the ride goes on, and seconds it takes to get there
const PATIENCE = 2.5, NEAR = 2.4, FAR = 42, BARE = 1.2, TURN = 2, TIP = 1.5 // metres from the lead, metres from solids, radians a second for whoever steers
const EDGE = .8, WEIGHT = 4.2, GLIDE = 1.1, LEAN = 1.7 // how near the edge of the picture the lead follows, how quickly it comes (1/s), how soon it slows when let go (1/s), metres it leans over to a tap
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => (x = clamp(x, 0, 1)) * x * (3 - 2 * x), mix = (a, b, x) => a + (b - a) * x, bend = v => v * (.3 + .7 * Math.abs(v))
const calm = (v, still) => Math.sign(v) * Math.max(0, Math.abs(v) - still) / (1 - still) // nothing in the middle of the picture, then more towards its edge

/** What the hand asks for: which way to look (radians, held in the world and not against the director), how near, whether to swim. Knows no camera, so it can be tested alone. */
export function createHand() {
  const look = {yaw: 0, pitch: 0}, coast = {yaw: 0, pitch: 0}, stick = {x: 0, y: 0}; let held = false, taken = false, fresh = false, swims = false, swum = false, quick = false, thrust = 0, idle = 0, want = WIDE, wide = WIDE
  const over = () => Math.cos(look.pitch) < 0 ? -1 : 1 // upside down, left is still left on the screen
  let touched = false, follows = false, leads = false, urge = 1, paddles = false, going = false; const push = {x: 0, y: 1, much: 0}; const helm = {x: 0, y: 0}
  // Where a finger, a mouse or the invitation points: x, y from -1 to 1 across the picture, y up. on: how much it counts. still: seconds it has stayed there. presses: how many there have been.
  const finger = {x: 0, y: 0, down: false, on: 0, still: 0, presses: 0, above: 0, ghost: 0, age: 99}; let fromX = 0, fromY = 0, inviting = -1
  const uninvite = () => { inviting = -1; finger.ghost = 0 }
  const touch = () => { touched = true }
  const take = () => { touch(); idle = 0; if (!taken) { taken = fresh = true; swum = false; look.yaw = look.pitch = coast.yaw = coast.pitch = 0 } }
  return {
    touch, get touched() { return touched },
    look, get held() { return held }, get taken() { return taken }, get swims() { return swims }, get swum() { return swum }, get thrust() { return thrust }, get wide() { return wide },
    /** Once after each taking: the view the lens had then. What the finger did meanwhile is added to it. */
    from(yaw, pitch) { if (!fresh) return false; fresh = false; look.yaw += yaw; look.pitch += pitch; return true },
    hold() { held = true; take(); if (leads) swum = false; leads = follows = false; coast.yaw = coast.pitch = 0 },
    /** The view goes where the finger goes, at once: whatever is smoothed here is felt as a pull. */
    move(turn, tilt) { take(); look.yaw += turn * over(); look.pitch -= tilt },
    zoom(times) { if (!(times > 0 && times < 1e6)) return; touch(); idle = 0; want = clamp(want + Math.log(times), -2, 2.4) },
    /** @param {number} turn @param {number} tilt how fast the finger was going, in radians a second: a flick glides on a little */
    release(turn = 0, tilt = 0) { if (!held) return; held = false; idle = 0; coast.yaw = clamp(turn, -5, 5) * over(); coast.pitch = -clamp(tilt, -4, 4) },
    /** Swim where the lens looks. x to the right and y up steer it, -1..1. Null: the lead rests where it is. */
    swim(at, fast = false) { if (!at) { if (swims) idle = 0; swims = false; stick.x = stick.y = 0; return } take(); coast.yaw = coast.pitch = 0; follows = leads = paddles = going = false; swims = swum = true; quick = fast; stick.x = clamp(at.x, -1, 1); stick.y = clamp(at.y, -1, 1) },
    /** The thumb's stick, -1..1: y up is away from the lens, x to the right. The view stays as it is. Null: the thumb has left. */
    stick(at) { going = false; if (!at) { if (paddles) { if (swims) idle = 0; swims = false; push.much = 0 } return } take(); follows = leads = false; paddles = swims = swum = true; stick.x = stick.y = 0; const l = Math.hypot(at.x, at.y); push.much = Math.min(1, l); if (l > .01) { push.x = at.x / l; push.y = at.y / l } },
    get paddles() { return paddles }, push,
    /** The thumb leaves and the lead swims on, straight where the lens looks, until the stick is touched again. Nobody looks round for LONG: the ride goes on. */
    go() { if (!paddles || !swims) return; going = true; idle = 0; push.x = 0; push.y = push.much = 1 }, get going() { return going },
    finger, get follows() { return follows }, get leads() { return leads }, set urge(x) { urge = x }, get inviting() { return inviting >= 0 },
    /** A finger or the mouse is at x, y of the picture. above: how far over it the lead should stay, so that a fingertip does not hide it. */
    point(x, y, down, above = 0) { uninvite(); if (down && !finger.down) { touch(); finger.presses++; finger.age = 0; finger.still = 0; fromX = x; fromY = y } Object.assign(finger, {x: clamp(x, -1, 1), y: clamp(y, -1, 1), down, above, on: down ? 1 : .4}) },
    unpoint() { if (inviting < 0) { finger.down = false; finger.on = 0 } },
    /** The lead comes to the finger and goes where it goes. false: the finger has left. */
    follow(on = true) { if (!on) { if (follows) idle = 0; follows = swims = false; return } if (!follows) { take(); coast.yaw = coast.pitch = 0; stick.x = stick.y = 0; quick = false } paddles = going = false; follows = leads = swims = swum = true },
    /** Shows it to somebody who has not touched anything yet: a light wanders through the water, and the lead turns to it. */
    invite() { if (!taken && !finger.down && finger.on < .5 && inviting < 0) { inviting = 0; finger.ghost = 1; finger.still = 0 } },
    /** Turn without swimming, for as long as a key is down. */
    steer(x, y) { if (x || y) { take(); leads = follows = false } stick.x = x; stick.y = y },
    home() { held = taken = fresh = swims = swum = follows = leads = paddles = going = false; push.much = 0; helm.x = helm.y = 0; stick.x = stick.y = 0 },
    get nearing() { return want < wide - .01 }, // fingers or a wheel are bringing the lens nearer now
    step(dt) {
      wide += (want - wide) * (1 - Math.exp(-dt * 12)); thrust += ((swims ? follows ? urge : going ? 2.6 : paddles ? 1.2 * push.much : quick ? 1.7 : 1 : 0) - thrust) * (1 - Math.exp(-dt * (leads && !swims ? GLIDE : going ? .7 /* it gathers speed */ : 3)))
      finger.age += dt
      if (inviting >= 0) { // five seconds: in from below, a slow bow past the lead, and it waits a moment
        const s = inviting += dt, a = smooth(s / 3.6); finger.on = .85 * smooth(s / .6) * (1 - smooth((s - 4.7) / .8)); finger.x = .62 * Math.sin(a * 4.4 - .55); finger.y = -.5 + .62 * a + .1 * Math.sin(a * 6); finger.above = 0
        if (s > 5.5) { uninvite(); finger.on = 0 }
      }
      if (Math.hypot(finger.x - fromX, finger.y - fromY) > .07) { fromX = finger.x; fromY = finger.y; finger.still = 0 } else if (finger.on) finger.still += dt
      if (inviting < 0 && !finger.down && finger.on && finger.still > 2) finger.on = Math.max(0, finger.on - dt * .5) // a mouse that only lies there is not pointing at anything
      if (!taken) return
      idle = held || swims && !going || stick.x || stick.y ? 0 : idle + dt; if (idle > (leads ? REST : paddles && !going ? SOON : LONG)) { this.home(); return }
      if (leads) { // The view turns after the lead with weight too, and glides out when the finger leaves
        const k = 1 - Math.exp(-dt * (follows ? 2.6 : 1.5)); helm.x += ((follows ? calm(finger.x, .16) : 0) - helm.x) * k; helm.y += ((follows ? calm(finger.y + finger.above * .5, .34) : 0) - helm.y) * k
        const steep = Math.sin(look.pitch); look.yaw -= bend(helm.x) * TURN * .5 * dt * over(); if (steep * helm.y < .75 * Math.abs(helm.y)) look.pitch += bend(helm.y) * TIP * .55 * dt
        if (follows) look.pitch -= steep * .35 * (1 - Math.min(1, Math.abs(helm.y) * 3)) * dt // level again by itself while nobody asks for up or down
      }
      look.yaw -= bend(stick.x) * TURN * dt * over(); look.pitch += bend(stick.y) * TIP * dt
      if (!held) { look.yaw += coast.yaw * dt; look.pitch += coast.pitch * dt; const ebb = Math.exp(-dt * 4); coast.yaw *= ebb; coast.pitch *= ebb }
    },
  }
}

export function create({camera, water, reduced}) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), hand = createHand(), angles = new THREE.Euler(0, 0, 0, "YXZ")
  // own = the listener's lens. rel = where the lead stands in its picture, as a direction. at = what it holds on to: the lead, without its strokes
  const own = {p: V(), q: Q(), rel: V(), at: V(), v: V(), far: 6, zoom: 0, roll: 0}, shown = {p: V(), q: Q()}, dir = V(), to = V(), turn = Q(), none = Q(), pilot = {taken: false, swims: false, swum: false, thrust: 0, q: own.q}
  // plane: where the lead stands in the picture, and where it is wanted, as metres aside for each metre away. drift: how fast that changes. lean: how far it is from the director's way, over to a tap
  const plane = {x: 0, y: 0}, drift = {x: 0, y: 0}, wanted = {x: 0, y: 0}, course = Q(), lean = V(), leanV = V(), spot = V(), glance = V(), seen = V(); let look = 0; water.finger = hand.finger
  let farewell = 0, k = 0, started = false, within = 0 // k: 0 the director's lens, 1 the listener's
  // From the lead outwards: the lens stops in front of whatever stands there, soon when it nears and slowly when it opens again.
  const free = (P, d, far) => { for (let r = Math.min(2, far); r < far; r += .5) if ((water.clear?.(P.x + d.x * r, P.y + d.y * r, P.z + d.z * r) ?? 99) < BARE) return Math.max(NEAR, r - .5); return far }
  // What passes between lens and lead is let pass: the lens keeps its distance. It gives way only to a solid that reaches the lens itself,
  // backwards if it can, and returns once the way is open. Only a lead hidden for PATIENCE seconds is met on the near side of what hides it.
  const patient = () => {
    let reach = -1, wished = 1, hidden = 0
    return {from(x) { reach = x; wished = x; hidden = 0 }, at(P, d, far, dt, nearer = false) {
      if (!water.clear) return far
      const bare = r => water.clear(P.x + d.x * r, P.y + d.y * r, P.z + d.z * r) >= BARE, most = Math.max(far, Math.min(far * 1.6, FAR))
      const along = (from, to) => { while (to !== from) { const next = Math.abs(to - from) <= .5 ? to : from + Math.sign(to - from) * .5; if (!bare(next)) break; from = next } return from } // as far as the way is clear
      if (reach < 0) reach = free(P, d, far)
      else if (far !== wished) { // a pinch is answered at once, up to the next solid. Whoever wants to be nearer than what stands between is taken past it, but not whoever only swims and has the lens settle
        const asked = Math.min(reach * far / wished, most), got = along(reach, asked); if (asked < got && nearer) hidden = PATIENCE + 1; reach = got
      }
      wished = far
      let covered = false; for (let r = 2; r < reach - BARE && !covered; r += .5) covered = water.clear(P.x + d.x * r, P.y + d.y * r, P.z + d.z * r) < .2
      hidden = covered ? hidden + dt : Math.max(0, hidden - 3 * dt)
      const met = !bare(reach); let to = reach
      if (hidden > PATIENCE) to = free(P, d, far)
      else if (met) { to = 0; for (let s = .25; s < most && !to; s += .25) to = reach + s <= most && bare(reach + s) ? reach + s : reach - s >= NEAR && bare(reach - s) ? reach - s : 0; to ||= free(P, d, far) }
      else to = along(to, far)
      return reach += (to - reach) * (1 - Math.exp(-dt * (met || hidden > PATIENCE ? 7 : 1.2)))
    }}
  }
  // Where the view itself swings round the lead, the way through solids goes in front of them.
  const softly = () => { let reach = -1; return {from(x) { reach = x }, at(P, d, far, dt) { const now = free(P, d, far); if (reach < 0) reach = now; reach += (now - reach) * (1 - Math.exp(-dt * (now < reach ? 6 : 1.2))); return Math.min(far, reach) }} }
  // The director's lens has its own way with solids. Here only what stands on the piece that it goes further back counts. That piece is kept in metres and
  // grows and shrinks as a damped spring, so that neither a solid, nor a gate, nor a turn of the wheel throws the lens. Nearer, by hand, it goes at once.
  const extra = () => { let more = null, v = 0, was = 0; const old = camera.position.clone().set(0, 0, 0), swing = old.clone(), soon = old.clone(); return {at(P, dir, d, far, dt, near, goes) {
    let to = near ? 0 : Math.max(0, far - d), wall = Infinity; if (water.clear) for (let r = d; r < d + Math.max(to, more); r += .5) if (water.clear(P.x + dir.x * r, P.y + dir.y * r, P.z + dir.z * r) < BARE + 1) { wall = Math.max(d, r - .5); to = Math.min(to, wall - d); break } // a metre early, for a curve takes its time
    // What will stand there in two seconds, as both swim on and the lens swings on, is given way to now, and gently: else the lens would have to dart in as it arrives.
    if (old.lengthSq()) swing.lerp(soon.subVectors(dir, old).divideScalar(dt).clampLength(0, .5), 1 - Math.exp(-dt * 4)); old.copy(dir); soon.copy(dir).addScaledVector(swing, 2).normalize()
    if (water.clear && goes && to > 0) for (let r = d; r < d + Math.max(to, more); r++) if (water.clear(P.x + goes.x * 2 + soon.x * r, P.y + goes.y * 2 + soon.y * r, P.z + goes.z * 2 + soon.z * r) < BARE + 1) { to = Math.min(to, Math.max(0, r - .5 - d)); break }
    more ??= to; const room = to < more && water.clear ? water.clear(P.x + dir.x * (d + more), P.y + dir.y * (d + more), P.z + dir.z * (d + more)) : 9 // the less there is about the lens, the quicker it gives way
    const w = to >= more ? 1.2 : near && room > BARE + 1 ? 3 : 1.6 + 2.4 * clamp((BARE + 3.5 - room) / 2.5, 0, 1) + 4 * clamp((BARE + 1 - room) / 2, 0, 1); v += ((to - more) * w * w - v * 2 * w) * dt; more += v * dt; if (more < 0) more = v = 0
    const reach = Math.min(far, Math.max(d, d + more)), at = reach > wall && reach > was && !water.lensWay ? Math.min(reach, Math.max(was, wall)) : reach // whatever it does, it goes no further towards a solid, also where the director's own lens draws back. Where lens-way.js has the last word, it is that which brakes, and not in one step
    if (at !== d + more) { more = Math.max(0, at - d); v = Math.min(0, v) } // what is not shown is not kept: it would come out all at once later
    return was = at }} }
  const his = extra(), hers = patient(), theirs = softly() // the director's line, the listener's, and the one between them on the way home
  // The lead turns its head to the finger, and while the ride is not taken it leans over to it. The director keeps its own place and way, so this is laid over them and leaves nothing behind.
  const turnTo = (frame, dt, plunge) => {
    const f = hand.finger, {position: P, forward} = frame.lead, busy = within > 0 || plunge > 0 || !!frame.steer || water.match?.aim
    look += ((busy ? 0 : f.down ? 1 : Math.min(1, f.on)) - look) * (1 - Math.exp(-dt * (f.on ? 7 : 1.6))); if (look < .002 && !f.on && lean.lengthSq() < 1e-6) { lean.set(0, 0, 0); leanV.set(0, 0, 0); return }
    const deep = Math.max(1, seen.subVectors(P, camera.position).dot(to.set(0, 0, -1).applyQuaternion(camera.quaternion))), t = Math.tan(camera.fov * Math.PI / 360)
    if (f.on) spot.set(f.x * t * camera.aspect * deep, f.y * t * deep, -deep).applyQuaternion(camera.quaternion).add(camera.position).sub(P) // from the lead to the finger
    glance.copy(spot); const off = glance.length()
    to.set(0, 0, 0); if (f.on && !busy && !hand.taken) to.copy(spot).multiplyScalar(Math.min(1, LEAN * Math.max(1, deep / 9) / Math.max(off, .01)) * (f.down || f.ghost ? .8 : .18))
    if (to.lengthSq() && (water.clear?.(P.x + to.x, P.y + to.y, P.z + to.z) ?? 9) < 2) to.set(0, 0, 0) // not into a wall
    to.sub(lean).multiplyScalar(9).addScaledVector(leanV, -4.6); leanV.addScaledVector(to, dt); lean.addScaledVector(leanV, dt)
    if (off > .05) { turn.setFromUnitVectors(forward, glance.divideScalar(off)); forward.applyQuaternion(turn.slerp(none.identity(), 1 - .72 * smooth(look) * smooth(off / 1.2))).normalize() }
    P.add(lean)
  }
  return {
    hand,
    step(frame) {
      const {dt} = frame, P = frame.lead.position; if (frame.steer && hand.taken && !hand.swims) hand.home() // whoever holds the lead in the game of lights steers by its own lens, straight ahead
      hand.step(dt); frame.pilot = pilot
      Object.assign(pilot, {taken: hand.taken, swims: hand.swims, swum: hand.swum, thrust: hand.thrust}); water.looks = hand.taken
      const plunge = smooth(water.dive?.k ?? 0) // the plunge into the bell has one way in
      // The ride, seen from further back. In a doorway the lens keeps to the director's line, or it would come through beside the opening.
      // It lets a moment pass before it goes back out: else that would take the lens through the opening again, and that would call it near again.
      within = water.portal?.lead || water.portal?.cam || water.door?.stage ? 2 : Math.max(0, within - dt)
      water.apart = Math.exp(hand.wide - WIDE) // how much further back than usual the listener wants to be: whoever borrows the lens asks it
      dir.subVectors(camera.position, P); const d = dir.length(); if (d < .5) return
      dir.divideScalar(d); const far = clamp(d * Math.exp(hand.wide * (1 - plunge)), Math.min(d, NEAR), Math.max(d, FAR)), ride = his.at(P, dir, d, far, dt, within > 0, frame.lead.velocity)
      if (!hand.taken && k > 0) k = Math.max(0, k - dt / HOME)
      if (!hand.taken && k === 0) {
        camera.position.copy(P).addScaledVector(dir, ride); const way = water.lensWay
        if (way) { way.more = ride - d; way.carry(camera.position, dt, plunge > 0) // never through what is solid (lens-way.js). She stays where she was in the picture
          if (way.held > 1e-4) camera.quaternion.premultiply(turn.setFromUnitVectors(to.copy(dir).negate(), seen.subVectors(P, camera.position).normalize())) }
      }
      // The swimmer on the welcome is this pose at a 50 degree field of
      // view, before the song takes the lens. Hold through the dissolve.
      // Like a turn by hand, this leaves the director's flight intact.
      if (frame.greeting) {
        // A drag inherits the whole view below. A tap starts the return
        // from where it is now. A wheel tick moves both ends of the blend.
        farewell = hand.touched ? farewell + dt / 1.25 : Math.max(0, (frame.t - .45) / 2)
        const weight = 1 - smooth(farewell)
        if (!weight || reduced || hand.taken || hand.touched && !started) frame.greeting = false
        else {
          const distance = clamp(26.1 * Math.exp(hand.wide - WIDE), NEAR, FAR)
          camera.position.lerp(to.set(0, 0, distance).applyQuaternion(camera.quaternion).add(P), weight)
          // The blended line can meet a rock even if both endpoints are clear.
          const reach = to.subVectors(camera.position, P).length(), safe = free(P, to.normalize(), reach)
          if (safe < reach) camera.position.copy(P).addScaledVector(to, safe)
          turn.setFromUnitVectors(frame.lead.forward, to.set(-.45, .82, .35).normalize().applyQuaternion(camera.quaternion))
          frame.lead.forward.applyQuaternion(turn.slerp(none.identity(), 1 - weight))
        }
      }
      if (hand.taken) {
        const from = started ? shown : {p: camera.position, q: camera.quaternion}; angles.setFromQuaternion(from.q, "YXZ")
        if (hand.from(angles.y, angles.x)) { own.roll = angles.z; own.at.copy(P); own.v.copy(frame.lead.velocity); own.rel.subVectors(P, from.p); own.far = Math.max(NEAR, own.rel.length()); own.rel.normalize().applyQuaternion(turn.copy(from.q).invert()); own.zoom = hand.wide; hers.from(own.far) }
        k = 1
      }
      if (k > 0) {
        const w = 5, v = frame.lead.velocity, own_ = own.at; to.subVectors(P, own_).multiplyScalar(w * w).addScaledVector(v, 2 * w).addScaledVector(own.v, -2 * w); own.v.addScaledVector(to, dt); own_.addScaledVector(own.v, dt)
        own.roll *= Math.exp(-dt * 2)
        if (hand.leads) { // to the finger as something heavy glides: it gathers way, comes, and settles. The lens stays, the lead crosses the picture
          const f = hand.finger, t = Math.tan(camera.fov * Math.PI / 360), z = Math.max(.2, -own.rel.z), side = Math.min(EDGE, .1 + .85 * camera.aspect) /* on a narrow screen it would hang half out of it */; plane.x = own.rel.x / z; plane.y = own.rel.y / z
          wanted.x = clamp(f.x, -side, side) * t * camera.aspect; wanted.y = clamp(f.y + f.above, -EDGE, EDGE) * t; const W = WEIGHT
          for (const c of ["x", "y"]) { if (hand.follows) drift[c] += ((wanted[c] - plane[c]) * W * W - 1.7 * W * drift[c]) * dt; else drift[c] *= Math.exp(-dt * 2.2); const most = c === "x" ? side * t * camera.aspect : EDGE * t; plane[c] += drift[c] * dt; if (Math.abs(plane[c]) > most && plane[c] * drift[c] > 0) drift[c] *= Math.exp(-dt * 8) }
          own.rel.set(plane.x, plane.y, -1).normalize(); own.far += (10.5 - own.far) * (1 - Math.exp(-dt * .9))
          hand.urge = .34 + .66 * Math.min(1, Math.hypot(wanted.x - plane.x, wanted.y - plane.y) / (.45 * t)) + .3 * Math.min(1, Math.hypot(f.x, f.y))
          course.setFromUnitVectors(to.set(0, 0, -1), glance.set(drift.x * own.far, drift.y * own.far, -Math.max(2.5, .25 + 9.5 * hand.thrust)).normalize()).premultiply(own.q); pilot.q = course
        } else { drift.x = drift.y = 0; pilot.q = hand.paddles ? course.setFromAxisAngle(to.set(0, 1, 0), Math.atan2(-hand.push.x, hand.push.y)).premultiply(own.q) : own.q }
        if (hand.swum && !hand.leads) { own.rel.lerp(to.set(0, hand.paddles ? -.05 : -.17, -1).normalize(), 1 - Math.exp(-dt * 1.6)).normalize(); own.far += ((hand.paddles ? 14 + 3 * Math.max(0, hand.thrust - 1.2) /* fast: more of the way ahead */ : 9) /* a thumb steers to all sides, so it sees more of the way */ - own.far) * (1 - Math.exp(-dt * .9)) } // whoever swims has the lead before them, a little low
        own.q.setFromEuler(angles.set(hand.look.pitch, hand.look.yaw, own.roll, "YXZ")); to.copy(own.rel).applyQuaternion(own.q).negate()
        own.p.copy(own_).addScaledVector(to, hers.at(own_, to, clamp(own.far * Math.exp(hand.wide - own.zoom), NEAR, FAR), dt, hand.nearing))
        const s = smooth(k) * (1 - plunge)
        if (s >= 1) { camera.position.copy(own.p); camera.quaternion.copy(own.q); theirs.from(own.p.distanceTo(P)) }
        else { // home round the lead, never through it
          const r = own.p.distanceTo(P); to.subVectors(own.p, P).divideScalar(Math.max(r, .01)); turn.setFromUnitVectors(dir, to); turn.slerp(none.identity(), 1 - s)
          const l = Math.exp(Math.log(ride) * (1 - s) + Math.log(Math.max(r, .5)) * s); dir.applyQuaternion(turn); camera.position.copy(P).addScaledVector(dir, l > NEAR ? mix(Math.min(l, theirs.at(P, dir, l, dt)), l, smooth((.3 - s) / .3)) : l); camera.quaternion.slerp(own.q, s)
        }
      }
      if (k > 0 || frame.greeting) water.lensWay?.settle(camera.position) // it was not the ride that led the lens
      camera.updateMatrixWorld(); shown.p.copy(camera.position); shown.q.copy(camera.quaternion); started = true
      if (!reduced) turnTo(frame, dt, plunge)
    },
  }
}
