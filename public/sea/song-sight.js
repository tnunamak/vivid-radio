// Whether a kind of piece of the song's building can give a dot at all. Each kind is one call for the card, in the picture and in each
// picture of the light, and most of them gave none: their arch stands at the edge of the picture and the piece itself outside it, or
// the building gives way there (WAY in song-form.js) and the piece has no size. So the kind is left out when none of its pieces can show.
// Each answer is a ball round the piece, never too small. One piece that can show is enough, so a kind in full view costs one look.
import * as THREE from "/vendor/three-160.module.js"
const {abs, cos, sin, max, min, hypot} = Math, AT = [0, .2, .4, .6, .8, 1]

export function createSight(own, water) {
  const ball = new THREE.Sphere(), lens = new THREE.Frustum(), eye = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), low = new THREE.Vector3(), high = new THREE.Vector3(), mid = new THREE.Vector3(), half = new THREE.Vector3()
  const curve = (a, side, v, out) => { const L = side > 0 ? a.R : a.L, k = a.land - a.lift, x = a.lift + k * v, d = a.crown - L * (cos(a.lift) - cos(x)) / k, o = side * L * (sin(x) - sin(a.lift)) / k, C = cos(a.roll), S = sin(a.roll), r = d * S + o * C; return out.set(a.px - a.hs * r, a.py + d * C - o * S, a.pz + a.hc * r) } // hc, hs: the way it faces now, also in the flight
  const round = (a, side, from, to) => { for (const v of AT) { curve(a, side, from + (to - from) * v, p); low.min(p); high.max(p) } }
  const boxed = more => { ball.center.addVectors(low, high).multiplyScalar(.5); ball.radius = low.distanceTo(high) * .5 + more; return true }

  // The most that beside() in song-form.js can be anywhere within r of a place. 9 = it may be out of the way.
  const beside = (at, c, size, behind, r) => { q.subVectors(c, eye); const L = max(q.length(), .01); q.divideScalar(L); mid.subVectors(at, eye); const t = mid.dot(q); if (t - r <= 0 || t + r >= L + behind) return 9; return (mid.addScaledVector(q, -t).length() + r) / max(size * (t - r) / L, 1e-3) }
  const lead = (at, r) => { const hero = water.uniforms.uHeroPos.value, trail = own.uTrail.value, back = own.uBack.value; return min(beside(at, hero, 2, back, r), beside(at, trail, 2, back, r), beside(at, half.addVectors(hero, trail).multiplyScalar(.5), 2, back, r)) }
  // slim() is nought there, so a rib has no thickness; and room(), so what hangs on this place has no size
  const thin = (at, r) => at.distanceTo(eye) + r < own.uGive.value * .9 - .01 || lead(at, r) < 1.34
  const none = (at, r) => thin(at, r) || own.uStageOn.value >= 1 && beside(at, own.uStage.value, own.uStage.value.w, 0, r) < .99

  /** Puts the ball round the piece x of arch a (the lists that song.js makes). false = it has no size. light = for the light's picture:
   *  that shader throws nothing away (discard), so a wall that has not grown yet still casts its thin edge. */
  const place = (a, x, light) => {
    const [name, , side, from, to, b0, , b2] = x, b = a.next, L = side > 0 ? a.R : a.L
    low.setScalar(1e9); high.setScalar(-1e9); const set = a.set * (1 - a.gone), both = b ? min(set, b.set * (1 - b.gone)) : 0 // as song.js hands them to the card
    if (name === "rib") { let all = true; for (let i = 0; all && i <= 12; i++) all = thin(curve(a, side, -.012 + i / 12 * 1.047, ball.center), L * .045); if (all) return false; round(a, side, -.012, 1.035); return boxed(.6 + .02 * L + (.62 + .25 * (b0 + (a.swell ?? 0))) * 2.6) }
    if (name === "wall" || name === "lace") { if (name === "wall" ? !light && both * 1.35 - .12 <= from : both * 1.5 - .45 - (1 - to) * .3 <= .35) return false // not grown yet
      if (name === "wall") { curve(a, side, (from + to) / 2, ball.center); ball.center.add(curve(b, side, (from + to) / 2, p)).multiplyScalar(.5); if (lead(ball.center, .02) < 1.48) return false } // it folds away as a whole
      round(a, side, from - .14, to); round(b, side, from - .14, to); const wide = hypot(a.px - b.px, a.py - b.py, a.pz - b.pz) + abs(a.R - b.R) + abs(a.L - b.L) + abs(a.crown - b.crown); return boxed(.4 + .02 * L + abs(b2) * wide + (name === "lace" ? b0 * 3 : 0)) }
    if (name === "stair") { if (a.stair + a.grow * .35 <= .05) return false
      low.set(0, 0, 0); for (const k of [1, -1]) low.add(curve(a, k, 1, p)); high.set(0, 0, 0); for (const k of [1, -1]) high.add(curve(b, k, 1, p)); low.multiplyScalar(.5); high.multiplyScalar(.5)
      let all = true; for (let i = 0; all && i < 5; i++) all = none(ball.center.lerpVectors(low, high, i / 5 + .1), .75); if (all) return false; low.setScalar(1e9); high.setScalar(-1e9); for (const y of [a, b]) for (const k of [1, -1]) { curve(y, k, 1, p); low.min(p); high.max(p) } return boxed(1.2 + b0 * .6 + .1 * low.distanceTo(high)) }
    if (name === "spire") { if (set <= .45) return false; curve(a, side, from, ball.center); ball.radius = .5 + b0 * (1.2 + .6 * abs(b2)) + 2.2 * x[6]; return !none(ball.center, .02) }
    if (name === "bloom") { if (set <= .55) return false; curve(a, side, from, ball.center); ball.radius = 1.9 + b0 * 1.6; return !none(ball.center, .02) }
    if (name === "lamp") { // side = how far across, from = how far down its thread
      const s = min(1, max(0, (set - .3) / .6)), g = s * s * (3 - 2 * s); if (!g) return false
      curve(a, 1, 0, ball.center); const C = cos(a.roll), S = sin(a.roll), down = from * g + .2, across = side * C - down * S, sways = .036 * from + .02
      ball.center.x += a.hc * b2 - a.hs * across; ball.center.y -= side * S + down * C; ball.center.z += a.hs * b2 + a.hc * across
      ball.radius = sways + max(b0, ball.center.distanceTo(eye) * .0017) * 1.8; return !none(ball.center, sways) }
    ball.radius = 1e9; return true }
  return {
    place, ball,
    look(camera, sight) { lens.setFromProjectionMatrix(sight); eye.copy(camera.position) },
    /** Can this piece show in the picture? */
    shows(a, x) { if (!place(a, x)) return false; let out = 0; for (let i = 0; i < 4; i++) out = max(out, -ball.radius - lens.planes[i].distanceToPoint(ball.center))
      if (out > 0) { if (out > 14) return false; const d = ball.center.distanceTo(water.uniforms.uHeroPos.value); if (out > (water.pulse?.reach(max(0, d - ball.radius), d + ball.radius) ?? 0)) return false } // the drums may carry it in (pulse.js)
      return ball.center.distanceTo(eye) + ball.radius > own.uGive.value * .95 && lead(ball.center, ball.radius) >= .99 }, // else all of it melted, or is wholly in the way (yield1)
    /** Can it throw a shadow into this picture of the light? */
    casts: (a, x, sees) => place(a, x, true) && sees(ball.center, ball.radius),
  }
}
