// Guests: things that were written as data and never built into the sea (kit-words.js says how, kit-check.js what may in).
//
//   water.kit.shelf             what there is, with place, size, rarity and whom it goes with (kit-shelf.js)
//   water.kit.ready(id, {skin, company})   have it worked out, so that it can come at once
//   water.kit.call(id, {skin, company, stay, side})   let it come. -> guest {id, state: making | here | leaving | gone, met: t when it had been plainly seen for six seconds, cover: how much of the picture it covers now, leave()}
//   water.kit.choose            who comes and when: a function (frame, kit) called each step. guests.js; null = nobody
//
// Two guests at most. One that is not there costs nothing. One that cannot be made in time, or at all, does not come, and nobody is told but `kit.missed`.
import {createKitchen} from "./kit-cook.js"
import {createHosting} from "./guests.js"
import {pair} from "./kit-check.js"
import {createSlot} from "./kit-draw.js"
import {createShelf} from "./kit-shelf.js"
import {hash} from "./kit-words.js"
import {look} from "./life-sight.js"

const TAU = Math.PI * 2, PLACES = 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
// A throw, t seconds after its hit: up in `rise` seconds, back at rest after `fall` more. 0..1
const thrown = (t, rise, fall) => t <= 0 ? 0 : t < rise ? 1 - (1 - t / rise) ** 2 : 1 - smooth(0, fall, t - rise), NEVER = {at: -99, by: 0}

export function create(ctx) {
  const {THREE, water, camera, seed, quality} = ctx, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group(), fine = quality.detail > .8 ? 1 : .75
  const slots = Array.from({length: PLACES}, () => { const s = createSlot(ctx); object.add(s.object); return {...s, guest: null} }), kitchen = createKitchen(ctx.patient), dishes = new Map(), shelf = createShelf()
  const view = {B: null, U: V(), R: V(), wide: 1}, to = V(), at = V(), old = V(), sight = V(), aim = V(), was = V(), beside = V(), gateA = V(), gateB = V(), up = V(), dir = V(), side = V(), sum = new Float64Array(10), trig = new Float64Array(10), heard = Object.fromEntries(["loud", "burst", "low", "air", "voice", "gather", "breath", "hush", "life"].map(k => [k, 0]))
  let now = 0, count = 0, awake = -1, dishSong = water.almanac?.songs // until when somebody is expected
  const nameOf = (id, o = {}) => [id, o.skin ?? "", o.company ?? ""].join("|"), miss = (dish, why) => { dish.state = "no"; kit.missed.push(dish.name + ": " + why) }
  // From the shelf through the kitchen: a dish is numbers, ready for a slot
  const ready = (id, o = {}) => { awake = now + 5; const name = nameOf(id, o), had = dishes.get(name); if (had && !(had.again < now)) return had; const dish = {state: "making", name}; dishes.set(name, dish)
    const ids = [id, o.skin, o.company], make = all => { const [a, skin, company] = all; if (!a || o.skin && !skin || o.company && !company) { if (ids.every(x => !x || shelf.has(x))) dish.again = now + 4; return miss(dish, dish.again ? "the net failed" : "not on the shelf") } const raw = skin || company ? pair(a.raw, {skin: skin?.raw, company: company?.raw}) : a.raw
      kitchen.cook(raw, fine, all.every(x => !x || x.passed), shelf.marks, ({wrong, d, got}) => { if (wrong) return miss(dish, wrong[0]); Object.assign(dish, {state: "ready", d, got}) }) }
    if (!ctx.patient) make(ids.map(x => x && shelf.now(x))); else Promise.all(ids.map(x => x && shelf.take(x))).then(make); return dish }
  const free = () => slots.find(s => !s.guest)
  object.visible = false; object.matrixAutoUpdate = object.matrixWorldAutoUpdate = false // an empty place is not even walked through
  const choose = frame => { try { kit.choose?.(frame, kit) } catch (error) { kit.choose = null; kit.missed.push("nobody chooses any more: " + error.message) } } // a guest never stops the sea
  const kit = water.kit = {shelf, object, missed: [], guests: [], ready, heard, choose: createHosting(water, seed),
    call(id, o = {}) { const guest = {id, o, state: "making", n: ++count, since: now, dish: ready(id, o), pos: V(), vel: V(), yaw: 0, show: 0, open: 0, phase: 0, slow: 0, age: 0, met: null, copies: null, time: 0, kicks: [NEVER, NEVER], snares: [NEVER, NEVER], leap: NEVER, turns: 0, poise: 0, snare: 1, release: 1, leave() { if (this.state === "here") { this.state = "leaving"; this.left = now } else if (this.state === "making") this.state = "gone" }}; kit.guests.push(guest); return guest }}
  const readyToDraw = ctx.prepare?.(object, () => kit.guests.length ? 0 : now <= awake ? 5 : Infinity)
  if (ctx.patient && typeof fetch === "function") shelf.open()

  const clear = kit.wall = water.clear // how far the nearest wall is from a place, as the rest of the world says it
  // Does the eye see this place? As far as the nearest wall is off, one may step without asking again.
  // near: so much of the way before it need not be free, for a thing half in a wall is seen by its front
  // Through the free-standing gate one sees its endless room, and nothing of what stands behind it out here
  const inGate = p => { const g = water.portal?.gate; if (!g || !(g.open > .004)) return false; g.local(camera.position, gateA); g.local(p, gateB); if (gateA.z <= 0 || gateB.z >= 0) return false; const k = gateA.z / (gateA.z - gateB.z); return g.within(gateA.x + (gateB.x - gateA.x) * k, gateA.y + (gateB.y - gateA.y) * k) }
  // The skin between two media (geometry-plane.js) lies across the view until it tears: it says itself what it hides, and what one sees through the tear
  const beyond = p => (water.plane?.cover?.(camera.position, p) ?? 0) > .5
  const seen = (p, near = 0) => { if (inGate(p) || beyond(p)) return false; const e = camera.position, x = p.x - e.x, y = p.y - e.y, z = p.z - e.z, all = Math.hypot(x, y, z); for (let d = 1.5, n = 0; d < all - near && n < 40; n++) { const c = clear ? clear(e.x + x * d / all, e.y + y * d / all, e.z + z * d / all) : 60; if (c < .35) return false; d += Math.max(.4, c * .9) } return true }
  // A place in open country ahead for what stands still, where one can see it
  const ahead = (g, r, L) => { let best = null, top = -1e9; const need = r * .75 + 2; for (let i = 0; i < 15; i++) { const w = i * 2.39996 + g.n, ring = .06 + .022 * i, far = g.near * (1 + i % 3 * .15); at.copy(view.B).addScaledVector(view.R, Math.cos(w) * ring).addScaledVector(view.U, Math.sin(w) * ring * .7).normalize().multiplyScalar(far).add(camera.position); const open = Math.min(0, (clear?.(at.x, at.y, at.z) ?? 60) - need), score = open * 3 - ring * 4 - (seen(at) ? 0 : 6) - 2 * Math.max(0, r * .8 + 1.6 - at.distanceTo(L)); if (score > top) { top = score; best = [at.clone(), open > -.5] } } return best[1] ? best[0] : null }
  // The lead and the camera keep out of what stands. Every swimmer asks water.clear many times in a step, so our word is in it only while something stands
  const wary = (x, y, z) => { let c = clear(x, y, z); for (const s of slots) { const g = s.guest; if (g?.home === "stand" && g.show > .1) c = Math.min(c, Math.hypot(x - g.pos.x, y - g.pos.y, z - g.pos.z) - g.wide * .8) } return c }
  const attend = () => { object.visible = slots.some(s => s.guest); if (!clear) return; const stands = slots.some(s => s.guest?.home === "stand"); if (stands && water.clear === clear) water.clear = wary; else if (!stands && water.clear === wary) water.clear = clear }

  // The turn at which what stands shows its front, the side that a sketch shows, to the lens
  const front = g => Math.atan2(g.pos.x - camera.position.x, camera.position.z - g.pos.z)
  function begin(g, s, L) {
    const {d, got} = g.dish, side_ = hash(g.n, seed, 1) < .5 ? -1 : 1; g.d = d; g.home = g.o.home ?? d.lives.home; g.size = d.size; g.wide = got.reach * d.size + got.company.reach; g.side = g.o.side ?? side_; g.stay = g.o.stay ?? d.lives.stay; g.high = g.wantHigh = (hash(g.n, seed, 2) - .35) * .36; g.yaw = hash(g.n, seed, 3) * TAU; g.cover = g.seconds = g.waited = 0
    { const f = shelf.marks.find(x => x.id === g.id)?.mark.full; g.fills = Array.isArray(f) && f.length === 14 && f.every(x => Number.isFinite(x) && x >= 0 && x <= 1) ? [0, 7].map(i => { const all = f.slice(i, i + 7), mean = all.reduce((a, x) => a + x, 0) / 7; return g.home === "stand" && d.company.face === "same" ? (mean + Math.max(...all)) / 2 : mean }) : [.2, .2] } // of its own square, quiet and loud. What shows its front shows more than its sides do
    g.worth = 0; for (let i = 0; i < got.company.n; i++) g.worth += got.company.ways[i * 6 + 3] ** 2 // as many whole ones as the company comes to, for a small one covers little
    g.near = g.wantNear = best(g); g.grow = clamp(camera.position.distanceTo(L) / 8, 1, 2)
    if (g.home === "stand") { const p = ahead(g, g.wide, L); if (!p) return false; g.pos.copy(p); if (d.company.face === "same") g.yaw = front(g) + (hash(g.n, seed, 3) - .5) * .9 } else if (g.home === "pass") g.pos.copy(way(g, L, 0)); else g.pos.copy(L)
    g.copies = Array.from({length: got.company.n}, (_, i) => ({i, pos: V(), dir: V(1, 0, 0), size: 0, roll: 0, show: 0, seed: hash(i, 77, 1) * .999, beat: got.company.ways[i * 6 + 5] * TAU, form: undefined}))
    g.state = "here"; g.since = now; s.guest = g; g.slot = s; g.pour = s.fill(d, got); s.own.uFar.value = g.home === "field" ? 64 : 72; attend(); return true
  }
  // How much of the picture one copy covers from `far` metres off, 0..1, and how far from the eye all of them together cover an eighth of it: enough to be
  // an event, and not the whole view. The lens may be 5 m from the lead or 25, so nothing here is measured from the lead.
  const share = (g, size, far) => { const t = Math.tan(camera.fov * Math.PI / 360), r = g.dish.got.reach * size; return (g.fills[0] + (g.fills[1] - g.fills[0]) * g.open) * r * r / (t * t * camera.aspect * Math.max(.5, far) ** 2) }
  const best = g => { const {reach} = g.dish.got.company; return clamp(Math.sqrt((g.fills[0] + g.fills[1]) / 2 * (g.dish.got.reach * g.size / Math.tan(camera.fov * Math.PI / 360)) ** 2 / camera.aspect * g.worth * .85 / .13), g.wide + 2.5 - .2 * reach, 30) }
  // Is it really there for somebody who watches? Worked out four times a second from places, sizes and the line of sight. It is met when for six seconds
  // on end it covered a twenty-fifth to a quarter of the picture, not hidden and not in the lead's way. Nobody should know what they never saw.
  function notice(g, L) {
    const T = Math.tan(camera.fov * Math.PI / 360), n = g.copies.length, every = Math.max(1, Math.floor(n / 12)); sight.set(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); side.set(1, 0, 0).applyQuaternion(camera.quaternion); let all = 0, asked = 0, free = 0
    for (const c of g.copies) { old.copy(c.pos).sub(camera.position); const z = old.dot(sight), r = c.size * g.dish.got.reach; if (z < .5 || c.show < .3) continue; const h = r / (z * T), within = (x, half) => clamp((Math.min(half, x + h) - Math.max(-half, x - h)) / (2 * h)), part = within(old.dot(up) / (z * T), 1) * within(old.dot(side) / (z * T), camera.aspect); if (!part) continue
      all += Math.min(1, share(g, c.size, z)) * part * clamp((75 - z) / 45) /* the haze takes the rest */; if (c.i % every === 0) { asked++; if (seen(c.pos, r * .6)) free++ } }
    const dive = water.dive, away = dive?.covered || dive?.k > .3 || water.portal?.cam || water.portal?.inside > .5 // the picture shows another place
    g.sight = away ? "another place" : `${free} of ${asked}, ${all.toFixed(2)}`; g.cover = away ? 0 : (1 - Math.exp(-all)) * (asked ? free / asked : 1) * (g.home === "field" ? .4 : 1); const way = g.home === "stand" || g.home === "pass" ? g.pos.distanceTo(L) - g.wide * .8 : 2
    g.seconds = g.cover >= .04 && g.cover <= .25 && way > 1 && !g.pour ? g.seconds + .25 : 0; if (g.met === null && g.seconds >= 6) g.met = now
  }
  // The angle from the middle of the picture at which it crosses: quick at the sides, slow in the middle, so that it is seen for most of its stay
  const across = (g, x) => { const s = 1 - 2 * x; return g.side * 1.1 * (.55 + .45 * view.wide) * (.25 * s + .75 * s * s * s) }
  // Past the lead: out of the far haze on one side, slowly across at its best distance, and away on the other
  const way = (g, L, x) => { const near = smooth(0, .2, x) * smooth(1, .8, x); place(to, g, L, across(g, x), g.high * (.4 + .6 * near), 62 + (g.near - 62) * near); return to }
  // How many metres it would have to go aside at p so that it does not stand between the eye and the lead. beside: where it is, seen from that line
  const hides = (p, g, L) => { aim.copy(L).sub(camera.position); const away = aim.length(); if (away < 1) return 0; aim.divideScalar(away); beside.copy(p).sub(camera.position); const deep = beside.dot(aim); if (deep < 1 || deep > away && g.home !== "stand") return 0; beside.addScaledVector(aim, -deep); return Math.max(0, g.wide * (deep > away ? .35 /* what stands behind the lead must show its middle beside it; those that pass keep clear of it one by one */ : .64 + .2 * g.open) + 1.1 * deep / away - beside.length()) }
  // So far from the eye, in that direction, and never so near to the lead that it would have to swim round it
  const place = (p, g, L, a, high, far) => { p.copy(view.B).multiplyScalar(Math.cos(a)).addScaledVector(view.R, Math.sin(a)).addScaledVector(view.U, high).normalize(); const need = g.wide * .8 + 1.6; aim.copy(L).sub(camera.position); const past = aim.dot(p), free = need * need - aim.lengthSq() + past * past; if (free > 0) { const gap = Math.sqrt(free), front = past - gap, back = past + gap; if (far > front && far < back) { const behind = back <= far * (g.behind ? 2.1 : 1.6) || front < g.wide + 2; if (p === to) g.behind = behind; far = behind ? back : front } } /* before the lead or behind it, and never beside it: from there it would be pushed out of a phone's narrow picture. What is behind stays there longer */; p.multiplyScalar(far).add(camera.position); aim.copy(p).sub(L); const d = aim.length(); if (d < need) { if (d < .01) aim.copy(view.B); p.addScaledVector(aim.normalize(), need - d) }
    // In front of the lead it would hide it: so above or below, on the nearer side or where there is more room, and there it stays until that side has none left or the other is plainly nearer
    const short = hides(p, g, L); if (short) { const s = beside.dot(view.U); aim.copy(L).sub(camera.position); const h = aim.dot(view.U) / Math.max(1, aim.dot(view.B)) / Math.tan(camera.fov * Math.PI / 360) /* how high in the picture the lead is */, nearer = Math.abs(s) > g.wide * .3 ? Math.sign(s) : h < 0 ? 1 : -1; if (p === to && (!g.over || h * g.over > .4 || s * g.over < -g.wide * .5 && h * g.over > -.4)) g.over = Math.abs(h) > .4 ? -Math.sign(h) : nearer; const all = beside.length(), high = Math.sqrt((all + short) ** 2 - all * all + s * s); p.addScaledVector(view.U, (g.over || (s < 0 ? -1 : 1)) * high - s) } }

  // The world stands in between more often than not. So a guest that passes looks, four times a second, how far off the eye still sees it whole:
  // it comes that near, and if it would have to come very near, it passes higher or lower. Never nearer than `best` allows its arms.
  const along = g => g.home === "stand" ? .31 + .08 * clamp(g.age / g.stay) : clamp(g.age / g.stay) // how far along its way past us. What stands is always a little to one side
  const open = (g, L, high) => { const a = across(g, clamp(along(g) + (g.home === "stand" ? 0 : .06))), far = best(g), least = Math.min(far, g.wide + 2.5)
    for (let d = far; ; d = Math.max(least, d - 2.5)) { place(at, g, L, a, high, d); if (clear(at.x, at.y, at.z) > Math.min(3, g.wide * .4) && seen(at)) return d; if (!(d > least)) return 0 } } // written so that a broken number ends it too
  const seek = (g, L) => { let d = open(g, L, g.high); if (d < best(g) * .6) for (const high of [.05, .2, -.18, .34, -.32]) { const e = open(g, L, high); if (e > d + 2) { d = e; g.wantHigh = high } } g.wantNear = d || Math.min(best(g), g.wide + 2.5) }

  // How a guest dances. It waits for the drum, a little sunk, and never counts ahead: a real kick throws it up, a snare rocks it to one side and then
  // the other, and only on the song's big moment does it leap twice as high and turn over once. Kept as the last two hits each, for a copy that follows late
  // may still be in the one before. None of it goes into g.pos, which steers its way.
  function listen(g, {dt, t, music: m}, L) {
    if (ctx.reduced) return; g.time += dt
    const hit = clamp(m.hitKick ?? 0), snare = clamp(m.hitSnare ?? 0), release = m.release ?? 0, r = g.dish.got.reach * g.size
    // Thrown up, it stops short of the lead that swims above it, and the great leap also of the upper edge of the picture, for nobody would see the turn up there. Settled at the hit, so that no throw is bent on its way
    const upTo = (most, seen = false) => { if (g.home === "lead" || g.home === "field") return most; const E = camera.matrixWorld.elements; aim.copy(g.pos).sub(camera.position); const deep = -aim.x * E[8] - aim.y * E[9] - aim.z * E[10], high = aim.x * E[4] + aim.y * E[5] + aim.z * E[6], room = deep * Math.tan(camera.fov * Math.PI / 360) - high - r * .6
      const by = seen && deep > 1 ? Math.min(most, Math.max(.1, room / Math.max(.3, E[5]) / r)) : most; aim.copy(L).sub(g.pos); const keep = g.wide * .45 + 1, aside = Math.hypot(aim.x, aim.z); return aim.y > 0 && aside < keep ? Math.min(by, Math.max(0, aim.y - Math.sqrt(keep * keep - aside * aside)) / r) : by }
    if (m.beat && hit > .12 && g.time - g.kicks[1].at >= .43) g.kicks = [g.kicks[1], {at: g.time, by: upTo(.4 * (.5 + .5 * hit))}]
    if (snare > .35 && snare > g.snare + .1 && g.time - g.snares[1].at >= .3) g.snares = [g.snares[1], {at: g.time, by: (g.snares[1].by > 0 ? -1 : 1) * .2 * (.5 + .5 * snare)}]
    // music.release also rises a little where nothing great happens; water.cues knows which ones are great
    const cues = water.cues, big = release > .08 && g.release <= .08 && (cues?.length ? cues.some(c => Math.abs(c.t - t) < 1) : true); if (big && g.time - g.leap.at >= 6) { g.leap = {at: g.time, by: upTo(.8, true)}; g.turns++ }
    g.snare = snare; g.release = release; g.poise += ((g.time - g.kicks[1].at < 2.5 ? 1 : 0) - g.poise) * Math.min(1, dt * 2)
  }
  const hop = (g, late) => { const t = g.time - late, [a, b] = g.kicks; return Math.max(a.by * thrown(t - a.at, .14, .36), b.by * thrown(t - b.at, .14, .36), g.leap.by * thrown(t - g.leap.at, .22, .9)) - .07 * g.poise } // in its own reach
  const rock = (g, late) => { const t = g.time - late; let roll = g.side * TAU * (g.turns && g.turns - (1 - clamp((t - g.leap.at) / 2)) ** 3); for (const s of g.snares) roll += s.by * thrown(t - s.at, .09, .36); return roll }

  // Few bodies lie round their own origin (a teapot, a tower, moons). Rocked and turned over, each keeps the middle of what one sees where it hangs, or it would
  // swing about a point beside it. In the frame of kit-draw.js: forward c.dir, and up and right turned by the roll.
  const midU = V(), midR = V(), keepMiddle = (c, g, by, k, f) => { const M = g.dish.got.middle, N = M[Math.min(k + 1, M.length - 1)], y = (M[k][0] * (1 - f) + N[0] * f) * c.size, z = (M[k][1] * (1 - f) + N[1] * f) * c.size, a = c.roll - by, b = c.roll; midR.crossVectors(c.dir, midU.set(0, 1, 0)).normalize(); midU.crossVectors(midR, c.dir)
    c.pos.addScaledVector(midU, y * (Math.cos(a) - Math.cos(b)) + z * (Math.sin(b) - Math.sin(a))).addScaledVector(midR, y * (Math.sin(a) - Math.sin(b)) + z * (Math.cos(a) - Math.cos(b))) }

  // Whoever stands where the lens is flying steps aside in time, as from a train. Else for one picture there is nothing but the inside of a flower.
  // It is the flight that counts, not the look: who only turns round may look at somebody close by. And nobody is ever nearer than a metre to it.
  const fly = V(), off = V(), line = V()
  function makeWay(p, r, far, seed) {
    off.copy(p).sub(camera.position); const v = fly.length(), need = r * 1.05 + 1.2, ahead = 7 + v, l = off.length(); if (l > need + ahead) return
    if (v > .5) { line.copy(fly).divideScalar(v); const z = off.dot(line), w = smooth(1, 4, v) * (1 - smooth(need * .7, need * .7 + ahead, z)) * smooth(-need - 5, -need, z) * (far ? 1 : smooth(0, .5, need)); off.addScaledVector(line, -z); let e = off.length()
      if (e < need * w) { if (e < .05) { off.set(-line.z, .3 + seed, line.x).addScaledVector(line, -line.y * (.3 + seed)); e = off.length() * 20; off.multiplyScalar(20) } p.addScaledVector(off, (need * w - e) / e) } }
    off.copy(p).sub(camera.position); const d = off.length(); if (d < need && d > .01) p.addScaledVector(off, (need - d) / d) }

  function walk(g, frame) {
    const {dt, lead} = frame, L = lead.position, {d, got} = g.dish, C = got.company, A = d.answers, gone = g.state === "leaving", R = C.rows, n = C.n; // While something larger holds the picture, a guest that has not been seen yet waits: its time goes slowly
    const busy = g.met === null && g.age > g.stay * .15 && g.waited < 45 && (water.dive?.active || water.stage?.focus && water.stage.focus !== "lead"); if (busy) g.waited += dt; g.age += busy ? dt * .3 : dt
    const hear = a => a ? heard[a[0]] * a[1] : 0
    const want = A.open ? clamp(hear(A.open)) : 0; g.open += (want - g.open) * (1 - Math.exp(-dt * (want > g.open ? 3.2 : 1.1))); g.phase = (g.phase + dt / d.body.seconds * (1 + hear(A.hurry) * .9)) % 1; g.slow = (g.slow + dt / d.company.seconds * (1 + hear(A.hurry) * .5)) % 1
    if (!gone && g.age > g.stay) g.leave()
    old.copy(g.pos); if (g.home === "pass" || g.home === "stand") { const stands = g.home === "stand", x = gone && !stands ? 1 : along(g); if (clear && !gone && Math.floor(g.age * 4) !== Math.floor((g.age - dt) * 4)) seek(g, L); g.near += (g.wantNear - g.near) * (1 - Math.exp(-dt * .9)); g.high += (g.wantHigh - g.high) * (1 - Math.exp(-dt * .6)); way(g, L, x)
      // What stands, stands while it is well in the picture. The lead never waits, so when it would be left behind, it comes along. What passes drifts the same way
      let pull = 0; { at.copy(g.pos).sub(camera.position); const far = at.length(), z = at.dot(sight.set(0, 0, -1).applyQuaternion(camera.quaternion)), t = Math.tan(camera.fov * Math.PI / 360) * Math.max(.1, z), off = z < 1 ? 2 : Math.max(Math.abs(at.dot(up.set(0, 1, 0).applyQuaternion(camera.quaternion))) / t, Math.abs(at.dot(side.set(1, 0, 0).applyQuaternion(camera.quaternion))) / t / camera.aspect); pull = (stands ? 0 : .5) + 2 * smooth(.35, .95, Math.max(off, far / best(g) / 1.6, best(g) * .5 / Math.max(.1, far))); pull += 4 * smooth(.7, 1.3, off); const short = hides(g.pos, g, L); if (short) pull = Math.max(pull, 3 * smooth(0, g.wide * .25, short)) /* and when the lead swims behind it, it goes aside */
        if (stands) { g.passed = (g.passed ?? 0) + (clamp((lead.velocity.length() - 6) / 3) - (g.passed ?? 0)) * Math.min(1, dt * 2); pull *= 1 - g.passed; if (g.passed > .5 && far > 45 && (z < 1 || off > 1.5) && !gone) g.age = Math.max(g.age, g.stay) } } // whoever swims fast goes to it and past it: it stays where it is, and goes home when it is left behind
      g.pos.addScaledVector(to.sub(g.pos), !stands && g.age <= dt ? 1 : 1 - Math.exp(-dt * pull))
      const need = g.wide * .8 + 1.6, d = aim.copy(g.pos).sub(L).length(); if (d < need && d > .01) g.pos.addScaledVector(aim, (need - d) / d * (1 - Math.exp(-dt * 4))) /* it makes way for the lead */ } else if (g.home === "lead") g.pos.addScaledVector(to.copy(L).sub(g.pos), 1 - Math.exp(-dt * 6))
    if (dt > 0) g.vel.lerp(old.sub(g.pos).divideScalar(-dt), Math.min(1, dt * 2))
    g.show = clamp(g.show + (gone ? -dt / 5 : dt / (g.home === "field" ? 7 : 4))); if (gone && g.show <= 0) { g.state = "gone"; g.slot.guest = null; g.slot.crowd.begin(); g.slot.crowd.end(); attend(); return }
    listen(g, frame, L)
    // the company: its circles, added up here
    const x = C.poses > 1 ? g.open * 2 : 0, k = Math.min(C.poses > 1 ? 1 : 0, Math.floor(x)), f = x - k, W = C.ways, cs = sum, swell = (1 + hear(A.swell)) * (g.home === "lead" ? g.grow += (clamp(camera.position.distanceTo(L) / 8, 1, 2) - g.grow) * Math.min(1, dt) : 1), field = g.home === "field", grown = smooth(0, 1, g.show); for (let r = 1; r < R; r += 2) { const a = (r + 1 >> 1) * g.slow * TAU; cs[r >> 1] = Math.cos(a); trig[r >> 1] = Math.sin(a) }
    if (g.home === "stand" && d.company.face === "same") { const off = Math.atan2(Math.sin(front(g) - g.yaw), Math.cos(front(g) - g.yaw)); if (Math.abs(off) > .45) g.yaw += Math.sign(off) * dt * .1 * smooth(.45, .8, Math.abs(off)) } // it turns after the lens, too slowly to be caught at it
    const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), tx = Math.max(.05, g.vel.length()); if (g.home === "pass" && d.company.face === "way" && tx > .2) { dir.copy(g.vel).divideScalar(tx) } else dir.set(cy, 0, sy)
    side.crossVectors(dir, up.set(0, 1, 0)).normalize(); up.crossVectors(side, dir); sight.copy(camera.position).sub(L); const len = Math.max(.1, sight.length()); sight.divideScalar(len); const cell = 60, eye = camera.position, room = g.home === "lead" ? 0 : 1.8 + got.reach * g.size * .55
    for (const c of g.copies) {
      let px = 0, py = 0, pz = 0, size = 0, roll = 0, vx = 0, vy = 0, vz = 0; for (let q = 0; q < 2; q++) { const share = q ? f : 1 - f; if (share <= 0) continue; const base = (k + q) * R * n + c.i; for (let r = 0; r < R; r++) { const h = r + 1 >> 1, i = r & 1 ? r >> 1 : (r >> 1) - 1, o = (base + r * n) * 6, e = share * (r ? r & 1 ? cs[i] : trig[i] : 1), s = r ? share * h * (r & 1 ? -trig[i] : cs[i]) : 0; px += W[o] * e; py += W[o + 1] * e; pz += W[o + 2] * e; size += W[o + 3] * e; roll += W[o + 4] * e; vx += W[o] * s; vy += W[o + 1] * s; vz += W[o + 2] * s } }
      const late = n > 1 ? .12 * c.i / (n - 1) : 0, high = ctx.reduced ? 0 : hop(g, late) * got.reach * Math.max(0, size) * g.size * swell; const rocked = ctx.reduced ? 0 : rock(g, late); roll += rocked // one after the other, like a wave
      to.copy(g.pos).addScaledVector(dir, px).addScaledVector(up, py + high).addScaledVector(side, pz); let show = grown
      if (field) { // without end: each copy stands again and again, a cell apart, and we see the one next to us. It comes and goes only in the haze
        for (const a of ["x", "y", "z"]) to[a] = eye[a] + ((to[a] - eye[a] + cell / 2) % cell + cell) % cell - cell / 2
        const e = Math.max(Math.abs(to.x - eye.x), Math.abs(to.y - eye.y), Math.abs(to.z - eye.z)); show = smooth(cell / 2, cell / 2 - 6, e) * smooth(0, .4, g.show * 1.4 - .4 * (1 - e / 30)); const h = Math.hypot(to.x - L.x, to.z - L.z), keep = 3 + g.size * .28; if (h < keep) { const m = keep / Math.max(.3, h); to.x = L.x + (to.x - L.x) * m; to.z = L.z + (to.z - L.z) * m } }
      else if (g.home === "pass") { old.copy(to).sub(L); const al = clamp(old.dot(sight), 0, len + 4); old.addScaledVector(sight, -al); const e = old.length(), space = al > 0 ? room : room + 1.2; if (e < space) to.addScaledVector(old, (space - e) / Math.max(.2, e)) } // never across the lead, never into the lens
      c.size = Math.max(0, size) * g.size * swell; if (g.home !== "lead") makeWay(to, c.size * show * got.reach, g.home !== "field", c.seed); c.pos.copy(to); c.roll = roll; c.show = show
      const face = d.company.face; if (face === "same") c.dir.copy(dir); else { if (face === "way") { const w = TAU / d.company.seconds; at.copy(dir).multiplyScalar(vx * w + (g.home === "pass" ? tx : 0)).addScaledVector(up, vy * w).addScaledVector(side, vz * w) } else at.copy(to).addScaledVector(up, -high).sub(g.pos).multiplyScalar(face === "in" ? -1 : 1); const m = at.length(); if (m > .02) { at.divideScalar(m); at.y = clamp(at.y, -.9, .9); c.dir.lerp(at, g.age <= dt * 2 ? 1 : Math.min(1, dt * 3)).normalize() } }
      if (rocked) { const x = clamp(g.open) * 2, k = x < 1 ? 0 : 1; keepMiddle(c, g, rocked, k, x - k) }
    }
    if (Math.floor(g.age * 4) !== Math.floor((g.age - dt) * 4)) notice(g, L)
    g.slot.own.uGlow.value = clamp(hear(A.glow)); g.slot.own.uBeat.value = A.beat * (ctx.reduced ? .3 : 1) * 1.1
  }
  return {
    object,
    step(frame) {
      const {dt, music: m, lead, life} = frame, P = water.pulse; now = frame.t; if (dishSong !== water.almanac?.songs) { dishSong = water.almanac?.songs; for (const [name, dish] of dishes) if (!kit.guests.some(g => g.state !== "gone" && g.dish === dish)) dishes.delete(name) } if (!kit.guests.length && now > awake) { view.B = null; choose(frame); return } // nobody here, nobody expected
      const w = {loud: water.loud ?? m.level, burst: water.burst ?? m.release, low: m.low, air: m.air, voice: P?.sing ?? m.pres, gather: m.gather, breath: P ? Math.max(P.sing, P.breath) : m.pres, hush: m.hush, life}; for (const k in heard) heard[k] += (clamp(w[k] ?? 0) - heard[k]) * (1 - Math.exp(-dt * (w[k] > heard[k] ? 9 : 3)))
      to.set(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); view.wide = clamp(camera.aspect / 1.6, .42, 1)
      if (!view.B) { view.B = to.clone(); view.U.copy(up) } else { to.sub(view.B); const quick = Math.min(1, dt * (1.4 + 20 * to.length())) /* the farther it has turned the sooner we turn too: a phone's picture is half a radian wide */; view.B.addScaledVector(to, quick).normalize(); view.U.addScaledVector(up.sub(view.U), quick) } view.U.addScaledVector(view.B, -view.U.dot(view.B)).normalize(); view.R.crossVectors(view.B, view.U)
      choose(frame); if (!kit.guests.length) return
      aim.copy(camera.position).sub(was); was.copy(camera.position); if (aim.length() < 6 && dt > 0) fly.addScaledVector(off.copy(aim).divideScalar(dt).sub(fly), Math.min(1, dt * 5)); if (aim.length() > 6) { view.B.copy(to.set(0, 0, -1).applyQuaternion(camera.quaternion)); view.U.set(0, 1, 0).applyQuaternion(camera.quaternion); view.R.crossVectors(view.B, view.U); for (const s of slots) if (s.guest) s.guest.pos.add(aim) } // the lens has jumped, as into a small world: they stay where they were in the picture
      for (const g of kit.guests) { if (g.state === "making") { if (g.dish.state === "no" || now - g.since > 30) g.state = "gone"; else if (g.dish.state === "ready" && ctx.built?.whole !== false && readyToDraw?.() !== false /* a page that still opens has better things to do */) { const s = free(); if (s && !begin(g, s, lead.position) && now - g.since > 12) g.state = "gone" } } if (g.slot && g.state !== "gone") walk(g, frame) /* also while the card is still being told: its life hangs on the song, not on the pictures */ }
      if (kit.guests.some(g => g.state === "gone")) kit.guests = kit.guests.filter(g => g.state !== "gone")
    },
    draw() {
      for (const s of slots) { const g = s.guest; if (!g) continue
        if (g.pour) { if (ctx.patient) { if (g.pour.next().done) g.pour = null; continue } while (!g.pour.next().done); g.pour = null } // one strip with each picture. A film pours it all
        const {got} = g.dish, C = s.crowd; look(ctx, camera); C.begin(); for (const c of g.copies) { const z = c.size * c.show; if (z > .001) C.put(c, c.pos.x, c.pos.y, c.pos.z, z, z * got.reach * 1.6, z * got.reach, c.dir.x, c.dir.y, c.dir.z, c.roll, g.phase * TAU + c.beat, g.open, c.seed, smooth(0, .6, c.show)) } C.end() }
    },
    dispose() { kitchen.dispose(); for (const s of slots) s.dispose(); if (water.clear === wary) water.clear = clear; delete water.kit },
  }
}
