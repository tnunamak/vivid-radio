// Draw a loop round the fish. What is inside pays by the square, so patience pays
// and so does nerve: anything that crosses the line before it closes cuts it.
import { clamp, dist, TAU } from "../kit/run.mjs";
import { sky, glow, disc, line, fish, spikes, eyes, ring } from "../kit/ink.mjs";
const LONG = 1050, HUES = ["#ffb35c", "#ff7d6b", "#ffd76a", "#8ef0d0"];
const cross = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
export const inside = (p, poly) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit; } return hit; };
function school(s) {
  const n = 3 + s.r.int(4 + Math.min(4, s.t / 18)), side = s.r() < .5 ? -1 : 1, y = s.r.in(s.top + 60, s.H - 80), hue = s.r.int(4), a = side < 0 ? s.r.in(-.4, .4) : Math.PI + s.r.in(-.4, .4), id = s.next++;
  for (let i = 0; i < n; i++) s.fish.push({ x: side < 0 ? -20 - s.r() * 50 : s.W + 20 + s.r() * 50, y: y + s.r.in(-45, 45), a, v: s.r.in(34, 52), r: 13, hue, id, wag: s.r() * 6, kind: "fish" });
}
const loner = (s, kind) => { const left = s.r() < .5; s.fish.push({ kind, x: left ? -26 : s.W + 26, y: s.r.in(s.top + 50, s.H - 60), a: left ? s.r.in(-.5, .5) : Math.PI + s.r.in(-.5, .5), v: kind === "gold" ? 105 : kind === "urchin" ? 24 : 150, r: kind === "urchin" ? 15 : kind === "gold" ? 11 : 13, id: s.next++, wag: 0, hue: 2 }); };
export default {
  id: "lasso", name: "Lasso", how: "Draw a loop around the fish. More in one loop pays far more.", tip: "Bigger loops pay much more. Wait for a crowd, then draw.", tint: "#1fae96",
  begin(s) { Object.assign(s, { fish: [], line: [], len: 0, meter: 1, next: 1, wait: .2, bad: 9, gold: 6, saw: 14, chain: 0, loops: [], best: 0 }); for (let i = 0; i < 6; i++) { school(s); for (const f of s.fish) if (f.x < 0 || f.x > s.W) f.x = s.r.in(60, 340); } },
  step(s, i, dt) {
    const few = s.fish.filter(f => f.kind === "fish").length;
    if ((s.wait -= dt) < 0 && few < 38) { school(s); s.wait = few < 18 ? .4 : 1.3; }
    if ((s.bad -= dt) < 0) { if (s.fish.filter(f => f.kind === "urchin").length < 2 + s.t / 25) loner(s, "urchin"); s.bad = Math.max(3.4, 8 - s.t / 20); }
    if ((s.gold -= dt) < 0) { loner(s, "gold"); s.gold = 9; }
    if ((s.saw -= dt) < 0) { loner(s, "saw"); s.saw = Math.max(3.2, 9 - s.t / 16); s.emit("warn"); }
    s.meter -= dt / Math.max(1.6, 19 * Math.exp(-s.t / 58)); if (s.meter <= 0) s.end("The light went out.");
    for (const f of s.fish) {
      f.wag += dt * f.v * .16;
      if (f.kind === "fish") { let sx = 0, sy = 0, cx = 0, cy = 0, n = 0; for (const o of s.fish) if (o.id === f.id) { cx += o.x; cy += o.y; sx += Math.cos(o.a); sy += Math.sin(o.a); n++; const d = dist(o, f); if (o !== f && d < 30) { sx -= (o.x - f.x) / 14; sy -= (o.y - f.y) / 14; } } sx += (cx / n - f.x) * .05; sy += (cy / n - f.y) * .05; turn(f, Math.atan2(sy, sx), dt * 1.8); }
      if (f.kind === "gold" && i.down && dist(f, i) < 90) turn(f, Math.atan2(f.y - i.y, f.x - i.x), dt * 5);
      if (f.kind !== "saw") { const m = 34; if (f.x < m) turn(f, 0, dt * 3); if (f.x > s.W - m) turn(f, Math.PI, dt * 3); if (f.y < s.top + 20) turn(f, Math.PI / 2, dt * 3); if (f.y > s.H - 44) turn(f, -Math.PI / 2, dt * 3); }
      f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
    }
    s.fish = s.fish.filter(f => f.kind !== "saw" || f.x > -40 && f.x < s.W + 40);
    if (i.pressed) { s.line = [{ x: i.x, y: i.y }]; s.len = 0; }
    if (i.down) for (const p of i.trail) add(s, p);
    if (i.released) { const a = s.line[0], b = s.line.at(-1); if (a && s.len > 90 && dist(a, b) < 46) close(s, s.line.slice()); s.line = []; s.len = 0; }
    for (const f of s.fish) if (f.kind === "saw" && s.line.length > 3) for (let n = 1; n < s.line.length; n++) if (near(f, s.line[n - 1], s.line[n]) < f.r) { s.meter -= .07; s.emit("cut", { x: f.x, y: f.y, line: s.line }); s.line = []; s.len = 0; break; }
    for (const l of s.loops) l.t += dt; s.loops = s.loops.filter(l => l.t < .45);
  },
  draw(g, s) {
    sky(g, s, "#0d6e6e", "#0b4a5e", "#0a2540");
    for (let i = 0; i < 5; i++) glow(g, 60 + i * 80 + Math.sin(s.real * .3 + i) * 30, s.H * (.2 + .16 * i), 150, "#2fd6b5", .13);
    if (s.line.length > 1) { line(g, s.line, "#fff6c420", 20); line(g, s.line, "#ffe98a", 5); line(g, s.line, "#fff", 2); const a = s.line[0]; if (s.len > 90) ring(g, a.x, a.y, 16 + Math.sin(s.real * 9) * 3, "#ffe98a88", 2); }
    for (const l of s.loops) { g.globalAlpha = 1 - l.t / .45; g.beginPath(); l.poly.forEach((p, n) => g[n ? "lineTo" : "moveTo"](p.x, p.y)); g.closePath(); g.fillStyle = l.good ? "#fff3a8" : "#ff4d5e"; g.fill(); g.globalAlpha = 1; }
    for (const f of s.fish) {
      if (f.kind === "urchin") { spikes(g, f.x, f.y, f.r, 11, "#37123f", s.real * .4); disc(g, f.x, f.y, f.r * .72, "#5d1c5c"); eyes(g, f.x, f.y, f.r * .9, Math.cos(f.a), Math.sin(f.a)); }
      else if (f.kind === "saw") { glow(g, f.x, f.y, 34, "#ff4d5e", .6); fish(g, f.x, f.y, f.r * 1.25, f.a, "#ff5d6c", Math.sin(f.wag)); }
      else { if (f.kind === "gold") glow(g, f.x, f.y, 36, "#ffe45c", .7); fish(g, f.x, f.y, f.r, f.a, f.kind === "gold" ? "#fff06a" : HUES[f.hue], Math.sin(f.wag)); }
    }
  },
  fx: {
    catch(k, e) { const n = e.n; for (const f of e.list) k.burst(f.x, f.y, f.kind === "gold" ? "#fff06a" : HUES[f.hue], { n: 7, speed: 190 }); for (let q = 0; q < Math.min(n, 9); q++) k.sound("note", q + Math.min(4, e.chain), .13, .3); k.sound("thud", Math.min(1, n / 8)); k.say(e.x, e.y, (n > 2 ? n + " fish  " : "") + "+" + e.gain, n > 5 ? "#fff06a" : "#fff", 20 + Math.min(22, n * 3)); k.shake(Math.min(10, n)); k.buzz(8 + n * 4); if (n > 5) k.flash("#fff3a8", .25); },
    cut(k, e) { for (const p of e.line.filter((_, q) => q % 5 === 0)) k.burst(p.x, p.y, "#ffe98a", { n: 1, speed: 60 }); k.sound("bad"); k.say(e.x, e.y, "Cut!", "#ff8a94", 24); k.shake(7); k.buzz(40); },
    sting(k, e) { k.sound("bad"); k.say(e.x, e.y, "Spiky!", "#ff8a94", 28); k.shake(12); k.buzz(60); k.flash("#ff4d5e", .3); }, warn(k) { k.sound("swish", .8); }, empty(k) { k.sound("tick"); },
  },
  bot(s, m) {
    // Circles the richest clean patch. A weak hand is slow and settles for less.
    if (!m.plan) {
      let best = null; for (const f of s.fish) if (f.kind !== "urchin" && f.kind !== "saw" && f.x > 40 && f.x < 360) for (const R of [46, 66, 88]) { const c = { x: clamp(f.x, R + 6, 394 - R), y: clamp(f.y, s.top + R, s.H - R - 8) }; let n = 0, bad = 0; for (const o of s.fish) { const d = dist(o, c); if (o.kind === "urchin" && d < R + 34) bad++; if (o.kind === "saw" && d < 200) bad += m.skill; if (o.kind !== "urchin" && o.kind !== "saw" && d < R - 12) n++; } const v = n * n - bad * 40 - R * .02; if (!bad && n && (!best || v > best.v)) best = { ...c, R, v, n }; }
      const want = s.meter < .4 ? 1 : 1 + m.skill * 4; if (!best || best.n < want) { m.idle = (m.idle || 0) + 1; if (!best || m.idle < 100) return { down: false }; } m.idle = 0; m.plan = { ...best, a: -1.6, from: -1.6 };
    }
    const p = m.plan; p.a += (3.5 + m.skill * 12) / 120; if (p.a > p.from + TAU + .35) { m.plan = null; return { down: false }; }
    return { down: true, x: p.x + Math.cos(p.a) * p.R, y: p.y + Math.sin(p.a) * p.R };
  },
};
function turn(f, to, k) { const d = Math.atan2(Math.sin(to - f.a), Math.cos(to - f.a)); f.a += clamp(d, -k, k); }
function near(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }
function add(s, p) {
  const l = s.line, z = l.at(-1); if (!z) { l.push({ ...p }); return; } const d = dist(z, p); if (d < 5) return;
  for (let n = 1; n < l.length - 2; n++) if (cross(z, p, l[n - 1], l[n])) { const poly = l.slice(n); poly.push({ ...p }); let size = 0; for (let q = 0, w = poly.length - 1; q < poly.length; w = q++) size += poly[w].x * poly[q].y - poly[q].x * poly[w].y; if (Math.abs(size) > 900) { close(s, poly); s.line = [{ ...p }]; s.len = 0; return; } }
  l.push({ ...p }); s.len += d; while (s.len > LONG) { s.len -= dist(l[0], l[1]); l.shift(); }
}
function close(s, poly) {
  const got = s.fish.filter(f => inside(f, poly)), bad = got.find(f => f.kind === "urchin"), x = poly.reduce((a, p) => a + p.x, 0) / poly.length, y = poly.reduce((a, p) => a + p.y, 0) / poly.length;
  if (bad) { s.meter -= .2; s.chain = 0; s.loops.push({ poly, t: 0, good: false }); s.emit("sting", { x: bad.x, y: bad.y }); for (const f of got) if (f !== bad) { f.a = Math.atan2(f.y - y, f.x - x); f.x += Math.cos(f.a) * 12; f.y += Math.sin(f.a) * 12; } s.fish = s.fish.filter(f => f !== bad); s.stop = .06; return; }
  if (!got.length) { s.emit("empty"); return; }
  const n = got.reduce((a, f) => a + (f.kind === "gold" ? 3 : 1), 0), gain = n * n; s.chain = n > 2 ? s.chain + 1 : 0; s.score += gain; s.best = Math.max(s.best, n); s.meter = Math.min(1, s.meter + .03 + .034 * n);
  s.fish = s.fish.filter(f => !got.includes(f)); s.loops.push({ poly, t: 0, good: true }); s.stop = Math.min(.11, .02 + n * .012); s.emit("catch", { list: got, n, gain, x, y, chain: s.chain });
}
