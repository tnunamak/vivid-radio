// A ball court seen from where you stand. The ball comes at you; swipe through it at a
// tile. Meet it as the ring closes and it goes exactly where you pointed, and harder.
import { Math } from "../kit/maths.mjs";
import { clamp, dist, TAU } from "../kit/run.mjs";
import { sky, glow, disc, ring, line, box, text, ball as orb } from "../kit/ink.mjs";
const F = 620, D = 520, WIDE = 180, EYE = 300, G = 900, COLS = 5, ROWS = 4, TW = 72, TH = 84, LOW = 150, BR = 21, NEAR = 250;
const HUES = ["#ff6f61", "#ffb347", "#5fd6a8", "#58b7ff", "#b18cff"];
export const see = (s, x, y, z) => { const k = F / (F + z); return { x: 200 + x * k, y: s.H - 370 + (EYE - y) * k, k }; };
const drift = (s, t) => s.wall > 3 ? Math.sin((t - s.fresh) * (.5 + s.wall * .04)) * Math.min(34, (s.wall - 3) * 12) : 0;
const at = (s, t, slide = s.slide) => ({ x: (t.c - (COLS - 1) / 2) * TW + slide, y: LOW + t.r * TH });
const fold = x => { const w = (WIDE - BR) * 2; let q = ((x + w / 2) % (2 * w) + 2 * w) % (2 * w); if (q > w) q = 2 * w - q; return q - w / 2; };
const WALLS = [
  (c, r) => r < 2, (c, r) => (c + r) % 2 === 0, (c, r) => c === 2 || r === 1, (c, r) => c === 0 || c === 4 || r === 3, (c, r) => Math.abs(c - 2) + Math.abs(r - 1.5) < 2.6, () => true, (c, r) => c % 2 === 0, (c, r) => r % 3 === 0 || c === 2,
];
function wall(s) {
  const n = s.wall++, f = WALLS[n < 3 ? n : s.r.int(WALLS.length)]; s.tiles = []; s.slide = 0; s.fresh = s.t;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (f(c, r)) s.tiles.push({ c, r, hp: n > 2 && s.r() < Math.min(.45, n * .05) ? 2 : 1, kind: "" });
  s.r.pick(s.tiles).kind = "bomb"; const twin = s.r.pick(s.tiles); if (n > 0 && !twin.kind) twin.kind = "twin"; if (s.wall % 3 === 0) { const h = s.r.pick(s.tiles); if (!h.kind) h.kind = "heart"; }
}
function serve(s) { s.balls.push({ x: s.r.in(-90, 90), y: 250, z: D - 30, vx: 0, vy: 120, vz: -330, hot: false, id: s.next++, slow: true }); s.emit("serve"); }
function smash(s, t, b, deep) {
  if (t.gone) return; const p = at(s, t), q = see(s, p.x, p.y, D); if (--t.hp > 0 && !deep) { s.emit("crack", { x: q.x, y: q.y }); return; }
  t.gone = true; const gain = 5 * (1 + Math.min(9, Math.floor(s.rally / 4))); s.score += gain; s.emit("smash", { x: q.x, y: q.y, gain, hue: HUES[t.r], n: s.rally });
  if (t.kind === "bomb") { s.emit("boom", { x: q.x, y: q.y }); s.stop = .06; for (const o of s.tiles) if (Math.abs(o.c - t.c) < 2 && Math.abs(o.r - t.r) < 2) smash(s, o, b, true); }
  if (t.kind === "twin" && s.balls.length < 3) { s.balls.push({ ...b, id: s.next++, vx: -b.vx + 60, vy: b.vy + 60, hot: false }); s.emit("twin", { x: q.x, y: q.y }); }
  if (t.kind === "heart") { s.hearts = Math.min(s.most, s.hearts + 1); s.emit("heal", { x: q.x, y: q.y }); }
}
// Where the ball meets the front wall when you swipe that way: the tile you pointed at, if there is one.
function aim(s, b, dx, dy, speed) {
  const p = see(s, b.x, b.y, Math.max(0, b.z)), a = Math.atan2(dx, -dy); let best = null;
  for (const t of s.tiles) { const w = at(s, t), q = see(s, w.x, w.y, D), off = Math.abs(Math.atan2(q.x - p.x, p.y - q.y) - a), v = off + t.r * .03; if (off < .2 && (!best || v < best.v)) best = { v, t }; }
  if (best) { const w = at(s, best.t, drift(s, s.t + (D - b.z) / speed)); return { x: clamp(w.x, BR - WIDE + 4, WIDE - BR - 4), y: w.y }; }
  return { x: Math.tan(clamp(a, -1.15, 1.15)) * 560 + b.x * .5, y: 270 };
}
function strike(s, b, dx, dy) {
  const early = (b.z - 45) / 200, sweet = Math.abs(b.z - 45) < 62; s.rally++; s.top5 = Math.max(s.top5 || 0, s.rally);
  s.pace = Math.min(1750, s.pace + (sweet ? 19 : 13)); const v = s.pace * (sweet ? 1.18 : 1), T = (D - b.z) / v, to = aim(s, b, dx, dy, v), miss = sweet ? 0 : clamp(early, -1, 1) * 105 * (dx < 0 ? -1 : 1);
  b.vz = v; b.vx = (to.x + miss - b.x) / T; b.vy = (to.y - b.y) / T + G * T / 2; b.hot = sweet; b.slow = false; s.stop = sweet ? .05 : .018; s.sweets = sweet ? s.sweets + 1 : 0; if (sweet) s.score += Math.min(10, s.sweets);
  const p = see(s, b.x, b.y, Math.max(0, b.z)); s.emit("strike", { x: p.x, y: p.y, sweet, n: s.sweets, a: Math.atan2(dy, dx), early });
}
export default {
  id: "rally", name: "Front Wall", how: "Swipe through the ball, at a tile.", tip: "Swipe as the white ring meets the ball. Then it goes exactly where you point.", tint: "#ff6f3c",
  begin(s) { Object.assign(s, { balls: [], tiles: [], hearts: 3, most: 3, wall: 0, pace: 560, rally: 0, sweets: 0, next: 1, slide: 0, wait: .7, path: [], fresh: 0, spent: false }); wall(s); },
  step(s, i, dt) {
    if (!s.balls.length && (s.wait -= dt) <= 0) serve(s);
    s.slide = drift(s, s.t);
    if (i.pressed) { s.path = []; s.spent = false; } for (const p of i.trail) s.path.push({ x: p.x, y: p.y, t: s.real }); while (s.path.length > 2 && s.real - s.path[0].t > .09) s.path.shift();
    if (!s.spent && (i.down || i.released) && s.path.length > 1 && i.trail.length) {
      const a = s.path[0], z = s.path.at(-1), dx = z.x - a.x, dy = z.y - a.y, L = Math.hypot(dx, dy);
      if (L > 22 && dy < L * .35) { let best = null; for (const b of s.balls) if (b.vz < 0 && b.z < NEAR) { const p = see(s, b.x, b.y, Math.max(0, b.z)), u = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (L * L), 0, 1), d = Math.hypot(p.x - a.x - dx * u, p.y - a.y - dy * u); if (d < 62 && (!best || b.z < best.z)) best = b; } if (best) { strike(s, best, dx, Math.min(dy, -8)); s.path = []; s.spent = true; } }
    }
    for (const b of s.balls) {
      b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (Math.abs(b.x) > WIDE - BR) { b.x = Math.sign(b.x) * (WIDE - BR) * 2 - b.x; b.vx *= -.96; const p = see(s, b.x, b.y, b.z); s.emit("side", p); }
      if (b.y < BR) { b.y = BR; b.vy = Math.max(240, -b.vy * .8); s.emit("bounce", see(s, b.x, 0, b.z)); }
      if (b.z > D && b.vz > 0) {
        b.z = D; let hit = false; for (const t of s.tiles.slice()) { const p = at(s, t); if (!t.gone && Math.abs(p.x - b.x) < TW / 2 + 5 && Math.abs(p.y - b.y) < TH / 2 + 5 && !hit) { hit = true; if (b.hot) { t.hp = 1; } smash(s, t, b); } } s.tiles = s.tiles.filter(t => !t.gone);
        // It comes back somewhere you can reach, once it has touched the floor.
        const v = s.pace * .86, T = D / v, back = fold(b.x + b.vx * T * .5); b.vz = -v; b.vx = clamp((clamp(back, -130, 130) - b.x) / T, -420, 420); const want = 200, h = b.y; b.vy = clamp((want - h) / T + G * T / 2, -200, 420); b.hot = false; const q = see(s, b.x, b.y, D); s.emit("front", { x: q.x, y: q.y, hit });
        if (!s.tiles.length) { s.score += 50; s.emit("clear", { n: s.wall }); wall(s); }
      }
      if (b.z < -95) { b.gone = true; s.emit("past", see(s, b.x, b.y, 0)); }
    }
    const lost = s.balls.some(b => b.gone); s.balls = s.balls.filter(b => !b.gone);
    if (lost && !s.balls.length) { s.hearts--; s.rally = 0; s.sweets = 0; s.pace = Math.max(560, s.pace * .84); s.wait = .7; s.emit("miss"); if (s.hearts <= 0) s.end("The ball got past you."); }
    s.note = s.rally > 3 ? "Rally " + s.rally : "";
  },
  draw(g, s) {
    const TALL = s.H - 120; sky(g, s, "#1a1233", "#2b1a4d", "#1a1233"); const c = (x, y, z) => see(s, x, y, z), quad = (pts, fill) => { g.beginPath(); pts.forEach((p, n) => g[n ? "lineTo" : "moveTo"](p.x, p.y)); g.closePath(); g.fillStyle = fill; g.fill(); };
    const hot = Math.min(1, s.rally / 24), N = -160;
    quad([c(-WIDE, 0, N), c(WIDE, 0, N), c(WIDE, 0, D), c(-WIDE, 0, D)], "#c9743f"); for (let n = 0; n < 9; n++) { const x = -WIDE + n * 40; quad([c(x, 0, N), c(x + 20, 0, N), c(x + 20, 0, D), c(x, 0, D)], "#d98349"); }
    quad([c(-WIDE, 0, N), c(-WIDE, 0, D), c(-WIDE, TALL, D), c(-WIDE, TALL, N)], "#4a3585"); quad([c(WIDE, 0, N), c(WIDE, 0, D), c(WIDE, TALL, D), c(WIDE, TALL, N)], "#3f2c75");
    quad([c(-WIDE, 0, D), c(WIDE, 0, D), c(WIDE, TALL, D), c(-WIDE, TALL, D)], "#6a4db0"); for (const y of [90, TALL - 20]) line(g, [c(-WIDE, y, N), c(-WIDE, y, D), c(WIDE, y, D), c(WIDE, y, N)], "#ffffff26", 3); line(g, [c(-WIDE, 0, 60), c(WIDE, 0, 60)], "#ffffff40", 4);
    const m = c(0, 300, D); glow(g, m.x, m.y, 190, "#ffb27a", .16 + hot * .4);
    for (const t of s.tiles) { const p = at(s, t), a = c(p.x - TW / 2 + 3, p.y + TH / 2 - 3, D), b = c(p.x + TW / 2 - 3, p.y - TH / 2 + 3, D), e = clamp((s.t - s.fresh - (t.c + t.r) * .03) * 6, 0, 1), w = (b.x - a.x) * e, h = (b.y - a.y) * e, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; box(g, x - w / 2, y - h / 2 + 3, w, h, 8, "#0004"); box(g, x - w / 2, y - h / 2, w, h, 8, t.kind === "bomb" ? "#22163c" : HUES[t.r]); box(g, x - w / 2 + 3, y - h / 2 + 3, w - 6, h * .3, 5, "#ffffff40"); if (t.hp > 1) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.roundRect(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, 7); g.stroke(); } if (t.kind === "bomb") { glow(g, x, y, 26, "#ff5a3c", .7 + Math.sin(s.real * 6) * .3); disc(g, x, y, 7, "#ff7a4a"); } if (t.kind === "twin") { disc(g, x - 6, y, 6, "#fff"); disc(g, x + 6, y, 6, "#fff"); } if (t.kind === "heart") text(g, "♥", x, y + 1, 21, "#fff"); }
    for (const b of s.balls.slice().sort((a, z) => z.z - a.z)) {
      const p = c(b.x, b.y, b.z), f = c(b.x, 0, b.z); g.save(); g.translate(f.x, f.y); g.scale(1, .32); disc(g, 0, 0, BR * 1.15 * p.k, "#0005"); g.restore();
      if (b.vz > 0) line(g, [p, c(b.x - b.vx * .06, b.y - b.vy * .06, b.z - b.vz * .06)], b.hot ? "#ffd35acc" : "#ffffff55", BR * 1.5 * p.k);
      if (b.hot) glow(g, p.x, p.y, 70 * p.k, "#ffb52e"); orb(g, p.x, p.y, BR * p.k, b.hot ? "#fff0a0" : "#eaff4f"); if (b.vz < 0) { const far = Math.max(0, b.z - 45), on = b.z < 107; if (b.z < 420) ring(g, p.x, p.y, BR * p.k + 7 + far * .26, on ? "#fff" : "#ffffff80", on ? 6 : 3); }
    }
    if (s.path.length > 1 && s.real - s.path.at(-1).t < .12) line(g, s.path, "#ffffffb0", 9);
  },
  fx: {
    serve(k) { k.sound("tick", .1); }, side(k, e) { k.sound("tick", .1); k.ring(e.x, e.y, 26 * e.k, "#fff", 3, .2); }, bounce(k, e) { k.sound("thud", .18); k.ring(e.x, e.y, 24 * e.k, "#ffffff90", 3, .2); },
    strike(k, e) { k.sound("snap", e.sweet ? 1 : .5); k.sound("thud", e.sweet ? .9 : .4); if (e.sweet) k.sound("note", Math.min(14, 2 + e.n), .2); k.burst(e.x, e.y, e.sweet ? "#ffe27a" : "#fff", { n: e.sweet ? 20 : 8, dir: e.a, wide: 1.3, speed: e.sweet ? 520 : 280 }); k.ring(e.x, e.y, e.sweet ? 100 : 56, e.sweet ? "#ffe27a" : "#fff", e.sweet ? 9 : 4, .26); k.shake(e.sweet ? 9 : 3); k.say(e.x, e.y - 52, e.sweet ? e.n > 1 ? "Sweet ×" + e.n : "Sweet" : e.early > 0 ? "Early" : "Late", e.sweet ? "#ffe27a" : "#ffffffb0", e.sweet ? 28 : 17); k.buzz(e.sweet ? 22 : 9); },
    front(k, e) { if (!e.hit) k.sound("thud", .3); k.ring(e.x, e.y, 34, "#fff", 4, .22); }, smash(k, e) { k.sound("note", 5 + e.n % 9, .18); k.sound("snap", .6); k.burst(e.x, e.y, e.hue, { n: 12, speed: 260, size: 6, pull: 700 }); k.say(e.x, e.y - 14, "+" + e.gain, "#fff", 18); k.shake(5); },
    crack(k, e) { k.sound("snap", .4); k.burst(e.x, e.y, "#fff", { n: 6, speed: 150, size: 3 }); }, boom(k, e) { k.sound("thud", 1); k.shake(14); k.flash("#ff9a5a", .3); k.burst(e.x, e.y, "#ffb35c", { n: 26, speed: 420, size: 8, pull: 500 }); k.buzz(35); },
    twin(k, e) { k.say(e.x, e.y + 24, "Two balls", "#fff", 24); }, heal(k, e) { k.say(e.x, e.y + 24, "+♥", "#ff8fa3", 24); }, clear(k) { k.sound("chord", [0, 2, 4, 5, 7]); k.flash("#fff3a8", .35); k.say(200, 300, "Wall down", "#fff3a8", 38); k.buzz(20, 40, 30); }, past(k, e) { k.burst(e.x, e.y, "#eaff4f", { n: 14 }); }, miss(k) { k.sound("bad"); k.shake(15); k.flash("#ff4365", .35); k.buzz(80); },
  },
  bot(s, m) {
    if (m.go) { const q = m.go; if (++q.n < 6) return { down: true, x: q.x + q.dx * q.n * 13, y: q.y + q.dy * q.n * 13 }; m.go = null; return { down: false }; }
    const b = s.balls.filter(q => q.vz < 0).sort((a, z) => a.z - z.z)[0]; if (!b) return { down: false }; if (m.id !== b.id + ":" + s.rally) { m.id = b.id + ":" + s.rally; m.when = (m.r() - .5) * (1 - m.skill) * .62; m.off = (m.r() - .5) * (1 - m.skill * .8) * 130 + (m.r() - .5) * s.pace * .045; }
    const lead = -b.vz * (.035 + m.when); if (b.z > 55 + lead || b.z > NEAR) return { down: false }; const p = see(s, b.x + b.vx * .03, b.y + b.vy * .03, Math.max(0, b.z)); let dx = 0, dy = -1; const t = s.tiles.slice().sort((x, y) => (y.kind ? 1 : 0) - (x.kind ? 1 : 0) || x.r - y.r)[0]; if (t && m.skill > .1) { const w = at(s, t), q = see(s, w.x, w.y, D), l = dist(q, p); dx = (q.x - p.x) / l + (m.r() - .5) * (1 - m.skill) * .7; dy = (q.y - p.y) / l; }
    m.go = { n: 0, x: p.x + m.off - dx * 26, y: p.y - dy * 26, dx, dy }; return { down: true, x: m.go.x, y: m.go.y };
  },
};
