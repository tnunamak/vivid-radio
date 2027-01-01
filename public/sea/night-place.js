// A world that is a place in the sea. Nothing opens: it stands out there in the haze, seen by the same lens as all else, she swims to its gate and through it, and its own ground and sky close
// round her. Afterwards they open again, and it is left standing where she came out of it, with its light on.
//
// A world offers it with `place`:
//   gate             [x, y, z] in its own metres: the middle of its gate, which faces +z. One of its metres is one of ours
//   box              [x0, y0, z0, x1, y1, z1]: what of it is seen from outside
//   stay             set here: after its great moment it holds its last picture, and does not go back to its first
//   see(eye, own, open, she)  the eye it is drawn with now. own: 1 as the world itself wants it, 0 as the sea's lens stands. open: 0 only its walls, 1 its ground and its sky too. she: where the jellyfish is in the world, by the sea's measure. Called before and after each picture
// This file knows where the two stand to each other, and lays the picture of the one over the other.
export const STOP = 12, WIDEN = 36, IN = 4.5, OUT = 7 // metres from the gate to the lens where she is in, and where its ground and sky begin to grow; seconds from the sea's lens to the world's own, and back

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
/** How much of it the haze leaves, at so many metres. */
export const clear = d => .34 + .66 * smooth(150, 38, d)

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

export function createPlace(THREE) {
  const V = () => new THREE.Vector3(), u = {uPicture: {value: null}, uSize: {value: new THREE.Vector2(1, 1)}, uBox: {value: new THREE.Vector4(-1, -1, 1, 1)}, uClear: {value: 1}, uGlow: {value: new THREE.Vector4(0, 0, 1, 0)}, uTint: {value: new THREE.Color()}, uDepth: {value: .5}}
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthFunc: THREE.LessEqualDepth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "uniform vec4 uBox; uniform float uDepth; void main(){ gl_Position=vec4(mix(uBox.xy,uBox.zw,position.xy*.5+.5),uDepth*2.-1.,1.); }",
    fragmentShader: "uniform sampler2D uPicture; uniform vec2 uSize; uniform float uClear; uniform vec4 uGlow; uniform vec3 uTint; void main(){ vec2 v=gl_FragCoord.xy/uSize; vec4 c=texture2D(uPicture,v)*uClear; vec2 g=(v*2.-1.-uGlow.xy)*vec2(uSize.x/uSize.y,1.)/uGlow.z; float r=dot(g,g); c.rgb+=uTint*uGlow.w*(.34*exp(-r*3.)+.55*exp(-sqrt(r+.02)*2.6)); if(c.a+c.r+c.g+c.b<.003)discard; gl_FragColor=c; }"}))
  sheet.renderOrder = -31; sheet.frustumCulled = sheet.visible = false; sheet.userData.shadow = false
  const gate = V(), at = V(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), up = V().set(0, 1, 0), a = V(), b = V(), q = new THREE.Quaternion(), own = {p: V(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), i: new THREE.Matrix4(), w: new THREE.Matrix4()}
  const now = V(), last = V(), speed = V(), from = V(), dash = V(); let known = false
  const face = yaw => { turn.setFromAxisAngle(up, yaw); back.copy(turn).invert() }, yawOf = d => Math.atan2(-d.x, -d.z)
  const over = camera => now.copy(camera.position).sub(at).applyQuaternion(back).add(gate) // where the sea's lens stands in the world
  const she = V(), place = {
    /** Where something of the sea stands in the world. The same vector each time. */
    where(p) { return she.copy(p).sub(at).applyQuaternion(back).add(gate) },
    sheet, u, at, box: [0, 0, 0, 1, 1, 1],
    /** It stands at `to`, and its gate looks to where she comes from. */
    stand(world, to, along) { gate.set(...world.gate); place.box = world.box; at.copy(to); face(yawOf(along)); known = false },
    /** The lens of this step, so that it is known how fast it goes. */
    step(camera, dt) { over(camera); if (known) speed.lerp(a.subVectors(now, last).divideScalar(dt), .2); else speed.set(0, 0, 0); last.copy(now); known = true },
    /** Through the gate: from here the sea's lens goes over into the world's own. */
    enter() { from.copy(last); dash.copy(speed) },
    /** Out again: the sea is laid round the world so that nothing in the picture moves. */
    leave(eye, camera) { camera.getWorldDirection(a); eye.getWorldDirection(b); face(yawOf(a) - yawOf(b)); at.copy(camera.position).sub(a.copy(eye.position).sub(gate).applyQuaternion(turn)); known = false },
    /** The world's eye, k: 0 where the sea's lens is .. 1 its own; t: seconds since she is in, or null. Returns what puts it back. */
    look(eye, camera, k, t = null) {
      own.p.copy(eye.position); own.q.copy(eye.quaternion); own.m.copy(eye.projectionMatrix); own.i.copy(eye.projectionMatrixInverse); own.w.copy(eye.matrixWorld)
      if (k < 1) {
        over(camera); q.copy(back).multiply(camera.quaternion)
        if (t === null) eye.position.lerpVectors(now, own.p, k)
        else for (const [c, T] of [["x", IN * .5], ["y", IN * .36], ["z", IN]]) { const s = clamp(t / T), s2 = s * s, s3 = s2 * s; eye.position[c] = from[c] * (2 * s3 - 3 * s2 + 1) + dash[c] * (s3 - 2 * s2 + s) * T + own.p[c] * (3 * s2 - 2 * s3) } // it comes in with the speed it has, and comes to rest at its own
        eye.quaternion.copy(q).slerp(own.q, k); for (const i of [0, 5, 8, 9]) eye.projectionMatrix.elements[i] += (camera.projectionMatrix.elements[i] - eye.projectionMatrix.elements[i]) * (1 - k)
        // From far off the depths of its walls and of what lies behind them would fall together, if sight began right at the glass
        if (t === null) { const m = eye.projectionMatrix.elements, far = eye.far, near = Math.max(eye.near, Math.min(3, (eye.position.distanceTo(gate) - 12) * .03)); m[10] = -(far + near) / (far - near); m[14] = -2 * far * near / (far - near) }
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert(); eye.updateMatrixWorld()
      }
      return () => { eye.position.copy(own.p); eye.quaternion.copy(own.q); eye.projectionMatrix.copy(own.m); eye.projectionMatrixInverse.copy(own.i); eye.updateMatrixWorld() }
    },
    /** What of the picture it takes up: [x0, y0, x1, y1] from -1 to 1, null if it is out of it. */
    bounds(camera, pad = .02) {
      const [x0, y0, z0, x1, y1, z1] = place.box; let l = 9, r = -9, d = 9, h = -9, behind = 0
      for (let i = 0; i < 8; i++) {
        a.set(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0).sub(gate).applyQuaternion(turn).add(at).applyMatrix4(camera.matrixWorldInverse); if (-a.z < .5) { behind++; continue }
        a.applyMatrix4(camera.projectionMatrix); l = Math.min(l, a.x); r = Math.max(r, a.x); d = Math.min(d, a.y); h = Math.max(h, a.y)
      }
      if (behind) return behind === 8 ? null : [-1, -1, 1, 1]
      l = clamp(l - pad, -1, 1); r = clamp(r + pad, -1, 1); d = clamp(d - pad, -1, 1); h = clamp(h + pad, -1, 1); return r - l > .002 && h - d > .002 ? [l, d, r, h] : null
    },
    dispose() { sheet.geometry.dispose(); sheet.material.dispose() },
  }
  return place
}
