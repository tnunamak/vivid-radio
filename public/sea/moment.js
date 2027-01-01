// The big moments of a song. The fall into the jellyfish (dive.js) has one or two of them. All the others are answered here.
//
// About two seconds before one the song draws its breath (music.gather). Then hundreds of petals of light are drawn in from everywhere and hang round
// the lead, it hardly swims, and the lens comes close and waits. On the very step on which the song lets go, all of that lets go, in one of five ways:
//   bloom  everything flies outward from it, past us, and the lens is thrown back
//   leap   it shoots up, a fountain of petals after it, and we stand below and look up
//   away   it darts off into the distance down a long street of petals, and the lens stays behind and opens
//   ring   it sheds a ring that grows through the world and passes over the lens, while we swing round it
//   wheel  they fall into the arms of a great wheel that turns as one body, and we rise and look down on it
// No form comes back before two others were seen, and one that has no room here is not chosen.
//
// All of it is laid over the picture of the director, who goes on underneath and never learns of it: it begins at nothing and ends at nothing.
// Published: water.moment = {hold 0..1, age (seconds since it let go, or -1), form (its name, or null), count}.
import {createPetals} from "./moment-petals.js"

export const FORMS = ["bloom", "leap", "away", "ring", "wheel"]
//             how far the lens stands, metres; round (radians); over it; wider (degrees); how far the lead goes; how much of that the lens goes along, and looks after it
const SHOTS = {bloom: {far: 25, round: .2, over: .1, wide: 15, goes: 0, along: 0, looks: 0}, leap: {far: 15, round: .25, over: -.42, wide: 14, goes: 15, along: .1, looks: .8}, away: {far: 15, round: .1, over: .12, wide: 20, goes: 20, along: .15, looks: .85}, ring: {far: 21, round: .8, over: .05, wide: 12, goes: 0, along: 0, looks: 0}, wheel: {far: 25, round: .45, over: .72, wide: 12, goes: 0, along: 0, looks: 0}}
const NEAR = 9, LAST = 7, SOON = 2.1, DASH = 4.8 // metres to the lead while all wait; seconds until nothing of it is left; how long a song draws its breath; how quickly the lead darts off
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (a, b, c) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35) ^ Math.imul(c + 1, 0x27d4eb2f); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 2 ** 32 }
const loose = (u, w = 7) => u <= 0 ? 0 : 1 - (1 + w * u) * Math.exp(-w * u) // from rest, at once, and gently home: 0..1
// The lens: it leaves on the beat as quickly as all else, but takes its way more slowly, and turns more slowly still, or the next third of a second would look like a cut to another place.
const opens = u => u <= 0 ? 0 : 1 - (14 * Math.exp(-2.6 * u) - 2.6 * Math.exp(-14 * u)) / 11.4
const turns = u => u <= 0 ? 0 : 1 - (10 * Math.exp(-2 * u) - 2 * Math.exp(-10 * u)) / 8

export function createMoment({THREE, camera, water, quality, seed, reduced, prepare}) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), petals = createPetals({THREE, water, quality, seed})
  const pub = water.moment = {hold: 0, age: -1, form: null, count: 0}, ready = prepare?.(petals.object, () => .5 /* one small program, and a visit's first moment can come within ten seconds: before all that only may be seen */)
  const back = V(), rel = V(), dir = V(), axis = V(), pivot = V(), lens = V(), at = V(), goes = V(), gone = V(), left = V(), tmp = V(), turn = Q(), half = Q(), look = Q()
  // what the lens does besides: [log distance, round, over, degrees wider]; `from` is where it was when the song let go
  const shot = [0, 0, 0, 0], from = [0, 0, 0, 0], wait = [0, 0, 0, 0], goal = [0, 0, 0, 0], past = []
  let since = -1, was = 0, missing = 0, mine = 0, room = 1, hurry = 0, reach = 1, draws = 0, power = 1, hand = 1, far = 9, fov = 0

  const great = () => !water.arc || Math.abs(water.arc.moment.in) < 4 // the song's one great moment (arc.js). The others get a small answer: fewer petals, and the lens goes less far
  let slowly = false, yields = false // somebody else has the picture now: what is under way dies away and does not come back. Else a dash through an opening took her back out, and then in again, in every step
  const rest = () => { since = -1; slowly = yields = false; missing = 0; mine = pub.hold = 0; pub.age = -1; pub.form = null; shot.fill(0); left.set(0, 0, 0); gone.set(0, 0, 0); room = reach = 1; hurry = draws = 0; petals.hide() }
  // Free water for the lens, which may still be on this side of an opening when the lead is through.
  const seen = (x, y, z) => (water.lensWay ?? water).clear(x, y, z)
  // How far it can go that way in open water. An opening is not a thing to dart through: it leads to another place.
  const open = (p, way, most) => { for (let s = 3; s <= most + 3; s += 1.5) if (water.portal?.through?.(p, p.x + way.x * s, p.y + way.y * s, p.z + way.z * s) || water.clear(p.x + way.x * s, p.y + way.y * s, p.z + way.z * s) < 2.4) return Math.max(0, s - 4.5); return most }
  const ways = (form, lead) => { back.subVectors(camera.position, lead.position).normalize(); axis.copy(lead.velocity); if (axis.lengthSq() > .01) axis.normalize()
    return form === "leap" ? tmp.copy(UP).addScaledVector(axis, .3).normalize() : tmp.copy(back).setY(back.y * .3).multiplyScalar(-1).addScaledVector(axis, .5).addScaledVector(UP, .22).normalize() }
  const choose = lead => { let best = null, most = -1
    for (const [i, form] of FORMS.entries()) { if (past.includes(form)) continue
      const s = SHOTS[form], way = ways(form, lead), free = s.goes ? open(lead.position, way, s.goes) : 0; if (s.goes && free < 8) continue
      const worth = hash(seed, pub.count, i); if (worth > most) { most = worth; best = form; goes.copy(way).multiplyScalar(free) } }
    if (!SHOTS[best].goes) goes.set(0, 0, 0)
    past.push(best); if (past.length > 2) past.shift(); return best }
  // Where the lens stands with so much (0..1) of what it wishes. The lead keeps its place in the picture.
  const place = (P, k) => { rel.subVectors(camera.position, P); const d = rel.length(), el0 = Math.asin(clamp(rel.y / d, -1, 1)), lid = Math.max(1.12, Math.abs(el0)), el = clamp(el0 + shot[2] * k, -lid, lid), yaw = Math.atan2(rel.x, rel.z) + shot[1] * k
    dir.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)); axis.set(-rel.z, 0, rel.x).normalize(); turn.setFromAxisAngle(axis, el - el0).premultiply(half.setFromAxisAngle(UP, shot[1] * k))
    return lens.copy(pivot).addScaledVector(dir, d * Math.exp(shot[0] * k)) }

  return {
    object: petals.object,
    /** Before the lead swims. free: nobody else has the picture. True on the one step on which it lets go. */
    hear(m, dt, free, lead) {
      const gather = Number.isFinite(m.gather) ? m.gather : 0, release = Number.isFinite(m.release) ? m.release : 0, now = release > .05 && was <= .05; was = release
      if (reduced) return false
      if (!free && (mine || pub.age >= 0)) yields = true; slowly = !!(slowly || water.portal?.lead || water.portal?.cam) && !water.dive?.active // who has swum through an opening is not pulled back
      hand = clamp(hand + (free && !yields ? dt / .8 : -dt / (slowly ? 2.5 : .5))); if (hand === 0) { if (mine || pub.age >= 0) rest(); slowly = yields = false }
      if (pub.age >= 0 && (pub.age += dt) > LAST) { if (since === -1) rest(); else { pub.age = -1; pub.form = null; gone.set(0, 0, 0); goes.set(0, 0, 0) } }
      if (since === -1 && gather > .02 && release <= .05 && free && (pub.age < 0 || pub.age > 4.7)) { // it draws its breath
        since = 0; missing = 0; power = 0; wait[1] = (hash(seed, pub.count, 9) - .5) * .3; wait[2] = 0; wait[3] = -5
        petals.gather(pub.count, ready?.() !== false, great() ? 1 : .3) }
      if (since >= 0) { since += dt; missing = gather > .001 ? 0 : missing + dt; power = Math.max(power, gather); far = camera.position.distanceTo(lead.position); wait[0] = Math.log(clamp(NEAR / far, .36, .74))
        if (now && (!free || pub.hold < .5)) { since = -2; return false } // whoever had the picture until now has this one too
        if (now) { pub.form = choose(lead); pub.count++; pub.age = 0; since = -1; slowly = yields = false; from.splice(0, 4, ...shot); left.copy(gone); const s = SHOTS[pub.form], side = hash(seed, pub.count, 7) < .5 ? -1 : 1, size = (.8 + .2 * smooth(.3, .9, power)) * (great() ? 1 : .8)
          goal[0] = Math.log(clamp(s.far * size / far, .62, 2.6)); goal[1] = s.round * side; goal[2] = s.over; goal[3] = s.wide * size
          mine = pub.hold; back.subVectors(camera.position, lead.position).normalize(); petals.free(pub.form, lead.position, goes.lengthSq() ? tmp.copy(goes).normalize() : pub.form === "ring" ? tmp.copy(back).addScaledVector(UP, .45).normalize() : tmp.copy(UP).addScaledVector(back, .35).normalize(), side, size); return true }
        if (since > SOON + 1.4 || missing >= .15 && since > .3) since = -2 } // it only seemed so
      if (since === -2) { pub.hold -= dt / 1.4; if (pub.hold <= 0) { since = -1; if (pub.age < 0) rest() } }
      else if (since >= 0) pub.hold = smooth(0, SOON, since); else if (pub.age >= 0) pub.hold = mine * (1 - loose(pub.age))
      return false
    },
    /** After the director has made its picture. */
    show(lead, dt) {
      if (!pub.hold && pub.age < 0) { petals.hide(); return }
      const P = at.copy(lead.position), u = pub.age, L = u < 0 ? 0 : loose(u), still = 1 - smooth(1.8, LAST, u)
      for (let i = 0; i < 4; i++) { const k = i === 1 || i === 2 ? turns(u) : opens(u); shot[i] = u < 0 ? wait[i] * pub.hold : from[i] * (1 - k) + goal[i] * k * still + (since !== -1 ? wait[i] * pub.hold : 0) }
      const own = hand * hand * (3 - 2 * hand), s = SHOTS[pub.form] ?? SHOTS.bloom
      tmp.copy(gone); if (u >= 0) gone.copy(left).multiplyScalar(1 - L).addScaledVector(goes, loose(u, DASH) * (1 - smooth(1.6, LAST, u))); else gone.set(0, 0, 0)
      let k = 1; if (gone.lengthSq() > .01) for (; k > 0; k -= .125) if (water.clear(P.x + gone.x * k, P.y + gone.y * k, P.z + gone.z * k) > 1.9) break
      { const w = k < reach ? 8 : 2; draws += ((Math.max(0, k) - reach) * w * w - 2 * w * draws) * dt; reach = Math.max(0, reach + draws * dt) } // what is in the way takes her back quickly, but not from one step to the next
      lead.position.addScaledVector(gone, reach * own); lead.velocity.addScaledVector(tmp.subVectors(gone, tmp).divideScalar(dt), reach * own)
      if (goes.lengthSq() && u >= 0) lead.forward.lerp(tmp.copy(goes).normalize(), .85 * own * loose(u, 9) * (1 - smooth(1.2, 3.5, u))).normalize()
      // The lens: as much of its wish as open water allows.
      pivot.copy(P).addScaledVector(gone, s.along * reach * own); const base = Math.min(1.7, seen(camera.position.x, camera.position.y, camera.position.z)); let free = 0
      for (let f = 1; f > 0; f -= .125) { place(P, f * own); if (seen(lens.x, lens.y, lens.z) >= base && seen((lens.x + pivot.x) / 2, (lens.y + pivot.y) / 2, (lens.z + pivot.z) / 2) > .3) { free = f; break } }
      { const w = free < room ? water.lensWay ? 3.5 : 9 : 2; hurry += ((free - room) * w * w - 2 * w * hurry) * dt; room += hurry * dt } /* it gives way without haste: lens-way.js brakes before whatever is solid */ place(P, room * own)
      camera.position.copy(lens); camera.quaternion.premultiply(turn)
      if (s.looks && u >= 0) { dir.subVectors(pivot, lens).normalize(); tmp.copy(pivot).lerp(lead.position, s.looks * (u > 0 ? Math.min(1, turns(u) / loose(u, DASH)) : 1)).sub(lens).normalize(); camera.quaternion.premultiply(look.setFromUnitVectors(dir, tmp)) }
      fov = shot[3] * own; if (Math.abs(fov) > .001) { camera.fov += fov; camera.updateProjectionMatrix() }
      petals.step(lead.position, pub.hold, since === -1 ? u : -1, own)
    },
    dispose() { petals.dispose() },
  }
}
