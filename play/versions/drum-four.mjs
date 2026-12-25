// A stone giant with glowing eyes and a number on its brow comes down on a drum skin, shedding
// rocks that weigh 2, 5 or 9. Slide the hollow under the ones you want and out of the way of the
// rest, then let go: the load flies up and hits as hard as its weight times itself. Exactly the
// giant's number hits three times as hard. The skin holds four rocks: a fifth, or any weight over
// the number, tears it. So a light rock costs as much room as a heavy one, and has to be left when
// the number needs the place. The next giant has another number.
import { Math } from "../kit/maths.mjs";
import { clamp, tenth, TAU } from "../kit/run.mjs";
import { disc, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const CX = 200, Y0 = 560, RX = 180, RY = 42, DIP = 104, TOP = 98, LOW = 56, HIGH = 344;
export const STAGES = 8, SLOTS = 4, CUP = 44, WEIGHTS = [2, 5, 9];
// Each giant's number. The shortest way to make each is different: 9552, 955, 995, 99, 5555,
// 9952, 9555, 999. None needs more than the four rocks the skin holds.
export const HOLDS = [21, 19, 23, 18, 20, 25, 24, 27];
// How often a giant sheds a 2 and a 5; the rest are nines.
const EVEN = [.4, .38], NINES = [.25, .25];
const weightOf = (s, u) => { const [two, five] = s.g?.law === "heavy" ? NINES : EVEN; return u < two ? 2 : u < two + five ? 5 : 9; };
const FALL = 270, FLY = 1700, MOST = 9;
const TUNE = [
  5, 7, 8, 10, 9, 8, 7, 8, 5, 7, 8, 10, 12, 11, 10, 10,
  13, 12, 10, 8, 10, 9, 7, 7, 8, 10, 9, 7, 8, 7, 6, 5,
  10, 12, 13, 15, 14, 13, 12, 13, 10, 12, 13, 15, 17, 15, 13, 12,
  15, 14, 13, 12, 13, 12, 10, 8, 10, 12, 13, 10, 12, 9, 8, 10,
];
const ROOTS = [0, 3, 4, 2];

export const PIECES = {
  strong: { name: "Thick skin", tint: "#ffb27a", line: "The skin holds five rocks, not four." },
  pebble: { name: "Pebbles", tint: "#8fdcff", line: "Every 2 you throw adds 150 to the hit." },
  twins: { name: "Twins", tint: "#7be36a", line: "Catch two alike in a row and the throw hits twice as hard." },
  first: { name: "Feather", tint: "#f4f0ff", line: "The first rock weighs nothing, takes no room, and still hits." },
  patch: { name: "Patch", tint: "#ff8aa8", line: "Once on each giant, one too many counts as a perfect load." },
  drill: { name: "Drill", tint: "#4fe3ff", line: "Throws go straight to an eye and hit it half as hard again." },
  echo: { name: "Third time", tint: "#b48cff", line: "Every third throw hits three times as hard." },
  moon: { name: "Moon", tint: "#dfe6ff", line: "Rocks fall a third slower." },
  nine: { name: "Iron nines", tint: "#c98cff", line: "A 9 hits like 12, but still weighs 9." },
  streak: { name: "Hot hand", tint: "#ff7a4a", line: "Each perfect load in a row hits harder than the last." },
};
const EASY = ["strong", "pebble", "twins", "moon", "drill", "nine"];
// Each giant's own rule. It is told before the choice that prepares for it.
export const LAWS = {
  thorns: "It drops red thorns. Catch one and the skin tears.",
  heavy: "It is full of nines.",
  dark: "Some of its rocks hide their weight.",
  haste: "Its rocks fall faster.",
};
export const LADDER = [
  "Giants come down a fifth faster.",
  "No giant has a gold rock.",
  "Every giant drops thorns.",
  "A torn skin lets the giant drop much closer.",
  "Only three slots.",
];

// ---- The giant. Bricks in rows, every second row half a brick along, held up by its eyes. ----
export const COLS = 13, PITCH = 26, ROW = 22.5, STONE = 13.5, EYE = 29;
const SHAPES = [
  // small
  [["....ooooo....", "..ooooooooo..", "..oooooooooo.", "..oooo0oooo..", "...oooooooo..", "....ooooo....", ".....oo......"]],
  // two eyes
  [[".ooo.....ooo.", ".oooooooooooo", "oooooooooooo.", "ooo0ooooo0ooo", "ooooooooooooo", "..oooo.oooo..", "...oo...oo..."],
   ["..ooooooooo..", ".ooooooooooo.", "ooo0ooooo0ooo", "ooooooooooooo", ".oooo...oooo.", ".ooo.....ooo.", "..o.......o.."]],
  // tall and armed
  [["ooo.ooooo.ooo", "ooooooooooooo", ".ooooooooooo.", "..oooo0oooo..", ".ooooooooooo.", "ooooooooooooo", "ooo.ooooo.ooo", ".o...ooo...o."],
   ["...ooooooo...", "..oooooooooo.", ".oo0ooooo0oo.", ".oooooooooooo", "ooooooooooooo", ".oooooooooooo", "..o.oo.oo.oo.", "..o..o..o..o."]],
  // the great one
  [["ooooooooooooo", "ooooooooooooo", "oo0ooooooo0oo", "ooooooooooooo", "ooooooooooooo", ".ooooo0ooooo.", ".oooooooooooo", "..ooooooooo..", "...oooooo...."]],
];
// How tough a stone is, how much its eyes take between them, and how fast it comes down.
const spec = n => ({
  shape: [0, 1, 2, 1, 2, 2, 1, 3][n - 1], stone: [8, 18, 34, 60, 95, 140, 200, 280][n - 1],
  eyes: [260, 2200, 8500, 18000, 26500, 33000, 39000, 43500][n - 1], fall: [4, 9, 13.5, 15, 16, 16.5, 17, 18][n - 1],
});
const homeX = (c, r) => CX + (c - 6) * PITCH + (r % 2 ? PITCH / 2 : 0) - PITCH / 4;
const around = i => { const r = Math.floor(i / COLS), c = i % COLS, d = r % 2 ? 0 : -1; return [[r, c - 1], [r, c + 1], [r - 1, c + d], [r - 1, c + d + 1], [r + 1, c + d], [r + 1, c + d + 1]].filter(([a, b]) => a >= 0 && b >= 0 && b < COLS).map(([a, b]) => a * COLS + b); };
const has = (s, id) => s.hand.includes(id);
export const limit = (s, n = s.stage) => HOLDS[n - 1];
// How many more rocks the skin has room for. Under nought it tears.
export const spare = (s, held = s.held) => 4 + (has(s, "strong") ? 1 : 0) + (has(s, "first") && held.length ? 1 : 0) - held.length;
// The rocks come quicker one after another as the night goes on.
const gapOf = s => .56 - .016 * s.stage;
const speed = s => FALL * (has(s, "moon") ? .67 : 1) * (s.g?.law === "haste" ? 1.35 : 1);

function build(s, n) {
  const q = spec(n), law = s.next.law, map = s.r.pick(SHAPES[q.shape]), flip = s.r() < .5, rows = map.length, stones = [], at = Array(rows * COLS).fill(-1);
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    // An odd row is half a brick along, so a mirrored one ends a brick sooner.
    const from = flip ? COLS - 1 - c - (r % 2) : c, mark = map[r][from] ?? "."; if (mark === ".") continue;
    at[r * COLS + c] = stones.length;
    const w = weightOf({ stage: n, g: { law } }, s.r());
    stones.push({ x: tenth(homeX(c, r)), y: r * ROW, w, hp: q.stone, max: q.stone, kind: mark === "0" ? "eye" : "stone", dark: law === "dark" && s.r() < .4, i: r * COLS + c, hit: -9, v: (r * 7 + c * 3) % 4 });
  }
  const eyes = stones.filter(e => e.kind === "eye");
  for (const e of eyes) { e.hp = e.max = Math.round(q.eyes / eyes.length); for (const k of around(e.i)) if (at[k] >= 0) { stones[at[k]].gone = true; at[k] = at[e.i]; } }
  // One golden rock is worth digging for: it weighs whatever makes the load perfect.
  const plain = stones.filter(q => !q.gone && q.kind === "stone"); if (n > 1 && s.level < 2) for (let k = 0; k < (n > 4 ? 2 : 1); k++) { const q = s.r.pick(plain); q.kind = "gold"; q.dark = false; }
  // Its number sits between its eyes, or over the one in the middle.
  const top = eyes[0], face = Math.abs(top.x - CX) < 40 ? top.y - 52 : top.y;
  s.g = { stones: stones.map(({ gone, ...q }) => gone ? null : q), at, y: -rows * ROW - 60, home: TOP + 14 + 9 * Math.min(5, n - 1), face, v: 0, fall: q.fall * (s.level >= 1 ? 1.2 : 1), low: 0, rows, born: s.t, here: false, law };
  measure(s.g);
}
const measure = g => { g.low = 0; for (const q of g.stones) if (q) g.low = Math.max(g.low, q.y + (q.kind === "eye" ? EYE : STONE)); };
export const eyesOf = g => g.stones.filter(q => q?.kind === "eye");
const bottom = g => g.y + g.low;
// The stone a throw from x meets: the lowest one above it, or the nearest there is.
export function targetAt(s, x) {
  const { g } = s; let best = null;
  if (has(s, "drill")) { for (const q of eyesOf(g)) if (!best || Math.abs(q.x - x) < Math.abs(best.x - x)) best = q; return best; }
  for (const q of g.stones) if (q && Math.abs(q.x - x) < (q.kind === "eye" ? EYE : STONE) + 1 && (!best || q.y > best.y)) best = q;
  if (!best) for (const q of g.stones) if (q && (!best || Math.abs(q.x - x) - q.y * .2 < Math.abs(best.x - x) - best.y * .2)) best = q;
  return best;
}

// ---- The load. What it weighs, and what it would hit for if it were thrown now. ----
export function weigh(s, held) {
  let load = 0; const most = limit(s);
  held.forEach((q, n) => { load += q.kind === "gold" ? Math.max(0, most - load) : q.kind === "patch" ? 0 : n === 0 && has(s, "first") ? 0 : q.w; });
  return load;
}
export function power(s, held) {
  const load = weigh(s, held), most = limit(s), perfect = held.length > 0 && load === most; let sum = 0, light = 0;
  held.forEach((q, n) => { const w = q.w === 9 && has(s, "nine") ? 12 : q.w; if (q.kind === "gold") { const before = weigh(s, held.slice(0, n)); sum += Math.max(0, most - before); } else sum += w; if (q.w === 2 && q.kind !== "gold") light++; });
  let hit = sum * sum + (has(s, "pebble") ? light * 150 : 0);
  return hit * times(s, held, perfect);
}
// How many times over it hits: shown beside the load as soon as it is more than once.
export function times(s, held, perfect = held.length > 0 && weigh(s, held) === limit(s)) {
  let k = perfect ? 3 + (has(s, "streak") ? Math.min(6, s.streak * 2) : 0) : 1;
  if (has(s, "twins") && held.some((q, n) => n && q.kind !== "gold" && held[n - 1].kind !== "gold" && q.w === held[n - 1].w)) k *= 2;
  if (has(s, "echo") && s.throws % 3 === 2) k *= 3;
  return k;
}

// ---- Rocks on their way down, one after another, each in a lane of its own. ----
function shed(s, list) {
  let from = s.t + .22; for (const l of s.rocks) if (l.st !== "off") from = Math.max(from, l.off + gapOf(s));
  const thorny = s.g.law === "thorns" || s.level >= 3 && s.stage > 1;
  list.forEach((q, n) => {
    let lane = q.lane ?? 0; for (let k = 0; !q.lane && k < 12; k++) { lane = clamp(q.x + s.r.in(-120, 120), 62, 338); if (Math.abs(lane - s.lane) > 82) break; if (k === 11) lane = s.lane > CX ? s.lane - 100 : s.lane + 100; }
    s.lane = lane = tenth(lane);
    s.rocks.push({ st: "hang", kind: q.kind ?? "stone", w: q.w, dark: !!q.dark, x: tenth(q.x), y: tenth(q.y), hy: q.y - s.g.y, free: !!q.free, lane, off: tenth((from + n * gapOf(s)) * 10) / 10, vx: 0, vy: 0, v: q.v ?? 0 });
  });
  if (thorny && list.length > 2) { const l = s.rocks.at(-1 - s.r.int(3)); if (l.kind === "stone") { l.kind = "thorn"; l.w = 99; l.dark = false; } }
}
// When a rock will be at the skin, as well as anyone can tell by looking.
export const due = (s, l) => l.st === "off" ? 1e9 : (l.st === "hang" ? Math.max(s.t, l.off) : s.t) + Math.max(0, Y0 - 12 - l.y) / speed(s);

// ---- Hitting it. ----
function blow(s, b, q) {
  const { g } = s;
  const x = q.x, y = q.y, order = g.stones.filter(Boolean).map(o => ({ o, d: Math.max(0, Math.hypot(o.x - x, (o.y - y) * .8) - (o.kind === "eye" ? EYE : 0)) + (o === q ? -99 : 0) })).sort((a, c) => a.d - c.d || a.o.i - c.o.i);
  let left = b.p; const broken = [], loose = [];
  for (const { o, d } of order) {
    if (left <= 0) break; if (o.at) continue;
    if (o.kind === "eye") { const more = has(s, "drill") ? 1.5 : 1, dealt = Math.min(left * more, o.hp); o.hp -= dealt; left -= dealt / more; o.hit = s.t; if (o.hp <= 0) broken.push({ o, d }); else s.emit("ouch", { x: o.x, y: g.y + o.y, left: o.hp / o.max }); continue; }
    if (left < o.hp) break; left -= o.hp; broken.push({ o, d });
  }
  // The nearest of them fall as rocks to catch. However weak the blow, a few are shaken loose.
  const room = MOST - s.rocks.filter(l => l.st !== "off").length;
  for (const { o } of broken) if (o.kind !== "eye" && loose.length < Math.min(7, room)) loose.push(o);
  for (const { o } of order) if (o.kind !== "eye" && !o.at && loose.length < Math.min(5, room) && !loose.includes(o)) loose.push(o);
  // A second throw can land just after the last eye went. Then there is nothing left to shake crumbs from.
  const eyes = eyesOf(g); while (eyes.length && loose.length < Math.min(5, room)) { const e = s.r.pick(eyes); loose.push({ x: e.x, y: e.y + EYE, w: weightOf(s, s.r()), kind: "stone", v: 0, crumb: true }); }
  for (const { o, d } of broken) if (!loose.includes(o)) o.at = s.t + .01 + Math.max(0, d) * .0024;
  shed(s, loose.map(o => ({ x: o.x, y: g.y + o.y, w: o.w, kind: o.kind, dark: o.dark, v: o.v })));
  for (const o of loose) if (!o.crumb) { s.broke++; drop(g, o); s.emit("stone", { x: o.x, y: g.y + o.y, n: s.broke, w: o.w }); }
  // It is lifted only as far as it is hurt, so weak throws cannot hold it up.
  g.v = -Math.min(170, 1700 * b.p / spec(s.stage).eyes); s.cut = true; s.score += b.p; s.top = Math.max(s.top, b.p);
  s.said ||= s.t; s.shown = { p: b.p, load: b.load, k: b.k, t: s.t, y: g.y + (g.y > 250 ? -60 : 150), perfect: b.perfect };
  if (b.perfect || b.p > 1000) s.rate = .3;
  s.emit("blow", { x, y: g.y + y, p: b.p, perfect: b.perfect, n: b.streak, big: clamp(Math.log(b.p / 20) / 6, 0, 1) });
}
const drop = (g, o) => { const n = g.stones.indexOf(o); if (n < 0) return; g.stones[n] = null; for (let k = 0; k < g.at.length; k++) if (g.at[k] === n) g.at[k] = -1; };
function crumble(s, o) {
  const { g } = s; drop(g, o); s.broke++; s.cut = true;
  s.emit(o.kind === "eye" ? "eye" : "stone", { x: o.x, y: g.y + o.y, n: s.broke, w: o.w }); if (o.kind === "eye") s.rate = Math.min(s.rate, .4);
}
// Stone that no longer hangs from an eye comes down, all at once.
function letFall(s) {
  const { g } = s, held = new Set(), next = [];
  for (const q of g.stones) if (q?.kind === "eye") { held.add(g.at[q.i]); next.push(q.i, ...around(q.i)); }
  const seen = new Set(next);
  while (next.length) { const i = next.pop(), n = g.at[i] ?? -1; if (n < 0) continue; held.add(n); for (const k of around(i)) if (!seen.has(k)) { seen.add(k); next.push(k); } }
  const loose = g.stones.filter((q, n) => q && !held.has(n));
  if (loose.length) { for (const q of loose) crumble(s, q); s.emit("slide", { n: loose.length }); }
  measure(g);
}
function tear(s, why) {
  const most = limit(s), over = weigh(s, s.held) - most;
  s.emit("tear", { x: s.press.x, over, thorn: why === "thorn" }); s.tears++; s.poor++; s.torn = s.t + 1; s.held = []; s.press = null; s.streak = 0; if (s.level >= 4) s.g.v += 90;
}
function grab(s, l) {
  if (l.kind === "thorn") { l.st = "gone"; tear(s, "thorn"); return; }
  l.st = "gone"; s.held.push({ w: l.w, kind: l.kind }); s.caught++;
  const most = limit(s); let load = weigh(s, s.held);
  if ((load > most || spare(s) < 0) && has(s, "patch") && s.patched !== s.stage) { s.patched = s.stage; s.held.at(-1).kind = "gold"; load = weigh(s, s.held); s.emit("patch", { x: s.press.x }); }
  else if (load > most || spare(s) < 0) { tear(s); return; }
  s.emit(load === most ? "perfect" : "catch", { x: s.press.x, load, w: l.w, near: load / most });
}
function letGo(s) {
  const p = s.press; s.press = null; s.sprung = { x: p.x, t: s.t, d: p.d };
  if (!s.held.length) { s.emit("slack", { x: p.x }); return; }
  const load = weigh(s, s.held), perfect = load === limit(s), hit = power(s, s.held), k = times(s, s.held);
  s.streak = perfect ? s.streak + 1 : 0; s.poor = perfect ? 0 : s.poor + 1; s.perfects += perfect; s.throws++; s.balls.push({ x: p.x, y: Y0 + 10, at: s.g.stones.indexOf(targetAt(s, p.x)), p: hit, load, k, perfect, streak: s.streak, r: 12 + load * .6 }); s.held = [];
  s.emit("throw", { x: p.x, load, perfect, near: load / limit(s), short: limit(s) - load });
}

// ---- Between giants. ----
function foretell(s) {
  const n = s.stage + 1, pool = Object.keys(LAWS).filter(q => !s.met.includes(q));
  s.next = { law: n === 2 ? "" : s.r.pick(pool) };
}
const room = s => s.level >= 5 ? SLOTS - 1 : SLOTS;
// Which charm makes way once the slots are full: the one held longest.
export const goes = s => s.hand.length < room(s) ? "" : s.hand[0];
const cardOf = (s, id) => { const out = goes(s); return { id, ...PIECES[id], tag: out ? "for " + PIECES[out].name : "" }; };
function draft(s) {
  const pool = (s.stage === 1 ? EASY : Object.keys(PIECES)).filter(id => !has(s, id)).map(id => ({ id }));
  offer(s, { title: (s.stage + 1 === STAGES ? "The last giant" : "Giant " + (s.stage + 1)) + " wants " + limit(s, s.stage + 1), line: LAWS[s.next.law] ?? "Each giant has its own number.", cards: deal(s, pool).map(q => cardOf(s, q.id)), extra: goes(s) ? [{ id: "skip", name: "Keep what I have" }] : [], see: true });
}
function enter(s, n) { s.stage = n; s.met = [...s.met, s.next.law].slice(-2); build(s, n); s.done = 0; s.note = n + " of " + STAGES; s.emit("giant", { n }); }

// ---- What it sounds and feels like. ----
const WARM = ["#ffe0b0", "#ffd07a", "#ffb04a", "#ff8a3a", "#ff5f4a"], TINT = { 2: "#7fd8ff", 5: "#ffc04a", 9: "#c78bff" };
const warmth = (s, load) => WARM[clamp(Math.floor(load / limit(s) * 5), 0, 4)], tintOf = q => q.kind === "gold" ? "#fff1a0" : q.kind === "thorn" ? "#ff4a5a" : q.dark ? "#9aa0b4" : TINT[q.w];
const count = n => Math.round(n).toLocaleString("en-US");
const FX = {
  press(k, e) { k.sound("thud", .1); k.ring(e.x, Y0, 34, "#ffe2b8", 2, .25); k.buzz(6); },
  slack(k) { k.sound("pluck", -9, .08); },
  // The fuller the skin, the higher it sings.
  catch(k, e) { k.sound("thud", .15 + e.w * .06); k.sound("string", -4 + Math.round(e.near * 14), .5 + e.near * .4); k.ring(e.x, Y0 + 30, 36 + e.w * 3, TINT[e.w], 4, .25); k.burst(e.x, Y0 + 20, TINT[e.w], { n: 5 + e.w, speed: 150, size: 3.5, pull: 400, life: .35, dir: -Math.PI / 2, wide: 2 }); k.shake(e.w * .5); k.buzz(6 + e.w * 2); },
  perfect(k, e) { k.sound("chord", [5, 9, 12, 17, 21], .14, .03); k.sound("thud", .8); k.say(clamp(e.x, 80, 320), Y0 - 92, e.load + "!", "#fff6c8", 50); k.flash("#fff6d8", .22); k.ring(e.x, Y0 + 30, 170, "#ffffff", 10, .45); k.burst(e.x, Y0 + 20, "#fff0b0", { n: 34, speed: 380, size: 5, life: .6 }); k.shake(8); k.buzz(30, 30, 60); },
  patch(k, e) { k.sound("chord", [3, 8], .1, .05); k.say(clamp(e.x, 90, 310), Y0 - 60, "PATCHED", "#ff9ab8", 26); },
  throw(k, e) { k.sound("thud", .3 + e.near * .7); k.sound("swish", e.near); k.burst(e.x, Y0, e.perfect ? "#ffffff" : "#ffc25e", { n: Math.round(8 + e.near * 20), speed: 200 + e.near * 260, size: 4, pull: 500, life: .45, dir: -Math.PI / 2, wide: 2 }); k.ring(e.x, Y0, 60 + e.near * 100, "#ffd9a0", 3 + e.near * 5, .35); k.shake(2 + e.near * 5); k.buzz(10 + e.near * 24); if (e.short === 1) k.say(clamp(e.x, 90, 310), Y0 - 70, "1 SHORT", "#ffd9a0", 24); },
  blow(k, e) {
    k.sound("thud", .5 + e.big * .5); k.burst(e.x, e.y, e.perfect ? "#fffbe0" : "#ffb04a", { n: Math.round(12 + e.big * 40), speed: 220 + e.big * 380, size: 4 + e.big * 4, life: .7 }); k.ring(e.x, e.y, 50 + e.big * 170, e.perfect ? "#ffffff" : "#ffd07a", 5 + e.big * 9, .3 + e.big * .3); k.shake(3 + e.big * 14); k.buzz(20 + e.big * 60);
    if (e.perfect) { k.sound("chord", [0, 5, 9, 12, 17].map(n => n + Math.min(7, e.n)), .13, .04); k.flash("#fff2c0", .2 + e.big * .2); }
  },
  smack(k, e) { k.sound("tick", .05); k.burst(e.x, Y0, "#a89cc0", { n: 4, speed: 100, size: 3, pull: 300, life: .35 }); },
  stone(k, e) {
    k.sound("note", TUNE[(e.n - 1) % TUNE.length], .13, .5); if (e.n % 3 === 0) k.sound("snap", .2);
    if (e.n % 8 === 1) { const bar = ROOTS[Math.floor(e.n / 8) % 4]; k.sound("chord", [bar - 5, bar, bar + 2], .05, .02); }
    k.burst(e.x, e.y, TINT[e.w] ?? "#ffd9a0", { n: 4, speed: 170, size: 3.5, pull: 260, life: .45 });
  },
  ouch(k, e) { k.sound("string", -4 + Math.round((1 - e.left) * 8), .9); k.ring(e.x, e.y, 46, "#fff3b0", 4, .25); k.shake(4); },
  eye(k, e) { k.sound("chord", [0, 5, 7, 10, 12, 15], .1, .03); k.sound("thud", 1); k.burst(e.x, e.y, "#fff0a0", { n: 44, speed: 420, size: 6, life: .8 }); k.ring(e.x, e.y, 150, "#fff3b0", 10, .5); k.flash("#fff0c0", .25); k.shake(13); k.buzz(40, 30, 40); },
  slide(k, e) { if (e.n > 3) { k.sound("bad"); k.shake(4 + Math.min(8, e.n * .4)); } },
  fall(k, e) { k.sound("chord", [0, 5, 7, 9, 10, 12, 14, 17], .1, .05); k.flash("#fff0c8", .4); k.shake(16); k.ring(e.x, e.y, 260, "#ffe9a8", 14, .8); k.buzz(60, 40, 80); if (e.close) k.say(CX, 118, "JUST IN TIME", "#ffe98a", 34); },
  tear(k, e) { k.sound("bad"); k.sound("swish", 1); k.burst(e.x, Y0 + 60, "#ff7a5a", { n: 30, speed: 260, size: 5, pull: 700, dir: Math.PI / 2, wide: 2.4 }); k.say(200, Y0 - 74, e.thorn ? "THORN!" : "TORN", "#ff8a78", 38); if (!e.thorn) k.say(200, Y0 - 38, e.over > 0 ? e.over + " too heavy" : "One rock too many", "#ffd0c4", 20); k.shake(12); k.flash("#ff3a2a", .2); k.buzz(90); },
  offer(k) { k.sound("chord", [7, 12], .06, .08); },
  chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },
  giant(k) { k.sound("string", -8, 1); k.sound("string", -3, .8); k.shake(5); },
  crush(k) { k.sound("bad"); k.shake(16); k.flash("#ff3a2a", .22); k.buzz(200); },
};

export default {
  id: "drum", name: "Drumskin", edition: 2, how: "Make the giant's number with up to four rocks. Let go to throw.", material: "skin", tip: "Exactly its number hits three times as hard. Go over and the skin tears.", tint: "#2a1a3c",
  music: { root: 0, bpm: 104 }, bloom: .46, cover: .6078, demo: .7, taught: true, letsGo: ["throw"], unseen: ["k", "sprung", "met", "dealt", "next", "side", "said"], ladder: LADDER,
  tune: {},
  begin(s) {
    Object.assign(s, { hand: [], held: [], rocks: [], balls: [], g: null, stage: 0, next: { law: "" }, met: [], press: null, sprung: null, torn: -9, patched: 0, streak: 0, throws: 0, perfects: 0, caught: 0, tears: 0, broke: 0, top: 0, shown: null, lane: 200, cut: false, done: 0, poor: 0, said: 0, side: 1, gap: 1, lowest: 1, heat: .15 });
    enter(s, 1); s.g.y = s.g.home; s.g.here = true;
    // The first four make twenty-one, for whoever simply follows them. The fifth is one too many.
    const low = s.g.stones.filter(q => q?.kind === "stone").sort((a, b) => b.y - a.y || a.x - b.x), lanes = [200, 118, 236, 140, 270, 170, 90];
    [5, 9, 2, 5, 9, 2, 5].forEach((w, n) => { const q = low[(n * 5) % 14]; q.w = w; shed(s, [{ x: q.x, y: s.g.y + q.y, w, v: q.v, lane: lanes[n] }]); drop(s.g, q); });
    measure(s.g);
  },
  chosen(s, id) {
    if (id !== "skip") { const out = goes(s); if (out) s.hand.splice(0, 1); s.hand.push(id); }
    enter(s, s.stage + 1); s.rate = .5; s.shown = null;
    // What is too much for the new giant rolls off, last caught first.
    while (weigh(s, s.held) > limit(s) || spare(s) < 0) s.held.pop();
  },
  step(s, i, dt) {
    const { g } = s; s.rate = Math.min(1, s.rate + dt * 2.4);
    if (i.pressed && s.t >= s.torn) { s.press = { x: tenth(clamp(i.x, LOW, HIGH)), d: 0 }; s.emit("press", { x: s.press.x }); }
    else if (i.down && !s.press && s.t >= s.torn && s.tears) s.press = { x: tenth(clamp(i.x, LOW, HIGH)), d: 0 }; // Still holding when the skin is whole again.
    if (s.press) {
      const p = s.press;
      if (i.down) { p.x = tenth(clamp(i.x, LOW, HIGH)); if (Math.abs(p.x - CX) > 30) s.side = p.x > CX ? -1 : 1; p.d += (.42 + .58 * Math.min(1, weigh(s, s.held) / limit(s)) - p.d) * Math.min(1, dt * 16); }
      else if (i.released) letGo(s); else s.press = null; // The phone took the finger away; the load stays.
    }

    // The giant comes down, and blows push it back.
    if (!g.here) { g.y += Math.max(70, (g.home - g.y) * 6) * dt; if (g.y >= g.home) { g.y = g.home; g.here = true; } }
    else if (!s.done) { g.v += (g.fall - g.v) * Math.min(1, dt * 4); g.y = Math.max(g.home - 20, g.y + g.v * dt); }
    for (const o of g.stones.slice()) if (o?.at && s.t >= o.at) crumble(s, o); else if (o?.kind === "eye" && o.hp <= 0 && !o.at) o.at = s.t;

    // A load goes to the stone that was ringed when it left.
    for (const b of s.balls) { b.y -= FLY * dt; const q = g.stones[b.at] ?? targetAt(s, b.x); if (q) b.x += (q.x - b.x) * Math.min(1, dt * 14); if (!q || b.y <= g.y + q.y + STONE) { b.hit = true; if (q && !s.done) blow(s, b, q); } }
    if (s.balls.some(b => b.hit)) s.balls = s.balls.filter(b => !b.hit);

    const v = speed(s);
    for (const l of s.rocks) {
      if (l.st === "off") { l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; if (l.y > 900) l.st = "gone"; continue; }
      if (l.st === "gone") continue;
      if (l.st === "hang") { if (!l.free) l.y = g.y + l.hy; if (s.t >= l.off) l.st = "fall"; else continue; }
      l.y += v * dt; l.x += (l.lane - l.x) * Math.min(1, dt * 9);
      if (l.y >= Y0 - 12) {
        if (s.press && s.t >= s.torn && Math.abs(l.x - s.press.x) < CUP) grab(s, l);
        else { l.st = "off"; const from = s.press?.x ?? CX; l.vx = (l.x < from ? -1 : 1) * 150; l.vy = -230; s.emit("smack", { x: l.x }); }
      }
    }
    if (s.rocks.some(l => l.st === "gone")) s.rocks = s.rocks.filter(l => l.st !== "gone");
    // Nothing is ever still: a giant left alone keeps shedding.
    if (!s.done && !s.balls.length && s.rocks.filter(l => l.st !== "off").length < 2) shed(s, crumbs(s));

    if (s.cut) { s.cut = false; letFall(s); }
    if (!s.done && !eyesOf(g).length) {
      // The last of it hangs over the cards, and is the first load for the next giant.
      const rest = g.stones.filter(Boolean).sort((a, b) => b.y - a.y || a.x - b.x); s.rocks = s.rocks.filter(l => l.st === "off");
      const keep = (rest.length > 6 ? rest : [0, 1, 2, 3, 4, 5].map(n => ({ x: 60 + n * 56, y: 40 + (n % 3) * 26, w: WEIGHTS[(n * 2 + s.stage) % 3], v: n, kind: "stone" }))).slice(0, 6);
      for (const q of rest) crumble(s, q); s.cut = false; g.law = ""; shed(s, keep.map(q => ({ ...q, y: g.y + q.y, kind: q.kind === "gold" ? "gold" : "stone", free: true })));
      s.done = s.t; s.rate = .35; s.score += Math.round(s.score * .1); s.emit("fall", { n: s.stage, x: CX, y: g.y + 90, close: s.lowest < .3 });
    }
    if (s.done) {
      if (s.stage === STAGES) { if (s.t - s.done > .9) s.win("You broke all eight giants."); }
      else if (s.t - s.done > .16) { s.press = null; foretell(s); draft(s); }
    } else if (bottom(g) > Y0 - 4) {
      const e = eyesOf(g), left = e.reduce((a, q) => a + q.hp, 0) / spec(s.stage).eyes; s.emit("crush", {});
      s.end("Giant " + s.stage + " came through. " + (weigh(s, s.held) ? "You were holding " + weigh(s, s.held) + ". " : "") + "It had " + Math.max(1, Math.ceil(left * 100)) + "% left.");
    }
    s.gap = clamp((Y0 - 4 - bottom(g)) / 250, 0, 1); if (!s.done) s.lowest = s.gap; s.heat = clamp(.15 + weigh(s, s.held) / limit(s) * .5 + s.streak * .1 + (1 - s.gap) * .2, 0, 1);
  },
  draw,
  card(g, it, x, y, r) { g.translate(x, y); g.scale(r / 15, r / 15); charm(g, it.id); },
  fx: FX,
  hand, tally: s => ({ stages: s.won ? STAGES : s.stage - 1, perfects: s.perfects, tears: s.tears, top: s.top }), build: s => s.hand.slice(),
  bot: (s, m) => (m.play ??= hand({ look: 5 }))(s, m), pick: (s, ask, r) => PICKS.planner(s, ask, r),
  players: {
    planner: { look: 5, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    careless: { most: 15, pick: (s, ask, r) => r.int(ask.cards.length) },
    timid: { most: 10, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    // A habit that reads the giant's number but never looks at what is coming after.
    "takes all that fits, throws at the top two": { under: 1, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    "takes all that fits, throws from four under": { under: 4, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    greedy: { most: 20, pick: (s, ask, r) => PICKS.planner(s, ask, r) },
    ...Object.fromEntries([14, 16, 17, 18, 21].map(n => ["throw at " + n, { most: n, pick: (s, ask, r) => PICKS.planner(s, ask, r) }])),
    "random cards": { look: 5, pick: (s, ask, r) => r.int(ask.cards.length) },
    ...Object.fromEntries(Object.keys(PIECES).map(id => ["only " + id, { look: 5, pick: (s, ask, r) => { const n = ask.cards.findIndex(q => q.id === id); return n >= 0 ? n : ask.extra.length && has(s, id) ? ask.cards.length : r.int(ask.cards.length); } }])),
  },
  tricks: {
    "still, throw at 15": (s, m) => still(s, m, CX, 15), "still, throw at 18": (s, m) => still(s, m, CX, 18), "still, throw anything": (s, m) => still(s, m, CX, 1),
    "still on the left": (s, m) => still(s, m, 130, 14), "still on the right": (s, m) => still(s, m, 270, 14),
    // These move, but never read a number.
    "under every rock, throw one": (s, m) => under(s, m, 1), "under every rock, throw three": (s, m) => under(s, m, 3), "under every rock, throw two": (s, m) => under(s, m, 2), "under every rock, throw four": (s, m) => under(s, m, 4),
    "side to side": (s, m) => still(s, m, Math.floor(m.n / 90) % 2 ? 120 : 280, 15),
    "pump the middle": (s, m) => ({ down: m.n % 300 > 14, x: CX, y: 690 }),
    "sweep and pump": (s, m) => ({ down: m.n % 330 > 12, x: CX + 120 * Math.sin(m.n / 131), y: 690 }),
  },
};
// A giant with nothing cracked still drops a crumb or two.
function crumbs(s) { const e = eyesOf(s.g); if (!e.length) return []; return [0, 1, 2].map(() => { const q = s.r.pick(e); return { x: q.x, y: s.g.y + q.y + EYE, w: weightOf(s, s.r()), v: 1 }; }); }
function still(s, m, x, most) { if (m.wait > 0) { m.wait--; return { down: false }; } if (s.press && s.held.length && (weigh(s, s.held) >= most || spare(s) <= 0)) { m.wait = 8; return { down: false }; } return { down: true, x, y: 700 }; }

function under(s, m, most) { if (m.wait > 0) { m.wait--; return { down: false }; } if (s.press && s.held.length >= most) { m.wait = 8; return { down: false }; } return { down: true, x: coming(s)[0]?.x ?? CX, y: 700 }; }

// ---- Simulated players: the same thumb, which cannot jump, looking further ahead or less far. ----
const THUMB = 750;
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, slip = 1 - skill; m.x ??= CX;
    if (m.wait > 0) { m.wait--; return { down: false }; }
    if (!(m.think > 0)) { m.think = Math.round(120 * (.08 + slip * .2)); m.plan = (wish.look ? ahead : fixed)(s, m.x, wish); m.off = (m.r() + m.r() - 1) * (4 + 34 * slip); }
    m.think--;
    if (m.plan.go) { m.think = 0; if (s.press && s.held.length) { m.wait = 6; return { down: false }; } }
    const to = clamp(m.plan.x + m.off, LOW, HIGH), d = to - m.x; m.x += Math.sign(d) * Math.min(Math.abs(d), THUMB / 120);
    return { down: true, x: m.x, y: 700 };
  };
}
const coming = s => s.rocks.filter(l => l.st !== "off").map(l => ({ x: l.lane, at: due(s, l), kind: l.kind, dark: l.dark, w: l.dark ? 5 : l.w })).sort((a, b) => a.at - b.at);
const bad = (s, held, l) => l.kind === "thorn" || weigh(s, [...held, l]) > limit(s) || spare(s, [...held, l]) < 0;
const clear = (s, x, l) => l && Math.abs(l.x - x) < CUP + 10 ? (x > l.x ? l.x + CUP + 24 : l.x - CUP - 24) : x;
const inside = x => x < LOW || x > HIGH;
const dodge = (s, x, l) => { let to = clear(s, x, l); if (inside(to)) to = x > l.x ? l.x - CUP - 24 : l.x + CUP + 24; return to; };
// Takes whatever comes next and still fits, and throws at a number it never changes.
function fixed(s, x, wish) {
  const list = coming(s), most = wish.under == null ? Math.min(wish.most, limit(s)) : limit(s) - wish.under; if (s.held.length && weigh(s, s.held) >= most) return { x, go: true };
  const to = list.find(l => !bad(s, s.held, l) && l.at - s.t > (Math.abs(l.x - x) - CUP * .7) / THUMB);
  const first = list[0]; if (!to) return first && first.at - s.t < .5 ? { x: dodge(s, x, first), go: s.held.length > 0 } : { x, go: s.held.length > 0 };
  return { x: first !== to && first.at < to.at ? dodge(s, to.x, first) : to.x, go: false };
}
// Weighs every way of taking and leaving the next few, by what each second of it earns.
function ahead(s, x, wish) {
  const list = coming(s).slice(0, wish.look); let best = { v: 0, x, go: false };
  const walk = (i, held, at, t, first) => {
    if (held.length) { const v = power(s, held) / (Math.max(0, t - s.t) + .75); if (v > best.v) best = { v, x: first ?? x, go: first == null }; }
    for (let k = i; k < list.length; k++) { const l = list[k]; if (bad(s, held, l) || l.at - t < (Math.abs(l.x - at) - CUP * .7) / THUMB) continue; walk(k + 1, [...held, l], l.x, l.at, first ?? l.x); }
  };
  walk(0, s.held, x, s.t, null); const l = list[0];
  if (!best.go && l && l.at - s.t < .4 && Math.abs(l.x - best.x) > 1 && bad(s, s.held, l)) best.x = dodge(s, best.x, l);
  else if (!best.go && l && l.x !== best.x && l.at - s.t < .3) best.x = dodge(s, best.x, l);
  return best;
}
const PICKS = {
  // What a charm would add to the ones already held, on the giant that is coming.
  planner(s, ask, r) {
    const law = s.next.law, worth = id => ({
      strong: 5, pebble: 6 - s.stage * .3 - (law === "heavy" ? 2 : 0), twins: 7 + (law === "heavy" && has(s, "nine") ? 1.5 : 0), first: 5, patch: 4.5, drill: 4.8,
      echo: 6.3, moon: 4.6 + (law === "haste" ? 2 : 0), nine: 6.2 + (law === "heavy" ? 2.5 : 0) + (has(s, "twins") ? 1 : 0), streak: 6 + (has(s, "patch") || has(s, "first") ? 1 : 0),
    })[id] ?? 0;
    const scores = ask.cards.map(q => worth(q.id) + r() * .5), best = scores.indexOf(Math.max(...scores)), out = goes(s);
    return ask.extra.length && out && scores[best] < worth(out) ? ask.cards.length : best;
  },
};

// ---- The picture. ----
const SKINS = [["#5b5480", "#8a80b4", "#2b2646"], ["#3f6b78", "#74a8ae", "#1b3440"], ["#7a4a5c", "#b57a88", "#38202e"], ["#4a6a4e", "#86ab82", "#1f3324"], ["#7a6240", "#bb9b68", "#372a1a"], ["#48588c", "#7e94cc", "#1f2746"], ["#6b4a86", "#a67fc6", "#302040"], ["#3c3c4c", "#7a7a92", "#17171f"]];
const SKIES = [["#090714", "#150e2a", "#2a1a42", "#140a1e"], ["#03101a", "#07283a", "#12485a", "#0a1420"], ["#16060f", "#34101f", "#5a1e34", "#1c0912"], ["#04130c", "#0b2c1e", "#1e4c34", "#0a160f"], ["#170c04", "#38200a", "#5e3a14", "#1c1008"], ["#040818", "#0a1a44", "#1c3a7c", "#0a1024"], ["#12041a", "#300c44", "#561c70", "#160820"], ["#0a0000", "#2a0404", "#5a0c0c", "#160404"]], IRIS = ["#c8761e", "#1e9ab0", "#c23a6a", "#3a9a4a", "#c8541e", "#3a62d0", "#9a3ad0", "#d01818"];
const plates = new Map();
// A stone is drawn once in each of its few looks and then only copied.
function plate(key, size, paint) {
  let c = plates.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = size * 6; const g = c.getContext("2d"); g.scale(3, 3); g.translate(size, size); paint(g); plates.set(key, c); return c;
}
const put = (g, c, x, y, size, k = 1) => g.drawImage(c, x - size * k, y - size * k, size * 2 * k, size * 2 * k);
const ROCK = { 2: ["#3f7f9c", "#8fdcff", "#173546"], 5: ["#a8742a", "#ffd07a", "#45290c"], 9: ["#7048a4", "#cf9dff", "#2a1746"], gold: ["#ffd84a", "#fffbd8", "#a06a10"], thorn: ["#c02838", "#ff7a80", "#4a0814"], dark: ["#4c5064", "#888ea6", "#1e202c"] };
const lookOf = q => q.kind === "gold" ? "gold" : q.kind === "thorn" ? "thorn" : q.dark ? "dark" : q.w;
// In the giant a stone shows only its colour. On its way down it is bigger and says its weight.
function block(kind, v, worn) {
  return plate([kind, v, worn].join(), 18, g => {
    const [mid, lit, dark] = ROCK[kind], pts = [];
    for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * TAU, r = 14.6 + ((v * 7 + k * 5) % 5 - 2) * .45; pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r }); }
    const path = q => { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x * q, p.y * q) : g.moveTo(p.x * q, p.y * q)); g.closePath(); };
    g.lineJoin = "round"; path(1); g.fillStyle = dark; g.fill(); path(.88); const f = g.createLinearGradient(-6, -13, 6, 13); f.addColorStop(0, lit); f.addColorStop(.5, mid); f.addColorStop(1, dark); g.fillStyle = f; g.fill();
    g.globalAlpha = .5; path(.62); g.fillStyle = mid; g.fill(); g.globalAlpha = 1;
    if (worn) { g.strokeStyle = "#fff0c8aa"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9, -5); g.lineTo(-2, -1); g.lineTo(-4, 6); g.moveTo(-2, -1); g.lineTo(6, -7); g.stroke(); }
  });
}
const sizeOf = q => q.kind === "gold" ? 21 : q.kind === "thorn" ? 20 : { 2: 15, 5: 19, 9: 25 }[q.w];
function rock(g, s, q, x, y, k = 1, say = true) {
  const r = sizeOf(q) * k; if (q.kind === "thorn") { thorn(g, s, x, y, r); return; }
  put(g, block(lookOf(q), q.v ?? 0, 0), x, y, 18, r / 14.6);
  if (!say) return; const word = q.kind === "gold" ? "\u2605" : q.dark ? "?" : String(q.w);
  g.lineWidth = 4; g.strokeStyle = "#140a1ecc"; g.lineJoin = "round"; g.font = "900 " + Math.round(r * 1.2) + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText(word, x, y + 1); text(g, word, x, y + 1, Math.round(r * 1.2), "#fff", "center", 900);
}
function thorn(g, s, x, y, r) { glow(g, x, y, r * 2.2, "#ff3a4a", .7); g.save(); g.translate(x, y); g.rotate(s.real * 4); g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, q = k % 2 ? r * .5 : r * 1.1; g[k ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = "#ff4a5a"; g.fill(); disc(g, 0, 0, r * .34, "#3a0612"); g.restore(); }
function giant(g, s) {
  const { g: q } = s, near = clamp((bottom(q) - (Y0 - 120)) / 110, 0, 1), skin = SKINS[s.stage - 1];
  if (near > 0) glow(g, CX, bottom(q), 240, "#ff3a2a", near * (.4 + .2 * Math.sin(s.real * 9)));
  glow(g, CX, q.y + q.low / 2, 190, skin[1], .4);
  for (const o of q.stones) {
    if (!o || o.kind === "eye") continue; const x = o.x, y = q.y + o.y;
    put(g, block(lookOf(o), o.v, o.at ? 1 : 0), x, y, 18, .98); if (o.at) glow(g, x, y, 26, "#ffffff", .8);
    if (o.kind === "gold") glow(g, x, y, 28, "#ffe27a", .5 + .3 * Math.sin(s.real * 5));
  }
  // It watches the load.
  const it = s.balls[0] ?? { x: s.press?.x ?? CX, y: Y0 };
  for (const e of q.stones) if (e?.kind === "eye") eye(g, e.x, q.y + e.y, e, it, s);
}
// The number it wants, large while it arrives and lit when the skin holds just that.
function brow(g, s) {
  const most = limit(s), full = s.held.length > 0 && weigh(s, s.held) === most, k = 1 + .5 * clamp(1.8 - (s.t - s.g.born), 0, 1), told = learning(s), w = told ? 53 : 33, ink = full ? "#3a1a10" : "#fff6dc";
  g.save(); g.translate(CX, s.g.y + s.g.face); g.scale(k, k);
  g.beginPath(); g.roundRect(-w, -24, w * 2, 48, 13); g.fillStyle = full ? "#fff6c8" : "#160c22f0"; g.fill(); g.strokeStyle = full ? "#ffffff" : "#ffe9a8"; g.lineWidth = 3; g.stroke();
  if (told) text(g, "MAKE", -27, 2, 13, full ? ink : "#ffe9a8", "center", 900);
  text(g, String(most), told ? 21 : 0, 1, 40, ink, "center", 900); g.restore();
}
function eye(g, x, y, e, it, s) {
  const age = s.t - e.hit, hurt = age < .22 ? 1 - age / .22 : 0, left = e.hp / e.max, r = EYE;
  disc(g, x, y, r + 1, "#120a18"); glow(g, x, y, r * 2.6, left < .35 ? "#ff6a3a" : "#ffd45e", .5 + .3 * hurt);
  g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, r * .9, r * (.8 - hurt * .55), 0, 0, TAU); g.fillStyle = hurt > .4 ? "#ffffff" : left < .35 ? "#ffb27a" : "#ffe9a8"; g.fill(); g.clip();
  const dx = it.x - x, dy = it.y - y, d = Math.hypot(dx, dy) || 1, px = dx / d * r * .32, py = dy / d * r * .28;
  disc(g, px, py, r * .46, left < .35 ? "#c8321e" : IRIS[s.stage - 1]); disc(g, px, py, r * .27, "#1a0a10"); disc(g, px - r * .16, py - r * .18, r * .1, "#fff");
  g.restore();
  // How much of it is left, around the rim.
  g.beginPath(); g.arc(x, y, r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.strokeStyle = left < .35 ? "#ff6a3a" : "#ffd45e"; g.lineWidth = 3.5; g.lineCap = "butt"; g.stroke();
}
function rocks(g, s) {
  const live = s.rocks.filter(l => l.st !== "off").sort((a, b) => a.off - b.off);
  // Where each of the next few will come down, and how soon.
  live.forEach((l, n) => { if (l.st !== "fall") return; const near = clamp(1 - (Y0 - l.y) / 300, .15, 1); g.globalAlpha = near * .8; g.beginPath(); g.ellipse(l.lane, Y0, sizeOf(l) * (1.9 - near * .8), sizeOf(l) * .42 * (1.9 - near * .8), 0, 0, TAU); g.strokeStyle = tintOf(l); g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; });
  for (const l of s.rocks) if (l.st === "off") { g.globalAlpha = clamp((760 - l.y) / 160, 0, .8); rock(g, s, l, l.x, l.y, .8, false); g.globalAlpha = 1; }
  for (let n = live.length - 1; n >= 0; n--) {
    const l = live[n], wait = l.off - s.t, shake = l.st === "hang" && wait < .5 ? Math.sin(s.real * 60 + n) * 2 : 0;
    if (l.st === "fall") { const c = tintOf(l); g.save(); g.globalCompositeOperation = "lighter"; g.globalAlpha = .22; g.fillStyle = c; g.beginPath(); g.moveTo(l.x - sizeOf(l) * .7, l.y); g.lineTo(l.x, l.y - 70); g.lineTo(l.x + sizeOf(l) * .7, l.y); g.fill(); g.restore(); glow(g, l.x, l.y, sizeOf(l) * 1.8, c, .35); }
    rock(g, s, l, l.x + shake, l.y, l.st === "hang" ? (n < 3 ? .86 : .72) : 1, l.st === "fall" || n < 4);
  }
}
// What is in the hollow: the rocks in a heap, and one number for all of them.
function load(g, s) {
  if (!s.held.length && !(s.press && learning(s)) || s.over || s.done) return;
  const p = s.press, w = weigh(s, s.held), most = limit(s), full = s.held.length > 0 && w === most, x = p?.x ?? s.sprung?.x ?? CX, y = Y0 + (p ? drawn(s, x) : 0) - 16, c = full ? "#ffffff" : warmth(s, w);
  glow(g, x, y, 60 + w * 3, c, full ? .9 : .25 + w / most * .4);
  // The heap has a place for each rock the skin can hold, and shows the empty ones.
  const free = Math.max(0, spare(s)), all = s.held.length + free;
  for (let n = 0; n < all; n++) { const a = n - (all - 1) / 2, px = x + a * 23, py = y + 8 - Math.abs(a) * 5, q = s.held[n]; if (q) rock(g, s, q, px, py, .66, false); else { disc(g, px, py, 9, "#160c22b0"); ring(g, px, py, 9, "#fff6dcd0", 2); } }
  const by = y - 42, r = 31; disc(g, x, by, r + 3, "#160c22e8"); ring(g, x, by, r, "#ffffff2c", 6);
  g.beginPath(); g.arc(x, by, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, w / most)); g.strokeStyle = c; g.lineWidth = 6; g.lineCap = "butt"; g.stroke();
  text(g, String(w), x, by + (full ? 1 : -4), full ? 36 + 3 * Math.sin(s.real * 14) : 29, c, "center", 900); if (!full) text(g, free ? "of " + most : "FULL", x, by + 16, 13, "#ffffffb0", "center", 800);
  const k = times(s, s.held); if (k > 1) text(g, "\u00d7" + k, x + (x > 290 ? -58 : 58), by, 26 + Math.min(10, k), "#ffe98a", "center", 900);
}
function balls(g, s) {
  for (const b of s.balls) { const c = b.perfect ? "#ffffff" : "#ffb04a"; g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = c; g.globalAlpha = .45; g.beginPath(); g.moveTo(b.x - b.r, b.y); g.lineTo(b.x, b.y + 150 + b.r * 3); g.lineTo(b.x + b.r, b.y); g.fill(); g.restore(); glow(g, b.x, b.y, b.r * 3.4, c, .9); disc(g, b.x, b.y, b.r, b.perfect ? "#fffbe8" : "#ffd89a"); }
}
// One number: what that throw hit for.
const sizeOfHit = q => Math.min(92, 26 + 9.5 * Math.log(q.p));
function number(g, s) {
  const q = s.shown; if (!q) return; const age = s.t - q.t; if (age > 2.4) return;
  sum(g, s, q, age); if (age > 1.1) return;
  const said = "+" + count(q.p), size = sizeOfHit(q), k = 1 + Math.max(0, .14 - age) * 3; g.globalAlpha = clamp((1.1 - age) * 3, 0, 1);
  g.save(); g.translate(CX, (s.done ? 212 : q.y) - age * 24); g.scale(k, k); g.font = "900 " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; const wide = g.measureText(said).width, fit = Math.min(1, 340 / wide); g.scale(fit, fit); g.lineWidth = 10; g.strokeStyle = "#1a0a20"; g.lineJoin = "round"; g.textAlign = "center"; g.textBaseline = "middle"; g.strokeText(said, 0, 0); text(g, said, 0, 0, size, q.perfect ? "#fff7c8" : "#ffc25e", "center", 900); g.restore(); g.globalAlpha = 1;
}
// Where that number came from, and to somebody still learning what the right load would have done.
function sum(g, s, q, age) {
  if (s.done) return; const most = limit(s), poor = learning(s) && !q.perfect, y = q.y + sizeOfHit(q) / 2 + 20; if (!poor && age > 1.1) return;
  g.globalAlpha = clamp(((poor ? 2.4 : 1.1) - age) * 3, 0, 1);
  if (q.p === q.load * q.load * q.k) words(g, [q.load + " \u00d7 " + q.load + (q.k > 1 ? " \u00d7 " + q.k : "")], CX, y, 20, "#ffe9c8");
  const harder = Math.round(most * most * 3 / Math.max(1, q.p)); if (poor && harder > 1) words(g, ["Hold until you have " + most + ".", "It hits " + harder + " times harder."], CX, y + 26, 18, "#ffffff"); g.globalAlpha = 1;
}
function aim(g, s) {
  const p = s.press; if (!p || !s.held.length) return; const q = targetAt(s, p.x); if (!q) return;
  const tx = q.x, ty = s.g.y + q.y, from = Y0 - 100, r = q.kind === "eye" ? EYE + 6 : 19;
  for (let n = 0; n < 12; n++) { const u = ((n + s.real * 2.4) % 12) / 12, y = from + (ty + r - from) * u; if (y < from) disc(g, p.x + (tx - p.x) * u * u, y, 2.6, "#fff6dc99"); }
  ring(g, tx, ty, r, "#ffffff", 2.5);
}
// Somebody who has not yet made the number, or keeps missing it, is told what to do.
export const learning = s => !s.perfects || s.poor > 2 && s.perfects < 3;
// The one thing worth saying now, in a few words. What ends the run is said once, after the first
// throw, and again to a learner whose giant is nearly down.
export function lesson(s) {
  if (s.over || s.ask || s.done || s.t < s.torn) return null;
  const most = limit(s), next = coming(s)[0], since = s.said ? s.t - s.said : 0, learns = learning(s);
  if (learns && s.press && s.held.length && weigh(s, s.held) === most) return { id: "go", say: ["Let go!"] };
  if (since > 1.4 && since < 4.6 || learns && !s.press && s.gap < .35) return { id: "lose", say: ["If the giant", "lands, you lose"] };
  if (!learns) return null; if (!next) return null;
  const it = next.kind === "thorn" ? "the thorn" : next.kind === "gold" ? "the star" : next.dark ? "the rock" : "the " + next.w;
  if (!s.press && s.held.length) {
    // The phone took the finger away and the load is still there. The next lift throws it.
    if (weigh(s, s.held) === most) return { id: "tap", say: ["You have " + most + ".", "Tap to throw"] };
    if (spare(s) < 1) return { id: "tap", say: ["Skin is full.", "Tap to throw"] };
    if (bad(s, s.held, next)) return { id: "wait", say: ["Let " + it, "go past"] };
  }
  if (!s.press) return { id: "hold", say: next.kind === "thorn" ? ["Hold and slide"] : ["Hold and slide", "under " + it] };
  if (bad(s, s.held, next)) return !s.held.length ? { id: "dodge", say: ["Dodge", it] } : spare(s) < 1 ? { id: "go", say: ["Skin is full.", "Let go!"] } : { id: "dodge", say: ["Let go, or", "dodge " + it] };
  // Nobody can see what a dark rock weighs, so say nothing when the heaviest would tear the skin.
  if (next.dark && bad(s, s.held, { ...next, w: 9 })) return null;
  if (!next.dark && weigh(s, [...s.held, next]) === most) return { id: "slide", say: [it[0].toUpperCase() + it.slice(1), "makes " + most] };
  return { id: "slide", say: ["Slide under", it] };
}
function words(g, list, x, y, size, color) {
  g.font = "900 " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = "#1a0a20";
  list.forEach((q, n) => { g.strokeText(q, x, y + n * size * 1.2); text(g, q, x, y + n * size * 1.2, size, color, "center", 900); });
}
// The words sit on the front of the drum, on the side the thumb is not. A pale fingertip goes under
// the rocks until there is a real one, and lifts when it is time to let go.
function teach(g, s) {
  const it = lesson(s); if (!it) return; const p = s.press, hold = it.id === "hold", u = (s.real * .9) % 1;
  words(g, it.say, p ? CX + s.side * 112 : CX, p || !hold ? 648 : 642, it.id === "go" ? 23 : 19, it.id === "lose" ? "#ffb3a4" : "#ffffff");
  if (it.id === "slide") {
    const to = coming(s)[0].x, way = to > p.x ? 1 : -1, far = Math.abs(to - p.x) - 48;
    if (far > 14) for (let n = 0; n < 3; n++) { const k = (n / 3 + s.real * .9) % 1, x = p.x + way * (42 + far * k), y = Y0 + 4; g.globalAlpha = Math.sin(k * Math.PI); line(g, [{ x: x - way * 5, y: y - 8 }, { x: x + way * 4, y }, { x: x - way * 5, y: y + 8 }], "#ffffff", 4); } g.globalAlpha = 1;
  }
  if (!hold && !(it.id === "go" && p)) return;
  const [a, b] = coming(s), x = p ? p.x : a ? a.x + ((b ?? a).x - a.x) * clamp(1 - (a.at - s.t) / .2, 0, 1) : CX, y = p ? 716 - u * 60 : 704;
  g.globalAlpha = p ? 1 - u : .9; glow(g, x, y, 46, "#ffffff", .35); disc(g, x, y, 17, "#ffffff66"); ring(g, x, y, 17 + (p ? u * 16 : 0), "#ffffff", 2.5); g.globalAlpha = 1;
}
// How far the giant still has to fall, from its feet to the brass at the rim of the drum.
function fallen(g, s) {
  if (s.done || !s.g.here) return; const y = bottom(s.g), end = Y0 - 16, low = s.gap < .25, now = lesson(s)?.id === "lose", x = CX - RX - 2; if (end - y < 6) return;
  const c = low || now ? "#ff5470" : "#ffffff", beat = now || low ? .75 + .25 * Math.sin(s.real * 10) : .32; g.globalAlpha = beat;
  line(g, [{ x: x - 7, y }, { x: x + 7, y }], c, 3); line(g, [{ x, y }, { x, y: end }], c, now || low ? 4 : 2.5); line(g, [{ x: x - 7, y: end - 9 }, { x, y: end }, { x: x + 7, y: end - 9 }], c, now || low ? 4 : 2.5); g.globalAlpha = 1;
}
const shape = (x, px) => { const u = x < px ? (x - CX + RX) / (px - CX + RX) : (CX + RX - x) / (CX + RX - px), q = clamp(1 - Math.abs(x - px) / 92, 0, 1); return u <= 0 ? 0 : .3 * Math.min(1, u) + .7 * q * q * (3 - 2 * q); };
// The skin as it is drawn: after a release it springs past flat and rings down.
function drawn(s, x) {
  if (s.press) return DIP * s.press.d * shape(x, s.press.x);
  const b = s.sprung, age = b ? s.t - b.t : 9; return age < .9 ? -DIP * .62 * b.d * shape(x, b.x) * Math.cos(age * 27) * Math.exp(-age * 7.5) : 0;
}
function draw(g, s) {
  const w = weigh(s, s.held);
  sky(g, s, ...SKIES[s.stage - 1]); glow(g, 200, 480, 230, w ? warmth(s, w) : "#54307a", .22 + w * .008);
  for (let i = 0; i < 40; i++) { g.globalAlpha = .1 + .12 * Math.sin(s.real * 1.1 + i * 2.4); disc(g, (i * 97.3) % 400, 100 + (i * i * 13.7) % 430, i % 6 ? 1 : 1.8, "#ffe6c0"); }
  g.globalAlpha = 1; giant(g, s); drum(g, s); fallen(g, s); aim(g, s); rocks(g, s); if (!s.done) brow(g, s); load(g, s); balls(g, s); number(g, s); charms(g, s); teach(g, s);
}
// The charms at work, small, on the shell of the drum.
function charms(g, s) { s.hand.forEach((id, n) => { const x = CX + (n - (s.hand.length - 1) / 2) * 40; g.save(); g.translate(x, s.H - 34); charm(g, id); g.restore(); }); }
function charm(g, id) {
  const c = PIECES[id]?.tint ?? "#fff", say = (word, size = 13) => text(g, word, 0, 1, size, "#1a0f22", "center", 900);
  disc(g, 0, 0, 14, "#1a0a14cc"); disc(g, 0, 0, 12.6, c); g.strokeStyle = "#1a0f22"; g.fillStyle = "#1a0f22"; g.lineCap = g.lineJoin = "round"; g.lineWidth = 2.2;
  if (id === "strong") say("5"); if (id === "pebble") say("2", 16); if (id === "nine") say("9", 16); if (id === "echo") say("3\u00d7"); if (id === "twins") { disc(g, -4.2, 0, 4, "#12401a"); disc(g, 4.2, 0, 4, "#12401a"); }
  if (id === "first") line(g, [{ x: -5, y: 6 }, { x: -1, y: 0 }, { x: 5, y: -6 }], "#5a4a8a", 3.4);
  if (id === "patch") { g.strokeRect(-5, -5, 10, 10); line(g, [{ x: -7.5, y: 0 }, { x: -3, y: 0 }], "#1a0f22", 2); line(g, [{ x: 3, y: 0 }, { x: 7.5, y: 0 }], "#1a0f22", 2); }
  if (id === "drill") { g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 5); g.lineTo(-5.5, 5); g.closePath(); g.fill(); }
  if (id === "moon") disc(g, 4, -1.5, 9, "#8f98c8"); if (id === "streak") { g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(8, 0, 4, 6); g.quadraticCurveTo(0, 9, -4, 6); g.quadraticCurveTo(-8, 0, 0, -8); g.fill(); }
}
function drum(g, s) {
  const depth = x => drawn(s, x);
  const half = x => RY * Math.sqrt(Math.max(0, 1 - Math.pow((x - CX) / RX, 2)));
  const xs = []; for (let i = 0; i <= 36; i++) xs.push(CX - RX * Math.cos(i / 36 * Math.PI));
  if (s.press) xs.push(s.press.x), xs.sort((a, c) => a - c);
  const at = (x, f) => Y0 + f * half(x) + depth(x) * (f < 0 ? 1 + f * .55 : 1);
  // The shell, its cords and its two brass lugs.
  g.beginPath(); g.moveTo(CX - RX - 7, Y0); g.lineTo(CX - RX + 6, 700); g.ellipse(CX, 700, RX - 6, RY, 0, Math.PI, 0, true); g.lineTo(CX + RX + 7, Y0); g.ellipse(CX, Y0, RX + 7, RY + 5, 0, 0, Math.PI, false);
  const wood = g.createLinearGradient(CX - RX, 0, CX + RX, 0); wood.addColorStop(0, "#1c0a14"); wood.addColorStop(.3, "#73282f"); wood.addColorStop(.55, "#a3423a"); wood.addColorStop(1, "#22091a"); g.fillStyle = wood; g.fill();
  g.strokeStyle = "#e8b86a77"; g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, x = CX + Math.cos(a) * (RX - 1), y = i % 2 ? 696 + Math.sin(a) * RY : Y0 + 10 + Math.sin(a) * RY; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  // The mouth of the drum, dark inside, seen when the skin goes down into it.
  g.beginPath(); g.ellipse(CX, Y0, RX, RY, 0, 0, TAU); g.fillStyle = "#12050d"; g.fill();
  // The skin itself: its back edge, its front edge, and everything stretched between.
  g.beginPath();
  xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1)));
  for (let i = xs.length - 1; i >= 0; i--) g.lineTo(xs[i], at(xs[i], 1));
  g.closePath();
  const low = s.press ? s.press.d : 0, hide = g.createLinearGradient(0, Y0 - RY, 0, Y0 + RY + DIP * low); const full = weigh(s, s.held), white = s.press && full === limit(s); hide.addColorStop(0, white ? "#ffd9a0" : "#6d4440"); hide.addColorStop(.35, white ? "#fff0d0" : "#b08568"); hide.addColorStop(.75, white ? "#ffffff" : "#d8b48a"); hide.addColorStop(1, white ? "#ffd9a0" : "#8a5c4c"); g.fillStyle = hide; g.fill();
  g.save(); g.clip();
  if (s.press) glow(g, s.press.x, at(s.press.x, 0), 120, "#3a0416", .75 * s.press.d, false);
  g.strokeStyle = "#fff0d455"; g.lineWidth = 1.1;
  // Straight threads on a flat skin, so any bend is a slope.
  for (const f of [-.66, -.33, 0, .33, .66]) { g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, f)) : g.moveTo(x, at(x, f))); g.stroke(); }
  for (let x = CX - RX + 30; x < CX + RX; x += 30) { g.beginPath(); g.moveTo(x, at(x, -1)); g.lineTo(x, at(x, 0)); g.lineTo(x, at(x, 1)); g.stroke(); }
  g.restore();
  g.lineCap = g.lineJoin = "round";
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, 1)) : g.moveTo(x, at(x, 1))); g.strokeStyle = full ? warmth(s, full) : "#e8b86a"; g.lineWidth = 6 + full * .12; g.stroke();
  g.beginPath(); xs.forEach((x, i) => i ? g.lineTo(x, at(x, -1)) : g.moveTo(x, at(x, -1))); g.strokeStyle = "#e8b86a99"; g.lineWidth = 4; g.stroke();
  for (const side of [-1, 1]) { disc(g, CX + side * (RX + 2), Y0, 10, "#8a5a24"); disc(g, CX + side * (RX + 2), Y0, 6.5, "#ffd88a"); }
}
