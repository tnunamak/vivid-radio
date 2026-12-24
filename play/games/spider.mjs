// A small spider is falling down a well that has no bottom, and you string the threads it
// lands on. A short thread is tight: it flings high and sings high. A long one sags, soft and
// low, but it combs more moths out of the air, and a landing gathers all that stuck to it.
// Something dark climbs the well behind it, faster and faster. Only a harvest drives it down.
import { STEP, TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, eyes } from "../kit/ink.mjs";

const SPOOL = 620, LONGEST = 330, SHORTEST = 34, LEAST = 104, WALL = 30, GRAV = 470, TOPSPEED = 430, CATCH = 18, STICK = 15;
// Where the two ends of one thread cross another, the old one is strummed.
const side = (ax, ay, bx, by, x, y) => Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
const crosses = (a, b) => side(a.ax, a.ay, a.bx, a.by, b.ax, b.ay) * side(a.ax, a.ay, a.bx, a.by, b.bx, b.by) < 0 && side(b.ax, b.ay, b.bx, b.by, a.ax, a.ay) * side(b.ax, b.ay, b.bx, b.by, a.bx, a.by) < 0;
const bounce = len => clamp(1.2 - len / 500, .52, 1.12);
const sagOf = len => Math.min(34, len * len / 3000);
// The pitch of a thread is its length: short ones ring high.
const noteOf = len => clamp(Math.round(14 - (len - SHORTEST) / 22), 1, 14);
const hueOf = len => len < 120 ? "#ffd27a" : len < 175 ? "#ff9fdc" : len < 240 ? "#b7a0ff" : "#6fd4ff";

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
  let len = want * k;
  // A real drag never makes a stub: it opens out from its middle into silk worth seeing.
  if (len >= SHORTEST && len < LEAST && most > len) {
    const grow = Math.min(LEAST, most) / len, mx = ax + dx * k / 2, my = ay + dy * k / 2, hx = dx * k * grow / 2, hy = dy * k * grow / 2;
    len *= grow; ax = mx - hx; ay = my - hy; return { ax: tenth(ax), ay: tenth(ay), bx: tenth(mx + hx), by: tenth(my + hy), len, sag: sagOf(len) };
  }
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
function stick(s, t, m, u) { m.on = t.id; m.u = u; s.emit("stick", { x: m.x, y: m.y, n: s.moths.filter(q => q.on === t.id).length }); }

function launch(s) {
  const c = s.on, t = s.threads.find(q => q.id === c.id), p = s.spider; s.on = null;
  if (!t) return;
  const e = bounce(t.len), tight = clamp((e - .52) / .6, 0, 1);
  // The upward face of the thread.
  let nx = c.ty, ny = -c.tx; if (ny > 0) { nx = -nx; ny = -ny; }
  const out = Math.max(210 + 240 * tight, c.into * e), slide = c.slide * .82;
  p.vx = clamp(nx * out + c.tx * slide, -330, 330); p.vy = Math.min(ny * out + c.ty * slide, -90);
  p.x = c.x + nx * (CATCH + 1); p.y = c.y + ny * (CATCH + 1);
  p.safe = .1; t.left--; t.hum = 0; t.amp = 14 + t.len * .09; t.at = c.u;
  const caught = s.moths.filter(m => m.on === t.id), n = caught.reduce((sum, m) => sum + (m.gold ? 3 : 1), 0);
  s.emit("bounce", { x: c.x, y: c.y, len: t.len, note: noteOf(t.len), n });
  if (n) {
    const gain = 10 * n * n; s.score += gain; s.moths = s.moths.filter(m => m.on !== t.id); s.silk = Math.min(SPOOL, s.silk + n * s.k.back);
    s.best = Math.max(s.best, n); s.last = s.t; s.note = n > 1 ? "×" + n : "";
    // The harvest is the only thing the dark is afraid of, and it fears a big one far more.
    s.dark = Math.max(0, s.dark - s.k.push * n ** 1.45);
    if (n >= 3) { s.stop = .05 + .025 * Math.min(6, n); s.glory = 1; }
    if (n >= 4) s.slow = .55;
    if (n >= 2) s.blaze = { at: s.real, n, x: c.x, y: c.y, line: [t.ax, t.ay, t.bx, t.by].map(tenth), moths: caught.slice(0, 9).map(m => [tenth(m.x), tenth(m.y)]) };
    s.emit("harvest", { n, gain, x: c.x, y: c.y, len: t.len, from: caught.map(m => ({ x: m.x, y: m.y })) });
  }
  if (t.left <= 0) { s.threads = s.threads.filter(q => q !== t); s.emit("snap", { x: (t.ax + t.bx) / 2, y: (t.ay + t.by) / 2, ax: t.ax, ay: t.ay, bx: t.bx, by: t.by }); }
}

/* What follows only draws. */

// The well changes as it deepens. Each place has its own dark and its own light.
const PLACES = [
  { name: "The Old Well", dark: ["#10224a", "#0c1636", "#0d0a24"], stone: "#1e2850", edge: "#4a5c96", light: "#8dffb4" },
  { name: "The Glow Gardens", dark: ["#061e27", "#041220", "#070716"], stone: "#0c2830", edge: "#21595c", light: "#5cffd9" },
  { name: "The Crystal Throat", dark: ["#1d0b32", "#10061f", "#070314"], stone: "#241540", edge: "#5d3a8c", light: "#ff8ae6" },
  { name: "The Root Cellars", dark: ["#241110", "#15090f", "#0a050b"], stone: "#321b1e", edge: "#6b4032", light: "#ffb65c" },
  { name: "The Under Sky", dark: ["#03030f", "#08061f", "#170a38"], stone: "#121033", edge: "#3c43a0", light: "#bcd4ff" },
];
const EVERY = 1800, placeAt = depth => Math.floor(depth / EVERY) % PLACES.length;
const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const oval = (g, x, y, rx, ry, a, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
// Scenery is painted once and stamped, so a frame pays for it only once.
const stamps = new Map();
function stamp(key, w, h, paint, fine = 2) {
  let c = stamps.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w * fine; c.height = h * fine; const g = c.getContext("2d"); g.scale(fine, fine); g.lineCap = g.lineJoin = "round"; paint(g); stamps.set(key, c); }
  return c;
}

// The dark of a place, with the moonlight that falls down the middle of it.
const backdrop = pl => stamp("back" + pl, 440, 800, g => {
  const f = g.createLinearGradient(0, 20, 0, 780); PLACES[pl].dark.forEach((c, i) => f.addColorStop(i / 2, c)); g.fillStyle = f; g.fillRect(0, 0, 440, 800);
  g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(220 + i * 9, 80); g.lineTo(220 + i * 70 - 22, 800); g.lineTo(220 + i * 70 + 22, 800); g.closePath(); } g.fillStyle = "rgba(190,215,255,.018)"; g.fill();
}, 1);
// Something enormous sleeps in the wall, and opens its eyes as you go by.
function giant(g, s, cam, spiderY) {
  const gap = 1500, k = Math.floor((cam * .45 + 1000) / gap);
  for (let i = k - 1; i <= k + 1; i++) {
    const y = i * gap - cam * .45 - 150; if (i < 1 || y < -260 || y > 1000) continue;
    const left = i % 2 ? 1 : -1, x = 200 - left * 62, open = clamp(1 - Math.abs(y - 360) / 250, 0, 1), place = PLACES[placeAt(cam)];
    g.globalAlpha = .7; oval(g, x, y, 140, 122, left * .1, place.stone); for (const d of [-1, 1]) { oval(g, x + d * 100, y - 100, 24, 62, d * .7, place.stone); oval(g, x + d * 52, y - 62, 40, 8, d * .3, place.edge); } oval(g, x, y + 30, 16, 11, 0, place.edge);
    g.globalAlpha = .12; g.beginPath(); for (let q = 0; q < 9; q++) { const r = 60 + q * 12; g.moveTo(x + r * .89, y + 20 + r * .45); g.arc(x, y + 20, r, Math.PI * .15, Math.PI * .85); } g.strokeStyle = place.edge; g.lineWidth = 3; g.stroke();
    g.globalAlpha = 1;
    for (const d of [-1, 1]) {
      const ex = x + d * 50, ey = y - 22;
      if (open < .08) { g.beginPath(); g.arc(ex, ey - 8, 26, .2 * Math.PI, .8 * Math.PI); g.strokeStyle = place.edge; g.lineWidth = 4; g.stroke(); continue; }
      oval(g, ex, ey, 27, 27 * open, 0, "#776546");
      const lx = clamp((s.spider.x - ex) / 14, -10, 10), ly = clamp((spiderY - ey) / 22, -10, 10) * open; oval(g, ex + lx, ey + ly, 7, 19 * open, 0, "#100818"); disc(g, ex + lx - 3, ey + ly - 7 * open, 2.4, "#c9c0d8");
    }
  }
}
function paintPlant(g, pl, side, v) {
  const p = PLACES[pl], x = side ? 130 : 0, d = side ? -1 : 1, y = 60, h = v ? .85 : .35, len = 30 + h * 60;
  if (pl === 0) { g.beginPath(); g.moveTo(x - d * 8, y); g.quadraticCurveTo(x + d * len, y + 8, x + d * len * .7, y + len * .9); g.strokeStyle = "#163f36"; g.lineWidth = 4; g.stroke(); for (let q = 1; q < 5; q++) oval(g, x + d * len * (q / 6) * 1.2, y + q * q * len * .045, 9, 4.5, d * q, "#215f45"); }
  else if (pl === 1) { for (let q = 0; q < 3; q++) { const cx = x + d * (10 + q * 17), cy = y + q * 13, r = 15 - q * 3; glow(g, cx, cy, r * 3, p.light, .25); g.fillStyle = "#8fbfb0"; g.fillRect(cx - 2, cy, 4, r); g.beginPath(); g.ellipse(cx, cy, r * 1.3, r, 0, Math.PI, TAU); g.fillStyle = q % 2 ? "#268a7d" : "#574eaa"; g.fill(); } }
  else if (pl === 2) { glow(g, x + d * 20, y, len * .7, p.light, .2); for (let q = -2; q <= 2; q++) { const a = (side ? Math.PI : 0) + q * .42 * d, l = len * (1 - Math.abs(q) * .2); g.beginPath(); g.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.lineTo(x + Math.cos(a + .35) * l * .35, y + Math.sin(a + .35) * l * .35); g.lineTo(x, y); g.lineTo(x + Math.cos(a - .35) * l * .35, y + Math.sin(a - .35) * l * .35); g.closePath(); g.fillStyle = q % 2 ? "#7a52a8" : "#93508a"; g.fill(); } }
  else if (pl === 3) { g.beginPath(); g.moveTo(x - d * 8, y); g.bezierCurveTo(x + d * len, y - 20, x + d * len * .5, y + len * .5, x + d * len, y + len * .4); g.strokeStyle = "#54332a"; g.lineWidth = 7; g.stroke(); const lx = x + d * len, ly = y + len * .4 + 14; line(g, [{ x: lx, y: ly - 14 }, { x: lx, y: ly }], "#54332a", 2); glow(g, lx, ly, 26, "#ffb65c", .55); oval(g, lx, ly, 5, 7, 0, "#c99a5c"); }
  else { for (let q = 0; q < 4; q++) { const sx = x + d * (8 + hash(v * 9 + q * 7) * 70), sy = 20 + q * 30; glow(g, sx, sy, 12, "#bcd4ff", .5); disc(g, sx, sy, 1.6, "#c8d4f0"); } }
}
function scenery(g, cam, depth, rate, size, alpha) {
  const step = 170 * size, first = Math.floor(cam * rate / step) - 1, pl = placeAt(depth);
  g.globalAlpha = alpha;
  for (let i = first; i < first + 8 / size + 2; i++) for (const side of [0, 1]) {
    const h = hash(i * 2 + side + rate * 31), y = i * step - cam * rate + h * 80, v = h < .5 ? 0 : 1;
    if (hash(i * 5 + side * 3 + rate * 9) < .35 || y < -90 || y > 820) continue;
    const x = side ? 400 - WALL * size - 130 * size : WALL * size;
    g.drawImage(stamp("plant" + pl + side + v, 130, 180, c => paintPlant(c, pl, side, v)), x, y - 60 * size, 130 * size, 180 * size);
  }
  g.globalAlpha = 1;
}
// Round windows in the far wall, each on to somewhere that cannot be down here. They are
// far away and dim: a place to wonder about, never the thing to look at.
const R = 100, SKIES = [["#1d1842", "#54324f", "#77543f"], ["#04222f", "#0a3c42", "#03161f"], ["#050819", "#0e1c39", "#2c4558"], ["#0b0418", "#1f0d36", "#0d051f"]];
function paintWindow(g, kind, pl) {
  const x = 120, y = 120, r = R;
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  const f = g.createLinearGradient(x, y - r, x, y + r); SKIES[kind].forEach((q, n) => f.addColorStop(n / 2, q)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
  if (kind === 0) { glow(g, x + 14, y + 14, 70, "#b8744a", .6); disc(g, x + 14, y + 14, 24, "#a98a68"); for (const [ix, iy, w] of [[-54, -28, 40], [42, 22, 34], [-22, 56, 24]]) { g.beginPath(); g.moveTo(x + ix - w, y + iy); g.lineTo(x + ix + w, y + iy); g.lineTo(x + ix + w * .2, y + iy + w * .9); g.lineTo(x + ix - w * .3, y + iy + w * .6); g.closePath(); g.fillStyle = "#26153a"; g.fill(); oval(g, x + ix, y + iy, w, 5, 0, "#35584a"); disc(g, x + ix - 8, y + iy - 11, 9, "#1c4436"); g.fillStyle = "#7f9ab055"; g.fillRect(x + ix + 12, y + iy, 3, 52); } }
  else if (kind === 1) { for (let n = 0; n < 14; n++) ring(g, x - r + hash(n) * r * 2, y - r + hash(n + 20) * r * 2, 1.5 + n % 3, "#8fd8d044", 1); for (let n = 0; n < 7; n++) { g.beginPath(); g.moveTo(x - 90 + n * 30, y + r); g.quadraticCurveTo(x - 100 + n * 30 + 20 * (n % 2), y + 50, x - 84 + n * 30, y + 30 + hash(n) * 30); g.strokeStyle = "#0d4a3c"; g.lineWidth = 6; g.stroke(); } }
  else if (kind === 2) { for (let n = 0; n < 3; n++) { g.beginPath(); for (let q = 0; q <= 8; q++) { const ax = x - r + q * r / 4, ay = y - r * .45 + n * 14 + Math.sin(q * .9 + n) * 12; g[q ? "lineTo" : "moveTo"](ax, ay); } g.strokeStyle = ["#2a8a66", "#2a6c8a", "#62468a"][n]; g.lineWidth = 9; g.stroke(); } for (const [mx, w, h, q] of [[-40, 66, 66, "#1d2c4c"], [42, 76, 92, "#28395c"]]) { g.beginPath(); g.moveTo(x + mx - w, y + r); g.lineTo(x + mx, y + r - h - 26); g.lineTo(x + mx + w, y + r); g.fillStyle = q; g.fill(); g.beginPath(); g.moveTo(x + mx - 20, y + r - h - 1); g.lineTo(x + mx, y + r - h - 26); g.lineTo(x + mx + 20, y + r - h - 1); g.fillStyle = "#7d8aa8"; g.fill(); } }
  else { for (let n = 0; n < 34; n++) disc(g, x - r + hash(n) * r * 2, y - r + hash(n + 50) * r * 2, hash(n + 9) * 1.3 + .3, "#9aa0c0"); disc(g, x, y, r * .4, "#6e3e68"); oval(g, x - 10, y - 11, r * .26, r * .11, -.4, "#90607f"); g.beginPath(); g.ellipse(x, y, r * .82, r * .2, -.35, 0, TAU); g.strokeStyle = "#9a8660"; g.lineWidth = 6; g.stroke(); }
  // Deep in the wall: the edges of the view fall into shadow.
  const v = g.createRadialGradient(x, y, r * .45, x, y, r); v.addColorStop(0, "rgba(5,4,18,0)"); v.addColorStop(1, "rgba(5,4,18,.75)"); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  ring(g, x, y, r + 6, "#070a1ecc", 12); for (let n = 0; n < 18; n++) { const a = n / 18 * TAU; oval(g, x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9), 10, 14, a, PLACES[pl].stone); } ring(g, x, y, r + 1, "#8d9ad033", 2);
  for (let n = 0; n < 5; n++) { const a = -2.6 + n * .5; oval(g, x + Math.cos(a) * (r + 11), y + Math.sin(a) * (r + 11) + 3, 10, 5.5, a, "#1f5a40"); }
}
// What lives in a window moves slowly behind its glass.
function life(g, t, kind, x, y, r) {
  if (kind === 0) { const ix = x + Math.sin(t * .23) * r * .5, iy = y - r * .5 + Math.sin(t * .9) * 3; oval(g, ix, iy, 16, 3, 0, "#3f6650"); g.beginPath(); g.moveTo(ix - 13, iy); g.lineTo(ix + 13, iy); g.lineTo(ix, iy + 14); g.fillStyle = "#291640"; g.fill(); }
  else if (kind === 1) { const wx = x + Math.sin(t * .19) * r * .4, wy = y + Math.sin(t * .8) * 6, d = Math.cos(t * .19) > 0 ? 1 : -1; oval(g, wx, wy, 34, 14, .05, "#3d7286"); oval(g, wx + d * 4, wy + 6, 26, 6, 0, "#5e8c98"); g.beginPath(); g.moveTo(wx - d * 28, wy); g.lineTo(wx - d * 50, wy - 13 + Math.sin(t * 3) * 5); g.lineTo(wx - d * 46, wy + 9 + Math.sin(t * 3) * 5); g.fillStyle = "#3d7286"; g.fill(); disc(g, wx + d * 21, wy - 2, 2, "#021018"); }
  else if (kind === 2) { const a = (t * .12) % 1; line(g, [{ x: x - r * .6 + a * r, y: y - r * .7 + a * r * .3 }, { x: x - r * .5 + a * r, y: y - r * .67 + a * r * .3 }], "#8fa0c8", 1.5); }
  else { const a = t * .5; disc(g, x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .35, 5, "#66789c"); }
}
function windows(g, s, cam, flare) {
  const gap = 560, first = Math.floor((cam * .5 - 200) / gap), pl = placeAt(cam);
  for (let i = first; i <= first + 2; i++) {
    const y = i * gap + 520 - cam * .5, x = 200 + (i % 2 ? -1 : 1) * (52 + hash(i + 3) * 46), r = 66 + hash(i + 8) * 22; if (i < 0 || y < -110 || y > 870) continue;
    const kind = ((i % 4) + 4) % 4, size = r * 2.4, c = stamp("window" + kind + pl, 240, 240, q => paintWindow(q, kind, pl), 1);
    g.drawImage(c, x - size / 2, y - size / 2, size, size); life(g, s.real, kind, x, y, r);
    // A great harvest wakes the far places for a moment.
    if (flare > 0) { g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = flare; g.drawImage(c, x - size / 2, y - size / 2, size, size); g.restore(); }
  }
}
const COURSES = 14;
function paintWall(g, pl, side) {
  const p = PLACES[pl];
  for (let i = -1; i <= COURSES; i++) {
    const k = (i + COURSES) % COURSES, y = i * 46, w = WALL - 4 + hash(k * 2 + side) * 13, x = side ? 60 - w : -18, h = 40 + hash(k * 3 + side) * 10;
    g.beginPath(); g.roundRect(x, y, w + 18, h, 17); g.fillStyle = p.stone; g.fill();
    g.beginPath(); g.moveTo(side ? x + 3 : x + w + 15, y + 12); g.quadraticCurveTo(side ? x - 1 : x + w + 19, y + h / 2, side ? x + 6 : x + w + 12, y + h - 9); g.strokeStyle = p.edge; g.lineWidth = 2.5; g.stroke();
    if (hash(k * 7 + side) < .34) { const mx = side ? 60 - w + 8 : w - 8; oval(g, mx, y + 3, 13, 5, 0, "#1f5c42"); oval(g, mx + 4, y + 7, 5, 6, 0, "#1f5c42"); disc(g, mx - 4, y + 1, 1.8, p.light); }
  }
}
function walls(g, cam, depth) {
  const pl = placeAt(depth), tall = COURSES * 46, top = -((cam % tall + tall) % tall);
  for (const side of [0, 1]) { const c = stamp("wall" + pl + side, 60, tall, q => paintWall(q, pl, side)); for (let y = top; y < 780; y += tall) g.drawImage(c, side ? 340 : 0, y, 60, tall); }
}
function spiderBody(g, s, x, y, vx, vy, squash, look) {
  const size = 1.7;
  const fall = clamp(vy / 300, -1, 1), kick = Math.sin(s.real * (vy > 0 ? 17 : 8));
  g.save(); g.translate(x, y); g.rotate(clamp(vx / 700, -.4, .4)); g.scale(size * (1 + squash * .35), size * (1 - squash * .3));
  g.lineCap = g.lineJoin = "round";
  for (const [c, w] of [["#fff1fb", 5], ["#5a2c74", 2.6]]) {
    g.beginPath();
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
      const spread = i - 1.5, kx = d * (17 + (1.5 - Math.abs(spread)) * 4), ky = spread * 7 - 4 - fall * 7 + kick * (i % 2 ? 1.6 : -1.6), fx = d * (23 + Math.abs(spread) * 1.5 - squash * 2), fy = spread * 10 + 6 - fall * 13 + squash * 8;
      g.moveTo(d * 7, spread * 3); g.quadraticCurveTo(kx, ky, fx, fy);
    }
    g.strokeStyle = c; g.lineWidth = w; g.stroke();
  }
  disc(g, 0, 0, 15.2, "#fff1fb"); disc(g, 0, 0, 13.4, "#7b3a94"); oval(g, -4, -8, 5.5, 3, -.5, "#d69ae8");
  eyes(g, 0, 0, 17, look.x, look.y, { shut: squash > .6, gap: .34 });
  for (const d of [-1, 1]) oval(g, d * 9, 6, 2.8, 1.8, 0, "#ff8fb0");
  g.restore();
}
function mothBody(g, s, m, x, y) {
  const stuck = m.on !== 0, beat = Math.sin(s.real * (stuck ? 30 : 17) + m.seed), c = m.gold ? "#ffc53d" : stuck ? "#ffe9a0" : "#cfd8ff", k = m.gold ? 1.75 : stuck ? 1.45 : 1.3;
  glow(g, x, y, (stuck ? 15 : 17) * k, m.gold ? "#ffb627" : stuck ? "#ffd970" : "#7fa4ff", m.gold ? .75 : stuck ? .35 : .4);
  g.fillStyle = c; g.beginPath();
  for (const d of [-1, 1]) { const w = d * (.35 + Math.abs(beat) * .65) * k; g.moveTo(x + w * 13, y - 3 * k); g.ellipse(x + w * 6, y - 3 * k, Math.abs(w) * 7.5, 5 * k, d * -.5, 0, TAU); g.moveTo(x + w * 9, y + 4 * k); g.ellipse(x + w * 4.5, y + 4 * k, Math.abs(w) * 5, 3.6 * k, d * .5, 0, TAU); }
  g.fill();
  oval(g, x, y, 2.2 * k, 6 * k, 0, "#4b3b66"); disc(g, x, y - 6 * k, 2.4 * k, "#4b3b66");
}
// The shape of a thread now: bent to a V under the spider, or singing.
function shape(s, t, cam, at, dent) {
  const amp = t.amp * Math.exp(-2.3 * t.hum), w = 70 - Math.min(48, t.len / 6), pts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    if (dent) { const before = u <= at, f = before ? u / (at || 1) : (u - at) / (1 - at || 1), a = before ? { x: t.ax, y: t.ay - cam } : dent, b = before ? dent : { x: t.bx, y: t.by - cam }; pts.push({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) + Math.sin(f * Math.PI) * 4 }); continue; }
    const p = along(t, u), bow = Math.sin(u * Math.PI);
    pts.push({ x: p.x, y: p.y - cam + amp * (bow * Math.sin(t.hum * w) + .3 * Math.sin(u * TAU) * Math.sin(t.hum * w * 2)) });
  }
  return { pts, amp: dent ? 0 : amp };
}
function strand(g, s, t, cam, at, dent, load) {
  const { pts, amp } = shape(s, t, cam, at, dent), color = hueOf(t.len);
  // The blur a plucked string leaves: everywhere it has just been.
  if (amp > 1.5) {
    g.beginPath(); for (let i = 0; i <= 24; i++) { const p = along(t, i / 24), y = p.y - cam - amp * Math.sin(i / 24 * Math.PI); g[i ? "lineTo" : "moveTo"](p.x, y); } for (let i = 24; i >= 0; i--) { const p = along(t, i / 24); g.lineTo(p.x, p.y - cam + amp * Math.sin(i / 24 * Math.PI)); } g.closePath(); g.fillStyle = color + "2e"; g.fill(); g.strokeStyle = color + "77"; g.lineWidth = 1.5; g.stroke();
  }
  const hot = dent ? 1 : Math.min(1, amp / 20);
  line(g, pts, color + "26", 18 + load + hot * 8); line(g, pts, color + "66", 10);
  line(g, pts, color, dent ? 7 : 5.5); line(g, pts, "#ffffff", dent ? 3.2 : 2);
  // A glint slides along silk at rest, and a struck one throws light both ways from the blow.
  const glint = (p, r) => { glow(g, p.x, p.y, r * 2.6, "#ffffff", .8); line(g, [{ x: p.x - r, y: p.y }, { x: p.x + r, y: p.y }], "#ffffff", 1.4); line(g, [{ x: p.x, y: p.y - r }, { x: p.x, y: p.y + r }], "#ffffff", 1.4); };
  const slide = (s.real * .55 + t.id * .37) % 1.7; if (slide < 1) glint(pts[Math.floor(slide * 24)], 7);
  if (!dent && t.hum < .45) for (const d of [-1, 1]) { const u = t.at + d * t.hum / .45; if (u >= 0 && u <= 1) glint(pts[Math.floor(u * 24)], 10); }
  // Silk has a knot at each end, and a bead for every landing it has left.
  for (const p of [pts[0], pts[24]]) { glow(g, p.x, p.y, 17, color, .8); disc(g, p.x, p.y, 5.5, "#fff"); ring(g, p.x, p.y, 8, color, 2); }
  for (let i = 0; i < t.left; i++) { const p = pts[3 + i * 2]; disc(g, p.x, p.y, 4, "#fff"); disc(g, p.x, p.y, 2.2, color); }
}
// The harvest: the whole well goes dark for the thread that did it, which rings like a
// struck harp, and every moth on it goes up as a star to the moon.
function blaze(g, s, cam) {
  const b = s.blaze; if (!b) return; const age = s.real - b.at, long = 1.5; if (age > long) return;
  const great = clamp((b.n - 1) / 4, .25, 1), fade = 1 - age / long, [ax, ay, bx, by] = b.line, y0 = ay - cam, y1 = by - cam, mx = (ax + bx) / 2, my = (y0 + y1) / 2;
  if (b.n >= 3) { g.fillStyle = "rgba(6,2,20," + (.55 * great * Math.min(1, age * 9) * fade) + ")"; g.fillRect(-20, -20, 440, 800); }
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  // Strings of light standing on the thread, a harp as wide as what was caught.
  if (b.n >= 3) {
    g.beginPath(); const many = 5 + b.n * 2;
    for (let i = 0; i <= many; i++) { const u = i / many, x = mix(ax, bx, u), y = mix(y0, y1, u), h = (140 + 420 * great) * Math.min(1, age * 5) * (.45 + .55 * Math.sin(u * Math.PI)) * (.7 + .3 * hash(i + b.n)), sway = Math.sin(age * 34 + i * 1.7) * 9 * fade * fade; g.moveTo(x, y); g.quadraticCurveTo(x + sway, y - h / 2, x, y - h); }
    g.strokeStyle = "#ffd96a"; g.globalAlpha = .1 * fade; g.lineWidth = 14; g.stroke(); g.globalAlpha = .7 * fade * fade; g.lineWidth = 2; g.stroke();
    // Rings of sound leave the thread.
    for (let n = 0; n < Math.min(4, b.n - 1); n++) { const q = age * 1.5 - n * .14; if (q <= 0 || q >= 1) continue; const e = 1 - (1 - q) ** 3, half = Math.hypot(bx - ax, y1 - y0) / 2; g.beginPath(); g.ellipse(mx, my, half + e * (120 + b.n * 40), 8 + e * (90 + b.n * 34), Math.atan2(y1 - y0, bx - ax), 0, TAU); g.strokeStyle = n % 2 ? "#ff9ae0" : "#ffe9a0"; g.globalAlpha = (1 - q) * .8; g.lineWidth = 2 + 10 * (1 - q) * great; g.stroke(); }
  }
  // The thread itself, white hot and swinging.
  const amp = (16 + 26 * great) * Math.exp(-3 * age) * Math.sin(age * 46), pts = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push({ x: mix(ax, bx, u), y: mix(y0, y1, u) + amp * Math.sin(u * Math.PI) }); }
  if (age < .8) { const a = 1 - age / .8; g.globalAlpha = a * .25; line(g, pts, "#ffc94d", 20 + 40 * great); g.globalAlpha = a * .7; line(g, pts, "#ffe9a0", 7 + 8 * great); g.globalAlpha = a; line(g, pts, "#ffffff", 3 + 2 * great); }
  g.globalAlpha = 1;
  // One after another the moths rise, on a long curve, to the moon.
  for (let i = 0; i < b.moths.length; i++) {
    const t = (age - i * .06) / .85; if (t <= 0 || t >= 1) continue; const [x, wy] = b.moths[i], y = wy - cam, side = i % 2 ? 1 : -1;
    const at = q => { const e = q * q, m = 1 - e; return { x: m * m * x + 2 * m * e * (x + side * (70 + i * 9)) + e * e * 200, y: m * m * y + 2 * m * e * (y - 40) + e * e * 96 }; };
    const head = at(t), r = (7 + 5 * great) * (1 - t * .4);
    line(g, [at(Math.max(0, t - .22)), at(Math.max(0, t - .1)), head], "#ffd96a88", r * .7);
    glow(g, head.x, head.y, r * 4, "#ffd96a", .9);
    g.beginPath(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4 + age * 6, d = q % 2 ? r * .4 : r * 1.5; g[q ? "lineTo" : "moveTo"](head.x + Math.cos(a) * d, head.y + Math.sin(a) * d); } g.closePath(); g.fillStyle = "#fff8dc"; g.fill();
  }
  if (age > .55) glow(g, 200, 96, 60 + 130 * great, "#ffe9a0", fade * great * 1.3);
  g.restore();
  if (b.n >= 3) {
    const pop = age < .12 ? .4 + age * 7 : age < .24 ? 1.24 - (age - .12) * 2 : 1, size = 34 + Math.min(7, b.n) * 9, x = clamp(mx, 90, 310), y = clamp(b.y - cam + 66, 190, s.H - 150);
    g.save(); g.translate(x, y); g.scale(pop, pop); g.globalAlpha = Math.min(1, fade * 3); g.font = "900 " + size + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 8; g.strokeStyle = "#3a1650"; g.strokeText("×" + b.n, 0, 0); g.fillStyle = "#ffe27a"; g.fillText("×" + b.n, 0, 0); g.restore();
  }
}
// The dark that climbs after the spider. Its lip is the one line that must never be missed.
function abyss(g, s, py, px) {
  const top = s.H - s.dark; if (s.dark < 4) return;
  const near = clamp(1 - (top - py) / 170, 0, 1), t = s.real, pts = [];
  for (let x = -20; x <= 420; x += 20) pts.push({ x, y: top + Math.sin(x * .031 + t * 2.2) * 7 + Math.sin(x * .083 - t * 3.1) * 4 - near * 26 * Math.exp(-(((x - px) / 46) ** 2)) });
  g.beginPath(); g.moveTo(-20, s.H + 30); for (const p of pts) g.lineTo(p.x, p.y); g.lineTo(420, s.H + 30); g.closePath(); g.fillStyle = "rgba(5,0,12,.95)"; g.fill();
  line(g, pts, "rgba(255,45,130," + (.18 + near * .2) + ")", 18 + near * 14); line(g, pts, "#ff4f96", 3 + near * 2);
  // It has eyes, more of them the higher it has come.
  for (let i = 0, many = Math.min(6, Math.floor(s.dark / 70)); i < many; i++) {
    const x = 50 + hash(i + 61) * 300 + Math.sin(t * .4 + i) * 12, y = top + 30 + hash(i + 71) * Math.max(10, s.dark - 60), open = Math.sin(t * 1.3 + i * 2.7) > -.92 ? 1 : .12;
    for (const d of [-1, 1]) { oval(g, x + d * 9, y, 5.5, 4 * open, d * .35, "#ff5c8a"); disc(g, x + d * 9 + clamp((px - x) / 80, -2, 2), y, 1.6 * open, "#1a0010"); }
  }
}

export default {
  id: "spider", name: "Spin Your Floor", how: "Drag to spin a thread. Land on it. Catch moths.", tip: "A fat harvest drives the dark back down. Let the moths gather before you land.", tint: "#3a2466",
  music: { root: -5, bpm: 88 }, bloom: .6, cover: .62, demo: 1, unseen: ["rand", "k"],
  tune: { sink: [30, 15, 70], back: [62, 20, 140], spin: [48, 20, 120], rise: [1, .3, 3], push: [28, 8, 60] },
  begin(s) {
    Object.assign(s, { spider: { x: 186, y: 250, vx: 0, vy: 0, safe: 0 }, threads: [], moths: [], on: null, pen: null, ids: 1, silk: SPOOL, depth: 0, far: 250, next: 640, gilt: 0, place: 0, glory: 0, best: 0, last: -9, dark: 0, slow: 0, blaze: null, hearts: 3, most: 3, meter: 1, heat: .2 });
    // A first thread is already there, with supper on it.
    s.threads.push({ id: s.ids++, ax: 112, ay: 438, bx: 286, by: 452, len: 175, sag: sagOf(175), left: 3, hum: 9, amp: 0, at: .5 });
    for (const u of [.28, .72]) { const p = along(s.threads[0], u); moth(s, p.x, p.y - 3); s.moths.at(-1).on = s.threads[0].id; s.moths.at(-1).u = u; }
    for (const [x, y] of [[250, 300], [284, 318], [110, 560], [146, 556], [182, 564]]) moth(s, x, y);
  },
  step(s, i, dt) {
    const p = s.spider, sink = s.k.sink * (1 + s.t / 40);
    s.slow = Math.max(0, s.slow - STEP); s.rate = s.slow > 0 ? .4 : 1;
    // Nothing comes for a new spider. After that the climb never stops quickening.
    if (s.t > 12) s.dark += s.k.rise * (3 + 1.8 * (s.t / 30) ** 2.6) * dt;
    s.cam.y += sink * dt; s.depth = s.cam.y; s.glory = Math.max(0, s.glory - dt * .9);
    s.silk = Math.min(SPOOL, s.silk + s.k.spin * dt);
    if (s.t - s.last > 2.5) s.note = "";
    while (s.cam.y + s.H + 60 > s.next) { company(s, s.next + 40); s.next += s.r.in(115, 175); }
    const place = Math.floor(s.depth / EVERY); if (place > s.place) { s.place = place; s.score += 50; s.emit("place", { name: PLACES[place % PLACES.length].name }); }

    // Spinning. The first knot stays where it was tied while the well slides past.
    if (i.pressed) s.pen = { ax: i.sx, ay: i.sy + s.cam.y };
    if (s.pen) {
      const t = thread(s, s.pen.ax, s.pen.ay, i.x, i.y + s.cam.y); s.pen.cx = t.ax; s.pen.cy = t.ay; s.pen.bx = t.bx; s.pen.by = t.by; s.pen.len = t.len;
      if (i.released) {
        const want = Math.hypot(i.x - s.pen.ax, i.y + s.cam.y - s.pen.ay);
        if (t.len >= SHORTEST) {
          s.silk -= t.len; Object.assign(t, { id: s.ids++, left: 3, hum: 0, amp: 4, at: .5 }); s.threads.push(t);
          if (s.threads.length > 3) { const old = s.threads.shift(); free(s, old); }
          const rung = s.threads.filter(q => q !== t && crosses(q, t));
          for (const q of rung) { q.hum = 0; q.amp = 8 + q.len * .05; }
          if (rung.length) s.emit("strum", { notes: rung.map(q => noteOf(q.len)), x: (t.ax + t.bx) / 2, y: (t.ay + t.by) / 2 });
          for (const m of s.moths) if (!m.on) { const n = nearest(t, m.x, m.y); if (n.d < STICK + (m.gold ? 4 : 0)) stick(s, t, m, n.u); }
          s.emit("pin", { x: t.bx, y: t.by, len: t.len, note: noteOf(t.len) });
        } else if (want >= SHORTEST) s.emit("dry", { x: i.x, y: i.y + s.cam.y });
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
      if (p.x < WALL + 14 && p.vx < 0 || p.x > 400 - WALL - 14 && p.vx > 0) { p.vx *= -.8; p.x = clamp(p.x, WALL + 14, 400 - WALL - 14); s.emit("wall", { x: p.x, y: p.y }); }
      if (p.y - s.cam.y < 132 && p.vy < 0) p.vy *= Math.exp(-14 * dt);
      if (p.safe <= 0) for (const t of s.threads) {
        const n = nearest(t, p.x, p.y); if (n.d >= CATCH) continue;
        let nx = n.ty, ny = -n.tx; if (ny > 0) { nx = -nx; ny = -ny; }
        const into = -(p.vx * nx + p.vy * ny); if (into <= 20) continue;
        s.on = { id: t.id, t: 0, dur: .07 + t.len / 1700, dip: 12 + t.len * .15, x: n.x, y: n.y, u: n.u, tx: n.tx, ty: n.ty, into, slide: p.vx * n.tx + p.vy * n.ty };
        s.emit("land", { x: n.x, y: n.y, len: t.len });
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
      if (!m.on && Math.hypot(m.x - p.x, m.y - p.y) < 20) { m.eaten = true; const n = m.gold ? 3 : 1; s.score += 5 * n; s.dark = Math.max(0, s.dark - 5 * n); s.silk = Math.min(SPOOL, s.silk + 14 * n); s.emit("nibble", { x: m.x, y: m.y }); }
    }
    const floor = s.H + 16 - s.dark;
    s.moths = s.moths.filter(m => !m.eaten && m.y > s.cam.y + 70 && (m.on || s.dark < 60 || m.y - s.cam.y < floor + 40));
    s.threads = s.threads.filter(t => { const gone = Math.max(t.ay, t.by) < s.cam.y + 80 || Math.min(t.ay, t.by) > s.cam.y + floor + 30; if (gone) free(s, t); return !gone; });

    if (p.y - s.cam.y > floor) {
      s.hearts--; s.on = null;
      if (s.hearts <= 0) s.end(s.dark > 90 ? "The dark climbed up and closed over the spider." : "The spider fell past the last of the light.");
      else {
        // Its own lifeline hauls it back, twice in a life, and the dark draws breath.
        s.emit("fall", { x: p.x, y: s.cam.y + Math.min(s.H - 20, floor) }); s.dark = Math.min(s.dark * .4, 170); p.y = s.cam.y + 230; p.vy = -170; p.vx = (200 - p.x) * .4; s.silk = SPOOL; s.stop = .2;
      }
    }
    for (; s.far + 100 < p.y; s.far += 100) s.score += 1;
    s.meter = s.silk / SPOOL;
    s.heat = clamp(.16 + s.t / 200 + s.dark / 600 + s.glory * .35, 0, 1);
  },
  draw(g, s) {
    const cam = s.cam.y, p = s.spider, depth = s.depth, place = PLACES[placeAt(depth)], py = p.y - cam;
    // Events are told in the well's own coordinates, because the kit draws their answers there.
    const edge = EVERY - depth % EVERY;
    g.drawImage(backdrop(placeAt(depth)), -20, -20);
    if (edge < 420) { g.globalAlpha = 1 - edge / 420; g.drawImage(backdrop((placeAt(depth) + 1) % PLACES.length), -20, -20); g.globalAlpha = 1; }
    // The moon over the mouth of the well grows small behind you.
    const moon = 1 / (1 + depth / 1600);
    glow(g, 200, 96, 40 + 60 * moon, "#9fc0ff", .1 + .2 * moon); disc(g, 200, 96, 5 + 16 * moon, "#8e99ba"); disc(g, 200 - 3 * moon, 96 - 3 * moon, 3 + 11 * moon, "#a9b2cc");
    const b = s.blaze, flare = b && b.n >= 4 ? Math.max(0, .8 - (s.real - b.at) * .6) : 0;
    windows(g, s, cam, flare);
    giant(g, s, cam, py);
    scenery(g, cam, depth, .35, .6, .4);
    for (let pass = 0; pass < 2; pass++) { g.beginPath(); for (let i = pass; i < 26; i += 2) { const rate = .5 + hash(i) * .9, x = 36 + hash(i + 90) * 328, y = ((hash(i + 40) * 800 - cam * rate + Math.sin(s.real + i) * 4) % 800 + 800) % 800 - 20; g.moveTo(x, y); g.lineTo(x, y + 3 + rate * (4 + Math.max(0, p.vy) * .03)); } g.strokeStyle = pass ? place.light + "55" : "#cfe0ff2e"; g.lineWidth = 1.3; g.stroke(); }
    scenery(g, cam, depth, .72, .85, .75);
    walls(g, cam, depth);

    // The lifeline.
    g.beginPath(); g.moveTo(200, 80); g.quadraticCurveTo((200 + p.x) / 2 + Math.sin(s.real * 2) * 8, py * .65, p.x, py - 8); g.strokeStyle = "#ffffff30"; g.lineWidth = 1; g.stroke();
    let dent = null; const c = s.on;
    const loadOf = t => s.moths.reduce((sum, m) => sum + (m.on === t.id ? (m.gold ? 3 : 1) : 0), 0);
    for (const t of s.threads) {
      const here = c?.id === t.id; if (here) dent = { x: p.x, y: py + CATCH + 2 };
      strand(g, s, t, cam, here ? c.u : .5, here ? dent : null, loadOf(t));
    }
    for (const m of s.moths) { const y = m.y - cam; if (y > 40 && y < s.H + 30) mothBody(g, s, m, m.x, y); }
    abyss(g, s, py, p.x);
    // What a landing on each thread would gather.
    for (const t of s.threads) {
      const n = loadOf(t); if (n < 2) continue;
      const q = along(t, .5), y = q.y - cam - 28; g.font = "900 " + (16 + Math.min(16, n * 3)) + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 5; g.strokeStyle = "#160b2a"; g.strokeText("×" + n, q.x, y); g.fillStyle = "#ffe27a"; g.fillText("×" + n, q.x, y);
    }
    // The thread being spun: where it will hang, what it will take, and how hard it will throw.
    if (s.pen && s.pen.len > 8) {
      const t = { ax: s.pen.cx, ay: s.pen.cy, bx: s.pen.bx, by: s.pen.by, len: s.pen.len, sag: sagOf(s.pen.len) }, color = hueOf(t.len), ok = t.len >= SHORTEST;
      const pts = []; for (let i = 0; i <= 14; i++) { const q = along(t, i / 14); pts.push({ x: q.x, y: q.y - cam }); }
      if (ok) line(g, pts, color + "33", 14);
      g.setLineDash([9, 7]); line(g, pts, ok ? color : "#ffffff55", 4); g.setLineDash([]); disc(g, pts[0].x, pts[0].y, 7, "#fff"); ring(g, pts[14].x, pts[14].y, 11, color, 3);
      if (ok) {
        for (const m of s.moths) if (!m.on && nearest(t, m.x, m.y).d < STICK + (m.gold ? 4 : 0)) ring(g, m.x, m.y - cam, 17 + Math.sin(s.real * 12) * 2, "#ffe27a", 3);
        // How high it will throw, as a little fountain over its middle.
        const q = along(t, .5), h = (bounce(t.len) - .4) * 100; let nx = t.by - t.ay, ny = t.ax - t.bx; if (ny > 0) { nx = -nx; ny = -ny; } const k = Math.hypot(nx, ny) || 1; nx /= k; ny /= k;
        for (let i = 1; i * 13 < h; i++) { g.globalAlpha = 1 - i * 13 / h * .7; disc(g, q.x + nx * i * 13, q.y - cam + ny * i * 13, 4.4 - i * .35, color); } g.globalAlpha = 1;
      }
    }
    blaze(g, s, cam);
    glow(g, p.x, py, 76, "#ff9ad8", .75);
    let near = null; for (const m of s.moths) { const d = Math.hypot(m.x - p.x, m.y - p.y); if (!near || d < near.d) near = { d, x: m.x - p.x, y: m.y - p.y }; }
    const squash = c ? Math.sin(Math.min(1, c.t / c.dur) * Math.PI) : 0, low = s.H - s.dark - py < 120;
    spiderBody(g, s, p.x, py, p.vx, p.vy, squash, low ? { x: 0, y: -100 } : near ?? { x: 0, y: 1 });
    if (py < 40) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(p.x, 98); g.lineTo(p.x - 8, 110); g.lineTo(p.x + 8, 110); g.fill(); }
  },
  fx: {
    pin(k, e) { k.sound("string", e.note, .25); k.ring(e.x, e.y, 18, hueOf(e.len), 2, .25); k.buzz(5); },
    stick(k, e) { k.sound("pluck", 7 + Math.min(7, e.n), .07); k.ring(e.x, e.y, 18, "#ffe9a0", 2, .3); },
    land(k, e) { k.sound("tick", .05); k.buzz(8); },
    bounce(k, e) { k.sound("string", e.note, clamp(1.2 - e.len / 300, .25, 1)); if (e.len > 200) k.sound("thud", .08); k.burst(e.x, e.y, hueOf(e.len), { n: 9, speed: 170, size: 3.5 }); k.ring(e.x, e.y, 26 + (330 - e.len) * .08, hueOf(e.len), 3, .3); k.buzz(10); },
    strum(k, e) { k.sound("chord", e.notes, .09, .07); k.ring(e.x, e.y, 24, "#ffffff", 2, .3); },
    harvest(k, e, s) {
      // One note for every moth, climbing, so a fat thread plays a run up the whole harp.
      k.sound("chord", [5, 7, 9, 10, 12, 14, 15, 17, 19].slice(0, Math.min(9, e.n + 1)), .1, .065);
      k.say(e.x, e.y - 40, "+" + e.gain, e.n > 2 ? "#ffe27a" : "#ffffff", 20 + Math.min(34, e.n * 6));
      for (const q of e.from.slice(0, 7)) { k.burst(q.x, q.y, "#fff1b0", { n: 7, speed: 200, size: 4 }); k.ring(q.x, q.y, 32, "#ffe9a0", 3); }
      k.buzz(14);
      if (e.n >= 3) { k.sound("string", clamp(Math.round(14 - e.len / 22), 1, 14), 1); k.sound("thud", .5); k.shake(4 + e.n * 2); k.flash("#ffd96a", .08 + .03 * Math.min(6, e.n)); k.burst(e.x, e.y, "#fff3a0", { n: Math.min(60, e.n * 9), speed: 300 + e.n * 70, size: 6, life: 1 }); k.buzz(20, 40, 30); }
      if (e.n >= 5) { k.sound("chord", [12, 17, 19, 22, 24], .07, .11); k.say(200, s.cam.y + 186, "A FEAST", "#fff6c8", 52); }
    },
    snap(k, e) { k.sound("snap", .2); for (let i = 0; i <= 6; i++) k.burst(mix(e.ax, e.bx, i / 6), mix(e.ay, e.by, i / 6), "#e8f4ff", { n: 2, speed: 60, size: 2.6, pull: 420 }); },
    nibble(k, e) { k.sound("pluck", 12, .08); k.burst(e.x, e.y, "#cfe6ff", { n: 7, speed: 120, size: 3 }); k.say(e.x, e.y - 14, "+5", "#cfe6ff", 13); },
    wall(k, e) { k.sound("tick", .07); k.burst(e.x, e.y, "#8fa0c8", { n: 4, speed: 90, size: 3, pull: 300 }); },
    dry(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 30, "Out of silk", "#ffb3c8", 17); },
    fall(k, e, s) { k.sound("bad"); k.shake(13); k.flash("#ff2f6a", .34); k.burst(e.x, e.y, "#ff6a9a", { n: 24, speed: 300, size: 5, dir: -Math.PI / 2, wide: 2.4 }); k.say(200, s.cam.y + 360, "Caught by a hair", "#ffd0e0", 26); k.buzz(80); },
    place(k, e, s) { k.sound("chord", [0, 4, 7, 9, 12], .09, .12); k.say(200, s.cam.y + 300, e.name, "#ffffff", 27); k.say(200, s.cam.y + 332, "+50", "#ffe27a", 18); },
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
  worth: s => s.hearts * 90 - s.dark * .12 + (s.silk / SPOOL) * 14 + s.moths.reduce((sum, m) => sum + (m.on ? 4 : 0), 0) + (s.H - (s.spider.y - s.cam.y)) * .05,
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
