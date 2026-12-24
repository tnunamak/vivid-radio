// A night pond of sleeping jellies. A drop sends a ring that turns back once at the bank.
// One ring only rocks them. Where two rings cross, the crossing is a bead of light that runs
// on across the water, and every jelly it runs through wakes and sings.
import { TAU, clamp, tenth } from "../kit/run.mjs";
import { tap, rest } from "../kit/mind.mjs";
import { disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";

export const L = 8, R = 392, T = 100, B = 752;
const HUES = ["#4fe8ff", "#ff7ac8", "#ffd166", "#9d8cff", "#6dffa8", "#cfe6ff"], J = 16.5, MOTHER = { x: 200, y: 430 }, STIR = 2.2;
const FULL = 18;

// A ring and its four reflections are five circles. The first is the drop itself.
function circles(q, r, out) {
  out.push({ x: q.x, y: q.y, r, q, echo: false },
    { x: 2 * L - q.x, y: q.y, r, q, echo: true }, { x: 2 * R - q.x, y: q.y, r, q, echo: true },
    { x: q.x, y: 2 * T - q.y, r, q, echo: true }, { x: q.x, y: 2 * B - q.y, r, q, echo: true });
  return out;
}
const radius = (s, q) => 8 + (s.t - q.t) * s.k.speed;

// How close the crossing of two fronts is to a point: e is how far each front is past it.
// Two echoes never count, or the pond would be all crossings and none of them yours.
function meets(a, b, x, y, grip) {
  if (a.q.id === b.q.id || (a.echo && b.echo)) return false;
  const e1 = Math.hypot(x - a.x, y - a.y), e2 = Math.hypot(x - b.x, y - b.y), u = e1 - a.r, v = e2 - b.r;
  if (Math.abs(u) > grip || Math.abs(v) > grip) return false;
  const c = ((x - a.x) * (x - b.x) + (y - a.y) * (y - b.y)) / (e1 * e2 || 1);
  // Fronts travelling almost together make no crossing. Head on, they simply clap.
  if (c > .84) return false;
  if (c < -.8) return Math.abs(u) < grip * .65 && Math.abs(v) < grip * .65;
  return (u * u + v * v - 2 * u * v * c) / (1 - c * c) < grip * grip;
}
// Where two circles cross, inside the pond. Only for the eye.
function beads(a, b, each) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 1 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return;
  const m = (a.r * a.r - b.r * b.r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a.r * a.r - m * m));
  const c = (a.r * a.r + b.r * b.r - d * d) / (2 * a.r * b.r); if (c > .84) return;
  for (const side of [-1, 1]) {
    const x = a.x + (dx * m - side * dy * h) / d, y = a.y + (dy * m + side * dx * h) / d;
    if (x >= L && x <= R && y >= T && y <= B) each(x, y, side);
  }
}

const need = s => s.t < s.k.night ? 3 : s.t < s.k.night * 2.2 ? 4 : 5;

// Jellies sleep in schools: rows to sweep, arcs that fit a ring, knots to crack at once.
function school(s, kind) {
  for (let tries = 0; tries < 30; tries++) {
    const cx = s.r.in(70, 330), cy = s.r.in(T + 70, B - 110), a = s.r.in(0, TAU), spots = [];
    if (kind === "row") { const n = 5, gap = s.r.in(42, 50), tilt = s.r.pick([0, Math.PI / 2, .55, -.55]); for (let i = 0; i < n; i++) spots.push([cx + Math.cos(tilt) * (i - 2) * gap, cy + Math.sin(tilt) * (i - 2) * gap]); }
    else if (kind === "arc") { const n = 5, r = s.r.in(70, 100); for (let i = 0; i < n; i++) spots.push([cx + Math.cos(a + i * .55) * r, cy + Math.sin(a + i * .55) * r]); }
    else if (kind === "knot") for (let i = 0; i < 3; i++) spots.push([cx + Math.cos(a + i * TAU / 3) * 24, cy + Math.sin(a + i * TAU / 3) * 24]);
    else spots.push([cx, cy]);
    if (!spots.every(([x, y]) => x > L + 20 && x < R - 20 && y > T + 24 && y < B - 30 && s.jellies.every(q => Math.hypot(q.x - x, q.y - y) > 40))) continue;
    const hue = s.r.int(5);
    spots.forEach(([x, y], i) => s.jellies.push({ x: tenth(x), y: tenth(y), vx: 0, vy: 0, dx: s.r.in(-5, 5), dy: s.r.in(-4, 4), id: s.next++, hue, born: s.t + i * .08, rock: 0, lamp: false }));
    return true;
  }
  return false;
}
function fill(s) {
  const want = Math.max(s.k.fewest, s.k.many - Math.floor(s.t / 22));
  for (let guard = 0; s.jellies.length < want && guard < 6; guard++) {
    if (!school(s, s.r.pick(["row", "arc", "knot", "row", "lone"]))) continue;
    // Now and then one sleeps with a lantern in it. Wake it and it drops a ring of its own.
    if (++s.schools % 4 === 0 && !s.jellies.some(q => q.lamp)) s.jellies.at(-1).lamp = true;
  }
}

function drop(s, x, y, gift) {
  const q = { id: s.next++, x: tenth(clamp(x, L + 6, R - 6)), y: tenth(clamp(y, T + 6, B - 6)), t: s.t, hue: gift === "deep" ? 5 : gift ? 2 : s.hue++ % 5, far: gift === "deep" ? 600 : s.k.reach };
  // The pond holds three rings. A fourth smooths the oldest away.
  s.rings.push(q); while (s.rings.length > (gift ? 4 : 3)) s.rings.shift();
  s.emit("splash", { x: q.x, y: q.y, hue: q.hue, gift: !!gift, n: s.hue % 5 });
}

// Every jelly the same two drops wake is worth more than the last: n of them make n squared.
function burst(s, q, key) {
  let g = s.pairs.find(p => p.key === key);
  if (!g) { s.pairs.push(g = { key, n: 0, t: s.t, paid: false }); if (s.pairs.length > 12) s.pairs.shift(); }
  g.n++; g.t = s.t; s.group = g; const gain = g.n * 2 - 1; s.score += gain; s.woken++;
  s.meter = Math.min(1, s.meter + .2);
  s.wakes.push({ x: q.x, y: q.y, t: s.t, hue: q.hue });
  s.emit("burst", { x: q.x, y: q.y, n: g.n, hue: q.hue, note: Math.min(14, 3 + g.n * 1) });
  if (g.n >= need(s) && !g.paid) { g.paid = true; if (s.drops < FULL) s.drops++; s.emit("back", { x: q.x, y: q.y }); }
  if (g.n === 5 || g.n === 8 || g.n === 11) { s.stop = .09; s.emit("great", { x: q.x, y: q.y, n: g.n }); }
  if (q.lamp) { drop(s, q.x, q.y, true); s.emit("lantern", { x: q.x, y: q.y }); }
}

// Far below: a jelly as wide as the pond. Its light grows with every sleeper you wake.
function mother(g, s) {
  const full = s.stir ? 1 : clamp(1 - (s.rouse - s.woken) / (s.rouse > 14 ? 30 : 14), 0, 1), ring0 = s.rings.find(q => q.hue === 5), after = ring0 ? clamp(1 - (s.t - ring0.t) / 2.5, 0, 1) : 0;
  const up = s.stir ? clamp(1 - (s.stir - s.t) / STIR, 0, 1) : after, lit = .05 + .09 * full + .22 * up, { x } = MOTHER, y = MOTHER.y + Math.sin(s.real * .5) * 7 - up * 8, w = 128 * (1 + .04 * Math.sin(s.real * .8) + up * .1);
  glow(g, x, y - 20, 230, "#3a7fb8", lit * 1.3);
  g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  for (let i = -5; i <= 5; i++) { const sway = Math.sin(s.real * .7 + i * .9) * 16; g.beginPath(); g.moveTo(x + i * 21, y + 26); g.bezierCurveTo(x + i * 24 + sway, y + 90, x + i * 17 - sway, y + 150, x + i * 22 + sway * 1.4, y + 215 - Math.abs(i) * 14); g.strokeStyle = "#7fc8ff"; g.globalAlpha = lit * .8; g.lineWidth = 5 - Math.abs(i) * .5; g.stroke(); }
  g.beginPath(); g.moveTo(x - w, y + 28); g.bezierCurveTo(x - w, y - w * 1.05, x + w, y - w * 1.05, x + w, y + 28); for (let i = 0; i < 7; i++) g.quadraticCurveTo(x + w - (i + .5) * w * 2 / 7, y + 48, x + w - (i + 1) * w * 2 / 7, y + 28); g.closePath();
  g.globalAlpha = lit * .55; g.fillStyle = "#4a9fe0"; g.fill(); g.globalAlpha = lit * 2; g.strokeStyle = "#9fdcff"; g.lineWidth = 2; g.stroke();
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .78; g.globalAlpha = lit * 1.1; g.beginPath(); g.ellipse(x + Math.cos(a) * 27, y - 40 + Math.sin(a) * 18, 21, 13, a, 0, TAU); g.stroke(); }
  // Its eyes come open as it stirs.
  for (const side of [-1, 1]) { const ex = x + side * 56, ey = y + 2; g.globalAlpha = Math.min(1, lit * 3.2); g.beginPath(); if (up > .25) { g.ellipse(ex, ey, 13, 13 * clamp((up - .25) * 1.8, 0, 1), 0, 0, TAU); g.fillStyle = "#e8fbff"; g.fill(); disc(g, ex, ey, 5 * clamp((up - .25) * 1.8, 0, 1), "#0a2540"); } else { g.arc(ex, ey - 4, 12, .2 * Math.PI, .8 * Math.PI); g.strokeStyle = "#bfe8ff"; g.lineWidth = 2.4; g.stroke(); } }
  g.restore();
  // Its ring will start here. Have yours ready to cross it.
  if (s.stir) { const left = s.stir - s.t; for (let i = 0; i < 3; i++) { const p = (s.real * 1.3 + i / 3) % 1; g.globalAlpha = p * .6 * up; ring(g, x, MOTHER.y, 70 * (1 - p) + 6, "#e8f6ff", 2); } g.globalAlpha = 1; disc(g, x, MOTHER.y, 3 + up * 5, "#ffffff"); g.beginPath(); g.arc(x, MOTHER.y, 16, -Math.PI / 2, -Math.PI / 2 + TAU * left / STIR); g.strokeStyle = "#ffffff"; g.lineWidth = 3; g.stroke(); }
}

export default {
  id: "splash", name: "Second Splash", how: "Tap twice. Where the rings cross, jellies wake.", tip: "Hold before you let go: the dotted path shows where the crossing will run.", tint: "#0d3a55",
  music: { root: -5, bpm: 96 }, bloom: .75, cover: .5, demo: 1, unseen: ["k", "next", "hue"],
  tune: { speed: [160, 100, 260], reach: [330, 200, 560], grip: [15, 8, 30], drops: [15, 4, 18], tide: [6, 2, 20], night: [40, 10, 200], gather: [.3, 0, 1], many: [17, 6, 26], fewest: [11, 4, 20] },
  begin(s) {
    Object.assign(s, { rings: [], jellies: [], wakes: [], drops: s.k.drops, meter: 1, next: 1, hue: 0, schools: 0, woken: 0, group: { n: 0, t: -9, paid: false }, rouse: 14, stir: 0, pairs: [], queued: null, ready: 0, heat: .15, best: 0 });
    // The first night is laid out so that the very first two taps find something.
    for (let i = 0; i < 5; i++) s.jellies.push({ x: 104 + i * 48, y: 330 + Math.abs(i - 2) * 9, vx: 0, vy: 0, dx: 0, dy: 0, id: s.next++, hue: 0, born: -2, rock: 0, lamp: false });
    s.jellies.forEach(q => q.born = -2); fill(s);
  },
  step(s, input, dt) {
    // A drop takes a moment to gather. A tap that comes early is kept and falls as soon as it can.
    if (input.released) s.queued = { x: input.x, y: input.y };
    else if (input.pressed) s.emit("aim", { x: input.x, y: input.y });
    if (s.queued && s.t >= s.ready) { if (s.drops > 0) { s.drops--; s.ready = s.t + s.k.gather; drop(s, s.queued.x, s.queued.y); } s.queued = null; }
    const all = [];
    for (const q of s.rings) circles(q, radius(s, q), all);
    const step = s.k.speed * dt, grip = s.k.grip, hit = [], near = [];
    for (const q of s.jellies) {
      q.x += (q.dx + q.vx) * dt; q.y += (q.dy + q.vy) * dt; const d = Math.exp(-2.4 * dt); q.vx *= d; q.vy *= d; q.rock *= Math.exp(-3 * dt);
      if (q.x < L + 18) { q.x = L + 18; q.dx = Math.abs(q.dx); q.vx = Math.abs(q.vx); } else if (q.x > R - 18) { q.x = R - 18; q.dx = -Math.abs(q.dx); q.vx = -Math.abs(q.vx); }
      if (q.y < T + 20) { q.y = T + 20; q.dy = Math.abs(q.dy); q.vy = Math.abs(q.vy); } else if (q.y > B - 22) { q.y = B - 22; q.dy = -Math.abs(q.dy); q.vy = -Math.abs(q.vy); }
      if (s.t < q.born + .5) continue;
      near.length = 0;
      for (const c of all) {
        const ax = q.x - c.x, ay = q.y - c.y, far = Math.hypot(ax, ay), past = c.r - far;
        if (past >= 0 && past < step) {
          const push = (c.echo ? 16 : 34) * (1 - c.r / c.q.far * .6); q.vx += ax / (far || 1) * push; q.vy += ay / (far || 1) * push; q.rock = 1;
          if (!c.echo) s.emit("touch", { x: q.x, y: q.y, note: 1 + Math.round((B - q.y) / (B - T) * 9), hue: c.q.hue });
        }
        if (Math.abs(past) <= grip) near.push(c);
      }
      for (let a = 1; a < near.length; a++) { let done = false; for (let b = 0; b < a; b++) if (meets(near[a], near[b], q.x, q.y, grip)) { const m = near[a].q.id, n = near[b].q.id; hit.push([q, Math.min(m, n) * 100000 + Math.max(m, n)]); done = true; break; } if (done) break; }
    }
    if (hit.length) { s.jellies = s.jellies.filter(q => !hit.some(h => h[0] === q)); for (const [q, key] of hit) burst(s, q, key); }
    s.rings = s.rings.filter(q => radius(s, q) < q.far);
    // Under the pond the old one sleeps. Enough waking below stirs it, and its ring fills the night.
    if (!s.stir && s.woken >= s.rouse) { s.stir = s.t + STIR; s.emit("stir"); }
    if (s.stir && s.t >= s.stir) { s.stir = 0; s.rouse = s.woken + 30; drop(s, MOTHER.x, MOTHER.y, "deep"); s.meter = 1; s.emit("deep", MOTHER); }
    s.wakes = s.wakes.filter(q => s.t - q.t < 2.4);
    if (s.jellies.length < Math.max(s.k.fewest, s.k.many - Math.floor(s.t / 22)) - 3) fill(s);
    // The tide takes a drop if the pond lies quiet too long, faster as the night goes on.
    s.meter -= dt / Math.max(2.5, s.k.tide - s.t / 40);
    if (s.meter <= 0) { s.meter = 1; if (s.drops > 0) { s.drops--; s.emit("dry"); } }
    if (s.drops <= 0 && !s.rings.length) s.end(s.woken > 40 ? "Your last drop fell, and the pond went back to sleep." : "Out of drops. Cross two rings to earn more.");
    const live = s.t - s.group.t < 1;
    s.best = Math.max(s.best, s.group.n);
    s.heat = clamp(.12 + s.t / 150 + (live ? s.group.n * .1 : 0), 0, 1);
    s.note = live && s.group.n > 1 ? "×" + s.group.n : "wake " + need(s) + " for a drop";
  },
  draw(g, s, input) {
    sky(g, s, "#030a18", "#041426", "#062238", "#052a37");
    // The moon lies on the water.
    glow(g, 326, 176, 110, "#5a7bbd", .3); glow(g, 326, 176, 34, "#e8f0ff", .35);
    for (let i = 0; i < 7; i++) { const y = 154 + i * 8 + Math.abs(i - 3), w = 30 - (i - 3) * (i - 3) * 2.4, x = 326 + Math.sin(s.real * 1.3 + i * 2.1) * 7; g.globalAlpha = .2 - Math.abs(i - 3) * .03; line(g, [{ x: x - w, y }, { x: x + w, y }], "#dbe8ff", 2.2); }
    g.globalAlpha = 1; mother(g, s);
    for (let i = 0; i < 60; i++) { const x = (i * 97.3) % 384 + 8, y = T + (i * i * 7.7 + i * 53) % 650; g.globalAlpha = .1 + .12 * Math.sin(s.real * .9 + i * 2.4); disc(g, x, y, i % 9 ? .8 : 1.5, "#a9d4ff"); }
    g.globalAlpha = 1;
    const all = [];
    for (const q of s.rings) circles(q, radius(s, q), all);
    g.save(); g.beginPath(); g.rect(L, T, R - L, B - T); g.clip(); g.globalCompositeOperation = "lighter";
    // Each ring is a wave: a bright lip with two softer swells behind it.
    for (const c of all) {
      const fade = clamp((c.q.far - c.r) / 150, 0, 1) * (c.echo ? .5 : 1), hue = HUES[c.q.hue];
      g.globalAlpha = .1 * fade; ring(g, c.x, c.y, c.r - 5, hue, 16);
      g.globalAlpha = .85 * fade; ring(g, c.x, c.y, c.r, hue, c.echo ? 1.6 : 2.8);
      if (c.r > 14) { g.globalAlpha = .3 * fade; ring(g, c.x, c.y, c.r - 11, hue, 1.4); }
      if (c.r > 26) { g.globalAlpha = .14 * fade; ring(g, c.x, c.y, c.r - 22, hue, 1); }
    }
    g.globalAlpha = 1; g.restore();
    // A woken jelly leaves its light behind, rising.
    for (const w of s.wakes) {
      const a = s.t - w.t, f = 1 - a / 2.4, y = w.y - a * 26, hue = HUES[w.hue];
      glow(g, w.x, y, 30 + a * 34, hue, .55 * f * f); g.globalAlpha = f;
      for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + a * 1.3, d = 6 + 30 * Math.sqrt(a); disc(g, w.x + Math.cos(q) * d, y + Math.sin(q) * d * .8, 2.4 * f, "#ffffff"); }
      g.globalAlpha = 1;
    }
    // What the path under your finger would run through.
    const path = [], marked = new Set();
    if (input.down && s.drops > 0 && !s.over) {
      const x = clamp(input.x, L + 6, R - 6), y = clamp(input.y, T + 6, B - 6), ghost = { id: -1, x, y };
      for (let t = .03; t < 2.4; t += .035) {
        const mine = circles(ghost, 8 + t * s.k.speed, []);
        for (const q of s.rings.length > 2 ? s.rings.slice(-2) : s.rings) { const r = radius(s, q) + t * s.k.speed; if (r > q.far) continue; const theirs = circles(q, r, []); for (const a of mine) for (const b of theirs) if (!(a.echo && b.echo)) beads(a, b, (bx, by) => { path.push({ x: bx, y: by, t, hue: q.hue }); for (const j of s.jellies) if (Math.hypot(j.x - bx, j.y - by) < s.k.grip + 2) marked.add(j); }); }
      }
    }
    for (const q of s.jellies) {
      const on = clamp((s.t - q.born) / .8, 0, 1); if (!on) continue;
      const hue = HUES[q.hue], wob = Math.sin(s.real * 14 + q.id) * q.rock * .22, breathe = 1 + .06 * Math.sin(s.real * 1.8 + q.id), y = q.y + (1 - on) * 30;
      g.globalAlpha = on;
      glow(g, q.x, y, q.lamp ? 62 : 34 + q.rock * 22, q.lamp ? "#ffd166" : hue, q.lamp ? .75 : .34 + q.rock * .5);
      g.save(); g.translate(q.x, y); g.rotate(wob + clamp(q.vx * .012, -.4, .4));
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 4.5, 4); const sway = Math.sin(s.real * 2.2 + q.id + i) * 3.5; g.quadraticCurveTo(i * 5 + sway, 14, i * 4 - sway * .7 - q.vx * .1, 23 - Math.abs(i) * 2); g.strokeStyle = hue; g.globalAlpha = .45 * on; g.lineWidth = 1.6; g.stroke(); }
      const w = J * breathe * (1 + wob * .4), h = J * .95 / breathe;
      g.beginPath(); g.moveTo(-w, 4); g.bezierCurveTo(-w, -h * 1.35, w, -h * 1.35, w, 4); for (let i = 0; i < 4; i++) g.quadraticCurveTo(w - (i + .5) * w / 2, 9, w - (i + 1) * w / 2, 4); g.closePath();
      g.globalAlpha = .5 * on; g.fillStyle = hue; g.fill(); g.globalAlpha = .95 * on; g.strokeStyle = hue; g.lineWidth = 1.5; g.stroke();
      g.globalAlpha = .7 * on; g.beginPath(); g.ellipse(-w * .34, -h * .5, w * .3, h * .16, -.5, 0, TAU); g.fillStyle = "#ffffff"; g.fill();
      g.globalAlpha = on; if (q.lamp) disc(g, 0, -7, 4.5, "#fff6cf"); eyes(g, 0, -1, J * 1.05, q.vx, q.vy, { shut: q.rock < .45, ink: "#06202e" });
      g.restore(); g.globalAlpha = 1;
      if (q.lamp) { ring(g, q.x, y, 23 + 2 * Math.sin(s.real * 3), "#ffd16688", 1.5); }
      if (marked.has(q)) { ring(g, q.x, y, 22, "#ffffff", 2); glow(g, q.x, y, 36, "#ffffff", .4); }
    }
    // The crossings: a hot bead where two fronts meet now, and dots where it is about to be.
    g.save(); g.globalCompositeOperation = "lighter";
    for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
      const a = all[i], b = all[j]; if (a.q === b.q || (a.echo && b.echo)) continue;
      const fade = clamp(Math.min(a.q.far - a.r, b.q.far - b.r) / 90, 0, 1), dim = a.echo || b.echo ? .65 : 1;
      for (let n = 1; n <= 7; n++) { const more = n * .065 * s.k.speed; beads({ x: a.x, y: a.y, r: a.r + more }, { x: b.x, y: b.y, r: b.r + more }, (x, y) => { g.globalAlpha = (1 - n / 8) * .75 * fade * dim; disc(g, x, y, 3.3 - n * .28, "#e9fbff"); }); }
      g.globalAlpha = 1;
      beads(a, b, (x, y) => { glow(g, x, y, 22 * dim, "#ffffff", .9 * fade * dim, false); disc(g, x, y, 4.6 * dim, "#ffffff"); });
    }
    g.restore();
    if (input.down && !s.over) {
      const x = clamp(input.x, L + 6, R - 6), y = clamp(input.y, T + 6, B - 6);
      if (s.drops > 0) {
        for (const p of path) { g.globalAlpha = .9 - p.t * .3; disc(g, p.x, p.y, 1.9, HUES[p.hue]); }
        g.globalAlpha = .9; g.setLineDash([5, 7]); g.lineDashOffset = -s.real * 24; ring(g, x, y, 40, "#ffffff", 1.6); g.setLineDash([]);
        const t = (s.real * .9) % 1; g.globalAlpha = (1 - t) * .5; ring(g, x, y, 40 + t * 70, HUES[s.hue % HUES.length], 2); g.globalAlpha = 1;
      }
    }
    // The bank, so the turn of a ring is no surprise.
    g.strokeStyle = "#2d6f8a"; g.lineWidth = 3; g.beginPath(); g.roundRect(L - 3, T - 3, R - L + 6, B - T + 6, 14); g.stroke();
    g.strokeStyle = "#8fe3ff22"; g.lineWidth = 10; g.stroke();
    for (const [x, y, r, a] of [[12, 748, 34, 5.6], [392, 744, 26, 3.6], [390, 108, 20, 2.2]]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a + .35, a + TAU - .1); g.closePath(); g.fillStyle = "#0f4a3f"; g.fill(); g.strokeStyle = "#2a8a6a"; g.lineWidth = 1.5; g.stroke(); }
    // Drops in hand.
    const low = s.drops <= 4, gap = 15, x0 = 200 - (Math.max(s.drops, 1) - 1) * gap / 2;
    for (let i = 0; i < s.drops; i++) {
      const x = x0 + i * gap, y = 84, c = low ? "#ff8f7a" : "#8fe8ff", last = i === s.drops - 1, shrink = last ? .45 + .55 * s.meter : 1;
      g.beginPath(); g.moveTo(x, y - 9 * shrink); g.quadraticCurveTo(x + 6 * shrink, y - 1, x + 5 * shrink, y + 2); g.arc(x, y + 2, 5 * shrink, 0, Math.PI); g.quadraticCurveTo(x - 6 * shrink, y - 1, x, y - 9 * shrink); g.fillStyle = c; g.fill();
    }
    if (!s.drops && !s.over) text(g, "no drops left", 200, 84, 12, "#ff8f7a");
    if (!s.woken && s.t < 9 && !input.down) {
      const n = s.rings.length;
      g.globalAlpha = .75 + .25 * Math.sin(s.real * 4); text(g, n ? "now another, over here" : "tap the water", n && s.rings[0].x < 200 ? 270 : n ? 130 : 130, 440, 15, "#dff6ff"); ring(g, n && s.rings[0].x < 200 ? 270 : 130, 405, 16 + 5 * Math.sin(s.real * 4), "#dff6ff", 2); g.globalAlpha = 1;
    }
  },
  fx: {
    aim(k) { k.sound("tick", .08); },
    splash(k, e) { k.sound("drop", e.gift ? 9 : e.n, .2); k.burst(e.x, e.y, HUES[e.hue], { n: 9, speed: 110, size: 3 }); k.ring(e.x, e.y, 30, "#ffffff", 3); k.buzz(6); },
    touch(k, e) { k.sound("drop", e.note, .045); },
    burst(k, e) { k.sound("note", e.note, .26, .5); k.burst(e.x, e.y, HUES[e.hue], { n: 12 + e.n * 2, speed: 150 + e.n * 25, size: 5, life: .8 }); k.burst(e.x, e.y, "#ffffff", { n: 6, speed: 90, size: 3 }); k.ring(e.x, e.y, 34 + e.n * 8, "#ffffff", 4, .45); if (e.n > 1) k.say(e.x, e.y - 24, "×" + e.n, "#ffffff", Math.min(34, 13 + e.n * 3)); k.buzz(8 + e.n * 3); },
    back(k, e) { k.sound("chord", [7, 10, 12], .09, .05); k.say(e.x, e.y + 26, "+1 drop", "#8fe8ff", 17); k.ring(200, 84, 40, "#8fe8ff", 4, .6); },
    great(k, e) { k.sound("chord", [3, 5, 7, 9, 12, 14], .11, .035); k.sound("thud", .8); k.flash("#bff4ff", .28); k.shake(4 + e.n / 2); k.say(200, 420, (e.n >= 11 ? "THE WHOLE POND" : e.n >= 8 ? "CHORUS" : "FIVE AT ONCE"), "#fff3c4", 32); k.buzz(30, 30, 40); },
    lantern(k, e) { k.sound("chord", [5, 9, 12, 16], .12, .02); k.flash("#ffd166", .2); k.burst(e.x, e.y, "#ffd166", { n: 34, speed: 320, size: 5 }); k.ring(e.x, e.y, 90, "#ffd166", 6, .6); },
    stir(k) { k.sound("chord", [0, 2, 4], .09, .5); k.say(200, 350, "the old one stirs", "#cfe6ff", 20); },
    deep(k, e) { k.sound("thud", 1); k.sound("chord", [0, 5, 7, 10, 12, 17], .13, .06); k.flash("#bfe4ff", .3); k.shake(9); k.ring(e.x, e.y, 180, "#ffffff", 8, .8); k.burst(e.x, e.y, "#cfe6ff", { n: 50, speed: 420, size: 5, life: 1.1 }); k.buzz(60, 40, 90); },
    dry(k) { k.sound("swish", .3); k.say(200, 112, "the tide took one", "#ff9f8a", 14); },
  },
  // Drop here or there, at a sleeper or well away from it, now or a little later.
  moves(s, input, r) {
    const list = [];
    for (const t of [.1, .15, .2, .25, .3, .35, .4, .5, .6, .7, .8, .9, 1, 1.2]) list.push(rest(t));
    if (s.drops <= 0) return list;
    for (let i = 0; i < 16 && s.jellies.length; i++) { const q = s.jellies[r.int(s.jellies.length)], a = r.in(0, TAU), d = r.pick([20, 45, 70, 110, 160]); list.push(tap(clamp(q.x + Math.cos(a) * d, L + 6, R - 6), clamp(q.y + Math.sin(a) * d, T + 6, B - 6))); }
    for (let i = 0; i < 6; i++) list.push(tap(r.in(L + 10, R - 10), r.in(T + 10, B - 10)));
    return list;
  },
  worth: s => s.drops * 7 + s.meter * 3,
  tricks: {
    "double tap": (s, m) => { const k = m.n % 200; if (k === 0) { m.x = m.r.in(60, 340); m.y = m.r.in(200, 640); } return { down: k < 4 || (k >= 8 && k < 12), x: m.x + (k >= 8 ? 36 : 0), y: m.y }; },
    "two corners": (s, m) => { const k = m.n % 90, side = Math.floor(m.n / 90) % 2; return { down: k < 6, x: side ? 320 : 80, y: side ? 600 : 250 }; },
    "tap the middle": (s, m) => ({ down: m.n % 100 < 6, x: 200, y: 420 }),
    "steady anywhere": (s, m) => { const k = m.n % 110; if (!k) { m.x = m.r.in(20, 380); m.y = m.r.in(120, 740); } return { down: k < 6, x: m.x, y: m.y }; },
  },
};
