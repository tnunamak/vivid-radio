// A PICTURE OF TWO: the jellyfish and the one thing she swims to. Whoever has something great to show (night-stage.js a world, far-thing.js a far shape) borrows the lens with this, and gives it back.
// The director goes on with his own lens meanwhile (own.kept, director.js), so nothing has to be put back.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** Takes a lens round the jellyfish from where it stands (k 0) to another stand (k 1), and back. It goes in an arc about her, so she keeps her place in the picture on the whole way.
 *  Two lenses that face each other have two ways round that are as short as each other. It stays on the side that it once took: else the picture would leap from one to the other. */
export function createSwing(THREE) {
  const V = () => new THREE.Vector3(), o = V(), m = V(), t = V(), up = V().set(0, 1, 0), turn = new THREE.Quaternion(), lift = new THREE.Quaternion(), rest = new THREE.Quaternion(), full = new THREE.Quaternion(), none = new THREE.Quaternion(), TAU = Math.PI * 2; let way = null
  const at = (yaw, pitch, out) => out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  return {
    /** It has let go: the next time it takes the shorter way again. */
    free() { way = null },
    /** to: unit vector from her to the other stand, far: its distance, q: how the lens is turned there. */
    move(camera, P, to, far, q, k) {
      o.subVectors(camera.position, P); const near = Math.max(1e-3, o.length()); o.divideScalar(near)
      const yaw = Math.atan2(o.x, o.z), pitch = Math.asin(clamp(o.y, -1, 1)), high = Math.asin(clamp(to.y, -1, 1)); let d = Math.atan2(to.x, to.z) - yaw; d -= TAU * Math.round((d - (way ?? 0)) / TAU); way = d
      const round = (s, out) => { turn.setFromAxisAngle(up, d * s); m.copy(o).applyQuaternion(turn); at(yaw + d * s, pitch + (high - pitch) * s, t); return out.copy(lift.setFromUnitVectors(m, t)).multiply(turn) }
      round(1, full).multiply(camera.quaternion); rest.copy(q).multiply(full.invert()); if (rest.w < 0) rest.set(-rest.x, -rest.y, -rest.z, -rest.w) // what is left when it has come round: where in the picture she stands there
      round(k, full); camera.position.copy(P).addScaledVector(t, Math.exp(Math.log(near) + (Math.log(far) - Math.log(near)) * k)); camera.quaternion.premultiply(full).premultiply(none.identity().slerp(rest, k)); camera.updateMatrixWorld()
    },
  }
}

/** The lens for both. gaze: where the picture looks; it turns like something with weight. */
export function createPair(THREE) {
  const V = () => new THREE.Vector3(), swing = createSwing(THREE), gaze = V().set(0, 0, -1), up = V().set(0, 1, 0), none = V(), right = V(), high = V(), to = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), euler = new THREE.Euler(); let speed = 0
  return {
    gaze, free: swing.free,
    /** Turns the gaze to the unit vector `dir`, never faster than `most` radians a second. */
    turn(dt, dir, most) { const off = gaze.angleTo(dir); speed += (Math.min(most, off * 1.1) - speed) * Math.min(1, dt * 2); if (off > 1e-4) gaze.lerp(dir, Math.min(1, speed * dt / off)).normalize() },
    /** What lies along the gaze stands at hx, hy in the picture (-1..1) and the jellyfish P at lx, ly, d metres before the lens. k: 0 the lens as it is, 1 all of this. */
    take(camera, P, d, hx, hy, lx, ly, k) {
      const tan = Math.tan(camera.fov * Math.PI / 360); right.crossVectors(gaze, up).normalize(); high.crossVectors(right, gaze)
      to.copy(gaze).multiplyScalar(-d).addScaledVector(right, (hx - lx) * tan * camera.aspect * d).addScaledVector(high, (hy - ly) * tan * d); const far = to.length(); to.divideScalar(far)
      q.setFromRotationMatrix(m4.lookAt(none, gaze, up)); q.multiply(q2.setFromEuler(euler.set(-Math.atan(hy * tan), Math.atan(hx * tan * camera.aspect), 0, "YXZ"))); swing.move(camera, P, to, far, q, k)
    },
  }
}
