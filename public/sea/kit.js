// Guests: things that were written as data and never built into the sea (kit-words.js says how, kit-check.js what may in).
//
//   water.kit.shelf             what there is, with place, size, rarity and whom it goes with (kit-shelf.js)
//   water.kit.ready(id, {skin, company})   have it worked out, so that it can come at once
//   water.kit.call(id, {skin, company, stay, side})   let it come. -> guest {id, state: making | here | leaving | gone, met: t when it was first plainly seen, leave()}
//   water.kit.choose            who comes and when: a function (frame, kit) called each step. Below is a plain one; whoever plans whole songs puts theirs here, null = nobody
//
// Two guests at most. One that is not there costs nothing. One that cannot be made in time, or at all, does not come, and nobody is told but `kit.missed`.
import {createKitchen} from "./kit-cook.js"
import {goes, pair} from "./kit-check.js"
import {createSlot} from "./kit-draw.js"
import {createShelf} from "./kit-shelf.js"
import {hash} from "./kit-words.js"
import {look} from "./life-sight.js"

const TAU = Math.PI * 2, PLACES = 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const ODDS = {often: 6, sometimes: 3, seldom: 1.2, once: .4}

export function create(ctx) {
  const {THREE, water, camera, seed, quality} = ctx, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), object = new THREE.Group(), fine = quality.detail > .8 ? 1 : .75
  const slots = Array.from({length: PLACES}, () => { const s = createSlot(ctx); object.add(s.object); return {...s, guest: null} }), kitchen = createKitchen(ctx.patient), dishes = new Map(), shelf = createShelf()
  const view = {B: null, U: V(), R: V(), wide: 1}, to = V(), at = V(), old = V(), sight = V(), up = V(), dir = V(), side = V(), sum = new Float64Array(10), trig = new Float64Array(10), heard = Object.fromEntries(["loud", "burst", "low", "air", "voice", "gather", "breath", "hush", "life"].map(k => [k, 0]))
  let now = 0, count = 0
  const nameOf = (id, o = {}) => [id, o.skin ?? "", o.company ?? ""].join("|"), miss = (dish, why) => { dish.state = "no"; kit.missed.push(dish.name + ": " + why) }
  // From the shelf through the kitchen: a dish is numbers, ready for a slot
  const ready = (id, o = {}) => { const name = nameOf(id, o), had = dishes.get(name); if (had) return had; const dish = {state: "making", name}; dishes.set(name, dish)
    const make = all => { const [a, skin, company] = all; if (!a || o.skin && !skin || o.company && !company) return miss(dish, "not on the shelf"); const raw = skin || company ? pair(a.raw, {skin: skin?.raw, company: company?.raw}) : a.raw
      kitchen.cook(raw, fine, all.every(x => !x || x.passed), shelf.marks, ({wrong, d, got}) => { if (wrong) return miss(dish, wrong[0]); Object.assign(dish, {state: "ready", d, got}) }) }
    const ids = [id, o.skin, o.company]; if (!ctx.patient) make(ids.map(x => x && shelf.now(x))); else Promise.all(ids.map(x => x && shelf.take(x))).then(make); return dish }
  const free = () => slots.find(s => !s.guest)
  const kit = water.kit = {shelf, object, missed: [], guests: [], ready, heard, choose: plain,
    call(id, o = {}) { const guest = {id, o, state: "making", n: ++count, since: now, dish: ready(id, o), pos: V(), vel: V(), yaw: 0, show: 0, open: 0, phase: 0, slow: 0, age: 0, met: null, copies: null, leave() { if (this.state === "here") { this.state = "leaving"; this.left = now } else if (this.state === "making") this.state = "gone" }}; kit.guests.push(guest); return guest }}
  if (ctx.patient && typeof fetch === "function") shelf.open()

  // Who comes when nobody plans it: one guest in the first half of a song and one in the second, never while a wonder holds the picture. The song's
  // own number decides, so the same song and history meet the same ones; how rare a thing is, is the size of its share.
  const plan = {of: null, times: [], list: null}
  function plain(frame) {
    const song = `${water.record?.opening ?? ""}|${water.cues?.length ?? 0}|${Math.round(water.ends ?? 0)}`
    if (plan.of !== song && frame.t > 6) { plan.of = song; const len = Math.max(60, (water.ends ?? 180) - frame.t), n = [...song].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, seed); plan.times = [.16, .58].map((x, i) => frame.t + len * (x + .1 * hash(n, i, 3)))
      const all = shelf.list.filter(x => x.kind !== "material"), took = []; plan.list = plan.times.map((_, i) => { const rows = all.filter(x => !took.includes(x)), total = rows.reduce((a, x) => a + ODDS[x.rare], 0); let r = hash(n, i, 5) * total; const one = rows.find(x => (r -= ODDS[x.rare]) <= 0) ?? rows[0]; if (!one) return null; took.push(one)
        const skins = shelf.list.filter(x => goes(one, x, "skin")), wear = hash(n, i, 7) < .4 && skins.length ? skins[Math.floor(hash(n, i, 8) * skins.length)].id : undefined; return [one.id, wear && {skin: wear}] }) }
    const next = plan.list?.[0]; if (!plan.times.length) return; if (next && frame.t > plan.times[0] - 12) ready(...next)
    if (frame.t > plan.times[0] && !kit.guests.length && !["wonder", "meet"].includes(water.stage?.focus)) { plan.times.shift(); plan.list.shift(); if (next && ready(...next).state === "ready") kit.call(...next) }
  }

  const clear = water.clear // how far the nearest wall is from a place, as the rest of the world says it
  // Does the eye see this place? As far as the nearest wall is off, one may step without asking again.
  const seen = p => { const e = camera.position, x = p.x - e.x, y = p.y - e.y, z = p.z - e.z, all = Math.hypot(x, y, z); for (let d = 1.5, n = 0; d < all && n < 40; n++) { const c = clear ? clear(e.x + x * d / all, e.y + y * d / all, e.z + z * d / all) : 60; if (c < .35) return false; d += Math.max(.4, c * .9) } return true }
  // A place in open country ahead for what stands still, where one can see it
  const ahead = (g, r, L) => { let best = null, top = -1e9; const need = r * .75 + 2; for (let i = 0; i < 15; i++) { const w = i * 2.39996 + g.n, ring = .16 + .055 * i, far = 14 + r * 1.9 + i % 3 * 5; at.copy(view.B).addScaledVector(view.R, Math.cos(w) * ring).addScaledVector(view.U, Math.sin(w) * ring * .7).normalize().multiplyScalar(far).add(L); const open = Math.min(0, (water.clear?.(at.x, at.y, at.z) ?? 60) - need), score = open * 3 - ring * 4 - (seen(at) ? 0 : 6); if (score > top) { top = score; best = [at.clone(), open > -.5] } } return best[1] ? best[0] : null }
  // the lead and the camera keep out of what stands
  if (clear) water.clear = (x, y, z) => { let c = clear(x, y, z); for (const s of slots) { const g = s.guest; if (g?.home === "stand" && g.show > .1) c = Math.min(c, Math.hypot(x - g.pos.x, y - g.pos.y, z - g.pos.z) - g.wide * .8) } return c }

  function begin(g, s, L) {
    const {d, got} = g.dish, side_ = hash(g.n, seed, 1) < .5 ? -1 : 1; g.d = d; g.home = g.o.home ?? d.lives.home; g.size = d.size; g.wide = got.reach * d.size + got.company.reach; g.side = g.o.side ?? side_; g.stay = g.o.stay ?? d.lives.stay; g.high = g.wantHigh = (hash(g.n, seed, 2) - .35) * .5; g.near = g.wantNear = best(g); g.yaw = hash(g.n, seed, 3) * TAU
    if (g.home === "stand") { const p = ahead(g, g.wide, L); if (!p) return false; g.pos.copy(p) } else if (g.home === "pass") g.pos.copy(way(g, L, 0)); else g.pos.copy(L)
    g.copies = Array.from({length: got.company.n}, (_, i) => ({i, pos: V(), dir: V(1, 0, 0), size: 0, roll: 0, show: 0, seed: hash(i, 77, 1) * .999, beat: got.company.ways[i * 6 + 5] * TAU, form: undefined}))
    g.state = "here"; g.since = now; s.guest = g; g.slot = s; g.pour = s.fill(d, got); s.own.uFar.value = g.home === "field" ? 64 : 72; return true
  }
  // How far off it is best seen: so that it fills about half of the picture's width or height, and never nearer than its own arms reach
  const best = g => { const t = Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect * 1.15); return clamp(g.wide / (t * .95) - 5, g.wide + 4, 28) }
  // The angle from the middle of the picture at which it crosses: quick at the sides, slow in the middle, so that it is seen for most of its stay
  const across = (g, x) => { const s = 1 - 2 * x; return g.side * 1.1 * (.55 + .45 * view.wide) * (.25 * s + .75 * s * s * s) }
  // Past the lead: out of the far haze on one side, slowly across at its best distance, and away on the other
  const way = (g, L, x) => { const near = smooth(0, .2, x) * smooth(1, .8, x), d = 62 + (g.near - 62) * near, a = across(g, x); return to.copy(view.B).multiplyScalar(Math.cos(a)).addScaledVector(view.R, Math.sin(a)).addScaledVector(view.U, g.high * (.4 + .6 * near)).normalize().multiplyScalar(d).add(L) }

  // The world stands in between more often than not. So a guest that passes looks, four times a second, how far off the eye still sees it whole:
  // it comes that near, and if it would have to come very near, it passes higher or lower. Never nearer than `best` allows its arms.
  const along = g => g.home === "stand" ? .22 + .12 * clamp(g.age / g.stay) : clamp(g.age / g.stay) // how far along its way past us. What stands is always a little to one side
  const open = (g, L, high) => { const a = across(g, clamp(along(g) + (g.home === "stand" ? 0 : .06))), far = best(g), least = Math.min(far, g.wide + 4); dir.copy(view.B).multiplyScalar(Math.cos(a)).addScaledVector(view.R, Math.sin(a)).addScaledVector(view.U, high).normalize()
    for (let d = far; ; d = Math.max(least, d - 3)) { at.copy(L).addScaledVector(dir, d); if (clear(at.x, at.y, at.z) > Math.min(3, g.wide * .4) && seen(at)) return d; if (d <= least) return 0 } }
  const seek = (g, L) => { let d = open(g, L, g.high); if (d < best(g) * .6) for (const high of [.05, .3, -.2, .55, -.45]) { const e = open(g, L, high); if (e > d + 2) { d = e; g.wantHigh = high } } g.wantNear = d || Math.min(best(g), g.wide + 4) }

  function walk(g, frame) {
    const {dt, lead} = frame, L = lead.position, {d, got} = g.dish, C = got.company, A = d.answers, gone = g.state === "leaving", R = C.rows, n = C.n; g.age += dt
    const hear = a => a ? heard[a[0]] * a[1] : 0
    const want = A.open ? clamp(hear(A.open)) : 0; g.open += (want - g.open) * (1 - Math.exp(-dt * (want > g.open ? 3.2 : 1.1))); g.phase = (g.phase + dt / d.body.seconds * (1 + hear(A.hurry) * .9)) % 1; g.slow = (g.slow + dt / d.company.seconds * (1 + hear(A.hurry) * .5)) % 1
    if (!gone && g.age > g.stay) g.leave()
    old.copy(g.pos); if (g.home === "pass" || g.home === "stand") { const stands = g.home === "stand", x = gone && !stands ? 1 : along(g); if (clear && !gone && Math.floor(g.age * 4) !== Math.floor((g.age - dt) * 4)) seek(g, L); g.near += (g.wantNear - g.near) * (1 - Math.exp(-dt * .9)); g.high += (g.wantHigh - g.high) * (1 - Math.exp(-dt * .6)); way(g, L, x)
      // What stands, stands while it is well in the picture. The lead never waits, so when it would be left behind, it comes along
      let pull = 1.4; if (stands) { at.copy(g.pos).sub(camera.position); const far = at.length(), z = at.dot(sight.set(0, 0, -1).applyQuaternion(camera.quaternion)), t = Math.tan(camera.fov * Math.PI / 360) * Math.max(.1, z), off = z < 1 ? 2 : Math.max(Math.abs(at.dot(up.set(0, 1, 0).applyQuaternion(camera.quaternion))) / t, Math.abs(at.dot(side.set(1, 0, 0).applyQuaternion(camera.quaternion))) / t / camera.aspect); pull = 2 * smooth(.4, 1, Math.max(off, far / (best(g) + 7) / 1.5, best(g) * .45 / Math.max(.1, far))) }
      g.pos.addScaledVector(to.sub(g.pos), !stands && g.age <= dt ? 1 : 1 - Math.exp(-dt * pull)) } else if (g.home === "lead") g.pos.addScaledVector(to.copy(L).sub(g.pos), 1 - Math.exp(-dt * 6))
    if (dt > 0) g.vel.lerp(old.sub(g.pos).divideScalar(-dt), Math.min(1, dt * 2))
    g.show = clamp(g.show + (gone ? -dt / 5 : dt / (g.home === "field" ? 7 : 4))); if (gone && g.show <= 0) { g.state = "gone"; g.slot.guest = null; g.slot.crowd.begin(); g.slot.crowd.end(); return }
    // the company: its circles, added up here
    const x = C.poses > 1 ? g.open * 2 : 0, k = Math.min(C.poses > 1 ? 1 : 0, Math.floor(x)), f = x - k, W = C.ways, cs = sum, swell = 1 + hear(A.swell), field = g.home === "field", grown = smooth(0, 1, g.show); for (let r = 1; r < R; r += 2) { const a = (r + 1 >> 1) * g.slow * TAU; cs[r >> 1] = Math.cos(a); trig[r >> 1] = Math.sin(a) }
    const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), tx = Math.max(.05, g.vel.length()); if (g.home === "pass" && d.company.face === "way" && tx > .2) { dir.copy(g.vel).divideScalar(tx) } else dir.set(cy, 0, sy)
    side.crossVectors(dir, up.set(0, 1, 0)).normalize(); up.crossVectors(side, dir); sight.copy(camera.position).sub(L); const len = Math.max(.1, sight.length()); sight.divideScalar(len); const cell = 60, eye = camera.position, room = g.home === "lead" ? 0 : 1.8 + got.reach * g.size * .55
    for (const c of g.copies) {
      let px = 0, py = 0, pz = 0, size = 0, roll = 0, vx = 0, vy = 0, vz = 0; for (let q = 0; q < 2; q++) { const share = q ? f : 1 - f; if (share <= 0) continue; const base = (k + q) * R * n + c.i; for (let r = 0; r < R; r++) { const h = r + 1 >> 1, i = r & 1 ? r >> 1 : (r >> 1) - 1, o = (base + r * n) * 6, e = share * (r ? r & 1 ? cs[i] : trig[i] : 1), s = r ? share * h * (r & 1 ? -trig[i] : cs[i]) : 0; px += W[o] * e; py += W[o + 1] * e; pz += W[o + 2] * e; size += W[o + 3] * e; roll += W[o + 4] * e; vx += W[o] * s; vy += W[o + 1] * s; vz += W[o + 2] * s } }
      to.copy(g.pos).addScaledVector(dir, px).addScaledVector(up, py).addScaledVector(side, pz); let show = grown
      if (field) { // without end: each copy stands again and again, a cell apart, and we see the one next to us. It comes and goes only in the haze
        for (const a of ["x", "y", "z"]) to[a] = eye[a] + ((to[a] - eye[a] + cell / 2) % cell + cell) % cell - cell / 2
        const e = Math.max(Math.abs(to.x - eye.x), Math.abs(to.y - eye.y), Math.abs(to.z - eye.z)); show = smooth(cell / 2, cell / 2 - 6, e) * smooth(0, .4, g.show * 1.4 - .4 * (1 - e / 30)); const h = Math.hypot(to.x - L.x, to.z - L.z), keep = 3 + g.size * .28; if (h < keep) { const m = keep / Math.max(.3, h); to.x = L.x + (to.x - L.x) * m; to.z = L.z + (to.z - L.z) * m } }
      else if (g.home === "pass") { old.copy(to).sub(L); const al = clamp(old.dot(sight), 0, len + 4); old.addScaledVector(sight, -al); const e = old.length(), space = al > 0 ? room : room + 1.2; if (e < space) to.addScaledVector(old, (space - e) / Math.max(.2, e)) } // never across the lead, never into the lens
      c.pos.copy(to); c.size = Math.max(0, size) * g.size * swell; c.roll = roll; c.show = show
      const face = d.company.face; if (face === "same") c.dir.copy(dir); else { if (face === "way") { const w = TAU / d.company.seconds; at.copy(dir).multiplyScalar(vx * w + (g.home === "pass" ? tx : 0)).addScaledVector(up, vy * w).addScaledVector(side, vz * w) } else at.copy(to).sub(g.pos).multiplyScalar(face === "in" ? -1 : 1); const m = at.length(); if (m > .02) { at.divideScalar(m); at.y = clamp(at.y, -.9, .9); c.dir.lerp(at, g.age <= dt * 2 ? 1 : Math.min(1, dt * 3)).normalize() } }
    }
    if (g.met === null && g.show > .9 && (g.home !== "pass" || g.age / g.stay > .22)) g.met = now
    g.slot.own.uGlow.value = clamp(hear(A.glow)); g.slot.own.uBeat.value = A.beat * (ctx.reduced ? .3 : 1) * 1.1
  }
  return {
    object,
    step(frame) {
      const {dt, music: m, lead, life} = frame, P = water.pulse; now = frame.t
      const w = {loud: water.loud ?? m.level, burst: water.burst ?? m.release, low: m.low, air: m.air, voice: P?.sing ?? m.pres, gather: m.gather, breath: P ? clamp(P.breath) : m.gather, hush: m.hush, life}; for (const k in heard) heard[k] += (clamp(w[k] ?? 0) - heard[k]) * (1 - Math.exp(-dt * (w[k] > heard[k] ? 9 : 3)))
      to.set(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); view.wide = clamp(camera.aspect / 1.6, .42, 1)
      if (!view.B) { view.B = to.clone(); view.U.copy(up) } else { view.B.addScaledVector(to.sub(view.B), dt * .5).normalize(); view.U.addScaledVector(up.sub(view.U), dt * .5) } view.U.addScaledVector(view.B, -view.U.dot(view.B)).normalize(); view.R.crossVectors(view.B, view.U)
      kit.choose?.(frame, kit); if (!kit.guests.length) return
      for (const g of kit.guests) { if (g.state === "making") { if (g.dish.state === "no" || now - g.since > 30) g.state = "gone"; else if (g.dish.state === "ready" && ctx.built?.whole !== false /* a page that still opens has better things to do */) { const s = free(); if (s && !begin(g, s, lead.position) && now - g.since > 12) g.state = "gone" } } if (g.slot && g.state !== "gone") walk(g, frame) /* also while the card is still being told: its life hangs on the song, not on the pictures */ }
      if (kit.guests.some(g => g.state === "gone")) kit.guests = kit.guests.filter(g => g.state !== "gone")
    },
    draw() {
      for (const s of slots) { const g = s.guest; if (!g) continue
        if (g.pour) { if (ctx.patient) { if (g.pour.next().done) g.pour = null; continue } while (!g.pour.next().done); g.pour = null } // one strip with each picture. A film pours it all
        const {got} = g.dish, C = s.crowd; look(ctx, camera); C.begin(); for (const c of g.copies) { const z = c.size * c.show; if (z > .001) C.put(c, c.pos.x, c.pos.y, c.pos.z, z, z * got.reach * 1.6, z * got.reach, c.dir.x, c.dir.y, c.dir.z, c.roll, g.phase * TAU + c.beat, g.open, c.seed, smooth(0, .6, c.show)) } C.end() }
    },
    dispose() { kitchen.dispose(); for (const s of slots) s.dispose(); if (clear) water.clear = clear; delete water.kit },
  }
}
