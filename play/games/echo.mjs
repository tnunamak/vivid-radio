// The song is a loop. Whatever you swim in one loop, you swim again in every loop after,
// so the crowd you dodge and the tune you hear are both you.
import { Math } from "../kit/maths.mjs";
import { clamp, dist } from "../kit/run.mjs";
import { sky, glow, disc, ball, eyes, ring, line } from "../kit/ink.mjs";
export const LOOP = 576, BEAT = 72, EVERY = 6; // ticks: 4.8 s, eight beats of .6 s
const HUES = ["#ff9f6b", "#ffd45c", "#7fe3a1", "#5fd3f0", "#9aa4ff", "#e08cff", "#ff86b5"], R = 14;
const path = (s, q, at) => { const a = clamp(at, 0, LOOP - 1) / EVERY, i = Math.floor(a), f = a - i, l = q.way, n = Math.min(l.length / 2 - 1, i + 1); return { x: l[i * 2] + (l[n * 2] - l[i * 2]) * f, y: l[i * 2 + 1] + (l[n * 2 + 1] - l[i * 2 + 1]) * f }; };
const live = at => at > 78 && at < LOOP - 40;
const pitch = (s, y) => Math.round((1 - (y - s.top) / (s.H - s.top)) * 11) + 1;
function scatter(s) {
  s.pearls = []; const n = Math.min(7, 4 + Math.floor(s.loop / 4)), spots = [];
  for (let k = 0; k < n; k++) { let best = null; for (let t = 0; t < 14; t++) { const p = { x: s.r.in(38, 362), y: s.r.in(s.top + 50, s.H - 70) }, v = Math.min(dist(p, s) * 1.2, ...spots.map(o => dist(o, p)), 190); if (!best || v > best.v) best = { v, p }; } spots.push(best.p); s.pearls.push({ ...best.p, kind: "" }); }
  if (s.loop > 3 && s.loop % 4 === 0) s.r.pick(s.pearls).kind = "hush";
}
export default {
  id: "echo", name: "Echo", how: "Drag to swim. Every loop, you come back.", material: "glass", tip: "Swim somewhere you will not need again. Your own path is the maze.", tint: "#1fb5a7", holds: true,
  begin(s) { Object.assign(s, { x: 200, y: s.H * .62, vx: 0, vy: 0, tx: 200, ty: s.H * .62, past: [], pearls: [], at: 0, loop: 0, way: [], got: [], meter: 1, hearts: 3, most: 3, safe: 0, count: 0, beat: 0 }); scatter(s); },
  step(s, i, dt) {
    if (i.pressed) { s.px = i.x; s.py = i.y; } if (i.down) { s.tx = clamp(s.tx + (i.x - s.px) * 1.3, 16, 384); s.ty = clamp(s.ty + (i.y - s.py) * 1.3, s.top, s.H - 24); s.px = i.x; s.py = i.y; }
    const e = 1 - Math.exp(-24 * dt), ox = s.x, oy = s.y; s.x += (s.tx - s.x) * e; s.y += (s.ty - s.y) * e; s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt;
    if (s.at % EVERY === 0) s.way.push(Math.round(s.x), Math.round(s.y)); if (s.at % BEAT === 0) { s.beat = 1; s.emit("beat", { n: s.at / BEAT, many: s.past.length }); } s.beat *= Math.exp(-7 * dt); s.safe = Math.max(0, s.safe - dt);
    for (const p of s.pearls) if (!p.gone && dist(p, s) < R + 17) { p.gone = true; s.score++; s.meter = Math.min(1, s.meter + .075); const n = pitch(s, p.y); s.got.push({ at: s.at, x: p.x, y: p.y, n }); s.emit("pearl", { x: p.x, y: p.y, n }); if (p.kind === "hush" && s.past.length) { const old = s.past.shift(); s.emit("hush", { ...path(s, old, s.at) }); } if (s.pearls.every(q => q.gone)) { const gain = 2 + s.loop; s.score += gain; s.emit("full", { x: s.x, y: s.y, gain }); scatter(s); break; } }
    for (const q of s.past) {
      for (const p of q.got) if (Math.ceil(p.at / 18) * 18 % LOOP === s.at) { s.score++; s.emit("again", { x: p.x, y: p.y, n: p.n, hue: q.hue }); }
      if (live(s.at) && !s.safe) { const d = dist(path(s, q, s.at), s); /* One that turns solid on top of you waits until you part. */ if (s.at === 79) q.on = d < R * 1.62 + 6; else if (q.on && d > R * 1.62 + 8) q.on = false; if (!q.on && d < R * 1.62) { const p = path(s, q, s.at); q.gone = true; s.hearts--; s.safe = 1.1; s.stop = .14; s.emit("clash", { x: (p.x + s.x) / 2, y: (p.y + s.y) / 2 }); if (s.hearts <= 0) s.end("You ran into yourself."); } }
    }
    s.past = s.past.filter(q => !q.gone); s.meter -= dt * (.05 + Math.min(.05, s.loop * .0022)); if (s.meter <= 0) { s.meter = 0; s.end("The song faded. Pearls keep it going."); }
    if (++s.at >= LOOP) { if (s.got.length) s.past.push({ way: s.way, got: s.got, hue: s.count % HUES.length, id: s.count++ }); s.way = []; s.got = []; s.at = 0; s.loop++; scatter(s); s.emit("loop", { n: s.loop, many: s.past.length }); }
    s.note = s.past.length ? s.past.length + (s.past.length > 1 ? " voices" : " voice") : "";
  },
  draw(g, s) {
    sky(g, s, "#08323f", "#0b5560", "#0a3a4c"); const hue = HUES[s.count % HUES.length], on = live(s.at);
    for (let r = 0; r < 7; r++) ring(g, 200, s.H * .52, 60 + r * 74 + s.beat * 12, "#ffffff" + (r % 2 ? "0c" : "12"), 2 + s.beat * 3);
    // The loop runs round the edge, so you always know when you all start again.
    const f = s.at / LOOP, w = 388, h = s.H - 12, P = 2 * (w + h); let left = f * P; const pts = [{ x: 200, y: 6 }], run = [[194, 1, 0], [h, 0, 1], [w, -1, 0], [h, 0, -1], [194, 1, 0]]; let x = 200, y = 6; for (const [len, a, b] of run) { const q = Math.min(len, left); x += a * q; y += b * q; pts.push({ x, y }); left -= q; if (left <= 0) break; } line(g, pts, hue + "cc", 5);
    for (const q of s.past) for (const p of q.got) if (p.at > s.at) { ring(g, p.x, p.y, 7, HUES[q.hue] + "66", 2); }
    for (const p of s.pearls) if (!p.gone) { const b = 1 + s.beat * .22, c = p.kind ? "#c9b8ff" : "#fff7d6"; glow(g, p.x, p.y, 40 * b, c, .75); disc(g, p.x, p.y, 11 * b, c); if (p.kind) { ring(g, p.x, p.y, 18 * b, "#c9b8ff", 3); } }
    for (const q of s.past) { const p = path(s, q, s.at), c = HUES[q.hue], next = []; for (let k = 0; k <= 7; k++) if (s.at + k * 9 < LOOP) next.push(path(s, q, s.at + k * 9)); g.globalAlpha = on ? .55 : .18; line(g, next, c, 5); g.globalAlpha = on ? 1 : .35; if (on) glow(g, p.x, p.y, 34, c, .45); ball(g, p.x, p.y, R * .95, c); const z = path(s, q, s.at + 12); eyes(g, p.x, p.y, R * .95, z.x - p.x, z.y - p.y); g.globalAlpha = 1; }
    if (s.way.length > 4) { const mine = []; for (let k = Math.max(0, s.way.length - 40); k < s.way.length; k += 2) mine.push({ x: s.way[k], y: s.way[k + 1] }); mine.push(s); line(g, mine, hue + "55", 9); }
    if (!s.safe || s.real * 12 % 2 < 1.2) { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), q = 1 + clamp(v / 2600, 0, .35); glow(g, s.x, s.y, 58, "#fff", .7); g.save(); g.translate(s.x, s.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a); ball(g, 0, 0, R * 1.2, "#fff"); eyes(g, 0, 0, R * 1.2, s.vx, s.vy); g.restore(); ring(g, s.x, s.y, R * 1.2 + 4, hue, 3); }
  },
  fx: {
    beat(k, e) { k.sound("thud", e.n % 4 ? .12 : .3); if (e.many > 2 && e.n % 2) k.sound("tick", .05); }, pearl(k, e) { k.sound("note", e.n, .24); k.burst(e.x, e.y, "#fff7d6", { n: 10, speed: 200 }); k.ring(e.x, e.y, 46, "#fff", 4); k.buzz(8); }, again(k, e) { k.sound("note", e.n, .1); k.burst(e.x, e.y, HUES[e.hue], { n: 5, speed: 130, size: 4 }); k.ring(e.x, e.y, 26, HUES[e.hue], 3); },
    full(k, e) { k.sound("chord", [5, 7, 9, 10], .1, .04); k.say(e.x, e.y - 34, "All of them +" + e.gain, "#fff7d6", 25); k.buzz(18); }, hush(k, e) { k.sound("swish", .5); k.burst(e.x, e.y, "#c9b8ff", { n: 22, speed: 240 }); k.say(e.x, e.y - 24, "Oldest gone", "#e6dcff", 20); },
    clash(k, e) { k.sound("bad"); k.shake(15); k.flash("#ff4365", .35); k.burst(e.x, e.y, "#fff", { n: 26, speed: 380, size: 7 }); k.buzz(80); }, loop(k) { k.flash("#ffffff", .1); },
  },
  bot(s, m) {
    if (!m.on) { m.on = true; m.fx = 200; m.fy = 400; return { down: true, x: 200, y: 400 }; }
    m.wait = (m.wait || 0) - 1; if (m.wait <= 0) {
      m.wait = 3 + Math.round((1 - m.skill) * 22); const v = 330 + m.skill * 270; let goal = null; for (const p of s.pearls) if (!p.gone) { const d = dist(p, s) - (p.kind ? 60 : 0); if (!goal || d < goal.d) goal = { d, p }; } goal = goal?.p || { x: 200, y: s.H * .5 }; let best = null;
      for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2, go = k < 16 ? v : 0, dx = Math.cos(a) * go, dy = Math.sin(a) * go; let cost = dist({ x: s.x + dx * .12, y: s.y + dy * .12 }, goal); for (const q of s.past) for (const t of [.05, .12, .2, .3, .42]) { if (t > .1 + m.skill * .35) break; const at = s.at + t * 120; if (!live(at)) continue; const p = path(s, q, at), d = Math.hypot(p.x - clamp(s.x + dx * t, 16, 384), p.y - clamp(s.y + dy * t, s.top, s.H - 24)); if (d < 46) cost += (46 - d) * (14 - t * 20); } if (!best || cost < best.cost) best = { cost, dx, dy }; } m.dx = best.dx; m.dy = best.dy; if (Math.hypot(goal.x - s.x, goal.y - s.y) < 14) m.dx = m.dy = 0;
    }
    if (s.tx + m.dx / 120 < 17 || s.tx + m.dx / 120 > 383) m.dx = 0; m.fx += m.dx / 120 / 1.3; m.fy += m.dy / 120 / 1.3; return { down: true, x: m.fx, y: m.fy };
  },
};
