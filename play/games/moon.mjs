// A string hangs from the moon and you hold the other end. Flick it and a wave runs up,
// turns over at the moon and comes home to your thumb, which catches it. There are two waves:
// while you hold one the other is flying, and where they would crash slides down the string as
// a spark. Flick when the spark is on the bead you want, but not on the one that just rang.
// Two beads are lit. The green one makes your waves grow, the gold one pays three times.
// Higher beads pay more, but the spark only slides down, and a high crash leaves the next spark
// low. If it slides off the bottom the string snaps and the moon is empty. Touch the moon to keep
// what it holds. Lifting the thumb means nothing, because many people lift after every flick.
import { Math } from "../kit/maths.mjs";
import { clamp, mix, tenth, TAU } from "../kit/run.mjs";
import { box, disc, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

export const TOP = 206, FOOT = 652, LONG = FOOT - TOP, SPOTS = [.2, .35, .5, .65, .8], NIGHTS = 8, PULLS = 3;
const MOON = { x: 200, y: 158 };
// How near a bead a crash has to be, and how long a hurried thumb is forgiven at either end.
export const NEAR = .06, BUFFER = .12, GRACE = .07;
export const GOALS = [1500, 11000, 55000, 220000, 750000, 2400000, 6500000, 16000000];
const BOSS = n => n % 3 === 0;
const LAWS = { cloud: "Clouds hide the string near your thumb. Listen.", dark: "Only one bead is lit, green and gold by turns.", taut: "The string starts quick." };

export const BEADS = {
  glass: { name: "Glass", tint: "#8fdcff", pay: 10, line: "The plain one." },
  drum: { name: "Drum", tint: "#ff7a5c", pay: 100, line: "Worth ten Glass, but the string quickens." },
  feather: { name: "Feather", tint: "#d6f5ff", pay: 10, line: "When it is lit, the string slows down." },
  ember: { name: "Ember", tint: "#ff9a3c", pay: 10, line: "When it is lit, your waves grow by three." },
  pearl: { name: "Pearl", tint: "#ffe9f4", pay: 10, line: "Worth half a Glass more every crash, for good." },
  echo: { name: "Echo", tint: "#7dffd0", pay: 0, line: "Pays twice what the last crash paid." },
  crown: { name: "Crown", tint: "#ffc63d", pay: 15, line: "Worth more for every light you hit in a row." },
  chime: { name: "Chime", tint: "#d9a0ff", pay: 5, line: "Sets off the beads just above and below it.", late: true },
  star: { name: "Lodestar", tint: "#fff27a", pay: 10, line: "When it is lit, the whole moon grows by a third.", late: true },
  magnet: { name: "Magnet", tint: "#7fa8ff", pay: 15, line: "Lights keep coming here.", late: true },
};
export const fmt = n => n < 100000 ? String(Math.round(n)).replace(/(\d)(\d{3})$/, "$1,$2") : n < 1e6 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
// Where a wave is, from 0 at the thumb to 1 at the moon, and which side it bulges.
export const high = w => w.u < 1 ? w.u : Math.max(0, 2 - w.u), sideOf = w => w.u < 1 ? w.side : -w.side;
export const goalOf = (s, n) => GOALS[n - 1] * (s.level >= 5 ? 1.5 : 1);
export const yOf = h => FOOT - h * LONG;
// The spark: a wave sent now would crash into the one that is flying here.
export const spark = s => s.hold === 1 && s.waves.length === 1 ? 1 - s.waves[0].u / 2 : null;
export const beadAt = (s, h) => SPOTS.reduce((at, q, i) => s.beads[i] && Math.abs(q - h) <= NEAR && (at < 0 || Math.abs(q - h) < Math.abs(SPOTS[at] - h)) ? i : at, -1);

function dusk(s, n) {
  s.night = n; s.law = s.next; s.goal = goalOf(s, n); s.got = 0; s.meter = 0;
  s.most = s.hearts = s.level >= 4 ? 2 : PULLS; s.note = "night " + n + " of " + NIGHTS; s.dawn = s.t; quiet(s); s.emit("night", { n });
}
// A fresh pull: both waves in your hand, a little bigger and a little quicker every night.
function quiet(s) {
  s.waves = []; s.hold = 2; s.crash = null; s.pot = s.last = s.row = s.sends = s.full = s.cold = s.empty = 0; s.size = s.night; s.early = -9; s.late = 0; s.T = (s.law === "taut" ? 1.3 : 1.84 - .04 * s.night) * (s.level >= 1 ? .9 : 1);
  s.rest = -1; s.wound = 0; s.lights = s.sent ? [] : [2, 0]; while (s.lights.length < 2) s.lights.push(s.law === "dark" && s.lights.length ? -1 : light(s, s.lights));
}
// The first light is green and makes the waves grow, the second is gold and pays three times.
// Ring either and that light alone moves, to a bead that had none. In the dark there is one
// light, and it changes colour every time it is rung.
export const GOLD = 3, isGreen = (s, i) => i >= 0 && s.lights[0] === i, isGold = (s, i) => i >= 0 && s.lights[1] === i;
function light(s, not) {
  const on = [0, 1, 2, 3, 4].filter(i => s.beads[i] && !not.includes(i)), drawn = on.filter(i => s.beads[i].id === "magnet");
  return drawn.length && s.r() < .75 ? drawn[0] : s.r.pick(on);
}
function foresee(s) { const n = s.night + 1; s.next = BOSS(n) || s.level >= 3 ? s.r.pick(Object.keys(LAWS).filter(q => q !== s.past)) : ""; s.past = s.next || s.past; }
function draft(s) {
  const n = s.night + 1, pool = Object.keys(BEADS).filter(id => id !== "glass" && (n > 2 || s.level || !BEADS[id].late) && !(id === "magnet" && s.beads.some(q => q?.id === id))).map(id => ({ id, ...BEADS[id] }));
  // An empty place is filled before a good bead is lost, while there is one.
  const cards = deal(s, pool, s.level >= 2 ? 2 : 3), spots = {}, places = [0, 1, 2, 3, 4], bare = places.filter(i => !s.beads[i]);
  for (const q of cards) { const from = bare.length ? bare : places, i = s.r.pick(from); spots[q.id] = i; for (const list of [bare, places]) if (list.includes(i)) list.splice(list.indexOf(i), 1); }
  offer(s, { title: "Night " + n + ": fill " + fmt(goalOf(s, n)), line: s.picks > 1 ? "Overflowing! Pick two." : s.next ? LAWS[s.next] : "Thread one on your string.", cards, extra: [{ id: "skip", name: "Keep my string" }], spots });
}

// What a crash on bead i does. The size of both waves counts, so a wave twice as big pays four
// times. So does height: the second bead pays double, the top one five times. Gold pays triple.
// A bead that has just rung pays nothing until another one rings, unless it is lit.
export const isLit = (s, i) => isGreen(s, i) || isGold(s, i);
export const tired = (s, i) => i === s.rest && !isLit(s, i);
export const worth = (s, i, lit = isLit(s, i)) => {
  const q = s.beads[i], big = s.size * s.size * (i + 1) * (lit && isGold(s, i) ? GOLD : 1);
  return q.id === "echo" ? s.last * 2 * (lit && isGold(s, i) ? GOLD : 1) : q.id === "star" ? 10 * big + (lit ? Math.floor(s.pot / 3) : 0) : (q.id === "pearl" ? q.n : q.id === "crown" ? 15 * (s.row + (lit ? 1 : 0)) : BEADS[q.id].pay) * big;
};
function strike(s, i, lit, from = -1) {
  const q = s.beads[i], much = worth(s, i, lit); s.pot += much; q.at = s.t; q.lit = lit; if (q.id !== "echo") s.last = much;
  if (q.id === "pearl") q.n += 5;
  if (q.id === "drum") s.T *= .97;
  if (q.id === "feather" && lit) s.T = Math.min(1.84, s.T * 1.05);
  if (q.id === "ember" && lit) s.size += isGreen(s, i) ? 2 : 3;
  s.best = Math.max(s.best, much); s.emit("ring", { x: 200, y: yOf(SPOTS[i]), i, id: q.id, much, size: s.size, note: NOTES[i], lit, from });
  if (q.id === "chime" && from < 0) for (const j of [i - 1, i + 1]) if (s.beads[j] && s.beads[j].id !== "chime") strike(s, j, false, i);
}
const NOTES = [5, 7, 8, 10, 12];
function collide(s) {
  const { h, side } = s.crash; s.crash.done = true; const i = beadAt(s, h), lit = isLit(s, i), y = yOf(h);
  s.flares.unshift({ h, side, t: s.t, size: s.size, hit: i >= 0, lit, tint: i < 0 ? "#8fa8d8" : BEADS[s.beads[i].id].tint }); if (s.flares.length > 4) s.flares.pop();
  if (i < 0) { const off = s.lights.filter(q => q >= 0).map(q => h - SPOTS[q]).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; s.emit("wide", { x: 72, y, off: Math.abs(off) < NEAR * 1.9 ? Math.sign(off) : 0 }); }
  else if (tired(s, i)) s.emit("dull", { x: 72, y });
  else { strike(s, i, lit); s.rest = i; }
  // A crown rung away from the light still pays for the row it ends.
  s.row = lit ? s.row + 1 : 0;
  if (lit) {
    const green = isGreen(s, i), to = light(s, s.lights); if (green) s.size++;
    if (s.law === "dark") s.lights = green ? [-1, to] : [to, -1]; else s.lights[green ? 0 : 1] = to;
    s.emit("lit", { x: 200, y: yOf(SPOTS[to]), i: to, row: s.row, size: s.size, green });
  }
}
function send(s) {
  const other = s.waves[0], h = other ? clamp(1 - other.u / 2, 0, 1) : null; s.hold--; s.sent++; s.early = -9; s.late = s.empty = 0;
  const side = other ? -other.side : s.way; s.waves.push({ u: 0, side });
  if (other) { s.crash = { h, side, done: false }; s.sends++; s.T = Math.max(s.k.least, s.T * s.k.quicken); }
  s.emit("send", { x: s.x, y: FOOT, size: s.size, way: s.way, aimed: h != null && isLit(s, beadAt(s, h)) });
}
function flick(s, way) {
  s.flicked = { t: s.t, way }; s.way = way;
  if (s.hold) { send(s); return; }
  // A thumb may swing back once, and may be a little early once. After that, every flick with
  // nothing in the hand winds the string tighter, and none of them is kept for the catch.
  s.empty++; const wound = s.empty > 2; s.early = wound ? -9 : s.t; if (wound) { s.wound++; s.T = Math.max(s.k.least, s.T * .96); } s.emit("air", { x: s.x, y: FOOT, wound: wound ? s.empty - 2 : 0 });
}

function snap(s) {
  const lost = s.pot, tight = s.wound > 3 && s.t - s.flicked.t < .3, free = s.night === 1 && s.free > 0; if (free) s.free--; else s.hearts--;
  const pulls = s.hearts === 1 ? "1 pull left" : s.hearts + " pulls left";
  s.word = { t: s.t, long: 2.4, big: "SNAP!", small: tight ? "empty flicks wound it too tight" : "the spark slid off the bottom", more: (lost ? "lost " + fmt(lost) + ", " : "") + (free ? "that one was free" : pulls), tint: "#ff9a88" };
  s.snapped = { t: s.t }; quiet(s); s.stop = .09; s.wait = .5; s.emit("snap", { x: s.x, y: FOOT, lost });
  if (s.hearts <= 0) s.end((tight ? "Empty flicks" : "The spark slid off the bottom and") + " snapped the string" + (lost ? " with " + fmt(lost) + " in the moon" : "") + ". Night " + s.night + " was " + fmt(s.goal - s.got) + " short.");
}
// Touching the moon keeps what it holds. The next pull starts small and slow again.
const onMoon = i => i.down && Math.hypot(i.x - MOON.x, i.y - MOON.y) < 62;
function keep(s) {
  const gain = s.pot, power = clamp(gain / s.goal, .1, 1.5); s.got += gain; s.score += gain; s.hearts--; s.cracked = { t: s.t };
  s.word = { t: s.t, big: "+" + fmt(gain), small: s.got < s.goal ? fmt(s.goal - s.got) + " to go" : "", more: s.got < s.goal ? s.hearts + (s.hearts === 1 ? " pull left" : " pulls left") : "", tint: "#fff3a8" };
  s.emit("crack", { x: MOON.x, y: MOON.y, much: gain, power }); s.stop = .06; quiet(s); s.wait = .3;
  if (s.got >= s.goal) {
    s.picks = s.got >= 2 * s.goal ? 2 : 1; s.done = .5; s.emit("full", {});
    if (s.night === NIGHTS) s.win("You filled the moon on all eight nights.");
  } else if (s.hearts <= 0) s.end("Night " + s.night + " ended " + fmt(s.goal - s.got) + " short of a full moon.");
}

// The shape of the whole string at one height. `back` looks a little into the past.
export const tallOf = s => Math.min(100, 40 + s.size * 5);
export function shape(s, h, back = 0) {
  let x = 0; const tall = tallOf(s);
  for (const w of s.waves) {
    const u = w.u - back * 2 / s.T; if (u < 0) continue; const at = u < 1 ? u : 2 - u, side = u < 1 ? w.side : -w.side, way = u < 1 ? 1 : -1, d = (h - at) * way, wide = .115;
    if (Math.abs(d) < wide) x += side * tall * (.5 + .5 * Math.cos(d / wide * Math.PI));
    // The string shivers behind it.
    else if (d < 0 && d > -.4) x += side * tall * .16 * Math.sin((d + wide) * 44) * (1 + d / .4);
  }
  // It is held at both ends: by the moon, and by a thumb.
  const end = Math.min(1, Math.min(h, 1 - h) * 9); const rest = mix(s.x, 200, Math.min(1, h * 1.2)), d = rest + x * end - 200;
  // It bends less and less towards the edge of the screen, so a big wave keeps its round top.
  return mix(rest, 200 + d / Math.sqrt(1 + d * d / 36100), end);
}

// What the two lights look like. The green one also ripples, and each is named beside its pay.
const GREEN = "#7dff8a", GILT = "#ffd23d";
const HOT = ["#46b8ff", "#4fffd2", "#b6ff5c", "#ffd23d", "#ff8a3d", "#ff4d7a", "#c86bff"];
const heatOf = size => HOT[Math.min(6, Math.floor(Math.sqrt(size - 1) * 1.05))];
const SKIES = [["#050818", "#0a1236", "#141a4d", "#2b1f5c"], ["#03141c", "#06303a", "#0d4a4c", "#1c3f5a"], ["#14061f", "#2a0d3d", "#501a54", "#7a2f55"], ["#04101f", "#0a2a4a", "#14507a", "#2a6a80"], ["#0b0810", "#25101c", "#4a1c28", "#7a3c2c"], ["#06140e", "#0c3024", "#1c5038", "#4a6a3a"], ["#0c0720", "#22104c", "#46208a", "#8a3a9a"], ["#100404", "#380c18", "#701a2a", "#b04a2c"]];

function beadArt(g, id, x, y, r, t = 0, n = 0) {
  const c = BEADS[id].tint; g.lineCap = g.lineJoin = "round";
  if (id === "drum") { box(g, x - r, y - r * .7, r * 2, r * 1.4, r * .4, c); box(g, x - r, y - r * .3, r * 2, r * .6, 0, "#5a1a1e"); }
  else if (id === "crown") { g.beginPath(); for (const [i, [a, b]] of [[-1.1, .7], [-1.1, -.6], [-.45, .05], [0, -1], [.45, .05], [1.1, -.6], [1.1, .7]].entries()) g[i ? "lineTo" : "moveTo"](x + a * r, y + b * r); g.closePath(); g.fillStyle = c; g.fill(); }
  else if (id === "ember") { g.beginPath(); g.moveTo(x, y - r * 1.4); g.quadraticCurveTo(x + r * 1.4, y + r * .1, x, y + r * 1.05); g.quadraticCurveTo(x - r * 1.4, y + r * .1, x, y - r * 1.4); g.fillStyle = c; g.fill(); disc(g, x, y + r * .4, r * .4, "#fff0b0"); }
  else if (id === "feather") { g.save(); g.translate(x, y); g.rotate(.7); g.beginPath(); g.ellipse(0, 0, r * .55, r * 1.35, 0, 0, TAU); g.fillStyle = c; g.fill(); line(g, [{ x: 0, y: -r }, { x: 0, y: r * 1.7 }], "#4a7a92", r * .12); g.restore(); }
  else if (id === "echo") for (const q of [1.15, .75, .35]) ring(g, x, y, r * q, c, r * .2);
  else if (id === "star") { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - TAU / 4 + t * .4, d = i % 2 ? r * .55 : r * 1.35; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fillStyle = c; g.fill(); }
  else if (id === "chime") for (const q of [-1, 0, 1]) box(g, x + q * r * .75 - r * .24, y - r * 1.1, r * .48, r * (1.9 - Math.abs(q) * .5), r * .24, c);
  else if (id === "magnet") { g.beginPath(); g.arc(x, y - r * .1, r * .72, Math.PI, 0); g.lineTo(x + r * .72, y + r); g.moveTo(x - r * .72, y - r * .1); g.lineTo(x - r * .72, y + r); g.strokeStyle = c; g.lineWidth = r * .55; g.lineCap = "butt"; g.stroke(); for (const q of [-1, 1]) box(g, x + q * r * .72 - r * .28, y + r * .7, r * .56, r * .4, 0, "#fff"); }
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
// Each catch, it weighs the beads the spark can still reach: what they pay now, what growing is
// worth over the rings that are left, and what the next spark will be able to reach. So it
// grows early and takes gold late. Then it flicks when the spark gets there, give or take what
// a thumb is out by.
const wait = (s, h) => (spark(s) - h) * s.T;
export function options(s, wish = {}) {
  const from = spark(s), list = [], n = s.size, pays = s.beads.map((q, i) => q ? worth(s, i) : 0), mean = s.beads.reduce((sum, q, i) => sum + (q ? worth(s, i, false) : 0), 0) / s.beads.filter(q => q).length, tight = clamp((s.T - .5) / .7, 0, 1);
  // Rings left: until the string is too quick to leave, or until the moon is full.
  const rings = clamp(Math.min(Math.log(s.T / .55) / .025, (s.goal - s.got - s.pot) / (1.5 * (mean || 1))), 1, 24), grow = 4 * mean / n * rings * (wish.light ?? 1), gain = i => pays[i] * (wish.pay ?? 1) + (isGreen(s, i) ? grow : 0);
  SPOTS.forEach((h, i) => {
    const q = s.beads[i]; if (!q || h > from + NEAR * .7 || tired(s, i)) return; const lit = isLit(s, i);
    let v = gain(i) + (q.id === "ember" && lit ? 2 * grow : 0) + (q.id === "feather" && lit ? mean * 4 * (1 - tight) : 0) + (q.id === "drum" ? -mean * (1 - tight) : 0);
    v += .6 * Math.max(0, ...SPOTS.map((k, j) => s.beads[j] && j !== i && k <= 1 - h + NEAR * .5 ? gain(j) : 0));
    if (wish.habit) v = wish.habit(s, i);
    list.push({ i, h, v: v * (wish.likes?.(q.id, i, s) ?? 1) });
  });
  return list.sort((a, b) => b.v - a.v);
}
// To keep the moon a thumb has to leave the string and get there, while the spark runs down.
const TRIP = .42;
// How long until the string snaps if nobody flicks.
const left = s => (s.hold ? 2 - s.waves[0].u : 2 - Math.min(...s.waves.map(w => w.u))) / 2 * s.T;
const travel = (s, m, late = 0) => { m.trip ??= s.t + TRIP + late; return s.t < m.trip ? { down: false, x: 200, y: 690 } : { down: true, ...MOON }; };
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, up = { down: false, x: 200, y: 690 }, blur = (wish.blur ?? .03 + .06 * (1 - skill)) * (s.law === "cloud" ? 1.25 : 1); m.way ??= 1; m.x ??= 200;
    const near = () => (m.r() + m.r() + m.r() + m.r() - 2) * 1.73 * blur, go = () => { m.way = -m.way; m.to = 200 + m.way * 62; m.busy = s.t + .09; };
    if (s.done > 0 || s.wait > 0) { m.off = s.t; m.plan = m.trip = null; return up; } if (s.t - (m.off ?? -9) < .2) return up;
    if (m.trip) return travel(s, m);
    if (s.t > (m.busy ?? 0)) {
      if (s.hold === 2) { if (s.t - s.dawn > .5) go(); }
      else {
        const need = s.goal - s.got, dare = wish.dare ?? .75, enough = s.pot > 0 && (s.pot >= need * (wish.greed ?? 1) || s.T < dare && (s.pot > need / s.hearts * .7 || s.T < dare * .85));
        if (enough && (!s.crash || s.crash.done) && left(s) > TRIP + .08) return travel(s, m, Math.abs(near()));
        if (s.hold === 1) {
          if (m.plan?.n !== s.sent) {
            // Someone who wants to leave rings low first, which gives the longest time to do it.
            const list = wish.fixed != null ? [] : options(s, wish), aim = enough ? list.sort((a, b) => a.i - b.i)[0] : list[0];
            m.plan = { n: s.sent, at: s.t + (wish.fixed != null && !s.sends && wish.start ? wait(s, wish.start) : wish.fixed ?? (aim ? wait(s, aim.h) : 0)) + near() };
          }
          if (s.t >= m.plan.at || spark(s) * s.T < .02) go();
        }
      }
    }
    m.x += clamp((m.to ?? 200) - m.x, -14, 14); return { down: true, x: m.x, y: 690 };
  };
}
// Never looks: left and right, so many times a second, until the moon is full.
const mash = (gap, jitter = .04) => (s, m) => {
  const up = { down: false, x: 200, y: 690 }; m.way ??= 1; m.x ??= 200; if (s.done > 0 || s.wait > 0) { m.off = s.t; m.trip = null; return up; } if (s.t - (m.off ?? -9) < .2) return up;
  if (m.trip || s.pot && s.pot >= s.goal - s.got) return travel(s, m);
  if (s.t >= (m.next ?? 0)) { m.next = s.t + gap + (m.r() - .5) * 2 * jitter; m.way = -m.way; m.to = 200 + m.way * 62; } m.x += clamp((m.to ?? 200) - m.x, -14, 14); return { down: true, x: m.x, y: 690 };
};
// What a string is worth: a middling crash on each bead, weighted by how often it can be had.
export function weigh(beads, law) {
  let pay = 0, more = 1;
  beads.forEach((q, i) => { if (!q) return; const often = [1.15, 1.1, 1, .85, .75][i] * (i + 1), beside = [i - 1, i + 1].reduce((sum, j) => sum + (beads[j] ? BEADS[beads[j].id].pay : 0), 0);
    pay += often * { glass: 10, drum: 62, feather: 12, ember: 10, pearl: q.n + 45, echo: 26, crown: 50, chime: 5 + beside, star: 30, magnet: 15 }[q.id]; more += { ember: .3, feather: law === "taut" ? .3 : .22, magnet: .15 }[q.id] ?? 0; });
  return pay * more;
}
const swap = (s, ask, id) => s.beads.map((q, i) => i === ask.spots[id] ? { id, n: 10 } : q);
const best = (s, ask) => { const now = weigh(s.beads, s.next), v = ask.cards.map(q => weigh(swap(s, ask, q.id), s.next)), i = v.indexOf(Math.max(...v)); return v[i] > now ? i : ask.cards.length; };
const skip = (s, ask) => ask.cards.length, first = () => 0;
// Someone who loves one kind of bead: takes it whenever it is dealt and aims at it whenever it can.
const only = (...ids) => ({ pick(s, ask) { const i = ask.cards.findIndex(q => ids.includes(q.id)); return i >= 0 ? i : ask.cards.length; }, likes: id => ids.includes(id) ? 2 : 1 });
// The habits a lazy eye falls into. Each names one bead without weighing anything, and takes
// the bottom bead when there is none of its own to reach.
const HABITS = {
  "lowest light or bottom": (s, i) => isLit(s, i) ? 10 - i : -i,
  "highest light or bottom": (s, i) => isLit(s, i) ? 10 + i : -i,
  "always green": (s, i) => isGreen(s, i) ? 20 : isGold(s, i) ? 10 : -i,
  "always gold": (s, i) => isGold(s, i) ? 20 : isGreen(s, i) ? 10 : -i,
  "green, then gold": (s, i) => isLit(s, i) ? (isGreen(s, i) === s.T > 1.2 ? 20 : 10) : -i,
  "most pay now": (s, i) => worth(s, i),
};
const PLAYERS = {
  planner: { pick: best }, careless: { pick: (s, ask, r) => r.int(ask.cards.length), skill: .4 }, greedy: { pick: best, greed: 2, dare: .5 }, timid: { pick: best, greed: .35 }, "keeps glass": { pick: skip },
  "only the light": { pick: best, pay: 0 }, ...Object.fromEntries(Object.entries(HABITS).map(([name, habit]) => [name, { pick: best, habit }])), "only pay": { pick: best, light: 0 },
  "only drums": only("drum"), "only pearls": only("pearl"), "only crowns": only("crown"), "only echoes": only("echo", "chime"), "only embers": only("ember"), "only stars": only("star"), "only feathers": only("feather"),
};

export default {
  id: "moon", name: "Moonstring", how: "Flick when the spark is on a lit bead.", tip: "Green grows your waves. Gold pays triple. Touch the moon to keep.", tint: "#16234f",
  music: { root: -3, bpm: 92 }, bloom: .6, cover: .518, demo: 1, unseen: ["k", "flares", "word"], letsGo: ["crack"],
  ladder: ["The string starts quicker.", "Two beads to choose from, not three.", "Every night has a rule of its own.", "Two pulls a night.", "Every moon takes half as much again."],
  tune: { drain: [.04, .02, .15], quicken: [.975, .95, .99], least: [.05, .04, .2] },
  begin(s) {
    Object.assign(s, { x: 200, was: 200, grip: 0, vx: 0, went: 0, armed: true, way: 1, flicked: null, sent: 0, beads: [0, 1, 2, 3, 4].map(i => i % 2 ? null : { id: "glass", n: 10, at: -9 }), next: "", past: "", law: "", free: 2, picks: 1, best: 0, flares: [], word: null, snapped: null, cracked: null, wait: 0, done: 0, heat: .1 });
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
    if (i.down && s.armed && s.wait <= 0 && Math.abs(s.went) >= 14 && s.vx * Math.sign(s.went) > 240) { s.armed = false; flick(s, Math.sign(s.went)); }
    if (onMoon(i) && s.pot && s.wait <= 0) { keep(s); return; }
    // A string nobody plays goes cold.
    s.cold = s.waves.length ? 0 : s.cold + dt * s.k.drain; if (s.cold >= 1) { s.end("The string went cold."); return; }
    const from = spark(s);
    for (const w of s.waves) { const u = w.u; w.u += dt * 2 / s.T; if (u < 1 && w.u >= 1) s.emit("moon", { x: MOON.x, y: MOON.y, size: s.size }); }
    // The spark can be heard going down the string, bead by bead.
    const to = spark(s); if (from != null && to != null) SPOTS.forEach((h, q) => { if (s.beads[q] && from > h && to <= h) s.emit("tick", { i: q, note: NOTES[q], lit: isLit(s, q) }); });
    if (s.crash && !s.crash.done && high(s.waves.at(-1)) >= s.crash.h) collide(s);
    const home = s.waves.find(w => w.u >= 2);
    if (home && !s.hold) { s.waves.splice(s.waves.indexOf(home), 1); s.hold = 1; s.crash = null; s.emit("catch", { x: s.x, y: FOOT, size: s.size }); if (s.t - s.early <= BUFFER) send(s); }
    else if (home) { home.u = 2; if ((s.late += dt) > Math.min(GRACE, s.T * .1)) snap(s); }
    const share = (s.got + s.pot) / s.goal; s.meter = Math.min(1, share); if (share >= 1 && !s.full && s.pot) { s.full = 1; s.emit("brim", { x: MOON.x, y: MOON.y }); } if (share >= 2 && s.full === 1 && s.pot) { s.full = 2; s.emit("brim", { x: MOON.x, y: MOON.y, twice: true }); }
  },
  chosen(s, id, ask) {
    if (id !== "skip") s.beads[ask.spots[id]] = { id, n: 10, at: s.t };
    if (--s.picks > 0) { draft(s); return; }
    s.picks = 1; dusk(s, s.night + 1);
  },
  card(g, it, x, y, r, s) {
    const spot = s.ask.spots[it.id]; line(g, [{ x, y: y - r }, { x, y: y + r }], "#ffffff55", 2);
    SPOTS.forEach((h, i) => { const yy = y + r - h * r * 2; if (i === spot) { glow(g, x, yy, r * .7, it.tint, .7); beadArt(g, it.id, x, yy, r * .3, s.real); } else if (s.beads[i]) disc(g, x, yy, 3.5, BEADS[s.beads[i].id].tint); });
  },
  draw(g, s, input) {
    sky(g, s, ...SKIES[(s.night - 1) % 8]); const share = clamp((s.got + s.pot) / s.goal, 0, 1.5), hue = heatOf(s.size), at = spark(s);
    for (let i = 0; i < 60; i++) { const x = (i * 97.3) % 440 - 20, y = (i * i * 7.7 + i * 53) % 800 - 20; g.globalAlpha = .15 + .15 * Math.sin(s.real * 1.3 + i * 2.399) + .3 * Math.min(1, share); disc(g, x, y, (i % 7 ? .9 : 1.6) * (1 + share * .4), "#cfe0ff"); } g.globalAlpha = 1;
    // A crash lights the whole sky at that height.
    g.save(); g.globalCompositeOperation = "lighter";
    for (const f of s.flares) { const p = (s.t - f.t) / (f.lit ? .6 : f.hit ? .4 : .25); if (p >= 1) continue; const y = yOf(f.h), big = f.hit ? Math.min(1.5, (f.lit ? .8 : .4) + f.size * .05) : .2; g.globalAlpha = (1 - p) * .8; g.fillStyle = f.tint; g.beginPath(); g.ellipse(200, y, 420 * (.4 + p), 30 * big * (1 - p), 0, 0, TAU); g.fill(); g.globalAlpha = 1 - p; g.fillStyle = "#fff"; g.beginPath(); g.ellipse(200, y, 300 * (.4 + p), 5 * big * (1 - p), 0, 0, TAU); g.fill(); if (f.hit) glow(g, 200 + f.side * 90, y, 150 * big, f.tint, .6 * (1 - p)); }
    g.restore(); g.globalAlpha = 1; moonArt(g, s);
    const N = 74, path = back => Array.from({ length: N + 1 }, (_, n) => ({ x: shape(s, n / N, back), y: yOf(n / N) })), limp = s.snapped && s.t - s.snapped.t < .45 ? (s.t - s.snapped.t) / .45 : 0;
    if (limp) for (let q = 0; q < 2; q++) line(g, Array.from({ length: 24 }, (_, n) => ({ x: 200 + Math.sin(n * .7 + limp * 16 + q) * n * 3.2 * (1 - limp), y: TOP + n * 19 * (1 - limp) })), q ? "#ffffff" : "#ff705c66", q ? 3 : 10);
    else {
      g.save(); g.globalCompositeOperation = "lighter"; g.lineJoin = g.lineCap = "round";
      if (s.waves.length) for (let q = 5; q > 0; q--) { g.globalAlpha = .2 * (1 - q / 6); line(g, path(q * .035), hue, q % 2 ? 2 : 9); }
      g.globalAlpha = 1; const now = path(0); line(g, now, "#7fd4ff2e", 13);
      for (const w of s.waves) { const h = high(w), part = now.filter((_, n) => Math.abs(n / N - h) < .12); if (part.length > 1) { g.globalAlpha = .75; line(g, part, hue, 9 + Math.min(9, s.size * .5)); } glow(g, shape(s, h), yOf(h), 40 + Math.min(34, s.size * 2.5), hue, .5); }
      g.restore(); g.globalAlpha = 1; line(g, now, "#ffffff", 3.4);
      const secret = h => s.law === "cloud" && h < .3;
      // Only beads the spark can still reach shine: below it now, or below where it will start.
      const reach = at ?? (s.crash ? 1 - s.crash.h : 1);
      s.beads.forEach((q, i) => {
        const x = shape(s, SPOTS[i]), y = yOf(SPOTS[i]); if (!q) { disc(g, x, y, 3, "#ffffff70"); return; }
        const hit = clamp(1 - (s.t - q.at) / (q.lit ? .6 : .35), 0, 1), lit = isLit(s, i), can = SPOTS[i] <= reach + NEAR, r = 11 + (lit ? 4 + 1.5 * Math.sin(s.real * 9) : 0) + hit * (q.lit ? 13 : 7), c = BEADS[q.id].tint;
        const green = isGreen(s, i), hue = green ? GREEN : GILT;
        if (lit) { if (can) glow(g, x, y, 74, hue, .95); ring(g, x, y, r + 10, hue + (can ? "" : "70"), can ? 4 : 1.6); if (green) ring(g, x, y, r + 17 + 5 * ((s.real * 1.4) % 1), hue + (can ? "90" : "40"), 2); }
        // What it would pay now, while the spark can still get there.
        if (can && !tired(s, i) && !s.over) text(g, fmt(worth(s, i)), 388, y, lit ? 17 : 14, lit ? hue : "#cfe0ffb0", "right");
        if (can && lit && !s.over) text(g, green ? "grows" : "triple", 388, y + 17, 13, hue, "right");
        disc(g, x, y, r + 5, "#050818b0"); if (hit) glow(g, x, y, 40 + 50 * hit, c, hit); g.globalAlpha = tired(s, i) && !hit ? .22 : lit || hit ? 1 : .8; beadArt(g, q.id, x, y, r, s.real, q.n); g.globalAlpha = 1;
      });
      // The far clouds first, then the near ones, so they lie in two banks.
      if (s.law === "cloud") for (const near of [0, 1]) for (let i = 0; i < 9; i++) disc(g, i * 52 - 6 + near * 20 + (12 + near * 8) * Math.sin(s.real * (.5 + near * .2) + i), near ? 622 : 572 + 14 * Math.sin(i * 2.1), near ? 50 : 46, near ? "#2c3558" : "#3a4570");
      // The spark, or where the crash it became is going to be.
      const set = s.crash && !s.crash.done ? s.crash.h : null, h = at ?? set;
      if (h != null && !secret(h)) {
        const i = beadAt(s, h), y = yOf(h), good = isLit(s, i), near = at != null && h < .16, c = near ? "#ff5a4a" : good ? (isGreen(s, i) ? GREEN : GILT) : i >= 0 ? "#ffffff" : "#b8c8f0", wide = set != null ? 34 : 60 + (good ? 16 : 0);
        const mid = mix(s.x, 200, Math.min(1, h * 1.2)); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = set != null ? .6 : .9; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(mid + q * 26, y); g.lineTo(mid + q * (26 + wide), y - 11); g.lineTo(mid + q * (26 + wide), y + 11); g.closePath(); g.globalCompositeOperation = "source-over"; g.strokeStyle = "#050818"; g.lineWidth = 5; g.stroke(); g.fillStyle = c; g.fill(); g.globalCompositeOperation = "lighter"; glow(g, mid + q * (26 + wide * .7), y, 34 + (good ? 16 : 0), c, .8); } g.restore(); g.globalAlpha = 1;
      }
    }
    // The wave in your hand hums. Its ring empties as the other one comes home.
    const kick = s.flicked ? clamp(1 - (s.t - s.flicked.t) / .16, 0, 1) : 0, hum = s.hold ? 3 * Math.sin(s.real * 40) : 0; glow(g, s.x, FOOT, (s.hold ? 78 : 46) + 30 * kick + hum, s.hold ? hue : "#bff0ff", .9); disc(g, s.x, FOOT, 17 + 5 * kick + hum * .3, "#ffffff"); disc(g, s.x, FOOT, 10, s.hold ? hue : "#8fd8ff");
    if (at != null && !(s.law === "cloud" && at < .3)) { g.beginPath(); g.arc(s.x, FOOT, 27, -TAU / 4, -TAU / 4 + TAU * at); g.strokeStyle = at < .2 ? "#ff5a4a" : "#ffffffb0"; g.lineWidth = 4; g.stroke(); }
    if (s.hold === 2 && s.wait <= 0 && !s.over && !limp && s.t - s.dawn > .3) { const a = Math.sin(s.real * 5) * 46; g.globalAlpha = .55; line(g, [{ x: 148, y: FOOT + 42 }, { x: 252, y: FOOT + 42 }], "#ffffff50", 3); disc(g, 200 + a, FOOT + 42, 8, "#fff"); g.globalAlpha = 1; }
    if (at != null && at < .36 && s.night === 1) text(g, "flick!", 84, FOOT - 34, 24, "#ff9a88");
    if (s.cold > .5) text(g, "flick, or the string goes cold", 200, 708, 18, "#ffd0a0");
// What to do with a moon that holds something, said beside the moon itself.
    if (s.pot && !s.over && (s.night < 3 || share >= 1)) { const tint = share >= 1 ? "#ffe9a0" : "#fff3cfb0"; ring(g, MOON.x, MOON.y, 66 + 3 * Math.sin(s.real * 6), tint, 2); text(g, "touch", 318, MOON.y - 10, 17, tint); text(g, "to keep", 318, MOON.y + 11, 17, tint); }
    if (s.t - s.dawn < 1.1 && s.night > 1) { g.globalAlpha = clamp((1.1 - s.t + s.dawn) * 3, 0, 1); text(g, "NIGHT " + s.night, 200, 400, 38, "#fff"); g.globalAlpha = 1; }
    const q = s.word; if (q && s.t - q.t < (q.long ?? 1.3) && (q.t > s.dawn || s.t - s.dawn > 1)) { const p = (s.t - q.t) / (q.long ?? 1.3), pop = p < .1 ? .6 + p * 5 : 1.1 - Math.min(.1, (p - .1) * .5); g.globalAlpha = p > .7 ? (1 - p) / .3 : 1; g.save(); g.translate(200, 372); g.scale(pop, pop); const size = Math.min(76, 560 / q.big.length); text(g, q.big, 2, 3, size, "#0009", "center", 900); text(g, q.big, 0, 0, size, q.tint, "center", 900); if (q.small) text(g, q.small, 0, size * .72 + 6, 21, "#fff"); if (q.more) text(g, q.more, 0, size * .72 + 34, 18, q.tint); g.restore(); g.globalAlpha = 1; }
  },
  fx: {
    // The thumb is the drum, the beads are the tune and the moon is the bell.
    send(k, e) { const p = clamp(e.size / 20, 0, 1); k.sound("thud", .3 + .5 * p); k.sound("string", 0, .5 + .5 * p); k.burst(e.x, e.y, heatOf(e.size), { n: 8 + e.size, speed: 200 + 220 * p, size: 4 + 2 * p, dir: -Math.PI / 2, wide: 2 }); if (e.aimed) k.ring(e.x, e.y, 80, "#fff27a", 5, .3); k.shake(1 + 4 * p); k.buzz(e.aimed ? 16 : 8); },
    air(k, e) { k.sound("tick", e.wound ? .08 : .02); if (e.wound) { k.shake(2); k.ring(e.x, e.y, 34, "#ff705c", 3, .2); } if (e.wound === 1) k.say(200, e.y + 58, "empty hand: the string winds tighter", "#ff9a88", 17); },
    catch(k, e) { k.sound("string", -5, .4 + .02 * e.size); k.ring(e.x, e.y, 46, heatOf(e.size), 4, .25); k.buzz(6); },
    tick(k, e) { k.sound("pluck", e.note, e.lit ? .13 : .035); },
    ring(k, e, s) { const p = clamp(e.size / 20, .1, 1), c = BEADS[e.id].tint; if (e.lit) k.sound("chord", [e.note - 5, e.note, e.note + 2, e.note + 5], .07 + .06 * p, .02); else k.sound("note", e.note, .12, .4); k.sound("thud", (e.lit ? .5 : .25) + .5 * p); k.burst(e.x, e.y, c, { n: (e.lit ? 20 : 8) + 30 * p, speed: 240 + 340 * p, size: 4 + 4 * p, life: .7 }); k.ring(e.x, e.y, (e.lit ? 110 : 60) + 160 * p, c, 4 + 7 * p, .5); k.shake((e.lit ? 4 : 1) + 8 * p); if (e.lit && p > .5) k.flash(c, .06 + .12 * p); if (e.much && (e.lit || e.from < 0)) { const str = "+" + fmt(e.much), big = (e.lit ? 24 : 18) + 26 * Math.min(1, e.much / s.goal * 5); k.say(24 + str.length * big * .29, e.y - 24, str, e.lit ? "#fff6c0" : "#cfe0ff", big); } k.buzz(10 + 24 * p); },
    dull(k, e) { k.sound("thud", .12); k.say(e.x, e.y, "still ringing", "#c8d4f4", 17); },
    lit(k, e, s) { k.sound("drop", NOTES[e.i], .1); if (s.night === 1 && s.sends < 9) k.say(200, 262, e.green ? "bigger waves!" : "triple pay!", e.green ? GREEN : GILT, 22); if (e.row > 2 && e.row % 3 === 0) { k.sound("chord", [10, 12, 15], .06, .04); k.say(200, 262, e.row + " in a row", "#fff27a", 24); } },
    wide(k, e) { k.sound("swish", .25); if (e.off) k.say(e.x, e.y, e.off > 0 ? "a hair early" : "a hair late", "#c8d4f4", 17); },
    moon(k, e) { const p = clamp(e.size / 20, 0, 1); k.sound("string", -10, .3 + .7 * p); k.ring(e.x, e.y, 60 + 50 * p, "#fff3cf", 2 + 4 * p, .45); },
    brim(k, e) { k.sound("chord", [5, 8, 10, 13], .08, .05); k.ring(e.x, e.y, 150, e.twice ? "#ff8ad0" : "#ffd75e", 7, .6); k.say(e.x, e.y + 88, e.twice ? "TWO PICKS!" : "FULL!", e.twice ? "#ffc0e6" : "#ffe9a0", 26); k.buzz(20); },
    crack(k, e) { const p = clamp(e.power, .1, 1.2); k.sound("snap", 1); k.sound("thud", .4 + .5 * p); k.sound("chord", [0, 5, 7, 10, 12, 15, 17], .07 + .05 * p, .04); k.burst(e.x, e.y, "#ffe08a", { n: 30 + 70 * p, speed: 380 + 320 * p, size: 5 + 3 * p, life: 1, pull: 500 }); for (const q of [1, 1.7, 2.6]) k.ring(e.x, e.y, 110 * q * (.6 + .6 * p), "#fff3a8", 9, .4 + q * .12); k.flash("#fff0b0", .14 + .2 * p); k.shake(5 + 10 * p); k.buzz(30, 20, 50); },
    full(k) { k.sound("chord", [10, 12, 15, 17, 20], .07, .06); },
    offer(k) { k.sound("chord", [7, 12], .06, .08); },
    chosen(k, e) { k.sound("chord", [9, 14, 17], .08, .05); k.burst(e.x, e.y, "#fff0b0", { n: 16, speed: 240, size: 4 }); k.buzz(14); },
    snap(k, e) { k.sound("snap", 1); k.sound("bad"); k.shake(14); k.flash("#ff4a24", .26); k.burst(e.x, e.y, "#ff9a7a", { n: 26, speed: 420, size: 5 }); k.buzz(80); },
    night(k, e) { if (e.n > 1) k.sound("chord", [0, 5, 7, 12], .06, .07); },
  },
  hand, bot: hand(PLAYERS.planner), pick: best, players: PLAYERS,
  tricks: { "mash madly": mash(.1, .02), "mash fast": mash(.2), mash: mash(.25), "mash slowly": mash(.4), "keeps time": hand({ fixed: .35, blur: .03 }), "sends at once": hand({ fixed: .06, blur: .03 }), "aims once": hand({ fixed: 0, blur: .01, start: .65 }) },
  tally: s => ({ stages: s.night - 1 + (s.won ? 1 : 0), build: s.beads.filter(q => q && q.id !== "glass").map(q => q.id), best: s.best }),
};
