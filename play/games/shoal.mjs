// You are the whole shoal. Hold to pull it tight, let go to let it bloom. Wide feeds,
// tight survives, and the reef never lets you be one for long.
import { clamp, TAU } from "../kit/run.mjs";
import { sky, glow, disc, fish, text, line, eyes } from "../kit/ink.mjs";
const HUES = ["#ffd56b", "#ffb35c", "#ff8f6b", "#ffe9a8"], MOST = 170;
const speed = s => 170 + 230 * (1 - Math.exp(-s.t / 90)) + s.t * .3;
const join = (s, x, y) => { if (s.pack.length < MOST) s.pack.push({ x, y, vx: 0, vy: 0, k: s.r.in(.75, 1.25), h: s.r.int(4), w: s.r() * 6, jx: s.r.in(-1, 1), jy: s.r.in(-1, 1) }); else s.score++; };
function reef(s) {
  // Each stretch asks for one shape, then the opposite.
  const n = s.part++, y = s.edge, hard = Math.min(1, n / 22), kind = n < 1 ? "food" : s.r.pick(n < 3 ? ["food", "gap"] : ["food", "gap", "gap", "posts", "posts", "hunter", "ring"]); let tall = 420;
  const food = (x, yy) => s.food.push({ x, y: yy, w: s.r() * 6 }), rock = (x, yy, r) => s.rocks.push({ x, y: yy, r, seed: s.r() * 6 });
  if (kind === "food") { for (let i = 0; i < 13 + n * .5; i++) food(s.r.in(40, 360), y - s.r.in(40, 380)); }
  if (kind === "gap") { const w = 98 - hard * 34, c = s.r.in(90, 310); for (let x = c - w / 2 - 26; x > -40; x -= 44) rock(x, y - 210 + s.r.in(-12, 12), 28); for (let x = c + w / 2 + 26; x < 440; x += 44) rock(x, y - 210 + s.r.in(-12, 12), 28); for (let i = 0; i < 5; i++) food(c + s.r.in(-20, 20), y - 160 - i * 26); for (let i = 0; i < 7; i++) food(s.r.in(50, 350), y - 370 - s.r() * 60); tall = 470; }
  if (kind === "posts") { for (let i = 0; i < 5 + hard * 5; i++) rock(s.r.in(30, 370), y - 50 - i * (58 - hard * 20), s.r.in(17, 27)); for (let i = 0; i < 11; i++) food(s.r.in(40, 360), y - s.r.in(40, 400)); }
  if (kind === "ring") { const c = s.r.in(120, 280); for (let i = 0; i < 16; i++) food(c + Math.cos(i / 16 * TAU) * 84, y - 210 + Math.sin(i / 16 * TAU) * 84); rock(c, y - 210, 34); }
  if (kind === "hunter") { s.hunters.push({ x: s.r.in(80, 320), y: y - 330, vx: 0, r: 34, fed: 0, mad: 0 }); for (let i = 0; i < 9; i++) food(s.r.in(40, 360), y - s.r.in(30, 260)); tall = 520; }
  if (n % 3 === 2) { s.arches.push({ y: y - tall - 30 }); tall += 90; } s.edge -= tall;
}
export default {
  id: "shoal", name: "One Hundred", how: "Drag to swim. Hold tight or let go wide.", tip: "Let go to feed, hold to squeeze through. Your number is banked at every light.", tint: "#0f7fc4", holds: true,
  begin(s) { Object.assign(s, { pack: [], food: [], rocks: [], hunters: [], arches: [], edge: -260, part: 0, tx: 200, ty: s.H * .66, tight: 0, spread: 1, px: null, went: 0, banked: 0, lost: 0, grace: 0, spare: 5 }); for (let i = 0; i < 20; i++) join(s, 200 + s.r.in(-30, 30), s.H * .7 + s.r.in(-30, 30)); while (s.edge > -900) reef(s); },
  step(s, i, dt) {
    const dy = speed(s) * dt; s.went += dy; s.edge += dy; for (const l of [s.food, s.rocks, s.hunters, s.arches]) for (const o of l) o.y += dy; while (s.edge > -700) reef(s);
    if (i.pressed) { s.px = i.x; s.py = i.y; s.emit("squeeze"); } if (i.down) { s.tx = clamp(s.tx + (i.x - s.px) * 1.35, 24, 376); s.ty = clamp(s.ty + (i.y - s.py) * 1.35, s.top + 90, s.H - 40); s.px = i.x; s.py = i.y; } if (i.released) s.emit("bloom", { x: s.tx, y: s.ty });
    const n = s.pack.length, to = i.down ? 0 : 1; s.spread += (to - s.spread) * (1 - Math.exp(-(i.down ? 11 : 5) * dt)); const root = Math.sqrt(n), R = root * (4 + s.spread * 10) + 4;
    s.pack.forEach((p, q) => { const a = q * 2.39996 + s.t * (.25 + (1 - s.spread) * 1.1), d = Math.sqrt((q + .5) / n) * R, wob = 5 * s.spread, gx = clamp(s.tx + Math.cos(a) * d + p.jx * wob, 8, 392), gy = s.ty + Math.sin(a) * d * .92 + p.jy * wob, k = (330 - 235 * s.spread) * p.k, c = 1.7 * Math.sqrt(k); p.vx += ((gx - p.x) * k - p.vx * c) * dt; p.vy += ((gy - p.y) * k - p.vy * c) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += dt * 9; });
    for (const f of s.food) if (f.y > -10) for (const p of s.pack) if (Math.abs(f.x - p.x) < 15 && Math.abs(f.y - p.y) < 15) { f.gone = true; join(s, f.x, f.y); s.emit("eat", { x: f.x, y: f.y, n: s.pack.length }); break; }
    // One mistake costs a part of you, and a bigger part later. The rest slip past.
    let lost = 0; s.grace -= dt; if (s.grace <= 0) { s.grace = 0; s.spare = Math.max(4, Math.ceil(n * (.36 + .5 * Math.min(1, s.t / 130)))); }
    const kill = (p, x, y) => { if (s.spare <= 0) return; if (!s.grace) s.grace = .55; s.spare--; p.gone = true; lost++; s.emit("lose", { x, y }); };
    for (const r of s.rocks) if (r.y > -40 && r.y < s.H + 40) for (const p of s.pack) if (!p.gone && (p.x - r.x) ** 2 + (p.y - r.y) ** 2 < (r.r - 2) ** 2) kill(p, p.x, p.y);
    for (const h of s.hunters) { if (h.y < -60) continue; h.vx += clamp(s.tx - h.x, -50, 50) * 2.4 * dt; h.vx *= Math.exp(-1.6 * dt); h.x = clamp(h.x + h.vx * dt, 30, 370); if (h.y < s.ty) h.y += 40 * dt; for (const p of s.pack) if (!p.gone && (p.x - h.x) ** 2 + (p.y - h.y) ** 2 < h.r * h.r) { kill(p, p.x, p.y); h.fed = 1; } h.fed *= Math.exp(-4 * dt); }
    if (lost) { s.pack = s.pack.filter(p => !p.gone); s.lost += lost; s.emit("lost", { n: lost }); }
    for (const a of s.arches) if (!a.done && a.y > s.ty) { a.done = true; s.score += s.pack.length; s.banked++; s.emit("bank", { n: s.pack.length, x: s.tx, y: s.ty }); }
    for (const k of ["food", "rocks", "hunters", "arches"]) s[k] = s[k].filter(o => !o.gone && o.y < s.H + 60); s.note = String(s.pack.length); if (!s.pack.length) s.end("The last one is gone.");
  },
  draw(g, s) {
    const h = Math.min(1, s.went / 16000); sky(g, s, h > .5 ? "#0b2a5c" : "#1ba0d8", h > .5 ? "#0a1c48" : "#1277bd", h > .5 ? "#070f2c" : "#0c4a8c"); for (let i = 0; i < 6; i++) { g.save(); g.translate(i * 84 - 30, -40); g.rotate(.22 + Math.sin(s.real * .3 + i) * .05); g.fillStyle = "#ffffff0b"; g.fillRect(0, 0, 36, s.H * 1.1); g.restore(); }
    for (let i = 0; i < 24; i++) disc(g, (i * 83) % 400, ((i * 57 + s.went * (.3 + i % 3 * .15)) % (s.H + 40)) - 20, 1.6 + i % 3, "#ffffff22");
    for (const a of s.arches) { const p = .6 + Math.sin(s.real * 5) * .2; glow(g, 200, a.y, 260, "#fff3a8", a.done ? .15 : .5 * p); line(g, [{ x: 0, y: a.y }, { x: 400, y: a.y }], a.done ? "#ffffff30" : "#fff3a8", 5); }
    for (const f of s.food) { glow(g, f.x, f.y, 17, "#d8fff0", .5); fish(g, f.x, f.y, 6, -1.57 + Math.sin(s.real * 3 + f.w) * .5, "#d8fff0"); }
    for (const r of s.rocks) { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, q = r.r * (1.06 + .14 * Math.sin(a * 3 + r.seed) + .08 * Math.sin(a * 7 + r.seed * 2)); g[i ? "lineTo" : "moveTo"](r.x + Math.cos(a) * q, r.y + Math.sin(a) * q); } g.fillStyle = "#d9386a"; g.fill(); disc(g, r.x - r.r * .25, r.y - r.r * .3, r.r * .42, "#ff7d9a"); disc(g, r.x + r.r * .3, r.y + r.r * .2, r.r * .2, "#ff7d9a"); }
    glow(g, s.tx, s.ty, Math.sqrt(s.pack.length) * (8 + 9 * s.spread) + 40, "#ffd98a", .35); for (const p of s.pack) fish(g, p.x, p.y, 9, Math.atan2(p.vy - 260, p.vx), HUES[p.h], Math.sin(p.w));
    for (const h of s.hunters) { const o = .35 + h.fed * .4 + (Math.abs(h.y - s.ty) < 130 ? .25 : 0); g.save(); g.translate(h.x, h.y); disc(g, 0, 0, h.r * 1.12, "#2a1750"); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, h.r * 1.16, 1.57 - o, 1.57 + o); g.fillStyle = "#ff5d7a"; g.fill(); for (let i = -2; i <= 2; i++) { g.beginPath(); const a = 1.57 + i * o * .42; g.moveTo(Math.cos(a) * h.r * 1.2, Math.sin(a) * h.r * 1.2); g.lineTo(Math.cos(a - .09) * h.r * .8, Math.sin(a - .09) * h.r * .8); g.lineTo(Math.cos(a + .09) * h.r * .8, Math.sin(a + .09) * h.r * .8); g.fillStyle = "#fff"; g.fill(); } eyes(g, 0, -h.r * .3, h.r, s.tx - h.x, s.ty - h.y); g.restore(); }
    text(g, String(s.pack.length), s.tx, s.ty - Math.sqrt(s.pack.length) * (5 + 9 * s.spread) - 26, 24, "#fff");
  },
  fx: {
    squeeze(k) { k.sound("tick", .05); }, bloom(k, e) { k.sound("swish", .3); k.ring(e.x, e.y, 90, "#ffffff66", 3); }, eat(k, e) { k.sound("pluck", e.n % 10, .1); k.burst(e.x, e.y, "#d8fff0", { n: 3, speed: 90, size: 3 }); if (e.n % 5 === 0) k.buzz(5); },
    lose(k, e) { k.burst(e.x, e.y, "#ffd56b", { n: 3, speed: 150, size: 4 }); }, lost(k, e) { k.sound("thud", Math.min(1, .3 + e.n * .15)); k.shake(3 + Math.min(8, e.n * 1.5)); k.buzz(18); }, bank(k, e) { k.sound("chord", [0, 2, 4, 5].map(i => i + Math.min(5, e.n / 30 | 0)), .1, .045); k.say(e.x, e.y - 60, "+" + e.n, "#fff3a8", 38); k.flash("#fff3a8", .2); k.buzz(20); },
  },
  bot(s, m) {
    // Plans a lane through what it can see, and only lets go when nothing is near.
    const n = s.pack.length, look = 110 + m.skill * 330, wide = Math.sqrt(n) * 14, tight = Math.sqrt(n) * 4 + 9, ROW = 36, rows = Math.round(look / ROW);
    if (!m.plan || --m.wait <= 0) {
      m.wait = 6 + Math.round((1 - m.skill) * 24); let next = Array(22).fill(0), go;
      for (let r = rows; r >= 0; r--) {
        const y = s.ty - r * ROW, here = Array.from({ length: 22 }, (_, c) => { const x = 24 + c * 16.8; let v = 0; for (const o of s.rocks) if (Math.abs(o.y - y) < o.r + tight + ROW / 2) { const q = Math.hypot(o.x - x, Math.max(0, Math.abs(o.y - y) - ROW / 2)) - o.r - tight; if (q < 8) v -= 6 - q * .3; } for (const h of s.hunters) if (Math.abs(h.y - y) < h.r + tight + 40) v -= Math.max(0, h.r + tight + 30 - Math.abs(h.x - x)) * .3; for (const f of s.food) if (Math.abs(f.y - y) < ROW / 2) v += Math.max(0, 1 - Math.abs(f.x - x) / wide) * .6; return v; });
        go = here.map((v, c) => { let best = -1e9, to = c; for (let d = -2; d <= 2; d++) if (next[c + d] !== undefined && next[c + d] - Math.abs(d) * .12 > best) { best = next[c + d] - Math.abs(d) * .12; to = c + d; } return { v: v + best, to }; }); next = go.map(q => q.v);
      }
      const at = clamp(Math.round((s.tx - 24) / 16.8), 0, 21); let c = at, b = -1e9; for (let d = -2; d <= 2; d++) if (go[at + d] && go[at + d].v - Math.abs(d) * .1 > b) { b = go[at + d].v - Math.abs(d) * .1; c = at + d; } m.plan = { x: 24 + clamp(c + (go[c].to - c), 0, 21) * 16.8 };
    }
    const best = m.plan;
    let danger = false; for (const r of s.rocks) if (r.y > s.ty - 70 - wide * .8 - speed(s) * (.12 + .25 * (1 - m.skill)) && r.y < s.ty + wide && Math.abs(r.x - s.tx) < wide + r.r + 12) danger = true; for (const h of s.hunters) if (h.y > s.ty - 200 && h.y < s.ty + 60) danger = true;
    const off = best.x - s.tx, move = Math.abs(off) > 9; m.fx ??= 200; if (!danger && !move) { m.hold = 0; return { down: false }; } if (!m.hold) { m.hold = 1; m.fx = 200; return { down: true, x: 200, y: 500 }; } if (m.hold++ < 14 * (1 - m.skill)) return { down: true, x: m.fx, y: 500 }; m.fx += clamp(off / 1.35, -(1.6 + m.skill * 5), 1.6 + m.skill * 5); return { down: true, x: m.fx, y: 500 };
  },
};
