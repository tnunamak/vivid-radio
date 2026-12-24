// A string hangs from the moon and you hold the other end. Flick it and a wave runs up,
// ringing every bead it passes, turns over at the moon and comes home. Flick again as it
// arrives and it goes back bigger, on a tighter, quicker string. Send a second one and the two
// multiply wherever they meet. Everything rung gathers in the moon. Let go and it is yours.
// Miss a wave and the string snaps, and the moon is empty.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { box, disc, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

export const TOP = 206, FOOT = 652, LONG = FOOT - TOP, SPOTS = [.2, .35, .5, .65, .8], NIGHTS = 8, PULLS = 3;
const MOON = { x: 200, y: 158 };
// How far from the moment a wave gets home a flick still counts, in seconds.
export const PERFECT = .05, LATE = .13, EARLY = .13, HASTY = .27, NEAR = .058;
export const GOALS = [600, 3000, 10000, 35000, 110000, 350000, 1000000, 3000000];
const BOSS = n => n % 3 === 0;
const LAWS = { cloud: "Clouds hide the string near your thumb. Listen.", two: "Only two pulls.", taut: "The string starts tight and quick." };

export const BEADS = {
  glass: { name: "Glass", tint: "#8fdcff", pay: 10, line: "Worth 10." },
  drum: { name: "Drum", tint: "#ff7a5c", pay: 60, line: "Silent alone. Worth 60 when two waves meet on it." },
  crown: { name: "Crown", tint: "#ffc63d", pay: 60, line: "Worth 60 while only one wave runs." },
  gong: { name: "Gong", tint: "#d9a0ff", pay: 45, line: "Silent for waves under size 10. Then worth 45." },
  ember: { name: "Ember", tint: "#ff9a3c", pay: 10, line: "Each wave through it grows by 1. The string quickens." },
  feather: { name: "Feather", tint: "#d6f5ff", pay: 5, line: "Each wave through it slows the string." },
  pearl: { name: "Pearl", tint: "#ffe9f4", pay: 10, line: "Worth 6 more each time waves meet on it, for good." },
  echo: { name: "Echo", tint: "#7dffd0", pay: 0, line: "Pays whatever the last bead paid." },
  prism: { name: "Prism", tint: "#ff8fe0", pay: 10, line: "Throws a ghost wave back. You need not catch it.", late: true },
  star: { name: "Lodestar", tint: "#fff27a", pay: 10, line: "Waves meet on it: the whole moon grows by a fifth.", late: true },
  knot: { name: "Knot", tint: "#a7b6d9", pay: 0, line: "Worth nothing. Holds the string through one miss a night." },
  third: { name: "Third wave", tint: "#7fa8ff", pay: 0, line: "You may keep three waves going at once.", late: true },
};
export const fmt = n => n < 100000 ? String(Math.round(n)).replace(/(\d)(\d{3})$/, "$1,$2") : n < 1e6 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
const has = (s, id) => s.beads.some(q => q?.id === id);
// Where a wave is, from 0 at the thumb to 1 at the moon, and which side it bulges.
export const high = w => w.u < 1 ? w.u : Math.max(0, 2 - w.u), sideOf = w => w.u < 1 ? w.side : -w.side;
export const real = s => s.waves.filter(w => !w.ghost), untilHome = (s, w) => (2 - w.u) * s.T / 2;
const room = s => s.night === 1 && s.met < 2 ? 1 : 2 + (s.third ? 1 : 0);
export const goalOf = (s, n) => GOALS[n - 1] * (s.level >= 5 ? 1.5 : 1);
export const yOf = h => FOOT - h * LONG;
// Where a second wave sent now would meet this one.
export const meetAt = w => 1 - w.u / 2;

// Where two waves already running will next go through each other.
export const nextMeet = (a, b) => { const p = a.u < b.u ? a : b, q = p === a ? b : a; return p.u < 1 && q.u >= 1 && p.u < 2 - q.u ? (high(p) + high(q)) / 2 : q.u < 1 || p.u >= 1 ? q.u < 1 ? 1 - (q.u - p.u) / 2 : (q.u - p.u) / 2 : (q.u - p.u) / 2; };
// The side it falls on. Waves on opposite sides only cancel.
const sideAt = ([a, b]) => { const p = a.u < b.u ? a : b, q = p === a ? b : a; return p.u < 1 && q.u >= 1 && p.u < 2 - q.u ? p.side : q.u < 1 ? p.side : -p.side; };
function dusk(s, n) {
  s.night = n; s.law = s.next; s.goal = goalOf(s, n); s.got = 0; s.meter = 0; s.pulls = 0;
  s.most = s.hearts = s.law === "two" || s.level >= 4 ? 2 : PULLS; s.held = has(s, "knot");
  s.note = "night " + n + " of " + NIGHTS; s.dawn = s.t; quiet(s); s.emit("night", { n });
}
function quiet(s) { s.waves = []; s.pot = s.met = s.last = 0; s.guest = null; s.lull = 4; s.T = (s.law === "taut" ? .95 : 1.3) * (s.level >= 1 ? .92 : 1); s.full = 0; s.cold = 0; }
function foresee(s) { const n = s.night + 1; s.next = BOSS(n) || s.level >= 3 ? s.r.pick(Object.keys(LAWS).filter(q => q !== s.law)) : ""; }
function draft(s) {
  const n = s.night + 1, pool = Object.keys(BEADS).filter(id => id !== "glass" && (n > 2 || s.level || !BEADS[id].late) && !(id === "third" && s.third) && !(id === "knot" && has(s, "knot"))).map(id => ({ id, ...BEADS[id] }));
  const cards = deal(s, pool, s.level >= 2 ? 2 : 3), spots = {}, free = [0, 1, 2, 3, 4];
  for (const q of cards) if (q.id !== "third") spots[q.id] = free.splice(s.r.int(free.length), 1)[0];
  offer(s, { title: "Night " + n + ": fill " + fmt(goalOf(s, n)), line: s.next ? LAWS[s.next] : s.picks > 1 ? "Overflowing! Pick two." : "Thread one on your string.", cards, extra: [{ id: "skip", name: "Keep my string" }], spots });
}

// Something flies by, out past where a small wave reaches. A star falls: strike it and half as
// much again is in the moon. A moth climbs: strike it before it gets there and eats half.
export const tallOf = w => Math.min(104, 34 + w.size * 5) * (w.ghost ? .6 : 1);
export const REACH = 112, BESIDE = .075;
function visit(s, dt) {
  const v = s.guest;
  if (!v) { if (s.pot && s.night > 1 && (s.lull -= dt) <= 0) { const moth = s.night > 3 && s.r() < .5; s.guest = { moth, side: s.r() < .5 ? -1 : 1, h: moth ? .1 : .94, born: s.t }; s.emit("guest", { moth }); } return; }
  v.h += dt * (v.moth ? .17 : -.19);
  if (v.moth ? v.h > .95 : v.h < .1) { const ate = v.moth ? Math.floor(s.pot / 2) : 0; s.pot -= ate; s.emit(v.moth ? "eaten" : "gone", { x: 200 + v.side * 120, y: yOf(v.h), ate }); leave(s); }
}
const leave = s => { s.guest = null; s.lull = tenth(s.r.in(4, 7)); };
function strike(s, size) { const { moth, side, h } = s.guest, much = Math.ceil(s.pot * (moth ? .25 : .5)); s.pot += much; s.emit("struck", { x: 200 + side * 128, y: yOf(h), moth, much, size }); leave(s); }

const pay = (s, i, much, w, met) => {
  const q = s.beads[i]; s.pot += much; s.last = q.id === "echo" ? s.last : much; q.at = s.t; q.met = met;
  s.emit(met ? "crest" : "ring", { x: tenth(shape(s, SPOTS[i])), y: yOf(SPOTS[i]), i, id: q.id, much, size: w.size, note: tuneOf(s, i) });
};
// The string plays in one key. Its notes move on each time a wave is sent back.
const tuneOf = (s, i) => [5, 7, 8, 10, 12][i] + [0, 0, 1, 1, -1, -1, 2, 1][s.met % 8];
function worth(s, q, met) {
  if (q.id === "drum") return met ? 60 : 0;
  if (q.id === "crown") return real(s).length === 1 ? 60 : 0;
  if (q.id === "pearl") return q.n;
  return BEADS[q.id].pay;
}
function pass(s, i, w) {
  const q = s.beads[i]; let much = worth(s, q, false) * w.size;
  if (q.id === "gong" && w.size < 10) much = 0;
  if (q.id === "echo") much = s.last;
  if (!w.ghost) {
    if (q.id === "ember") { w.size++; s.T = Math.max(s.k.least, s.T * .992); }
    if (q.id === "feather") s.T = Math.min(1.5, s.T * 1.013);
    if (q.id === "prism" && s.waves.length < 6) s.waves.push({ u: 2 - w.u, side: -w.side, size: Math.max(1, Math.ceil(w.size / 2)), ghost: true, n: ++s.sent });
  }
  if (much || q.id === "feather") pay(s, i, much, w, false); else { q.dull = s.t; s.emit("dull", { x: tenth(shape(s, SPOTS[i])), y: yOf(SPOTS[i]) }); }
}
// Two waves on the same side, going through each other: twice as tall, and their sizes multiply.
function meet(s, a, b) {
  const h = (high(a) + high(b)) / 2, side = sideOf(a); if (side !== sideOf(b)) { s.emit("flat", { x: 200, y: yOf(h) }); return; }
  if (s.guest && s.guest.side === side && Math.abs(h - s.guest.h) <= BESIDE) strike(s, a.size + b.size);
  let at = -1; for (let i = 0; i < 5; i++) if (s.beads[i] && Math.abs(SPOTS[i] - h) <= NEAR && (at < 0 || Math.abs(SPOTS[i] - h) < Math.abs(SPOTS[at] - h))) at = i;
  const size = a.size * b.size; s.flares.unshift({ h, side, t: s.t, size, hit: at >= 0, tint: at < 0 ? "#bfe6ff" : BEADS[s.beads[at].id].tint }); if (s.flares.length > 4) s.flares.pop();
  if (at < 0) { s.emit("cross", { x: 200 + side * 60, y: yOf(h) }); return; }
  const q = s.beads[at]; let much = worth(s, q, true) * size;
  if (q.id === "gong" && Math.max(a.size, b.size) < 10) much = 0;
  if (q.id === "echo") much = s.last;
  if (q.id === "pearl") q.n += 6;
  if (q.id === "star") much += Math.floor(s.pot / 5);
  if (much) { s.best = Math.max(s.best, much); pay(s, at, much, { size }, true); }
}

function flick(s, way) {
  s.flicked = { t: s.t, way }; const mine = real(s), due = mine.map(w => [w, untilHome(s, w)]).filter(([, t]) => t < (s.night === 1 && s.met < 3 ? EARLY : HASTY)).sort((a, b) => a[1] - b[1])[0];
  if (due) {
    const [w, t] = due, off = Math.abs(t), x = s.x, early = t > EARLY;
    s.T = Math.max(s.k.least, s.T * s.k.quicken); s.met++;
    const grown = early ? -Math.floor(w.size / 2) : off <= PERFECT ? 2 : 1; w.size += grown; w.side = way; w.u = Math.max(0, Math.min(.12, 2 - w.u)); w.t = s.t; w.n = ++s.sent;
    s.top = Math.max(s.top, w.size); s.emit(early ? "early" : "send", { x, y: FOOT, size: w.size, perfect: off <= PERFECT, way, n: s.met });
    return;
  }
  if (mine.length >= room(s)) { s.emit("air", { x: s.x, y: FOOT }); return; }
  s.waves.push({ u: 0, side: way, size: 1, ghost: false, n: ++s.sent, t: s.t });
  s.emit("send", { x: s.x, y: FOOT, size: 1, perfect: false, way, n: s.met, fresh: true });
}

function snap(s, w) {
  const lost = s.pot;
  if (s.held) { s.held = false; s.waves = s.waves.filter(q => q !== w); s.emit("held", { x: s.x, y: FOOT }); return; }
  const free = s.night === 1 && s.free > 0; if (free) s.free--; else s.hearts--;
  s.word = { t: s.t, big: lost ? "lost " + fmt(lost) : "missed it", small: free ? "that one was free" : "flick as it reaches your thumb", tint: "#ff9a88" };
  s.snapped = { t: s.t, x: tenth(s.x) }; quiet(s); s.stop = .09; s.wait = .55; s.emit("snap", { x: s.x, y: FOOT, lost });
  if (s.hearts <= 0) s.end((lost ? "The string snapped with " + fmt(lost) + " in the moon. Night " : "You missed the wave. Night ") + s.night + " was " + fmt(s.goal - s.got) + " short.");
}
// Letting go cracks the string like a whip. Do it as a wave strikes the moon and it pays double.
function release(s) {
  if (!s.waves.length || !s.pot) { quiet(s); return; }
  const off = Math.min(...real(s).map(w => Math.abs(w.u - 1) * s.T / 2)), crack = off <= .06, gain = s.pot * (crack ? 2 : 1);
  s.got += gain; s.score += gain; s.pulls++; s.hearts--; s.cracked = { t: s.t, big: crack, much: gain };
  s.word = { t: s.t, big: "+" + fmt(gain), small: crack ? "WHIPCRACK, DOUBLE" : off <= .13 ? "a hair off the whipcrack" : "", tint: crack ? "#fff3a8" : "#dff4ff" };
  const power = clamp(gain / s.goal, .1, 1.5); s.emit("crack", { x: MOON.x, y: MOON.y, much: gain, crack, power }); s.stop = crack ? .1 : .04; quiet(s); s.wait = .3;
  if (s.got >= s.goal) {
    s.picks = s.got >= 2 * s.goal ? 2 : 1; s.done = .5; s.emit("full", { twice: s.picks > 1 });
    if (s.night === NIGHTS) s.win("You filled the moon on all eight nights.");
  } else if (s.hearts <= 0) s.end("Night " + s.night + " ended " + fmt(s.goal - s.got) + " short of a full moon.");
}

// The shape of the whole string at one height. `back` looks a little into the past.
export function shape(s, h, back = 0) {
  let x = 0;
  for (const w of s.waves) {
    const u = w.u - back * 2 / s.T; if (u < 0) continue; const at = u < 1 ? u : 2 - u, side = u < 1 ? w.side : -w.side, way = u < 1 ? 1 : -1, d = (h - at) * way, wide = .115;
    const tall = tallOf(w);
    if (Math.abs(d) < wide) x += side * tall * (.5 + .5 * Math.cos(d / wide * Math.PI));
    // The string shivers behind a big wave.
    else if (d < 0 && d > -.4) x += side * tall * .16 * Math.sin((d + wide) * 44) * (1 + d / .4);
  }
  // It is held at both ends: by the moon, and by a thumb.
  const end = Math.min(1, Math.min(h, 1 - h) * 9); return clamp(mix(s.x, 200, Math.min(1, h * 1.2)) + x * end, 12, 388);
}

const HOT = ["#46b8ff", "#4fffd2", "#b6ff5c", "#ffd23d", "#ff8a3d", "#ff4d7a", "#ffffff"];
const heatOf = size => HOT[Math.min(6, Math.floor(Math.sqrt(size - 1) * 1.05))];
const SKIES = [["#050818", "#0a1236", "#141a4d", "#2b1f5c"], ["#03141c", "#06303a", "#0d4a4c", "#1c3f5a"], ["#14061f", "#2a0d3d", "#501a54", "#7a2f55"], ["#04101f", "#0a2a4a", "#14507a", "#2a6a80"], ["#0b0810", "#25101c", "#4a1c28", "#7a3c2c"], ["#06140e", "#0c3024", "#1c5038", "#4a6a3a"], ["#0c0720", "#22104c", "#46208a", "#8a3a9a"], ["#100404", "#380c18", "#701a2a", "#b04a2c"]];

function beadArt(g, id, x, y, r, t = 0, n = 0) {
  const c = BEADS[id].tint; g.lineCap = g.lineJoin = "round";
  if (id === "drum") { box(g, x - r, y - r * .7, r * 2, r * 1.4, r * .4, c); box(g, x - r, y - r * .3, r * 2, r * .6, 0, "#5a1a1e"); }
  else if (id === "crown") { g.beginPath(); for (const [i, [a, b]] of [[-1.1, .7], [-1.1, -.6], [-.45, .05], [0, -1], [.45, .05], [1.1, -.6], [1.1, .7]].entries()) g[i ? "lineTo" : "moveTo"](x + a * r, y + b * r); g.closePath(); g.fillStyle = c; g.fill(); }
  else if (id === "gong") { disc(g, x, y, r * 1.15, c); ring(g, x, y, r * .72, "#4a2470", r * .14); disc(g, x, y, r * .3, "#4a2470"); }
  else if (id === "ember") { g.beginPath(); g.moveTo(x, y - r * 1.4); g.quadraticCurveTo(x + r * 1.4, y + r * .1, x, y + r * 1.05); g.quadraticCurveTo(x - r * 1.4, y + r * .1, x, y - r * 1.4); g.fillStyle = c; g.fill(); disc(g, x, y + r * .4, r * .4, "#fff0b0"); }
  else if (id === "feather") { g.save(); g.translate(x, y); g.rotate(.7); g.beginPath(); g.ellipse(0, 0, r * .55, r * 1.35, 0, 0, TAU); g.fillStyle = c; g.fill(); line(g, [{ x: 0, y: -r }, { x: 0, y: r * 1.7 }], "#4a7a92", r * .12); g.restore(); }
  else if (id === "echo") for (const q of [1.15, .75, .35]) ring(g, x, y, r * q, c, r * .2);
  else if (id === "prism") { g.beginPath(); g.moveTo(x, y - r * 1.2); g.lineTo(x + r * 1.15, y + r * .8); g.lineTo(x - r * 1.15, y + r * .8); g.closePath(); g.fillStyle = c; g.fill(); line(g, [{ x, y: y - r * 1.2 }, { x: x + r * .15, y: y + r * .8 }], "#fff", r * .14); }
  else if (id === "star") { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - TAU / 4 + t * .4, d = i % 2 ? r * .55 : r * 1.35; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fillStyle = c; g.fill(); }
  else if (id === "knot") { ring(g, x - r * .4, y, r * .6, c, r * .34); ring(g, x + r * .4, y, r * .6, c, r * .34); }
  else if (id === "third") for (const q of [-1, 0, 1]) { g.beginPath(); g.moveTo(x - r, y + q * r * .6); g.bezierCurveTo(x - r * .3, y + q * r * .6 - r, x + r * .3, y + q * r * .6 + r, x + r, y + q * r * .6); g.strokeStyle = c; g.lineWidth = r * .22; g.stroke(); }
  else { const q = id === "pearl" ? r * (.8 + Math.min(.5, n / 400)) : r; disc(g, x, y, q, c); disc(g, x - q * .3, y - q * .35, q * .3, "#ffffffcc"); }
}
function moonArt(g, s) {
  const share = clamp((s.got + s.pot) / s.goal, 0, 2), r = 40 + 10 * Math.min(1, share) + (s.pot ? 1.5 * Math.sin(s.real * 6) * Math.min(1, share) : 0), hot = share >= 1;
  glow(g, MOON.x, MOON.y, 120 + 90 * Math.min(1, share), hot ? "#ffd070" : "#fff3cf", .45 + .3 * Math.min(1, share));
  disc(g, MOON.x, MOON.y, r, hot ? "#ffe9a0" : "#d9dff2"); g.save(); g.beginPath(); g.arc(MOON.x, MOON.y, r, 0, TAU); g.clip();
  // The moon fills from below with what has been rung.
  if (!hot) { g.fillStyle = "#fff0bd"; g.fillRect(MOON.x - r, MOON.y + r - 2 * r * share, 2 * r, 2 * r); } g.restore();
  ring(g, MOON.x, MOON.y, r + 7, "#ffffff22", 4); g.beginPath(); g.arc(MOON.x, MOON.y, r + 7, -TAU / 4, -TAU / 4 + TAU * Math.min(1, share)); g.strokeStyle = "#ffd75e"; g.lineWidth = 4; g.stroke();
  if (share > 1) { g.beginPath(); g.arc(MOON.x, MOON.y, r + 14, -TAU / 4, -TAU / 4 + TAU * (share - 1)); g.strokeStyle = "#ff8ad0"; g.lineWidth = 4; g.stroke(); }
  const str = s.pot ? fmt(s.pot) : fmt(Math.max(0, s.goal - s.got)); text(g, str, MOON.x, MOON.y + (s.pot ? 1 : -4), Math.min(34, r * 3.1 / str.length + 4), "#2a2140", "center", 900); if (!s.pot) text(g, "to fill", MOON.x, MOON.y + 17, 13, "#4a4468");
}

// ---- Simulated players. One pair of hands, different wishes. ----
// What a string is worth to someone who means to keep `waves` going: what one trip of a wave
// pays, and what one meeting on the best bead pays, with waves of a middling size.
export function weigh(beads, waves, law) {
  const size = 11, solo = waves < 2; let trip = 0, met = 0, tempo = 0, grow = 0, ghosts = 0;
  beads.forEach((q, i) => {
    if (!q) return; const mid = SPOTS[i] > .3 && SPOTS[i] < .75 ? 1 : .8;
    trip += { glass: 10, drum: 0, crown: solo ? 60 : 0, gong: 25, ember: 10, feather: 5, pearl: q.n, echo: i ? 14 : 8, prism: 14, star: 10, knot: 0 }[q.id];
    met = Math.max(met, mid * ({ glass: 10, drum: 60, crown: 0, gong: 32, ember: 11, feather: 5, pearl: q.n + 14, echo: 9, prism: 10, star: 45, knot: 0 }[q.id]));
    tempo += { ember: -.05, feather: .16, knot: .12 }[q.id] ?? 0; grow += q.id === "ember" ? .22 : 0; ghosts += q.id === "prism" ? .25 : 0;
  });
  return (trip * waves + met * size * (waves - 1 + ghosts) * .8) * (1 + grow) * (1 + tempo * (law === "taut" ? 1.6 : 1));
}
const best = (list, value) => list.reduce((a, _, i) => value(list[i]) > value(list[a]) ? i : a, 0);
const after = (s, ask, id) => s.beads.map((q, i) => i === ask.spots[id] ? { id, n: 10 } : q);
const plan = (waves, greed = 1.05, dare = .72) => ({ waves, greed, dare, pick(s, ask) {
  const now = weigh(s.beads, waves, s.next), gain = q => q.id === "third" ? now * (waves > 1 ? 1.35 : .5) : weigh(after(s, ask, q.id), waves, s.next), i = best(ask.cards, gain); return gain(ask.cards[i]) > now ? i : ask.cards.length;
} });
// Someone who loves one kind of bead and takes it whenever it is dealt.
const only = (...ids) => ({ ...plan(2), pick(s, ask, r) { const i = ask.cards.findIndex(q => ids.includes(q.id)); return i >= 0 && !(s.beads[ask.spots[ask.cards[i].id]]?.id === ids[0]) ? i : ask.cards.length; } });
const PLAYERS = {
  planner: { ...plan(3), waves: 3 }, careless: { ...plan(2, .9), pick: (s, ask, r) => r.int(ask.cards.length), skill: .45 },
  "one wave": plan(1), timid: { ...plan(2, .4, .95) }, greedy: { ...plan(3, 2, .6) }, "keeps glass": { ...plan(2), pick: (s, ask) => ask.cards.length },
  "only drums": only("drum"), "only pearls": only("pearl"), "only crowns": { ...only("crown"), waves: 1 }, "only gongs": only("gong"), "only embers": only("ember"), "only stars": only("star"),
};

// One pair of hands with different wishes. It hears the beat with an error that grows as the string quickens.
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, near = () => (m.r() + m.r() + m.r() + m.r() - 2) * 1.73, blur = (.024 + .05 * (1 - skill)) * Math.pow(1.3 / s.T, .8) * (s.law === "cloud" ? 1.3 : 1); m.way ??= 1; m.x ??= 200; m.errs ??= {};
    const err = key => m.errs[key] ??= near() * blur, go = () => { m.way = -m.way; m.to = 200 + m.way * 62; m.busy = s.t + .1; };
    if (Object.keys(m.errs).length > 60) m.errs = {};
    if (s.done > 0 || s.wait > 0) { m.off = s.t; return { down: false, x: 200, y: 690 }; }
    if (s.t - (m.off ?? -9) < .2) return { down: false, x: 200, y: 690 };
    const mine = real(s), rush = (wish.waves ?? 2), need = s.goal - s.got;
    if (s.t > (m.busy ?? 0)) {
      const due = mine.find(w => untilHome(s, w) <= err(w.n));
      if (due) go();
      else if (!mine.length) { if (s.t - s.dawn > .5) go(); }
      else {
        const enough = s.pot >= need * (wish.greed ?? 1) || s.T < (wish.dare ?? .72) && s.pot > need * .25 || s.pulls < s.most - 1 && s.pot > need && s.T < .9;
        if (enough) { const w = mine.find(q => q.u < 1), t = w ? (1 - w.u) * s.T / 2 : 9; if (t < .12 && t <= Math.abs(err("let" + w.n))) { m.off = s.t; return { down: false, x: m.x, y: 690 }; } }
        else if (mine.length < Math.min(rush, room(s)) && mine.every(w => untilHome(s, w) > HASTY + .03)) {
          // It aims the meeting at the bead it likes best, if there is time to.
          const w = mine[mine.length - 1], h = meetAt(w), like = q => !q ? 0 : wish.like?.(q, s) ?? ({ drum: 60, star: 50, pearl: q.n, gong: 30, ember: 10, echo: 20, crown: 0, knot: 0, feather: 2, prism: 10 }[q.id] ?? 10);
          let best = -1; s.beads.forEach((q, i) => { if (q && SPOTS[i] > .3 && (best < 0 || like(q) > like(s.beads[best]))) best = i; }); if (best >= 0 && Math.abs(h - SPOTS[best] - err("aim" + w.n) * .5) < .02) { m.way = w.side; go(); }
        }
      }
    }
    m.x += clamp((m.to ?? 200) - m.x, -14, 14); return { down: true, x: m.x, y: 690 };
  };
}

export default {
  id: "moon", name: "Moonstring", how: "Flick the string. Flick again as the wave comes home.", tip: "Two waves multiply where they meet. Let go to keep what the moon holds.", tint: "#16234f",
  music: { root: -3, bpm: 92 }, bloom: .6, cover: .62, demo: 1, unseen: ["k", "flares", "word"], letsGo: ["crack"],
  ladder: ["The string starts quicker.", "Two beads to choose from, not three.", "Every night has a rule of its own.", "Two pulls a night.", "Every moon takes half as much again."],
  tune: { drain: [.04, .02, .15], quicken: [.976, .95, .99], least: [.62, .5, .9] },
  begin(s) {
    Object.assign(s, { x: 200, vx: 0, went: 0, armed: true, flicked: null, waves: [], sent: 0, beads: [0, 1, 2, 3, 4].map(i => i % 2 ? null : { id: "glass", n: 10, at: -9, dull: -9 }), third: false, next: "", law: "", free: 2, picks: 1, best: 0, top: 1, flares: [], word: null, snapped: null, cracked: null, wait: 0, done: 0, heat: .1, meter: 0, hearts: PULLS, most: PULLS });
    dusk(s, 1);
  },
  step(s, i, dt) {
    if (s.done > 0) { s.done -= dt; if (s.done <= 0) { foresee(s); draft(s); } return; }
    if (s.wait > 0) s.wait -= dt;
    // Only the thumb's quick moves are flicks. A slow one just carries the end of the string.
    const dx = i.pressed || !i.down ? 0 : i.x - s.was; s.was = i.x; if (i.pressed) { s.vx = s.went = 0; s.armed = true; }
    s.vx += (dx / dt - s.vx) * .2; if (dx * s.went < 0 || Math.abs(s.vx) < 60) { s.went = 0; s.armed = true; } s.went += dx;
    if (i.pressed) s.grip = i.x - s.x; s.x = i.down ? clamp(i.x - s.grip, 60, 340) : s.x + (200 - s.x) * Math.min(1, dt * 9);
    if (i.down && (i.x - s.grip < 60 || i.x - s.grip > 340)) s.grip = i.x - s.x;
    if (i.down && s.armed && s.wait <= 0 && Math.abs(s.went) >= 14 && Math.abs(s.vx) > 240) { s.armed = false; flick(s, Math.sign(s.went)); }
    // Many people flick and lift in one go. That is still a flick, and the wave runs on.
    if (i.released && s.wait <= 0 && s.t - (s.flicked?.t ?? -9) > (s.night === 1 ? .3 : .12)) { release(s); if (s.over || s.done > 0) return; }
    // A string nobody plays goes cold.
    s.cold = s.waves.length ? 0 : s.cold + dt * s.k.drain; if (s.cold >= 1) { s.end("The string went cold."); return; }
    const was = s.waves.map(high), before = s.waves.slice(), way = before.map(w => w.u < 1 ? 1 : -1);
    for (const w of s.waves) { const u = w.u; w.u += dt * 2 / s.T; if (u < 1 && w.u >= 1) s.emit("moon", { x: MOON.x, y: MOON.y, size: w.size, ghost: w.ghost }); }
    before.forEach((w, n) => { if (w.ghost && w.fresh !== false) { w.fresh = false; return; } const now = high(w); for (let q = 0; q < 5; q++) if (s.beads[q] && (was[n] - SPOTS[q]) * (now - SPOTS[q]) <= 0 && was[n] !== now && now !== SPOTS[q]) pass(s, q, w); });
    before.forEach((w, n) => { const v = s.guest; if (v && sideOf(w) === v.side && tallOf(w) >= REACH - 10 && (was[n] - v.h) * (high(w) - v.h) <= 0) strike(s, w.size); });
    for (let a = 0; a < before.length; a++) for (let b = a + 1; b < before.length; b++) if (way[a] !== way[b] && (was[a] - was[b]) * (high(before[a]) - high(before[b])) < 0) meet(s, before[a], before[b]);
    s.waves = s.waves.filter(w => !w.ghost || w.u < 2); if (s.waves.length) visit(s, dt);
    const gone = s.waves.find(w => !w.ghost && untilHome(s, w) < -LATE); if (gone) snap(s, gone);
    const share = (s.got + s.pot) / s.goal; s.meter = Math.min(1, share); if (share >= 1 && !s.full && s.pot) { s.full = 1; s.emit("brim", { x: MOON.x, y: MOON.y }); } if (share >= 2 && s.full === 1 && s.pot) { s.full = 2; s.emit("brim", { x: MOON.x, y: MOON.y, twice: true }); }
  },
  chosen(s, id, ask) {
    if (id === "third") s.third = true; else if (id !== "skip") s.beads[ask.spots[id]] = { id, n: 10, at: s.t, dull: -9 };
    if (id !== "skip" && --s.picks > 0) { draft(s); return; }
    s.picks = 1; dusk(s, s.night + 1);
  },
  card(g, it, x, y, r, s) {
    const spot = s.ask.spots[it.id]; if (spot == null) { beadArt(g, it.id, x, y, r * .55, s.real); return; }
    line(g, [{ x, y: y - r }, { x, y: y + r }], "#ffffff55", 2); SPOTS.forEach((h, i) => { const yy = y + r - h * r * 2; if (i === spot) { glow(g, x, yy, r * .7, it.tint, .7); beadArt(g, it.id, x, yy, r * .3, s.real); } else if (s.beads[i]) disc(g, x, yy, 3.5, BEADS[s.beads[i].id].tint); });
  },
  draw(g, s, input) {
    sky(g, s, ...SKIES[(s.night - 1) % 8]); const share = clamp((s.got + s.pot) / s.goal, 0, 1.5), mine = real(s), tall = Math.max(1, ...mine.map(w => w.size));
    for (let i = 0; i < 60; i++) { const x = (i * 97.3) % 440 - 20, y = (i * i * 7.7 + i * 53) % 800 - 20; g.globalAlpha = .15 + .15 * Math.sin(s.real * 1.3 + i * 2.399) + .3 * Math.min(1, share); disc(g, x, y, (i % 7 ? .9 : 1.6) * (1 + share * .4), "#cfe0ff"); } g.globalAlpha = 1;
    // Two waves meeting light the whole sky at that height.
    g.save(); g.globalCompositeOperation = "lighter";
    for (const f of s.flares) { const p = (s.t - f.t) / (f.hit ? .5 : .25); if (p >= 1) continue; const y = yOf(f.h), big = f.hit ? clamp(.35 + Math.log(f.size + 1) * .16, .4, 1.2) : .2; g.globalAlpha = (1 - p) * .8; g.fillStyle = f.tint; g.beginPath(); g.ellipse(200, y, 420 * (.4 + p), 46 * big * (1 - p), 0, 0, TAU); g.fill(); g.globalAlpha = (1 - p); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(200, y, 300 * (.4 + p), 9 * big * (1 - p), 0, 0, TAU); g.fill(); if (f.hit) glow(g, 200 + f.side * 90, y, 210 * big, f.tint, 1 - p); }
    g.restore(); g.globalAlpha = 1; moonArt(g, s);
    const N = 74, path = back => Array.from({ length: N + 1 }, (_, n) => ({ x: shape(s, n / N, back), y: yOf(n / N) }));
    const limp = s.snapped && s.t - s.snapped.t < .5 ? (s.t - s.snapped.t) / .5 : 0;
    if (limp) { // The broken string whips up and away.
      for (let q = 0; q < 2; q++) line(g, Array.from({ length: 24 }, (_, n) => ({ x: 200 + Math.sin(n * .7 + limp * 16 + q) * n * 3.2 * (1 - limp), y: TOP + n * 19 * (1 - limp) })), q ? "#ffffff" : "#ff705c66", q ? 3 : 10);
    } else {
      g.save(); g.globalCompositeOperation = "lighter"; g.lineJoin = g.lineCap = "round";
      if (s.waves.length) for (let q = 6; q > 0; q--) { g.globalAlpha = .2 * (1 - q / 7); line(g, path(q * .032), heatOf(tall), q % 2 ? 2 : 9); }
      g.globalAlpha = 1; const now = path(0); line(g, now, "#7fd4ff2e", 13);
      // Each wave burns its own colour, hotter as it grows.
      for (const w of s.waves) { const c = heatOf(w.size), h = high(w), part = []; for (let n = 0; n <= N; n++) if (Math.abs(n / N - h) < .12) part.push(now[n]); if (part.length > 1) { g.globalAlpha = w.ghost ? .35 : .8; line(g, part, c, 9 + Math.min(12, w.size * .6)); } const x = shape(s, h); glow(g, x, yOf(h), 40 + Math.min(70, w.size * 4), c, w.ghost ? .4 : .9); }
      g.restore(); g.globalAlpha = 1; line(g, now, "#ffffff", 3.4);
    }
    const v = s.guest;
    if (v && !limp) {
      const x = 200 + v.side * 128, y = yOf(v.h), c = v.moth ? "#ff5a5a" : "#7dffd8";
      if (v.moth) { const f = Math.sin(s.real * 22) * .5 + .7; glow(g, x, y, 46, c, .7); g.fillStyle = "#1a0510"; g.strokeStyle = c; g.lineWidth = 2.5; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q * 30 * f, y - 26, x + q * 25 * f, y + 1); g.quadraticCurveTo(x + q * 19 * f, y + 19, x, y + 7); g.fill(); g.stroke(); } disc(g, x, y, 4.5, c); }
      else { g.save(); g.globalCompositeOperation = "lighter"; for (let i = 1; i < 9; i++) disc(g, x + v.side * i * .8, y - i * 9, 9 - i, "rgba(160,255,230," + (.5 - i * .05) + ")"); g.restore(); glow(g, x, y, 50, c, .9); disc(g, x, y, 10, "#eafff8"); ring(g, x, y, 17 + 3 * Math.sin(s.real * 8), c, 2); }
      g.globalAlpha = .3; line(g, [{ x: 200 + v.side * 30, y }, { x: x - v.side * 24, y }], c, 1.5); g.globalAlpha = 1;
    }
    // The faint mark slides down the string: flick now, and that is where two waves will meet.
    const open = mine.length && mine.length < room(s), pair = mine.length === 2 && !open;
    if ((open || pair) && !limp) {
      const w = mine[mine.length - 1], h = pair ? nextMeet(...mine) : meetAt(w), side = pair ? sideAt(mine) : -w.side, near = SPOTS.some((q, i) => s.beads[i] && Math.abs(q - h) <= NEAR); if (h > .15 && h < .94) { const y = yOf(h), x = 200 + side * 58; g.save(); g.translate(x, y); g.rotate(TAU / 8); const r = near ? 8 : 5; if (near) glow(g, 0, 0, 34, "#fff3a8", .9); g.fillStyle = near ? "#fff7c8" : "#ffffff90"; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); g.globalAlpha = near ? .7 : .25; line(g, [{ x: x - side * 14, y }, { x: 200 + side * 16, y }], "#fff3a8", 1.5); g.globalAlpha = 1; }
    }
    if (!limp) s.beads.forEach((q, i) => {
      if (!q) { disc(g, shape(s, SPOTS[i]), yOf(SPOTS[i]), 3, "#ffffff70"); return; }
      const x = shape(s, SPOTS[i]), y = yOf(SPOTS[i]), hit = clamp(1 - (s.t - q.at) / (q.met ? .6 : .3), 0, 1), r = 11 + hit * (q.met ? 13 : 6), c = BEADS[q.id].tint, sleep = q.id === "gong" && tall < 10 && mine.length || q.id === "crown" && mine.length > 1 || q.id === "drum" && mine.length < 2;
      disc(g, x, y, r + 5, "#050818b0"); if (hit) glow(g, x, y, 40 + 50 * hit, c, hit); g.globalAlpha = sleep ? .5 : 1; beadArt(g, q.id, x, y, r, s.real, q.n); g.globalAlpha = 1;
    });
    if (s.law === "cloud") for (let i = 0; i < 9; i++) { const x = i * 52 - 6 + 12 * Math.sin(s.real * .5 + i); disc(g, x, 580 + 16 * Math.sin(i * 2.1), 48, "#3a4570"); disc(g, x + 20, 628, 44, "#2c3558"); }
    // Thumb: a ring closes on it as a wave comes home. Flick when they touch.
    let soon = null; for (const w of mine) { const t = untilHome(s, w); if (w.u > 1 && (!soon || t < soon.t)) soon = { t, w }; }
    if (soon && s.law !== "cloud") { const t = Math.max(0, soon.t), c = Math.abs(soon.t) <= PERFECT ? "#ffffff" : heatOf(soon.w.size); g.globalAlpha = clamp(1.25 - t / (s.T / 2), .1, 1); ring(g, s.x, FOOT, 19 + t * 130, c, 4); g.globalAlpha = 1; }
    const kick = s.flicked ? clamp(1 - (s.t - s.flicked.t) / .16, 0, 1) : 0; glow(g, s.x, FOOT, 60 + 30 * kick, "#bff0ff", .8); disc(g, s.x, FOOT, 16 + 5 * kick, "#ffffff"); disc(g, s.x, FOOT, 9, input?.down ? "#4fb8ff" : "#8fd8ff");
    if (!s.waves.length && !s.pot && s.wait <= 0 && !s.over && !limp && s.t - s.dawn > .3) { const a = Math.sin(s.real * 5) * 46; g.globalAlpha = .55; line(g, [{ x: 200 - 52, y: FOOT + 42 }, { x: 200 + 52, y: FOOT + 42 }], "#ffffff50", 3); disc(g, 200 + a, FOOT + 42, 8, "#fff"); g.globalAlpha = 1; }
    if (s.full && s.night < 3 && s.pot) text(g, "let go to keep it", 200, 708, 20, "#ffe9a0");
    if (s.t - s.dawn < 1.1 && s.night > 1) { g.globalAlpha = clamp((1.1 - s.t + s.dawn) * 3, 0, 1); text(g, "NIGHT " + s.night, 200, 400, 38, "#fff"); g.globalAlpha = 1; }
    const q = s.word; if (q && s.t - q.t < 1.1 && s.t - s.dawn > 1) { const p = (s.t - q.t) / 1.1, pop = p < .1 ? .6 + p * 5 : 1.1 - Math.min(.1, (p - .1) * .5); g.globalAlpha = p > .7 ? (1 - p) / .3 : 1; g.save(); g.translate(200, 372); g.scale(pop, pop); const size = Math.min(76, 560 / q.big.length); text(g, q.big, 2, 3, size, "#0009", "center", 900); text(g, q.big, 0, 0, size, q.tint, "center", 900); if (q.small) text(g, q.small, 0, size * .72 + 6, 19, "#fff"); g.restore(); g.globalAlpha = 1; }
  },
  fx: {
    // The thumb is the drum, the beads are the tune and the moon is the bell.
    send(k, e) { const p = clamp(e.size / 24, 0, 1); k.sound("thud", .25 + .6 * p); k.sound("string", e.perfect ? 2 : 0, .5 + .5 * p); if (e.perfect) { k.sound("snap", .4 + .4 * p); k.ring(e.x, e.y, 70 + 60 * p, "#fff", 6, .35); } k.burst(e.x, e.y, heatOf(e.size), { n: (e.perfect ? 16 : 7) + e.size / 2, speed: 180 + 220 * p, size: 4 + 2 * p, dir: -Math.PI / 2, wide: 2.2 }); k.shake(1 + 5 * p); k.buzz(e.perfect ? 18 : 9); if (e.perfect && e.size % 5 < 2 && e.size > 4) k.say(e.x, e.y - 60, "size " + e.size, "#fff", 18 + 8 * p); },
    early(k, e) { k.sound("thud", .2); k.sound("bad"); k.say(e.x, e.y - 60, "too early: half size", "#ffc2a8", 19); k.shake(3); },
    air(k) { k.sound("swish", .15); },
    ring(k, e) { const p = clamp(e.size / 24, 0, 1); k.sound(e.id === "drum" ? "thud" : e.id === "gong" ? "string" : "note", e.note - (e.id === "gong" ? 5 : 0), e.id === "gong" ? 1 : .11 + .12 * p, .3 + .5 * p); if (p > .3) k.sound("note", e.note + 5, .05 * p); k.burst(e.x, e.y, BEADS[e.id].tint, { n: 5 + 10 * p, speed: 130 + 200 * p, size: 3.5 + 2 * p }); k.ring(e.x, e.y, 26 + 34 * p, BEADS[e.id].tint, 3); },
    guest(k, e) { k.sound("drop", e.moth ? 2 : 12, .12); },
    struck(k, e) { k.sound("chord", e.moth ? [2, 7, 9] : [10, 12, 14, 15, 17], .1, .035); k.sound("thud", .8); k.burst(e.x, e.y, e.moth ? "#ff8a7a" : "#b8ffe8", { n: 42, speed: 420, size: 6, life: .8 }); k.ring(e.x, e.y, 130, e.moth ? "#ff8a7a" : "#9dffe0", 8, .55); k.shake(9); k.say(e.x, e.y - 26, "+" + fmt(e.much), e.moth ? "#ffd0c4" : "#d8fff2", 30); k.buzz(20, 30, 40); },
    gone(k) { k.sound("swish", .2); },
    eaten(k, e) { k.sound("bad"); k.shake(9); k.flash("#ff4a24", .2); k.say(200, 262, "a moth ate " + fmt(e.ate), "#ffb0a0", 22); k.buzz(60); },
    offer(k) { k.sound("chord", [7, 12], .06, .08); },
    chosen(k, e) { k.sound("chord", [9, 14, 17], .08, .05); k.burst(e.x, e.y, "#fff0b0", { n: 16, speed: 240, size: 4 }); k.buzz(14); },
    dull(k) { k.sound("tick", .02); },
    crest(k, e) { const p = clamp(Math.log(e.size + 1) / 6, .1, 1); k.sound("chord", [e.note - 5, e.note, e.note + 2, e.note + 5], .07 + .07 * p, .018); k.sound("thud", .5 + .5 * p); k.burst(e.x, e.y, BEADS[e.id].tint, { n: 18 + 34 * p, speed: 260 + 340 * p, size: 5 + 3 * p, life: .7 }); k.ring(e.x, e.y, 90 + 170 * p, BEADS[e.id].tint, 5 + 7 * p, .5); k.shake(3 + 9 * p); if (p > .5) k.flash(BEADS[e.id].tint, .1 + .14 * p); k.say(e.x, e.y - 26, "+" + fmt(e.much), "#fff", 22 + 20 * p); k.buzz(12, 20, 12 + 30 * p); },
    cross(k) { k.sound("tick", .03); }, flat(k) { k.sound("swish", .1); },
    moon(k, e) { if (e.ghost) return; const p = clamp(e.size / 24, 0, 1); k.sound("string", -5, .3 + .7 * p); k.ring(e.x, e.y, 60 + 50 * p, "#fff3cf", 2 + 4 * p, .45); },
    brim(k, e) { k.sound("chord", [5, 8, 10, 13], .08, .05); k.ring(e.x, e.y, 150, e.twice ? "#ff8ad0" : "#ffd75e", 7, .6); k.say(e.x, e.y + 86, e.twice ? "TWO PICKS!" : "FULL!", e.twice ? "#ffc0e6" : "#ffe9a0", 26); k.buzz(20); },
    crack(k, e) { const p = clamp(e.power, .1, 1.2); k.sound("snap", 1); k.sound("thud", .4 + .5 * p); k.sound("chord", e.crack ? [0, 5, 7, 10, 12, 15, 17] : [5, 7, 10, 12], .08 + .05 * p, .04); k.burst(e.x, e.y, "#ffe08a", { n: 30 + 70 * p, speed: 380 + 320 * p, size: 5 + 3 * p, life: 1, pull: 500 }); for (const q of [1, 1.7, 2.6]) k.ring(e.x, e.y, 110 * q * (.6 + .6 * p), e.crack ? "#fff3a8" : "#cfe6ff", 9, .4 + q * .12); k.flash(e.crack ? "#fff0b0" : "#9fd0ff", .16 + .2 * p); k.shake(5 + 10 * p); k.buzz(30, 20, 50); },
    full(k) { k.sound("chord", [10, 12, 15, 17, 20], .07, .06); },
    held(k, e) { k.sound("snap", .6); k.say(e.x, e.y - 70, "the knot held", "#d6e0ff", 24); k.shake(6); },
    snap(k, e) { k.sound("snap", 1); k.sound("bad"); k.shake(14); k.flash("#ff4a24", .26); k.burst(e.x, e.y, "#ff9a7a", { n: 26, speed: 420, size: 5 }); k.buzz(80); },
    night(k, e) { if (e.n > 1) k.sound("chord", [0, 5, 7, 12], .06, .07); },
  },
  hand, bot: hand(PLAYERS.planner), pick: PLAYERS.planner.pick,
  players: PLAYERS,
  tally: s => ({ stages: s.night - 1 + (s.won ? 1 : 0), build: [...s.beads.filter(q => q && q.id !== "glass").map(q => q.id), ...(s.third ? ["third"] : [])], top: s.top, best: s.best }),
};
