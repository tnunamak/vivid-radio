// A DOOR: an opening in the sea with a game running behind it (portal.js opens it, portal-pass.js leaves its middle clear, and doors.js
// puts the game's page under the picture). This part only carries the lens and the lead through, and back.
//
// It runs after the director and the hand, and before the portal, which sees who has gone through from where they are. What it writes is
// never read back by the director, which flies on by itself meanwhile, so there is always a place to come home to.
//
//   water.door = {stage, enter(), leave(), offer}
//     stage   null | "go" | "in" | "back" | "home"
//     offer   may a door open by itself?
import * as THREE from "/vendor/three-160.module.js"

export const GO = 2.6, BACK = 2.4, HOME = 2.8, DEEP = 7, FAR = 60 // seconds, and metres behind the opening where the lens comes to rest and sets out again
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (6 * k - 15) + 10) }
const SEATS = [-1, 1].flatMap(side => [.5, .3, .66].flatMap(x => [.34, .06, .56, -.2].flatMap(y => [30, 38, 24].map(far => [side * x, y, far])))), STAY = 16 // places in the picture where a door may stand, best first, and how long it stays with it
const FIRST = 9, REST = 32 // seconds before the first door, and between two

export function create({camera, water}) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0)
  const c0 = V(), prev = V(), l0 = V(), q0 = Q(), a = V(), c = V(), to = V(), was = V(), eye = V(), body = V(), dir = V(), look = Q()
  const lens = new THREE.Frustum(), ball = new THREE.Sphere(); let age = 0, since = REST - FIRST, asked = false
  const gate = () => water.portal?.gate, there = () => water.portal?.state === "open" && !!water.portal.door
  const calm = () => !water.dive?.active && !(water.dive?.k > 0) && !water.plane?.active
  // A point on the opening's axis: metres in front of it, or behind it when negative.
  const axis = (d, out) => out.copy(gate().at).addScaledVector(gate().N, d)
  const curve = (from, middle, end, k, out) => out.copy(from).multiplyScalar((1 - k) ** 2).addScaledVector(middle, 2 * k * (1 - k)).addScaledVector(end, k * k)
  const facing = (from, at, out) => out.setFromRotationMatrix(m4.lookAt(from, at, UP))
  // Is there room for the opening at a place in the picture, and does nothing stand between it and the lens, not even the lead?
  const at = V(), way = V(), leadOn = V()
  function room(seat, slack = 0) {
    const [x, y, far] = seat, high = Math.tan(camera.fov * Math.PI / 360), out = water.portal.outside
    at.set(x * high * camera.aspect, y * high, -1).multiplyScalar(far).applyMatrix4(camera.matrixWorld); if (out(at.x, at.y, at.z) < 5.6 - slack) return false
    for (let i = 3; i < far; i += 2.5) { way.copy(camera.position).lerp(at, i / far); if (out(way.x, way.y, way.z) < 1.2 - slack * .4) return false }
    leadOn.copy(was).project(camera); return leadOn.z > 1 || Math.hypot((leadOn.x - x) * camera.aspect, leadOn.y - y) > .42 - slack * .1
  }
  // Nothing solid between the lens and the opening. Else the way in would lead through a wall.
  function sees() { const out = water.portal.outside, far = gate().at.distanceTo(camera.position); if (out) for (let i = 2; i < far - 4; i += 2.5) { way.copy(camera.position).lerp(gate().at, i / far); if (out(way.x, way.y, way.z) < .5) return false } return true }
  let seat = null, stay = 0, blind = 0
  const door = water.door = {
    stage: null, offer: true, able: true, get age() { return age },
    /** Can somebody go in now? Only from the front, and only when nothing else has the picture. */
    get ready() { return !door.stage && there() && gate().open > .5 && calm() && !water.portal.lead && !water.portal.cam && dir.subVectors(camera.position, gate().at).dot(gate().N) > 1 && sees() },
    enter() { if (!door.ready) return false; door.stage = "go"; age = 0; c0.copy(camera.position); q0.copy(camera.quaternion); l0.copy(was); return true },
    leave() { if (door.stage !== "in") return false; door.stage = "back"; age = 0; l0.copy(body); return true },
  }
  // The portal asks where to open, and from then on hands us the opening to carry along.
  function open() {
    camera.updateMatrixWorld(); seat = SEATS.find(s => room(s)) ?? null; if (!seat) return null
    room(seat); stay = blind = 0; return {c: at.clone(), g: at.clone().sub(camera.position).normalize()}
  }
  function carry(it, dt) {
    if (!seat || (water.free ?? 0) > .3 || door.stage) return // whoever swims there themselves finds it where they saw it
    stay += dt; if (stay > STAY) { seat = null; return }
    if (room(seat, 1)) blind = 0; else if ((blind += dt) > .4) { seat = SEATS.find(s => room(s)) ?? null; blind = 0; if (!seat) return }
    room(seat, 9); const k = 1 - Math.exp(-dt * 1.6); way.subVectors(at, it.at); const l = way.length(), most = 14 * dt; way.multiplyScalar(Math.min(k, l > 0 ? most / l : 0)); it.at.add(way)
    it.face(way.subVectors(camera.position, it.at).normalize().lerp(it.N, 1 - Math.min(1, dt * 2)))
  }
  return {
    step(frame) {
      const {dt, lead} = frame, P = lead.position, hall = water.portal; if (!hall) return
      hall.seat = open; hall.carry = carry; const parted = there() && !seat && !door.stage && !((water.free ?? 0) > .3); if (parted && hall.state === "open" && (gate().at.distanceTo(camera.position) > 45 || !lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball.set(gate().at, gate().R * 1.5)))) hall.state = "shut" // nobody wanted it, and nobody sees it close
      age += dt; since = hall.door && hall.state !== "away" ? 0 : since + dt
      // A door is offered now and then. The room that glad songs visit (director.js) goes first.
      if (door.offer && !door.stage && (hall.state === "away" || !hall.door && !hall.lead && !hall.cam && gate()?.at.distanceTo(P) > 70) && since > REST && hall.mood === undefined && calm()) { hall.mood = "door"; hall.call(); asked = true }
      if (asked && hall.state === "open" && hall.door) { asked = false; if (hall.mood === "door") hall.mood = undefined }
      // Nobody falls into a game by accident: a door lets through whoever asked, or whoever steers.
      const steers = (water.free ?? 0) > .3 && door.able; hall.enter = !!door.stage || steers
      if (!door.stage) {
        if (there() && steers && hall.lead && calm()) { door.stage = "go"; age = 0; c0.copy(water.shown?.p ?? camera.position); q0.copy(water.shown?.q ?? camera.quaternion); l0.copy(P) }
        else { was.copy(P); body.copy(P); return }
      }
      const N = gate().N, before = prev.copy(body)
      if (door.stage === "go") {
        const k = clamp(age / GO), e = smooth(0, 1, k), span = c0.distanceTo(gate().at)
        curve(c0, axis(clamp(span * .5, 4, 20), a), axis(-DEEP, c), e, eye)
        // The lead goes first, so that everybody sees somebody go through before they do.
        curve(l0, axis(4, a), axis(-DEEP - 9, c), smooth(0, 1, Math.min(1, k * 1.3)), body)
        facing(eye, axis(-DEEP - 20, to), look); camera.quaternion.copy(q0).slerp(look, smooth(0, .55, k))
        if (k >= 1 && hall.cam && hall.lead) { door.stage = "in"; age = 0 }
        else if (age > GO + 1.5) { door.stage = "home"; age = 0; l0.copy(body) } // the opening went away under them: back to the sea
      } else if (door.stage === "in") {
        axis(-DEEP, eye); body.addScaledVector(N, -6 * dt); facing(eye, axis(-DEEP - 20, to), look); camera.quaternion.copy(look)
      } else {
        // Out again: the sea is a small bright opening in the dark of the game, and grows until it is everything.
        const k = door.stage === "home" ? 1 : clamp(age / BACK), d = -FAR + (FAR + 8) * smooth(0, 1, k); axis(d, eye)
        curve(l0, axis(-6, a), axis(17, c), smooth(0, 1, Math.min(1, k * 1.15)), body); facing(eye, axis(d + 20, to), look)
        if (k >= 1 && door.stage === "back") { door.stage = "home"; age = 0 }
        if (door.stage === "home") { // and the director's own flight takes over
          const h = smooth(0, 1, age / HOME); eye.addScaledVector(N, age * 2).lerp(camera.position, h); body.lerp(P, h); look.slerp(camera.quaternion, h)
          if (age >= HOME) { door.stage = null; since = 0; return }
        }
        camera.quaternion.copy(look)
      }
      camera.position.copy(eye); camera.updateMatrixWorld(); P.copy(body); lead.velocity.subVectors(body, before).divideScalar(dt)
      if (lead.velocity.lengthSq() > .5) lead.forward.lerp(dir.copy(lead.velocity).normalize(), dt * 4).normalize()
    },
    dispose() { delete water.door },
  }
}
