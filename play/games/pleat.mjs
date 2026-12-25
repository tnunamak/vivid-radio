// The pond is a sheet of paper floating in the night. Take hold of it anywhere and put that
// spot somewhere else: it folds along the line half way between, and whatever was lifted
// comes down mirrored on the far side. A frog that meets a firefly eats it. A frog that
// meets a wasp is stung. Three mouthfuls in one fold wake the great carp under the sheet,
// which leaps out and swallows every wasp, then sleeps a while before it can again. Then the sheet springs flat, and all drifts on.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, eyes } from "../kit/ink.mjs";

const L = 8, R = 392, T = 96, B = 752, CUT = 26;
const SHEET = [[L + CUT, T], [R - CUT, T], [R, T + CUT], [R, B - CUT], [R - CUT, B], [L + CUT, B], [L, B - CUT], [L, T + CUT]];
const NAP = 1.1, LEAP = 1.35, REST = 14, EAT = 27, STING = 25, CLASH = 26, SHORT = 34, SLAP = .09, HOLD = .16, OPEN = .2;
const GARDEN = [[26, 150, 21, 2], [52, 132, 11, 4], [372, 414, 13, 1], [380, 444, 20, 3.6], [30, 718, 15, 5], [62, 736, 20, .6], [356, 726, 12, 2.4], [20, 396, 10, .3], [240, 116, 9, 3]];
const CLING = 1.5;
const POND = { x0: 40, x1: 360, y0: 134, y1: 712 };

// The crease lies half way between where the sheet was taken and where it was put.
function crease(f) {
  const dx = f.bx - f.ax, dy = f.by - f.ay, len = Math.hypot(dx, dy) || 1;
  return { mx: (f.ax + f.bx) / 2, my: (f.ay + f.by) / 2, nx: dx / len, ny: dy / len, len };
}
const side = (c, p) => (p.x - c.mx) * c.nx + (p.y - c.my) * c.ny;
// turn goes from 0 (flat) to 1 (folded right over).
function over(c, p, turn = 1) { const d = side(c, p), k = (1 - Math.cos(turn * Math.PI)) * d; return { x: p.x - k * c.nx, y: p.y - k * c.ny }; }

// Who would meet if the sheet came down now. Only things on opposite sides can touch.
function meetings(s, c, slack = 0) {
  const list = [], try_ = (a, b, reach, kind) => {
    const da = side(c, a), db = side(c, b); if (da * db >= 0) return;
    const m = over(c, a), gap = Math.hypot(m.x - b.x, m.y - b.y); if (gap > reach + slack) return;
    const stay = da > 0 ? a : b, lifted = da > 0 ? b : a;
    list.push({ kind, a, b, stay, lifted, gap });
  };
  for (const frog of s.frogs) {
    // A frog that has just eaten is asleep, and takes nothing more until it wakes.
    if (frog.full <= 0) for (const q of s.flies) if (s.t >= q.born) try_(frog, q, EAT, "meal");
    for (const w of s.wasps) if (s.t >= w.born) try_(frog, w, STING, "sting");
  }
  for (let i = 0; i < s.wasps.length; i++) for (let j = i + 1; j < s.wasps.length; j++) if (s.t >= s.wasps[i].born && s.t >= s.wasps[j].born) try_(s.wasps[i], s.wasps[j], CLASH, "clash");
  return list;
}
const hungerOf = list => { const seen = new Set(); let n = 0; for (const m of list) if (m.kind === "meal" && !seen.has(m.b.id)) { seen.add(m.b.id); n += m.b.gold ? 2 : 1; } return n; };

// Room to appear: away from frogs' mouths and from each other's stings.
function place(s, far) {
  let best = null;
  for (let i = 0; i < 8; i++) {
    const p = { x: s.r.in(POND.x0, POND.x1), y: s.r.in(POND.y0 + 20, POND.y1) };
    const d = Math.min(999, ...far.map(q => Math.hypot(q.x - p.x, q.y - p.y)));
    if (!best || d > best.d) best = { ...p, d }; if (d > 84) break;
  }
  return best;
}
function fly(s, at, wait = 0) {
  let p = at;
  // Fireflies like company: half of them come out beside one already there.
  if (!p && s.flies.length && s.r() < .45) { const q = s.r.pick(s.flies), a = s.r() * TAU; p = { x: clamp(q.x + Math.cos(a) * 34, POND.x0, POND.x1), y: clamp(q.y + Math.sin(a) * 34, POND.y0, POND.y1) }; }
  p ??= place(s, [...s.frogs, ...s.flies]);
  const gold = !at && s.t > 16 && s.t - s.gilt > 17 && s.r() < .3; if (gold) s.gilt = s.t;
  s.flies.push({ id: s.ids++, x: tenth(p.x), y: tenth(p.y), a: s.r() * TAU, v: gold ? 25 : s.r.in(8, 16), gold, born: s.t + wait, seed: s.r() * 9 });
}
function wasp(s) {
  const p = place(s, [...s.frogs, ...s.wasps]);
  s.wasps.push({ id: s.ids++, x: tenth(p.x), y: tenth(p.y), vx: 0, vy: 0, born: s.t + 1.1, seed: s.r() * 9 });
  s.emit("buzzin", { x: p.x, y: p.y });
}
// A school of three arrives together. A mouth set down in the middle of them takes all three;
// one aimed at any single firefly takes only that one.
function school(s) {
  const p = place(s, [...s.frogs, ...s.flies]), a = s.r() * TAU, turn = s.r() * TAU, v = s.r.in(9, 13), seed = s.r() * 9;
  for (let n = 0; n < 3; n++) s.flies.push({ id: s.ids++, x: tenth(clamp(p.x + Math.cos(turn + n * TAU / 3) * 21, POND.x0, POND.x1)), y: tenth(clamp(p.y + Math.sin(turn + n * TAU / 3) * 21, POND.y0, POND.y1)), a, v, gold: false, born: s.t + n * .12, seed: seed + n * .06 });
  s.emit("school", { x: p.x, y: p.y });
}
const frog = (s, x, y) => s.frogs.push({ id: s.ids++, x, y, tx: x, ty: y, from: null, hop: 0, next: s.t + s.r.in(5, 9), full: 0, dazed: 0, born: s.t });

function drift(s, dt) {
  const speed = 1 + Math.min(1.1, s.t / 100);
  for (const q of s.flies) {
    q.a += Math.sin(s.t * .9 + q.seed * 7) * dt * 1.3;
    let vx = Math.cos(q.a) * q.v * speed, vy = Math.sin(q.a) * q.v * speed;
    for (const o of s.flies) if (o !== q) { const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy); if (d < 19 && d > 0) { vx -= dx / d * 9; vy -= dy / d * 9; } }
    q.x += vx * dt; q.y += vy * dt;
    if (q.x < POND.x0 || q.x > POND.x1) { q.a = Math.PI - q.a; q.x = clamp(q.x, POND.x0, POND.x1); }
    if (q.y < POND.y0 || q.y > POND.y1) { q.a = -q.a; q.y = clamp(q.y, POND.y0, POND.y1); }
  }
  // A wasp goes where the fireflies are, which is where you want to fold.
  for (const w of s.wasps) {
    if (s.t < w.born) continue;
    let near = null; for (const q of s.flies) { const d = Math.hypot(q.x - w.x, q.y - w.y); if (d > 30 && (!near || d < near.d)) near = { q, d }; }
    let ax = Math.sin(s.t * 1.3 + w.seed * 5) * 26, ay = Math.cos(s.t * 1.7 + w.seed * 3) * 26;
    if (near) { ax += (near.q.x - w.x) / near.d * 20 * speed; ay += (near.q.y - w.y) / near.d * 20 * speed; }
    for (const o of s.wasps) if (o !== w) { const d = Math.hypot(o.x - w.x, o.y - w.y); if (d < 70 && d > 0) { ax -= (o.x - w.x) / d * 30; ay -= (o.y - w.y) / d * 30; } }
    const e = 1 - Math.exp(-1.5 * dt); w.vx += (ax - w.vx) * e; w.vy += (ay - w.vy) * e;
    w.x = clamp(w.x + w.vx * dt, POND.x0, POND.x1); w.y = clamp(w.y + w.vy * dt, POND.y0, POND.y1);
  }
  for (const f of s.frogs) {
    f.full = Math.max(0, f.full - dt); f.dazed = Math.max(0, f.dazed - dt);
    if (f.from) { f.hop += dt / .42; const t = Math.min(1, f.hop); f.x = mix(f.from.x, f.tx, t); f.y = mix(f.from.y, f.ty, t); if (t >= 1) { f.from = null; s.emit("plop", { x: f.x, y: f.y }); } }
    else if (s.t > f.next && s.fold?.phase !== "slap") { const a = s.r() * TAU, far = s.r.in(50, 110); f.from = { x: f.x, y: f.y }; f.tx = clamp(f.x + Math.cos(a) * far, 56, 344); f.ty = clamp(f.y + Math.sin(a) * far, 170, 680); f.hop = 0; f.next = s.t + s.r.in(6, 11); s.emit("hop", { x: f.x, y: f.y }); }
  }
}

// Whoever is carried past the edge comes back in as far as it went out. Set down on the edge itself, a whole pond made one pile there after two blind flicks.
const back = (v, lo, hi) => { while (v < lo || v > hi) v = v < lo ? 2 * lo - v : 2 * hi - v; return v; }; // again and again: a slanting fold carries them out so far that once is not enough
function land(s) {
  const f = s.fold, c = crease(f), list = meetings(s, c);
  f.phase = "hold"; f.t = 0; s.folds++;
  const eaten = new Set(), gone = new Set(), stung = new Set(); let n = 0, at = [];
  for (const m of list) {
    if (m.kind === "meal" && !eaten.has(m.b.id)) { eaten.add(m.b.id); const worth = m.b.gold ? 2 : 1; n += worth; m.a.full = NAP; at.push({ x: m.stay.x, y: m.stay.y }); s.emit("meal", { x: m.stay.x, y: m.stay.y, i: n, gold: m.b.gold }); }
    if (m.kind === "clash" && !gone.has(m.a.id) && !gone.has(m.b.id)) { gone.add(m.a.id); gone.add(m.b.id); s.score += 10; s.emit("clash", { x: m.stay.x, y: m.stay.y }); }
  }
  for (const m of list) if (m.kind === "sting" && !gone.has(m.b.id) && !stung.size) { gone.add(m.b.id); stung.add(m.a.id); m.a.dazed = 1.6; s.hearts--; s.stop = .14; s.emit("sting", { x: m.stay.x, y: m.stay.y }); }
  s.flies = s.flies.filter(q => !eaten.has(q.id)); s.wasps = s.wasps.filter(w => !gone.has(w.id));
  for (const m of list) if (m.kind === "meal" && eaten.has(m.b.id)) s.tongues.push({ x: Math.round(m.stay.x), y: Math.round(m.stay.y), tx: Math.round(over(c, m.lifted).x), ty: Math.round(over(c, m.lifted).y), t: s.t });
  s.tongues = s.tongues.slice(-6);
  // Fireflies are light: whoever was lifted and not eaten stays where the paper put it, and falls in with its new company.
  // Then it clings to the water for a moment. Without that, the same few folds again and again roll the whole pond into one corner, and nobody has to look.
  let moved = 0;
  for (const q of s.flies) if (s.t >= q.born && side(c, q) < 0 && !(s.t < q.still)) {
    q.still = s.t + CLING;
    const p = over(c, q); q.x = tenth(back(p.x, POND.x0, POND.x1)); q.y = tenth(back(p.y, POND.y0, POND.y1)); moved++;
    const mate = s.flies.find(o => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 40); if (mate) { q.a = mate.a; q.v = mate.v; q.seed = mate.seed + .06; }
    s.emit("settle", { x: q.x, y: q.y, i: moved });
  }
  const x = at.reduce((t, p) => t + p.x, 0) / (at.length || 1), y = at.reduce((t, p) => t + p.y, 0) / (at.length || 1);
  if (n) {
    let woke = false;
    const gain = 10 * n * n; s.score += gain; s.meals += n; s.best = Math.max(s.best, n); s.meter = Math.min(1, s.meter + s.k.meal * n * (n + 1) / 2);
    if (n > 1) { s.stop = Math.max(s.stop, .05 + .035 * n); s.glory = 1; }
    if (n >= 3 && s.rest <= 0) { woke = true; s.rest = REST; s.carp = { t: 0, x: Math.round(clamp(x, 60, 340)), y: Math.round(clamp(y, 250, 650)), n, dir: x > 200 ? -1 : 1, prey: [] }; s.stop = .3; s.leaps++; }
    s.emit("feast", { x, y, n, gain, woke });
  } else if (!gone.size && !moved) { s.meter = Math.max(0, s.meter - s.k.waste * clamp((s.t - 8) / 30, .15, 1)); s.emit("empty", { x: c.mx, y: c.my }); }
  s.emit("slap", { x: clamp(c.mx, 20, 380), y: clamp(c.my, 110, 740), n, nx: c.nx, ny: c.ny });
  if (s.hearts <= 0) s.end("The third sting was one too many.");
}

/* What follows only draws. */

function cut(c, keep) {
  const out = [];
  for (let i = 0; i < SHEET.length; i++) {
    const [ax, ay] = SHEET[i], [bx, by] = SHEET[(i + 1) % SHEET.length];
    const da = ((ax - c.mx) * c.nx + (ay - c.my) * c.ny) * keep, db = ((bx - c.mx) * c.nx + (by - c.my) * c.ny) * keep;
    if (da >= 0) out.push({ x: ax, y: ay });
    if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t }); }
  }
  return out;
}
function path(g, pts) { g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p.x, p.y)); g.closePath(); }
const oval = (g, x, y, rx, ry, a, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };

// Things that never move are painted once and laid down like stickers: a phone has better
// uses for its time than the same gradient sixty times a second.
const stickers = new Map();
function sticker(name, w, h, paint) {
  let c = stickers.get(name);
  if (!c) { c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); paint(g); stickers.set(name, c); }
  return c;
}
const koi = () => sticker("koi", 340, 160, g => {
  g.translate(188, 80);
  g.beginPath(); g.moveTo(110, 0); g.bezierCurveTo(70, -52, -40, -44, -100, 0); g.bezierCurveTo(-40, 44, 70, 52, 110, 0); g.fillStyle = "#e8622c"; g.fill();
  oval(g, 30, -10, 34, 20, .3, "#fff0dc"); oval(g, -38, 12, 24, 15, -.4, "#fff0dc"); oval(g, 40, 46, 30, 11, .8, "#ff9a55cc"); oval(g, 40, -46, 30, 11, -.8, "#ff9a55cc");
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-60 + i * 14, (i % 3 - 1) * 14, 12, -1.1, 1.1); g.strokeStyle = "#a8381c66"; g.lineWidth = 2; g.stroke(); }
  for (const y of [-17, 17]) { disc(g, 82, y, 8, "#ffe9a0"); disc(g, 84, y, 5, "#160b20"); disc(g, 86, y - 2, 1.6, "#fff"); }
});
function carp(g, x, y, a, size, wag, alpha = 1) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(size, size); g.globalAlpha = alpha;
  g.beginPath(); g.moveTo(-92, wag * .4); g.quadraticCurveTo(-150, wag - 56, -178, wag - 34); g.quadraticCurveTo(-140, wag, -178, wag + 38); g.quadraticCurveTo(-150, wag + 56, -92, wag * .4); g.fillStyle = "#ff9a55"; g.fill();
  g.drawImage(koi(), -188, -80, 340, 160); g.restore();
}
function night(g, s) {
  g.drawImage(sticker("night", 400, 760, g => {
    const f = g.createLinearGradient(0, 0, 0, 760); ["#03030f", "#0b0826", "#1a0f3a", "#08061c"].forEach((c, i) => f.addColorStop(i / 3, c)); g.fillStyle = f; g.fillRect(0, 0, 400, 760);
    for (let i = 0; i < 90; i++) disc(g, (i * 97.31) % 400, (i * i * 13.7 + i * 71) % 760, i % 9 ? .9 : 1.8, "#dfe6ff99");
  }), 0, 0, 400, 760);
  // Something very large swims underneath, and only a lifted sheet shows it whole.
  if (!s.carp) { const q = swim(s); glow(g, q.x, q.y, 170, "#ff7a3d", s.rest > 0 ? .12 : .34); carp(g, q.x, q.y, q.a, 1, Math.sin(s.real * 1.6) * 20); }
}
function swim(s) { const a = s.real * .13; return { x: 200 + Math.cos(a) * 120, y: 420 + Math.sin(a * 2) * 190, a: Math.atan2(Math.cos(a * 2) * 380, -Math.sin(a) * 120) }; }

const pondSticker = () => sticker("pond", 400, 680, g => {
  g.translate(0, -T + 12);
  const f = g.createLinearGradient(0, T, 90, B); f.addColorStop(0, "#14707a"); f.addColorStop(.5, "#0c4a63"); f.addColorStop(1, "#0a2b50"); g.fillStyle = f; g.fillRect(0, T - 12, 400, 680);
  for (let i = 0; i < 11; i++) {
    const y = T + 30 + i * 62; g.beginPath(); g.moveTo(-10, y);
    for (let x = -10; x <= 420; x += 43) g.quadraticCurveTo(x + 21, y + Math.sin(x * .031 + i * 2.1) * 26, x + 43, y + Math.sin(x * .017 + i) * 12);
    g.strokeStyle = "#5fe0d014"; g.lineWidth = i % 3 ? 2 : 9; g.stroke();
  }
  glow(g, 312, 180, 96, "#bfe9ff", .3);
  // Small pads and lotus along the banks. They are only there to be pretty.
  for (const [x, y, r, a] of GARDEN) {
    g.beginPath(); g.ellipse(x, y, r, r * .82, 0, a, a + TAU - .5); g.lineTo(x, y); g.fillStyle = "#14604f"; g.fill();
    if (r > 17) { for (let k = 0; k < 7; k++) { const t = k / 7 * TAU + a; oval(g, x + Math.cos(t) * 7, y + Math.sin(t) * 6, 8, 3.6, t, "#d97bb4"); } for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; oval(g, x + Math.cos(t) * 3.5, y + Math.sin(t) * 3.5, 5, 2.6, t, "#ffc4de"); } disc(g, x, y, 2.6, "#ffe27a"); }
  }
});
function water(g, s) {
  g.drawImage(pondSticker(), 0, T - 12, 400, 680);
  // The carp's shadow passes under the paper, and its lantern of a back shows faintly through.
  // Awake and waiting it burns through bright; asleep it is barely a shape.
  if (!s.carp) { const q = swim(s), ready = s.rest <= 0, beat = .5 + .5 * Math.sin(s.real * 3); if (ready) glow(g, q.x, q.y, 120 + beat * 20, "#ff9a3d", .3 + beat * .12); carp(g, q.x, q.y, q.a, .8, Math.sin(s.real * (ready ? 2.6 : .9)) * 20, ready ? .34 + beat * .08 : .08); }
  for (let i = 0; i < 4; i++) {
    const y = T + 80 + i * 170 + Math.sin(s.real * .4 + i) * 16; g.beginPath(); g.moveTo(-10, y);
    for (let x = -10; x <= 420; x += 86) g.quadraticCurveTo(x + 43, y + Math.sin(x * .031 + s.real * .8 + i * 2.1) * 30, x + 86, y + Math.sin(x * .017 - s.real * .5 + i) * 12);
    g.strokeStyle = "#8ff5e01c"; g.lineWidth = 2; g.stroke();
  }
  // The moon, lying on the water, broken by the ripples.
  for (let i = -13; i <= 13; i++) { const h = Math.sqrt(1 - Math.pow(i / 13.6, 2)) * 25, sway = Math.sin(s.real * 1.5 + i * .55) * (1.5 + Math.abs(i) * .12); g.fillStyle = i % 5 === 2 ? "#e9fff855" : "#eefff6b0"; g.fillRect(312 - h + sway, 180 + i * 2, h * 2, i % 3 ? 2.1 : .8); }
  // Little fish shadows going about their business.
  for (let i = 0; i < 3; i++) { const t = s.real * (.09 + i * .03) + i * 2.3, x = 200 + Math.sin(t) * 150, y = 260 + i * 170 + Math.sin(t * 2.3) * 40, a = Math.atan2(Math.cos(t * 2.3) * 92, Math.cos(t) * 150); g.save(); g.translate(x, y); g.rotate(a); oval(g, 0, 0, 16, 5.5, 0, "#03243a66"); oval(g, -19, Math.sin(s.real * 6 + i) * 3, 7, 3, Math.sin(s.real * 6 + i) * .4, "#03243a66"); g.restore(); }
}
// A frog's tongue, out and back.
function tongues(g, s) {
  for (const q of s.tongues) {
    const p = (s.t - q.t) / .28; if (p < 0 || p > 1) continue;
    const reach = Math.sin(Math.min(1, p * 1.15) * Math.PI), dx = q.tx - q.x, dy = q.ty - q.y, far = Math.max(1, (Math.hypot(dx, dy) + 30) / (Math.hypot(dx, dy) || 1)), x = q.x + dx * far * reach, y = q.y + dy * far * reach - 14 * reach;
    line(g, [{ x: q.x, y: q.y - 4 }, { x, y }], "#ff7fa0", 6); disc(g, x, y, 7, "#ff9ab4"); glow(g, x, y, 24, "#fff6a0", .8);
  }
}
// The leap. It comes up out of the pond at the meal, turns over across the whole night, and
// goes back under. Every wasp goes into its mouth on the way.
function leap(g, s) {
  const c = s.carp; if (!c) return;
  const u = clamp(c.t / LEAP, 0, 1), dim = Math.min(1, c.t * 9, (1 - u) * 4);
  g.globalAlpha = .62 * dim; g.fillStyle = "#04031a"; g.fillRect(-20, -20, 440, 800); g.globalAlpha = 1;
  const at = v => { const high = Math.sin(clamp(v, 0, 1) * Math.PI); return { x: mix(c.x, 200, high) + c.dir * (v - .5) * 330, y: mix(c.y + 230, 330, Math.pow(high, .7)) }; };
  const p = at(u), q = at(u + .02), a = Math.atan2(q.y - p.y, q.x - p.x), size = 1.05 + .1 * Math.min(4, c.n - 3) + .55 * Math.sin(u * Math.PI);
  // Water torn up behind it, and gold light off its back.
  for (let i = 1; i < 26; i++) { const v = u - i * .017; if (v < 0) break; const w = at(v), spread = i * 2.4; g.globalAlpha = (1 - i / 26) * dim; disc(g, w.x + Math.sin(i * 7.3) * spread, w.y + Math.cos(i * 4.1) * spread + i * i * .14, 5 - i * .14, i % 3 ? "#bffaf0" : "#ffe9a0"); }
  g.globalAlpha = 1;
  glow(g, p.x, p.y, 210 * size * .7, "#ff9a40", .55 * dim);
  carp(g, p.x, p.y, a, size, Math.sin(c.t * 22) * 28);
  const mouth = { x: p.x + Math.cos(a) * 112 * size, y: p.y + Math.sin(a) * 112 * size };
  for (const w of c.prey) { const k = clamp((c.t - LEAP * .42) / .22, 0, 1); if (k >= 1) continue; const x = mix(w.x, mouth.x, k * k), y = mix(w.y, mouth.y, k * k); line(g, [{ x: w.x, y: w.y }, { x, y }], "#ffe9a080", 3); g.save(); g.translate(x, y); g.rotate(k * 9); g.scale(1 - k * .5, 1 - k * .5); waspBody(g, s, { x: 0, y: 0, vx: 1, vy: 0, born: 0, seed: 1 }, 0, 0); g.restore(); }
  for (const v of [0, 1]) { const age = v ? c.t - LEAP * .86 : c.t; if (age < 0 || age > .5) continue; const w = at(v ? .9 : .08); g.globalAlpha = 1 - age / .5; for (let i = 0; i < 3; i++) ring(g, w.x, clamp(w.y, 0, 752), 20 + age * (220 + i * 90), "#d9fff8", 5 - i); g.globalAlpha = 1; }
}

function pad(g, x, y, a) {
  g.save(); g.translate(x, y + 5); g.rotate(a);
  g.beginPath(); g.ellipse(3, 8, 35, 31, 0, .35, TAU - .1); g.lineTo(3, 8); g.fillStyle = "#04222c80"; g.fill();
  g.beginPath(); g.ellipse(0, 0, 35, 31, 0, .35, TAU - .1); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#1f8a5b"; g.fill(); g.strokeStyle = "#63d392"; g.lineWidth = 1.6; g.stroke();
  for (let i = 1; i < 7; i++) line(g, [{ x: 0, y: 0 }, { x: Math.cos(i * .93) * 30, y: Math.sin(i * .93) * 26 }], "#63d39250", 1.2);
  g.restore();
}
function frogBody(g, s, f, x, y, look) {
  const up = f.from ? Math.sin(Math.min(1, f.hop) * Math.PI) : 0, crouch = !f.from && f.next - s.t < .5 ? .16 : 0;
  const r = 19 * (1 + up * .35 + Math.min(.26, f.full * .12)), breathe = Math.sin(s.real * 2.6 + f.id) * .04;
  g.save(); g.translate(x, y - up * 22); g.scale(1 + crouch + breathe, 1 - crouch - breathe);
  for (const k of [-1, 1]) { oval(g, k * r * .92, r * .42, r * .5, r * .3, k * .5, "#3fae45"); oval(g, k * r * .62, r * .86, r * .34, r * .17, -k * .3, "#57c94f"); }
  oval(g, 0, 0, r, r * .92, 0, f.dazed ? "#c9b64a" : "#6fe05c"); oval(g, 0, r * .3, r * .66, r * .46, 0, "#e9ff9e");
  for (const k of [-1, 1]) disc(g, k * r * .46, -r * .66, r * .36, f.dazed ? "#c9b64a" : "#6fe05c");
  eyes(g, 0, -r * .7, r * 1.35, look.x, look.y, { shut: f.full > 0 || f.dazed > 0 });
  g.beginPath(); g.arc(0, -r * .1, r * .42, .15 * Math.PI, .85 * Math.PI); g.strokeStyle = "#1c5c2a"; g.lineWidth = 2; g.lineCap = "round"; g.stroke();
  if (f.dazed) { oval(g, r * .7, -r * .15, 6, 6, 0, "#ff6a7a"); for (let i = 0; i < 3; i++) { const a = s.real * 7 + i * 2.1; disc(g, Math.cos(a) * r, -r * 1.3 + Math.sin(a) * 5, 2.4, "#fff6a0"); } }
  if (f.full > 0 && !f.dazed) {
    // A full belly: the ring runs down as it wakes.
    g.beginPath(); g.arc(0, 0, r + 7, -Math.PI / 2, -Math.PI / 2 + f.full / NAP * TAU); g.strokeStyle = "#e9ff9ecc"; g.lineWidth = 3; g.stroke();
    g.font = "900 13px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = "#eaffd8"; g.fillText("z", r * .9, -r * 1.2 - Math.sin(s.real * 3) * 2); g.fillText("z", r * 1.3, -r * 1.55);
  }
  g.restore();
}
function flyBody(g, s, q, x, y) {
  const on = clamp((s.t - q.born) / .4 + 1, 0, 1); if (s.t < q.born - .4) return;
  const bob = Math.sin(s.real * 5 + q.seed) * 1.6, beat = Math.sin(s.real * 46 + q.seed * 4), c = q.gold ? "#ffb627" : "#d8ff5c";
  g.globalAlpha = on;
  glow(g, x, y + bob, q.gold ? 40 : 25, c, .8 + .2 * Math.sin(s.real * 3 + q.seed));
  for (const k of [-1, 1]) { oval(g, x + k * (q.gold ? 11 : 7), y - 4 + bob, q.gold ? 11 : 6.5, 2.6 + beat * 1.4, k * -.5, "#e8fbffb0"); if (q.gold) oval(g, x + k * 9, y + 2 + bob, 9, 2.4 - beat, k * .35, "#e8fbff90"); }
  oval(g, x, y + bob, q.gold ? 4.6 : 4.4, q.gold ? 9 : 6, 0, "#24301c"); disc(g, x, y + 4 + bob, q.gold ? 4.4 : 3.6, c); disc(g, x, y + 4 + bob, 1.6, "#ffffff");
  g.globalAlpha = 1;
}
function waspBody(g, s, w, x, y) {
  const wait = w.born - s.t;
  if (wait > 0) { ring(g, x, y, 10 + wait * 26, "#ff5a4a", 2); g.globalAlpha = .4; }
  const a = Math.atan2(w.vy, w.vx) || 0, beat = Math.sin(s.real * 60 + w.seed);
  glow(g, x, y, 34, "#ff2f3f", .75);
  g.save(); g.translate(x, y); g.rotate(a);
  for (const k of [-1, 1]) oval(g, -2, k * 11, 6, 10 + beat * 2, k * -.6, "#ffe3e3a8");
  oval(g, -6, 0, 12, 8.5, 0, "#ffab24"); for (const u of [-10, -4]) oval(g, u, 0, 2.2, 8 - (u < -8) * 2, 0, "#220a16");
  g.beginPath(); g.moveTo(-17, -3); g.lineTo(-26, 0); g.lineTo(-17, 3); g.fillStyle = "#220a16"; g.fill();
  disc(g, 8, 0, 6.8, "#220a16"); disc(g, 11, -3, 2.1, "#ff4a4a"); disc(g, 11, 3, 2.1, "#ff4a4a");
  g.restore(); g.globalAlpha = 1;
}
// What the lifted side will print where it comes down: ink on the back of the paper.
function ink(g, kind, x, y) {
  if (kind === "frog") { const c = "#0d5c3dd9"; oval(g, x, y, 19, 17.5, 0, c); for (const k of [-1, 1]) { disc(g, x + k * 9, y - 13, 7.5, c); disc(g, x + k * 9, y - 13, 3, "#e9fff4"); oval(g, x + k * 18, y + 8, 9, 5.5, k * .5, c); } }
  else if (kind === "fly") { disc(g, x, y, 11, "#10305ab0"); for (const k of [-1, 1]) oval(g, x + k * 8, y - 4, 7.5, 3.6, k * -.5, "#10305ad0"); disc(g, x, y + 2, 4.6, "#eaff70"); ring(g, x, y, 11, "#eaff7099", 1.4); }
  else { g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 9 : 19; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fillStyle = "#c51f3ee0"; g.fill(); disc(g, x, y, 4, "#35060f"); }
}

export default {
  id: "pleat", name: "Pleat", how: "Drag the pond to fold it. Land frogs on fireflies.", material: "water", tip: "Fireflies stay where a fold puts them. Feed three in one fold and a rested carp wakes.", tint: "#0e5566",
  music: { root: 2, bpm: 84 }, bloom: .3, cover: .66, demo: 1, unseen: ["rand", "k", "tongues"],
  tune: { drain: [.028, .012, .12], meal: [.082, .04, .3], waste: [.038, 0, .15] },
  begin(s) {
    Object.assign(s, { frogs: [], flies: [], wasps: [], ids: 1, fold: null, folds: 0, meals: 0, best: 0, glory: 0, gilt: 0, more: 0, school: 5, carp: null, rest: 0, leaps: 0, tongues: [], meter: .9, hearts: 3, most: 3, heat: .2 });
    // The first pond has an easy fold in it, and a finer one for whoever looks.
    frog(s, 118, 560); frog(s, 290, 300);
    for (const [x, y] of [[268, 540], [112, 280], [200, 424], [320, 650]]) fly(s, { x, y });
  },
  step(s, i, dt) {
    s.glory = Math.max(0, s.glory - dt * .8);
    drift(s, dt);
    // Never a bare pond: single flies keep coming, and every few breaths a whole school.
    if (s.flies.length < 7 && (s.more -= dt) < 0) { fly(s, null, .2); s.more = s.flies.length < 4 ? .35 : .9; }
    if ((s.school -= dt) < 0) { if (s.flies.length <= 9) { school(s); s.school = 6.5; } else s.school = 1; }
    if (s.rest > 0 && (s.rest -= dt) <= 0) s.emit("stir");
    if (s.carp) {
      s.carp.t += dt;
      // Half way through its leap the carp takes every wasp off the pond.
      if (!s.carp.ate && s.carp.t > LEAP * .42) {
        s.carp.ate = true;
        for (const w of s.wasps) { s.score += 15; s.carp.prey.push({ x: Math.round(w.x), y: Math.round(w.y) }); s.emit("swallow", { x: w.x, y: w.y }); }
        s.wasps = []; s.sting = 3; s.school = Math.min(s.school, .5); s.emit("splash", { x: s.carp.x, y: s.carp.y });
      }
      if (s.carp.t > LEAP) s.carp = null;
    }
    if (s.frogs.length < (s.t > 45 ? 4 : 3) && s.t > 9) { const p = place(s, [...s.frogs, ...s.flies, ...s.wasps]); frog(s, clamp(p.x, 56, 344), clamp(p.y, 170, 680)); s.emit("plop", p); }
    if (s.wasps.length < (s.t > 90 ? 7 : s.t > 70 ? 6 : s.t > 48 ? 5 : s.t > 30 ? 4 : s.t > 18 ? 3 : s.t > 7 ? 2 : 0)) { if ((s.sting = (s.sting ?? 0) - dt) < 0) { wasp(s); s.sting = 3; } }

    if (i.pressed) {
      if (s.fold?.phase === "slap") land(s);
      s.fold = { ax: i.sx, ay: i.sy, bx: i.x, by: i.y, phase: "drag", t: 0, lit: 0, red: false, rustle: 0, px: i.x, py: i.y };
      s.emit("grab", { x: i.x, y: i.y });
    }
    const f = s.fold;
    if (f?.phase === "drag") {
      f.t += dt; f.bx = i.x; f.by = i.y;
      f.rustle += Math.hypot(i.x - f.px, i.y - f.py); f.px = i.x; f.py = i.y;
      if (f.rustle > 46) { f.rustle = 0; s.emit("rustle", { x: i.x, y: i.y }); }
      const big = Math.hypot(f.bx - f.ax, f.by - f.ay) >= SHORT;
      if (big) {
        // A nearly-right fold is eased the last few units into place.
        let c = crease(f), near = null;
        const close = meetings(s, c, 14).filter(m => m.kind === "meal");
        for (const m of close) if (!near || m.gap < near.gap) near = m;
        // With several mouthfuls in reach it is eased toward the middle of them.
        if (near) { let ex = 0, ey = 0, many = 0; for (const m of close) if (m.a === near.a || m.stay === near.stay) { const to = over(c, m.lifted); ex += m.stay.x - to.x; ey += m.stay.y - to.y; many++; } ex /= many; ey /= many; const d = Math.hypot(ex, ey), k = d > 0 ? Math.min(.8, 7 / d) : 0; f.bx += ex * k; f.by += ey * k; c = crease(f); }
        const list = meetings(s, c), n = hungerOf(list), red = list.some(m => m.kind === "sting");
        if (n > f.lit) s.emit("lit", { n }); if (red && !f.red) s.emit("warn");
        f.lit = n; f.red = red; s.note = n > 2 ? (s.rest > 0 ? "×" + n + " = " + 10 * n * n : "×" + n + " wakes the carp") : n > 1 ? "×2 = 40" : "";
      } else { f.lit = 0; f.red = false; s.note = ""; }
      if (!i.down) {
        if (i.released && big && !s.over) { f.phase = "slap"; f.t = 0; }
        else { s.fold = null; s.emit("letgo", { x: i.x, y: i.y }); }
        s.note = "";
      }
    } else if (f) {
      f.t += dt;
      if (f.phase === "slap" && f.t >= SLAP) land(s);
      else if (f.phase === "hold" && f.t >= HOLD) { f.phase = "open"; f.t = 0; s.emit("spring"); }
      else if (f.phase === "open" && f.t >= OPEN) s.fold = null;
    }
    // Dusk comes on faster the longer the night has gone.
    if (!s.over) { s.meter = Math.max(0, s.meter - dt * s.k.drain * (1 + s.t / 40 + Math.pow(s.t / 55, 3))); if (s.meter <= 0) s.end("The frogs went hungry and slipped away."); }
    s.heat = clamp(.18 + s.t / 150 + s.glory * .35, 0, 1);
  },
  draw(g, s) {
    night(g, s);
    const f = s.fold, shape = f && Math.hypot(f.bx - f.ax, f.by - f.ay) >= SHORT ? crease(f) : null;
    let turn = 0, lift = 0;
    if (shape) {
      if (f.phase === "drag") { turn = 1; lift = .55 + .45 * Math.max(0, 1 - f.t * 7); }
      else if (f.phase === "slap") { turn = 1; lift = .55 * (1 - Math.pow(f.t / SLAP, 2)); }
      else if (f.phase === "hold") { turn = 1; lift = Math.sin(f.t / HOLD * Math.PI) * .08; }
      else { const p = f.t / OPEN; turn = 1 - p * p * (3 - 2 * p); lift = Math.sin(p * Math.PI); }
    }
    const whole = SHEET.map(([x, y]) => ({ x, y })), stay = shape ? cut(shape, 1) : whole, flap = shape ? cut(shape, -1) : [];
    const lifted = p => shape && side(shape, p) < 0;
    // The sheet lies on the night, so it casts a shadow of its own.
    g.save(); g.translate(0, 9); path(g, stay); g.fillStyle = "#0009"; g.fill(); g.restore();
    g.save(); path(g, stay); g.clip(); water(g, s);
    for (const q of s.frogs) if (!q.from && !lifted(q)) pad(g, q.x, q.y, q.id * 1.7);
    g.restore(); path(g, stay); g.strokeStyle = "#9ff5e8aa"; g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke();

    if (shape && flap.length > 2) {
      const turned = flap.map(p => over(shape, p, turn)), far = Math.max(60, ...flap.map(p => -side(shape, p))), c = shape;
      if (lift > 0) { g.save(); g.translate(lift * 14, lift * 22); path(g, turned); g.fillStyle = "rgba(1,6,20,.4)"; g.fill(); g.restore(); }
      const reach = far * Math.max(.25, Math.abs(Math.cos(turn * Math.PI))), dir = turn > .5 ? 1 : -1;
      const paper = g.createLinearGradient(c.mx, c.my, c.mx + c.nx * reach * dir, c.my + c.ny * reach * dir);
      if (turn > .5) { paper.addColorStop(0, "#2f7480"); paper.addColorStop(Math.min(.2, 22 / reach), "#d5f3e4"); paper.addColorStop(Math.min(.45, 80 / reach), "#8fc9c0"); paper.addColorStop(1, "#579ca6"); }
      else { paper.addColorStop(0, "#1c7f86"); paper.addColorStop(.15, "#2a9a9a"); paper.addColorStop(1, "#0d3f5c"); }
      path(g, turned); g.fillStyle = paper; g.globalAlpha = turn > .5 ? .7 : .93; g.fill(); g.globalAlpha = 1; g.strokeStyle = f.red ? "#ff4d63" : "#e8fff8"; g.lineWidth = f.red ? 4 : 2; g.stroke();
      if (turn > .5) {
        g.save(); path(g, turned); g.clip();
        // Faint folds and fibres, so it reads as paper.
        for (let n = 1; n < 9; n++) { const u = n * far / 8; line(g, [{ x: c.mx + c.nx * u - c.ny * 600, y: c.my + c.ny * u + c.nx * 600 }, { x: c.mx + c.nx * u + c.ny * 600, y: c.my + c.ny * u - c.nx * 600 }], "#ffffff24", 1); }
        // Printed waves, the other face of the pond.
        for (let n = 0; n < 16; n++) { const x = (n * 67 + 23) % 400, y = T + (n * 97) % (B - T); g.beginPath(); g.arc(x, y, 13, Math.PI * 1.1, Math.PI * 1.9); g.strokeStyle = "#0f5a6a38"; g.lineWidth = 2; g.stroke(); }
        g.restore();
      }
      // The crease catches the moon.
      const ends = flap.filter(p => Math.abs(side(c, p)) < .5); if (ends.length >= 2) { line(g, ends.slice(0, 2), "#ffffff", 3); for (const p of ends.slice(0, 2)) glow(g, p.x, p.y, 34, "#dffff6", .7); g.save(); g.globalCompositeOperation = "lighter"; line(g, ends.slice(0, 2), "#8ff5e040", 13); g.restore(); }
    }

    // Who stays is drawn over the paper, so it can be seen through it.
    let near = null; const lookAt = q => { let best = null; for (const o of s.flies) { const d = Math.hypot(o.x - q.x, o.y - q.y); if (!best || d < best.d) best = { d, x: o.x - q.x, y: o.y - q.y }; } return best ?? { x: 0, y: -1 }; };
    const faded = p => { g.globalAlpha = 1; if (!lifted(p)) return p; return null; };
    for (const q of s.frogs) if (faded(q)) frogBody(g, s, q, q.x, q.y, lookAt(q));
    for (const q of s.flies) if (faded(q) || s.t < q.still) {
      g.globalAlpha = 1; flyBody(g, s, q, q.x, q.y);
      if (s.t < q.still) { g.beginPath(); g.arc(q.x, q.y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * (q.still - s.t) / CLING); g.strokeStyle = "#eaff70cc"; g.lineWidth = 2.4; g.stroke(); } // it clings until its ring has run out
    }
    for (const q of s.wasps) if (faded(q)) waspBody(g, s, q, q.x, q.y);
    if (shape) {
      // Who is lifted rides the flap. It is drawn whole where it will come down, with the arc
      // it will travel, so nothing has to be imagined.
      for (const [list, kind] of [[s.flies, "fly"], [s.wasps, "wasp"], [s.frogs, "frog"]]) for (const q of list) {
        if (!lifted(q) || s.t < q.born - .4) continue;
        const p = over(shape, q, turn);
        if (s.t < q.still) { g.globalAlpha = .45; disc(g, p.x, p.y, 5, "#d8ff5c"); g.globalAlpha = 1; continue; } // it stays below; only its print comes along, for a frog to catch
        if (f.phase === "drag") {
          g.globalAlpha = .5; ring(g, q.x, q.y, kind === "frog" ? 20 : 9, "#bfeee6", 1.5);
          const bow = Math.min(70, Math.hypot(p.x - q.x, p.y - q.y) * .25);
          g.globalAlpha = kind === "fly" ? .4 : .95; g.setLineDash([1, 8]); g.lineDashOffset = -s.real * 30; g.beginPath(); g.moveTo(q.x, q.y); g.quadraticCurveTo((q.x + p.x) / 2, (q.y + p.y) / 2 - bow * 2, p.x, p.y); g.strokeStyle = kind === "wasp" ? "#ff5a6a" : kind === "frog" ? "#b4ff8a" : "#f4ffb0"; g.lineWidth = kind === "fly" ? 2.5 : 4.5; g.lineCap = "round"; g.stroke(); g.setLineDash([]);
          g.globalAlpha = 1; disc(g, p.x, p.y, kind === "frog" ? 24 : kind === "wasp" ? 17 : 10, "#04202c80");
        }
        if (kind === "frog") frogBody(g, s, q, p.x, p.y, { x: 0, y: -1 }); else if (kind === "fly") flyBody(g, s, q, p.x, p.y); else waspBody(g, s, q, p.x, p.y);
      }
    }
    tongues(g, s);
    if (shape && f.phase === "drag") {
      let meals = 0; const seen = new Set();
      for (const m of meetings(s, shape, 26)) {
        const to = over(shape, m.lifted), at = m.stay, on = m.gap <= (m.kind === "meal" ? EAT : m.kind === "sting" ? STING : CLASH), color = m.kind === "sting" ? "#ff3552" : m.kind === "clash" ? "#c58bff" : "#ffe45c";
        if (!on) { if (m.kind === "meal") { g.setLineDash([3, 5]); line(g, [to, at], "#ffe45ccc", 2); g.setLineDash([]); ring(g, at.x, at.y, 24, "#ffe45c66", 1.5); } continue; }
        // Big enough to show round a thumb.
        const beat = Math.sin(s.real * 14) * 3; ring(g, at.x, at.y, 33 + beat, "#04202ccc", 8); ring(g, at.x, at.y, 33 + beat, color, 4);
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + s.real * 2; const ray = [{ x: at.x + Math.cos(a) * 40, y: at.y + Math.sin(a) * 40 }, { x: at.x + Math.cos(a) * (51 + beat * 2), y: at.y + Math.sin(a) * (51 + beat * 2) }]; line(g, ray, "#04202ccc", 6); line(g, ray, color, 3); }
        if (m.kind === "meal" && !seen.has(m.b.id)) { seen.add(m.b.id); meals += m.b.gold ? 2 : 1; near = at; }
      }
      if (meals > 1 && near) { const y = near.y > 190 ? near.y - 66 : near.y + 66, x = clamp(near.x, 44, 356); g.font = "900 " + (24 + meals * 5) + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeStyle = "#06283a"; g.strokeText("×" + meals, x, y); g.fillStyle = "#ffe45c"; g.fillText("×" + meals, x, y); }
    }
    // Where the thumb took hold.
    if (f?.phase === "drag") { ring(g, f.ax, f.ay, 11, "#ffffffcc", 2); disc(g, f.ax, f.ay, 3, "#fff"); g.setLineDash([2, 9]); line(g, [{ x: f.ax, y: f.ay }, { x: f.bx, y: f.by }], "#ffffff70", 2.5); g.setLineDash([]); ring(g, f.bx, f.by, 30, "#ffffff80", 2); }
    // Before the first fold, a light shows the way: take this, put it there.
    if (!s.folds && !f) {
      const t = (s.real * .7) % 1.4, p = Math.min(1, t), a = s.flies[0], b = s.frogs[0];
      if (a && b) { const u = p * p * (3 - 2 * p), x = mix(a.x, b.x, u), y = mix(a.y, b.y, u); g.setLineDash([2, 10]); line(g, [a, b], "#ffffff55", 3); g.setLineDash([]); ring(g, a.x, a.y, 20, "#ffffffaa", 2); glow(g, x, y, 34, "#ffffff", .8); disc(g, x, y, 9, "#ffffffcc"); }
    }
    // Three or more in hand: the carp stirs right under the meal, before the thumb has let go.
    if (shape && f.phase === "drag" && f.lit > 2 && s.rest <= 0 && near) { const beat = .5 + .5 * Math.sin(s.real * 11); glow(g, near.x, near.y, 150 + beat * 30, "#ff9a30", .4 + beat * .2); g.globalAlpha = .5 + beat * .3; ring(g, near.x, near.y, 70 + beat * 8, "#ffc060", 3); ring(g, near.x, near.y, 96 + beat * 14, "#ffc06080", 2); g.globalAlpha = 1; }
    leap(g, s);
  },
  fx: {
    grab(k, e) { k.sound("swish", .15); k.ring(e.x, e.y, 30, "#ffffff", 3, .25); k.buzz(5); },
    rustle(k) { k.sound("swish", .05); },
    letgo(k, e) { k.sound("drop", 2, .08); k.ring(e.x, e.y, 34, "#9ff5e8", 2, .4); },
    lit(k, e) { if (e.n > 1) k.sound("chord", [e.n * 2 + 1, e.n * 2 + 3, e.n * 2 + 6].slice(0, Math.min(3, e.n)), .11, .03); else k.sound("pluck", 7, .12); k.buzz(6 * e.n); },
    warn(k) { k.sound("thud", .1); k.buzz(18, 30, 18); },
    slap(k, e) {
      k.sound("thud", .25 + Math.min(.7, e.n * .22)); k.sound("snap", .35); k.shake(2.5 + e.n * 2); k.buzz(12);
      // Spray flies off both sides of the crease.
      for (let i = -3; i <= 3; i++) { const x = e.x - e.ny * i * 46, y = e.y + e.nx * i * 46; k.burst(x, y, "#bffaf0", { n: 3, speed: 110, size: 2.8, life: .5 }); if (i % 2 === 0) k.ring(x, y, 28, "#d9fff8", 1.6, .45); }
    },
    meal(k, e) { k.sound("note", 4 + e.i * 2, .24, .4); k.sound("gulp", .2 + e.i * .2); k.burst(e.x, e.y, e.gold ? "#ffb627" : "#d8ff5c", { n: 14, speed: 230, size: 5 }); k.ring(e.x, e.y, 46, "#fff6b0", 4); },
    stir(k) { k.sound("drop", 0, .14); k.sound("chord", [5, 12], .05, .12); },
    school(k, e) { k.sound("chord", [12, 14, 16], .03, .07); k.ring(e.x, e.y, 44, "#eaff90", 2, .6); },
    swallow(k, e) { k.sound("gulp", .9); k.say(e.x, e.y, "+15", "#ffd9a0", 20); k.buzz(20); },
    splash(k, e) { k.sound("chord", [0, 4, 7, 12, 16, 19], .09, .05); k.sound("thud", 1); k.sound("swish", 1); k.shake(10); k.flash("#ffd080", .16); for (let i = 0; i < 4; i++) k.burst(40 + i * 107, 730, "#bffaf0", { n: 9, speed: 260, size: 5, dir: -Math.PI / 2, wide: 1.2, pull: 500, life: 1 }); k.buzz(40, 30, 60); },
    feast(k, e) {
      k.say(e.x, e.y - 34, "+" + e.gain, e.n > 1 ? "#ffe45c" : "#ffffff", 20 + e.n * 8);
      if (e.n >= 2) { k.sound("chord", [5, 7, 9, 12, 14].slice(0, e.n + 1), .1, .07); k.flash("#fff2a0", .08 + .05 * e.n); k.ring(e.x, e.y, 90 + e.n * 40, "#ffe45c", 7, .6); k.burst(e.x, e.y, "#fff3a0", { n: e.n * 16, speed: 300 + e.n * 50, size: 6, life: .8 }); k.buzz(20, 40, 30); }
      if (e.n >= 3) { k.say(200, 150, e.woke ? "THE CARP!" : e.n >= 5 ? "GLUTTONY" : "FEAST", "#ffe9b0", 40); k.shake(12); k.sound("chord", [5, 9, 12, 17, 21], .08, .11); }
    },
    clash(k, e) { k.sound("snap", .9); k.sound("chord", [6, 11], .12, .05); k.burst(e.x, e.y, "#d9a8ff", { n: 30, speed: 330, size: 5 }); k.ring(e.x, e.y, 70, "#c58bff", 5); k.say(e.x, e.y - 28, "+10", "#e4c6ff", 24); },
    sting(k, e) { k.sound("bad"); k.shake(14); k.flash("#ff2f48", .38); k.burst(e.x, e.y, "#ff5668", { n: 24, speed: 310, size: 6 }); k.say(e.x, e.y - 30, "Stung!", "#ff9aa5", 26); k.buzz(80); },
    empty(k, e) { k.sound("drop", 1, .1); k.ring(clamp(e.x, 40, 360), clamp(e.y, 120, 720), 60, "#9ff5e8", 2, .5); },
    spring(k) { k.sound("swish", .5); },
    hop(k, e) { k.sound("drop", 6, .05); k.ring(e.x, e.y, 34, "#9ff5e8", 1.5, .4); },
    plop(k, e) { k.sound("drop", 3, .08); k.ring(e.x, e.y, 46, "#c8fff4", 2, .55); },
    buzzin(k) { k.sound("tick", .1); },
    settle(k, e) { if (e.i === 1) k.sound("pluck", 9, .08); k.ring(e.x, e.y, 26, "#eaff90", 2, .4); },
  },
  // Take any one thing and put it on any other, or anywhere at all, or wait.
  moves(s, input, r) {
    const drag = (a, b) => ({ path: [[0, a.x, a.y], [.2, b.x, b.y], [.24, b.x, b.y]], lift: true });
    const pairs = [];
    for (const q of s.frogs) for (const o of [...s.flies, ...s.wasps]) pairs.push(r() < .5 ? [q, o] : [o, q]);
    for (let i = 0; i < s.wasps.length; i++) for (let j = i + 1; j < s.wasps.length; j++) pairs.push([s.wasps[i], s.wasps[j]]);
    // The middle of a bunch of fireflies is as natural a place to aim at as any one of them.
    const bunches = [];
    for (const q of s.flies) { const mates = s.flies.filter(o => Math.hypot(o.x - q.x, o.y - q.y) < 46); if (mates.length > 2) bunches.push({ x: mates.reduce((t, o) => t + o.x, 0) / mates.length, y: mates.reduce((t, o) => t + o.y, 0) / mates.length }); }
    const list = [];
    for (let i = 0; i < 6 && bunches.length; i++) { const q = r.pick(bunches), f = r.pick(s.frogs); list.push(r() < .5 ? drag(f, q) : drag(q, f)); }
    while (pairs.length && list.length < 26) list.push(drag(...pairs.splice(r.int(pairs.length), 1)[0]));
    // One firefly put down beside another makes a bunch for later.
    for (let i = 0; i < 5 && s.flies.length > 1; i++) list.push(drag(r.pick(s.flies), r.pick(s.flies)));
    for (let i = 0; i < 8; i++) list.push(drag({ x: r.in(20, 380), y: r.in(120, 730) }, { x: r.in(20, 380), y: r.in(120, 730) }));
    for (const time of [.12, .2, .3, .4, .55, .7, .85, 1]) list.push({ path: [[time, null, null]], lift: true });
    return list;
  },
  worth: s => s.meter * 90 + s.hearts * 35 + 6 * Math.min(4, Math.max(0, ...s.flies.map(q => s.flies.filter(o => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 40).length))),
  tricks: {
    // Folds from a corner or an edge, again and again, without a glance.
    "fold corners": (s, m) => { const k = m.n % 50, n = Math.floor(m.n / 50) % 4, ax = n % 2 ? 380 : 20, ay = n < 2 ? 120 : 730, q = Math.min(1, k / 24); return { down: k < 30, x: mix(ax, 200, q), y: mix(ay, 420, q) }; },
    "fold in half": (s, m) => { const k = m.n % 50, n = Math.floor(m.n / 50) % 4, a = [[20, 420], [200, 730], [380, 420], [200, 120]][n], q = Math.min(1, k / 24); return { down: k < 30, x: mix(a[0], 400 - a[0], q), y: mix(a[1], 844 - a[1], q) }; },
    // Flicks the whole pond to the left, then up, and folds that corner onto the next frog, whoever may be in it.
    "sweep into a corner": (s, m) => { const k = m.n % 40, n = Math.floor(m.n / 40), q = Math.min(1, k / 20); if (!k) { const f = s.frogs[Math.floor(n / 3) % s.frogs.length]; m.go = n % 3 === 0 ? [68, 420, 10, 420] : n % 3 === 1 ? [200, 163, 200, 105] : f ? [POND.x0 + 6, POND.y0 + 6, f.x, f.y] : null; } return m.go ? { down: k < 25, x: mix(m.go[0], m.go[2], q), y: mix(m.go[1], m.go[3], q) } : { down: false }; },
    // Rolls the pond up into one corner in five exact folds, and lays that corner on the next frog. The strongest hand that never looks.
    "roll up the pond": (s, m) => { const k = m.n % 40, n = Math.floor(m.n / 40), q = Math.min(1, k / 20); if (!k) { const f = s.frogs[Math.floor(n / 6) % s.frogs.length]; m.go = [[207, 420, 87, 420], [200, 387, 200, 267], [116, 420, 36, 420], [200, 239, 200, 159], [200, 186, 200, 126]][n % 6] ?? (f ? [60, 150, f.x, f.y] : null); } return m.go ? { down: k < 25, x: mix(m.go[0], m.go[2], q), y: mix(m.go[1], m.go[3], q) } : { down: false }; },
    // Three slanting folds that carry the pond far out over the edge, each after the last one's fireflies are loose again, then the corner onto the next frog.
    "three slanting folds": (s, m) => { const k = m.n % 482, n = [0, 191, 382, 432].findLastIndex(from => k >= from), at = k - [0, 191, 382, 432][n], q = Math.min(1, at / 20); if (!at) { const f = s.frogs[Math.floor(m.n / 482) % s.frogs.length]; m.go = [[243, 129, 298, 83], [118, 702, 65, 750], [84, 166, 31, 118]][n] ?? (f ? [360, 387, f.x, f.y] : null); } return m.go ? { down: at < 25, x: mix(m.go[0], m.go[2], q), y: mix(m.go[1], m.go[3], q) } : { down: false }; },
    // Puts a firefly on a frog without looking at anything else.
    "first fly to first frog": (s, m) => { const k = m.n % 40; if (!k) { m.a = s.flies[0] && { x: s.flies[0].x, y: s.flies[0].y }; m.b = s.frogs[Math.floor(m.n / 40) % s.frogs.length]; m.b = m.b && { x: m.b.x, y: m.b.y }; } if (!m.a || !m.b) return { down: false }; const q = Math.min(1, k / 20); return { down: k < 25, x: mix(m.a.x, m.b.x, q), y: mix(m.a.y, m.b.y, q) }; },
  },
};
