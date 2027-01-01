// The great ones. One feathered body as long as a house rows past behind the lead, and now and then a flight of moths follows the lead and
// plays in the water it leaves. Here are only their ways; their bodies are drawn together with their own kind.
// The great one rows to the kick, the small ones beat their wings to the snare. Real drums are uneven, so nobody guesses a clock: wings go up,
// wait there, and come down with the hit. When one of the song's big moments is near, the great one sets out for it: it folds its oars and
// glides while the song holds its breath, and with the release it throws them open and turns its whole back to the lens.
import {createPass, great} from "./life-pass.js"

const TAU = Math.PI * 2, clamp = x => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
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
// Where the strong stroke ends, in radians. The bone's little fins answer twice as often as its spine.
const BOTTOM = {moth: 5.1, silk: 2.5, plume: 1.36, bone: 1.1, petal: 4.71}, cycle = f => f.kind === "bone" ? Math.PI : TAU
// f.stroke is the pose that is drawn, f.phase the swimmer's own quiet clock. down, up: seconds for the two halves of a stroke. Returns true when one begins.
function row(f, dt, own, hit, weight, down, up, late = 0) {
  const x = (f.stroke - BOTTOM[f.kind]) / cycle(f) + .5, u = x - Math.floor(x), half = cycle(f) / 2 // u: 0 wings up, .5 down
  if (hit) f.after = late; let begins = false
  if (f.after >= 0 && (f.after -= dt) < 0 && !f.pulls && (u > .8 || u < .2)) f.pulls = begins = true
  if (f.pulls && u > .46 && u < .8) f.pulls = false
  const rate = f.pulls ? half / down * (1.25 - .9 * Math.min(.5, u < .8 ? u : 0)) : u > .2 ? half / up * Math.max(.05, Math.min(1, (1 - u) / .16)) : .04 * half
  f.rate += (own + (rate - own) * weight - f.rate) * Math.min(1, dt * (f.pulls ? 24 : 8)); f.stroke += f.rate * dt
  return begins
}
export function createGiant(ctx) {
  const {THREE, random, water, quality: q} = ctx, object = new THREE.Group(), between = (a, b) => a + (b - a) * random(), Y = new THREE.Vector3(0, 1, 0), R = new THREE.Vector3(), U = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3()
  const whale = createPass(ctx, {speed: 2.9, length: 24, turn: .16, open: life => 1.4 - .4 * smooth(.2, .72, life), arcs: great, keep: 8.5, shade: true, first: between(22, 45), rest: [70, 120]})
  const n = Math.max(3, Math.round(between(3, 6.4) * (.5 + .5 * q.amount))), rays = createPass(ctx, {speed: 2.1, length: 9, turn: .3, open: life => 1.7 - .95 * smooth(.25, .75, life), first: between(18, 30), rest: [26, 55], wake: true})
  const almanac = water.almanac, body = (kind, size, seed) => ({kind, size, seed, pos: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), show: 0, bank: 0, phase: random() * 6, drive: .8, turn: 0, stroke: 0, rate: .5, after: -1, pulls: false}), tone = Math.floor(random() * 6), hue = Math.floor(random() * 6)
  const long = body("plume", 19, (tone + .5) / 6), flock = Array.from({length: n}, (_, i) => Object.assign(body("moth", i ? between(.9, 1.9) : between(2.6, 3.4), (hue + .1 + .8 * random()) / 6), {late: i ? 1.2 + i * between(.9, 1.6) : 0, y: i ? between(-2.6, 2.6) : 0, z: i ? (i % 2 ? 1 : -1) * between(2.5, 3 + i * 1.1) : 0}))
  // Each time one sets out, somebody else may come. All that can swim are made once; who does not come has show 0 and is not drawn.
  const next = (rows, salt) => { if (meant !== null && salt === "great") rows = rows.filter(r => r.body !== "bone"); const may = rows.filter(r => !r.rare), dice = [random(), random()], row = rows.find(r => r.name === object.userData.want) ?? almanac?.pick(rows, salt + dice[0]) ?? may[Math.floor(dice[1] * may.length)]; almanac?.note(row.name); return row }
  let who = GREAT[0], how = FLIGHTS[0], one = random() < .5 ? 1 : -1; const company = Array.from({length: 6}, () => body("moth", 1, 0)); Object.assign(object.userData, {want: null, meant: () => meant, long, flock, who: () => [whale.out && who.name, rays.out && how.name], whale, rays}) // want: for contact sheets
  const sail = () => { who = next(GREAT, "great"); one = -one; Object.assign(long, {kind: who.body, size: who.size}); company.forEach((c, i) => Object.assign(c, {kind: who.small ?? "moth", size: who.with === "mate" ? who.size * .8 : who.with === "young" ? who.size * between(.17, .27) : between(.9, 1.3), seed: (long.seed + .08 + .5 * random()) % 1, on: !!who.with && i < Math.min(who.n, Math.ceil(who.n * (.3 + .7 * q.amount)))})) }
  const fly = () => { how = next(FLIGHTS, "flight"); const L = how.lay; flock.forEach((f, i) => { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2); Object.assign(f, {kind: how.body, size: i ? between(...how.size) : between(...how.first), show: 1})
    if (!i) return; const roomy = 1 + (how.size[1] - 1) * .4
    Object.assign(f, L === "wedge" ? {late: k * .85, y: k * .25, z: s * k * 2.1 * roomy} : L === "file" ? {late: i * 1.5 * roomy, y: 0, z: 0} : L === "wheel" ? {late: 1.4, y: 0, z: 0} : L === "tower" ? {late: .25 * i, y: s * k * 1.9, z: 0} : {late: 1.2 + i * between(.9, 1.6), y: between(-2.6, 2.6), z: s * between(2.5, 3 + i * 1.1)}) }) }
  // THE BIG MOMENT. Not every one, and the largest of those that lie close together. Nothing else that fills the picture may be due then.
  const START = 9.5, listen = {beats: 0, lastKick: -99, lastSnare: -99, weight: 0, since: 0, snare: 0}; let meant = null, landing = 0, opened = false, leaps = water.leap?.count ?? 0, met = -99, heart = 0, lean = 0, g = 0, open = 0, wheel = 0
  const busy = at => { const w = water, near = x => x != null && Math.abs(x - at) < 12, P = w.portal; return (w.dive?.k ?? 0) > 0 || w.dive?.active || near(w.dive?.next) || w.plane?.active || near(w.plane?.at) || !!P && (P.cam || P.lead || P.inside > .05) || w.temple?.on || (w.meet?.k ?? 0) > .02 || !!w.match && w.match.state !== "none" }
  const coming = t => { const c = water.cues ?? []; return c.find(a => a.t - t > 4 && a.t > met + 30 && !c.some(b => b.size > a.size && b.t > a.t && b.t < a.t + 40)) }
  const past = []; let mark = 0
  const back = (late, out, dir) => { const x = late * 10 - (mark + 5) % 6 / 6 /* the newest mark is that many sixths old by now */, i = Math.min(past.length - 2, Math.floor(x)), f = Math.min(1, x - i); if (i < 0) return out.copy(rays.pos), dir.copy(rays.dir), 0; const a = past[i], b = past[i + 1]; out.lerpVectors(a.p, b.p, f); dir.lerpVectors(a.d, b.d, f).normalize(); return a.r + (b.r - a.r) * f }
  return {
    object, whale, rays, list: [long, ...company, ...flock], hold: false, leave: false,
    step(frame, view) {
      const {dt, t, music: m} = frame, b = water.burst ?? 0, loud = water.loud ?? 0; let hold = this.hold, leave = this.leave
      const kick = m.hitKick > .3 && t - listen.lastKick > .2, snare = m.hitSnare > .3 && t - listen.lastSnare > .2; if (kick) { listen.lastKick = t; listen.beats++ } if (snare) listen.lastSnare = t
      const hears = (last, rest) => ctx.reduced ? 0 : clamp((loud - .25) / .3) * (1 - clamp((t - last - rest) / 1.5)) || 0; listen.weight += (hears(listen.lastKick, 1.6) - listen.weight) * Math.min(1, dt * 3); listen.snare += (hears(listen.lastSnare, 1.6) - listen.snare) * Math.min(1, dt * 3)
      // does it set out for a big moment, or does one come while it is under way?
      // The greatest moment of all is a fall into another place. Whoever swam here is left behind, and the great one is there when the new place opens.
      if ((water.leap?.count ?? 0) !== leaps) { leaps = water.leap.count; whale.drop(); rays.drop(); meant = t + 4.8; landing = 1; opened = false; listen.leapt = t }
      if (landing && !opened && water.dive?.stage === "open") { opened = true; meant = t + 2.2 }
      if (landing === 1 && t > listen.leapt + 1.6) { landing = 2; whale.come(.34) }
      if (landing > 1 && opened && !whale.out) { meant = null; landing = 0; whale.come() } // something stood in its way while nobody could see: now it may only come from afar
      if (meant !== null && (t > meant + 12 || t < meant - 20)) { meant = null; landing = 0 }
      const cue = meant === null ? coming(t) : null, left = cue ? cue.t - t : 99
      if (cue && !busy(cue.t)) { if (whale.out ? left < 12 && whale.go < .5 && whale.go + left * .11 > .5 && whale.go + left * .02 < .5 : left < START) { meant = cue.t; if (!whale.out) whale.come() } else if (!whale.out && left < 45) hold = true }
      if (meant !== null && !landing && t < meant && busy(meant)) meant = null
      const act = meant !== null; if (act) { hold = landing === 1; leave = false }
      whale.meet = meant; whale.leave = leave; rays.leave = this.leave || act && t < meant
      const swam = whale.out; whale.step(frame, view, hold || !act && rays.out && rays.go < .93); if (whale.out && !swam) { if (act && !landing && meant - t < 4) meant = null; sail(); long.stroke = BOTTOM[long.kind]; long.rate = .5; long.after = -1; long.pulls = false; listen.since = 0 }
      // before the release the oars lie back along the body and it only glides; with it they fly open
      if (landing === 2 && t >= meant) { if (kick || t > meant + .9) { landing = 3; meant = t } else meant = t + 1e-4 }
      const T = meant === null || !whale.out || ctx.reduced ? 99 : t - meant, now = T >= 0 && T < dt * .99; g = T > 90 ? 0 : smooth(-1.9, -.4, T) * (1 - smooth(0, .3, T)); open = T > 90 ? 0 : smooth(0, .75, T) * (1 - smooth(3, 6, T)); if (now) met = meant
      const calm = T > -2 && T < 0, every = loud > .55 || T < 6 && T > 0 ? 2 : 4; if (kick) listen.since++
      const pull = now || !calm && kick && listen.since >= every, own = (.75 + .5 * b) * whale.pace / 2.9; heart = calm || T >= 0 && T < 3 ? 1 : listen.weight
      if (now) { long.pulls = false; const k = cycle(long), x = (long.stroke - BOTTOM[long.kind]) / k + .5; long.stroke += (x - Math.floor(x) > .5 ? 1 - x + Math.floor(x) : 0) * k }
      long.phase += dt * own; if (row(long, dt, own, pull, heart, now || T < .6 && T >= 0 ? .34 : .44, .62)) { listen.since = 0; whale.push((now ? 9 : 3.6) * heart) }
      whale.heavy = heart; long.show = whale.out ? 1 : 0; long.drive = .8 + 3 * g; long.turn = Math.max(-.6, Math.min(.6, whale.turn * 5)); wheel += dt * (.42 + (-.3 + .16 * whale.thrust) * heart)
      d.copy(whale.dir); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d); side.copy(frame.camera.position).sub(whale.pos); const face = side.dot(U) < 0 ? -1 : 1, tilt = Math.max(-1.2, Math.min(1.2, Math.atan2(face * side.dot(R), face * side.dot(U)))) * .9 // back or belly, whichever is nearer
      if (open <= 0) lean = tilt; lean += Math.max(-1.6 * dt, Math.min(1.6 * dt, tilt - lean)); long.bank = whale.roll + (lean - whale.roll) * open
      company.forEach((c, i) => { c.show = whale.out && c.on ? 1 : 0; const o = 3.4 / Math.sqrt(c.size); c.phase += dt * o; row(c, dt, o, snare, listen.snare, .16, .26, .05 * i) })
      const was = rays.out; rays.step(frame, view, this.hold || act && T < 6 || whale.out && whale.go < .93); if (rays.out && !was) fly(); for (const f of flock) f.show = rays.out ? 1 : 0
      if (rays.out) { if (!was) { past.length = 0; mark = 0; for (let i = 0; i < 140; i++) past.push({p: rays.pos.clone().addScaledVector(rays.dir, -i * .21), d: rays.dir.clone(), r: 0}) }
        if (mark++ % 6 === 0) { const e = past.pop(); e.p.copy(rays.pos); e.d.copy(rays.dir); e.r = rays.roll; past.unshift(e) } flock.forEach((f, i) => { const o = 4.4 / Math.sqrt(f.size) * (1 + .4 * b); f.phase += dt * o; row(f, dt, o, snare, listen.snare, .15 + .03 * f.size, .2 + .05 * f.size, .045 * i) }) }
    },
    draw(frame) {
      const t = frame.t; if (whale.out) { long.pos.copy(whale.pos); long.dir.copy(whale.dir); d.copy(whale.dir); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d)
        company.forEach((c, i) => { if (!c.on) return; c.dir.copy(d); c.bank = whale.roll; const s = i % 2 ? 1 : -1, sway = Math.sin(t * .33 + i * 2)
          if (who.with === "ring") { const a = i * TAU / 6 + wheel, wide = 5.4 * (1 - .3 * g + .7 * open); c.pos.copy(whale.pos).addScaledVector(d, 1.5 + 1.2 * Math.sin(a * 2)).addScaledVector(R, Math.cos(a) * wide).addScaledVector(U, Math.sin(a) * wide); c.bank = a + Math.PI / 2 }
          else if (who.with === "mate") c.pos.copy(whale.pos).addScaledVector(d, -3 + sway).addScaledVector(R, one * 9.5).addScaledVector(U, 2.4 + sway)
          else c.pos.copy(whale.pos).addScaledVector(d, -1.5 - i * 3.2 + 1.2 * sway).addScaledVector(R, s * one * (4.6 + i * .5) * (1 - .25 * g + .6 * open)).addScaledVector(U, -1.6 + .7 * sway + i * .6) }) }
      if (rays.out) flock.forEach((f, i) => { const roll = back(f.late, f.pos, d); f.dir.copy(d); R.crossVectors(d, Y).normalize(); U.crossVectors(R, d); if (how.lay === "wheel" && i) { const a = i * TAU / (n - 1) + t * .5, r = (2.1 + n * .18) * how.size[1] * .62; f.y = Math.sin(a) * r; f.z = Math.cos(a) * r } f.pos.addScaledVector(U, f.y + .3 * Math.sin(t * .3 + f.seed * 40)).addScaledVector(R, f.z); f.bank = roll + .06 * Math.sin(t * .4 + i) })
    },
    dispose() {},
  }
}
