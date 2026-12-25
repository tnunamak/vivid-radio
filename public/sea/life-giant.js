// The great ones. One feathered body as long as a house rows past behind the lead, and now and then a flight of moths follows the lead and
// plays in the water it leaves. Here are only their ways; their bodies are drawn together with their own kind.
import {createPass, great} from "./life-pass.js"

const TAU = Math.PI * 2, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
export const spare = {plume: 1, moth: 7}
export function createGiant(ctx) {
  const {THREE, random, water, quality: q} = ctx, object = new THREE.Group(), between = (a, b) => a + (b - a) * random(), Y = new THREE.Vector3(0, 1, 0), R = new THREE.Vector3(), U = new THREE.Vector3(), d = new THREE.Vector3()
  const whale = createPass(ctx, {speed: 2.9, length: 24, turn: .16, open: life => 1.4 - .4 * smooth(.2, .72, life), arcs: great, keep: 8.5, shade: true, first: between(22, 45), rest: [70, 120]})
  const n = Math.max(3, Math.round(between(3, 6.4) * (.5 + .5 * q.amount))), rays = createPass(ctx, {speed: 2.1, length: 9, turn: .3, open: life => 1.7 - .95 * smooth(.25, .75, life), first: between(18, 30), rest: [26, 55], wake: true})
  const body = (kind, size, seed) => ({kind, size, seed, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), show: 0, bank: 0, phase: random() * 6, drive: .8, turn: 0}), tone = Math.floor(random() * 6), hue = Math.floor(random() * 6)
  const long = body("plume", 19, (tone + .5) / 6), flock = Array.from({length: n}, (_, i) => Object.assign(body("moth", i ? between(.9, 1.9) : between(2.6, 3.4), (hue + .1 + .8 * random()) / 6), {late: i ? 1.2 + i * between(.9, 1.6) : 0, y: i ? between(-2.6, 2.6) : 0, z: i ? (i % 2 ? 1 : -1) * between(2.5, 3 + i * 1.1) : 0}))
  const past = []; let mark = 0
  const back = (late, out, dir) => { const x = late * 10 + (mark % 6) / 6, i = Math.min(past.length - 2, Math.floor(x)), f = Math.min(1, x - i); if (i < 0) return out.copy(rays.pos), dir.copy(rays.dir), 0; const a = past[i], b = past[i + 1]; out.lerpVectors(a.p, b.p, f); dir.lerpVectors(a.d, b.d, f).normalize(); return a.r + (b.r - a.r) * f }
  return {
    object, whale, rays, list: [long, ...flock], hold: false, leave: false,
    step(frame, view) {
      const {dt} = frame, hold = this.hold, b = water.burst ?? 0; whale.leave = rays.leave = this.leave
      whale.step(frame, view, hold || rays.out && rays.go < .93); long.show = whale.out ? 1 : 0; long.phase += dt * (.75 + .5 * b) * whale.pace / 2.9; long.turn = Math.max(-.6, Math.min(.6, whale.turn * 5)); long.bank = whale.roll
      const was = rays.out; rays.step(frame, view, hold || whale.out && whale.go < .93); for (const f of flock) f.show = rays.out ? 1 : 0
      if (rays.out) { if (!was) { past.length = 0; mark = 0; for (let i = 0; i < 140; i++) past.push({p: rays.pos.clone().addScaledVector(rays.dir, -i * .21), d: rays.dir.clone(), r: 0}) }
        if (mark++ % 6 === 0) { const e = past.pop(); e.p.copy(rays.pos); e.d.copy(rays.dir); e.r = rays.roll; past.unshift(e) } for (const f of flock) f.phase += dt * 4.4 / Math.sqrt(f.size) * (1 + .4 * b) }
    },
    draw(frame) {
      const t = frame.t; if (whale.out) { long.pos.copy(whale.pos); long.dir.copy(whale.dir) }
      if (rays.out) flock.forEach((f, i) => { const roll = back(f.late, f.pos, d); f.dir.copy(d); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d); f.pos.addScaledVector(U, f.y + .3 * Math.sin(t * .3 + f.seed * 40)).addScaledVector(R, f.z); f.bank = roll + .06 * Math.sin(t * .4 + i) })
    },
    dispose() {},
  }
}
