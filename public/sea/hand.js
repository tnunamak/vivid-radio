// The listener's hand. Untouched, the director films. The first touch takes the lens from it, whole: from then on nothing but the hand turns
// the view, not the director and not the music. The lead swims on and the lens goes along, looking the way the listener left it.
// Hold, and the lead swims where the lens looks while the finger steers. Let go, and it rests there. The ride goes on when it is asked for, or
// after a long time without a touch. The view turns all the way round, over the top and under the bottom too.
import * as THREE from "/vendor/three-160.module.js"

export const WIDE = Math.log(1.45), LONG = 90, HOME = 3.5 // how much further back than the director films, seconds without a touch before the ride goes on, and seconds it takes to get there
const PATIENCE = 2.5, NEAR = 2.4, FAR = 42, BARE = 1.2, TURN = 2, TIP = 1.5 // metres from the lead, metres from solids, radians a second for whoever steers
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => (x = clamp(x, 0, 1)) * x * (3 - 2 * x), mix = (a, b, x) => a + (b - a) * x, bend = v => v * (.3 + .7 * Math.abs(v))

/** What the hand asks for: which way to look (radians, held in the world and not against the director), how near, whether to swim. Knows no camera, so it can be tested alone. */
export function createHand() {
  const look = {yaw: 0, pitch: 0}, coast = {yaw: 0, pitch: 0}, stick = {x: 0, y: 0}; let held = false, taken = false, fresh = false, swims = false, swum = false, quick = false, thrust = 0, idle = 0, want = WIDE, wide = WIDE
  const over = () => Math.cos(look.pitch) < 0 ? -1 : 1 // upside down, left is still left on the screen
  let touched = false
  const touch = () => { touched = true }
  const take = () => { touch(); idle = 0; if (!taken) { taken = fresh = true; swum = false; look.yaw = look.pitch = coast.yaw = coast.pitch = 0 } }
  return {
    touch, get touched() { return touched },
    look, get held() { return held }, get taken() { return taken }, get swims() { return swims }, get swum() { return swum }, get thrust() { return thrust }, get wide() { return wide },
    /** Once after each taking: the view the lens had then. What the finger did meanwhile is added to it. */
    from(yaw, pitch) { if (!fresh) return false; fresh = false; look.yaw += yaw; look.pitch += pitch; return true },
    hold() { held = true; take(); coast.yaw = coast.pitch = 0 },
    /** The view goes where the finger goes, at once: whatever is smoothed here is felt as a pull. */
    move(turn, tilt) { take(); look.yaw += turn * over(); look.pitch -= tilt },
    zoom(times) { if (!(times > 0 && times < 1e6)) return; touch(); idle = 0; want = clamp(want + Math.log(times), -2, 2.4) },
    /** @param {number} turn @param {number} tilt how fast the finger was going, in radians a second: a flick glides on a little */
    release(turn = 0, tilt = 0) { if (!held) return; held = false; idle = 0; coast.yaw = clamp(turn, -5, 5) * over(); coast.pitch = -clamp(tilt, -4, 4) },
    /** Swim where the lens looks. x to the right and y up steer it, -1..1. Null: the lead rests where it is. */
    swim(at, fast = false) { if (!at) { if (swims) idle = 0; swims = false; stick.x = stick.y = 0; return } take(); coast.yaw = coast.pitch = 0; swims = swum = true; quick = fast; stick.x = clamp(at.x, -1, 1); stick.y = clamp(at.y, -1, 1) },
    /** Turn without swimming, for as long as a key is down. */
    steer(x, y) { if (x || y) take(); stick.x = x; stick.y = y },
    home() { held = taken = fresh = swims = swum = false; stick.x = stick.y = 0 },
    get nearing() { return want < wide - .01 }, // fingers or a wheel are bringing the lens nearer now
    step(dt) {
      wide += (want - wide) * (1 - Math.exp(-dt * 12)); thrust += ((swims ? quick ? 1.7 : 1 : 0) - thrust) * (1 - Math.exp(-dt * 3))
      if (!taken) return
      idle = held || swims || stick.x || stick.y ? 0 : idle + dt; if (idle > LONG) { this.home(); return }
      look.yaw -= bend(stick.x) * TURN * dt * over(); look.pitch += bend(stick.y) * TIP * dt
      if (!held) { look.yaw += coast.yaw * dt; look.pitch += coast.pitch * dt; const ebb = Math.exp(-dt * 4); coast.yaw *= ebb; coast.pitch *= ebb }
    },
  }
}

export function create({camera, water, reduced}) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), hand = createHand(), angles = new THREE.Euler(0, 0, 0, "YXZ")
  // own = the listener's lens. rel = where the lead stands in its picture, as a direction. at = what it holds on to: the lead, without its strokes
  const own = {p: V(), q: Q(), rel: V(), at: V(), v: V(), far: 6, zoom: 0, roll: 0}, shown = {p: V(), q: Q()}, dir = V(), to = V(), turn = Q(), none = Q(), pilot = {taken: false, swims: false, swum: false, thrust: 0, q: own.q}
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
    const reach = Math.min(far, Math.max(d, d + more)), at = reach > wall && reach > was ? Math.min(reach, Math.max(was, wall)) : reach // whatever it does, it goes no further towards a solid, also where the director's own lens draws back
    if (at !== d + more) { more = Math.max(0, at - d); v = Math.min(0, v) } // what is not shown is not kept: it would come out all at once later
    return was = at }} }
  const his = extra(), hers = patient(), theirs = softly() // the director's line, the listener's, and the one between them on the way home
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
      dir.subVectors(camera.position, P); const d = dir.length(); if (d < .5) return
      dir.divideScalar(d); const far = clamp(d * Math.exp(hand.wide * (1 - plunge)), Math.min(d, NEAR), Math.max(d, FAR)), ride = his.at(P, dir, d, far, dt, within > 0, frame.lead.velocity)
      if (!hand.taken && k > 0) k = Math.max(0, k - dt / HOME)
      if (!hand.taken && k === 0) camera.position.copy(P).addScaledVector(dir, ride)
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
        if (hand.swum) { own.rel.lerp(to.set(0, -.17, -1).normalize(), 1 - Math.exp(-dt * 1.6)).normalize(); own.far += (9 - own.far) * (1 - Math.exp(-dt * .9)) } // whoever swims has the lead before them, a little low
        own.q.setFromEuler(angles.set(hand.look.pitch, hand.look.yaw, own.roll, "YXZ")); to.copy(own.rel).applyQuaternion(own.q).negate()
        own.p.copy(own_).addScaledVector(to, hers.at(own_, to, clamp(own.far * Math.exp(hand.wide - own.zoom), NEAR, FAR), dt, hand.nearing))
        const s = smooth(k) * (1 - plunge)
        if (s >= 1) { camera.position.copy(own.p); camera.quaternion.copy(own.q); theirs.from(own.p.distanceTo(P)) }
        else { // home round the lead, never through it
          const r = own.p.distanceTo(P); to.subVectors(own.p, P).divideScalar(Math.max(r, .01)); turn.setFromUnitVectors(dir, to); turn.slerp(none.identity(), 1 - s)
          const l = Math.exp(Math.log(ride) * (1 - s) + Math.log(Math.max(r, .5)) * s); dir.applyQuaternion(turn); camera.position.copy(P).addScaledVector(dir, l > NEAR ? mix(Math.min(l, theirs.at(P, dir, l, dt)), l, smooth((.3 - s) / .3)) : l); camera.quaternion.slerp(own.q, s)
        }
      }
      camera.updateMatrixWorld(); shown.p.copy(camera.position); shown.q.copy(camera.quaternion); started = true
    },
  }
}
