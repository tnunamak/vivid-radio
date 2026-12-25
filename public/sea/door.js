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
const FIRST = 9, REST = 45 // seconds before the first door, and between two

export function create({camera, water}) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0)
  const c0 = V(), prev = V(), l0 = V(), q0 = Q(), a = V(), c = V(), to = V(), was = V(), eye = V(), body = V(), dir = V(), look = Q()
  let age = 0, since = REST - FIRST, asked = false
  const gate = () => water.portal?.gate, there = () => water.portal?.state === "open" && !!water.portal.door
  const calm = () => !water.dive?.active && !(water.dive?.k > 0) && !water.plane?.active
  // A point on the opening's axis: metres in front of it, or behind it when negative.
  const axis = (d, out) => out.copy(gate().at).addScaledVector(gate().N, d)
  const curve = (from, middle, end, k, out) => out.copy(from).multiplyScalar((1 - k) ** 2).addScaledVector(middle, 2 * k * (1 - k)).addScaledVector(end, k * k)
  const facing = (from, at, out) => out.setFromRotationMatrix(m4.lookAt(from, at, UP))
  const door = water.door = {
    stage: null, offer: true, get age() { return age },
    /** Can somebody go in now? Only from the front, and only when nothing else has the picture. */
    get ready() { return !door.stage && there() && gate().open > .5 && calm() && !water.portal.lead && !water.portal.cam && dir.subVectors(camera.position, gate().at).dot(gate().N) > 1 },
    enter() { if (!door.ready) return false; door.stage = "go"; age = 0; c0.copy(camera.position); q0.copy(camera.quaternion); l0.copy(was); return true },
    leave() { if (door.stage !== "in") return false; door.stage = "back"; age = 0; l0.copy(body); return true },
  }
  return {
    step(frame) {
      const {dt, lead} = frame, P = lead.position, room = water.portal; if (!room) return
      age += dt; since = room.door && room.state !== "away" ? 0 : since + dt
      // A door is offered now and then. The room that glad songs visit (director.js) goes first.
      if (door.offer && !door.stage && room.state === "away" && since > REST && room.mood === undefined && calm()) { room.mood = "door"; room.call(); asked = true }
      if (asked && room.state === "open") { asked = false; if (room.mood === "door") room.mood = undefined }
      // Nobody falls into a game by accident: a door lets through whoever asked, or whoever steers.
      const steers = (water.free ?? 0) > .3; room.enter = !!door.stage || steers
      if (!door.stage) {
        if (there() && steers && room.lead && calm()) { door.stage = "go"; age = 0; c0.copy(camera.position); q0.copy(camera.quaternion); l0.copy(P) }
        else { was.copy(P); body.copy(P); return }
      }
      const N = gate().N, before = prev.copy(body)
      if (door.stage === "go") {
        const k = clamp(age / GO), e = smooth(0, 1, k), span = c0.distanceTo(gate().at)
        curve(c0, axis(clamp(span * .5, 4, 20), a), axis(-DEEP, c), e, eye)
        // The lead goes first, so that everybody sees somebody go through before they do.
        curve(l0, axis(4, a), axis(-DEEP - 9, c), smooth(0, 1, Math.min(1, k * 1.3)), body)
        facing(eye, axis(-DEEP - 20, to), look); camera.quaternion.copy(q0).slerp(look, smooth(0, .55, k))
        if (k >= 1 && room.cam && room.lead) { door.stage = "in"; age = 0 }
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
