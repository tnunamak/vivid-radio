// How a great animal travels. It is a body with its own place and heading in the world, never moved, only steered: it turns slowly,
// speeds up slowly and goes round anything solid. What it follows is one long arc past the lead, drawn new each time by the seed:
// across, overhead, underneath, up from the deep, or straight out of the distance. The quiet keeps the arc far off, a shape in the haze.
import {look, sees} from "./life-sight.js"

const TAU = Math.PI * 2, MIDDLE = .46, FAR = 1.45 // at a big moment: where it is in its arc, and how much further off, so that the whole of it is in the picture
// each arc: from, by, to, in metres as (right, up, beyond the lead) of the view. `by` is multiplied by how near the pass may come.
const arcs = [[[-46, 9, 30], [-2, 3, 14], [44, 12, 32]], [[16, -14, 62], [7, 8, 11], [-16, 24, -36]], [[-34, -24, 40], [3, -8, 13], [38, 2, 10]], [[18, -44, 34], [8, 0, 14], [-10, 42, 30]], [[-24, 14, 64], [-10, 1, 11], [-24, -16, -30]], [[40, -14, 44], [0, -4, 15], [-42, 10, 26]]]

// the whale's own: behind the lead or over it, through the middle of the picture, so that the lead is seen against it
export const great = [[[-44, 10, 32], [0, 2.2, 13], [44, 1, 28]], [[30, 16, 54], [1.5, 6, 10.5], [-34, 2, -20]], [[-34, -14, 46], [-1.5, 2.8, 13.5], [38, 14, 26]], [[44, -6, 38], [1.5, 1.6, 14], [-44, 9, 26]], [[-18, 14, 62], [3, 6.2, 10], [16, 8, -40]]]

export function createPass(ctx, {speed, length, turn: most, open, first = 0, arcs: ways = arcs, keep: berth = length * .5 + 2.5, rest = [5, 17], shade = false, wake = false}) {
  const {THREE, random, water} = ctx, V3 = () => new THREE.Vector3(), pos = V3(), dir = new THREE.Vector3(1, 0, 0), goal = V3(), want = V3(), up = new THREE.Vector3(0, 1, 0), side = V3(), old = V3(), carry = V3(), aside = V3(), lure = V3(), pull = V3(), duck = V3(), slip = V3(), giant = V3(), los = V3(), rt = V3(), hi = V3(), spots = [], order = ways.map((_, i) => i)
  for (let j = order.length - 1; j > 0; j--) { const k = Math.floor(random() * (j + 1)); [order[j], order[k]] = [order[k], order[j]] }
  let go = 0, wait = first, near = 0, arc = null, mirror = random() < .5 ? 1 : -1, turned = 0, pick = 0, pace = speed, alive = false, long = 100
  const point = (g, view, L, out) => { const a = 1 - g, w = (i, k) => arc[i][k], c = [0, 1, 2].map(k => { const by = w(1, k) * (shade && k < 2 ? 1 : near), mid = 2 * by - .5 * (w(0, k) + w(2, k)); return a * a * w(0, k) + 2 * a * g * mid + g * g * w(2, k) }); return out.copy(L).addScaledVector(view.R, c[0] * mirror * view.wide).addScaledVector(view.U, c[1]).addScaledVector(shade ? view.A : view.B, c[2]).addScaledVector(lure, Math.sin(Math.PI * Math.min(1, Math.max(0, g)))).add(duck) }
  // riding: for a while the arc stands still and the animal weaves in the water the lead leaves behind, leaning into every turn
  const way = V3(), side2 = V3(), eye = V3(); let ride = 0, rode = false, hook = 0, weave = random() * 6
  const path = (g, view, lead, camera, out, on) => { point(g, view, lead.position, out); if (hook < .001) return out
    side2.crossVectors(way, up).normalize(); const w = weave + on * .22, h = hook * hook * (3 - 2 * hook), q = eye.copy(lead.position).addScaledVector(way, on - 7.2).addScaledVector(side2, Math.sin(w) * 3.4); q.y += 1.3 + .8 * Math.sin(w * 2 + 1)
    out.lerp(q, h); side2.copy(camera.position).sub(lead.position); const len = side2.length(); side2.divideScalar(len); eye.copy(out).sub(lead.position); const al = eye.dot(side2); if (al > 0) { eye.addScaledVector(side2, -al); const d = eye.length(), room = 7.6 * Math.min(1, al / 2); if (d < room) { if (d < .1) eye.copy(view.R).multiplyScalar(.1); out.addScaledVector(eye, (room - d) / Math.max(d, .1) * h) } } return out }
  // As the viewer sees it, no great animal ever lies across the giant's face or hand. The giant turns, so what is kept free is the whole
  // upright column those sweep through, 8 to 40 m above its middle. The animal passes over or under it, and gives way before it touches.
  let known = false, flee = 0
  const find = L => { known = false; let c = water.places ? water.places(L.x, L.y, L.z, 150, spots) : 0; if (typeof c !== "number") c = spots.length; for (let i = 0; i < c; i++) if (String(spots[i].id).startsWith("figure")) { giant.set(spots[i].x, spots[i].y + 24, spots[i].z); known = true; return } }
  const giveWay = (C, dt) => {
    let need = 0; if (known) { los.copy(giant).sub(C); const D = los.length(); los.divideScalar(Math.max(D, 1)); rt.crossVectors(los, up).normalize(); hi.crossVectors(rt, los); const half = 17 / Math.max(D - 17, 12); let over = 0, under = 0
      for (let i = -4; i <= 4; i++) { eye.copy(pos).addScaledVector(dir, i / 8 * length).sub(C); const z = eye.dot(los); if (z < 1 || z > D + 17) continue; const size = length * .17 / z + .22, x = eye.dot(rt) / z, y = eye.dot(hi) / z; if (Math.abs(x) > half + size) continue; over = Math.max(over, (half + size - y) * z); under = Math.max(under, (half + size + y) * z) }
      if (over > 0 && under > 0) { if (!flee) flee = over < under ? 1 : -1; need = flee > 0 ? over : under } }
    if (!need) flee = 0
    want.copy(hi).multiplyScalar(flee * Math.min(6, need * 1.3)); slip.addScaledVector(want.sub(slip), Math.min(1, dt * 1.6)); duck.addScaledVector(slip, dt); if (!need) duck.multiplyScalar(1 - dt * .12); pos.addScaledVector(slip, dt)
  }
  let thrust = 0, begin = .12
  const pass = {
    meet: null, // frame.t at which it should be in the middle of its arc, where it is seen best
    heavy: 0, // 0 it glides along evenly, 1 its own strokes carry it: push() is one of them, in metres a second
    push(v) { thrust += v }, get thrust() { return thrust },
    get riding() { return hook },
    leave: false, // no longer wanted: it hurries along its way and out
    come(from = .12) { wait = 0; begin = from }, // the next one starts at once, so far along its way
    drop() { if (alive) { alive = false; wait = Math.max(wait, 8 + random() * 8) } }, // the lead has gone to another place altogether
    pos, dir, roll: 0, turn: 0, pace, get out() { return alive }, get go() { return go }, get near() { return near },
    step({dt, lead, camera, life, n, t}, view, hold = false) {
      if (n % 20 === 0) find(lead.position)
      if (!alive) { wait -= dt; if (wait > 0 || hold) return
        // One great thing at a time. At a big moment only one that the picture really shows (or soon will) may stand in its way.
        if (shade && known) { los.copy(giant).sub(camera.position); const D = Math.max(1, los.length()), off = Math.acos(Math.max(-1, Math.min(1, los.dot(view.B) / D))); if (off < (pass.meet === null ? Math.PI / 3 : .56 + Math.atan(24 / D))) return }
        duck.set(0, 0, 0); slip.set(0, 0, 0); flee = 0
        alive = true; lure.set(0, 0, 0); pull.set(0, 0, 0); carry.copy(lead.velocity); aside.set(0, 0, 0); arc = ways[order[pick++ % order.length]]; mirror = -mirror; go = n < 3 ? .3 : begin; begin = .12; near = open(life) * (pass.meet === null ? 1 : FAR); long = 0; const a = V3(), b = V3(); point(0, view, lead.position, a); for (let i = 1; i <= 12; i++) { point(i / 12, view, lead.position, b); long += a.distanceTo(b); a.copy(b) }
        point(go, view, lead.position, pos); point(go + .03, view, lead.position, goal); dir.copy(goal).sub(pos).normalize(); turned = 0; pace = speed; thrust = 0; ride = 0; rode = false; hook = 0 }
      const fast = lead.velocity.length(); if (wake) { if (fast > .05) way.lerp(side.copy(lead.velocity).divideScalar(fast), dt * 1.5).normalize(); if (!rode && go > .4 && fast > .6) { rode = true; ride = 14 } if (pass.leave) ride = Math.min(ride, 0); ride -= dt; weave += dt * .62; hook = Math.min(1, Math.max(0, hook + (ride > 0 ? dt * .4 : -dt * .3))) }
      if (go < .42) near += (open(life) * (pass.meet === null ? 1 : FAR) - near) * dt * .22
      // when a world is near, the arc leans to its lit side, so that the great shadow crosses it
      if (shade && n % 15 === 0 && water.places) { const L = lead.position, S = water.uniforms.uSun.value; let c = water.places(L.x + view.B.x * 14, L.y + view.B.y * 14, L.z + view.B.z * 14, 34, spots); if (typeof c !== "number") c = spots.length
        pull.set(0, 0, 0); point(go, view, L, side).addScaledVector(lure, -Math.sin(Math.PI * go)); for (let i = 0; i < c; i++) { const w = spots[i]; if (w.radius < 2.5 || w.radius > 22) continue; const r = w.radius + 6.5; want.set(w.x + S.x * r, w.y + S.y * r, w.z + S.z * r).sub(side); if (want.length() < 24) { pull.copy(want).clampLength(0, 8); break } } }
      lure.addScaledVector(want.copy(pull).sub(lure), dt * .3)
      path(go, view, lead, camera, want, 0); const lag = want.distanceTo(pos), even = speed / long, left = pass.meet - t, due = pass.meet !== null && left > 0 ? Math.min(2.4, Math.max(.3, (MIDDLE - go) / Math.max(left, .5) / even)) : 0; go += due ? dt * even * due : (ride > 0 ? .06 : pass.leave ? 2.6 : pass.meet !== null && left > -4 ? .55 : 1) * dt * even * (go > .92 ? .6 : 1) * Math.max(.35, Math.min(1, 1.3 - lag / 26)) // the arc waits for a body that turns slowly
      if (go > .68 && n % 30 === 0) { look(ctx, camera); if (!sees(pos.x, pos.y, pos.z, length * .6 + 4)) go = 1 } // passed and out of sight: let the next one come
      if (go >= 1) { alive = false; wait = rest[0] + random() * (rest[1] - rest[0]); return }
      path(Math.min(1, go + .09), view, lead, camera, goal, 5); want.copy(goal).sub(pos); const gap = want.length(); want.divideScalar(Math.max(gap, .1))
      // round what is solid, and never into the lens or the lead
      for (const o of [camera.position, lead.position]) { side.copy(pos).sub(o); const d = side.length(), keep = hook > .2 ? 1.8 : berth; if (d < keep + 4) want.addScaledVector(side, Math.max(0, keep + 4 - d) / 5 / Math.max(d, .1)) }
      if (water.clear) { const e = 1.5, ahead = length * .5, x = pos.x + dir.x * ahead, y = pos.y + dir.y * ahead, z = pos.z + dir.z * ahead, d = water.clear(x, y, z), room = length * .32; if (d < room) { side.set(water.clear(x + e, y, z) - d, water.clear(x, y + e, z) - d, water.clear(x, y, z + e) - d); if (side.lengthSq() > 1e-6) want.addScaledVector(side.normalize(), (room - d) / room * 2.2) } }
      want.addScaledVector(slip, .12); want.normalize(); want.y = Math.max(-.86, Math.min(.86, want.y)); want.normalize(); old.copy(dir)
      const angle = Math.acos(Math.max(-1, Math.min(1, dir.dot(want)))); dir.lerp(want, Math.min(1, most * dt / Math.max(angle, .02) * Math.min(1, angle * 2.5))).normalize()
      pace += (Math.max(.65, Math.min(1.9, gap / (long * .09))) * speed - pace) * dt * .35; thrust *= 1 - Math.min(1, dt * 1.7); pos.addScaledVector(dir, (pace * (1 - .5 * pass.heavy) + thrust) * dt); carry.addScaledVector(want.copy(lead.velocity).sub(carry), dt * .8); pos.addScaledVector(carry, dt); path(go, view, lead, camera, want, 0); pos.addScaledVector(want.sub(pos).clampLength(0, shade ? 40 : 9), dt * (shade ? .3 : .18 + .5 * hook)); // it travels with the lead, as a dolphin keeps to a ship
      pass.pace = pace
      // middle and tail keep out of what is solid as well: the whole body is eased aside, and the nose is turned the same way
      if (water.clear) { aside.multiplyScalar(1 - Math.min(1, dt * 1.2)); for (const at of [.42, 0, -.4]) { const e = 1.5, x = pos.x + dir.x * at * length, y = pos.y + dir.y * at * length, z = pos.z + dir.z * at * length, d = water.clear(x, y, z), room = length * (at ? .13 : .2) + 1.2; if (d >= room) continue
          side.set(water.clear(x + e, y, z) - d, water.clear(x, y + e, z) - d, water.clear(x, y, z + e) - d); if (side.lengthSq() < 1e-6) continue; side.normalize(); aside.addScaledVector(side, Math.min(room, room - d) * dt * 1.5); if (at > 0) dir.addScaledVector(side, dt * most * .8).normalize() }
        aside.clampLength(0, 3.2); pos.addScaledVector(aside, dt) }
      for (const [o, room] of [[camera.position, 5 + length * .06], [lead.position, 4.5 + length * .06]]) { // the whole length of it keeps clear of the lens and the lead
        side.copy(pos).sub(o); const along = Math.max(-length * .5, Math.min(length * .46, -side.dot(dir))); side.addScaledVector(dir, along); const d = side.length(); if (d < room) pos.addScaledVector(side, (room - d) / Math.max(d, .2) * dt * 1.6) }
      giveWay(camera.position, dt)
      side.crossVectors(dir, up).normalize(); const yaw = side.dot(old.sub(dir)) / -dt; turned += (yaw - turned) * dt * .7; pass.turn = turned; pass.roll = Math.max(-.5, Math.min(.5, turned * 3)) * (1 - .6 * hook) + hook * .62 * Math.cos(weave)
    },
  }
  return pass
}
export {TAU}
