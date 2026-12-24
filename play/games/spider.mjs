// A small spider is falling down a well that has no bottom, and you string the threads it
// lands on. A short thread is tight: it flings high and sings high. A long one sags, soft and
// low, but it combs more moths out of the air, and a landing gathers all that stuck to it.
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, eyes } from "../kit/ink.mjs";

const SPOOL = 620, LONGEST = 330, SHORTEST = 34, WALL = 30, GRAV = 470, TOPSPEED = 430, CATCH = 16, STICK = 14;
const bounce = len => clamp(1.2 - len / 500, .52, 1.12);
const sagOf = len => Math.min(34, len * len / 3000);
// The pitch of a thread is its length: short ones ring high.
const noteOf = len => clamp(Math.round(14 - (len - SHORTEST) / 22), 1, 14);
const hueOf = len => len < 90 ? "#ffe2a0" : len < 150 ? "#ffc4e8" : len < 230 ? "#c9b8ff" : "#8fd8ff";

// Where a hanging thread is, part way along.
const along = (t, u) => ({ x: mix(t.ax, t.bx, u), y: mix(t.ay, t.by, u) + t.sag * 4 * u * (1 - u) });
function nearest(t, x, y) {
  let best = null;
  for (let i = 0; i < 6; i++) {
    const a = along(t, i / 6), b = along(t, (i + 1) / 6), dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
    const f = clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1), px = a.x + dx * f, py = a.y + dy * f, d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) { const k = Math.sqrt(l), flip = dx < 0 ? -1 : 1; best = { d, x: px, y: py, u: (i + f) / 6, tx: dx / k * flip, ty: dy / k * flip }; }
  }
  return best;
}
// The thread from press to release, cut short if the silk runs out.
function thread(s, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, want = Math.hypot(dx, dy), most = Math.min(LONGEST, s.silk), k = want > most ? most / want : 1;
  const len = want * k;
  return { ax: tenth(ax), ay: tenth(ay), bx: tenth(ax + dx * k), by: tenth(ay + dy * k), len, sag: sagOf(len) };
}
function moth(s, x, y, gold = false) { s.moths.push({ id: s.ids++, x, y, hx: x, hy: y, seed: s.r() * 30, gold, on: 0, u: 0 }); }
// Moths travel in little companies: a row, a ring or a column, each asking for its own thread.
function company(s, y) {
  const n = 1 + s.r.int(Math.min(5, 2 + Math.floor(s.depth / 1800))), x = s.r.in(70, 330), kind = s.r.int(3);
  for (let i = 0; i < n; i++) {
    const u = i - (n - 1) / 2;
    if (kind === 0) moth(s, clamp(x + u * 38, 46, 354), y + s.r.in(-6, 6));
    else if (kind === 1) moth(s, clamp(x + Math.cos(i / n * TAU) * 30, 46, 354), y + Math.sin(i / n * TAU) * 30);
    else moth(s, clamp(x + u * 24, 46, 354), y + u * 26);
  }
  if (s.depth > 900 && s.depth - s.gilt > 1500 && s.r() < .4) { s.gilt = s.depth; moth(s, s.r.in(60, 340), y + 70, true); }
}
function free(s, t) { for (const m of s.moths) if (m.on === t.id) { m.on = 0; m.hx = m.x; m.hy = m.y - 20; } }
function stick(s, t, m, u) { m.on = t.id; m.u = u; s.emit("stick", { x: m.x, y: m.y - s.cam.y, n: s.moths.filter(q => q.on === t.id).length }); }

function launch(s) {
  const c = s.on, t = s.threads.find(q => q.id === c.id), p = s.spider; s.on = null;
  if (!t) return;
  const e = bounce(t.len), tight = clamp((e - .52) / .6, 0, 1);
  // The upward face of the thread.
  let nx = c.ty, ny = -c.tx; if (ny > 0) { nx = -nx; ny = -ny; }
  const out = Math.max(210 + 240 * tight, c.into * e), slide = c.slide * .82;
  p.vx = clamp(nx * out + c.tx * slide, -330, 330); p.vy = Math.min(ny * out + c.ty * slide, -90);
  p.x = c.x + nx * (CATCH + 1); p.y = c.y + ny * (CATCH + 1);
  p.safe = .1; t.left--; t.hum = 0; t.amp = 9 + t.len * .05; t.at = c.u;
  const caught = s.moths.filter(m => m.on === t.id), n = caught.reduce((sum, m) => sum + (m.gold ? 3 : 1), 0);
  s.emit("bounce", { x: c.x, y: c.y - s.cam.y, len: t.len, note: noteOf(t.len), n });
  if (n) {
    const gain = 10 * n * n; s.score += gain; s.moths = s.moths.filter(m => m.on !== t.id); s.silk = Math.min(SPOOL, s.silk + n * s.k.back);
    s.best = Math.max(s.best, n); s.last = s.t; s.note = n > 1 ? "×" + n : "";
    if (n >= 3) { s.stop = .04 + .02 * Math.min(5, n); s.glory = 1; }
    s.emit("harvest", { n, gain, x: c.x, y: c.y - s.cam.y, from: caught.map(m => ({ x: m.x, y: m.y - s.cam.y })) });
  }
  if (t.left <= 0) { s.threads = s.threads.filter(q => q !== t); s.emit("snap", { x: (t.ax + t.bx) / 2, y: (t.ay + t.by) / 2 - s.cam.y, ax: t.ax, ay: t.ay - s.cam.y, bx: t.bx, by: t.by - s.cam.y }); }
}

/* What follows only draws. */

// The well changes as it deepens. Each place has its own dark and its own light.
const PLACES = [
  { name: "The Old Well", dark: ["#1b3566", "#16244f", "#1c1440"], stone: "#2c3a68", edge: "#7088c8", light: "#8dffb4" },
  { name: "The Glow Gardens", dark: ["#0a2b35", "#081a2c", "#0c0c22"], stone: "#123a44", edge: "#2f7d7f", light: "#5cffd9" },
  { name: "The Crystal Throat", dark: ["#2a1244", "#190b33", "#0b0620"], stone: "#35205a", edge: "#8a5ac8", light: "#ff8ae6" },
  { name: "The Root Cellars", dark: ["#331a18", "#1f0f16", "#0e0710"], stone: "#47282a", edge: "#9a5c46", light: "#ffb65c" },
  { name: "The Under Sky", dark: ["#050516", "#0c0830", "#231052"], stone: "#1a1646", edge: "#5b63d8", light: "#bcd4ff" },
];
const EVERY = 1800, placeAt = depth => Math.floor(depth / EVERY) % PLACES.length;
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const oval = (g, x, y, rx, ry, a, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };

// Something enormous sleeps in the wall, and opens its eyes as you go by.
function giant(g, s, cam, spiderY) {
  const gap = 1500, k = Math.floor((cam * .45 + 1000) / gap);
  for (let i = k - 1; i <= k + 1; i++) {
    const y = i * gap - cam * .45 - 150; if (i < 1 || y < -260 || y > 1000) continue;
    const left = i % 2 ? 1 : -1, x = 200 - left * 62, open = clamp(1 - Math.abs(y - 360) / 250, 0, 1), place = PLACES[placeAt(cam)];
    g.globalAlpha = .8; oval(g, x, y, 140, 122, left * .1, place.stone); for (const d of [-1, 1]) { oval(g, x + d * 100, y - 100, 24, 62, d * .7, place.stone); oval(g, x + d * 52, y - 62, 40, 8, d * .3, place.edge); } oval(g, x, y + 30, 16, 11, 0, place.edge);
    for (let q = 0; q < 9; q++) { g.beginPath(); g.arc(x, y + 20, 60 + q * 12, Math.PI * .15, Math.PI * .85); g.strokeStyle = place.edge; g.globalAlpha = .16; g.lineWidth = 3; g.stroke(); }
    g.globalAlpha = 1;
    for (const d of [-1, 1]) {
      const ex = x + d * 50, ey = y - 22;
      if (open < .08) { g.beginPath(); g.arc(ex, ey - 8, 26, .2 * Math.PI, .8 * Math.PI); g.strokeStyle = place.edge; g.lineWidth = 4; g.stroke(); continue; }
      glow(g, ex, ey, 70, place.light, open * .5); oval(g, ex, ey, 27, 27 * open, 0, "#ffe9a8");
      const lx = clamp((s.spider.x - ex) / 14, -10, 10), ly = clamp((spiderY - ey) / 22, -10, 10) * open; oval(g, ex + lx, ey + ly, 7, 19 * open, 0, "#170c20"); disc(g, ex + lx - 3, ey + ly - 7 * open, 3, "#fff");
    }
    g.globalAlpha = 1;
  }
}
function scenery(g, s, cam, depth, rate, size, alpha) {
  const step = 170 * size, first = Math.floor(cam * rate / step) - 1;
  for (let i = first; i < first + 8 / size + 2; i++) for (const side of [0, 1]) {
    const h = hash(i * 2 + side + rate * 31), y = i * step - cam * rate + h * 80, kind = placeAt(Math.max(0, y / rate + cam - y)), p = PLACES[placeAt(depth)];
    if (hash(i * 5 + side * 3 + rate * 9) < .35) continue;
    const x = side ? 400 - WALL * size : WALL * size, d = side ? -1 : 1, len = (26 + h * 60) * size, pl = placeAt(depth);
    g.globalAlpha = alpha;
    if (pl === 0) { g.beginPath(); g.moveTo(x - d * 8, y); g.quadraticCurveTo(x + d * len, y + 8, x + d * len * .7, y + len * 1.3 + Math.sin(s.real + i) * 6); g.strokeStyle = "#1f5a4a"; g.lineWidth = 4 * size; g.stroke(); for (let q = 1; q < 5; q++) oval(g, x + d * len * (q / 6) * 1.2, y + q * q * len * .06, 9 * size, 4.5 * size, d * q, "#2f8a62"); }
    else if (pl === 1) { for (let q = 0; q < 3; q++) { const cx = x + d * (8 + q * 17 * size), cy = y + q * 13 * size, r = (15 - q * 3) * size; glow(g, cx, cy, r * 3, p.light, .4); g.fillStyle = "#d8fff0"; g.fillRect(cx - 2, cy, 4, r); g.beginPath(); g.ellipse(cx, cy, r * 1.3, r, 0, Math.PI, TAU); g.fillStyle = q % 2 ? "#3fd8c0" : "#8a7bff"; g.fill(); disc(g, cx - r * .4, cy - r * .5, r * .18, "#eafff8"); } }
    else if (pl === 2) { glow(g, x + d * 20, y, len, p.light, .35); for (let q = -2; q <= 2; q++) { const a = (side ? Math.PI : 0) + q * .42 * d, l = len * (1 - Math.abs(q) * .2); g.beginPath(); g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + Math.cos(a + .35) * l * .35, y + Math.sin(a + .35) * l * .35); g.lineTo(x, y); g.lineTo(x + Math.cos(a - .35) * l * .35, y + Math.sin(a - .35) * l * .35); g.closePath(); g.fillStyle = q % 2 ? "#c58bffcc" : "#ff9ae8aa"; g.fill(); } }
    else if (pl === 3) { g.beginPath(); g.moveTo(x - d * 8, y); g.bezierCurveTo(x + d * len, y - 20, x + d * len * .5, y + len * .7, x + d * len * 1.4, y + len * .5); g.strokeStyle = "#7a4636"; g.lineWidth = 7 * size; g.lineCap = "round"; g.stroke(); const lx = x + d * len * 1.4, ly = y + len * .5 + 14; line(g, [{ x: lx, y: ly - 14 }, { x: lx, y: ly }], "#7a4636", 2); glow(g, lx, ly, 34 * size, "#ffb65c", .8); oval(g, lx, ly, 6 * size, 8 * size, 0, "#ffd58a"); }
    else { for (let q = 0; q < 4; q++) { const sx = x + d * hash(i + q * 7) * 80, sy = y + q * 26; glow(g, sx, sy, 16 * size, "#bcd4ff", .7); disc(g, sx, sy, 1.8 * size, "#fff"); } }
    g.globalAlpha = 1;
  }
}
// Round windows in the far wall, each on to somewhere that cannot be down here.
function windows(g, s, cam) {
  const gap = 560, first = Math.floor((cam * .5 - 200) / gap);
  for (let i = first; i <= first + 2; i++) {
    const y = i * gap + 520 - cam * .5, x = 200 + (i % 2 ? -1 : 1) * (52 + hash(i + 3) * 46), r = 66 + hash(i + 8) * 22; if (i < 0 || y < -110 || y > 870) continue;
    const kind = ((i % 4) + 4) % 4, t = s.real;
    glow(g, x, y, r * 2.1, ["#ff9a6a", "#38e0c0", "#7fa8ff", "#c98bff"][kind], .34);
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    const f = g.createLinearGradient(x, y - r, x, y + r), c = [["#3a2a78", "#e8708a", "#ffd08a"], ["#063a52", "#0f7a80", "#063044"], ["#070b2c", "#1c3a70", "#7fb0d8"], ["#140628", "#3b1562", "#1b0a3c"]][kind];
    c.forEach((q, n) => f.addColorStop(n / 2, q)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = .82;
    if (kind === 0) { disc(g, x + 10, y + 8, r * .3, "#fff0c0"); for (let n = 0; n < 3; n++) { const ix = x + ((n * 57 + t * (3 + n * 2)) % (r * 2.6)) - r * 1.3, iy = y - 24 + n * 30 + Math.sin(t * .7 + n) * 3, w = 30 - n * 4; g.beginPath(); g.moveTo(ix - w, iy); g.lineTo(ix + w, iy); g.lineTo(ix + w * .2, iy + w * .9); g.lineTo(ix - w * .3, iy + w * .6); g.closePath(); g.fillStyle = "#4a2a66"; g.fill(); oval(g, ix, iy, w, 4, 0, "#6fbf7a"); disc(g, ix - 6, iy - 9, 7, "#2f7a5a"); g.fillStyle = "#cfe8ffaa"; g.fillRect(ix + 9, iy, 2.5, 34); } }
    else if (kind === 1) { const wx = x + ((t * 9 + i * 40) % (r * 3.4)) - r * 1.7, wy = y + Math.sin(t * .8) * 8; oval(g, wx, wy, 36, 15, .05, "#8fd0e8"); oval(g, wx + 4, wy + 6, 28, 7, 0, "#d8f4ff"); g.beginPath(); g.moveTo(wx - 30, wy); g.lineTo(wx - 54, wy - 14 + Math.sin(t * 3) * 5); g.lineTo(wx - 50, wy + 10 + Math.sin(t * 3) * 5); g.fillStyle = "#8fd0e8"; g.fill(); disc(g, wx + 22, wy - 2, 2.2, "#06283a"); for (let n = 0; n < 9; n++) ring(g, x - r + (n * 37) % (r * 2), y + r - ((t * 20 + n * 29) % (r * 2)), 1.5 + n % 3, "#d8fff888", 1); }
    else if (kind === 2) { for (let n = 0; n < 3; n++) { g.beginPath(); for (let q = 0; q <= 8; q++) { const ax = x - r + q * r / 4, ay = y - r * .45 + n * 9 + Math.sin(q * .9 + t * .6 + n) * 9; g[q ? "lineTo" : "moveTo"](ax, ay); } g.strokeStyle = ["#5cffb0", "#5cd8ff", "#c98bff"][n] + "99"; g.lineWidth = 7; g.stroke(); } for (const [mx, w, h, q] of [[-28, 50, 46, "#4a6aa8"], [30, 56, 62, "#6488c0"]]) { g.beginPath(); g.moveTo(x + mx - w, y + r); g.lineTo(x + mx, y + r - h - 20); g.lineTo(x + mx + w, y + r); g.fillStyle = q; g.fill(); g.beginPath(); g.moveTo(x + mx - 15, y + r - h - 1); g.lineTo(x + mx, y + r - h - 20); g.lineTo(x + mx + 15, y + r - h - 1); g.fillStyle = "#eef6ff"; g.fill(); } }
    else { for (let n = 0; n < 24; n++) disc(g, x - r + hash(n) * r * 2, y - r + hash(n + 50) * r * 2, hash(n + 9) * 1.4 + .4, "#fff"); disc(g, x, y, r * .42, "#ff9ac8"); oval(g, x - 8, y - 8, r * .28, r * .12, -.4, "#ffc8e0"); g.beginPath(); g.ellipse(x, y, r * .82, r * .2, -.35, 0, TAU); g.strokeStyle = "#ffe6a8cc"; g.lineWidth = 5; g.stroke(); const a = t * .5; disc(g, x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .35, 6, "#b8d8ff"); }
    g.globalAlpha = 1; disc(g, x, y, r, "rgba(8,10,34,.3)"); g.restore();
    ring(g, x, y, r + 5, "#0b1030cc", 10); for (let n = 0; n < 18; n++) { const a = n / 18 * TAU; oval(g, x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7), 8.5, 11, a + Math.PI / 2 * 0, PLACES[placeAt(cam)].stone); } ring(g, x, y, r + 1, "#ffffff55", 2);
    for (let n = 0; n < 5; n++) { const a = -2.6 + n * .5; oval(g, x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9) + 3, 8, 4.5, a, "#2f8a62"); }
  }
}
function walls(g, s, cam, depth) {
  const p = PLACES[placeAt(depth)], first = Math.floor(cam / 46) - 1;
  for (let i = first; i < first + 19; i++) {
    const y = i * 46 - cam;
    for (const side of [0, 1]) {
      const w = WALL - 4 + hash(i * 2 + side) * 13;
      const x = side ? 400 - w : -18, h = 40 + hash(i * 3 + side) * 10;
      g.beginPath(); g.roundRect(x, y, w + 18, h, 17); g.fillStyle = p.stone; g.fill();
      g.beginPath(); g.moveTo(side ? x + 3 : x + w + 15, y + 12); g.quadraticCurveTo(side ? x - 1 : x + w + 19, y + h / 2, side ? x + 6 : x + w + 12, y + h - 9); g.strokeStyle = p.edge; g.lineWidth = 2.5; g.lineCap = "round"; g.stroke();
      if (hash(i * 7 + side) < .34) { const mx = side ? 400 - w + 8 : w - 8; oval(g, mx, y + 3, 13, 5, 0, "#2f8a62"); oval(g, mx + 4, y + 7, 5, 6, 0, "#2f8a62"); disc(g, mx - 4, y + 1, 1.8, p.light); }
    }
  }
}
function spiderBody(g, s, x, y, vx, vy, squash, look) {
  const size = 1.28;
  const fall = clamp(vy / 300, -1, 1), kick = Math.sin(s.real * (vy > 0 ? 17 : 8));
  g.save(); g.translate(x, y); g.rotate(clamp(vx / 700, -.4, .4)); g.scale(size * (1 + squash * .35), size * (1 - squash * .3));
  g.lineCap = g.lineJoin = "round";
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
    const spread = i - 1.5, kx = d * (17 + (1.5 - Math.abs(spread)) * 4), ky = spread * 7 - 4 - fall * 7 + kick * (i % 2 ? 1.6 : -1.6), fx = d * (23 + Math.abs(spread) * 1.5 - squash * 2), fy = spread * 10 + 6 - fall * 13 + squash * 8;
    for (const [c, w] of [["#e9d9ff", 4.6], ["#3a2350", 3]]) { g.beginPath(); g.moveTo(d * 7, spread * 3); g.quadraticCurveTo(kx, ky, fx, fy); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  }
  disc(g, 0, 0, 14.5, "#e9d9ff"); disc(g, 0, 0, 13, "#4a2b66"); oval(g, -4, -7, 5, 2.8, -.5, "#8d68b8");
  eyes(g, 0, 0, 15, look.x, look.y, { shut: squash > .6, gap: .34 });
  for (const d of [-1, 1]) oval(g, d * 9, 5, 2.6, 1.7, 0, "#ff8fb0");
  g.restore();
}
function mothBody(g, s, m, x, y) {
  const stuck = m.on !== 0, beat = Math.sin(s.real * (stuck ? 30 : 17) + m.seed), c = m.gold ? "#ffc53d" : "#f6ecff", k = m.gold ? 1.6 : 1.22;
  glow(g, x, y, (stuck ? 26 : 22) * k, m.gold ? "#ffb627" : stuck ? "#ffe9a0" : "#9fc4ff", stuck ? .8 : .55);
  for (const d of [-1, 1]) { g.save(); g.translate(x, y); g.scale(d * (.35 + Math.abs(beat) * .65) * k, k); oval(g, 6, -3, 7.5, 5, -.5, c); oval(g, 4.5, 4, 5, 3.6, .5, m.gold ? "#ff9d2e" : "#b9a8ff"); disc(g, 7, -3, 1.6, "#5a4a8a"); g.restore(); }
  oval(g, x, y, 2.2 * k, 6 * k, 0, "#4b3b66"); disc(g, x, y - 6 * k, 2.4 * k, "#4b3b66");
}
function strand(g, s, t, cam, at, dent, alpha = 1) {
  // A struck thread swings, quick when short and slow when long.
  const amp = t.amp * Math.exp(-4.2 * t.hum), swing = amp * Math.sin(t.hum * (95 - Math.min(70, t.len / 4)));
  const pts = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18, p = along(t, u); let y = p.y - cam;
    if (dent) { const f = u < at ? u / (at || 1) : (1 - u) / (1 - at || 1); pts.push({ x: mix(t.ax, dent.x, u < at ? f : 0) * (u < at ? 1 : 0) + (u < at ? 0 : mix(t.bx, dent.x, f)), y: u < at ? mix(t.ay - cam, dent.y, f) : mix(t.by - cam, dent.y, f) }); if (u < at) pts[pts.length - 1].x = mix(t.ax, dent.x, f); continue; }
    pts.push({ x: p.x, y: y + swing * Math.sin(u * Math.PI) });
  }
  const color = hueOf(t.len); g.globalAlpha = alpha;
  g.save(); g.globalCompositeOperation = "lighter"; line(g, pts, color + "2c", 14); line(g, pts, color + "55", 6);
  if (!dent && amp > 1) for (const k of [-1, .5]) line(g, pts.map((p, i) => ({ x: p.x, y: p.y + amp * k * Math.sin(i / 18 * Math.PI) })), color + "44", 1.5);
  g.restore();
  line(g, pts, color, 2.6); line(g, pts, "#ffffffcc", 1);
  // Silk has a knot at each end, and a bead for every landing it has left.
  for (const p of [pts[0], pts[18]]) { glow(g, p.x, p.y, 14, color, .7); disc(g, p.x, p.y, 3.4, "#fff"); }
  for (let i = 0; i < t.left; i++) { const p = pts[2 + i]; disc(g, p.x, p.y, 3, color); disc(g, p.x, p.y, 1.3, "#fff"); }
  g.globalAlpha = 1;
}

export default {
  id: "spider", name: "Spin Your Floor", how: "Drag to spin a thread. Land on it. Catch moths.", tip: "A landing gathers every moth on that thread. Short flings high, long catches more.", tint: "#3a2466",
  music: { root: -5, bpm: 88 }, bloom: .6, cover: .62, demo: 1, unseen: ["rand", "k"],
  tune: { sink: [30, 15, 70], back: [62, 20, 140], spin: [48, 20, 120] },
  begin(s) {
    Object.assign(s, { spider: { x: 186, y: 250, vx: 0, vy: 0, safe: 0 }, threads: [], moths: [], on: null, pen: null, ids: 1, silk: SPOOL, depth: 0, far: 250, next: 640, gilt: 0, place: 0, glory: 0, best: 0, last: -9, hearts: 3, most: 3, meter: 1, heat: .2 });
    // A first thread is already there, with supper on it.
    s.threads.push({ id: s.ids++, ax: 112, ay: 438, bx: 286, by: 452, len: 175, sag: sagOf(175), left: 3, hum: 9, amp: 0, at: .5 });
    for (const u of [.28, .72]) { const p = along(s.threads[0], u); moth(s, p.x, p.y - 3); s.moths.at(-1).on = s.threads[0].id; s.moths.at(-1).u = u; }
    for (const [x, y] of [[250, 300], [284, 318], [110, 560], [146, 556], [182, 564]]) moth(s, x, y);
  },
  step(s, i, dt) {
    const p = s.spider, sink = s.k.sink * (1 + s.t / 40);
    s.cam.y += sink * dt; s.depth = s.cam.y; s.glory = Math.max(0, s.glory - dt * .9);
    s.silk = Math.min(SPOOL, s.silk + s.k.spin * dt);
    if (s.t - s.last > 2.5) s.note = "";
    while (s.cam.y + s.H + 60 > s.next) { company(s, s.next + 40); s.next += s.r.in(115, 175); }
    const place = Math.floor(s.depth / EVERY); if (place > s.place) { s.place = place; s.score += 50; s.emit("place", { name: PLACES[place % PLACES.length].name }); }

    // Spinning. The first knot stays where it was tied while the well slides past.
    if (i.pressed) s.pen = { ax: i.sx, ay: i.sy + s.cam.y };
    if (s.pen) {
      const t = thread(s, s.pen.ax, s.pen.ay, i.x, i.y + s.cam.y); s.pen.bx = t.bx; s.pen.by = t.by; s.pen.len = t.len;
      if (i.released) {
        const want = Math.hypot(i.x - s.pen.ax, i.y + s.cam.y - s.pen.ay);
        if (t.len >= SHORTEST) {
          s.silk -= t.len; Object.assign(t, { id: s.ids++, left: 3, hum: 0, amp: 4, at: .5 }); s.threads.push(t);
          if (s.threads.length > 3) { const old = s.threads.shift(); free(s, old); }
          for (const m of s.moths) if (!m.on) { const n = nearest(t, m.x, m.y); if (n.d < STICK + (m.gold ? 4 : 0)) stick(s, t, m, n.u); }
          s.emit("pin", { x: t.bx, y: t.by - s.cam.y, len: t.len, note: noteOf(t.len) });
        } else if (want >= SHORTEST) s.emit("dry", { x: i.x, y: i.y });
        s.pen = null;
      } else if (!i.down) s.pen = null;
    }

    for (const t of s.threads) t.hum += dt;
    p.safe = Math.max(0, p.safe - dt);
    if (s.on) {
      const c = s.on, t = s.threads.find(q => q.id === c.id);
      c.t += dt; const k = Math.sin(Math.min(1, c.t / c.dur) * Math.PI * .8);
      p.x = c.x + c.slide * c.t * .35 * c.tx; p.y = c.y - CATCH + 4 + k * c.dip + c.slide * c.t * .35 * c.ty;
      p.vx = 0; p.vy = 0;
      if (!t) { s.on = null; p.vy = 60; } else if (c.t >= c.dur) launch(s);
    } else {
      p.vy = Math.min(TOPSPEED, p.vy + GRAV * dt); p.vx *= Math.exp(-.25 * dt); p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < WALL + 14 && p.vx < 0 || p.x > 400 - WALL - 14 && p.vx > 0) { p.vx *= -.8; p.x = clamp(p.x, WALL + 14, 400 - WALL - 14); s.emit("wall", { x: p.x, y: p.y - s.cam.y }); }
      if (p.y - s.cam.y < 132 && p.vy < 0) p.vy *= Math.exp(-14 * dt);
      if (p.safe <= 0) for (const t of s.threads) {
        const n = nearest(t, p.x, p.y); if (n.d >= CATCH) continue;
        let nx = n.ty, ny = -n.tx; if (ny > 0) { nx = -nx; ny = -ny; }
        const into = -(p.vx * nx + p.vy * ny); if (into <= 20) continue;
        s.on = { id: t.id, t: 0, dur: .07 + t.len / 1700, dip: 8 + t.len * .09, x: n.x, y: n.y, u: n.u, tx: n.tx, ty: n.ty, into, slide: p.vx * n.tx + p.vy * n.ty };
        s.emit("land", { x: n.x, y: n.y - s.cam.y, len: t.len });
        break;
      }
    }

    for (const m of s.moths) {
      if (m.on) { const t = s.threads.find(q => q.id === m.on); if (!t) m.on = 0; else { const q = along(t, m.u); m.x = q.x; m.y = q.y - 2; continue; } }
      // Moths climb toward the moon, so they come up to meet you.
      m.hy -= 9 * dt; const x = m.hx + Math.sin(s.t * 1.1 + m.seed) * 15 + Math.sin(s.t * 2.7 + m.seed * 3) * 5, y = m.hy + Math.cos(s.t * 1.4 + m.seed * 2) * 11;
      const e = 1 - Math.exp(-3 * dt); m.x += (x - m.x) * e; m.y += (y - m.y) * e;
      for (const t of s.threads) { if (Math.abs(m.y - (t.ay + t.by) / 2) > 190) continue; const n = nearest(t, m.x, m.y); if (n.d < STICK - 4 + (m.gold ? 3 : 0)) { stick(s, t, m, n.u); break; } }
      // The spider takes the ones it brushes past.
      if (!m.on && Math.hypot(m.x - p.x, m.y - p.y) < 20) { m.eaten = true; const n = m.gold ? 3 : 1; s.score += 5 * n; s.silk = Math.min(SPOOL, s.silk + 14 * n); s.emit("nibble", { x: m.x, y: m.y - s.cam.y }); }
    }
    s.moths = s.moths.filter(m => !m.eaten && m.y > s.cam.y + 70);
    s.threads = s.threads.filter(t => { const gone = Math.max(t.ay, t.by) < s.cam.y + 80; if (gone) free(s, t); return !gone; });

    if (p.y - s.cam.y > s.H + 16) {
      s.hearts--; s.on = null;
      if (s.hearts <= 0) s.end("The spider fell past the last of the light.");
      else {
        // Its own lifeline hauls it back, twice in a life.
        s.emit("fall", { x: p.x, y: s.H - 20 }); p.y = s.cam.y + 230; p.vy = -170; p.vx = (200 - p.x) * .4; s.silk = SPOOL; s.stop = .2;
      }
    }
    for (; s.far + 100 < p.y; s.far += 100) s.score += 1;
    s.meter = s.silk / SPOOL;
    s.heat = clamp(.16 + s.t / 140 + s.glory * .3, 0, 1);
  },
  draw(g, s) {
    const cam = s.cam.y, p = s.spider, depth = s.depth, place = PLACES[placeAt(depth)], py = p.y - cam;
    // juice and words are placed on the screen, so the picture moves itself and not the camera.
    const next = PLACES[(placeAt(depth) + 1) % PLACES.length], edge = EVERY - depth % EVERY;
    sky(g, s, ...place.dark);
    if (edge < 420) { g.globalAlpha = 1 - edge / 420; sky(g, s, ...next.dark); g.globalAlpha = 1; }
    // The moon over the mouth of the well grows small behind you.
    const moon = 1 / (1 + depth / 1600);
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = -2; i <= 2; i++) { const sway = Math.sin(s.real * .4 + i * 2) * 14; g.beginPath(); g.moveTo(200 + i * 9, 60); g.lineTo(200 + i * 70 + sway - 22, 780); g.lineTo(200 + i * 70 + sway + 22, 780); g.closePath(); g.fillStyle = "rgba(190,215,255," + (.012 + .024 * moon) + ")"; g.fill(); }
    g.restore();
    glow(g, 200, 96, 70 + 90 * moon, "#9fc0ff", .15 + .25 * moon); disc(g, 200, 96, 6 + 24 * moon, "#b9c4e0"); disc(g, 200 - 3 * moon, 96 - 3 * moon, 3 + 18 * moon, "#d4dbee"); for (const [mx, my, mr] of [[-9, -6, 6], [8, 7, 4.5], [6, -11, 2.6], [-6, 11, 3]]) disc(g, 200 + mx * moon, 96 + my * moon, mr * moon, "#a8b2d4");
    windows(g, s, cam);
    giant(g, s, cam, py);
    scenery(g, s, cam, depth, .35, .6, .45);
    for (let i = 0; i < 46; i++) { const rate = .5 + hash(i) * .9, x = 36 + hash(i + 90) * 328, y = ((hash(i + 40) * 800 - cam * rate + Math.sin(s.real + i) * 4) % 800 + 800) % 800 - 20; line(g, [{ x, y }, { x, y: y + 3 + rate * (4 + Math.max(0, p.vy) * .03) }], i % 6 ? "#cfe0ff40" : place.light + "aa", rate * 1.6); }
    scenery(g, s, cam, depth, .72, .85, .8);
    walls(g, s, cam, depth);

    // The lifeline.
    g.beginPath(); g.moveTo(200, 80); g.quadraticCurveTo((200 + p.x) / 2 + Math.sin(s.real * 2) * 8, py * .65, p.x, py - 8); g.strokeStyle = "#ffffff38"; g.lineWidth = 1; g.stroke();
    let dent = null; const c = s.on;
    for (const t of s.threads) {
      const here = c?.id === t.id; if (here) dent = { x: p.x, y: py + CATCH - 3 };
      strand(g, s, t, cam, here ? c.u : .5, here ? dent : null);
    }
    for (const m of s.moths) { const y = m.y - cam; if (y > 40 && y < s.H + 30) mothBody(g, s, m, m.x, y); }
    // What a landing on each thread would gather.
    for (const t of s.threads) {
      const n = s.moths.reduce((sum, m) => sum + (m.on === t.id ? (m.gold ? 3 : 1) : 0), 0); if (n < 2) continue;
      const q = along(t, .5), y = q.y - cam - 22; g.font = "900 " + (13 + Math.min(12, n * 2)) + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 4; g.strokeStyle = "#160b2acc"; g.strokeText("×" + n, q.x, y); g.fillStyle = "#ffe27a"; g.fillText("×" + n, q.x, y);
    }
    // The thread being spun: where it will hang, what it will take, and how hard it will throw.
    if (s.pen && s.pen.len > 8) {
      const t = { ax: s.pen.ax, ay: s.pen.ay, bx: s.pen.bx, by: s.pen.by, len: s.pen.len, sag: sagOf(s.pen.len) }, color = hueOf(t.len), ok = t.len >= SHORTEST;
      const pts = []; for (let i = 0; i <= 14; i++) { const q = along(t, i / 14); pts.push({ x: q.x, y: q.y - cam }); }
      g.setLineDash([7, 6]); line(g, pts, ok ? color : "#ffffff55", 3); g.setLineDash([]); disc(g, pts[0].x, pts[0].y, 5, "#fff"); ring(g, pts[14].x, pts[14].y, 9, color, 2);
      if (ok) {
        for (const m of s.moths) if (!m.on && nearest(t, m.x, m.y).d < STICK + (m.gold ? 4 : 0)) ring(g, m.x, m.y - cam, 14 + Math.sin(s.real * 12) * 2, "#ffe27a", 2.5);
        // How high it will throw, as a little fountain over its middle.
        const q = along(t, .5), h = (bounce(t.len) - .4) * 100; let nx = t.by - t.ay, ny = t.ax - t.bx; if (ny > 0) { nx = -nx; ny = -ny; } const k = Math.hypot(nx, ny) || 1; nx /= k; ny /= k;
        for (let i = 1; i * 13 < h; i++) { g.globalAlpha = 1 - i * 13 / h * .7; disc(g, q.x + nx * i * 13, q.y - cam + ny * i * 13, 3.4 - i * .3, color); } g.globalAlpha = 1;
      }
    }
    glow(g, p.x, py, 58, "#d9c4ff", .6);
    let near = null; for (const m of s.moths) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (!near || d < near.d) near = { d, x: m.x - p.x, y: m.y - p.y }; }
    const squash = c ? Math.sin(Math.min(1, c.t / c.dur) * Math.PI) : 0;
    spiderBody(g, s, p.x, py, p.vx, p.vy, squash, py > s.H - 190 ? { x: 0, y: -100 } : near ?? { x: 0, y: 1 });
    // Too low: the dark below reaches up.
    const danger = clamp((py - (s.H - 240)) / 200, 0, 1);
    if (danger > 0) { const f = g.createLinearGradient(0, s.H - 130, 0, s.H); f.addColorStop(0, "rgba(255,40,90,0)"); f.addColorStop(1, "rgba(255,40,90," + (danger * .6) + ")"); g.fillStyle = f; g.fillRect(-20, s.H - 130, 440, 160); }
    if (py < 40) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(p.x, 98); g.lineTo(p.x - 8, 110); g.lineTo(p.x + 8, 110); g.fill(); }
    if (s.glory > 0) glow(g, 200, 400, 430, "#ffe9a0", s.glory * .13);
  },
  fx: {
    pin(k, e) { k.sound("string", e.note, .25); k.ring(e.x, e.y, 18, hueOf(e.len), 2, .25); k.buzz(5); },
    stick(k, e) { k.sound("pluck", 7 + Math.min(7, e.n), .07); k.ring(e.x, e.y, 18, "#ffe9a0", 2, .3); },
    land(k, e) { k.sound("tick", .05); k.buzz(8); },
    bounce(k, e) { k.sound("string", e.note, clamp(1.2 - e.len / 300, .25, 1)); if (e.len > 200) k.sound("thud", .08); k.burst(e.x, e.y, hueOf(e.len), { n: 9, speed: 170, size: 3.5 }); k.ring(e.x, e.y, 26 + (330 - e.len) * .08, hueOf(e.len), 3, .3); k.buzz(10); },
    harvest(k, e) {
      for (let i = 0; i < Math.min(6, e.from.length); i++) { const q = e.from[i]; k.burst(q.x, q.y, "#fff1b0", { n: 8, speed: 180, size: 4 }); k.ring(q.x, q.y, 28, "#ffe9a0", 3); }
      k.say(e.x, e.y - 34, "+" + e.gain, e.n > 2 ? "#ffe27a" : "#ffffff", 18 + Math.min(30, e.n * 5));
      k.sound("chord", [5, 7, 9, 12, 14, 17].slice(0, Math.min(6, e.n + 1)), .09, .06); k.buzz(14);
      if (e.n >= 3) { k.shake(3 + e.n * 1.6); k.flash("#ffe9a0", .06 + .03 * Math.min(6, e.n)); k.ring(e.x, e.y, 60 + e.n * 30, "#ffe27a", 7, .6); k.burst(e.x, e.y, "#fff3a0", { n: e.n * 12, speed: 260 + e.n * 45, size: 5, life: .8 }); k.buzz(20, 40, 30); }
      if (e.n >= 5) k.say(200, 240, "A FEAST", "#fff6c8", 40);
    },
    snap(k, e) { k.sound("snap", .2); for (let i = 0; i <= 6; i++) k.burst(mix(e.ax, e.bx, i / 6), mix(e.ay, e.by, i / 6), "#e8f4ff", { n: 2, speed: 60, size: 2.6, pull: 420 }); },
    nibble(k, e) { k.sound("pluck", 12, .08); k.burst(e.x, e.y, "#cfe6ff", { n: 7, speed: 120, size: 3 }); k.say(e.x, e.y - 14, "+5", "#cfe6ff", 13); },
    wall(k, e) { k.sound("tick", .07); k.burst(e.x, e.y, "#8fa0c8", { n: 4, speed: 90, size: 3, pull: 300 }); },
    dry(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 30, "Out of silk", "#ffb3c8", 17); },
    fall(k, e) { k.sound("bad"); k.shake(13); k.flash("#ff2f6a", .34); k.burst(e.x, e.y, "#ff6a9a", { n: 24, speed: 300, size: 5, dir: -Math.PI / 2, wide: 2.4 }); k.say(200, 420, "Caught by a hair", "#ffd0e0", 24); k.buzz(80); },
    place(k, e) { k.sound("chord", [0, 4, 7, 9, 12], .09, .12); k.say(200, 300, e.name, "#ffffff", 27); k.say(200, 332, "+50", "#ffe27a", 18); },
  },
  // Spin under the spider, through some moths, anywhere at all, or wait.
  moves(s, input, r) {
    const cam = s.cam.y, p = s.spider, list = [], most = Math.min(LONGEST, s.silk);
    const spin = (x, y, len, tilt) => { const dx = Math.cos(tilt) * len / 2, dy = Math.sin(tilt) * len / 2, flip = r() < .5 ? 1 : -1, cx = clamp(x, WALL + dx, 400 - WALL - dx), cy = clamp(y, 96, 752); return { path: [[0, cx - dx * flip, cy - dy * flip], [.12, cx + dx * flip, cy + dy * flip]], lift: true }; };
    // Where the spider will be a moment from now.
    const sx = p.x + p.vx * .3, sy = p.y - cam + p.vy * .3 + GRAV * .045;
    for (let i = 0; i < 18; i++) list.push(spin(sx + r.in(-34, 34), sy + r.in(24, 190), Math.min(most, r.pick([55, 80, 120, 180, 260])), r.pick([-.5, -.22, 0, .22, .5])));
    const moths = s.moths.filter(m => !m.on && m.y - cam > 110 && m.y - cam < s.H - 20);
    for (let i = 0; i < 10 && moths.length; i++) { const a = r.pick(moths), b = r.pick(moths), d = Math.hypot(b.x - a.x, b.y - a.y); list.push(spin((a.x + b.x) / 2, (a.y + b.y) / 2 - cam, Math.min(most, clamp(d + 36, 60, 300)), d > 8 && d < 260 ? Math.atan((b.y - a.y) / (b.x - a.x || 1)) : 0)); }
    for (const time of [.1, .18, .25, .35, .45, .55, .7, .85]) list.push({ path: [[time, null, null]], lift: true });
    return list;
  },
  worth: s => s.hearts * 90 + (s.silk / SPOOL) * 14 + s.moths.reduce((sum, m) => sum + (m.on ? 4 : 0), 0) + (s.H - (s.spider.y - s.cam.y)) * .05,
  tricks: {
    // A net along the bottom, spun again and again without looking.
    "floor at the bottom": (s, m) => { const k = m.n % 130, q = Math.min(1, k / 14); return { down: k < 16, x: 40 + 320 * q, y: 650 }; },
    "floor in the middle": (s, m) => { const k = m.n % 110, q = Math.min(1, k / 14); return { down: k < 16, x: 50 + 300 * q, y: 520 }; },
    "short floors": (s, m) => { const k = m.n % 50, n = Math.floor(m.n / 50) % 4, q = Math.min(1, k / 14); return { down: k < 16, x: 40 + n * 84 + 70 * q, y: 560 }; },
    "crossed floors": (s, m) => { const k = m.n % 90, d = Math.floor(m.n / 90) % 2, q = Math.min(1, k / 14); return { down: k < 16, x: d ? 360 - 220 * q : 40 + 220 * q, y: 520 + 90 * q }; },
    // Looks only at where the spider is, never at a moth.
    "always just under it": (s, m) => { const k = m.n % 60; if (!k) { m.x = s.spider.x; m.y = s.spider.y - s.cam.y + 80; } const q = Math.min(1, k / 12); return { down: k < 14, x: m.x - 40 + 80 * q, y: m.y }; },
  },
};
