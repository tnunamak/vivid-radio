// A thread of honey pulled through the air. A slow hand lays it fat and a quick one fine. It
// hangs a moment, necks where it is going to break, and falls as drops a little under twice as
// wide as the thread, which is what real threads do. Hungry things below want the drop that fits.
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";

// Honey leaves the finger at a steady rate, so width follows speed: area times speed is POUR.
const POUR = 28000, THIN = 6.5, FAT = 26, CAP = 260000, FLOOR = 744, TOP = 104, FALL = 1000, LONG = 4.5;
const widthAt = v => clamp(Math.sqrt(4 * POUR / (Math.PI * Math.max(1, v))), THIN, FAT);
const across = vol => Math.cbrt(6 * vol / Math.PI), volume = d => Math.PI * d ** 3 / 6;
// The four sizes of mouth, and who has them.
const KINDS = [{ d: 16, body: 25, color: "#ff9ac1", dark: "#b0487a" }, { d: 25, body: 32, color: "#7fe3b0", dark: "#2f8f74" }, { d: 35, body: 41, color: "#9db1ff", dark: "#4a57b5" }, { d: 48, body: 55, color: "#e2a6ff", dark: "#7b45a8" }];

// How well a drop suits a mouth: 2 is just right, 1 will do, 0 too small, -1 too big.
const fit = (d, want) => { const r = d / want; return r > 1.48 ? -1 : r < .66 ? 0 : r > .83 && r < 1.22 ? 2 : 1; };
const swayAt = (c, t) => c.x0 + c.sway * Math.sin((t - c.born) * 1.1);

function guest(s, kind, x, y) {
  const c = { id: s.next++, kind, x0: x, x, y, born: s.t, p: 1, sway: s.t > 45 && kind < 3 ? Math.min(34, (s.t - 45) * .6) * (s.r() < .6 ? 1 : 0) : 0, state: "wait", since: 0, long: Math.max(4.5, s.k.patience - s.t * .09) * (kind === 3 ? 1.5 : 1) };
  s.guests.push(c); s.emit("arrive", { x, y, kind }); return c;
}
function invite(s) {
  const waiting = s.guests.filter(c => c.state === "wait");
  const queen = s.fed >= s.royal && !s.guests.some(c => c.kind === 3);
  const kind = queen ? 3 : s.r.pick([0, 1, 1, 2, 0, 2]);
  for (let tries = 0; tries < 30; tries++) {
    const x = tenth(s.r.in(50, 350)), y = tenth(s.r.in(470, 680));
    // Nobody sits under anybody, or the one on top would eat everything.
    if (s.guests.some(c => Math.abs(c.x0 - x) < KINDS[c.kind].body + KINDS[kind].body + 8)) continue;
    if (waiting.length || !queen) { guest(s, kind, x, y); if (queen) { s.royal += 14; s.emit("queen", { x, y }); } return true; }
  }
  return false;
}

// A finished length of thread becomes one drop to be.
function close(s) {
  const b = s.cur; s.cur = null; if (!b) return;
  if (b.vol < 500) return;
  const d = across(b.vol);
  const born = b.ts / b.vol;
  s.beads.push({ x: tenth(b.xs / b.vol), y: tenth(b.ys / b.vol), d: tenth(d), w: tenth(b.ws / b.vol), born, at: born + s.k.hang + b.ws / b.vol * .042, stroke: b.stroke, pts: b.pts });
  if (s.beads.length > 40) s.beads.shift();
  s.emit("bead", { d, x: b.pts[b.pts.length - 3], y: b.pts[b.pts.length - 2] });
}
function pull(s, x, y, dt) {
  const q = s.pen, dx = x - q.x, dy = y - q.y, ds = Math.hypot(dx, dy);
  q.v += (Math.min(1500, ds / dt) - q.v) * (1 - Math.exp(-dt / .055));
  if (ds < .05 || s.tank <= 0) return;
  // The width eases, so the thread swells and thins like a living thing.
  const w = widthAt(q.v); q.w += (w - q.w) * (1 - Math.exp(-ds / 14));
  const vol = Math.PI * q.w * q.w / 4 * ds, mx = (q.x + x) / 2, my = (q.y + y) / 2;
  s.tank = Math.max(0, s.tank - vol);
  if (!s.cur) s.cur = { vol: 0, xs: 0, ys: 0, ws: 0, ts: 0, phase: 0, stroke: q.id, pts: [tenth(q.x), tenth(q.y), tenth(q.w)] };
  const b = s.cur; b.vol += vol; b.xs += mx * vol; b.ys += my * vol; b.ws += q.w * vol; b.ts += s.t * vol; b.phase += ds / (LONG * q.w);
  const n = b.pts.length; if (Math.hypot(x - b.pts[n - 3], y - b.pts[n - 2]) > 6) b.pts.push(tenth(x), tenth(y), tenth(q.w));
  q.x = x; q.y = y;
  if (b.phase >= 1) close(s);
}

function arrive(s, drop, c) {
  const want = KINDS[c.kind].d, how = fit(drop.d, want), x = c.x, y = c.y;
  if (how <= 0) {
    const said = c.mood && s.t - c.since < .5; s.clean = 0;
    if (how < 0) { c.p -= .22; s.emit("splat", { x, y, d: drop.d }); } else { c.p = Math.min(1, c.p + .015); if (!said) s.emit("nibble", { x, y }); }
    c.since = s.t; c.mood = how < 0 ? "yuck" : "more"; return;
  }
  let st = s.strokes.find(q => q.id === drop.stroke); if (!st) { s.strokes.push(st = { id: drop.stroke, n: 0 }); if (s.strokes.length > 6) s.strokes.shift(); }
  // Feeds with nothing wasted between them are worth more and more: a clean pourer is a rich one.
  st.n++; s.clean += how === 2 ? 1 : .34; const gain = (how === 2 ? 3 : 1) * st.n * (1 + Math.min(4, Math.floor(s.clean / 3))) * (c.kind === 3 ? 5 : 1);
  s.score += gain; s.fed++; s.chain = st.n; s.last = s.t; c.state = "fed"; c.since = s.t;
  const back = Math.max(.1, 1 - Math.max(0, s.t - 20) / 170);
  s.tank = Math.min(CAP, s.tank + (volume(want) * (how === 2 ? .95 : .5) + CAP * (how === 2 ? .014 : .004)) * back);
  if (c.kind === 3) s.tank = CAP;
  s.emit("fed", { x, y, how, n: st.n, gain, kind: c.kind });
  if (st.n === 3 || st.n === 5 || st.n === 7) { s.stop = .08; s.emit("pullall", { n: st.n }); }
}

// Where a falling drop would be caught, for the drawing and for a player weighing what it has hung.
function caught(s, x, y, when) {
  let best = null;
  for (const c of s.guests) {
    if (c.state !== "wait" || c.y < y) continue;
    const t = when + Math.sqrt(2 * (c.y - y) / FALL);
    if (Math.abs(swayAt(c, t) - x) < KINDS[c.kind].d / 2 + 13 && (!best || c.y < best.y)) best = c;
  }
  return best;
}

export default {
  id: "honey", name: "Bead Pull", how: "Pull honey through the air. Slow is fat, fast is fine.", tip: "One pull can feed them all, if your hand changes speed over the right heads.", tint: "#6a3408",
  music: { root: 2, bpm: 84 }, bloom: .45, cover: .55, demo: 1, unseen: ["k", "next", "pen"],
  tune: { hang: [.45, .1, 1.5], patience: [15, 6, 40], tank: [1, .2, 1], crowd: [3, 1, 5] },
  begin(s) {
    Object.assign(s, { pen: { x: 200, y: 300, v: 0, w: 12, id: 0 }, cur: null, beads: [], drops: [], guests: [], strokes: [], spills: [], tank: CAP * s.k.tank, meter: s.k.tank, next: 1, fed: 0, royal: 10, clean: 0, chain: 0, last: -9, hearts: 3, most: 3, wait: 0, heat: .2 });
    guest(s, 1, 96, 570); guest(s, 0, 204, 650); guest(s, 2, 312, 540);
  },
  step(s, input, dt) {
    const x = clamp(input.x, 8, 392), y = clamp(input.y, TOP, FLOOR - 40);
    if (input.pressed) { s.pen = { x, y, v: 230, w: widthAt(230), id: s.pen.id + 1 }; s.emit("dip", { x, y }); }
    else if (input.down) pull(s, x, y, dt);
    if (input.released) { pull(s, x, y, dt); close(s); }
    if (!input.down && s.cur) close(s);
    // Each length breaks away when its neck gives. Fine ones go first.
    for (let i = 0; i < s.beads.length; i++) {
      const b = s.beads[i]; if (s.t < b.at) continue;
      s.drops.push({ x: b.x, y: b.y, vy: 30, d: b.d, stroke: b.stroke }); s.beads.splice(i--, 1); s.emit("snap", { x: b.x, y: b.y, d: b.d });
    }
    for (const c of s.guests) {
      c.x = swayAt(c, s.t);
      if (c.state === "wait") { c.p -= dt / c.long; if (c.p <= 0) { c.state = "gone"; c.since = s.t; s.hearts--; s.clean = 0; s.emit("left", { x: c.x, y: c.y }); if (s.hearts <= 0) s.end("Three went home hungry."); } }
    }
    for (const q of s.drops) {
      const was = q.y; q.vy += FALL * dt; q.y += q.vy * dt;
      for (const c of s.guests) if (c.state === "wait" && !q.done && was < c.y && q.y >= c.y && Math.abs(c.x - q.x) < KINDS[c.kind].d / 2 + 13) { q.done = true; arrive(s, q, c); }
      if (!q.done && q.y > FLOOR) { q.done = true; s.clean = 0; s.spills.push({ x: q.x, d: q.d, t: s.t }); if (s.spills.length > 14) s.spills.shift(); s.emit("spill", { x: q.x, d: q.d }); }
    }
    // Drops that touch in the air run together.
    for (let i = 0; i < s.drops.length; i++) for (let j = i + 1; j < s.drops.length; j++) {
      const a = s.drops[i], b = s.drops[j]; if (a.done || b.done || Math.hypot(a.x - b.x, a.y - b.y) > (a.d + b.d) * .4) continue;
      const va = volume(a.d), vb = volume(b.d), v = va + vb; a.x = (a.x * va + b.x * vb) / v; a.vy = (a.vy * va + b.vy * vb) / v; a.y = Math.max(a.y, b.y); a.d = across(v); b.done = true; s.emit("merge", { x: a.x, y: a.y });
    }
    s.drops = s.drops.filter(q => !q.done);
    s.guests = s.guests.filter(c => c.state === "wait" || s.t - c.since < (c.state === "fed" ? .9 : .7));
    s.wait -= dt;
    const want = Math.min(5, s.k.crowd + Math.floor(s.t / 30)), here = s.guests.filter(c => c.state === "wait").length;
    if (here < want && s.wait <= 0 && invite(s)) s.wait = here < 2 ? .3 : 1.4;
    s.meter = s.tank / CAP;
    if (s.tank <= 0 && !s.drops.length && !s.beads.length && !s.cur) s.end("The honey ran out.");
    s.heat = clamp(.15 + s.t / 140 + (s.t - s.last < 1 ? s.chain * .1 : 0), 0, 1);
    const clean = 1 + Math.min(4, Math.floor(s.clean / 3));
    s.note = s.t - s.last < 1.2 && s.chain > 1 ? "×" + s.chain + " one pull" : clean > 1 ? "clean pouring ×" + clean : "";
  },
  draw(g, s, input) {
    sky(g, s, "#120924", "#2a1240", "#55203f", "#8a3f2c");
    // A honey moon, very large and low.
    glow(g, 292, 350, 270, "#ff9a3c", .34); disc(g, 292, 350, 112, "#f3a94a22"); disc(g, 292, 350, 104, "#ffc86a1c");
    for (const [x, y, r] of [[262, 318, 20], [322, 372, 30], [306, 296, 9], [256, 390, 12]]) disc(g, x, y, r, "#b0602814");
    // Far flowers, taller than houses.
    for (const [x, y, r, n, turn] of [[36, 420, 66, 7, .2], [376, 520, 52, 6, .6], [150, 640, 40, 5, 1.1]]) {
      const sway = Math.sin(s.real * .35 + x) * 6; g.strokeStyle = "#1a0d2699"; g.lineWidth = r * .13; g.beginPath(); g.moveTo(x - 14, 770); g.quadraticCurveTo(x + 24, (y + 770) / 2, x + sway, y); g.stroke();
      g.fillStyle = "#1e0e2ecc"; for (let i = 0; i < n; i++) { const q = i / n * TAU + turn + sway * .01; g.beginPath(); g.ellipse(x + sway + Math.cos(q) * r * .6, y + Math.sin(q) * r * .42, r * .55, r * .23, Math.atan2(Math.sin(q) * .7, Math.cos(q)), 0, TAU); g.fill(); }
      disc(g, x + sway, y, r * .24, "#3a1a30");
    }
    // The comb it all drips from.
    for (let col = 0; col < 10; col++) for (let row = 0; row < 2; row++) {
      const x = col * 46 + row * 23 - 6, y = row * 40 + 34, deep = (col * 7 + row * 3) % 5;
      if (row && deep < 2) continue;
      g.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.PI / 6; g.lineTo(x + Math.cos(q) * 26, y + Math.sin(q) * 26); } g.closePath(); g.fillStyle = deep > 2 ? "#6b350f77" : "#3d1d1488"; g.fill(); g.strokeStyle = "#d98a2755"; g.lineWidth = 3; g.stroke();
    }
    for (let i = 0; i < 6; i++) { const x = 30 + i * 68 + (i * 29) % 17, grow = (s.real * .09 + i * .37) % 1, y = 92 + grow * 26; line(g, [{ x, y: 86 }, { x, y }], "#d9860f99", 3 - grow * 1.6); disc(g, x, y + 2, 2.5 + grow * 2.5, "#e8930fcc"); }
    for (let i = 0; i < 26; i++) { const x = (i * 97.3 + Math.sin(s.real * .4 + i) * 16) % 400, y = 130 + (i * 151.7) % 590; glow(g, x, y, 8, "#ffd98a", .35 + .35 * Math.sin(s.real * 1.6 + i * 2.1)); }
    // Meadow, and the pool of everything that missed.
    for (let i = 0; i < 44; i++) { const x = i * 9.4, h = 16 + (i * 37 % 23); g.beginPath(); g.moveTo(x - 6, 764); g.quadraticCurveTo(x, 752 - h, x + Math.sin(s.real + i) * 5, 744 - h); g.quadraticCurveTo(x + 3, 752 - h, x + 7, 764); g.fillStyle = i % 2 ? "#132b22" : "#1a3a26"; g.fill(); }
    for (const q of s.spills) { const a = clamp(1 - (s.t - q.t) / 9, 0, 1), w = q.d * (.8 + Math.min(1.2, (s.t - q.t) * 3)); g.globalAlpha = a; g.beginPath(); g.ellipse(q.x, FLOOR + 8, w, w * .2, 0, 0, TAU); g.fillStyle = "#c9730c"; g.fill(); g.beginPath(); g.ellipse(q.x - w * .35, FLOOR + 6, w * .3, 1.4, 0, 0, TAU); g.fillStyle = "#ffe3a0"; g.fill(); g.globalAlpha = 1; }
    // Where each hung drop will go.
    const marked = new Map();
    const fall = (x, y, d, when) => {
      const c = caught(s, x, y, when), how = c ? fit(d, KINDS[c.kind].d) : null, end = c ? c.y : FLOOR;
      if (c && how > 0) marked.set(c, Math.max(how, marked.get(c) ?? 0));
      g.setLineDash([1.5, 9]); g.lineDashOffset = -s.real * 30; g.globalAlpha = c ? .75 : .28; line(g, [{ x, y: y + d / 2 + 3 }, { x, y: end }], how === 2 ? "#fff6c9" : how === 1 ? "#ffd27a" : how === -1 ? "#ff6f6f" : "#ffd9a0", c ? 2.4 : 1.6); g.setLineDash([]); g.globalAlpha = 1;
    };
    for (const b of s.beads) fall(b.x, b.y, b.d, b.at);
    for (const c of s.guests) creature(g, s, c, marked.get(c));
    thread(g, s);
    for (const q of s.drops) {
      const long = 1 + clamp(q.vy / 900, 0, .55), r = q.d / 2;
      glow(g, q.x, q.y, q.d * 1.5, "#ff9a1f", .5);
      g.beginPath(); g.moveTo(q.x, q.y - r * long * 1.55); g.bezierCurveTo(q.x + r * .45, q.y - r * long, q.x + r / Math.sqrt(long) * 1.08, q.y - r * .5, q.x + r / Math.sqrt(long) * 1.05, q.y + r * .1); g.arc(q.x, q.y + r * .1, r / Math.sqrt(long) * 1.05, 0, Math.PI); g.bezierCurveTo(q.x - r / Math.sqrt(long) * 1.08, q.y - r * .5, q.x - r * .45, q.y - r * long, q.x, q.y - r * long * 1.55);
      g.fillStyle = "#f29a12"; g.fill(); g.strokeStyle = "#8a3d00"; g.lineWidth = 1.2; g.stroke();
      disc(g, q.x + r * .12, q.y + r * .3, r * .5, "#ffc43d"); g.beginPath(); g.ellipse(q.x - r * .35, q.y - r * .18, r * .2, r * .36, .5, 0, TAU); g.fillStyle = "#fffbe8"; g.fill();
    }
    // The dipper in your fingers, and the honey left on it.
    if (input.down) {
      const x = clamp(input.x, 8, 392), y = clamp(input.y, TOP, FLOOR - 40), w = s.pen.w;
      glow(g, x, y, 46, "#ffb02e", .6); disc(g, x, y, w / 2 + 4, "#f29a12"); ring(g, x, y, w / 2 + 4, "#ffe29a", 1.6); disc(g, x - w * .16, y - w * .18, w * .14 + 1.5, "#ffffff");
      // The drop this speed is making, shown above the finger where it can be seen.
      const d = w * 1.9, gy = y - 70 < TOP + 24 ? y + 70 : y - 70;
      g.globalAlpha = .9; ring(g, x, gy, d / 2, "#fff0bd", 2); g.globalAlpha = .25; disc(g, x, gy, d / 2, "#ffb02e"); g.globalAlpha = 1;
    }
    if (!s.fed && s.t < 14 && !input.down) { g.globalAlpha = .8 + .2 * Math.sin(s.real * 4); text(g, "draw above them", 200, 236, 19, "#ffe9bd"); text(g, "slow is fat · fast is fine", 200, 262, 14, "#f0c98a"); g.globalAlpha = 1; const u = (s.real * .45) % 1; line(g, [{ x: 70, y: 310 }, { x: 70 + 260 * u * u, y: 310 }], "#ffcf6a55", mix(17, 5, u)); }
  },
  fx: {
    dip(k, e) { k.sound("gulp", .1); k.ring(e.x, e.y, 22, "#ffd27a", 3); k.buzz(5); },
    bead(k, e) { k.sound("pluck", Math.round(clamp(12 - (e.d - 11) / 3.6, 0, 12)), .08); },
    snap(k, e) { k.sound("drop", Math.round(clamp(13 - (e.d - 11) / 3.4, 1, 13)), .09); k.burst(e.x, e.y, "#ffc04a", { n: 3, speed: 60, size: 2.5, pull: 500 }); },
    merge(k, e) { k.sound("gulp", .3); k.ring(e.x, e.y, 24, "#ffd27a", 3); },
    arrive(k, e) { k.sound("note", 2 + (3 - e.kind) * 2, .07, .2); },
    fed(k, e) {
      const note = Math.min(14, 4 + e.n * 2);
      k.sound("note", note, .28, .5); if (e.how === 2) { k.sound("note", note + 2, .16, .5); k.ring(e.x, e.y, 46 + e.n * 8, "#fff2b8", 4, .45); }
      k.burst(e.x, e.y, "#ffcf4a", { n: 8 + e.how * 6 + e.n * 2, speed: 150 + e.n * 20, size: 4.5, pull: 260 }); k.say(e.x, e.y - 40, (e.how === 2 ? "perfect " : "") + "+" + e.gain, e.how === 2 ? "#fff2b8" : "#ffd27a", Math.min(32, 14 + e.n * 3 + e.how * 2)); k.buzz(10 + e.n * 4);
      if (e.kind === 3) { k.sound("chord", [5, 7, 9, 12, 14, 17], .13, .05); k.flash("#ffd98a", .3); k.shake(8); k.say(200, 360, "the queen is full", "#ffe9bd", 27); }
    },
    pullall(k, e) { k.sound("chord", [5, 7, 9, 12, 14].slice(0, e.n), .1, .06); k.flash("#ffe2a0", .2); k.shake(4 + e.n); k.say(200, 420, "ONE PULL ×" + e.n, "#fff2b8", 24 + e.n * 2); k.buzz(20, 30, 40); },
    splat(k, e) { k.sound("thud", .5); k.burst(e.x, e.y, "#f29a12", { n: 18, speed: 210, size: 6, pull: 500 }); k.say(e.x, e.y - 38, "too big", "#ff9d8a", 16); k.shake(4); },
    nibble(k, e) { k.sound("tick", .12); k.say(e.x, e.y - 34, "too small", "#d9c6ff", 14); },
    spill(k, e) { k.sound("thud", .08); k.burst(e.x, FLOOR, "#e8930f", { n: 6, speed: 90, size: 3, dir: -Math.PI / 2, wide: 2, pull: 400 }); },
    left(k, e) { k.sound("bad"); k.shake(9); k.flash("#7a2a6a", .3); k.say(e.x, e.y - 30, "went hungry", "#ff9d8a", 17); k.buzz(60); },
    queen(k, e) { k.sound("chord", [0, 4, 7], .1, .3); k.say(e.x, e.y - 66, "the queen", "#eed0ff", 19); k.ring(e.x, e.y, 90, "#e2a6ff", 5, .8); },
  },
  // Strokes near the hungry: short and long, hurried and slow, some changing speed half way.
  moves(s, input, r) {
    const list = [];
    for (const t of [.15, .2, .3, .35, .45, .5, .65, .8, 1, 1.2]) list.push({ path: [[t, null, null]], lift: true });
    const waiting = s.guests.filter(c => c.state === "wait");
    for (let i = 0; i < 28; i++) {
      const c = waiting.length ? waiting[r.int(waiting.length)] : null, cx = (c ? c.x : r.in(60, 340)) + r.in(-24, 24), y = r.in(170, 430), way = r() < .5 ? -1 : 1;
      // A speed, and length enough for one, two or three drops of the width it lays.
      const speed = r.pick([100, 160, 230, 320, 450, 620, 850]), long = Math.min(340, LONG * widthAt(speed) * r.pick([1.1, 1.1, 1.2, 2.2, 3.3])), time = long / speed, x0 = clamp(cx - way * long / 2, 10, 390), x1 = clamp(cx + way * long / 2, 10, 390);
      if (i < 21) list.push({ path: [[0, x0, y], [time, x1, clamp(y + r.in(-20, 20), TOP, 460)]], lift: true });
      else {
        const other = waiting.length ? waiting[r.int(waiting.length)] : null, ox = other ? other.x + r.in(-20, 20) : r.in(40, 360), slow = r.pick([.15, .3, .6]);
        list.push({ path: [[0, clamp(cx - (ox > cx ? 30 : -30), 10, 390), y], [time, clamp(cx + (ox > cx ? 30 : -30), 10, 390), y], [time + slow, clamp(ox + (ox > cx ? 25 : -25), 10, 390), y]], lift: true });
      }
    }
    return list;
  },
  // Honey in the pot, mouths kept content, and what is already hung or falling toward one.
  worth(s) {
    let sum = s.meter * 60 + s.hearts * 12 + s.clean; const taken = new Set();
    for (const q of [...s.drops, ...s.beads]) { const c = caught(s, q.x, q.y, q.at ?? s.t); if (!c || taken.has(c)) continue; const how = fit(q.d, KINDS[c.kind].d); if (how > 0) { taken.add(c); sum += how === 2 ? 4 + volume(q.d) / CAP * 60 + 2 : 1.5 + volume(q.d) / CAP * 30; } }
    for (const c of s.guests) if (c.state === "wait") sum += c.p * 1.5;
    return sum;
  },
  tricks: {
    "sweep slowly": (s, m) => ({ down: m.n % 300 < 270, x: 30 + 340 * Math.abs((m.n % 600) / 300 - 1), y: 300 }),
    "sweep fast": (s, m) => ({ down: m.n % 130 < 110, x: 30 + 340 * Math.abs((m.n % 260) / 130 - 1), y: 300 }),
    "sweep and wait": (s, m) => ({ down: m.n % 480 < 200, x: 30 + 340 * clamp((m.n % 480) / 200, 0, 1), y: 300 }),
    "scribble": (s, m) => ({ down: true, x: 200 + 160 * Math.sin(m.n / 23), y: 300 + 90 * Math.sin(m.n / 9) }),
  },
};

// The hung thread, as one glossy body: rim, amber, warm heart, and the light on it.
function thread(g, s) {
  const bits = [];
  const add = (pts, age, b) => {
    const n = pts.length / 3; if (n < 2) return;
    const neck = age * age, gather = clamp((age - .72) / .28, 0, 1);
    const out = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), middle = Math.sin(u * Math.PI);
      // Ends draw thin and the middle swells; at the last it runs together into one bead.
      const w = pts[i * 3 + 2] * Math.max(.14, 1 + neck * (middle * .75 - .72));
      out.push({ x: b ? mix(pts[i * 3], b.x, gather * .75) : pts[i * 3], y: (b ? mix(pts[i * 3 + 1], b.y, gather * .75) : pts[i * 3 + 1]) + neck * middle * 7, w });
    }
    bits.push({ pts: out, b, age });
  };
  for (const b of s.beads) add(b.pts, clamp((s.t - b.born) / (b.at - b.born), 0, 1), b);
  if (s.cur) add(s.cur.pts.concat([s.pen.x, s.pen.y, s.pen.w]), 0, null);
  if (!bits.length) return;
  g.lineCap = g.lineJoin = "round";
  for (const bit of bits) { const p = bit.pts[bit.pts.length >> 1]; glow(g, p.x, p.y, 30 + p.w * 1.6, "#ff9a1f", .36); }
  const coat = (color, wide, ox, oy, extra = 0) => {
    g.strokeStyle = color;
    for (const bit of bits) for (let i = 1; i < bit.pts.length; i++) {
      const a = bit.pts[i - 1], c = bit.pts[i], w = (a.w + c.w) / 2;
      g.beginPath(); g.lineWidth = Math.max(.6, w * wide + extra); g.moveTo(a.x + ox * w, a.y + oy * w); g.lineTo(c.x + ox * w, c.y + oy * w); g.stroke();
    }
  };
  coat("#7c3300", 1, 0, 0, 2.6); coat("#e0830a", 1, 0, 0); coat("#ffb21f", .66, -.04, -.08); coat("#ffd257", .34, -.1, -.14); coat("#fffbe2", .12, -.17, -.24);
  // What each length is about to be, drawn round it before it breaks.
  for (const bit of bits) {
    const b = bit.b; if (!b) continue;
    const near = bit.age > .7;
    g.globalAlpha = .28 + .55 * bit.age; if (!near) g.setLineDash([3, 4]); ring(g, b.x, b.y, b.d / 2, "#fff3c9", near ? 1.8 : 1.3); g.setLineDash([]);
    g.globalAlpha = 1;
  }
}

function creature(g, s, c, hope) {
  const k = KINDS[c.kind], born = clamp((s.t - c.born) / .4, 0, 1), since = s.t - c.since, fed = c.state === "fed", gone = c.state === "gone";
  const hurt = c.mood && since < .7, grow = born < 1 ? born * (1.25 - .25 * born) : fed ? 1 + .25 * Math.sin(clamp(since / .35, 0, 1) * Math.PI) : 1;
  const low = c.p < .3 && c.state === "wait", bob = Math.sin(s.real * (low ? 11 : 2.6) + c.id) * (low ? 2.6 : 1.6);
  const R = k.body * grow, x = c.x, y = c.y + 4 + (gone ? since * 90 : 0);
  g.globalAlpha = gone ? clamp(1 - since / .7, 0, 1) : fed ? clamp((.9 - since) / .3, 0, 1) : 1;
  // A stalk down into the meadow, with a leaf to sit on.
  g.beginPath(); g.moveTo(c.x0, 764); g.quadraticCurveTo(c.x0, (y + 764) / 2, x, y + R * .9); g.strokeStyle = "#245236"; g.lineWidth = 3 + c.kind * 1.4; g.stroke();
  g.beginPath(); g.ellipse(x, y + R * 1.02, R * 1.15, R * .26, 0, 0, TAU); g.fillStyle = "#2f6b45"; g.fill();
  glow(g, x, y, R * 2.1, k.color, fed ? .7 : .25);
  g.save(); g.translate(x, y + bob);
  // Little wings that beat faster the hungrier it is.
  const flap = Math.sin(s.real * (low ? 26 : 9) + c.id) * .35;
  for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * R * 1.14, R * .02 - flap * R * .3, R * .44, R * .2, side * (-.45 - flap), 0, TAU); g.fillStyle = "#ffffff38"; g.fill(); g.strokeStyle = "#ffffff77"; g.lineWidth = 1.2; g.stroke(); }
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * R * .18, -R * .9); g.quadraticCurveTo(i * R * .3, -R * 1.24, i * R * .46 + Math.sin(s.real * 3 + c.id + i) * 2, -R * 1.2); g.strokeStyle = k.color; g.lineWidth = 2.4; g.lineCap = "round"; g.stroke(); }
  for (const side of [-1, 1]) { g.beginPath(); if (c.kind === 0) g.ellipse(side * R * .66, -R * .66, R * .3, R * .42, side * .7, 0, TAU); else if (c.kind === 1) g.arc(side * R * .6, -R * .68, R * .34, 0, TAU); else g.ellipse(side * R * .78, -R * .5, R * .22, R * .45, side * 1.05, 0, TAU); g.fillStyle = k.dark; g.fill(); }
  g.beginPath(); g.ellipse(0, 0, R * 1.04, R * .98, 0, 0, TAU); g.fillStyle = k.color; g.fill();
  g.beginPath(); g.ellipse(0, R * .3, R * .86, R * .62, 0, 0, Math.PI); g.fillStyle = k.dark + "66"; g.fill();
  g.beginPath(); g.ellipse(-R * .5, -R * .52, R * .26, R * .14, -.7, 0, TAU); g.fillStyle = "#ffffff77"; g.fill();
  for (const side of [-1, 1]) { g.beginPath(); g.ellipse(side * R * .7, R * .08, R * .17, R * .11, 0, 0, TAU); g.fillStyle = "#ff5d8f66"; g.fill(); }
  if (c.kind === 3) { g.beginPath(); g.moveTo(-R * .42, -R * .86); g.lineTo(-R * .5, -R * 1.34); g.lineTo(-R * .2, -R * 1.08); g.lineTo(0, -R * 1.46); g.lineTo(R * .2, -R * 1.08); g.lineTo(R * .5, -R * 1.34); g.lineTo(R * .42, -R * .86); g.closePath(); g.fillStyle = "#ffd257"; g.fill(); }
  // The mouth is exactly as wide as the drop it wants.
  const m = k.d / 2;
  if (fed) { g.beginPath(); g.arc(0, -R * .08, m * .9, .1 * Math.PI, .9 * Math.PI); g.strokeStyle = "#3a1020"; g.lineWidth = 3; g.lineCap = "round"; g.stroke(); }
  else {
    disc(g, 0, 0, m + 2, k.dark); disc(g, 0, 0, m, "#2a0a1c"); g.beginPath(); g.ellipse(0, m * .52, m * .58, m * .36, 0, 0, TAU); g.fillStyle = "#e8607e"; g.fill();
    g.setLineDash(hope ? [] : [3.5, 3.5]); ring(g, 0, 0, m + 4.5, hope === 2 ? "#ffffff" : hope ? "#ffd257" : "#fff3d8aa", hope ? 2.6 : 1.3); g.setLineDash([]);
  }
  const look = s.drops[0];
  eyes(g, 0, -m - R * .24, R * .78, look ? look.x - x : Math.sin(s.real * .7 + c.id), look ? look.y - y : -1, { shut: fed || (hurt && c.mood === "yuck"), gap: .46, ink: "#1c0d24" });
  g.restore();
  // Patience, drawn round them as it runs out.
  if (c.state === "wait") { g.beginPath(); g.arc(x, y + bob, R + 7, Math.PI / 2 - Math.PI * c.p, Math.PI / 2 + Math.PI * c.p); g.strokeStyle = c.p > .55 ? "#bff29a" : c.p > .3 ? "#ffd257" : "#ff6f6f"; g.lineWidth = low ? 4 : 2.6; g.lineCap = "round"; g.stroke(); }
  g.globalAlpha = 1;
}
