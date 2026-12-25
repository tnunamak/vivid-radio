// A rope of honey pulled through the air. A slow hand lays it fat and a quick one fine. It
// hangs, necks into pearls, and falls as drops a little over one and a half times as wide as
// the rope was there. Hungry things below want the drop that fits, so one pull that slows and
// quickens over the right heads can feed every one of them, and that is what pays.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";

// Honey leaves the finger at a steady rate, so width follows speed: area times speed is POUR.
const POUR = 62000, THIN = 10, FAT = 38, CAP = 520000, FLOOR = 744, TOP = 104, FALL = 1000, LONG = 3, REACH = 9;
const widthAt = v => clamp(Math.sqrt(4 * POUR / (Math.PI * Math.max(1, v))), THIN, FAT);
const across = vol => Math.cbrt(6 * vol / Math.PI), volume = d => Math.PI * Math.pow(d, 3) / 6;
// The four sizes of mouth, and who has them.
const KINDS = [{ d: 22, body: 28, color: "#ff9ac1", dark: "#b0487a" }, { d: 32, body: 34, color: "#7fe3b0", dark: "#2f8f74" }, { d: 44, body: 43, color: "#9db1ff", dark: "#4a57b5" }, { d: 58, body: 56, color: "#e2a6ff", dark: "#7b45a8" }];

// How well a drop suits a mouth: 2 is just right, 1 will do, 0 too small, -1 too big.
const fit = (d, want) => { const r = d / want; return r > 1.38 ? -1 : r < .72 ? 0 : r > .86 && r < 1.17 ? 2 : 1; };
const swayAt = (c, t) => c.x0 + c.sway * Math.sin((t - c.born) * 1.1);

function guest(s, kind, x, y) {
  const c = { id: s.next++, kind, x0: x, x, y, born: s.t, p: 1, sway: s.t > 45 && kind < 3 ? Math.min(34, (s.t - 45) * .6) * (s.r() < .6 ? 1 : 0) : 0, state: "wait", since: 0, long: Math.max(4.5, s.k.patience - s.t * .09) * (kind === 3 ? 1.5 : 1) };
  s.guests.push(c); s.emit("arrive", { x, y, kind }); return c;
}
function invite(s) {
  const queen = s.fed >= s.royal && !s.guests.some(c => c.kind === 3);
  const kind = queen ? 3 : s.r.pick([0, 1, 1, 2, 0, 2]);
  for (let tries = 0; tries < 30; tries++) {
    const x = tenth(s.r.in(56, 344)), y = tenth(s.r.in(470, 680));
    // Nobody sits under anybody, or the one on top would eat everything.
    if (s.guests.some(c => Math.abs(c.x0 - x) < KINDS[c.kind].body + KINDS[kind].body + 8)) continue;
    guest(s, kind, x, y); if (queen) { s.royal += 14; s.emit("queen", { x, y }); } return true;
  }
  return false;
}

// A finished length of thread becomes one drop to be.
function close(s) {
  const b = s.cur; s.cur = null; if (!b) return;
  if (b.vol < 2000) return;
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
  // The pour plays itself: a note every thumb's width, low where it is fat.
  if ((q.run += ds) > 26) { q.run = 0; s.emit("ooze", { x, y, w: q.w }); }
  if (b.phase >= 1) close(s);
}

function arrive(s, drop, c) {
  const want = KINDS[c.kind].d, how = fit(drop.d, want), x = c.x, y = c.y;
  if (how <= 0) {
    const said = c.mood && s.t - c.since < .5; s.clean = 0;
    if (how < 0) { c.p -= .22; s.emit("splat", { x, y, d: drop.d }); } else { c.p = Math.min(1, c.p + .015); if (!said) s.emit("nibble", { x, y }); }
    c.since = s.t; c.mood = how < 0 ? "yuck" : "more"; return;
  }
  const st = s.strokes.find(q => q.id === drop.stroke) ?? { n: 0, ask: [], got: 0, sizes: [] };
  if (st.ask.includes(c.id)) { st.got++; if (!st.sizes.includes(c.kind)) st.sizes.push(c.kind); }
  // Feeds with nothing wasted between them are worth more and more: a clean pourer is a rich one.
  st.n++; s.clean += how === 2 ? 1 : .34; const gain = (how === 2 ? 9 : 3) * st.n * (1 + Math.min(4, Math.floor(s.clean / 3))) * (c.kind === 3 ? 5 : 1);
  s.score += gain; s.fed++; s.chain = st.n; s.last = s.t; c.state = "fed"; c.since = s.t;
  const back = Math.max(.1, 1 - Math.max(0, s.t - 15) / 140);
  s.tank = Math.min(CAP, s.tank + (volume(want) * (how === 2 ? .95 : .45) + (how === 2 ? CAP * .014 : 0)) * back);
  if (c.kind === 3) s.tank = CAP;
  s.emit("fed", { x, y, how, n: st.n, gain, kind: c.kind });
  if (!st.paid && st.ask.length >= 3 && st.got === st.ask.length) {
    st.paid = true; s.feasts++; const bonus = feast(st.got, st.sizes.length, s.feasts);
    s.score += bonus; s.feastAt = s.t; s.stop = .24; s.tank = Math.min(CAP, s.tank + CAP * .3 * back); if (s.hearts < s.most) s.hearts++;
    s.emit("everyone", { n: st.got, sizes: st.sizes.length, row: s.feasts, gain: bonus, at: s.guests.filter(q => st.ask.includes(q.id)).map(q => ({ x: q.x, y: q.y })) });
  } else if (st.n === 3 || st.n === 5 || st.n === 7) { s.stop = .08; s.emit("pullall", { n: st.n }); }
}
// What one pull is worth when nobody who was waiting goes without. More mouths count twice
// over, every different size means the hand had to change its speed, and each feast is worth
// more than the last until somebody goes home hungry.
const feast = (n, sizes, row) => 12 * n * n * sizes * row;

// Where a falling drop would be caught, for the drawing and for a player weighing what it has hung.
function caught(s, x, y, when) {
  let best = null;
  for (const c of s.guests) {
    if (c.state !== "wait" || c.y < y) continue;
    const t = when + Math.sqrt(2 * (c.y - y) / FALL);
    if (Math.abs(swayAt(c, t) - x) < KINDS[c.kind].d / 2 + REACH && (!best || c.y < best.y)) best = c;
  }
  return best;
}

export default {
  id: "honey", name: "Bead Pull", how: "Pull honey through the air. Slow is fat, fast is fine.", material: "glass", tip: "Feed everyone waiting with one pull, changing speed over each head.", tint: "#6a3408",
  music: { root: 2, bpm: 84 }, bloom: .45, cover: .55, demo: 1, unseen: ["k", "next", "pen"],
  tune: { hang: [.75, .1, 1.5], patience: [15, 6, 40], tank: [1, .2, 1], crowd: [3, 1, 5] },
  begin(s) {
    Object.assign(s, { pen: { x: 200, y: 300, v: 0, w: 18, id: 0, run: 0 }, cur: null, beads: [], drops: [], guests: [], strokes: [], spills: [], tank: CAP * s.k.tank, meter: s.k.tank, next: 1, fed: 0, royal: 10, clean: 0, chain: 0, last: -9, hearts: 3, most: 3, wait: 0, heat: .2, feasts: 0, feastAt: -9 });
    guest(s, 1, 96, 570); guest(s, 0, 204, 650); guest(s, 2, 312, 540);
  },
  step(s, input, dt) {
    const x = clamp(input.x, 8, 392), y = clamp(input.y, TOP, FLOOR - 40);
    if (input.pressed) {
      s.pen = { x, y, v: 230, w: widthAt(230), id: s.pen.id + 1, run: 0 }; s.emit("dip", { x, y });
      // Who is waiting as this pull begins: feed all of them with it.
      s.strokes.push({ id: s.pen.id, n: 0, ask: s.guests.filter(c => c.state === "wait").map(c => c.id), got: 0, sizes: [] }); if (s.strokes.length > 8) s.strokes.shift();
    }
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
      if (c.state === "wait") { c.p -= dt / c.long; if (c.p <= 0) { c.state = "gone"; c.since = s.t; s.hearts--; s.clean = 0; s.feasts = 0; s.emit("left", { x: c.x, y: c.y }); if (s.hearts <= 0) s.end("Three went home hungry."); } }
    }
    for (const q of s.drops) {
      const was = q.y; q.vy += FALL * dt; q.y += q.vy * dt;
      for (const c of s.guests) if (c.state === "wait" && !q.done && was < c.y && q.y >= c.y && Math.abs(c.x - q.x) < KINDS[c.kind].d / 2 + REACH) { q.done = true; arrive(s, q, c); }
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
    // Nobody new sits down while a pull is still in the air to everyone who was there.
    const one = s.strokes.at(-1), aloft = here >= 2 && one && !one.paid && one.ask.length >= 3 && ((input.down && s.cur) || s.beads.some(b => b.stroke === one.id) || s.drops.some(q => q.stroke === one.id));
    if (!aloft && here < want && s.wait <= 0 && invite(s)) s.wait = here < 2 ? .3 : 1.4;
    s.meter = s.tank / CAP;
    if (s.tank <= 0 && !s.drops.length && !s.beads.length && !s.cur) s.end("The honey ran out.");
    s.heat = clamp(.15 + s.t / 140 + (s.t - s.last < 1 ? s.chain * .1 : 0), 0, 1);
    const clean = 1 + Math.min(4, Math.floor(s.clean / 3));
    const going = one && !one.paid && one.got > 0 && one.ask.length >= 3 && s.t - s.last < 2;
    s.note = going ? one.got + " of " + one.ask.length + " fed by one pull" : s.t - s.last < 1.2 && s.chain > 1 ? "×" + s.chain + " one pull" : clean > 1 ? "clean pouring ×" + clean : "";
  },
  draw(g, s, input) {
    meadow(g, s);
    for (let i = 0; i < 6; i++) { const x = 30 + i * 68 + (i * 29) % 17, grow = (s.real * .09 + i * .37) % 1, y = 92 + grow * 26; line(g, [{ x, y: 86 }, { x, y }], "#d9860f99", 3 - grow * 1.6); disc(g, x, y + 2, 2.5 + grow * 2.5, "#e8930fcc"); }
    for (let i = 0; i < 26; i++) { const x = (i * 97.3 + Math.sin(s.real * .4 + i) * 16) % 400, y = 130 + (i * 151.7) % 590; glow(g, x, y, 8, "#ffd98a", .35 + .35 * Math.sin(s.real * 1.6 + i * 2.1)); }
    // Meadow, and the pool of everything that missed.
    for (let i = 0; i < 44; i++) { const x = i * 9.4, h = 16 + (i * 37 % 23); g.beginPath(); g.moveTo(x - 6, 764); g.quadraticCurveTo(x, 752 - h, x + Math.sin(s.real + i) * 5, 744 - h); g.quadraticCurveTo(x + 3, 752 - h, x + 7, 764); g.fillStyle = i % 2 ? "#132b22" : "#1a3a26"; g.fill(); }
    for (const q of s.spills) { const a = clamp(1 - (s.t - q.t) / 9, 0, 1), w = q.d * (.8 + Math.min(1.2, (s.t - q.t) * 3)); g.globalAlpha = a; g.beginPath(); g.ellipse(q.x, FLOOR + 8, w, w * .2, 0, 0, TAU); g.fillStyle = "#c9730c"; g.fill(); g.beginPath(); g.ellipse(q.x - w * .35, FLOOR + 6, w * .3, 1.4, 0, 0, TAU); g.fillStyle = "#ffe3a0"; g.fill(); g.globalAlpha = 1; }
    bloom(g, s);
    // Where each hung drop will go.
    const marked = new Map();
    const fall = (x, y, d, when) => {
      const c = caught(s, x, y, when), how = c ? fit(d, KINDS[c.kind].d) : null, end = c ? c.y : FLOOR;
      if (c && how > 0) marked.set(c, Math.max(how, marked.get(c) ?? 0));
      g.setLineDash([1.5, 9]); g.lineDashOffset = -s.real * 30; g.globalAlpha = c ? .75 : .28; line(g, [{ x, y: y + d / 2 + 3 }, { x, y: end }], how === 2 ? "#fff6c9" : how === 1 ? "#ffd27a" : how === -1 ? "#ff6f6f" : "#ffd9a0", c ? 2.4 : 1.6); g.setLineDash([]); g.globalAlpha = 1;
    };
    for (const b of s.beads) fall(b.x, b.y, b.d, b.at);
    // And the one still growing under your hand.
    const b = s.cur, live = b && b.vol > 2000 ? { x: b.xs / b.vol, y: b.ys / b.vol, d: across(b.vol) } : null;
    if (live) fall(live.x, live.y, live.d, b.ts / b.vol + s.k.hang + b.ws / b.vol * .042);
    for (const c of s.guests) creature(g, s, c, marked.get(c));
    thread(g, s);
    if (live) { g.globalAlpha = .9; ring(g, live.x, live.y, live.d / 2 + 2, "#fff6d8", 1.6); g.globalAlpha = 1; }
    for (const q of s.drops) {
      const long = 1 + clamp(q.vy / 900, 0, .55), r = q.d / 2;
      glow(g, q.x, q.y, q.d * 1.5, "#ff9a1f", .5);
      g.beginPath(); g.moveTo(q.x, q.y - r * long * 1.55); g.bezierCurveTo(q.x + r * .45, q.y - r * long, q.x + r / Math.sqrt(long) * 1.08, q.y - r * .5, q.x + r / Math.sqrt(long) * 1.05, q.y + r * .1); g.arc(q.x, q.y + r * .1, r / Math.sqrt(long) * 1.05, 0, Math.PI); g.bezierCurveTo(q.x - r / Math.sqrt(long) * 1.08, q.y - r * .5, q.x - r * .45, q.y - r * long, q.x, q.y - r * long * 1.55);
      g.fillStyle = "#f29a12"; g.fill(); g.strokeStyle = "#8a3d00"; g.lineWidth = 1.2; g.stroke();
      disc(g, q.x + r * .12, q.y + r * .3, r * .5, "#ffc43d"); g.beginPath(); g.ellipse(q.x - r * .35, q.y - r * .18, r * .2, r * .36, .5, 0, TAU); g.fillStyle = "#fffbe8"; g.fill();
    }
    // The dipper in your fingers: its stick runs up and away from the thumb.
    if (input.down) dipper(g, clamp(input.x, 8, 392), clamp(input.y, TOP, FLOOR - 40), s.pen.w);
    if (!s.fed && s.t < 14 && !input.down) { g.globalAlpha = .8 + .2 * Math.sin(s.real * 4); text(g, "draw above them", 200, 236, 19, "#ffe9bd"); text(g, "slow is fat · fast is fine", 200, 262, 14, "#f0c98a"); g.globalAlpha = 1; const u = (s.real * .45) % 1; line(g, [{ x: 70, y: 310 }, { x: 70 + 260 * u * u, y: 310 }], "#ffcf6a55", mix(17, 5, u)); }
  },
  fx: {
    dip(k, e) { k.sound("gulp", .1); k.ring(e.x, e.y, 22, "#ffd27a", 3); k.buzz(5); },
    bead(k, e) { k.sound("pluck", Math.round(clamp(12 - (e.d - 11) / 3.6, 0, 12)), .08); },
    snap(k, e) { k.sound("drop", Math.round(clamp(13 - (e.d - 11) / 3.4, 1, 13)), .09); k.burst(e.x, e.y, "#ffc04a", { n: 3, speed: 60, size: 2.5, pull: 500 }); },
    ooze(k, e) { const fat = (e.w - THIN) / (FAT - THIN); k.sound("note", Math.round(mix(13, 2, fat)), .045 + .05 * fat, .16 + .2 * fat); k.burst(e.x, e.y, "#ffd257", { n: 1, speed: 40, size: 2 + 2 * fat, life: .5, pull: 420 }); },
    everyone(k, e) {
      k.sound("chord", [0, 2, 4, 5, 7, 9, 10, 12, 14, 16].slice(0, 5 + e.n), .13, .07); k.sound("chord", [5, 7, 9, 12], .12, .02); k.sound("thud", 1);
      k.flash("#ffdf80", .45); k.shake(14); k.buzz(40, 30, 40, 30, 120);
      for (const q of e.at) { k.burst(q.x, q.y, "#ffe27a", { n: 26, speed: 300, size: 6, life: 1.2, pull: 240 }); k.ring(q.x, q.y, 90, "#fff2b8", 6, .8); }
      for (let i = 0; i < 4; i++) k.ring(200, 330, 130 + i * 100, "#ffd257", 9 - i * 2, .7 + i * .2);
      k.say(200, 250, e.row > 1 ? "EVERYONE FED ×" + e.row : "EVERYONE FED", "#fff2b8", Math.min(40, 32 + e.row * 2)); k.say(200, 318, "+" + e.gain, "#ffffff", 52);
    },
    merge(k, e) { k.sound("gulp", .3); k.ring(e.x, e.y, 24, "#ffd27a", 3); },
    arrive(k, e) { k.sound("note", 2 + (3 - e.kind) * 2, .07, .2); },
    fed(k, e) {
      const note = Math.min(14, 4 + e.n * 2);
      k.sound("note", note, .28, .5); if (e.how === 2) { k.sound("note", note + 2, .16, .5); k.ring(e.x, e.y, 46 + e.n * 8, "#fff2b8", 4, .45); }
      k.burst(e.x, e.y, "#ffcf4a", { n: 8 + e.how * 6 + e.n * 2, speed: 150 + e.n * 20, size: 4.5, pull: 260 }); k.say(e.x, e.y - 40, (e.how === 2 ? "perfect " : "") + "+" + e.gain, e.how === 2 ? "#fff2b8" : "#ffd27a", Math.min(32, 14 + e.n * 3 + e.how * 2)); k.buzz(10 + e.n * 4);
      if (e.kind === 3) { k.sound("chord", [5, 7, 9, 12, 14, 17], .13, .05); k.flash("#ffd98a", .3); k.shake(8); k.say(200, 360, "the queen is full", "#ffe9bd", 27); }
    },
    pullall(k, e) { k.sound("chord", [5, 7, 9, 12, 14].slice(0, e.n), .1, .06); k.flash("#ffe2a0", .2); k.shake(4 + e.n); k.say(200, 232, "ONE PULL ×" + e.n, "#fff2b8", 24 + e.n * 2); k.buzz(20, 30, 40); },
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
    // One long pull over several heads in a row, mostly at the pace each one's mouth asks for.
    const row = waiting.slice().sort((a, b) => a.x - b.x);
    for (let i = 0; row.length >= 2 && i < 7; i++) {
      const way = i % 2 ? -1 : 1, path = [], take = way > 0 ? row : row.slice().reverse(), y = r.in(180, 420);
      let t = 0, x = clamp(take[0].x - way * r.in(22, 44), 10, 390);
      path.push([0, x, y]);
      for (let n = 0; n < take.length; n++) {
        const c = take[n], w = clamp(KINDS[c.kind].d / 1.65, THIN, FAT), speed = i < 5 ? 4 * POUR / (Math.PI * w * w) * r.in(.85, 1.15) : r.pick([90, 160, 260, 400]);
        const to = clamp(n === take.length - 1 ? c.x + way * r.in(20, 44) : (c.x + take[n + 1].x) / 2, 10, 390);
        t += Math.abs(to - x) / speed; x = to; path.push([t, x, y]);
      }
      list.push({ path, lift: true });
    }
    return list;
  },
  // Honey in the pot, mouths kept content, and what is already hung or falling toward one.
  worth(s) {
    let sum = s.meter * 90 + s.hearts * 20 + s.clean + s.feasts * 40; const taken = new Set();
    for (const q of [...s.drops, ...s.beads]) { const c = caught(s, q.x, q.y, q.at ?? s.t); if (!c || taken.has(c)) continue; const how = fit(q.d, KINDS[c.kind].d); if (how > 0) { taken.add(c); sum += how === 2 ? 4 + volume(q.d) / CAP * 60 + 2 : 1.5 + volume(q.d) / CAP * 30; } }
    for (const c of s.guests) if (c.state === "wait") sum += c.p * 1.5;
    // A pull that is on its way to feeding everyone is worth what it has all but earned.
    for (const st of s.strokes) {
      if (st.paid || st.ask.length < 3) continue;
      const due = new Set(), sizes = new Set(st.sizes);
      for (const q of [...s.drops, ...s.beads]) { if (q.stroke !== st.id) continue; const c = caught(s, q.x, q.y, q.at ?? s.t); if (c && st.ask.includes(c.id) && fit(q.d, KINDS[c.kind].d) > 0) { due.add(c.id); sizes.add(c.kind); } }
      const n = st.got + due.size; sum += n === st.ask.length ? feast(n, sizes.size, s.feasts + 1) * .8 : n * n * 3;
    }
    return sum;
  },
  tricks: {
    "sweep slowly": (s, m) => ({ down: m.n % 300 < 270, x: 30 + 340 * Math.abs((m.n % 600) / 300 - 1), y: 300 }),
    "sweep fast": (s, m) => ({ down: m.n % 130 < 110, x: 30 + 340 * Math.abs((m.n % 260) / 130 - 1), y: 300 }),
    "sweep and wait": (s, m) => ({ down: m.n % 480 < 200, x: 30 + 340 * clamp((m.n % 480) / 200, 0, 1), y: 300 }),
    "scribble": (s, m) => ({ down: true, x: 200 + 160 * Math.sin(m.n / 23), y: 300 + 90 * Math.sin(m.n / 9) }),
  },
};

// The hung rope, as one glossy body: a dark skin, amber that glows from underneath, and a
// hard white light along the top. Every length is drawn in the same coat at once, so they
// run into each other until their necks give.
function thread(g, s) {
  const bits = [];
  const add = (pts, age, b) => {
    const n = pts.length / 3; if (n < 2) return;
    const neck = age * age, gather = clamp((age - .72) / .28, 0, 1), out = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), middle = Math.sin(u * Math.PI);
      // The ends pinch and the middle swells; at the last it runs together into one pearl.
      const w = pts[i * 3 + 2] * 1.12 * Math.max(.16, 1 + neck * (middle * .7 - .68)) * (1 + .035 * Math.sin(i * 1.7 - s.real * 7));
      out.push({ x: b ? mix(pts[i * 3], b.x, gather * .7) : pts[i * 3], y: (b ? mix(pts[i * 3 + 1], b.y, gather * .7) : pts[i * 3 + 1]) + neck * (3 + middle * 9) + Math.min(1, age * 2.5) * middle * 9, w });
    }
    bits.push({ pts: out, b, age });
  };
  for (const b of s.beads) add(b.pts, clamp((s.t - b.born) / (b.at - b.born), 0, 1), b);
  if (s.cur) add(s.cur.pts.concat([s.pen.x, s.pen.y, s.pen.w]), 0, null);
  if (!bits.length) return;
  g.lineCap = g.lineJoin = "round";
  for (const bit of bits) { const p = bit.pts[bit.pts.length >> 1]; glow(g, p.x, p.y, 26 + p.w * 2, "#ff8f12", .34); }
  const coat = (color, wide, rise, extra = 0) => {
    g.strokeStyle = color;
    for (const bit of bits) for (let i = 1; i < bit.pts.length; i++) {
      const a = bit.pts[i - 1], c = bit.pts[i], w = (a.w + c.w) / 2;
      g.beginPath(); g.lineWidth = Math.max(.8, w * wide + extra); g.moveTo(a.x, a.y + rise * w); g.lineTo(c.x, c.y + rise * w); g.stroke();
    }
  };
  coat("#4a1800", 1, .06, 5); coat("#a94d00", 1, 0); coat("#e48505", .82, .06); coat("#ffac12", .56, .13); coat("#ffd04a", .26, .22); coat("#ffb627", .3, -.2); coat("#fffbe6", .13, -.25);
  // A spark of the moon on each swell, and what a near neck is about to become.
  for (const bit of bits) {
    const p = bit.pts[bit.pts.length >> 1], b = bit.b;
    g.beginPath(); g.ellipse(p.x - p.w * .12, p.y - p.w * .18, p.w * .15, p.w * .09, -.5, 0, TAU); g.fillStyle = "#ffffff"; g.fill();
    if (b && bit.age > .35) { g.globalAlpha = bit.age; ring(g, b.x, b.y + 6 * bit.age, b.d / 2 + 2, "#fff3c9", bit.age > .7 ? 1.8 : 1.1); g.globalAlpha = 1; }
  }
}

function dipper(g, x, y, w) {
  const r = w / 2 + 7;
  g.save(); g.translate(x, y); g.lineCap = "round";
  g.strokeStyle = "#4a2410"; g.lineWidth = 9; g.beginPath(); g.moveTo(r * .5, -r * .7); g.lineTo(r * .5 + 40, -r * .7 - 62); g.stroke();
  g.strokeStyle = "#b9763a"; g.lineWidth = 5; g.stroke();
  glow(g, 0, 0, 52, "#ffb02e", .6);
  g.rotate(.57);
  g.beginPath(); g.ellipse(0, -r * .3, r * .8, r * 1.05, 0, 0, TAU); g.fillStyle = "#e48505"; g.fill(); g.strokeStyle = "#4a1800"; g.lineWidth = 2; g.stroke();
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(0, -r * .3 + i * r * .46, r * (.86 - Math.abs(i) * .18), r * .14, 0, 0, TAU); g.fillStyle = "#ffc23a"; g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(-r * .34, -r * .72, r * .13, r * .26, .4, 0, TAU); g.fillStyle = "#fffbe8"; g.fill();
  g.restore();
}

// Everything behind that never moves is painted once and laid down whole.
let night = null;
function meadow(g, s) {
  const m = g.getTransform(), k = Math.min(3, Math.hypot(m.a, m.b)) || 1;
  if (!night || night.k !== k || night.H !== s.H) {
    night = document.createElement("canvas"); night.width = Math.ceil(440 * k); night.height = Math.ceil((s.H + 40) * k); night.k = k; night.H = s.H;
    const p = night.getContext("2d"); p.setTransform(k, 0, 0, k, 20 * k, 20 * k); backdrop(p, s);
  }
  g.fillStyle = "#120924"; g.fillRect(-260, -260, 920, s.H + 520);
  g.drawImage(night, -20, -20, 440, s.H + 40);
}
function backdrop(g, s) {
  sky(g, s, "#120924", "#2a1240", "#55203f", "#8a3f2c");
  // A honey moon, very large and low.
  glow(g, 292, 350, 270, "#ff9a3c", .34); disc(g, 292, 350, 112, "#f3a94a22"); disc(g, 292, 350, 104, "#ffc86a1c");
  for (const [x, y, r] of [[262, 318, 20], [322, 372, 30], [306, 296, 9], [256, 390, 12]]) disc(g, x, y, r, "#b0602814");
  // Far flowers, taller than houses.
  for (const [x, y, r, n, turn] of [[36, 420, 66, 7, .2], [376, 520, 52, 6, .6], [150, 640, 40, 5, 1.1]]) {
    g.strokeStyle = "#1a0d2699"; g.lineWidth = r * .13; g.beginPath(); g.moveTo(x - 14, 770); g.quadraticCurveTo(x + 24, (y + 770) / 2, x, y); g.stroke();
    g.fillStyle = "#1e0e2ecc"; for (let i = 0; i < n; i++) { const q = i / n * TAU + turn; g.beginPath(); g.ellipse(x + Math.cos(q) * r * .6, y + Math.sin(q) * r * .42, r * .55, r * .23, Math.atan2(Math.sin(q) * .7, Math.cos(q)), 0, TAU); g.fill(); }
    disc(g, x, y, r * .24, "#3a1a30");
  }
  // The comb it all drips from.
  for (let col = 0; col < 10; col++) for (let row = 0; row < 2; row++) {
    const x = col * 46 + row * 23 - 6, y = row * 40 + 34, deep = (col * 7 + row * 3) % 5;
    if (row && deep < 2) continue;
    g.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + Math.PI / 6; g.lineTo(x + Math.cos(q) * 26, y + Math.sin(q) * 26); } g.closePath(); g.fillStyle = deep > 2 ? "#6b350f77" : "#3d1d1488"; g.fill(); g.strokeStyle = "#d98a2755"; g.lineWidth = 3; g.stroke();
  }
}
// When everyone has eaten, the whole meadow flowers at once under a turning sun.
function bloom(g, s) {
  const t = s.t - s.feastAt; if (t > 2.2 || t < 0) return;
  const fade = clamp((2.2 - t) / .8, 0, 1), open = 1 - Math.pow((1 - clamp(t / .5, 0, 1)), 3);
  g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = .16 * fade; g.fillStyle = "#ffc43d";
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .25; g.beginPath(); g.moveTo(200, 330); g.arc(200, 330, 560 * open, a, a + .22); g.closePath(); g.fill(); }
  g.restore();
  g.globalAlpha = fade;
  for (let i = 0; i < 15; i++) {
    const x = 14 + i * 27 + (i % 3) * 5, y = 726 - (i * 53 % 47), q = clamp(t * 3 - i * .08, 0, 1), r = (9 + i * 7 % 8) * q * (1.3 - .3 * q), color = ["#ff9ac1", "#ffd257", "#9db1ff", "#e2a6ff"][i % 4];
    for (let p = 0; p < 6; p++) { const a = p / 6 * TAU + t + i; disc(g, x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8, r * .55, color); }
    disc(g, x, y, r * .45, "#fff6c9");
  }
  g.globalAlpha = 1;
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
