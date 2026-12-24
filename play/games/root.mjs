// The enormous turnip, and then what was under it. An old gardener pulls on a root, and the
// root has hold of something. Whatever comes up grows legs, falls in behind him and pulls too,
// and the root goes on down to something bigger. Fast breaks stone and wakes wasps; slow is
// the other way about; hard frays the root; and something down there is climbing up after you.
// Keep the line you have, or pull once more.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, tenth } from "../kit/run.mjs";
import { box, disc, eyes, glow, line, ring, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

const SOIL = 300, HOLE = 160, REACH = 125, FAR = 130, STAGES = 9, END = 5, BAND = 26, SAFE = .56;
const KEEP = { x: 12, y: 672, w: 124, h: 76 };
// What is down there, smallest first. Each weighs more than all the ones before it together,
// so one more is always worth more than everything already standing on the lawn.
export const THINGS = [["radish", 10], ["boot", 20], ["turnip", 50], ["gnome", 120], ["chest", 300], ["pig", 750], ["piano", 1800], ["cow", 4200], ["carriage", 10000], ["hippo", 24000], ["mammoth", 60000], ["cottage", 150000], ["whale", 360000], ["church", 900000], ["ship", 2200000], ["castle", 5500000], ["dragon", 13000000], ["volcano", 32000000], ["moon", 80000000]].map(([id, kg]) => ({ id, kg }));
const LAST = THINGS.length - 1;
export const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M" : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",");

export const CREW = {
  goat: { name: "Goat", tint: "#e8e4d8", line: "Stone breaks at half the speed." },
  magpie: { name: "Magpie", tint: "#7fc4ff", line: "Each stone you smash adds a third to the line, not a tenth." },
  bear: { name: "Bear", tint: "#e0a060", line: "Wake a nest and the wasps chase the eyes away, not you." },
  spider: { name: "Spider", tint: "#c9b6ff", line: "Every third thing you pull up mends a thread." },
  crow: { name: "Crow", tint: "#9aa4d8", line: "On your last thread, everything weighs double." },
  hedgehog: { name: "Hedgehog", tint: "#d8a878", line: "Nothing slides back when you ease off." },
  snail: { name: "Snail", tint: "#8fe0a8", line: "Pull a thing up without the root turning red: half as heavy again." },
  frog: { name: "Frog", tint: "#7be36a", line: "Pull a thing out fast and the next starts half way up." },
  cat: { name: "Cat", tint: "#ffb56a", line: "The eyes take the front of your line, never a thread." },
  rooster: { name: "Rooster", tint: "#ff7a6a", line: "Keep a line of six or more: half as heavy again." },
};
const SLOTS = 3, SIMPLE = ["goat", "frog", "hedgehog", "spider", "snail", "magpie"];
export const LAWS = {
  rocky: { line: "Stone everywhere.", ease: 1 },
  wasps: { line: "Wasps everywhere.", ease: 1 },
  hungry: { line: "The eyes are wide awake.", ease: 1 },
  thin: { line: "Roots have two threads, not three.", ease: .8 },
  clay: { line: "Thick clay. Everything comes up slowly.", ease: .9 },
  dark: { line: "No light down there. Look quickly.", ease: 1 },
  giants: { line: "Only huge things, and each skips a size.", ease: 5 },
};
export const GOALS = [80, 450, 1100, 6500, 16000, 60000, 250000, 900000, 0];
// Go past the goal and every further two and a half times as much is another root to pull.
export const MORE = 2.5, rootsFor = (got, goal) => { let n = 0; for (let v = goal * MORE; v <= got && n < 9; v *= MORE) n++; return n; };

const has = (s, id) => s.crew.includes(id);
const fire = (s, id) => { s.fired[id] = s.t; s.emit("fire", { id, at: s.crew.indexOf(id) }); };
const banner = (s, str, color = "#fff", size = 30) => { s.big = { str, color, size, at: s.t }; };
export const an = id => (/^[aeiou]/.test(id) ? "An " : "A ") + id;

// ---- What lies under the lawn ----
function bury(s, k, from = 1) {
  const n = s.stage, end = n === STAGES && k === END, last = s.line.at(-1);
  // Now and then the root has skipped one and gone for something bigger still.
  const huge = !end && (s.law === "giants" || k >= 2 && s.r() < .16), tier = Math.min(LAST, (last == null ? n - 2 : last) + 1 + (huge ? 1 : 0)), R = Math.min(76, 28 + k * 4 + tier * 1.4 + (huge ? 8 : 0));
  const deep = Math.min(250, 78 + k * 36), list = [];
  // A thick stone needs a run-up, so it only lies where there is room for one below it.
  let floor = deep; const room = 175 * (.15 + k * .032) * 1.05;
  const count = end ? 0 : clamp(k + (n > 1 ? 1 : 0) + (n > 4 ? 1 : 0) + (huge ? 1 : 0) - 1, 0, Math.min(4, Math.floor(deep / 52)));
  for (let i = 0; i < count; i++) {
    const q = Math.round(deep * (count - i - .5 + s.r.in(-.12, .12)) / count), roll = s.r();
    const nest = s.law === "wasps" ? .7 : s.law === "rocky" ? .1 : n === 1 && k < 3 ? 0 : .36, clay = n < 3 || s.law === "clay" ? 0 : s.law === "rocky" ? .1 : .2;
    const kind = roll < nest ? "nest" : roll < nest + clay ? "clay" : "stone", thick = s.r() < .1 + n * .06 + (s.level >= 1 ? .3 : 0) && kind === "stone" && floor - q > room;
    list.push({ kind, q, need: thick ? .8 : .58, thick, crack: 0, gone: false, mad: 0 });
    if (kind === "clay") floor = q - BAND;
  }
  s.thing = { tier, k, R, deep, d: Math.round(deep * from), huge, end, list, hot: 0, age: 0, pulls: 0 };
  s.v = 0; s.gap = FAR; s.stuck = false; s.loose = end ? 1 : 0;
}
export const speedOf = s => s.thing.end ? 112 : (205 - s.thing.k * 8) * (s.law === "clay" ? .66 : 1);
export const holdOf = s => .14 + s.thing.k * .16 + (s.thing.huge ? .15 : 0);
export const lagOf = s => .15 + s.thing.k * .032;
export const gripOf = s => .2 + s.thing.k * .012;
export const needOf = (s, f) => f.need * (has(s, "goat") ? .5 : 1);
export const QUIET = .4;
const climb = s => (3 + s.thing.k * 7 + (s.stage - 1) * 2.2) * (s.law === "hungry" ? 1.8 : 1) * (s.level >= 3 ? 1.3 : 1);
const threads = s => s.law === "thin" || s.level >= 5 ? 2 : 3;
// The other gardener pulls too: a breath, a warning, a heave.
export const heave = T => { const c = T.age % 2.7; return !T.end ? 0 : c > 2 ? 2 : c > 1.4 ? 1 : 0; };

function root(s) {
  s.line = []; s.pot = 0; s.shown = 0; s.threads = s.full = threads(s); s.strain = 0; s.slack = 0; s.wait = 0; s.popAt = -9; s.load = 0;
  bury(s, 0); s.emit("root", {});
}
function field(s, n) {
  s.stage = n; s.law = s.next; s.goal = Math.round(GOALS[n - 1] * (LAWS[s.law]?.ease ?? 1)); s.got = 0; s.hearts = Math.min(s.most, s.hearts + (n > 1 ? 1 : 0));
  s.note = "field " + n + " of " + STAGES; s.done = 0; root(s); banner(s, "Field " + n, "#d8ffd0", 34); s.emit("field", { n });
}
function draft(s) {
  const n = s.stage + 1, pool = Object.keys(CREW).filter(id => !has(s, id) && (n > 3 || SIMPLE.includes(id))).map(id => ({ id, ...CREW[id] })), out = s.crew.length >= SLOTS ? CREW[s.crew[0]].name + " leaves" : "";
  s.next = n < 3 || n === STAGES ? "" : s.laws[n - 3];
  offer(s, { title: n === STAGES ? "The last field" : "Field " + n + ": " + fmt(GOALS[n - 1] * (LAWS[s.next]?.ease ?? 1)) + " kg", line: n === STAGES ? "Somebody has hold of the other end." : LAWS[s.next]?.line ?? "Who comes along to help?", cards: deal(s, pool, s.level >= 2 ? 2 : 3).map(q => ({ ...q, tag: out })), extra: [{ id: "keep", name: "+1 root", line: "and nobody new" }] });
}

// ---- What can happen ----
const parted = (s, kept) => { s.gone = { line: s.line.slice(), kept, at: s.t }; };
function keep(s) {
  const six = has(s, "rooster") && s.line.length >= 6; if (six) { s.pot = Math.round(s.pot * 1.5); fire(s, "rooster"); }
  const pot = s.pot; s.got += pot; s.score += pot; s.best = Math.max(s.best, pot); s.hearts--; parted(s, true); s.gotAt = s.t;
  const more = s.got >= s.goal ? rootsFor(s.got, s.goal) : 0; s.extra = more; s.hearts = Math.min(s.most, s.hearts + more);
  s.emit("keep", { pot, n: s.line.length }); banner(s, more ? "+" + more + (more > 1 ? " roots!" : " root!") : "+" + fmt(pot), "#ffe68a", 40);
  s.line = []; s.pot = 0; s.P = 0;
  if (s.got >= s.goal) { s.done = .62; s.emit("filled", {}); return; }
  if (s.hearts <= 0) { s.end("Out of roots, " + fmt(s.goal - s.got) + " kg short of field " + s.stage + "."); return; }
  root(s); s.wait = .35;
}
const HOW = { frayed: "You pulled too hard", stung: "The wasps stung through the root", bitten: "The eyes caught up and bit through" };
function snap(s, how) {
  const cm = Math.max(1, Math.round(s.thing.d / 3)), pot = s.pot; s.hearts--; parted(s, false); s.stop = .16;
  s.emit("snap", { pot, cm }); banner(s, cm < 30 ? cm + " cm from the top!" : "SNAP!", "#ff9a80", 34);
  s.line = []; s.pot = 0; s.P = 0; s.lost = { pot, at: s.t };
  if (s.hearts <= 0) { s.end(HOW[how] + ", " + cm + " cm from the top" + (pot ? ", with " + fmt(pot) + " kg on the line." : ".")); return; }
  root(s); s.wait = .85;
}
function thread(s, how) {
  s.threads--; s.strain = 0; s.twang = s.t; s.v = Math.min(s.v, 0);
  if (s.threads <= 0) { s.emit("thread", { how, left: 0 }); snap(s, how); return true; }
  s.slack = .28; s.stop = .06; s.emit("thread", { how, left: s.threads }); banner(s, s.threads === 1 ? "LAST THREAD" : how === "stung" ? "Stung!" : how === "bitten" ? "Bitten!" : "A thread went!", "#ff9a80", s.threads === 1 ? 36 : 28);
  return false;
}
function smash(s, f, clean) {
  f.gone = true; const more = clean && s.pot ? Math.max(1, Math.round(s.pot * (has(s, "magpie") ? 1 / 3 : .1))) : 0; s.pot += more; if (more && has(s, "magpie")) fire(s, "magpie");
  if (clean && has(s, "goat") && s.v < f.need * speedOf(s)) fire(s, "goat");
  s.v *= .62; if (clean) s.stop = .035; s.emit("smash", { y: SOIL + f.q, more, clean, thick: f.thick });
}
function pop(s) {
  const T = s.thing, V = speedOf(s), fast = s.v > V * .62; let kg = THINGS[T.tier].kg;
  if (T.end) { s.line.push(T.tier); s.popAt = s.t; s.score += s.pot * 2; s.emit("pop", { R: 80, k: 9, tier: LAST }); s.win("You pulled up the gardener from the other side of the world."); return; }
  if (s.threads === 1 && has(s, "crow")) { kg *= 2; fire(s, "crow"); }
  if (T.hot < .5 && has(s, "snail")) { kg = Math.round(kg * 1.5); fire(s, "snail"); }
  const near = s.gap < 34 ? "JUST IN TIME" : s.threads === 1 && s.strain > .5 ? "BY A THREAD" : "";
  s.shown = s.pot; s.pot += kg; s.line.push(T.tier); s.popAt = s.t; s.deepest = Math.max(s.deepest, T.tier); s.stop = T.k > 3 ? .1 : .06; s.strain *= .4;
  banner(s, near || an(THINGS[T.tier].id) + "!", near ? "#9fffe0" : "#ffffff", near ? 32 : 30);
  if (has(s, "spider") && s.line.length % 3 === 0 && s.threads < s.full) { s.threads++; fire(s, "spider"); }
  s.emit("pop", { R: T.R, k: T.k, tier: T.tier, kg, near: !!near });
  const skip = fast && has(s, "frog") && T.k > 0; if (skip) fire(s, "frog");
  bury(s, T.k + 1, skip ? .5 : 1); s.slack = .5;
}

function haul(s, dt) {
  const T = s.thing, V = speedOf(s), g = gripOf(s), P = s.P, was = T.d; T.age += dt;
  if (s.slack > 0) { s.slack -= dt; s.load = P * .5; s.strain = Math.max(0, s.strain - dt * .5); s.v = 0; return; }
  const inClay = T.list.some(f => f.kind === "clay" && Math.abs(T.d - f.q) < BAND), pulls = heave(T);
  let want = P > g ? V * (P - g) / (1 - g) * (inClay ? .5 : 1) : has(s, "hedgehog") ? 0 : -95 * (g - P) / g;
  if (pulls === 2) want -= 60;
  if (pulls !== T.pulls) { if (pulls) s.emit(pulls === 1 ? "brace" : "heave", { y: SOIL + T.d }); T.pulls = pulls; }
  // It has lain there for a long time. The harder the pull the sooner it lets go, and the
  // more it costs the root. Then all at once it comes.
  if (s.loose < 1) {
    s.loose += Math.max(0, P - g) / (1 - g) * dt / holdOf(s); want = 0;
    if (s.loose >= 1) { s.loose = 1; s.v = want = V * .7; s.stop = .03 + T.k * .006; s.emit("loose", { y: SOIL + T.d + T.R, k: T.k }); }
  }
  s.v += (want - s.v) * Math.min(1, dt / lagOf(s)); T.d -= s.v * dt; s.stuck = false;
  for (const f of T.list) if (f.kind === "stone" && !f.gone && T.d <= f.q && was >= f.q) {
    const at = s.v / V;
    if (at >= needOf(s, f)) { smash(s, f, true); continue; }
    if (s.v > 45) { s.strain += .1 + .16 * at; s.emit("bonk", { y: SOIL + f.q, v: at }); }
    T.d = f.q; s.v = 0; s.stuck = true; f.crack += Math.max(0, P - g) * dt * .42; if (f.crack >= 1) smash(s, f, false);
  }
  if (T.d > T.deep) { T.d = T.deep; s.v = Math.max(0, s.v); }
  // How hard the root itself is working: least when the thing is flying, most when it is stuck.
  s.load = P - .5 * Math.max(0, s.v) / V + (pulls === 2 ? .34 : 0); const over = s.load - (SAFE - T.k * .009);
  s.strain = Math.max(0, s.strain + (over > 0 ? over * 2.9 : -.55) * dt); T.hot = Math.max(T.hot, s.strain);
  if (s.strain >= 1) { if (thread(s, "frayed")) return; }
  for (const f of T.list) if (f.kind === "nest" && !f.gone) {
    const by = Math.abs(T.d - f.q) < BAND; f.mad = clamp(f.mad + (by && s.v > V * QUIET ? dt / .24 : -dt * 2), 0, 1);
    if (f.mad < 1) continue;
    f.gone = true; f.at = s.t;
    if (has(s, "bear")) { s.gap = FAR; s.shoo = s.t + 5; fire(s, "bear"); s.emit("shoo", { y: SOIL + f.q }); } else { s.emit("sting", { y: SOIL + f.q }); if (thread(s, "stung")) return; }
  }
  if (!T.end && s.t > s.shoo) s.gap = Math.min(FAR, s.gap + (s.v - climb(s)) * dt);
  if (s.gap <= 0) {
    s.gap = FAR * .8; s.emit("bite", { y: SOIL + T.d + T.R * 2 });
    if (has(s, "cat") && s.line.length) { fire(s, "cat"); const tier = s.line.shift(); s.pot = Math.max(0, s.pot - THINGS[tier].kg); banner(s, "There goes the " + THINGS[tier].id, "#ffb56a", 24); } else if (thread(s, "bitten")) return;
  }
  if (T.d <= 0) { pop(s); return; }
  s.creak -= dt; if (s.creak <= 0 && s.load > .2) { s.creak = clamp(.34 - s.load * .22 - s.strain * .1, .06, .3); s.emit("creak", { load: s.load, strain: s.strain, v: s.v / V }); }
}
const onKeep = (s, i) => s.pot > 0 && s.goal > 0 && i.x >= KEEP.x - 12 && i.x <= KEEP.x + KEEP.w + 8 && i.y >= KEEP.y - 8;

// ---- Simulated players: one pair of hands, different wishes ----
// The hand sees the ground a fifth of a second late, aims for a speed, and shakes a little.
// What a next thing is likely to cost, learned from many runs of this same hand.
const risk = (s, T) => clamp(.02 + T.k * .035 + (s.stage - 1) * .008 + (s.law && s.law !== "clay" ? .04 : 0) - (s.crew.length ? .02 : 0), .02, .6) * (s.threads === 1 ? 2.1 : s.threads === 2 ? .8 : .3);
function enough(s, wish) {
  if (!s.pot || !s.goal) return false;
  const need = s.goal - s.got, next = THINGS[s.thing.tier].kg * (s.threads === 1 && has(s, "crow") ? 2 : 1), p = 1 - Math.min(.95, risk(s, s.thing) * (wish.fear ?? 1));
  if (wish.links) return s.line.length >= wish.links || s.pot >= need;
  const after = s.hearts - 1;
  // What this line would leave to do, and whether the roots left could do it.
  if (s.pot >= need) return true;
  if (!after) return false;
  if (s.threads > 1) return false;
  return p * (s.pot + next) < s.pot || need - s.pot <= after * s.pot * .55;
}
function hand(wish) {
  return (s, m) => {
    const skill = m.skill ?? .7, lag = Math.round(10 + (1 - skill) * 38), T = s.thing;
    m.seen ??= []; m.seen.push([T.d, s.v, s.strain, s.gap, s.stuck, T.k, s.loose]); if (m.seen.length > 60) m.seen.shift();
    if (m.n % 40 === 0) m.off = (m.r() * 2 - 1) * (1 - skill) * .2;
    const [d, v, strain, , stuck, k, loose] = m.seen[Math.max(0, m.seen.length - 1 - lag)], idle = { down: false, x: 235, y: 560 };
    if (s.done > 0 || s.over) return idle;
    if (m.keep > 0) { m.keep--; return { down: m.keep < 26 && m.keep > 8, x: KEEP.x + 60, y: KEEP.y + 36 }; }
    if (k !== T.k || s.wait > 0) return s.touch && s.wait <= 0 ? { down: true, x: 235, y: 560 + 8 + REACH * .4 } : idle;
    const now = T.k + "." + s.threads + "." + s.hearts;
    if (m.at !== now) { m.at = now; m.back = 0; m.ease = false; if (T.k && enough(s, wish)) { m.keep = 26 + lag; return idle; } }
    const V = speedOf(s), g = gripOf(s), ahead = T.list.filter(f => !f.gone && f.q - (f.kind === "nest" ? BAND : 0) < d + 1).sort((a, b) => b.q - a.q), f = ahead[0], nest = ahead.find(q => q.kind === "nest"), nerve = wish.nerve ?? .55;
    let go = wish.pace ?? .92;
    if (f?.kind === "stone") go = 1;
    const brake = nest ? d - nest.q - BAND : 999, quick = has(s, "bear") && s.gap < 90;
    if (nest && brake < Math.max(0, v) * (lagOf(s) * 1.1 + lag / 120) + 6 && !quick) go = .28;
    if (stuck && !m.back) m.back = 1;
    if (m.back && f?.kind === "stone") {
      const room = Math.min(T.deep - f.q, V * lagOf(s) * (needOf(s, f) > .7 ? 1.9 : 1) + 12);
      if (m.back === 1) { if (has(s, "hedgehog") || room < 12) go = .5; else if (d - f.q < room) go = -1; else m.back = 2; }
      if (m.back === 2) { go = 1; if (stuck && d - f.q < 1 && (m.push = (m.push ?? 0) + 1) > lag + 4) { m.back = 1; m.push = 0; } }
    } else m.back = 0;
    if (heave(T)) go = heave(T) === 2 ? .1 : .5;
    // Red root: give it a moment, unless nearly there.
    if (strain > nerve) m.ease = true; else if (strain < nerve * .45) m.ease = false;
    if (loose < 1) go = m.ease ? .4 : 1; else if (m.ease && go > .15) go = .12;
    if (!s.touch) return { ...idle, down: true };
    const P = go < 0 ? 0 : clamp(g + go * (1 - g) + m.off, 0, 1);
    return { down: true, x: 235, y: tenth(568 + P * REACH) };
  };
}
const named = (ask, ids) => { for (const id of ids) { const i = ask.cards.findIndex(q => q.id === id); if (i >= 0) return i; } return -1; };
// How much each helper is worth in the field that is coming, beside the ones already here.
export function worthOf(id, crew, law, n) {
  const w = (q) => crew.includes(q), end = n === STAGES;
  return { goat: 5 + (law === "rocky" ? 4 : 0) + (law === "clay" ? 3 : 0) - (law === "wasps" ? 3 : 0) - (end ? 5 : 0), magpie: 4 + (law === "rocky" ? 4 : 0) + (w("goat") ? 2 : 0) - (law === "wasps" ? 3 : 0) - (end ? 4 : 0), bear: 3 + (law === "wasps" ? 5 : 0) + (law === "hungry" ? 2 : 0), spider: 5 + (law === "thin" ? 2 : 0) + (end ? 3 : 0) - (w("crow") ? 2 : 0), crow: 4 + (law === "thin" ? 4 : 0) - (w("spider") ? 2 : 0) - (end ? 3 : 0), hedgehog: 2 + (law === "wasps" ? 1 : 0) - (law === "rocky" ? 2 : 0), snail: 4 + (law === "wasps" ? 1 : 0) - (law === "clay" || law === "rocky" ? 2 : 0), frog: 4 + (law === "hungry" ? 2 : 0) + (law === "clay" ? 1 : 0) - (law === "wasps" ? 1 : 0), cat: 3 + (law === "hungry" ? 3 : 0) + (law === "thin" ? 2 : 0) + (law === "clay" ? 2 : 0), rooster: 3 + (n > 4 ? 2 : 0) - (law === "thin" ? 1 : 0) - (end ? 5 : 0) }[id];
}
const planner = {
  pick(s, ask) {
    const n = s.stage + 1, full = s.crew.length >= SLOTS, left = full ? s.crew.slice(1) : s.crew, v = ask.cards.map(c => worthOf(c.id, left, s.next, n)), top = v.indexOf(Math.max(...v)), lose = full ? worthOf(s.crew[0], left, s.next, n) : 0;
    return v[top] - lose < (s.hearts < 3 ? 3 : 0) ? ask.cards.length : top;
  },
};
const only = (...ids) => ({ pick: (s, ask) => { const i = named(ask, ids); return i >= 0 ? i : ask.cards.length; } });
const players = {
  planner, careless: { pick: (s, ask, r) => r.int(ask.cards.length), links: 4, nerve: .75, skill: .35 }, random: { pick: (s, ask, r) => r.int(ask.cards.length) },
  greedy: { links: 9, nerve: .8, pick: (s, ask) => Math.max(0, named(ask, ["crow", "rooster", "magpie", "frog"])) }, timid: { links: 2, nerve: .35, pick: (s, ask) => Math.max(0, named(ask, ["spider", "hedgehog", "cat"])) },
  "only stone": only("goat", "magpie"), "only calm": only("snail", "hedgehog"), "only thread": only("crow", "cat"), "only deep": only("spider", "rooster", "frog"), "only roots": { pick: (s, ask) => ask.cards.length },
};

export default {
  id: "root", name: "Whole Root", how: "Pull. Whatever comes up helps you pull the next.", tip: "Stuck under stone? Ease off, let it slide back, and take a run at it.", tint: "#123528",
  music: { root: -5, bpm: 92 }, bloom: .4, cover: .6, crop: 92, demo: .7, taught: true, unseen: ["k", "fired", "big", "gone", "twang", "popAt", "gotAt", "lost", "creak", "ax", "ay"],
  ladder: ["More of the stone is thick.", "Only two helpers to choose from.", "The eyes climb faster.", "You start with two roots, not three.", "Every root has only two threads."],
  begin(s) {
    const laws = Object.keys(LAWS); for (let i = laws.length - 1; i > 0; i--) { const j = s.r.int(i + 1); [laws[i], laws[j]] = [laws[j], laws[i]]; }
    Object.assign(s, { stage: 0, law: "", next: "", laws, goal: 0, got: 0, pot: 0, shown: 0, best: 0, deepest: 0, line: [], crew: [], fired: {}, threads: 3, full: 3, strain: 0, load: 0, P: 0, v: 0, gap: FAR, shoo: -9, slack: 0, wait: 0, done: 0, stuck: false, thing: null, popAt: -9, gotAt: -9, twang: -9, creak: 0, big: null, gone: null, lost: null, ax: 0, ay: 0, touch: false, onKeep: false, hearts: s.level >= 4 ? 2 : 3, most: 6, extra: 0, loose: 0, heat: .2 });
    field(s, 1); s.big = null;
  },
  step(s, i, dt) {
    if (s.done > 0) { s.P = 0; s.done -= dt; if (s.done <= 0) draft(s); return; }
    if (i.pressed) { s.onKeep = onKeep(s, i); s.ax = i.x; s.ay = i.y; }
    if (i.released && s.onKeep) { s.onKeep = false; if (onKeep(s, i)) { keep(s); return; } }
    if (!i.down) s.onKeep = false;
    // Dragging away from where it landed is the pull, whichever way the thumb goes.
    const pull = i.down && !s.onKeep ? clamp((Math.hypot(i.x - s.ax, i.y - s.ay) - 8) / REACH, 0, 1) : 0;
    s.touch = i.down && !s.onKeep; s.P += (pull - s.P) * Math.min(1, dt * 18);
    s.heat = clamp(.15 + s.line.length * .08 + s.strain * .25 + (s.gap < 50 ? .2 : 0), 0, 1);
    if (s.wait > 0) { s.wait -= dt; return; }
    haul(s, dt);
  },
  chosen(s, id) { if (id === "keep") s.hearts = Math.min(s.most, s.hearts + 1); else { if (s.crew.length >= SLOTS) s.crew.shift(); s.crew.push(id); } field(s, s.stage + 1); },
  hand, bot: hand(planner), pick: planner.pick, players,
  tally: s => ({ stages: s.won ? STAGES : s.stage - 1, deepest: s.deepest, best: s.best }),
  card(g, it, x, y, r) { if (FACES[it.id]) helper(g, it.id, x, y, r * .95); },
  draw(g, s, input) { paint(g, s, input); },
  fx: {
    root(k) { k.sound("drop", 2, .1); },
    offer(k) { k.sound("swish", .5); k.sound("chord", [5, 7, 9], .06, .06); },
    chosen(k, e) { k.sound("chord", [7, 12], .09, .05); k.sound("gulp", .5); k.burst(e.x, e.y, CREW[e.id]?.tint ?? "#ffb0c0", { n: 16, speed: 260, size: 5 }); k.buzz(15); },
    field(k) { k.sound("chord", [0, 4, 7], .08, .07); },
    fire(k, e) { k.sound("chord", [12, 14], .06, .05); k.ring(36, 354 + e.at * 62, 44, CREW[e.id].tint, 4, .4); },
    // The creak climbs with the strain, so the ear knows before the eye.
    creak(k, e) { const v = e.load; k.sound("pluck", Math.round(v * 7 + e.strain * 9) - 5, .04 + v * .06 + e.strain * .05); if (e.v > .3) { k.sound("thud", .04 + e.v * .1); k.burst(HOLE, SOIL, "#8a623c", { n: 2 + Math.round(e.v * 4), speed: 60 + e.v * 130, size: 3.5, dir: -1.57, wide: 2.2, pull: 700 }); } if (e.strain > .5) { k.sound("tick", .12); k.shake(e.strain * 5); k.buzz(8); } else k.buzz(3); },
    loose(k, e) { k.sound("thud", .4 + e.k * .1); k.sound("snap", .4 + e.k * .08); k.sound("string", 3 + e.k, .8); k.shake(3 + e.k * 1.3); k.burst(HOLE, e.y, "#b08a60", { n: 10 + e.k * 3, speed: 190 + e.k * 20, size: 5, pull: 600 }); k.ring(HOLE, e.y, 60 + e.k * 9, "#ffffff", 4, .25); k.buzz(18 + e.k * 4); },
    brace(k, e) { k.sound("chord", [2, 6], .08, .09); k.ring(HOLE, e.y + 60, 70, "#ff9a60", 4, .5); k.buzz(12); },
    heave(k, e) { k.sound("thud", .9); k.sound("string", 0, .8); k.shake(9); k.ring(HOLE, e.y + 60, 100, "#4ab0ff", 6, .3); k.buzz(45); },
    bonk(k, e) { k.sound("thud", .5 + e.v * .5); k.shake(3 + e.v * 6); k.burst(HOLE, e.y, "#c8d4f0", { n: 8, speed: 150, size: 3.5, pull: 500 }); k.buzz(25); },
    smash(k, e) { k.sound("snap", e.clean ? 1 : .4); k.sound("thud", e.thick ? 1 : .6); k.shake(e.clean ? e.thick ? 13 : 8 : 3); k.burst(HOLE, e.y, "#a8b4d0", { n: e.thick ? 34 : 20, speed: 330, size: 7, pull: 700, life: .8 }); if (e.clean) { k.sound("note", 9, .2); k.ring(HOLE, e.y, 90, "#ffe9a0", 6, .3); } if (e.more) { k.burst(HOLE, e.y, "#ffd45e", { n: 14, speed: 260, size: 4, life: .8 }); k.say(290, e.y - 6, "+" + fmt(e.more), "#ffe27a", 24); } k.buzz(e.thick ? 45 : 25); },
    thread(k, e) { k.sound("string", 1, 1); k.sound("snap", 1); k.shake(12); k.flash("#ff5a2a", .22); k.burst(HOLE, SOIL + 20, "#ffd0a0", { n: 18, speed: 280, size: 4 }); if (e.left === 1) k.sound("bad"); k.buzz(60); },
    sting(k, e) { k.sound("bad"); k.burst(HOLE, e.y, "#ffd428", { n: 26, speed: 260, size: 4, life: .8 }); },
    shoo(k, e) { k.sound("swish", 1); k.burst(HOLE, e.y, "#ffd428", { n: 30, speed: 380, size: 4, life: .9, dir: 1.57, wide: 1.2 }); k.say(HOLE + 100, e.y + 30, "Get it!", "#ffd45e", 22); },
    bite(k, e) { k.sound("gulp", 1); k.sound("bad"); k.shake(12); k.burst(HOLE, e.y, "#ff8a50", { n: 20, speed: 240, size: 5 }); k.buzz(70); },
    snap(k, e) { k.sound("bad"); k.sound("thud", 1); k.sound("chord", [4, 2, 0, -3], .1, .09); k.shake(16); k.flash("#ff3a20", .34); k.burst(HOLE, SOIL, "#d8ff9a", { n: 24, speed: 380, size: 5, dir: -1.57, wide: 2 }); if (e.pot) k.say(200, 236, "lost " + fmt(e.pot), "#ffb8a8", 24); k.buzz(90, 40, 120); },
    pop(k, e) {
      const n = e.k; k.sound("gulp", 1); k.sound("thud", 1); k.sound("chord", [n, n + 2, n + 4, n + 7].slice(0, 2 + Math.min(2, n >> 1)), .1, .05); if (n > 3) k.sound("snap", 1);
      k.burst(HOLE, SOIL, "#7a5236", { n: 24 + n * 7, speed: 330 + n * 40, size: 7 + n, dir: -1.57, wide: 2.3, pull: 800, life: 1 }); k.burst(HOLE, SOIL, "#6fe08a", { n: 10 + n * 2, speed: 300, size: 4, dir: -1.57, wide: 2, pull: 500, life: .8 });
      k.ring(HOLE, SOIL, 70 + n * 18, "#fff6c8", 6, .35); k.shake(6 + n * 1.6); k.flash("#fff0c0", .08 + n * .025); if (e.near) { k.sound("chord", [12, 16, 19], .1, .05); k.flash("#90ffe0", .25); } k.buzz(25 + n * 6);
    },
    keep(k, e) { k.sound("chord", [3, 5, 7, 10, 12, 15].slice(0, 2 + e.n), .1, .06); k.sound("swish", .8); for (let i = 0; i < 4; i++) k.burst(210 + i * 50, SOIL - 20, "#ffe27a", { n: 9, speed: 240, size: 4.5, pull: 500, life: .8 }); k.shake(5); k.buzz(20, 30, 20); },
    filled(k) { k.sound("chord", [7, 10, 12, 15, 19], .11, .07); k.flash("#fff2c0", .3); for (let x = 40; x < 400; x += 80) k.burst(x, 106, "#ffe27a", { n: 10, speed: 220, size: 4, pull: 400, life: .9 }); k.buzz(30, 40, 50); },
  },
};

// ---- The picture ----
const INK = "#1a1426";
const shape = (g, fill, d, edge = INK, w = 4) => { g.beginPath(); d(g); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.stroke(); } };
const poly = (...pts) => g => { pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y)); g.closePath(); };
const oval = (x, y, a, b, turn = 0) => g => g.ellipse(x, y, a, b, turn, 0, TAU);
const slab = (x, y, w, h, r = 4) => g => g.roundRect(x, y, w, h, r);
const pen = (g, color, w, ...pts) => line(g, pts.map(([x, y]) => ({ x, y })), color, w);
// Every thing, drawn 100 wide about its own middle. The face goes on top.
const LOOKS = {
  radish: [0, 4, g => { shape(g, "#ff5a86", oval(0, 6, 38, 36)); shape(g, "#fff", poly([-14, 38], [14, 38], [2, 58]), null); for (const a of [-.6, 0, .6]) shape(g, "#5fd46a", oval(Math.sin(a) * 24, -38 - Math.cos(a) * 8, 9, 20, a)); }],
  boot: [-8, -8, g => { shape(g, "#a8693a", g => { g.moveTo(-34, -46); g.lineTo(10, -46); g.lineTo(12, 6); g.quadraticCurveTo(48, 8, 48, 34); g.lineTo(-34, 34); g.closePath(); }); shape(g, "#5a3320", slab(-37, 32, 88, 12, 5)); shape(g, "#d79a5c", slab(-38, -52, 52, 13, 5)); pen(g, "#ffe1a8", 4, [10, -20], [-2, -14]); pen(g, "#ffe1a8", 4, [12, -4], [0, 2]); }],
  turnip: [0, 2, g => { shape(g, "#fff3e2", g => { g.moveTo(0, 56); g.bezierCurveTo(-70, 30, -52, -34, 0, -32); g.bezierCurveTo(52, -34, 70, 30, 0, 56); }); g.save(); g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-70, 30, -52, -34, 0, -32); g.bezierCurveTo(52, -34, 70, 30, 0, 56); g.clip(); g.fillStyle = "#b45ad0"; g.fillRect(-60, -40, 120, 30); g.restore(); for (const a of [-.7, 0, .7]) shape(g, "#5fd46a", oval(Math.sin(a) * 26, -42 - Math.cos(a) * 6, 9, 21, a)); }],
  gnome: [0, 2, g => { shape(g, "#3a78d8", oval(0, 32, 30, 24)); shape(g, "#ffd2ae", oval(0, 2, 24, 22)); shape(g, "#fff", g => { g.moveTo(-26, 8); g.quadraticCurveTo(0, 20, 26, 8); g.quadraticCurveTo(18, 48, 0, 52); g.quadraticCurveTo(-18, 48, -26, 8); }); shape(g, "#ff5146", poly([-32, -8], [32, -8], [6, -62])); disc(g, 0, 11, 6, "#ff9d86"); }],
  chest: [0, 14, g => { shape(g, "#9a5a28", slab(-44, -8, 88, 48, 6)); shape(g, "#c07a38", g => { g.moveTo(-44, -8); g.quadraticCurveTo(-44, -42, 0, -42); g.quadraticCurveTo(44, -42, 44, -8); g.closePath(); }); for (const x of [-34, 26]) shape(g, "#ffd45e", slab(x, -36, 9, 76, 2), null); shape(g, "#ffd45e", slab(-10, -16, 20, 16, 4)); }],
  pig: [-10, -4, g => { shape(g, "#ff9fb8", oval(4, 6, 46, 34)); shape(g, "#ff86a6", poly([-34, -22], [-26, -46], [-12, -28])); shape(g, "#ff86a6", poly([12, -26], [28, -44], [30, -18])); shape(g, "#ff7a9c", oval(-14, 14, 15, 11)); disc(g, -19, 14, 3, INK); disc(g, -9, 14, 3, INK); pen(g, "#ff86a6", 5, [48, 0], [56, -8], [50, -14], [58, -20]); }],
  piano: [0, -14, g => { shape(g, "#3a2f5c", slab(-46, -44, 92, 82, 6)); shape(g, "#5a4a88", slab(-46, -48, 92, 12, 5)); shape(g, "#fff", slab(-50, 8, 100, 16, 2)); for (let i = 0; i < 8; i++) { pen(g, INK, 1.6, [-38 + i * 12, 8], [-38 + i * 12, 24]); if (i % 4 !== 2) { g.fillStyle = INK; g.fillRect(-41 + i * 12, 8, 6, 9); } } }],
  cow: [-8, -10, g => { shape(g, "#fff", oval(4, 4, 46, 34)); for (const [x, y, a, b] of [[26, -6, 15, 12], [-22, 22, 11, 8], [22, 24, 9, 6]]) shape(g, "#3a2f48", oval(x, y, a, b), null); shape(g, "#ffb8c0", oval(-10, 14, 20, 12)); disc(g, -17, 13, 3, INK); disc(g, -3, 13, 3, INK); shape(g, "#ffe6b0", poly([-34, -22], [-46, -46], [-22, -30])); shape(g, "#ffe6b0", poly([14, -28], [34, -46], [28, -20])); }],
  carriage: [0, -6, g => { shape(g, "#ff9438", oval(0, -4, 46, 36)); for (const a of [16, 32]) shape(g, "#00000000", oval(0, -4, a, 36), "#c8601c", 3); shape(g, "#5fd46a", slab(-6, -54, 12, 16, 3)); for (const x of [-26, 26]) { shape(g, "#ffd45e", oval(x, 34, 17, 17)); disc(g, x, 34, 9, "#5a3a10"); pen(g, "#ffd45e", 3, [x - 14, 34], [x + 14, 34]); pen(g, "#ffd45e", 3, [x, 20], [x, 48]); } }],
  hippo: [-8, -14, g => { shape(g, "#9a8fd0", oval(8, 6, 46, 34)); shape(g, "#b0a4e4", oval(-16, 14, 32, 20)); disc(g, -28, 6, 3.5, INK); disc(g, -10, 6, 3.5, INK); shape(g, "#fff", slab(-30, 28, 8, 9, 2)); shape(g, "#fff", slab(-10, 28, 8, 9, 2)); for (const x of [-26, 14]) shape(g, "#9a8fd0", oval(x, -30, 8, 9)); }],
  mammoth: [-10, -14, g => { shape(g, "#a8623a", g => { g.moveTo(-40, 34); g.quadraticCurveTo(-52, -44, 0, -46); g.quadraticCurveTo(54, -42, 50, 34); for (let i = 0; i < 6; i++) g.lineTo(50 - (i + .5) * 15, i % 2 ? 40 : 26); g.closePath(); }); shape(g, "#8a4c2a", oval(24, -12, 16, 20)); pen(g, INK, 19, [-22, 2], [-30, 26], [-22, 42]); pen(g, "#a8623a", 13, [-22, 2], [-30, 26], [-22, 42]); g.lineCap = "round"; for (const s of [-1, 1]) { g.beginPath(); g.arc(-22 + s * 16, 8, 24, .3, 2.2); g.strokeStyle = INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = "#fff6dc"; g.lineWidth = 6; g.stroke(); } }],
  cottage: [0, 10, g => { shape(g, "#fff0d0", slab(-38, -10, 76, 50, 3)); shape(g, "#e0563c", slab(18, -52, 13, 26, 2)); shape(g, "#d8583e", poly([-52, -6], [0, -52], [52, -6])); for (const x of [-30, 14]) shape(g, "#ffd45e", slab(x, 0, 16, 15, 2), INK, 3); shape(g, "#7a4a2c", slab(-8, 20, 17, 20, 3)); }],
  whale: [-14, 0, g => { shape(g, "#4a9ae0", g => { g.moveTo(-50, 8); g.quadraticCurveTo(-46, -36, 0, -34); g.quadraticCurveTo(34, -32, 40, -6); g.lineTo(38, -30); g.lineTo(60, -40); g.lineTo(56, 0); g.quadraticCurveTo(44, 40, -4, 38); g.quadraticCurveTo(-48, 36, -50, 8); }); shape(g, "#d8f0ff", g => { g.moveTo(-49, 14); g.quadraticCurveTo(-6, 26, 34, 18); g.quadraticCurveTo(20, 38, -4, 37); g.quadraticCurveTo(-44, 36, -49, 14); }, null); pen(g, "#bfe8ff", 5, [-14, -36], [-16, -50], [-28, -54]); pen(g, "#bfe8ff", 5, [-14, -36], [-12, -50], [0, -54]); }],
  church: [0, 16, g => { shape(g, "#d8d4ea", slab(-16, -4, 62, 44, 2)); shape(g, "#6a5aa8", poly([-20, -2], [14, -26], [50, -2])); shape(g, "#ece8f8", slab(-44, -22, 34, 62, 2)); shape(g, "#6a5aa8", poly([-50, -20], [-27, -64], [-4, -20])); disc(g, -27, -8, 8, "#ffd45e"); for (const x of [2, 26]) shape(g, "#ffb0d8", g => { g.moveTo(x, 34); g.lineTo(x, 16); g.arc(x + 6, 16, 6, Math.PI, 0); g.lineTo(x + 12, 34); g.closePath(); }, INK, 3); }],
  ship: [0, 24, g => { pen(g, "#6a4020", 6, [0, 14], [0, -58]); shape(g, "#2c2540", g => { g.moveTo(-34, -44); g.quadraticCurveTo(0, -30, 34, -44); g.lineTo(30, -2); g.quadraticCurveTo(0, 10, -30, -2); g.closePath(); }); disc(g, 0, -22, 9, "#fff"); disc(g, -3, -23, 2.5, INK); disc(g, 4, -23, 2.5, INK); shape(g, "#a8602c", g => { g.moveTo(-54, 2); g.lineTo(-40, 12); g.lineTo(42, 12); g.lineTo(56, -4); g.quadraticCurveTo(48, 44, 0, 44); g.quadraticCurveTo(-44, 42, -54, 2); }); }],
  castle: [0, 14, g => { const tower = (x, y, w, c) => { shape(g, "#c8c4dc", slab(x, y, w, 42 - y, 1)); shape(g, c, poly([x - 5, y], [x + w / 2, y - 26], [x + w + 5, y])); }; shape(g, "#b8b4d0", slab(-36, -8, 72, 50, 1)); tower(-50, -12, 22, "#ff6a8a"); tower(28, -12, 22, "#ff6a8a"); tower(-13, -28, 26, "#ffb040"); shape(g, "#4a3050", g => { g.moveTo(-10, 42); g.lineTo(-10, 32); g.arc(0, 32, 10, Math.PI, 0); g.lineTo(10, 42); g.closePath(); }, INK, 3); }],
  dragon: [-12, -20, g => { shape(g, "#2f9a58", poly([6, -6], [30, -58], [58, -36], [48, -14], [56, 4], [20, 12])); shape(g, "#4fd07a", oval(8, 16, 40, 27)); shape(g, "#4fd07a", oval(-16, -14, 29, 24)); shape(g, "#9af0a8", oval(-26, -4, 18, 11)); disc(g, -33, -7, 2.6, INK); disc(g, -23, -7, 2.6, INK); shape(g, "#ffe6b0", poly([-26, -34], [-30, -56], [-14, -38])); shape(g, "#ffe6b0", poly([-4, -36], [8, -54], [8, -28])); shape(g, "#4fd07a", poly([40, 26], [66, 40], [62, 18], [44, 12])); }],
  volcano: [0, 10, g => { shape(g, "#7a4a5c", poly([-56, 42], [-18, -30], [18, -30], [56, 42])); shape(g, "#ff7a30", g => { g.moveTo(-20, -30); g.quadraticCurveTo(0, -20, 20, -30); g.lineTo(28, -8); g.lineTo(18, -14); g.lineTo(10, 6); g.lineTo(0, -12); g.lineTo(-12, 0); g.lineTo(-16, -14); g.lineTo(-26, -8); g.closePath(); }); for (const [x, y, r] of [[-6, -42, 10], [10, -48, 12], [0, -58, 9]]) disc(g, x, y, r, "#ffb84a"); }],
  moon: [0, 0, g => { shape(g, "#fff2c0", oval(0, 0, 50, 50)); for (const [x, y, r] of [[-28, -24, 9], [28, 18, 11], [-14, 34, 7], [30, -22, 6]]) disc(g, x, y, r, "#e6d08a"); }],
};
function thing(g, tier, x, y, r, { turn = 0, look = [0, 0], shut = false, squash = 0 } = {}) {
  const [ex, ey, paint] = LOOKS[THINGS[tier].id]; g.save(); g.translate(x, y); g.rotate(turn); g.scale(r / 50 * (1 + squash), r / 50 * (1 - squash)); paint(g); eyes(g, ex, ey, 34, look[0], look[1], { shut }); g.restore();
}
function legs(g, x, base, r, t, run) { for (const q of [-1, 1]) { const k = run ? Math.sin(t * 26 + q * 1.57) : 0; line(g, [{ x: x + q * r * .34, y: base - r * .42 }, { x: x + q * r * .34 + k * r * .3, y: base - r * .1 - Math.max(0, k) * r * .16 }, { x: x + q * r * .34 + k * r * .3 - r * .2, y: base - r * .06 - Math.max(0, k) * r * .16 }], INK, Math.max(2, r * .15)); } }

// The old gardener, facing the root, leaning back on it.
function gardener(g, x, base, r, turn, shut, color = "#e8564a") {
  g.save(); g.translate(x, base); g.rotate(turn); g.scale(r / 50, r / 50);
  pen(g, INK, 13, [-14, -28], [-18, -4], [-28, -3]); pen(g, INK, 13, [14, -28], [20, -4], [10, -3]);
  shape(g, "#3f6fd0", oval(0, -50, 30, 30)); shape(g, "#ffd2ae", oval(-4, -92, 25, 24)); shape(g, "#fff", oval(-10, -80, 21, 12)); disc(g, -18, -90, 7, "#ff9d86");
  shape(g, "#f0c860", oval(-2, -110, 38, 8)); shape(g, "#f0c860", g => { g.moveTo(-22, -112); g.quadraticCurveTo(-20, -138, 0, -138); g.quadraticCurveTo(18, -138, 20, -112); g.closePath(); }); shape(g, color, slab(-22, -118, 42, 7, 2), null);
  eyes(g, -8, -98, 30, -.8, .4, { shut }); g.restore();
}
const FACES = {
  goat: g => { shape(g, "#e8dcc0", g => { g.moveTo(-12, -30); g.quadraticCurveTo(-40, -58, -46, -24); g.quadraticCurveTo(-34, -38, -22, -20); g.closePath(); }); shape(g, "#e8dcc0", g => { g.moveTo(12, -30); g.quadraticCurveTo(40, -58, 46, -24); g.quadraticCurveTo(34, -38, 22, -20); g.closePath(); }); shape(g, "#f6f2ea", oval(0, 2, 27, 34)); shape(g, "#d8ccb8", poly([-8, 34], [8, 34], [0, 52])); shape(g, "#ffc8c0", oval(0, 20, 14, 10), null); },
  magpie: g => { shape(g, "#25304e", oval(0, 0, 38, 38)); shape(g, "#fff", oval(0, 24, 26, 15), null); shape(g, "#ffb63c", poly([-8, 8], [8, 8], [0, 26])); disc(g, 28, 28, 8, "#7fe8ff"); },
  bear: g => { for (const x of [-28, 28]) shape(g, "#a8683c", oval(x, -28, 13, 13)); shape(g, "#b87848", oval(0, 2, 40, 38)); shape(g, "#f0cfa0", oval(0, 16, 19, 14), null); disc(g, 0, 10, 6, INK); },
  spider: g => { for (const q of [-1, 1]) for (let i = 0; i < 4; i++) pen(g, "#8a74c8", 5, [q * 20, i * 8 - 10], [q * 40, i * 14 - 32], [q * 48, i * 16 - 14]); shape(g, "#8a74c8", oval(0, 2, 28, 28)); },
  crow: g => { shape(g, "#3a3f68", oval(0, 0, 36, 38)); shape(g, "#8a90b8", poly([-10, 4], [10, 4], [0, 34])); for (const x of [-10, 0, 10]) pen(g, "#3a3f68", 6, [x * .6, -34], [x * 1.4, -50]); },
  hedgehog: g => { g.beginPath(); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = i % 2 ? 36 : 50; g.lineTo(Math.cos(a) * q, Math.sin(a) * q - 2); } g.closePath(); g.fillStyle = "#7a5238"; g.fill(); shape(g, "#f2cfa0", oval(0, 10, 27, 24)); disc(g, 0, 20, 6, INK); },
  snail: g => { shape(g, "#ffb0c0", g => { g.moveTo(-46, 40); g.lineTo(44, 40); g.quadraticCurveTo(30, 18, -10, 20); g.lineTo(-20, -10); g.lineTo(-46, -6); g.closePath(); }); shape(g, "#5cc88a", oval(14, 4, 32, 32)); ring(g, 14, 4, 18, "#2a7a50", 6); disc(g, 14, 4, 6, "#2a7a50"); },
  frog: g => { for (const x of [-20, 20]) shape(g, "#5cd05a", oval(x, -22, 15, 15)); shape(g, "#5cd05a", oval(0, 8, 44, 32)); pen(g, INK, 4, [-24, 16], [0, 24], [24, 16]); },
  cat: g => { shape(g, "#ff9a48", poly([-36, -8], [-34, -48], [-8, -28])); shape(g, "#ff9a48", poly([36, -8], [34, -48], [8, -28])); shape(g, "#ff9a48", oval(0, 6, 40, 34)); shape(g, "#ffe8cc", oval(0, 20, 18, 11), null); disc(g, 0, 14, 4.5, INK); for (const q of [-1, 1]) pen(g, "#fff", 2.5, [q * 20, 18], [q * 46, 14]); },
  rooster: g => { for (const x of [-12, 0, 12]) shape(g, "#ff4a4a", oval(x, -36, 9, 12)); shape(g, "#fff6ea", oval(0, 2, 34, 36)); shape(g, "#ffb63c", poly([-9, 6], [9, 6], [0, 24])); shape(g, "#ff4a4a", oval(0, 32, 8, 10)); },
};
const EYE = { snail: [-32, -14, 22], frog: [0, -22, 58], spider: [0, -2, 30], bear: [0, -6, 36] };
function helper(g, id, x, y, r, { shut = false, hop = 0 } = {}) { const [ex, ey, er] = EYE[id] ?? [0, -6, 32]; g.save(); g.translate(x, y - hop); g.scale(r / 54, r / 54); FACES[id](g); eyes(g, ex, ey, er, 0, .4, { shut }); g.restore(); }

// The ground, painted once for each field and kept.
const GROUND = [["#33213a", "#1c1226", "#7a4f38"], ["#3b2420", "#1d1016", "#8a5a34"], ["#2a2b45", "#121428", "#5a628e"], ["#3a1f35", "#1a0c1c", "#a04a6a"], ["#1f3438", "#0b1a1f", "#3f8a80"], ["#41241a", "#1e0c0a", "#c8622c"], ["#25204a", "#0d0a22", "#7a62d8"], ["#3a2c12", "#171006", "#d8a83c"], ["#3a1420", "#150408", "#ff5a4a"], ["#1a2430", "#05080e", "#9fd8ff"]], sheets = new Map();
function ground(n) {
  let c = sheets.get(n); if (c) return c; c = document.createElement("canvas"); c.width = 800; c.height = 920; const g = c.getContext("2d"), [a, b, d] = GROUND[n === STAGES ? 9 : n - 1]; g.scale(2, 2);
  const f = g.createLinearGradient(0, 0, 0, 460); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, 400, 460);
  const r = q => { const v = Math.sin(q * 127.1 + n * 31.7) * 43758.5; return v - Math.floor(v); };
  for (let k = 0; k < 5; k++) { const y = 40 + k * 92; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 400; x += 20) g.lineTo(x, y + Math.sin(x * .02 + k * 2 + n) * 9 + Math.sin(x * .05 + k) * 4); g.lineTo(400, y + 34); g.lineTo(0, y + 34); g.closePath(); g.globalAlpha = .1; g.fillStyle = k % 2 ? "#000" : d; g.fill(); }
  for (let k = 0; k < 90; k++) { const x = r(k) * 400, y = 14 + r(k + 100) * 440, q = 1.5 + r(k + 200) * 5; g.globalAlpha = .12 + r(k + 300) * .2; g.beginPath(); g.ellipse(x, y, q * 1.5, q, r(k) * 3, 0, TAU); g.fillStyle = k % 3 ? d : "#000"; g.fill(); }
  // Bones, crystals and lost spoons.
  for (let k = 0; k < 7; k++) { const x = 235 + r(k + 40) * 150, y = 70 + k * 56, t = r(k + 7) * 3; g.save(); g.translate(x, y); g.rotate(t); g.globalAlpha = .3; if (k % 2) { g.strokeStyle = "#e8dcc8"; g.lineWidth = 4; g.lineCap = "round"; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.stroke(); for (const q of [-1, 1]) { disc(g, q * 10, -3, 3.4, "#e8dcc8"); disc(g, q * 10, 3, 3.4, "#e8dcc8"); } } else { g.fillStyle = d; g.beginPath(); g.moveTo(-6, 8); g.lineTo(-4, -8); g.lineTo(2, -13); g.lineTo(7, 8); g.closePath(); g.fill(); } g.restore(); }
  sheets.set(n, c); return c;
}
let heaven = null;
function sky(g, s) {
  if (!heaven) {
    heaven = document.createElement("canvas"); heaven.width = 800; heaven.height = 640; const c = heaven.getContext("2d"), f = c.createLinearGradient(0, 0, 0, 640); f.addColorStop(0, "#080c26"); f.addColorStop(.6, "#1a2358"); f.addColorStop(1, "#3b3f86"); c.fillStyle = f; c.fillRect(0, 0, 800, 640); c.scale(2, 2);
    for (let k = 0; k < 70; k++) { const v = Math.sin(k * 91.7) * 4375.5, u = Math.sin(k * 47.3) * 9137.1; c.globalAlpha = .3 + (k % 5) * .13; disc(c, (v - Math.floor(v)) * 400, (u - Math.floor(u)) * 210, k % 9 ? .9 : 1.7, "#fff"); }
    c.globalAlpha = 1; glow(c, 346, 158, 70, "#c8d0ff", .5); disc(c, 346, 158, 17, "#fff4d8"); disc(c, 353, 153, 15, "#1a2358");
    for (const [y, col, k] of [[262, "#1c2656", .021], [280, "#152048", .034]]) { c.beginPath(); c.moveTo(0, 320); for (let x = 0; x <= 400; x += 10) c.lineTo(x, y + Math.sin(x * k + y) * 14 + Math.sin(x * k * 2.3) * 6); c.lineTo(400, 320); c.closePath(); c.fillStyle = col; c.fill(); }
  }
  g.fillStyle = "#080c26"; g.fillRect(-260, -260, 920, 262); g.drawImage(heaven, -4, 0, 408, 320);
}
// Where everybody stands: the newest and biggest at the back, the gardener ever smaller in front.
// Heavier things really are bigger: a moon stands twice as tall as a radish.
const tall = tier => 28 + tier * 1.7;
function stand(line) {
  const list = [], n = line.length; let x = HOLE + 26, was = 0;
  for (let i = 0; i <= n; i++) { const r = Math.max(i ? 8 : 7, (i ? tall(line[i - 1]) : 25) * Math.pow(.73, n - i)); x += i ? (was + r) * .84 : r * .5; was = r; list.push({ x, r }); }
  return list;
}
const ease = t => 1 - (1 - t) * (1 - t) * (1 - t), clock = s => s.t + s.since;
function crowd(g, s) {
  const n = s.line.length, now = clock(s), age = now - s.popAt, k = n ? ease(clamp(age / .42, 0, 1)) : 1, to = stand(s.line), from = stand(s.line.slice(0, -1)), P = s.over && !s.won ? 0 : s.P;
  const shake = P * Math.sin(s.real * 60) * .012 * (1 + s.strain * 3), at = [];
  for (let i = n; i >= 0; i--) {
    const a = from[i] ?? { x: 430, r: to[i].r }, x = mix(a.x, to[i].x, k), r = mix(a.r, to[i].r, k), late = age - i * .025;
    // When it comes free they all go over on their backs, and scramble up again.
    const fell = n && late > 0 && late < .62 ? Math.sin(clamp(late / .62, 0, 1) * Math.PI) * 1.15 : 0, turn = P * .42 + shake + fell, slip = P * 5 + fell * r * .5; at[i] = { x: x + slip, r };
    if (!i) { gardener(g, x + slip, SOIL + 2, r, turn, P > .75 || s.strain > .6); continue; }
    if (i === n && age < .42) continue;
    const hop = fell * r * .3; legs(g, x + slip, SOIL + 2 - hop, r, s.real, false); thing(g, s.line[i - 1], x + slip, SOIL + 2 - r * 1.2 - hop, r, { turn, look: [-1, .3], shut: P > .8 || fell > .3, squash: P * .06 });
  }
  // Hands on the one in front.
  for (let i = 1; i <= n; i++) if (i < n || age > .42) line(g, [{ x: at[i].x - at[i].r * .5, y: SOIL - at[i].r * 1.0 }, { x: at[i - 1].x + at[i - 1].r * .4, y: SOIL - at[i - 1].r * (i > 1 ? 1 : .9) }], INK, Math.max(2, at[i].r * .13));
  return at[0];
}
// A line that was kept runs off cheering. One that was lost goes back down the hole.
function parting(g, s) {
  const e = s.gone; if (!e) return; const age = clock(s) - e.at; if (age > 1.3) return; const spots = stand(e.line);
  e.line.forEach((tier, j) => {
    const p = spots[j + 1], r = p.r, t = Math.max(0, age - (e.kept ? (e.line.length - j) * .03 : j * .05));
    if (e.kept) { const x = p.x + t * t * 520 + t * 60; if (x < 470) { const hop = Math.abs(Math.sin(t * 13 + j)) * r * .7; legs(g, x, SOIL + 2 - hop, r, s.real, true); thing(g, tier, x, SOIL + 2 - r * 1.2 - hop, r, { turn: .15, look: [1, 0] }); } return; }
    const u = clamp(t / .5, 0, 1), x = mix(p.x, HOLE, u * u), fall = u >= 1 ? (t - .5) * (t - .5) * 2400 : -Math.sin(u * Math.PI) * 34; if (fall < 240) thing(g, tier, x, SOIL - r + fall, r * (1 - clamp((t - .5) * 2, 0, .6)), { turn: -t * 9, look: [0, 1] });
  });
}
const HOT = ["#7ff0c8", "#c8f59a", "#ffe070", "#ff9a40", "#ff4a38"], heatOf = v => HOT[Math.min(4, Math.floor(clamp(v, 0, .999) * 5))];
// The root, as many threads as it has left, twisted round each other.
function cord(g, x0, y0, x1, y1, n, color, wide, wob = 0) {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 9));
  for (let k = 0; k < n; k++) { g.beginPath(); for (let i = 0; i <= steps; i++) { const u = i / steps, y = mix(y0, y1, u), a = y * .11 + k * TAU / n, q = n > 1 ? Math.sin(a) * wide * .62 : 0; g[i ? "lineTo" : "moveTo"](mix(x0, x1, u) + q + Math.sin(u * Math.PI) * wob, y); } g.strokeStyle = "#0c0a18"; g.lineWidth = wide + 3; g.lineCap = "round"; g.stroke(); g.strokeStyle = color; g.lineWidth = wide; g.stroke(); }
}
function bands(g, s) {
  const T = s.thing, V = speedOf(s), at = s.v / V;
  for (const f of T.list) {
    const y = SOIL + f.q; if (s.law === "dark" && T.d - f.q > 62 && !f.gone) continue;
    if (f.kind === "clay") { g.globalAlpha = .55; g.fillStyle = "#b8623c"; g.fillRect(-20, y - BAND, 440, BAND * 2); g.globalAlpha = .5; for (let x = 72; x < 400; x += 26) line(g, [{ x, y: y - 10 }, { x: x + 9, y: y - 5 }, { x: x + 18, y: y - 10 }], "#ffb48a", 3); g.globalAlpha = 1; }
    if (f.kind === "nest" && !f.gone) {
      // It says beforehand whether this speed would wake it.
      const near = T.d - f.q < 90 && T.d > f.q - BAND, wake = near && at > QUIET, c = wake ? "#ff5a38" : "#ffb83c", x = HOLE + 84, j = wake || f.mad ? Math.sin(s.real * 70) * 2.5 : 0;
      g.globalAlpha = wake ? .34 : .16; g.fillStyle = c; g.fillRect(HOLE - 74, y - BAND, 148, BAND * 2); g.globalAlpha = 1; glow(g, x, y, 54, c, wake ? .7 : .3);
      for (let k = -2; k <= 2; k++) shape(g, k % 2 ? "#f0b04a" : "#d88a2c", oval(x + j, y + k * 10, 25 - Math.abs(k) * 5, 7), INK, 2.5); disc(g, x + j, y + 5, 6, INK);
      for (let k = 0; k < (wake ? 7 : 3); k++) { const a = s.real * (wake ? 9 : 2.4) + k * 2.1, q = 30 + k % 3 * 8, wx = x + Math.cos(a) * q, wy = y + Math.sin(a * 1.3) * q * .6; g.globalAlpha = .6; disc(g, wx - 1, wy - 4, 3.5, "#fff"); g.globalAlpha = 1; disc(g, wx, wy, 3.4, "#ffd428"); disc(g, wx + 1, wy, 1.6, INK); }
    }
    if (f.kind === "stone") {
      const h = f.thick ? 26 : 15, near = T.d - f.q < 80 && T.d >= f.q - 1, will = near && at >= needOf(s, f), top = y - h;
      for (const [a, b] of f.gone ? [[-20, HOLE - 66], [HOLE + 66, 420]] : [[-20, 420]]) { g.fillStyle = will ? "#ffe9a0" : f.thick ? "#7a86a8" : "#93a0bd"; g.fillRect(a, top, b - a, h); g.fillStyle = "#ffffff40"; g.fillRect(a, top, b - a, 3); g.fillStyle = "#00000050"; g.fillRect(a, y - 4, b - a, 4); }
      for (let x = 12; x < 400; x += 47) if (!f.gone || Math.abs(x - HOLE) > 70) line(g, [{ x: x + f.q % 9, y: top }, { x: x + 6 + f.q % 9, y: y }], "#3a425c", 2);
      if (!f.gone && (f.crack > .02 || will)) for (const a of [-1, 1]) line(g, [{ x: HOLE, y }, { x: HOLE + a * (10 + f.crack * 26), y: y - h * .4 }, { x: HOLE + a * (16 + f.crack * 46), y: top }], "#1a1426", 3);
      if (will) glow(g, HOLE, y, 90, "#ffd45e", .55);
    }
  }
}
// What is coming up is caked in earth, and the earth falls off as it rises.
function clod(g, s) {
  const T = s.thing, j = s.stuck || s.loose < 1 ? Math.sin(s.real * 75) * s.P * (1.6 + s.loose * 3) : Math.sin(s.real * 40) * s.P * .8, y = SOIL + T.d + T.R, x = HOLE + j, late = s.slack > 0 && s.t - s.popAt < .5 ? ease(clamp((s.t - s.popAt) / .45, 0, 1)) : 1, r = T.R * (.4 + .6 * late), left = clamp(T.d / T.deep * 1.15 - .12, 0, 1);
  glow(g, x, y, r * 1.9, T.huge ? "#ffb060" : "#8fb8ff", T.huge ? .4 : .24);
  if (T.end) { g.save(); g.translate(x, y); g.scale(1, -1); gardener(g, 0, -r, r * .8, [Math.sin(s.real * 3) * .06, -.5, .6 + Math.sin(s.real * 50) * .05][heave(T)], heave(T) > 0, "#4ab0ff"); g.restore(); } else thing(g, T.tier, x, y, r, { turn: Math.sin(s.real * 2) * .05, shut: T.d > 60 && s.v < 40, look: [0, -1], squash: clamp(-s.v / 1600, -.12, .1) });
  const [a, , c] = GROUND[s.stage === STAGES ? 9 : s.stage - 1];
  for (let k = 0; k < 26; k++) { if (k / 26 > left * (T.end ? .5 : 1)) continue; const q = k * 2.39996, d = r * .98 * Math.sqrt((k * 7 % 26 + .5) / 26), b = r * (.27 + (k * 5 % 7) * .02); disc(g, x + Math.cos(q) * d, y + Math.sin(q) * d, b, k % 3 ? a : c + ""); }
  if (left > .35 && T.k > 1) text(g, "?", x, y + 2, r * .8, "#ffffffc0", "center", 900);
}
function stalker(g, s) {
  if (s.thing.end) return; const T = s.thing, y = SOIL + T.d + T.R * 2 + s.gap, close = clamp(1 - s.gap / 90, 0, 1), away = s.t < s.shoo, blink = Math.sin(s.real * 1.7) > .97 || away, x = HOLE + Math.sin(s.real * 1.3) * 8 * (1 - close), r = 13 + close * 7; if (y > 790) return;
  glow(g, x, y + 8, 70 + close * 50, close > .5 ? "#ff5a30" : "#c8ff5a", .25 + close * .5);
  g.beginPath(); g.moveTo(x - 60, 780); g.quadraticCurveTo(x - 58, y - 26, x, y - 28); g.quadraticCurveTo(x + 58, y - 26, x + 60, 780); g.closePath(); g.fillStyle = "#05030a"; g.fill();
  for (const q of [-1, 1]) { g.save(); g.translate(x + q * 21, y); g.rotate(q * -.25); if (blink) line(g, [{ x: -r, y: 0 }, { x: r, y: 0 }], "#d8ff70", 3); else { g.beginPath(); g.ellipse(0, 0, r, r * .72, 0, 0, TAU); g.fillStyle = close > .5 ? "#ffd040" : "#d8ff70"; g.fill(); g.beginPath(); g.ellipse(0, -2 - close * 2, 3.4, r * .6, 0, 0, TAU); g.fillStyle = INK; g.fill(); } g.restore(); }
  if (close > .3) for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * 11 - 5, y + 20); g.lineTo(x + k * 11, y + 20 + 13 * close); g.lineTo(x + k * 11 + 5, y + 20); g.closePath(); g.fillStyle = "#fff"; g.fill(); }
}
function burrows(g, s) {
  s.crew.forEach((id, i) => { const y = 354 + i * 62, f = clamp(1 - (s.t - (s.fired[id] ?? -9)) / .7, 0, 1); glow(g, 36, y, 46 + f * 30, CREW[id].tint, .16 + f * .7); disc(g, 36, y, 27, "#0b0714"); ring(g, 36, y, 27, CREW[id].tint + (f ? "" : "90"), 2 + f * 3); helper(g, id, 36, y + 2, 20 + f * 5, { shut: !f, hop: Math.sin(f * Math.PI) * 9 }); });
}
function board(g, s) {
  const pot = s.pot, now = clock(s), up = clamp((now - s.popAt) / .4, 0, 1), show = pot > s.shown && up < 1 ? mix(s.shown, pot, ease(up)) : pot;
  // The goal is a cart to fill: what is in it, and in pale what this line would add.
  if (s.goal) {
    const got = clamp(s.got / s.goal, 0, 1), will = clamp((s.got + pot) / s.goal, 0, 1), full = will >= 1, beat = .5 + .5 * Math.sin(s.real * 8);
    box(g, 22, 100, 356, 13, 6.5, "#00000070"); if (will > .01) { g.globalAlpha = full ? .6 + .4 * beat : .45; box(g, 22, 100, Math.max(13, 356 * will), 13, 6.5, full ? "#fff0a0" : "#ffd45e"); g.globalAlpha = 1; } if (got > .01) box(g, 22, 100, Math.max(13, 356 * got), 13, 6.5, "#7be36a");
    if (full) { let n = rootsFor(s.got + pot, s.goal), next = s.goal; for (let k = 0; k <= n; k++) next *= MORE; const u = clamp((s.got + pot - next / MORE) / (next - next / MORE), 0, 1); box(g, 22, 100, Math.max(13, 356 * u), 13, 6.5, "#ff8fb0"); text(g, "+" + (n + 1) + (n ? " roots at " : " root at ") + fmt(next), 378, 126, 14, "#ffc0d0", "right", 800); } else text(g, fmt(s.goal) + " kg", 378, 126, 14, "#ffffffc0", "right", 800);
  } else { const h = heave(s.thing); text(g, s.thing.end ? ["PULL!", "EASE OFF...", "HE PULLS BACK!"][h] : "Somebody has hold of the other end", 200, 110, s.thing.end ? 22 : 16, ["#cfe8ff", "#ffd060", "#ff8a70"][h], "center", 900); }
  if (s.law) text(g, LAWS[s.law].line, 22, 126, 13, "#ffc8a8", "left", 750);
  if (show > 0) { const w = 1 + .28 * Math.sin(clamp((now - s.popAt) / .3, 0, 1) * Math.PI), size = Math.min(62, 34 + s.line.length * 5); g.save(); g.translate(200, 166); g.scale(w, w); text(g, fmt(show), 2, 3, size, "#0008", "center", 900); text(g, fmt(show), 0, 0, size, s.threads === 1 ? "#ffb0a0" : "#fff6d0", "center", 900); g.restore(); }
  const b = s.big, age = b ? now - b.at : 9;
  if (age < 1.05) { const p = age < .1 ? .6 + age * 5 : age < .18 ? 1.1 - (age - .1) : 1; g.save(); g.globalAlpha = age > .8 ? (1.05 - age) / .25 : 1; g.translate(200, show > 0 ? 212 : 176); g.scale(p, p); g.font = "900 " + b.size + "px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = "#0c0820e0"; const wide = g.measureText(b.str).width; if (wide > 370) g.scale(370 / wide, 370 / wide); g.strokeText(b.str, 0, 0); g.fillStyle = b.color; g.fillText(b.str, 0, 0); g.restore(); }
}
function button(g, s) {
  if (!s.pot || !s.goal || s.done || s.over) return; const full = s.got + s.pot >= s.goal, beat = .5 + .5 * Math.sin(s.real * 8), { x, y, w, h } = KEEP, on = s.onKeep ? .94 : full ? 1 + beat * .03 : 1;
  g.save(); g.translate(x + w / 2, y + h / 2); g.scale(on, on); if (full) glow(g, 0, 0, 110, "#ffd45e", .3 + .3 * beat); box(g, -w / 2, -h / 2, w, h, 22, full ? "#ffd45e" : "#27405a"); g.strokeStyle = full ? "#fff6c8" : "#8fc4e8"; g.lineWidth = 2.5; g.stroke();
  text(g, "KEEP", 0, -9, 26, full ? "#3a2408" : "#fff", "center", 900); text(g, full ? "fills it!" : fmt(s.pot), 0, 17, 15, full ? "#3a2408" : "#bfe0f4", "center", 800); g.restore();
}
function lesson(g, s) {
  if (s.stage > 2 || s.over || s.done) return; const T = s.thing, f = T.list.find(q => !q.gone && q.q <= T.d + 2 && q.kind !== "clay"), say = (str, c) => { box(g, 78, 340, 306, 34, 17, "#0b0714c0"); text(g, str, 231, 357, 16, c); };
  if (s.strain > .5) say("Red: ease off, or a thread goes", "#ff9a80");
  else if (T.k === 0 && s.stage === 1 && !s.line.length && !s.touch) { const u = s.real * .8 % 1, y = 520 + ease(clamp(u * 1.5, 0, 1)) * 120; g.globalAlpha = 1 - clamp(u * 4 - 3, 0, 1); line(g, [{ x: 262, y: 520 }, { x: 262, y }], "#ffffff70", 8); disc(g, 262, 520, 7, "#ffffff90"); disc(g, 262, y, 24, "#ffffffd0"); g.globalAlpha = 1; text(g, "PULL", 262, 484, 30, "#fff", "center", 900); }
  else if (s.stage === 1 && s.got + s.pot >= s.goal && s.pot) say("KEEP them, or pull once more", "#ffe68a");
  else if (f?.kind === "stone" && s.stuck) say("Ease off, then take a run at it", "#ffe9a0");
  else if (f?.kind === "stone") say("Stone: hit it fast", "#dfe8ff");
  else if (f?.kind === "nest") say("Wasps: go past slowly", "#ffc85a");
}
function paint(g, s, input) {
  const T = s.thing, color = heatOf(s.strain), n = s.ask ? 0 : 1; sky(g, s);
  const front = crowd(g, s); parting(g, s);
  g.drawImage(ground(s.stage), -20, SOIL, 440, 480);
  // The hole it has made on the way up, and the bands across it.
  g.globalAlpha = .5; g.fillStyle = "#05030a"; g.beginPath(); g.roundRect(HOLE - T.R * .95, SOIL + T.d + T.R, T.R * 1.9, 480, T.R * .8); g.fill(); g.globalAlpha = 1;
  bands(g, s); stalker(g, s);
  // The lawn swells before it bursts.
  const swell = clamp(1 - T.d / 46, 0, 1) * (s.slack > 0 ? 0 : 1);
  if (n) {
    const y = SOIL + T.d + 6, wob = s.slack > 0 ? Math.sin(s.real * 30) * 10 * s.slack : Math.sin(s.real * 90) * s.strain * 3, one = s.threads === 1;
    if (s.strain > .3) glow(g, HOLE, (SOIL + y) / 2, 40 + (y - SOIL) * .6, color, s.strain * .8);
    cord(g, HOLE, SOIL + T.d + T.R * 1.6, HOLE, 800, 1, "#3f8a80", 6);
    cord(g, HOLE, SOIL - 4, HOLE, y, s.threads, one && Math.sin(s.real * 14) > 0 ? "#fff" : color, one ? 4 : 5.5, wob);
    // From the ground to his hands.
    const hx = front.x - front.r * .55 , hy = SOIL - front.r * 1.15; line(g, [{ x: HOLE, y: SOIL }, { x: mix(HOLE, hx, .35), y: mix(SOIL, hy, .75) }, { x: hx, y: hy }], "#0c0a18", 9); line(g, [{ x: HOLE, y: SOIL }, { x: mix(HOLE, hx, .35), y: mix(SOIL, hy, .75) }, { x: hx, y: hy }], color, 5.5);
    if (s.strain > .35) for (let k = 0; k < 6; k++) { const u = (k + .5) / 6, yy = mix(SOIL, y, u), q = Math.sin(s.real * 50 + k * 3) * 10 * s.strain; line(g, [{ x: HOLE + (k % 2 ? 6 : -6), y: yy }, { x: HOLE + (k % 2 ? 1 : -1) * (12 + q), y: yy - 7 }], "#fff", 1.6); }
  }
  clod(g, s);
  g.fillStyle = "#2f8a52"; g.beginPath(); g.moveTo(-20, SOIL + 7); g.lineTo(-20, SOIL - 1); g.lineTo(HOLE - 80, SOIL - 1); g.quadraticCurveTo(HOLE, SOIL - 1 - swell * 46, HOLE + 80, SOIL - 1); g.lineTo(420, SOIL - 1); g.lineTo(420, SOIL + 7); g.quadraticCurveTo(HOLE + 80, SOIL + 7, HOLE + 70, SOIL + 7); g.quadraticCurveTo(HOLE, SOIL + 7 - swell * 40, HOLE - 70, SOIL + 7); g.closePath(); g.fill();
  g.beginPath(); for (let x = 2; x < 400; x += 7) { const lift = swell * 23 * Math.max(0, Math.cos((x - HOLE) / 80 * 1.57)) * (Math.abs(x - HOLE) < 80 ? 1 : 0); g.moveTo(x, SOIL - lift); g.lineTo(x + Math.sin(x + s.real * 1.4) * 2.4, SOIL - 6 - x % 5 - lift); } g.strokeStyle = "#58c878"; g.lineWidth = 2; g.stroke();
  burrows(g, s);
  // What has just come up flies over everybody and lands at the back, huge for a moment.
  const age = clock(s) - s.popAt;
  if (s.line.length && age < .42 && !s.done) { const u = age / .42, to = stand(s.line).at(-1), R = tall(s.line.at(-1)) + 12, x = mix(HOLE, to.x, u * u * (3 - 2 * u)), y = mix(SOIL - 10, SOIL - to.r * 1.2, u) - Math.sin(u * Math.PI) * 118, r = mix(R * 1.25, to.r, u * u); glow(g, x, y, r * 2, "#fff2c0", .5 * (1 - u)); if (s.won) gardener(g, x, y + r, r, u * TAU, false, "#4ab0ff"); else thing(g, s.line.at(-1), x, y, r, { turn: (1 - u) * -3, look: [0, -1] }); }
  if (s.ask) return;
  board(g, s); button(g, s); lesson(g, s);
  if (heave(T) && !s.slack) text(g, heave(T) === 2 ? "They pull! Give a little" : "Here it comes...", 231, 700, 19, heave(T) === 2 ? "#ff9a80" : "#ffe68a", "center", 900);
  if (s.touch && input) { line(g, [{ x: s.ax, y: s.ay }, { x: input.x, y: input.y }], color + "90", 5); disc(g, s.ax, s.ay, 6, "#ffffff70"); ring(g, input.x, input.y, 26 + s.strain * 8, color, 4); }
}
