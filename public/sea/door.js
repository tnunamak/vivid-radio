// A DOOR: an opening in the sea with a game to be seen in it (portal.js opens it, doors.js brings the picture and the game's page).
// This part only carries the lens and the lead to it, and back.
//
// The opening holds one flat picture that lies as if far behind it. The lens goes on until that picture is everything and stops
// before the opening: nobody ever stands in a second world, so the sea is drawn once and never twice. The lead goes in first.
//
// It runs after the director and the hand, and before the portal, which sees who has gone through from where they are. What it writes is
// never read back by the director, which flies on by itself meanwhile, so there is always a place to come home to.
//
//   water.door = {stage, enter(), leave(), offer, able, soon, near}
//     stage   null | "go" | "in" | "back" | "home"
//     offer   may a door come by itself?
//     able    is its picture there? No door comes without one.
//     soon    a door is due in a few seconds: time to fetch its picture
//     near    somebody swims at it
//     still   that picture, as soon as it is there
//     view    how it lies while a door stands there (doors.js): {still, lay}. lay = where the canvas begins on the picture, and how much of it
//             the canvas spans, both across and down
import * as THREE from "/vendor/three-160.module.js"
import {createStill} from "./door-still.js"

export const GO = 2.6, BACK = 2.2, HOME = 2.8, NEAR = .5, OUT = 16 // seconds, and where the lens comes to rest before the opening (in its radii), and metres to where it draws back
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (6 * k - 15) + 10) }
const SEATS = [-1, 1].flatMap(side => [.5, .3, .66].flatMap(x => [.34, .06, .56, -.2].flatMap(y => [30, 38, 24].map(far => [side * x, y, far])))), STAY = 16 // places in the picture where a door may stand, best first, and how long it stays with it
export const FIRST = 60, REST = 210, SOON = 12 // seconds before the first door, and between two. Whoever listens is not to be asked again and again
export const GREAT = .7, BEFORE = 12, AFTER = 26 // a door keeps away from the great moments of a song (cues.js) by this many seconds: the sea keeps its own climax

/** Would a door that comes now be in the way of a great moment? It takes a while to open, stays, and closes. */
export const climax = (cues, t) => !!cues?.some(c => c.size >= GREAT && c.t > t - BEFORE && c.t < t + AFTER)

export function create(ctx) {
  const {camera, water} = ctx, film = createStill(ctx)
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0)
  const c0 = V(), prev = V(), l0 = V(), q0 = Q(), a = V(), c = V(), to = V(), was = V(), eye = V(), body = V(), dir = V(), look = Q()
  const lens = new THREE.Frustum(), ball = new THREE.Sphere(); let age = 0, since = REST - FIRST, asked = false, side = 0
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
  // The next part of the way begins where the last one is.
  const set = stage => { door.stage = stage; age = 0; if (stage === "home") { c0.copy(eye); q0.copy(look); l0.copy(body) } }
  let now = 0, seat = null, stay = 0, blind = 0
  const door = water.door = {
    stage: null, offer: true, able: true, near: false, still: null, view: null, get soon() { return since > REST - SOON }, get age() { return age },
    /** Can somebody go in now? Only from the front, and only when nothing else has the picture. */
    get ready() { return !door.stage && there() && gate().open > .5 && calm() && dir.subVectors(camera.position, gate().at).dot(gate().N) > 1 && sees() },
    enter() { if (!door.ready) return false; door.stage = "go"; age = 0; c0.copy(camera.position); q0.copy(camera.quaternion); l0.copy(was); return true },
    leave() { if (door.stage !== "in") return false; door.stage = "back"; age = 0; return true },
  }
  // The portal asks where to open, and from then on hands us the opening to carry along.
  function open() {
    if (climax(water.cues, now)) return null // it was asked for in time and found no room until now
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
    object: film.object,
    draw() { film.draw(door, water.portal) },
    step(frame) {
      const {dt, lead, t} = frame, P = lead.position, hall = water.portal; now = t; if (!hall) return
      hall.seat = open; hall.carry = carry; const parted = there() && !seat && !door.stage && !((water.free ?? 0) > .3); if (parted && hall.state === "open" && (gate().at.distanceTo(camera.position) > 45 || !lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball.set(gate().at, gate().R * 1.5)))) hall.state = "shut" // nobody wanted it, and nobody sees it close
      age += dt; since = hall.door && hall.state !== "away" ? 0 : since + dt
      // A door is offered now and then. The room that glad songs visit (director.js) goes first.
      // It asks only when the frame and what stands in it have been drawn once: a door never makes the sea wait.
      const due = door.offer && door.able && door.soon, dressed = due && film.ready(door.still), framed = due && hall.ready(), stands = dressed && framed
      if (stands && !door.stage && (hall.state === "away" || !hall.door && !hall.lead && !hall.cam && gate()?.at.distanceTo(P) > 70) && since > REST && hall.mood === undefined && calm() && !climax(water.cues, t)) { hall.mood = "door"; hall.call(); asked = true }
      if (asked && hall.state === "open" && hall.door) { asked = false; if (hall.mood === "door") hall.mood = undefined }
      // Nobody falls into a game by accident: a door lets in whoever touched it, or whoever steers through it. The portal never counts
      // anybody as being inside, for there is no inside.
      hall.enter = false; const steers = (water.free ?? 0) > .3 && door.able && there() && gate().open > .5 && calm(); door.near = false
      if (!door.stage) {
        let through = false
        if (steers) {
          gate().local(P, a); if (side > 0 && a.z <= 0 && gate().within(a.x, a.y)) through = true; side = a.z
          door.near = a.z > 0 && a.z < 22 && Math.hypot(a.x, a.y) < 9 && lead.velocity.dot(gate().N) < 0
        } else side = 0
        if (!through) { was.copy(P); body.copy(P); return }
        door.stage = "go"; age = side = 0; c0.copy(water.shown?.p ?? camera.position); q0.copy(water.shown?.q ?? camera.quaternion); l0.copy(P)
      }
      const R = gate().R, before = prev.copy(body)
      if (door.stage === "go") {
        const k = clamp(age / GO), span = c0.distanceTo(gate().at)
        curve(c0, axis(clamp(span * .5, 4, 20), a), axis(R * NEAR, c), smooth(0, 1, k), eye)
        // The lead goes first, so that everybody sees somebody go in before they do.
        curve(l0, axis(gate().local(l0, a).z > 0 ? 4 : -4, a), axis(-14, c), smooth(0, 1, Math.min(1, k * 1.3)), body)
        facing(eye, axis(-20, to), look); camera.quaternion.copy(q0).slerp(look, smooth(0, .55, k))
        if (!there()) set("home") // the opening went away under them, as when a dive takes the picture: back to the sea
        else if (k >= 1) set("in")
      } else if (door.stage === "in") {
        axis(R * NEAR, eye); axis(-14, body); facing(eye, axis(-20, to), look); camera.quaternion.copy(look)
      } else {
        // Out again, the way they came: the lens draws back, the picture is an opening in the sea again, and the lead comes out of it.
        const k = door.stage === "home" ? 1 : clamp(age / BACK); axis(R * NEAR + (OUT - R * NEAR) * smooth(0, 1, k), eye)
        curve(axis(-6, c), axis(2, a), axis(8, to).addScaledVector(gate().X, 2.4), smooth(0, 1, Math.min(1, k * 1.15)), body); facing(eye, axis(-20, to), look)
        if (k >= 1 && door.stage === "back") set("home")
        if (door.stage === "home") { // and the director's own flight takes over
          const h = smooth(0, 1, age / HOME); eye.copy(c0).lerp(camera.position, h); body.copy(l0).lerp(P, h); look.copy(q0).slerp(camera.quaternion, h)
          if (age >= HOME) { door.stage = null; since = 0; return }
        }
        camera.quaternion.copy(look)
      }
      camera.position.copy(eye); camera.updateMatrixWorld(); P.copy(body); lead.velocity.subVectors(body, before).divideScalar(dt)
      if (lead.velocity.lengthSq() > .5) lead.forward.lerp(dir.copy(lead.velocity).normalize(), dt * 4).normalize()
    },
    dispose() { film.dispose(); delete water.door },
  }
}
