// The listener's hand on the lens. The director flies on as if nobody touched it (it keeps its own copy of the camera), and this
// part swings the finished view round the lead, nearer or further. The lead therefore stays where the director put it in the picture.
// Let go and the view glides back. With no hand on it nothing here changes a single number.
import * as THREE from "/vendor/three-160.module.js"

const REST = 3.5, STEEP = 1.15, NEAR = .5, FAR = 2.2, BARE = 1.2, CLOSE = 3 // seconds, radians, times the distance twice, metres from solids and from the lead
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => (x = clamp(x, 0, 1)) * x * (3 - 2 * x)

/** What the hand asks for: turn and tilt in radians, zoom as the log of how much further away. Knows no camera, so it can be tested alone. */
export function createHand() {
  const now = {turn: 0, tilt: 0, zoom: 0}, speed = {turn: 0, tilt: 0, zoom: 0}, want = {turn: 0, tilt: 0, zoom: 0}
  let held = false, idle = REST
  return {
    now, get held() { return held }, get busy() { return held || idle < REST },
    get still() { return !held && Object.values(now).every(x => x === 0) },
    hold() { held = true; idle = 0; for (const k in want) want[k] = now[k] },
    move(turn, tilt) { idle = 0; want.turn += turn; want.tilt = clamp(want.tilt + tilt, -2 * STEEP, 2 * STEEP) },
    zoom(times) { if (!(times > 0)) return; idle = 0; want.zoom = clamp(want.zoom + Math.log(times), Math.log(NEAR), Math.log(FAR)) },
    /** @param {number} turn @param {number} tilt how fast the hand was going, in radians a second: a flick glides on a little */
    release(turn = 0, tilt = 0) { if (!held) return; held = false; idle = 0; want.turn += clamp(turn, -5, 5) * .22; want.tilt += clamp(tilt, -4, 4) * .18 },
    home() { held = false; idle = REST },
    step(dt) {
      if (!held) idle += dt
      const back = !held && idle >= REST
      if (back && Math.abs(now.turn) > Math.PI) { const n = Math.round(now.turn / (2 * Math.PI)) * 2 * Math.PI; now.turn -= n; want.turn -= n } // the short way home
      const w = held ? 26 : back ? .85 : 7
      for (const k in now) {
        const goal = back ? 0 : want[k]
        speed[k] += ((goal - now[k]) * w * w - 2 * w * speed[k]) * dt / (1 + 2 * w * dt); now[k] += speed[k] * dt
        if (back && Math.abs(now[k]) < 2e-4 && Math.abs(speed[k]) < 2e-4) now[k] = speed[k] = 0
      }
      if (back) Object.assign(want, now)
    },
  }
}

export function create({camera, water}) {
  const hand = createHand(), V = () => new THREE.Vector3(), arm = V(), side = V(), dir = V(), UP = new THREE.Vector3(0, 1, 0), swing = new THREE.Quaternion(), tip = new THREE.Quaternion()
  let reach = -1 // metres free of solids along the arm, softened
  return {
    hand,
    step(frame) {
      hand.step(frame.dt)
      const by = 1 - smooth(water.dive?.k ?? 0) // the plunge into the bell has one way in
      if (hand.still || by <= 0) { reach = -1; return }
      const P = frame.lead.position, {now} = hand, much = smooth((Math.abs(now.turn) + Math.abs(now.tilt) + Math.abs(now.zoom)) * by / .2)
      arm.subVectors(camera.position, P); const d = arm.length(); if (d < .5) return
      const high = Math.asin(clamp(arm.y / d, -1, 1)), tilt = clamp(high + now.tilt * by, Math.min(high, -STEEP), Math.max(high, STEEP)) - high
      swing.setFromAxisAngle(UP, now.turn * by); side.crossVectors(arm, UP).normalize(); tip.setFromAxisAngle(side, tilt); swing.multiply(tip)
      dir.copy(arm).applyQuaternion(swing).divideScalar(d)
      const far = Math.max(d * Math.exp(now.zoom * by), Math.min(d, CLOSE))
      // From the lead outwards: the lens stops in front of whatever stands there, at once when it nears and slowly when it opens again.
      let free = far; for (let r = Math.min(2, far); r < far; r += .5) if ((water.clear?.(P.x + dir.x * r, P.y + dir.y * r, P.z + dir.z * r) ?? 99) < BARE) { free = Math.max(Math.min(d, CLOSE), r - .5); break }
      if (reach < 0) reach = Math.max(d, free)
      reach += (free - reach) * Math.min(1, frame.dt * (free < reach ? 9 : 1.6))
      const l = far + (Math.min(far, reach) - far) * much
      camera.position.copy(P).addScaledVector(dir, l); camera.quaternion.premultiply(swing); camera.updateMatrixWorld()
    },
  }
}
