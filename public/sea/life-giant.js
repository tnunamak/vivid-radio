// The great ones. One feathered body as long as a house rows past behind the lead, and now and then a flight of moths follows the lead and
// plays in the water it leaves. Here are only their ways; their bodies are drawn together with their own kind.
import {createPass, great} from "./life-pass.js"

const TAU = Math.PI * 2, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
// WHO COMES. Rows as almanac.js wants them. A great one: its body (life-dream.js), its length in sizes of that body, and who swims with it: young ones
// beside it, a mate behind it, a ring of small ones round its middle. A flight: its bodies, the leader's size and the others', and how it flies.
export const GREAT = [
  {name: "rower", body: "plume", size: 19}, {name: "ribs", body: "bone", size: 20}, {name: "mother", body: "plume", size: 17, with: "young", small: "plume", n: 2},
  {name: "keeper", body: "bone", size: 18, with: "ring", small: "moth", n: 6}, {name: "elder", body: "plume", size: 19, with: "ring", small: "petal", n: 6},
  {name: "pair", body: "bone", size: 16, with: "mate", small: "bone", n: 1, rare: 40, odds: .15}, {name: "wing", body: "moth", size: 13, with: "young", small: "moth", n: 3, rare: 80, odds: .1},
]
export const FLIGHTS = [
  {name: "moths", body: "moth", first: [2.6, 3.4], size: [.9, 1.9], lay: "loose"}, {name: "geese", body: "moth", first: [1.9, 2.3], size: [1.3, 1.6], lay: "wedge"}, {name: "veils", body: "silk", first: [1.9, 2.4], size: [.9, 1.5], lay: "loose"},
  {name: "wreath", body: "petal", first: [3.7, 4.4], size: [2.6, 3.2], lay: "wheel"}, {name: "rowers", body: "plume", first: [2.4, 2.8], size: [1, 1.6], lay: "file"}, {name: "spines", body: "bone", first: [2.2, 2.6], size: [1.1, 1.5], lay: "wedge"},
  {name: "ladder", body: "moth", first: [1.8, 2.2], size: [1.2, 1.8], lay: "tower", rare: 25, odds: .2},
]
export const spare = {plume: 7, moth: 7, bone: 7, silk: 7, petal: 7}
export function createGiant(ctx) {
  const {THREE, random, water, quality: q} = ctx, object = new THREE.Group(), between = (a, b) => a + (b - a) * random(), Y = new THREE.Vector3(0, 1, 0), R = new THREE.Vector3(), U = new THREE.Vector3(), d = new THREE.Vector3()
  const whale = createPass(ctx, {speed: 2.9, length: 24, turn: .16, open: life => 1.4 - .4 * smooth(.2, .72, life), arcs: great, keep: 8.5, shade: true, first: between(22, 45), rest: [70, 120]})
  const n = Math.max(3, Math.round(between(3, 6.4) * (.5 + .5 * q.amount))), rays = createPass(ctx, {speed: 2.1, length: 9, turn: .3, open: life => 1.7 - .95 * smooth(.25, .75, life), first: between(18, 30), rest: [26, 55], wake: true})
  const almanac = water.almanac, body = (kind, size, seed) => ({kind, size, seed, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), show: 0, bank: 0, phase: random() * 6, drive: .8, turn: 0}), tone = Math.floor(random() * 6), hue = Math.floor(random() * 6)
  const long = body("plume", 19, (tone + .5) / 6), flock = Array.from({length: n}, (_, i) => Object.assign(body("moth", i ? between(.9, 1.9) : between(2.6, 3.4), (hue + .1 + .8 * random()) / 6), {late: i ? 1.2 + i * between(.9, 1.6) : 0, y: i ? between(-2.6, 2.6) : 0, z: i ? (i % 2 ? 1 : -1) * between(2.5, 3 + i * 1.1) : 0}))
  // Each time one sets out, somebody else may come. All that can swim are made once; who does not come has show 0 and is not drawn.
  const next = (rows, salt) => { const may = rows.filter(r => !r.rare), dice = [random(), random()], row = rows.find(r => r.name === object.userData.want) ?? almanac?.pick(rows, salt + dice[0]) ?? may[Math.floor(dice[1] * may.length)]; almanac?.note(row.name); return row }
  let who = GREAT[0], how = FLIGHTS[0], one = random() < .5 ? 1 : -1; const company = Array.from({length: 6}, () => body("moth", 1, 0)); Object.assign(object.userData, {want: null, who: () => [whale.out && who.name, rays.out && how.name], whale, rays}) // want: for contact sheets
  const sail = () => { who = next(GREAT, "great"); one = -one; Object.assign(long, {kind: who.body, size: who.size}); company.forEach((c, i) => Object.assign(c, {kind: who.small ?? "moth", size: who.with === "mate" ? who.size * .8 : who.with === "young" ? who.size * between(.17, .27) : between(.9, 1.3), seed: (long.seed + .08 + .5 * random()) % 1, on: !!who.with && i < Math.min(who.n, Math.ceil(who.n * (.3 + .7 * q.amount)))})) }
  const fly = () => { how = next(FLIGHTS, "flight"); const L = how.lay; flock.forEach((f, i) => { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2); Object.assign(f, {kind: how.body, size: i ? between(...how.size) : between(...how.first), show: 1})
    if (!i) return; const roomy = 1 + (how.size[1] - 1) * .4
    Object.assign(f, L === "wedge" ? {late: k * .85, y: k * .25, z: s * k * 2.1 * roomy} : L === "file" ? {late: i * 1.5 * roomy, y: 0, z: 0} : L === "wheel" ? {late: 1.4, y: 0, z: 0} : L === "tower" ? {late: .25 * i, y: s * k * 1.9, z: 0} : {late: 1.2 + i * between(.9, 1.6), y: between(-2.6, 2.6), z: s * between(2.5, 3 + i * 1.1)}) }) }
  const past = []; let mark = 0
  const back = (late, out, dir) => { const x = late * 10 + (mark % 6) / 6, i = Math.min(past.length - 2, Math.floor(x)), f = Math.min(1, x - i); if (i < 0) return out.copy(rays.pos), dir.copy(rays.dir), 0; const a = past[i], b = past[i + 1]; out.lerpVectors(a.p, b.p, f); dir.lerpVectors(a.d, b.d, f).normalize(); return a.r + (b.r - a.r) * f }
  return {
    object, whale, rays, list: [long, ...company, ...flock], hold: false, leave: false,
    step(frame, view) {
      const {dt} = frame, hold = this.hold, b = water.burst ?? 0; whale.leave = rays.leave = this.leave
      const swam = whale.out; whale.step(frame, view, hold || rays.out && rays.go < .93); if (whale.out && !swam) sail(); for (const c of company) { c.show = whale.out && c.on ? 1 : 0; c.phase += dt * 3.4 / Math.sqrt(c.size) } long.show = whale.out ? 1 : 0; long.phase += dt * (.75 + .5 * b) * whale.pace / 2.9; long.turn = Math.max(-.6, Math.min(.6, whale.turn * 5)); long.bank = whale.roll
      const was = rays.out; rays.step(frame, view, hold || whale.out && whale.go < .93); if (rays.out && !was) fly(); for (const f of flock) f.show = rays.out ? 1 : 0
      if (rays.out) { if (!was) { past.length = 0; mark = 0; for (let i = 0; i < 140; i++) past.push({p: rays.pos.clone().addScaledVector(rays.dir, -i * .21), d: rays.dir.clone(), r: 0}) }
        if (mark++ % 6 === 0) { const e = past.pop(); e.p.copy(rays.pos); e.d.copy(rays.dir); e.r = rays.roll; past.unshift(e) } for (const f of flock) f.phase += dt * 4.4 / Math.sqrt(f.size) * (1 + .4 * b) }
    },
    draw(frame) {
      const t = frame.t; if (whale.out) { long.pos.copy(whale.pos); long.dir.copy(whale.dir); d.copy(whale.dir); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d)
        company.forEach((c, i) => { if (!c.on) return; c.dir.copy(d); c.bank = whale.roll; const s = i % 2 ? 1 : -1, sway = Math.sin(t * .33 + i * 2)
          if (who.with === "ring") { const a = i * TAU / 6 + t * .42; c.pos.copy(whale.pos).addScaledVector(d, 1.5 + 1.2 * Math.sin(a * 2)).addScaledVector(R, Math.cos(a) * 5.4).addScaledVector(U, Math.sin(a) * 5.4); c.bank = a + Math.PI / 2 }
          else if (who.with === "mate") c.pos.copy(whale.pos).addScaledVector(d, -3 + sway).addScaledVector(R, one * 9.5).addScaledVector(U, 2.4 + sway)
          else c.pos.copy(whale.pos).addScaledVector(d, -1.5 - i * 3.2 + 1.2 * sway).addScaledVector(R, s * one * (4.6 + i * .5)).addScaledVector(U, -1.6 + .7 * sway + i * .6) }) }
      if (rays.out) flock.forEach((f, i) => { const roll = back(f.late, f.pos, d); f.dir.copy(d); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d); if (how.lay === "wheel" && i) { const a = i * TAU / (n - 1) + t * .5, r = (2.1 + n * .18) * how.size[1] * .62; f.y = Math.sin(a) * r; f.z = Math.cos(a) * r } f.pos.addScaledVector(U, f.y + .3 * Math.sin(t * .3 + f.seed * 40)).addScaledVector(R, f.z); f.bank = roll + .06 * Math.sin(t * .4 + i) })
    },
    dispose() {},
  }
}
