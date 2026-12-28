// THE RIVER: a match with the sea's own jellyfish, in the sea's own water, to the song that is heard (?sea=play&river). You tow a beating heart up a bright
// current, and two others want it. The rules and the song's beats are the game's own (doors.js says where it is) and know no picture; their view says what is where.
// This file is the sea's half: the lens from above, the swimmers and the lines. The numbers and the finger are the page's (river-page.js).
//
//   water.river = {step() -> view, news, shown, heart}   from the page: null while nobody plays. news: the view is a new one. shown: 0 to 1, how far the lens has come. heart: where it is drawn.
//   water.match                                           from the sea: the calm water a match needs. From take() on the lead and the lens are written here, after the director.
//                                                         The sea leaves out what stands in the way as long as this lens cannot see it. So the lens never tilts.
//
// A match can end at any moment. Then the sea leads lens and lead home, and all that is drawn here fades.
import * as THREE from "/vendor/three-160.module.js"
import {createLines, LINE, TRAIL, HEART, SIGN, GLOW, NIGHT, PETAL, SHADE} from "./river-lines.js"

export const MIDDLE = 398, WIDE = 440, HIGH = 830 // the plane: what lies in the middle of the picture, and the least of it that a picture shows
export const ROOM = {wide: 12.1, along: 10.3, high: 7.3, back: 12.2, above: 17.1, speed: 5.2} // the free water it needs, in metres round the lead's way
const DEEP = 21, FOV = 62, SLANT = .95, COMES = 1.8, PAST = 64
export const GONE = .5 // seconds until nothing of a match is to be seen
const COLOURS = [[1.6, .40, .24], [.20, 1.25, 1.1], [1.45, .92, .16]], HOT = [2.6, 1.5, .7], BLOSSOM = [.95, .30, .85], DARK = [.02, .012, .03], ASH = [.16, .15, .2]
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x) }
/** The heart beats twice, as hearts do. since: seconds from the song's beat. */
export const lub = since => Math.exp(-since / .07) + (since > .17 ? .55 * Math.exp(-(since - .17) / .07) : 0)
/** How much of the plane a picture shows from top to bottom. */
export const highOf = aspect => Math.max(HIGH, WIDE / aspect)
/** Where the clock stands: how far each of the five petals is out, 0 to 1. petals: the bridge's count, 0 to 15, that is full when the song opens. */
export const petalOut = (petals, i) => petals > 0 ? clamp((15 - petals - (4 - i) * 3) / .4) : 0

export function create(ctx) {
  const {water, camera} = ctx, lines = createLines(ctx), {own} = lines, object = new THREE.Group(), V3 = () => new THREE.Vector3(); object.add(lines.band)
  const way = V3(), from = V3(), base = V3(), f = V3(), up = V3(), right = V3(), to = V3(), aim = V3(), v = V3(), w = V3(), eye = V3(), lens = new THREE.Quaternion(), m4 = new THREE.Matrix4(), Y = V3().set(0, 1, 0)
  const body = (kind, seed) => ({kind, seed, size: 1, pos: V3(), dir: V3().set(0, 1, 0), show: 0, bank: 0, phase: 0, drive: 1, turn: 0}), rivals = [null, body("moth", 2.5 / 6), body("plume", 1.5 / 6)], bloom = body("petal", 3.5 / 6), ours = [rivals[1], rivals[2], bloom]
  // Where all four were in the last second (three swimmers and the heart), for what they draw behind them.
  const track = new Float32Array(PAST * 8); let kept = 0
  const past = (i, back, axis) => { const k = Math.min(back, kept - 1); return track[((kept - 1 - k) % PAST) * 8 + i * 2 + axis] + (axis ? k / 60 * 140 : 0) }
  // What has just happened, for a second. A sea makes nothing new in a step, so there are four places for it.
  const after = Array.from({length: 4}, () => ({kind: "", who: 0, was: 0, x: 0, y: 0, hx: 0, hy: 0, t: -9})); let turn = 0
  let life = null, calm = null, gone = 0, k = 0, dark = 0, view = null, u = 1
  const place = (x, y, out) => out.copy(eye).addScaledVector(f, DEEP).addScaledVector(right, (x - 200) * u).addScaledVector(up, (MIDDLE - y) * u)
  const point = (x, y, out) => out.copy(right).multiplyScalar(x).addScaledVector(up, -y)
  const {line} = lines, trail = (i, back, wide, colour, light, alpha) => { const ax = past(i, back, 0), ay = past(i, back, 1), mx = past(i, back >> 1, 0), my = past(i, back >> 1, 1), x = past(i, 0, 0), y = past(i, 0, 1); line(TRAIL, ax, ay, 2 * mx - (ax + x) / 2, 2 * my - (ay + y) / 2, x, y, wide * .15, wide, colour, light, alpha) }
  // One who only waits gives way where it would cover the other rival. The place in the rules stays what it is.
  const seen = {x: 0, y: 0}
  function look(i) {
    const p = view.swimmers[i], o = view.swimmers[3 - i], busy = q => q.mode === "coil" || q.mode === "leap"; seen.x = p.x; seen.y = p.y
    if (!i || busy(p) || p.holds || i === 1 && !busy(o) && !o.holds) return seen
    const x = p.x - o.x, y = p.y - o.y, l = Math.hypot(x, y) || 1, give = Math.max(0, 62 - l) * .75; seen.x = clamp(p.x + x / l * give, 24, 376); seen.y = p.y + y / l * give; return seen
  }
  function swim(t) {
    const h = view.heart
    for (let i = 1; i < 3; i++) {
      const p = view.swimmers[i], q = look(i), b = rivals[i], coil = p.mode === "coil" ? p.k : 0, leap = p.mode === "leap", falls = p.mode === "tumble", x = q.x, y = q.y
      place(x, y, b.pos); point(p.dx, p.dy, aim); if (falls) aim.applyAxisAngle(f, (1 - p.k) * 10.8); aim.addScaledVector(f, -.12).normalize(); b.dir.lerp(aim, coil || leap || falls ? .35 : .15).normalize()
      b.size = (i === 1 ? 66 : 80) * u * (leap ? 1.15 : 1 + .10 * coil); b.drive = leap ? 0 : 1 + coil; b.phase += leap ? .02 : .09 + .1 * coil; b.show = k * (falls ? .7 : 1)
      v.crossVectors(b.dir, Y).normalize(); w.crossVectors(v, b.dir); b.bank = Math.atan2(-f.dot(v), -f.dot(w)) + .28 // its flat side to the lens
    }
    bloom.drive = Math.max(.12, .95 - .05 * h.stake); bloom.phase = 1.2 + .25 * Math.sin(t * 2.4); bloom.dir.copy(f).multiplyScalar(-.96).addScaledVector(up, .2).normalize(); bloom.bank = t * .12
  }
  /** What has happened in this step stays to be seen for a while. */
  function keep(t) {
    for (let j = 0; j < view.count; j++) { const e = view.events[j]; if (e.kind !== "theft" && e.kind !== "save" && e.kind !== "opening") continue
      const a = after[turn++ % 4], was = e.kind === "theft" ? e.from : e.who; a.kind = e.kind; a.who = e.who; a.was = was; a.x = e.x; a.y = e.y; a.hx = kept ? past(3, 0, 0) : e.x; a.hy = kept ? past(3, 0, 1) : e.y; a.t = t }
  }
  function draw(t) {
    const h = view.heart, l = view.line, held = h.holder >= 0, tower = held ? view.swimmers[h.holder] : null, warn = l.on ? l.warn : 0, beat = lub(view.beat), r = (20 + 3 * Math.sqrt(h.stake)) * (1 + .13 * beat) * (1 - .10 * warn)
    let hx = h.x, hy = h.y; if (warn && l.from >= 0) { const q = view.swimmers[l.from], x = h.x - q.x, y = h.y - q.y, s = Math.hypot(x, y) || 1; hx += x / s * 9 * warn + 2.5 * warn * Math.sin(t * 108); hy += y / s * 9 * warn } // it shrinks back
    const river = water.river; if (river) { river.heart.x = hx; river.heart.y = hy; river.heart.r = r }
    place(hx, hy - 4, bloom.pos); bloom.size = r * 2.35 * u; own.uHeart.value.set(hx, hy, .30 + .035 * h.stake + .35 * beat, 55 + 3.5 * h.stake)
    lines.begin(); const stain = own.uStain.value; stain.w = 0
    // A theft snaps the line and stains the water. A save leaves the water as it is: the line comes home with what was at stake, your bell glows, and the
    // heart has gone out for a moment. While it still shone beside the one who had missed, everybody took it for stolen.
    let out = 0
    for (const e of after) { const a = t - e.t; if (a < 0 || a > 1.1) continue
      const p = view.swimmers[Math.max(0, e.was)], c = COLOURS[Math.max(0, e.was)]
      if (e.kind === "theft") {
        const q = 1 - Math.min(1, a / .42), s = 1 - q, tx = p.x + (e.x - p.x) * q + 34 * s * Math.sin(s * 9), ty = p.y + (e.y - p.y) * q, bend = .5 * Math.sin(s * 7), thief = COLOURS[e.who]
        stain.set(thief[0] * .8, thief[1] * .8, thief[2] * .8, a < .12 ? a / .12 : Math.max(0, 1 - (a - .12) / .95)); own.uFrom.value.set(e.x, e.y, 60 + 1500 * a)
        if (q > 0) line(LINE, p.x, p.y + 10, (p.x + tx) / 2 - (e.y - p.y) * bend, (p.y + ty) / 2 + (e.x - p.x) * bend, tx, ty, 5, 3 + 7 * q, c, 1, 1, 1, q)
        lines.round(GLOW, e.x, e.y, 26 + 260 * a, thief, 1.3, 1 - a / .3, .6)
      } else if (e.kind === "save") {
        out = Math.max(out, a < .7 ? 1 : 1 - (a - .7) / .4)
        const q = 1 - soft(a / .37), tx = p.x + (e.hx - p.x) * q, ty = p.y + (e.hy - 30 * (1 - q) - p.y) * q; if (q > .02) line(LINE, p.x, p.y, (p.x + tx) / 2, (p.y + ty) / 2, tx, ty, 6, 9, c, 1.6, 1)
        lines.round(GLOW, p.x, p.y, 62 + 40 * a, c, 1.5, Math.sin(Math.PI * Math.min(1, .25 + a / 1.1 * .75)), .35 + .45 * a)
      } else lines.round(GLOW, e.x, e.y, 40 + 420 * a, HOT, 1, 1 - a / .8, .55 + .25 * a) // the song opens the heart
    }
    for (let i = 0; i < 3; i++) { const p = view.swimmers[i], leap = p.mode === "leap", falls = p.mode === "tumble", missed = i && (falls || leap && !held)
      if (missed) { const q = look(i); lines.round(SHADE, q.x, q.y, 46, DARK, 1, .72 * (falls ? Math.min(1, (1 - p.k) * 3.6) : 1)); trail(i, 17, 9, ASH, 1, .3) } else if (leap) trail(i, 17, 17, COLOURS[i], 1, .95); else if (i) trail(i, 20, 7, COLOURS[i], 1, .35) }
    if (!held && kept > 4) trail(3, Math.min(21, kept - 1), 24, HOT, 1, .95 * (1 - out))
    if (held) {
      const x = hx - tower.x, y = hy - tower.y, s = Math.hypot(x, y) || 1, rim = h.holder ? 14 : 19, ax = tower.x + x / s * rim, ay = tower.y + y / s * rim, zx = hx - x / s * r * .55, zy = hy - y / s * r * .55, sag = 7 * Math.sin(t * 6) * (1 - warn)
      line(LINE, ax, ay, (ax + zx) / 2 - y / s * sag, (ay + zy) / 2 + x / s * sag, zx, zy, 4.6, 4.6, COLOURS[h.holder], 1, 1, clamp((l.at * s - rim) / Math.max(1, s - rim - r * .55), .1, .9), warn)
    }
    // The clock: for the last fifteen seconds before the song opens five petals stand out from the heart, and every three seconds one folds away.
    bloom.show = view.petals > 0 ? 0 : k
    for (let i = 0; i < 5; i++) { const o = petalOut(view.petals, i); if (!o) continue
      const a = Math.PI / 2 + (i - 2) * 2 * Math.PI / 5, c = Math.cos(a), s = Math.sin(a), z = r * (1 + .95 * o), fold = 14 * (1 - o), mid = (r * .7 + z) / 2; line(PETAL, hx + c * r * .7, hy + s * r * .7, hx + c * mid - s * fold, hy + s * mid + c * fold, hx + c * z, hy + s * z, r * .42 * o + 1, r * .42 * o + 1, BLOSSOM, 1 - .65 * out, .95) }
    lines.round(HEART, hx, hy, r * 1.32, HOT, 1, 1, out)
    // The signs lie over the heart, for they must be seen wherever they come from. They are never short: one who is already at the line has it through the body.
    if (held) for (let i = 0; i < 3; i++) { const p = view.swimmers[i], coil = p.mode === "coil" ? p.k : i === l.from ? l.warn * (p.mode === "leap" ? 0 : 1) : 0; if (i === h.holder || !coil) continue
      const cx = tower.x + (hx - tower.x) * l.at - p.x, cy = tower.y + (hy - tower.y) * l.at - p.y, s = Math.hypot(cx, cy) || 1, end = s - 4, start = Math.min(26, end - 62), x = cx / s, y = cy / s, mid = (start + end) / 2
      line(SIGN, p.x + x * start, p.y + y * start, p.x + x * mid, p.y + y * mid, p.x + x * end, p.y + y * end, 16, 6, COLOURS[i], 1, 1, t * 3 % 1, Math.max(1, (end - start) / 26), .2 + .8 * coil) }
    if (dark > .01) line(NIGHT, 200, -150, 200, 400, 200, 950, 600, 600, DARK, 1, .8 * dark, view.swimmers[0].x, view.swimmers[0].y)
    lines.end()
  }
  function hide() { k = dark = kept = 0; calm = null; own.uShow.value = 0; lines.band.visible = lines.ribbons.visible = false; for (const b of ours) b.show = 0 }
  return {
    object,
    step({t, dt, lead}) {
      if (!lines.ribbons.parent && object.parent) { object.parent.add(lines.ribbons); life = object.parent.children.find(o => o.userData.life); life?.userData.life[1].more.push(ours) } // over everything, as the lead is; and after the lead, for the first with its mark is taken for it
      const river = water.river, match = water.match; if (!river && !k) return
      if (river) view = river.step(); if (!view) return
      const on = !!river && view.phase !== "off" && view.phase !== "asking"
      if (on && !calm && match?.ready) { calm = {speed: match.ready.speed}; from.copy(match.ready.from); way.copy(match.ready.way).normalize(); gone = 0; k = 0; kept = 0; for (const e of after) e.t = -9; match.take() }
      if (!calm) return
      k = clamp(k + dt * (on ? 1 / COMES : -1 / GONE)); const show = soft(k), drawn = on ? soft((k - .6) / .4) : show; if (river) river.shown = drawn; if (!on && !k) return hide()
      own.uShow.value = drawn; // the lines and the numbers come when the lens is nearly there: before that they would hang beside the jellyfish
      lines.band.visible = lines.ribbons.visible = true
      if (on) { // when it is over the sea has the lens and the lead again, at once
        const waits = view.phase === "ready"; dark = clamp(dark + dt * (waits ? 1.2 : -5))
        if (!waits && view.phase !== "held") gone += calm.speed * dt; match.gone = gone
        base.copy(from).addScaledVector(way, gone)
        right.crossVectors(way, Y).normalize(); up.crossVectors(right, way).normalize(); f.copy(way).multiplyScalar(Math.cos(SLANT)).addScaledVector(up, -Math.sin(SLANT)).normalize(); up.crossVectors(right, f).normalize()
        u = 2 * DEEP * Math.tan(FOV * Math.PI / 360) / highOf(camera.aspect); eye.copy(base).addScaledVector(f, -DEEP); lens.setFromRotationMatrix(m4.makeBasis(right, up, v.copy(f).negate()))
        camera.position.lerp(eye, show); camera.quaternion.slerp(lens, show); camera.fov += (FOV - camera.fov) * show; camera.updateProjectionMatrix(); camera.updateMatrixWorld()
        const p = view.swimmers[0]; place(p.x, p.y, to); if (show < 1) v.copy(to).sub(lead.position); lead.position.lerp(to, show); point(p.dx, p.dy, aim).normalize(); lead.velocity.lerp(v.copy(aim).multiplyScalar(waits ? .6 : 3), show); if (aim.lengthSq() > .5) lead.forward.lerp(aim, .2 * show).normalize()
        own.uO.value.copy(eye).addScaledVector(f, DEEP); own.uRt.value.copy(right).multiplyScalar(u); own.uUp.value.copy(up).multiplyScalar(u); own.uF.value.copy(f); own.uT.value = view.stream.time; own.uWind.value.set(view.stream.a, view.stream.b, view.stream.bend, view.stream.wind)
        water.cast.host = water.cast.growth = 0 // no great beast and no new growth beside a match
        if (river.news) { river.news = false; keep(t) } if (!waits) { const o = kept % PAST * 8; for (let i = 0; i < 3; i++) { track[o + i * 2] = view.swimmers[i].x; track[o + i * 2 + 1] = view.swimmers[i].y } track[o + 6] = view.heart.x; track[o + 7] = view.heart.y; kept++ }
      } else for (const b of ours) b.show = Math.min(b.show, show)
      if (on) { swim(t); draw(t) }
    },
    draw() { // no wild twin near: these three kinds are the match's. The next step brings the others back
      if (k > .5) for (const s of life?.userData.life ?? []) for (const list of s.more ?? []) if (list !== ours) for (const b of list) if (b.kind === "moth" || b.kind === "plume" || b.kind === "petal") b.show = 0
    },
    dispose() { lines.dispose(); lines.ribbons.removeFromParent() },
  }
}
