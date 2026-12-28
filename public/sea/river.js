// THE RIVER: a match with the sea's own jellyfish, in the sea's own water, to the song that is heard (?sea=play&river). You tow a beating heart up a bright
// current, and two others want it. The rules and the song's beats are the game's own (doors.js says where it is) and know no picture; their view says what is where.
// This file is the sea's half: the lens from above, the swimmers and the lines. The numbers and the finger are the page's (river-page.js).
//
//   water.river = {step() -> view, news, shown, heart, us, call}   from the page: null while nobody plays. call: the invitation before a match (river-call.js), until the match has its heart. news: the view is a new one. shown: 0 to 1, how far the lens has come. heart, us: where it and the three are drawn.
//   water.match                                           from the sea: the calm water a match needs. From take() on the lead and the lens are written here, after the director.
//                                                         The sea leaves out what stands in the way as long as this lens cannot see it. So the lens never tilts.
//
// A match can end at any moment. Then the sea leads lens and lead home, and all that is drawn here fades.
import * as THREE from "/vendor/three-160.module.js"
import {createLines, LINE, TRAIL, HEART, SIGN, GLOW, NIGHT, PETAL, SHADE} from "./river-lines.js"
import {createCallPicture} from "./river-call.js"

export const MIDDLE = 398, WIDE = 440, HIGH = 830 // the plane: what lies in the middle of the picture, and the least of it that a picture shows
export const ROOM = {wide: 12.1, along: 10.3, high: 7.3, back: 12.2, above: 17.1, speed: 5.2} // the free water it needs, in metres round the lead's way
const DEEP = 21, FOV = 62, SLANT = .95, COMES = 1.8, PAST = 64
const LIT = .6 // while a match hears no song, the sea stays as lively as in an ordinary one: with the sea its jellyfish would go dark, just when somebody looks for themselves
const MISS = 1.3 // so long a missed swipe is seen, in seconds
export const NEAR = .55, WAVE = .75 // you have won: how far your bell comes towards the lens, and when, in seconds of the end, its light runs through the whole river, once
export const GONE = .5 // seconds until nothing of a match is to be seen
const FULL = 9, COLOURS = [[1.6, .40, .24], [.20, 1.25, 1.1], [1.45, .92, .16]], HOT = [2.6, 1.5, .7], BLOSSOM = [.95, .30, .85], DARK = [.02, .012, .03], ASH = [.16, .15, .2]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x) }
/** The heart beats twice, as hearts do. since: seconds from the song's beat. */
export const lub = since => Math.exp(-since / .07) + (since > .17 ? .55 * Math.exp(-(since - .17) / .07) : 0)
/** How much of the plane a picture shows from top to bottom. */
export const highOf = aspect => Math.max(HIGH, WIDE / aspect)
/** Where the clock stands: how far each of the five petals has grown, 0 to 1, one after the other. petals: the bridge's count, 0 to 15, that is full when the song opens. */
export const petalOut = (petals, i) => clamp((petals - i * 3) / 3)

export function create(ctx) {
  const {water, camera} = ctx, lines = createLines(ctx), {own} = lines, object = new THREE.Group(), V3 = () => new THREE.Vector3(); object.add(lines.band)
  const way = V3(), from = V3(), base = V3(), f = V3(), up = V3(), right = V3(), to = V3(), aim = V3(), v = V3(), w = V3(), eye = V3(), lens = new THREE.Quaternion(), m4 = new THREE.Matrix4(), Y = V3().set(0, 1, 0)
  const body = (kind, seed) => ({kind, seed, size: 1, pos: V3(), dir: V3().set(0, 1, 0), show: 0, bank: 0, phase: 0, drive: 1, turn: 0}), rivals = [null, body("moth", 2.5 / 6), body("plume", 1.5 / 6)], bloom = body("petal", 3.5 / 6), ours = [rivals[1], rivals[2], bloom]
  // Where all four were in the last second (three swimmers and the heart), for what they draw behind them.
  const track = new Float32Array(PAST * 8); let kept = 0
  const calls = createCallPicture({lines, bloom, camera, water}), SWAP = .6; let lit = false // the invitation, how far the lens has come when the match takes its heart over, and whether it did
  const past = (i, back, axis) => { const k = Math.min(back, kept - 1); return track[((kept - 1 - k) % PAST) * 8 + i * 2 + axis] + (axis ? k / 60 * 140 : 0) }
  // What has just happened, for a second. A sea makes nothing new in a step, so there are four places for it.
  const after = Array.from({length: 4}, () => ({kind: "", who: 0, was: 0, n: 0, x: 0, y: 0, hx: 0, hy: 0, t: -9})), wide = {dx: 0, dy: 0, far: 0, t: -9}; let turn = 0, free = true, means = 0
  // The three and the heart as they are drawn. That is the view, but at the end, when the match stands still and the picture goes on, and just after it, when all swim back to their places.
  const spot = () => ({x: 200, y: MIDDLE, dx: 0, dy: -1, mode: "swim", k: 0, holds: false}), us = [spot(), spot(), spot()], old = [spot(), spot(), spot(), spot()], last = spot(), heart = {x: 200, y: MIDDLE, holder: -1, stake: 0, open: 0, given: 0}; let back = 0, ended = false, grown = 0, won = 0
  function stand(dt) {
    const over = view.phase === "over", h = view.heart; if (ended && !over) { back = 1; us.forEach((p, i) => { old[i].x = p.x; old[i].y = p.y }); old[3].x = heart.x; old[3].y = heart.y }
    if (over && !ended) { last.x = h.x; last.y = h.y; for (let j = 0; j < view.count; j++) if (view.events[j].kind === "opening") { last.x = view.events[j].x; last.y = view.events[j].y } } ended = over; back = Math.max(0, back - dt / .9)
    for (let i = 0; i < 3; i++) { const p = us[i], q = view.swimmers[i]; p.x = q.x; p.y = q.y; p.dx = q.dx; p.dy = q.dy; p.mode = over ? "swim" : q.mode; p.k = q.k; p.holds = q.holds }
    heart.x = h.x; heart.y = h.y; heart.holder = h.holder; heart.stake = h.stake; heart.open = heart.given = 0
    if (over) { // The heart opens where the song has opened it, for the rules have a new one already.
      heart.x = last.x; heart.y = last.y; // The winner comes forward and gets it, and the other two swim off. Whoever has lost need not watch it for long.
      const {winner} = view, t = view.over * (winner ? 1.5 : 1), e = soft((t - .25) / 1.1), side = us[winner === 1 ? 2 : 1].x < us[winner === 0 ? 2 : 0].x ? -1 : 1; grown = e; won = winner; let n = winner === 0 ? 1 : 0
      for (let i = 0; i < 3; i++) { const p = us[i], to = i === winner ? 200 : 200 + 360 * (i === n ? -side : side), high = i === winner ? 300 : p.y - 90; if (e < 1 && Math.abs(to - p.x) > 1) { const l = Math.hypot(to - p.x, high - p.y) || 1; p.dx = (to - p.x) / l; p.dy = Math.min(-.35, (high - p.y) / l) } else { p.dx = 0; p.dy = -1 } p.x += (to - p.x) * e; p.y += (high - p.y) * e }
      const w = us[winner], q = soft((t - .55) / .6), y = winner ? 62 : 0; heart.open = soft(t / .3) * (1 - q); heart.x += (w.x - heart.x) * q; heart.y += (w.y + y - 6 * !winner - heart.y) * q; heart.given = q; heart.holder = winner && q > .9 ? winner : -1; heart.stake = 0; us.forEach((p, i) => { p.holds = i === heart.holder })
    } else grown = soft(back)
    if (back) { const b = soft(back); us.forEach((p, i) => { p.x += (old[i].x - p.x) * b; p.y += (old[i].y - p.y) * b }); heart.x += (old[3].x - heart.x) * b; heart.y += (old[3].y - heart.y) * b }
  }
  let life = null, calm = null, gone = 0, k = 0, still = 0, dark = 0, view = null, u = 1
  const place = (x, y, out) => out.copy(eye).addScaledVector(f, DEEP).addScaledVector(right, (x - 200) * u).addScaledVector(up, (MIDDLE - y) * u)
  const point = (x, y, out) => out.copy(right).multiplyScalar(x).addScaledVector(up, -y)
  const {line} = lines, trail = (i, back, wide, colour, light, alpha) => { const ax = past(i, back, 0), ay = past(i, back, 1), mx = past(i, back >> 1, 0), my = past(i, back >> 1, 1), x = past(i, 0, 0), y = past(i, 0, 1); line(TRAIL, ax, ay, 2 * mx - (ax + x) / 2, 2 * my - (ay + y) / 2, x, y, wide * .15, wide, colour, light, alpha) }
  // One who only waits gives way where it would cover the other rival. The place in the rules stays what it is.
  // It goes there and comes back in a quarter of a second.
  const seen = [spot(), spot(), spot()], aside = [spot(), spot(), spot()], busy = q => q.mode === "coil" || q.mode === "leap"
  function look(i, dt) {
    const p = us[i], o = us[3 - i], a = aside[i], s = seen[i]; let ax = 0, ay = 0
    if (!busy(p) && !p.holds && (i === 2 || busy(o) || o.holds)) { const x = p.x - o.x, y = p.y - o.y, l = Math.hypot(x, y) || 1, give = Math.max(0, 62 - l) * .75; ax = x / l * give; ay = y / l * give }
    const q = kept ? 1 - Math.exp(-dt * 12) : 1; a.x += (ax - a.x) * q; a.y += (ay - a.y) * q; s.x = p.x + clamp(a.x, Math.min(0, 24 - p.x), Math.max(0, 376 - p.x)); s.y = p.y + a.y; return s
  }
  function swim(t, dt) {
    const h = heart
    for (let i = 1; i < 3; i++) {
      const p = us[i], q = look(i, dt), b = rivals[i], coil = p.mode === "coil" ? p.k : 0, leap = p.mode === "leap", falls = p.mode === "tumble", x = q.x, y = q.y
      place(x, y, b.pos); point(p.dx, p.dy, aim); if (falls) aim.applyAxisAngle(f, (1 - p.k) * 10.8); aim.addScaledVector(f, -.12).normalize(); b.dir.lerp(aim, coil || leap || falls ? .35 : .15).normalize()
      b.size = (i === 1 ? 66 : 80) * u * (1 - .2 * tired(p)) * (leap ? 1.15 : 1 + .10 * coil + (i === won ? .7 * grown : 0)); b.drive = leap ? 0 : 1 + coil; b.phase += leap ? .02 : .09 + .1 * coil; b.show = k * (falls ? .7 : 1)
      v.crossVectors(b.dir, Y).normalize(); w.crossVectors(v, b.dir); b.bank = Math.atan2(-f.dot(v), -f.dot(w)) + .28 // its flat side to the lens
    }
    bloom.drive = Math.max(.12, .95 - .05 * h.stake); bloom.phase = 1.2 + .25 * Math.sin(t * 2.4); bloom.dir.copy(f).multiplyScalar(-.96).addScaledVector(up, .2).normalize(); bloom.bank = t * .12
  }
  /** Whoever has broken off a strike is slow for half a second, and small and pale. */
  const tired = p => p.mode === "tired" ? Math.min(1, (1 - p.k) * 3, p.k * 10) : 0
  /** What has happened in this step stays to be seen for a while. */
  function keep(t) {
    for (let j = 0; j < view.count; j++) { const e = view.events[j]; if (e.kind === "wide") { wide.dx = e.dx; wide.dy = e.dy; wide.far = e.size; wide.t = t; continue } if (e.kind === "save") free = false; else if (e.kind === "catch" || e.kind === "opening") free = true; if (e.kind !== "theft" && e.kind !== "save" && e.kind !== "opening") continue
      const a = after[turn++ % 4], was = e.kind === "theft" ? e.from : e.who; a.kind = e.kind; a.who = e.who; a.was = was; a.n = e.n; a.x = e.x; a.y = e.y; a.hx = kept ? past(3, 0, 0) : e.x; a.hy = kept ? past(3, 0, 1) : e.y; a.t = t }
  }
  const streak = (x, y, zx, zy, a, w) => { line(TRAIL, x, y, (x + zx) / 2, (y + zy) / 2, zx, zy, w * .7, w, COLOURS[0], 1.3, a); lines.round(GLOW, zx, zy, w * 1.4, COLOURS[0], 1.6, a, .5) }
  function draw(t, drawn) {
    const h = heart, over = view.phase === "over", l = view.line, held = h.holder >= 0, tower = held ? us[h.holder] : null, warn = l.on && !over ? l.warn : 0, beat = lub(view.beat), r = (20 + 3 * Math.sqrt(h.stake)) * (1 + .7 * h.open) * (1 + .13 * beat) * (1 - .10 * warn)
    let hx = h.x, hy = h.y; if (warn && l.from >= 0) { const q = us[l.from], x = h.x - q.x, y = h.y - q.y, s = Math.hypot(x, y) || 1; hx += x / s * 9 * warn + 2.5 * warn * Math.sin(t * 108); hy += y / s * 9 * warn } // it shrinks back
    const {river} = water; if (river) { river.heart.x = hx; river.heart.y = hy; river.heart.r = r }
    place(hx, hy - 4, bloom.pos); bloom.size = r * 2.35 * u; own.uHeart.value.set(hx, hy, .30 + .035 * h.stake + .35 * beat + .5 * (over ? 0 : view.petals / 15), 55 + 3.5 * h.stake)
    lines.dim = drawn; lines.begin(); const stain = own.uStain.value; stain.w = 0
    // A theft snaps the line and stains the water. A save leaves the water as it is: the line comes home with what was at stake, your bell glows if anything was
    // at stake, and the heart has gone out until somebody has it again, or for a moment. While it still shone beside the one who had missed, everybody took it for stolen.
    let out = 0
    for (const e of after) { const a = t - e.t; if (a < 0 || a > 1.1) continue
      const p = us[Math.max(0, e.was)], c = COLOURS[Math.max(0, e.was)]
      if (e.kind === "theft") {
        const q = 1 - Math.min(1, a / .42), s = 1 - q, tx = p.x + (e.x - p.x) * q + 34 * s * Math.sin(s * 9), ty = p.y + (e.y - p.y) * q, bend = .5 * Math.sin(s * 7), thief = COLOURS[e.who]
        stain.set(thief[0] * .8, thief[1] * .8, thief[2] * .8, a < .12 ? a / .12 : Math.max(0, 1 - (a - .12) / .95)); own.uFrom.value.set(e.x, e.y, 60 + 1500 * a)
        if (q > 0) line(LINE, p.x, p.y + 10, (p.x + tx) / 2 - (e.y - p.y) * bend, (p.y + ty) / 2 + (e.x - p.x) * bend, tx, ty, 5, 3 + 7 * q, c, 1, 1, 1, q)
        lines.round(GLOW, e.x, e.y, 26 + 260 * a, thief, 1.3, 1 - a / .3, .6)
      } else if (e.kind === "save") {
        if (!free) out = Math.max(out, a < .7 ? 1 : 1 - (a - .7) / .4)
        const q = 1 - soft(a / .37), tx = p.x + (e.hx - p.x) * q, ty = p.y + (e.hy - 30 * (1 - q) - p.y) * q; if (q > .02) line(LINE, p.x, p.y, (p.x + tx) / 2, (p.y + ty) / 2, tx, ty, 6, 9, c, 1.6, 1)
        if (e.n > 0) lines.round(GLOW, p.x, p.y, 74, c, 3.2, Math.sin(Math.PI * Math.min(1, .25 + a / 1.1 * .75)), FULL) // no ring: a ring is the song's
      } else lines.round(GLOW, e.x, e.y, 40 + 420 * a, HOT, 1, 1 - a / .8, .55 + .25 * a) // the song opens the heart
    }
    const wave = over && !view.winner ? view.over - WAVE : -1; if (wave > 0 && wave < 2.2) { const p = us[0]; stain.set(1.7, .95, .42, Math.min(1, wave / .15) * (1 - soft((wave - .7) / 1.5))); own.uFrom.value.set(p.x, p.y, 60 + 1100 * wave); lines.round(GLOW, p.x, p.y, 60 + 760 * wave, HOT, .9, .55 * (1 - wave / 1.1), .8) }
    for (let i = 0; i < 3; i++) { const p = us[i], leap = p.mode === "leap", falls = p.mode === "tumble", missed = i && (falls || leap && !held && !view.swimmers[i].drop)
      if (tired(p)) lines.round(SHADE, i ? seen[i].x : p.x, i ? seen[i].y : p.y, 44, DARK, 1, .55 * tired(p))
      if (missed) { const q = seen[i]; lines.round(SHADE, q.x, q.y, 46, DARK, 1, .5 * (falls ? Math.min(1, (1 - p.k) * 3.6) : 1)); trail(i, 17, 9, ASH, 1.6, .5) } else if (leap) trail(i, 17, 17, COLOURS[i], 1, .95); else if (i) trail(i, 20, 7, COLOURS[i], 1, .35) }
    if (!held && !over && kept > 4) trail(3, Math.min(21, kept - 1), 24, HOT, 1, .95 * (1 - out))
    const ago = t - wide.t, missed = held && !over && ago >= 0 && ago < MISS ? 1 - soft((ago - MISS + .4) / .4) : 0
    if (held) { lines.dim = lit ? 1 : drawn // whoever has taken the heart sees it held all the way
      const x = hx - tower.x, y = hy - tower.y, s = Math.hypot(x, y) || 1, rim = h.holder ? 14 : 19, ax = tower.x + x / s * rim, ay = tower.y + y / s * rim, zx = hx - x / s * r * .55, zy = hy - y / s * r * .55, sag = 7 * Math.sin(t * 6) * (1 - warn)
      // While the words of a first match mean this line, and when a swipe has missed it, it is lit and breathes: "it" is neither the rival nor the heart.
      const bx = (ax + zx) / 2 - y / s * sag, by = (ay + zy) / 2 + x / s * sag, bright = Math.max(means, missed) * (.8 + .2 * Math.sin(t * 6)); if (bright > .01) line(LINE, ax, ay, bx, by, zx, zy, 17, 17, COLOURS[h.holder], 1.3, .34 * bright)
      const hot = over ? .5 : clamp((l.at * s - rim) / Math.max(1, s - rim - r * .55), .1, .9), wide = 4.6 + 3 * bright, light = 1 + 1.1 * bright, told = h.holder && !over ? water.river?.belief : null
      if (told) told.thread({line, LINE, i: h.holder, t, ax, ay, zx, zy, ux: x / s, uy: y / s, tower: seen[h.holder], wide, colour: COLOURS[h.holder], light, hot, warn})
      else line(LINE, ax, ay, bx, by, zx, zy, wide, wide, COLOURS[h.holder], light, 1, hot, warn)
      lines.dim = drawn
    }
    // The clock: for the last fifteen seconds before the song opens five petals grow from the heart, three seconds each, and the water round it grows light. The flower is full when the song opens.
    // At the end all five open wide, once.
    const mine = over && !view.winner ? h.given : 0; bloom.show = view.petals > 0 && !over ? 0 : (lit ? 1 : k) * (1 - mine)
    for (let i = 0; i < 5; i++) { const o = over ? 1.5 * h.open : petalOut(view.petals, i); if (!o) continue
      const a = Math.PI / 2 + (i - 2) * 2 * Math.PI / 5, c = Math.cos(a), s = Math.sin(a), z = r * (1 + .95 * o), fold = 14 * (1 - o), mid = (r * .7 + z) / 2; line(PETAL, hx + c * r * .7, hy + s * r * .7, hx + c * mid - s * fold, hy + s * mid + c * fold, hx + c * z, hy + s * z, r * .42 * o + 1, r * .42 * o + 1, BLOSSOM, 1 - .65 * out, .95) }
    if (mine) lines.round(GLOW, us[0].x, us[0].y, 150 * (1 + .08 * beat), HOT, .3 + .25 * beat, mine, FULL) // you have won: the heart beats in your bell, and gives light from there
    lines.dim = lit ? 1 : drawn; lines.round(HEART, hx, hy, r * 1.32 * (1 - .15 * mine), HOT, 1, 1 - .15 * mine, out); lines.dim = drawn
    // A swipe that did nothing leaves you all the same, as far as a strike reaches. Then a fainter one goes the way to the line. Both begin at your jellyfish, also while it swims on, and are no longer than that way: they open like a V, and that is how far off it was. One that goes out of the picture ends at its edge, or nobody would see where it went.
    if (missed) { const p = us[0], e = soft(ago / .35), g = soft((ago - .3) / .35), edge = Math.min(wide.dx ? ((wide.dx > 0 ? 385 : 15) - p.x) / wide.dx : 1e9, wide.dy ? (MIDDLE + (wide.dy > 0 ? 330 : -330) - p.y) / wide.dy : 1e9), far = Math.min(wide.far, Math.max(60, Math.min(edge, Math.max(90, Math.hypot(l.x - p.x, l.y - p.y))))) * e
      streak(p.x, p.y, p.x + wide.dx * far, p.y + wide.dy * far, missed, 15); if (g) streak(p.x, p.y, p.x + (l.x - p.x) * g, p.y + (l.y - p.y) * g, .7 * missed, 11) }
    // The signs lie over the heart, for they must be seen wherever they come from. They are never short: one who is already at the line has it through the body.
    if (held && !over) for (let i = 0; i < 3; i++) { const p = us[i], coil = p.mode === "coil" ? p.k : i === l.from ? l.warn * (p.mode === "leap" ? 0 : 1) : 0; if (i === h.holder || !coil || i && water.river?.belief) continue
      const cx = tower.x + (hx - tower.x) * l.at - p.x, cy = tower.y + (hy - tower.y) * l.at - p.y, s = Math.hypot(cx, cy) || 1, end = s - 4, start = Math.min(26, end - 62), x = cx / s, y = cy / s, mid = (start + end) / 2
      line(SIGN, p.x + x * start, p.y + y * start, p.x + x * mid, p.y + y * mid, p.x + x * end, p.y + y * end, 16, 6, COLOURS[i], 1, 1, t * 3 % 1, Math.max(1, (end - start) / 26), .2 + .8 * coil) }
    water.river?.belief?.show({line, rivals, seen, us, heart, at: l.at, t, over, f, Y, v, w, point, SIGN, COLOURS})
    if (dark > .01) line(NIGHT, 200, -150, 200, 400, 200, 950, 600, 600, DARK, 1, .8 * dark, us[0].x, us[0].y)
    lines.end()
  }
  function hide() { k = still = dark = kept = back = 0; ended = lit = false; calm = null; calls.end(); own.uShow.value = own.uBand.value = 0; lines.band.visible = lines.ribbons.visible = false; for (const b of ours) b.show = 0 }
  return {
    object,
    step(frame) {
      const {t, dt, lead} = frame
      if (!lines.ribbons.parent && object.parent) { object.parent.add(lines.ribbons); life = object.parent.children.find(o => o.userData.life); life?.userData.life[1].more.push(ours) } // over everything, as the lead is; and after the lead, for the first with its mark is taken for it
      const river = water.river, match = water.match, call = river?.call ?? null; if (!river && !k) { if (calls.on) hide(); return }
      if (river) { view = river.step(); river.us = us } if (!view) return
      // Between two matches in one calm water the lens stays. Other water is another place, so first the sea leads there.
      const on = !!river && view.phase !== "off" && (view.phase !== "asking" || (!!calm || !!call?.taken) && !!match?.ready) && (!calm || match?.ready === calm.ready)
      if (on && !calm && match?.ready) { calm = {speed: match.ready.speed, ready: match.ready}; from.copy(match.ready.from); way.copy(match.ready.way).normalize(); gone = 0; k = 0; kept = 0; free = true; for (const e of after) e.t = -9; wide.t = -9; match.take() }
      if (!calm) { if (call) calls.step(frame, call, highOf(camera.aspect)); else if (calls.on) hide(); return }
      const left = on ? river.left : 0, rate = left ? Math.min(1 / COMES, (1 - k) / left) : 1 / COMES // so long the line about the recording must still be read: the lens rises more slowly and is up just then
      k = on ? Math.max(k, Math.min(left ? .999 : 1, k + dt * rate)) : clamp(k - dt / GONE); const show = soft(k), drawn = on ? soft((k - .6) / .4) : show; if (river) river.shown = drawn; if (!on && !k) return hide()
      still = clamp(still + dt * (frame.music?.level > 0 ? -.5 : 2)); frame.life = Math.max(frame.life ?? 0, LIT * soft(still) * show)
      own.uShow.value = on ? 1 : show; own.uBand.value = drawn; // the lines and the numbers come when the lens is nearly there: before that they would hang beside the jellyfish
      lines.band.visible = lines.ribbons.visible = true
      if (on) { // when it is over the sea has the lens and the lead again, at once
        const waits = view.phase === "ready" || view.phase === "asking"; dark = clamp(dark + dt * (waits ? 1.2 : -5))
        if (!waits && view.phase !== "held") gone = Math.min(calm.ready.length, gone + calm.speed * dt); match.gone = gone // the page ends a match before that, but it only looks when a picture is drawn
        base.copy(from).addScaledVector(way, gone)
        right.crossVectors(way, Y).normalize(); up.crossVectors(right, way).normalize(); f.copy(way).multiplyScalar(Math.cos(SLANT)).addScaledVector(up, -Math.sin(SLANT)).normalize(); up.crossVectors(right, f).normalize()
        u = 2 * DEEP * Math.tan(FOV * Math.PI / 360) / highOf(camera.aspect); eye.copy(base).addScaledVector(f, -DEEP); lens.setFromRotationMatrix(m4.makeBasis(right, up, v.copy(f).negate()))
        camera.position.lerp(eye, show); camera.quaternion.slerp(lens, show); camera.fov += (FOV - camera.fov) * show; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
        stand(dt); const p = us[0]; place(p.x, p.y, to); if (!won) to.lerp(eye, NEAR * grown); if (show < 1) v.copy(to).sub(lead.position); lead.position.lerp(to, show); point(p.dx, p.dy, aim).normalize(); lead.velocity.lerp(v.copy(aim).multiplyScalar(waits ? .6 : 3), show); if (aim.lengthSq() > .5) lead.forward.lerp(aim, .2 * show).normalize()
        own.uO.value.copy(eye).addScaledVector(f, DEEP); own.uRt.value.copy(right).multiplyScalar(u); own.uUp.value.copy(up).multiplyScalar(u); own.uF.value.copy(f); own.uT.value = view.stream.time; own.uWind.value.set(view.stream.a, view.stream.b, view.stream.bend, view.stream.wind)
        water.cast.host = water.cast.growth = 0 // no great beast and no new growth beside a match
        if (river.news) { river.news = false; keep(t) } if (!waits) { const o = kept % PAST * 8; for (let i = 0; i < 3; i++) { track[o + i * 2] = us[i].x; track[o + i * 2 + 1] = us[i].y } track[o + 6] = heart.x; track[o + 7] = heart.y; kept++ } else kept = 0
      } else for (const b of ours) b.show = Math.min(b.show, show)
      means = clamp(means + dt * (on && view.word?.line && view.phase === "playing" ? 5 : -5))
      if (on) { swim(t, dt); if (!call) return draw(t, drawn); place(heart.x, heart.y, to); calls.step(frame, call, highOf(camera.aspect), to, k / SWAP); if (k >= SWAP) { river.call = null; calls.end(); lit = true; draw(t, drawn) } }
    },
    draw() { // no wild twin near: these three kinds are the match's. The next step brings the others back
      if (k > .5) for (const s of life?.userData.life ?? []) for (const list of s.more ?? []) if (list !== ours) for (const b of list) if (b.kind === "moth" || b.kind === "plume" || b.kind === "petal") b.show = 0
    },
    dispose() { lines.dispose(); lines.ribbons.removeFromParent(); const more = life?.userData.life[1].more; if (more?.includes(ours)) more.splice(more.indexOf(ours), 1) },
  }
}
