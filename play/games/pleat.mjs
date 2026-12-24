// The pond is a sheet of paper. Take hold of it anywhere and put that spot somewhere else: it
// folds along the line half way between, and whatever was lifted lands mirrored on the far side
// and stays there. What touches, meets. Then the world takes one beat: the wasps fly the way
// their arrows said, and what was due arrives. Then it is still until you fold again.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, random, tenth } from "../kit/run.mjs";
import { deal, offer } from "../kit/journey.mjs";
import { box, disc, glow, line, ring, text, eyes } from "../kit/ink.mjs";

export const L = 10, R = 390, T = 140, B = 750;
const SHORT = 30, FLAP = .26, BEAT = .34, LEAP = 1.3, MID = (T + B) / 2;
export const REACH = { meal: 30, sting: 28, pair: 30, frogs: 28, stone: 34, big: 12, leap: 74 };
export const CARP = 5;
// How many links of a chain the preview shows. The rest is for the pond to tell.
export const PEEK = 3;
// What a firefly is worth on the last fold, once it has swollen.
export const SWELL = 6;
export const STAGES = [
  { goal: 140, folds: 7, lights: 7, wasps: 0, most: 0, every: 0 },
  { goal: 100, folds: 11, lights: 9, wasps: 1, most: 2, every: 4 },
  { goal: 240, folds: 11, lights: 10, wasps: 1, most: 2, every: 4 },
  { goal: 350, folds: 11, lights: 10, wasps: 2, most: 3, every: 3 },
  { goal: 420, folds: 11, lights: 11, wasps: 2, most: 4, every: 3 },
  { goal: 530, folds: 12, lights: 11, wasps: 2, most: 4, every: 3 },
  { goal: 610, folds: 12, lights: 12, wasps: 3, most: 6, every: 2 },
  { goal: 530, folds: 13, lights: 11, wasps: 1, most: 4, every: 3 },
];
// Each pond between the second and the last has its own night, shuffled every run and told before
// the draft, so no piece is right everywhere. `ease` scales the goal to what the night allows.
export const LAWS = {
  heron: { name: "The heron", line: "Every second fold it takes all in the marked ring.", ease: 1 },
  stiff: { name: "Stiff paper", line: "Only the smaller part of the sheet will lift.", ease: .8 },
  murk: { name: "Murky night", line: "A lone firefly gives no light, but keeps the count going.", ease: .7 },
  glare: { name: "Bright moon", line: "Fireflies will not join tonight.", ease: .8 },
  lean: { name: "Dry week", line: "One frog fewer on this pond.", ease: .7 },
  swarm: { name: "Wasp nest", line: "Many wasps, and more on the way.", ease: .8 },
  queen: { name: "The wasp queen", line: "Fold her off the paper into the water. Twice.", ease: 1 },
};
const NIGHTS = ["heron", "stiff", "murk", "glare", "lean", "swarm"];
export function nights(r) {
  const left = [...NIGHTS], out = ["", ""];
  while (out.length < 7) out.push(left.splice(r.int(left.length), 1)[0]);
  return [...out, "queen"];
}
export const PIECES = [
  { id: "lantern", name: "Lantern", line: "Joined fireflies pay half as much again.", tint: "#ffd75e" },
  { id: "chorus", name: "Chorus", line: "Every fold starts its count at 2, not 1.", tint: "#ff8fb0" },
  { id: "stones", name: "Stones", line: "Two stones on each pond. A wasp crushed on one counts as a catch of 4.", tint: "#b9c3d8" },
  { id: "hot", name: "Burning crease", line: "Wasps the crease runs through burn, and count as catches of 3.", tint: "#ff8a4a" },
  { id: "trout", name: "Trout", line: "A wasp you drop in the water counts as a catch of 3.", tint: "#7fd8ff" },
  { id: "still", name: "Held breath", line: "After a fold with no catch, the next catch pays double. The gathering breaks it.", tint: "#c9b6ff" },
  { id: "carp", name: "The carp", line: "The carp wakes for 4 catches, not 5.", tint: "#ff9a55" },
  { id: "nest", name: "Nest", line: "An extra firefly every second fold. Wasps come sooner.", tint: "#d8ff5c" },
  { id: "spawn", name: "Fourth frog", line: "A fourth frog on every pond. Lone fireflies pay double.", tint: "#6fe05c" },
  { id: "hop", name: "Long legs", line: "Frogs leap half as far again from firefly to firefly.", tint: "#9dff9a" },
  { id: "dew", name: "Dew", line: "A firefly left 3 folds grows by one.", tint: "#9ff5e8" },
  { id: "glutton", name: "Glutton", line: "A frog that eats three grows huge: it eats wasps.", tint: "#b4e04a" },
];
const SLOTS = 3;
export const LADDER = [
  "Wasps fly much further each beat.",
  "A firefly left alone for five folds goes out.",
  "Dawn comes one fold sooner.",
  "The heron hunts every pond.",
  "A stung frog misses the next pond too.",
  "Paper remembers: no fold may run the same way as the last.",
];

/* The rules of one fold. Pure: a board and a crease in, the next board and what happened out.
   The game, the preview under the thumb and every simulated player call this one. */

export function crease(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  return { mx: (ax + bx) / 2, my: (ay + by) / 2, nx: dx / len, ny: dy / len, len };
}
export const side = (c, p) => (p.x - c.mx) * c.nx + (p.y - c.my) * c.ny;
export function over(c, p, turn = 1) { const d = side(c, p), k = (1 - Math.cos(turn * Math.PI)) * d; return { x: p.x - k * c.nx, y: p.y - k * c.ny }; }
const SHEET = [{ x: L, y: T }, { x: R, y: T }, { x: R, y: B }, { x: L, y: B }];
export function cut(c, keep) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const a = SHEET[i], b = SHEET[(i + 1) % 4], da = side(c, a) * keep, db = side(c, b) * keep;
    if (da >= 0) out.push({ x: a.x, y: a.y });
    if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
const area = pts => Math.abs(pts.reduce((t, p, i) => { const q = pts[(i + 1) % pts.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2;

// Why this crease cannot be made, or nothing.
export function refused(b, c) {
  if (b.law === "stiff" && area(cut(c, -1)) > area(cut(c, 1)) * 1.04) return "Too stiff: lift the smaller part";
  if (b.lv > 5 && b.last && Math.abs(c.nx * b.last.ny - c.ny * b.last.nx) < .26) return "The paper remembers that fold";
  return "";
}
const has = (b, id) => b.pieces.includes(id);
// A firefly is worth ten on the first pond, twenty on the second, and so on: the nights get richer.
export const worthOf = (b, n) => (has(b, "lantern") && n > 1 ? Math.floor(n * n * 1.5) : n * n) * b.rich;
const near = (a, p, r) => { const dx = a.x - p.x, dy = a.y - p.y; return dx * dx + dy * dy <= r * r; };
const mealReach = (b, f) => REACH.meal + (f.n > 1 ? REACH.big : 0);
const stingReach = f => REACH.sting + (f.n > 1 ? REACH.big : 0);
export const waspStep = b => b.lv > 0 ? 104 : 80;

// Everything that is touching, meets. `by` says what brought them together.
function touch(b, out) {
  const th = b.th, gone = x => x.gone = true, live = k => th.filter(q => q.k === k && !q.gone);
  for (const st of live("stone")) for (const q of th) if (!q.gone && (q.k === "wasp" || q.k === "light") && near(st, q, REACH.stone)) { gone(q); out.ev.push({ kind: "crush", what: q.k, x: st.x, y: st.y }); if (q.k === "wasp") { out.kills++; out.meals.push({ x: st.x, y: st.y, v: 4 * b.rich, wasp: true }); } }
  const wasps = live("wasp");
  for (let i = 0; i < wasps.length; i++) for (let j = i + 1; j < wasps.length; j++) { const a = wasps[i], c = wasps[j]; if (a.gone || c.gone || !near(a, c, REACH.pair)) continue; gone(a); gone(c); out.kills += 2; out.ev.push({ kind: "fight", x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }); }
  for (const f of live("frog")) for (const q of th) {
    if (f.gone || q.gone || (q.k !== "wasp" && q.k !== "queen") || !near(f, q, stingReach(f))) continue;
    if (f.n > 1 && q.k === "wasp") { gone(q); out.kills++; out.meals.push({ x: f.x, y: f.y, v: 3 * b.rich, wasp: true }); }
    else { gone(f); out.stung++; out.ev.push({ kind: "sting", x: f.x, y: f.y }); }
  }
  const frogs = live("frog");
  for (let i = 0; i < frogs.length; i++) for (let j = i + 1; j < frogs.length; j++) { const a = frogs[i], c = frogs[j]; if (a.gone || c.gone || !near(a, c, REACH.frogs)) continue; gone(c); a.n = Math.min(3, a.n + c.n); out.ev.push({ kind: "bull", x: a.x, y: a.y }); }
  const lights = live("light");
  for (let i = 0; i < lights.length; i++) for (let j = i + 1; j < lights.length; j++) { const a = lights[i], c = lights[j]; if (b.law === "glare" || a.gone || c.gone || !near(a, c, REACH.pair)) continue; gone(c); a.n = Math.min(9, a.n + c.n); a.age = 0; out.ev.push({ kind: "join", x: a.x, y: a.y, n: a.n }); }
  // Catching. Then each frog that caught leaps on to the nearest firefly in reach, and again,
  // until there is none: one good catch can run across the whole pond.
  const eat = (f, q, from) => {
    q.gone = true; f.fed = (f.fed || 0) + 1;
    if (b.law === "murk" && q.n < 2 && !q.swell) out.dim++;
    const dim = b.law === "murk" && q.n < 2 && !q.swell, v = dim ? 0 : (worthOf(b, q.n) + (has(b, "spawn") && q.n === 1 ? b.rich : 0)) * (q.swell ? SWELL : 1);
    out.meals.push({ x: f.x, y: f.y, fx: q.x, fy: q.y, v, n: q.n, by: f.id, from });
    if (has(b, "glutton") && f.fed >= 3 && f.n < 2) { f.n = 2; out.ev.push({ kind: "bull", x: f.x, y: f.y }); }
  };
  const ate = [];
  for (const q of live("light")) {
    let by = null, d = 0; for (const f of th) if (f.k === "frog" && !f.gone && near(f, q, mealReach(b, f))) { const e = Math.hypot(f.x - q.x, f.y - q.y); if (!by || e < d) { by = f; d = e; } }
    if (!by) continue; eat(by, q, null); if (!ate.includes(by)) ate.push(by);
  }
  const span = REACH.leap * (has(b, "hop") ? 1.5 : 1);
  for (const f of ate) while (!f.gone) {
    let next = null, d = span; for (const q of th) if (q.k === "light" && !q.gone) { const e = Math.hypot(f.x - q.x, f.y - q.y); if (e < d) { d = e; next = q; } }
    if (!next) break;
    const from = { x: f.x, y: f.y }; f.x = next.x; f.y = next.y; eat(f, next, from);
    for (const w of th) if (!f.gone && !w.gone && (w.k === "wasp" || w.k === "queen") && near(f, w, stingReach(f))) {
      if (f.n > 1 && w.k === "wasp") { w.gone = true; out.kills++; out.meals.push({ x: f.x, y: f.y, v: 3 * b.rich, wasp: true }); }
      else { f.gone = true; out.stung++; out.ev.push({ kind: "sting", x: f.x, y: f.y }); }
    }
  }
  for (const q of live("light")) for (const w of th) if (!q.gone && !w.gone && (w.k === "wasp" || w.k === "queen") && near(w, q, REACH.sting)) { gone(q); out.ev.push({ kind: "robbed", x: q.x, y: q.y }); }
}

// Where a wasp means to go: the nearest firefly, or frog small enough to sting.
export function aim(b, w, step = waspStep(b)) {
  let best = null, d = 1e9;
  for (const q of b.th) if (!q.gone && (q.k === "light" || (q.k === "frog" && q.n < 2))) { const e = Math.hypot(q.x - w.x, q.y - w.y); if (e < d) { d = e; best = q; } }
  if (!best) return { x: w.x, y: w.y };
  const far = Math.min(d, w.k === "queen" ? step * .6 : step) / (d || 1);
  return { x: tenth(w.x + (best.x - w.x) * far), y: tenth(w.y + (best.y - w.y) * far) };
}

export function beat(b, c) {
  const th = b.th.map(q => ({ ...q })), next = { ...b, th, coming: b.coming, folds: b.folds + 1, last: c && { nx: c.nx, ny: c.ny }, heron: b.heron && { ...b.heron } };
  const out = { b: next, ev: [], meals: [], kills: 0, stung: 0, drowned: 0, dim: 0, gain: 0, carp: false, held: false, steps: [] };
  // The fold. What was lifted lands mirrored, and stays.
  if (c) for (const q of th) {
    if (q.k === "stone") continue;
    const d = side(c, q);
    if (has(b, "hot") && q.k === "wasp" && Math.abs(d) < 30) { q.gone = true; out.ev.push({ kind: "burn", what: q.k, x: q.x, y: q.y }); out.kills++; out.meals.push({ x: q.x, y: q.y, v: 3 * b.rich, wasp: true }); continue; }
    if (d >= 0) continue;
    q.x = tenth(q.x - 2 * d * c.nx); q.y = tenth(q.y - 2 * d * c.ny); q.age = 0;
    if (q.x >= L && q.x <= R && q.y >= T && q.y <= B) continue;
    out.ev.push({ kind: "splash", what: q.k, x: clamp(q.x, L, R), y: clamp(q.y, T, B) });
    // A frog swims back to the edge. Everything else is gone.
    if (q.k === "frog") { q.x = clamp(q.x, L + 22, R - 22); q.y = clamp(q.y, T + 22, B - 22); continue; }
    if (q.k === "queen" && q.n > 1) { q.n--; q.x = 200; q.y = MID; out.ev.push({ kind: "rise", x: q.x, y: q.y }); continue; }
    q.gone = true; out.drowned++;
    if (q.k !== "light") { out.kills++; if (has(b, "trout")) out.meals.push({ x: clamp(q.x, L + 10, R - 10), y: clamp(q.y, T + 10, B - 10), v: 3 * b.rich, wasp: true }); }
  }
  touch(next, out);
  {
    // The wasps all fly at once, the way they would have been drawn.
    const to = th.map(w => (w.k === "wasp" || w.k === "queen") && !w.gone ? aim(next, w) : null);
    th.forEach((w, i) => { if (to[i]) { out.steps.push({ id: w.id, k: w.k, x: w.x, y: w.y, tx: to[i].x, ty: to[i].y }); w.x = to[i].x; w.y = to[i].y; } });
    touch(next, out);
  }
  // What was promised arrives, even into an open mouth.
  for (const q of b.coming) th.push({ ...q, age: 0 });
  next.coming = [];
  touch(next, out);
  const h = next.heron;
  if (h && --h.in <= 0) {
    out.ev.push({ kind: "heron", x: h.x, y: h.y });
    for (const q of th) if (!q.gone && q.k !== "stone" && q.k !== "queen" && near(h, q, h.r)) { q.gone = true; out.ev.push({ kind: "taken", what: q.k, x: q.x, y: q.y }); if (q.k === "frog") out.stung++; if (q.k === "wasp") out.kills++; }
    h.struck = true;
  }
  for (const q of th) if (q.k === "light" && !q.gone) {
    q.age = (q.age || 0) + 1;
    if (has(b, "dew") && b.law !== "glare" && q.age >= 3) { q.age = 0; q.n = Math.min(9, q.n + 1); out.ev.push({ kind: "grow", x: q.x, y: q.y }); }
    else if (b.lv > 1 && q.age >= 5) { q.gone = true; out.ev.push({ kind: "fade", x: q.x, y: q.y }); }
  }
  next.th = th.filter(q => !q.gone);
  if (next.folds === b.most - 1) { out.gathered = gather(next.th); out.ev.push({ kind: "gather" }); }
  // The k-th catch of a fold counts k times over.
  const m = out.meals.length, first = has(b, "chorus") ? 1 : 0;
  out.meals.forEach((q, i) => { q.k = i + 1 + first; q.pay = q.v * q.k; });
  out.gain = out.meals.reduce((t, q) => t + q.pay, 0);
  out.held = has(b, "still") && b.calm && m > 0; if (out.held) out.gain *= 2;
  next.calm = m === 0;
  if (m >= (has(b, "carp") ? 4 : CARP)) { out.carp = true; out.gain *= 2; next.th = next.th.filter(q => q.k !== "wasp"); }
  next.got = b.got + out.gain;
  // The gathering stirs the pond: no breath held before it counts on the last fold.
  if (out.gathered) next.calm = false;
  next.queen = next.th.some(q => q.k === "queen");
  return out;
}
export const cleared = b => b.got >= b.goal && !b.queen;
export const boardOf = s => ({ most: s.most, rich: 10 * (s.stage + 1), th: s.th, coming: s.coming, pieces: s.pieces, law: s.law, lv: s.level, folds: s.folds, last: s.last, heron: s.heron, got: s.got, goal: s.goal, queen: s.queen, calm: s.calm });

/* Laying out a pond, and what arrives next. Chance is always drawn before it is faced. */

function spot(s, away, gap, y0 = T + 34, y1 = B - 34) {
  let best = null;
  for (let i = 0; i < 14; i++) {
    const p = { x: tenth(s.r.in(L + 30, R - 30)), y: tenth(s.r.in(y0, y1)) };
    let d = 999; for (const q of away) d = Math.min(d, Math.hypot(q.x - p.x, q.y - p.y) - (q.k === "frog" ? 0 : gap / 3));
    if (!best || d > best.d) best = { ...p, d }; if (d > gap) break;
  }
  return { x: best.x, y: best.y };
}
const thing = (s, k, p, more) => ({ id: s.ids++, k, x: p.x, y: p.y, n: 1, ...more });
// The first pond's fireflies come in lines, shown as rings before they land. The second act is a
// long one in two parts: whoever waits for all of it gets the biggest catch of the pond. Shorter
// lines follow, so there is always something left to leap along.
const LINE = [null, [[300, 236], [322, 296], [298, 354], [320, 412]], [[298, 470], [322, 528], [300, 586], [322, 644], [298, 702]], [[78, 236], [100, 290], [76, 344], [98, 398], [76, 452]], [[190, 250], [214, 304], [192, 358], [216, 412], [194, 466]], [[86, 480], [108, 534], [84, 588], [106, 642], [160, 650]]];
export function promise(s) {
  if (s.stage === 0 && LINE[s.folds]) return void s.coming.push(...LINE[s.folds].map(([x, y]) => thing(s, "light", { x, y })));
  const st = STAGES[s.stage], count = k => s.th.filter(q => q.k === k).length + s.coming.filter(q => q.k === k).length;
  const nest = s.pieces.includes("nest");
  for (let i = count("light"), n = 0; i < st.lights + 2 && n < (nest ? 3 : 2); i++, n++) {
    // Fireflies like company: some come out close to one that is already there.
    const mates = s.th.filter(q => q.k === "light");
    let p = spot(s, [...s.th, ...s.coming], 70);
    if (mates.length && s.r() < .35) { const q = s.r.pick(mates), a = s.r() * TAU; p = { x: tenth(clamp(q.x + Math.cos(a) * 62, L + 30, R - 30)), y: tenth(clamp(q.y + Math.sin(a) * 62, T + 34, B - 34)) }; }
    s.coming.push(thing(s, "light", p));
  }
  const swarm = s.law === "swarm", every = st.every && Math.max(1, st.every - (nest ? 1 : 0) - (swarm ? 1 : 0));
  if (every && (s.folds + 1) % every === 0 && count("wasp") < st.most + (swarm ? 2 : 0)) s.coming.push(thing(s, "wasp", spot(s, s.th.filter(q => q.k === "frog"), 190)));
  if (s.law === "queen" && s.queen && (s.folds + 1) % 3 === 0 && count("wasp") < st.most) { const q = s.th.find(x => x.k === "queen"); s.coming.push(thing(s, "wasp", { x: clamp(q.x + 44, L + 20, R - 20), y: q.y })); }
}
function mark(s) {
  const frogs = s.th.filter(q => q.k === "frog"), some = s.th.filter(q => q.k === "frog" || q.k === "light"), q = some.length ? s.r.pick(some) : frogs[0] ?? { x: 200, y: MID };
  s.heron = { x: tenth(clamp(q.x + s.r.in(-30, 30), L + 50, R - 50)), y: tenth(clamp(q.y + s.r.in(-30, 30), T + 50, B - 50)), r: 80, in: 2 };
}
export function layout(s, stage) {
  const st = STAGES[stage], down = s.level > 4 ? s.sore : 0, law = s.laws[stage];
  Object.assign(s, { stage, th: [], coming: [], folds: 0, most: st.folds - (s.level > 2 ? 1 : 0), goal: goalOf(s, stage), got: 0, last: null, calm: false, law, heron: null, queen: false, sore: 0, robbed: 0, phase: "still", pt: 0, view: null, lost: "" });
  if (s.pieces.includes("stones")) for (let i = 0; i < 2; i++) s.th.push(thing(s, "stone", spot(s, s.th, 150, T + 120, B - 120)));
  if (stage === 0) {
    // The first pond teaches: one easy catch, then two at once for whoever looks.
    for (const [x, y] of [[118, 610], [286, 330], [110, 300]]) s.th.push(thing(s, "frog", { x, y }));
    for (const [x, y] of [[282, 600], [120, 540], [154, 486], [214, 448], [276, 424], [318, 190], [262, 230]]) s.th.push(thing(s, "light", { x, y }));
  } else {
    for (let i = 0; i < Math.max(2, 3 + (s.pieces.includes("spawn") ? 1 : 0) - (law === "lean" ? 1 : 0) - down); i++) s.th.push(thing(s, "frog", spot(s, s.th, 120, T + 70, B - 70)));
    for (let i = 0; i < st.lights; i++) s.th.push(thing(s, "light", spot(s, s.th, 74)));
    for (let i = 0; i < st.wasps + (law === "swarm" ? 2 : 0); i++) s.th.push(thing(s, "wasp", spot(s, s.th.filter(q => q.k === "frog"), 210)));
    if (s.law === "queen") { s.th.push(thing(s, "queen", spot(s, s.th.filter(q => q.k === "frog"), 220), { n: 2 })); s.queen = true; }
  }
  if (s.law === "heron" || (s.level > 3 && stage > 0)) mark(s);
  promise(s);
}
export const nextLaw = (s, stage) => s.laws[stage] || (s.level > 3 ? "heron" : "");
const goalOf = (s, stage) => 10 * (stage + 1) * Math.round(STAGES[stage].goal * (LAWS[s.laws[stage]]?.ease ?? 1));

// Dawn does not come quietly: before the last fold the fireflies that are left swell and draw
// together, each to within a short hop of the next, so one great leap can still win the pond.
export function gather(th, gap = 56) {
  const left = th.filter(q => q.k === "light").sort((a, b) => a.y - b.y || a.x - b.x), was = left.map(q => ({ id: q.id, x: q.x, y: q.y }));
  let from = left.shift();
  while (from && left.length) {
    left.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    const q = left.shift(), d = Math.hypot(q.x - from.x, q.y - from.y);
    if (d > gap) { q.x = tenth(from.x + (q.x - from.x) * gap / d); q.y = tenth(from.y + (q.y - from.y) * gap / d); }
    from = q;
  }
  for (const q of th) if (q.k === "light") q.swell = true;
  return was;
}

// The fold is made. What was previewed is what happens.
export function make(s, c) {
  const out = beat(boardOf(s), c), b = out.b;
  s.was = s.th.map(q => ({ id: q.id, k: q.k, x: q.x, y: q.y, n: q.n }));
  Object.assign(s, { th: b.th, folds: b.folds, last: b.last, got: b.got, queen: b.queen, calm: b.calm, coming: [] });
  // The last fold saves a pond but scores only what was missing, so waiting for it never pays.
  s.score += b.folds < s.most ? out.gain : Math.max(0, Math.min(out.gain, s.goal - (b.got - out.gain)));
  s.meals += out.meals.length; s.kills += out.kills; s.robbed += out.ev.filter(e => e.kind === "robbed" || e.kind === "taken" && e.what === "light").length;
  if (b.heron) { s.heron = { ...b.heron }; if (b.heron.struck) mark(s); }
  s.sore += out.stung;
  for (const e of out.ev) s.emit(e.kind, e);
  // The catches are then played out one after another, each quicker than the last.
  let at = .04;
  const links = out.meals.map((m, i) => { const dur = Math.max(.1, .22 * Math.pow(.9, i)), link = { x: m.x, y: m.y, fx: m.fx ?? m.x, fy: m.fy ?? m.y, from: m.from ?? null, by: m.by ?? 0, n: m.n ?? 1, wasp: !!m.wasp, k: m.k, pay: m.pay, at, dur }; at += dur; return link; });
  const sum = out.meals.reduce((t, m) => t + m.pay, 0);
  s.chain = links.length ? { links, end: at, i: 0, t: 0, times: out.gain / (sum || 1), carp: out.carp, gain: out.gain } : null;
  s.owed = links.length ? out.gain : 0;
  for (const q of out.b.th) if (!s.was.some(o => o.id === q.id)) s.emit("arrive", { x: q.x, y: q.y, what: q.k });
  if (out.meals.length) s.caught = true;
  if (out.meals.length > s.longest) s.longest = out.meals.length;
  s.tongues = out.meals.filter(m => m.fx != null).map(m => ({ x: m.x, y: m.y, tx: m.fx, ty: m.fy, t: s.t }));
  s.went = [...out.steps, ...(out.gathered ?? [])]; s.words = out.meals.length > 1 ? out.meals.length : 0;
  s.slap = c; s.phase = "beat"; s.pt = 0; s.turns++; s.slapAt = s.t;
  if (out.stung && !b.th.some(q => q.k === "frog")) s.lost = out.ev.some(e => e.kind === "taken" && e.what === "frog") ? "The heron took your last frog." : "A wasp stung your last frog.";
}

// After the beat has been seen: is the pond won, or is it dawn?
function settle(s) {
  s.phase = "still"; s.chain = null; s.owed = 0; s.stillAt = s.t;
  if (cleared(s)) {
    const spare = s.most - s.folds; s.score += (40 + spare * 25) * 10 * (s.stage + 1); s.spare = spare; s.phase = "won"; s.pt = 0; s.emit("cleared", { spare });
    return;
  }
  // A lost run ends on how close it came and the best it managed: the reason to go again.
  const proud = s.longest > 2 ? "; your best fold caught " + s.longest + "." : ".";
  const over = why => s.end(why.slice(0, -1) + proud);
  if (s.lost) return over(s.lost);
  if (!s.th.some(q => q.k === "frog")) return over("A wasp stung your last frog.");
  if (s.folds >= s.most) return over(s.got >= s.goal ? "Dawn came with the queen still alive." : "Dawn came " + (s.goal - s.got).toLocaleString("en-US") + " light short" + (s.robbed >= 3 ? " after wasps and heron took " + s.robbed + " fireflies." : "."));
  promise(s);
}

const card = id => PIECES.find(p => p.id === id);
export function draft(s) {
  const stage = s.stage + 1, st = STAGES[stage], law = nextLaw(s, stage);
  // The first offers hold only the simple pieces.
  const simple = ["lantern", "chorus", "stones", "spawn", "trout", "nest", "dew"], pool = PIECES.filter(p => !s.pieces.includes(p.id) && (stage > 2 || simple.includes(p.id)));
  offer(s, { title: "Pond " + (stage + 1) + " of " + STAGES.length, line: "Gather " + goalOf(s, stage).toLocaleString("en-US") + " light in " + (st.folds - (s.level > 2 ? 1 : 0)) + " folds." + (law ? " " + LAWS[law].name + ": " + LAWS[law].line : ""), cards: deal(s, pool).map(p => ({ ...p, tag: law ? "" : "" })), extra: [{ id: "none", name: s.pieces.length ? "Keep what I have" : "Take nothing" }] });
}
export function choose(s, id, ask) {
  if (ask.drop) {
    if (id !== "none") s.pieces[s.pieces.indexOf(id)] = ask.drop;
    return advance(s);
  }
  if (id === "none") return advance(s);
  s.taken.push(id);
  if (s.pieces.length < SLOTS) { s.pieces.push(id); return advance(s); }
  offer(s, { title: "No room", line: "Three pieces at most. Which one goes, to make room for " + card(id).name + "?", drop: id, cards: s.pieces.map(card), extra: [{ id: "none", name: "Keep my three" }] });
}
function advance(s) { layout(s, s.stage + 1); s.emit("pond"); }

/* The touch. */

const made = f => Math.hypot(f.bx - f.ax, f.by - f.ay) >= SHORT;
// A nearly-right fold is eased the last few units into place.
function ease(s, f) {
  const c = crease(f.ax, f.ay, f.bx, f.by);
  let best = null;
  for (const a of s.th) {
    if (a.k === "stone" || side(c, a) >= 0) continue;
    const m = over(c, a);
    for (const q of [...s.th, ...s.coming]) {
      if (q === a || side(c, q) < 0 && q.k !== "stone") continue;
      const want = (a.k === "frog" && q.k === "light") || (a.k === "light" && (q.k === "frog" || q.k === "light")); if (!want) continue;
      const d = Math.hypot(m.x - q.x, m.y - q.y); if (d < 52 && (!best || d < best.d)) best = { d, ex: q.x - m.x, ey: q.y - m.y };
    }
  }
  if (best) { const k = Math.min(.8, 8 / (best.d || 1)); f.bx = tenth(f.bx + best.ex * k); f.by = tenth(f.by + best.ey * k); }
}
function hold(s, i, dt) {
  if (i.pressed && (s.phase === "beat" || s.phase === "flap")) { if (s.phase === "flap") make(s, s.slap); settle(s); if (s.over || s.phase === "won") return; }
  if (s.phase === "still") {
    if (i.pressed) { s.grabAt = s.t; s.fold = { ax: i.sx, ay: i.sy, bx: i.x, by: i.y, lit: 0, red: false, rustle: 0, px: i.x, py: i.y }; s.emit("grab", { x: i.x, y: i.y }); }
    const f = s.fold;
    if (!f) return;
    f.bx = i.x; f.by = i.y;
    f.rustle += Math.hypot(i.x - f.px, i.y - f.py); f.px = i.x; f.py = i.y;
    if (f.rustle > 46) { f.rustle = 0; s.emit("rustle", { x: i.x, y: i.y }); }
    s.view = null;
    if (made(f)) {
      ease(s, f);
      const c = crease(f.ax, f.ay, f.bx, f.by), no = refused(boardOf(s), c);
      if (no) s.view = { no };
      else {
        const out = beat(boardOf(s), c), n = Math.min(PEEK, out.meals.length), red = out.stung > 0;
        s.view = { no: "", meals: out.meals.map(m => ({ x: m.x, y: m.y, v: m.v, k: m.k, pay: m.pay, from: m.from ?? null, fx: m.fx ?? null, fy: m.fy ?? null })), ev: out.ev, gain: out.gain, red, carp: out.carp, steps: out.steps, held: out.held, enough: out.b.got >= s.goal && !out.b.queen };
        if (n > f.lit) s.emit("lit", { n }); if (red && !f.red) s.emit("warn"); f.lit = n; f.red = red;
      }
    } else { f.lit = 0; f.red = false; }
    if (!i.down) {
      if (i.released && made(f) && s.view && !s.view.no) { s.slap = crease(f.ax, f.ay, f.bx, f.by); s.phase = "flap"; s.pt = 0; }
      else { s.emit("letgo", { x: i.x, y: i.y }); s.view = null; }
      s.fold = null;
    }
  }
}

// One link of the chain lands: the count climbs, and at the last the whole fold is paid.
function catchOne(s, c, l) {
  s.emit("meal", { x: l.fx, y: l.fy, i: l.k, v: l.pay });
  const wake = s.pieces.includes("carp") ? 4 : CARP;
  if (c.carp && c.i === Math.min(wake, c.links.length)) { s.emit("carp", { x: l.fx, y: l.fy }); s.stop = .3; s.leap = { t: 0, x: clamp(l.fx, 60, 340), y: clamp(l.fy, 250, 640), dir: l.fx > 200 ? -1 : 1 }; }
  if (c.i === c.links.length) { s.owed = 0; s.emit("feast", { x: l.fx, y: l.fy, n: c.links.length, gain: c.gain }); if (c.links.length >= 3) s.stop = Math.max(s.stop || 0, .18); }
}
function step(s, i, dt) {
  if (s.leap && (s.leap.t += dt) > LEAP) s.leap = null;
  if (s.phase === "flap") { if ((s.pt += dt) >= FLAP) make(s, s.slap); }
  else if (s.phase === "beat") {
    const c = s.chain; s.pt += dt;
    while (c && c.i < c.links.length && s.pt >= c.links[c.i].at) catchOne(s, c, c.links[c.i++]);
    if (s.pt >= (c ? c.end + (cleared(boardOf(s)) ? .25 : c.carp ? .9 : .4) : BEAT)) settle(s);
  }
  else if (s.phase === "won") {
    if ((s.pt += dt) >= .45) { if (s.stage === STAGES.length - 1) s.win("All eight ponds, and the queen under the water."); else { s.phase = "still"; draft(s); } return; }
  }
  if (!s.over && s.phase !== "won") hold(s, i, dt);
  s.meter = clamp(s.got / s.goal, 0, 1); s.note = "Pond " + (s.stage + 1) + " of " + STAGES.length;
  s.heat = clamp(.12 + s.stage * .08, 0, 1);
}

/* Simulated players. They try folds on copies of the board, with no sight of what is not yet shown. */

const drag = (ax, ay, bx, by) => [tenth(ax), tenth(ay), tenth(bx), tenth(by)];
// A drag that makes the crease through (mx,my) square to (nx,ny), lifting the side behind it.
function along(mx, my, nx, ny) {
  let h = 70; for (const k of [-1, 1]) { const x = mx + nx * h * k, y = my + ny * h * k; if (x < 6 || x > 394 || y < 96 || y > 756) h = 30; }
  return drag(mx - nx * h, my - ny * h, mx + nx * h, my + ny * h);
}
// Every way worth trying to fold this board: anything onto anything else, and a fan of creases.
export function folds(b, fan = 12) {
  const list = [], marks = [...b.th, ...b.coming];
  // Fireflies are many, so only some are tried against each other; every frog and wasp is.
  let pair = 0;
  for (const a of b.th) if (a.k !== "stone") for (const q of marks) if (q !== a && Math.hypot(q.x - a.x, q.y - a.y) > SHORT && !(a.k === "frog" && q.k === "wasp") && !(a.k === "light" && q.k === "light" && pair++ % 5)) list.push(drag(a.x, a.y, q.x, q.y));
  for (let n = 0; fan && n < fan; n++) {
    const t = n / fan * TAU, nx = Math.cos(t), ny = Math.sin(t);
    for (let k = -3; k <= 3; k++) { const d = k * 62; list.push(along(clamp(200 + nx * d, 30, 370), clamp(MID + ny * d * 1.3, 150, 720), nx, ny)); }
  }
  return list;
}
export function value(b, out) {
  const frogs = b.th.filter(q => q.k === "frog"), wasps = b.th.filter(q => q.k === "wasp" || q.k === "queen"), lights = b.th.filter(q => q.k === "light");
  let v = (Math.min(b.got, b.goal) * 22 + Math.max(0, b.got - b.goal) * 3) / b.rich;
  if (cleared(b)) return v + 3000 + (30 - b.folds) * 100;
  if (!frogs.length) return -9000;
  if (b.calm && b.pieces.includes("still")) v += 70;
  v += frogs.length * 70 + frogs.reduce((t, f) => t + (f.n - 1) * 25, 0);
  for (const q of lights) v += worthOf(b, q.n) / b.rich * 9;
  for (const w of wasps) {
    v -= w.k === "queen" ? 0 : 14;
    const to = aim(b, w); let d = 999; for (const f of frogs) if (f.n < 2) d = Math.min(d, Math.hypot(f.x - to.x, f.y - to.y)); if (d < REACH.sting + 6) v -= 45;
  }
  if (b.law === "queen") v += !b.queen ? 1100 : b.th.some(x => x.k === "queen" && x.n < 2) ? 450 : 0;
  if (b.queen) { const q = b.th.find(x => x.k === "queen"); v -= Math.min(q.x - L, R - q.x, q.y - T, B - q.y) * .9; }
  if (b.heron && b.heron.in === 1) for (const q of b.th) if (near(b.heron, q, b.heron.r)) v -= q.k === "frog" ? 60 : q.k === "light" ? 8 * worthOf(b, q.n) / b.rich : q.k === "wasp" ? -20 : 0;
  // Lights within one hop of a mouth are as good as half eaten.
  for (const q of lights) { let d = 999; for (const f of frogs) d = Math.min(d, Math.hypot(f.x - q.x, f.y - q.y)); v -= d * .03; }
  return v;
}
// Looks `deep` folds ahead, keeping only the few most promising at each.
export function ponder(board, deep = 2, { wide = 6, fan = 8, then = 4 } = {}) {
  let layer = [];
  for (const d of folds(board, fan)) {
    const c = crease(...d); if (refused(board, c)) continue;
    const out = beat(board, c); layer.push({ first: d, b: out.b, v: value(out.b, out) + out.gain / out.b.rich * 2 });
  }
  layer.sort((a, b) => b.v - a.v);
  let best = layer[0];
  for (let n = 1; n < deep && best && !cleared(best.b); n++) {
    const further = [];
    for (const node of layer.slice(0, n === 1 ? wide : Math.ceil(wide / 2))) {
      if (cleared(node.b) || node.b.folds >= board.most) { further.push(node); continue; }
      let top = null;
      for (const d of folds(node.b, then)) {
        const c = crease(...d); if (refused(node.b, c)) continue;
        const out = beat(node.b, c), v = value(out.b, out) + out.gain / out.b.rich * 2;
        if (!top || v > top.v) top = { first: node.first, b: out.b, v };
      }
      if (top) further.push(top);
    }
    further.sort((a, b) => b.v - a.v); layer = further.length ? further : layer; best = layer[0];
  }
  return best?.first ?? null;
}
export const boardFor = s => boardOf(s);

// What a knowing player would take: rehearse the coming pond, with each set of pieces, on a few
// made-up layouts. It knows the rules well and never sees the real pond.
function rehearse(s, pieces, stage) {
  let got = 0;
  // Three rehearsals of the coming pond, and two of the one after next: a piece is kept a long while.
  for (let n = 0; n < 3; n++) {
    const at = n < 2 ? stage : Math.min(STAGES.length - 1, stage + 2), from = stage;
    stage = at;
    const w = { r: random(911 + n * 313 + stage), level: s.level, laws: s.laws, pieces, ids: 1, sore: s.sore }; layout(w, stage); w.goal = 100000;
    // The last fold saves but does not score, so what a piece is worth is judged without it.
    while (w.folds < w.most - 1 && w.th.some(q => q.k === "frog")) {
      const d = ponder(boardFor(w), 2, { wide: 4, fan: 6, then: 3 }); if (!d) break;
      const b = beat(boardOf(w), crease(...d)).b; Object.assign(w, { th: b.th, folds: b.folds, last: b.last, got: b.got, queen: b.queen, calm: b.calm, coming: [] });
      if (b.heron) { w.heron = b.heron; if (b.heron.struck) mark(w); }
      promise(w);
    }
    got += Math.min(w.got, goalOf(s, stage) * 3) * goalOf(s, from) / goalOf(s, stage) + (s.laws[stage] === "queen" && !w.queen ? 30 : 0);
    stage = from;
  }
  return got;
}
function judge(s, ask, id) {
  const stage = s.stage + 1, full = s.pieces.length >= SLOTS, swap = (out, into) => s.pieces.map(p => p === out ? into : p);
  if (ask.drop) return rehearse(s, id === "none" ? s.pieces : swap(id, ask.drop), stage);
  if (id === "none") return rehearse(s, s.pieces, stage) + .5;
  return full ? Math.max(...s.pieces.map(p => rehearse(s, swap(p, id), stage))) : rehearse(s, [...s.pieces, id], stage);
}
const bySum = score => (s, ask) => { const all = [...ask.cards, ...ask.extra]; let best = 0, top = -1e9; all.forEach((c, i) => { const v = score(s, ask, c.id); if (v > top) { top = v; best = i; } }); return best; };
const loving = list => bySum((s, ask, id) => { const at = list.indexOf(id), rank = at < 0 ? .2 + s.r() * .1 : 10 - at; if (ask.drop) { const held = list.indexOf(id); return id === "none" ? .5 : list.includes(ask.drop) && held < 0 ? 5 : -1; } return id === "none" ? .1 : rank; });
const careless = (s, ask, r) => r.int(ask.cards.length);

// A person's way of holding it: look, decide, drag. A little late and a little loose.
function hand(who, shake = 4) {
  return (s, m) => {
    if (s.phase !== "still") return { down: false };
    if (m.turn !== s.stage * 100 + s.folds) { m.turn = s.stage * 100 + s.folds; const d = ponder(boardFor(s), who.deep ?? 2, who.look) ?? drag(100, 600, 200, 400); m.drag = d.map(v => v + m.r.in(-shake, shake)); m.k = 0; }
    const k = m.k++, [ax, ay, bx, by] = m.drag;
    if (k < 36) return { down: false, x: ax, y: ay };
    const u = clamp((k - 36) / 36, 0, 1);
    if (k < 90) return { down: true, x: mix(ax, bx, u), y: mix(ay, by, u) };
    if (k > 140) m.turn = -1;
    return { down: false, x: bx, y: by };
  };
}
export const PLAYERS = {
  planner: { deep: 2, pick: bySum(judge) },
  careless: { deep: 2, pick: careless },
  greedy: { deep: 1, pick: bySum(judge) },
  timid: { deep: 2, pick: loving(["stones", "still", "hot", "spawn", "glutton"]) },
  "only lanterns": { deep: 2, pick: loving(["lantern", "dew", "still"]) },
  "only feast": { deep: 2, pick: loving(["carp", "nest", "chorus"]) },
  "only hunters": { deep: 2, pick: loving(["trout", "hot", "stones"]) },
  "only frogs": { deep: 2, pick: loving(["spawn", "glutton", "hop"]) },
};


/* What follows only draws and sounds. */

const stickers = new Map();
// Things that never move are painted once and laid down like stickers.
function sticker(name, w, h, paint) {
  let c = stickers.get(name);
  if (!c) { c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2; const g = c.getContext("2d"); g.scale(2, 2); paint(g); stickers.set(name, c); }
  return c;
}
function path(g, pts) { g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p.x, p.y)); g.closePath(); }
const oval = (g, x, y, rx, ry, a, fill) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = fill; g.fill(); };
function words(g, str, x, y, size, color, weight = 900) {
  g.font = weight + " " + size + "px ui-rounded, 'SF Pro Rounded', Nunito, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = Math.max(4, size / 5); g.strokeStyle = "#041a2acc"; g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y);
}
const night = () => sticker("night", 400, 760, g => {
  const f = g.createLinearGradient(0, 0, 0, 760); ["#03030f", "#0b0826", "#1a0f3a", "#08061c"].forEach((c, i) => f.addColorStop(i / 3, c)); g.fillStyle = f; g.fillRect(0, 0, 400, 760);
  for (let i = 0; i < 80; i++) disc(g, (i * 97.31) % 400, (i * i * 13.7 + i * 71) % 760, i % 9 ? .8 : 1.6, "#dfe6ff88");
});
const pondSticker = () => sticker("pond", R - L, B - T, g => {
  g.translate(-L, -T);
  const f = g.createLinearGradient(0, T, 90, B); f.addColorStop(0, "#12606e"); f.addColorStop(.5, "#0b415b"); f.addColorStop(1, "#092647"); g.fillStyle = f; g.fillRect(L, T, R - L, B - T);
  for (let i = 0; i < 10; i++) {
    const y = T + 34 + i * 62; g.beginPath(); g.moveTo(-10, y);
    for (let x = -10; x <= 420; x += 43) g.quadraticCurveTo(x + 21, y + Math.sin(x * .031 + i * 2.1) * 24, x + 43, y + Math.sin(x * .017 + i) * 12);
    g.strokeStyle = "#5fe0d012"; g.lineWidth = i % 3 ? 2 : 9; g.stroke();
  }
  glow(g, 316, 214, 96, "#bfe9ff", .28); for (let i = -11; i <= 11; i++) { const h = Math.sqrt(1 - Math.pow(i / 11.6, 2)) * 22; g.fillStyle = "#eefff640"; g.fillRect(316 - h + Math.sin(i) * 3, 214 + i * 2.1, h * 2, 1.4); }
});
function lilypad(g, x, y, a) {
  g.save(); g.translate(x, y + 5); g.rotate(a);
  g.beginPath(); g.ellipse(0, 0, 31, 27, 0, .35, TAU - .1); g.lineTo(0, 0); g.closePath(); g.fillStyle = "#1c7a54"; g.fill(); g.strokeStyle = "#63d39299"; g.lineWidth = 1.4; g.stroke();
  g.restore();
}
function frogBody(g, s, f, x, y, mood = "") {
  const huge = f.n > 1, r = huge ? 25 : 18, breathe = Math.sin(s.real * 2.4 + f.id) * .035, skin = mood === "sting" ? "#c9b64a" : huge ? "#b4e04a" : "#6fe05c";
  g.save(); g.translate(x, y); g.scale(1 + breathe, 1 - breathe);
  for (const k of [-1, 1]) { oval(g, k * r * .92, r * .42, r * .5, r * .3, k * .5, "#3fae45"); oval(g, k * r * .62, r * .86, r * .34, r * .17, -k * .3, "#57c94f"); }
  oval(g, 0, 0, r, r * .92, 0, skin); oval(g, 0, r * .3, r * .66, r * .46, 0, "#e9ff9e");
  for (const k of [-1, 1]) disc(g, k * r * .46, -r * .66, r * .36, skin);
  let look = null, d = 1e9; for (const q of s.th) if (q.k === "light") { const e = Math.hypot(q.x - (f.x ?? x), q.y - (f.y ?? y)); if (e < d) { d = e; look = q; } }
  eyes(g, 0, -r * .7, r * 1.35, look ? look.x - (f.x ?? x) : 0, look ? look.y - (f.y ?? y) : -1, { shut: mood === "sting" || mood === "fed" });
  g.beginPath(); g.arc(0, -r * .1, r * .42, .15 * Math.PI, .85 * Math.PI); g.strokeStyle = "#1c5c2a"; g.lineWidth = 2; g.lineCap = "round"; g.stroke();
  g.restore();
}
function flyBody(g, s, q, x, y) {
  if (q.swell) { glow(g, x, y, 40, "#ffe45c", .7 + .2 * Math.sin(s.real * 7 + q.id)); ring(g, x, y, 15 + Math.sin(s.real * 7 + q.id) * 1.5, "#fff3a0", 2); }
  const n = q.n, bob = Math.sin(s.real * 5 + q.id * 2.3) * 1.6, beat = Math.sin(s.real * 40 + q.id * 4);
  if (n > 1) {
    // Joined fireflies make a lantern, and it says how many are in it.
    const r = 9 + Math.min(5, n) * 1.8;
    glow(g, x, y + bob, 30 + n * 7, "#ffc23a", .7 + .15 * Math.sin(s.real * 3 + q.id));
    for (const k of [-1, 1]) oval(g, x + k * (r + 3), y - 6 + bob, 8, 3 + beat * 1.6, k * -.5, "#e8fbffb0");
    disc(g, x, y + bob, r, "#ffd45a"); ring(g, x, y + bob, r, "#fff3c0", 2); words(g, "" + n, x, y + bob + 1, 16, "#3a2400");
    return;
  }
  glow(g, x, y + bob, 24, "#d8ff5c", .75 + .2 * Math.sin(s.real * 3 + q.id));
  for (const k of [-1, 1]) oval(g, x + k * 8, y - 4 + bob, 7, 2.8 + beat * 1.4, k * -.5, "#e8fbffc0");
  oval(g, x, y + bob, 4.8, 6.5, 0, "#24301c"); disc(g, x, y + 4 + bob, 4.4, "#d8ff5c"); disc(g, x, y + 4 + bob, 1.8, "#ffffff");
}
function waspBody(g, s, w, x, y, a = 0) {
  const queen = w.k === "queen", size = queen ? 1.75 : 1.05, beat = Math.sin(s.real * 55 + w.id);
  glow(g, x, y, queen ? 56 : 30, "#ff2f3f", .7);
  g.save(); g.translate(x, y); g.rotate(a); g.scale(size, size);
  for (const k of [-1, 1]) oval(g, -2, k * 11, 6, 10 + beat * 2, k * -.6, "#ffe3e3a8");
  oval(g, -6, 0, 12, 8.5, 0, "#ffab24"); for (const u of [-10, -4]) oval(g, u, 0, 2.2, 8 - (u < -8) * 2, 0, "#220a16");
  g.beginPath(); g.moveTo(-17, -3); g.lineTo(-26, 0); g.lineTo(-17, 3); g.fillStyle = "#220a16"; g.fill();
  disc(g, 8, 0, 6.8, "#220a16"); disc(g, 11, -3, 2.1, "#ff4a4a"); disc(g, 11, 3, 2.1, "#ff4a4a");
  g.restore();
  if (queen) { g.beginPath(); g.moveTo(x - 12, y - 24); for (const [u, v] of [[-13, -36], [-5, -29], [0, -40], [5, -29], [13, -36], [12, -24]]) g.lineTo(x + u, y + v); g.closePath(); g.fillStyle = "#ffd75e"; g.fill(); for (let i = 0; i < w.n; i++) disc(g, x - 7 + i * 14 + (w.n < 2 ? 7 : 0), y + 34, 4.5, "#ff5668"); }
}
function stoneBody(g, x, y) {
  oval(g, x + 3, y + 8, 27, 20, 0, "#02101a80"); oval(g, x, y, 25, 21, -.2, "#8f9ab0"); oval(g, x - 6, y - 7, 12, 8, -.4, "#c4cde0");
  oval(g, x + 8, y + 7, 7, 5, .3, "#6c768c");
}
function body(g, s, q, x, y, a, mood) {
  if (q.k === "frog") frogBody(g, s, q, x, y, mood); else if (q.k === "light") flyBody(g, s, q, x, y); else if (q.k === "stone") stoneBody(g, x, y); else waspBody(g, s, q, x, y, a);
}
// Where a wasp will be after this fold: a dotted flight and an arrowhead.
function flight(g, s, a, b, color) {
  const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 6) return;
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
  g.setLineDash([3, 7]); g.lineDashOffset = -s.real * 24; line(g, [{ x: a.x + ux * Math.min(16, d / 2), y: a.y + uy * Math.min(16, d / 2) }, b], color, 3); g.setLineDash([]);
  g.beginPath(); g.moveTo(b.x + ux * 8, b.y + uy * 8); g.lineTo(b.x - ux * 5 - uy * 7, b.y - uy * 5 + ux * 7); g.lineTo(b.x - ux * 5 + uy * 7, b.y - uy * 5 - ux * 7); g.closePath(); g.fillStyle = color; g.fill();
}
const heading = (s, w) => { const to = aim(s, w, 60); return Math.atan2(to.y - w.y, to.x - w.x); };
function status(g, s) {
  // How much light, against how much is wanted, and how many folds are left before dawn.
  const x = L, y = 100, has = s.got - s.owed, got = Math.min(1, has / s.goal);
  // Under the thumb, the bar holds one number: what this fold brings, as far as the preview goes.
  const v = s.fold && s.view && !s.view.no && s.view.meals.length ? s.view : null, hidden = v && v.meals.length > PEEK;
  const sure = v ? (hidden ? v.meals.slice(0, PEEK).reduce((t, m) => t + m.pay, 0) : v.gain) : 0, more = Math.min(1, (has + sure) / s.goal);
  box(g, x, y, 222, 30, 15, "#101a36");
  if (more > got) { box(g, x, y, Math.max(30, 222 * more), 30, 15, "#7d7040"); }
  if (got > 0) box(g, x, y, Math.max(30, 222 * got), 30, 15, "#b8860f");
  if (v) words(g, hidden ? PEEK + " and more" : "+" + v.gain.toLocaleString("en-US") + (v.carp ? " carp!" : v.enough ? " enough!" : ""), x + 111, y + 14, hidden || v.carp || v.enough ? 24 : 30, "#ffe45c");
  else words(g, has.toLocaleString("en-US") + " / " + s.goal.toLocaleString("en-US") + " light", x + 111, y + 15, 17, "#fff");
  const left = s.most - s.folds - (s.phase === "flap" ? 1 : 0);
  // Dawn creeps up the right hand side: one mark a fold.
  for (let i = 0; i < s.most; i++) { const px = 242 + i * Math.min(15, 146 / s.most); disc(g, px + 4, y + 8, 4.5, i < left ? "#b7c6ff" : "#2a3358"); }
  words(g, left === 1 ? "last fold!" : left === 2 ? "next they gather" : left + " folds to dawn", 314, y + 24, 14, left <= 2 ? "#ff9aa5" : "#b7c6ff", 800);
}
function held(g, s) {
  s.pieces.forEach((id, i) => { const x = 30 + i * 30, y = B - 18; g.globalAlpha = .6; disc(g, x, y, 16, "#08142acc"); ring(g, x, y, 16, card(id).tint, 1.5); g.save(); drawCard(g, card(id), x, y, 9, s); g.restore(); g.globalAlpha = 1; });
}
function hints(g, s) {
  let text = "", more = "";
  if (s.stage === 0 && !s.caught) { text = "Grab the paper."; more = "Fold a firefly onto a frog."; }
  else if (s.stage === 0 && s.folds < 2) { text = "Five catches in a row"; more = "wake the carp."; }
  else if (s.stage === 0 && s.folds < 4) { text = "Pale rings show"; more = "where the next firefly comes."; }
  else if (s.stage === 1 && s.folds < 2) { text = "Wasps fly along the dots."; more = "Keep frogs out of their way."; }
  else if (s.law && s.folds < 2) { text = LAWS[s.law].name; more = LAWS[s.law].line; }
  if (!text) return;
  const y = s.stage === 0 ? 706 : 168;
  words(g, text, 200, y - 12, 18, "#fff6d0"); words(g, more, 200, y + 12, s.law ? 13 : 16, "#dfe9ff", 800);
}
// The carp, asleep under the paper. A long chain brings it up.
function under(g, s) {
  if (s.leap) return;
  const stir = s.chain ? Math.min(1, s.chain.i / CARP) : s.view && !s.view.no ? Math.min(PEEK, s.view.meals.length) / CARP : 0;
  const t = s.real * (.16 + stir * .5), x = 200 + Math.cos(t) * 95, y = 450 + Math.sin(t * 1.3) * 170, a = Math.atan2(Math.cos(t * 1.3) * 221, -Math.sin(t) * 95);
  g.save(); g.beginPath(); g.rect(L, T, R - L, B - T); g.clip(); g.globalAlpha = .26 + stir * .45;
  carp(g, x, y, a, 1.05 + stir * .2, Math.sin(s.real * (2.2 + stir * 8)) * 22);
  g.restore(); g.globalAlpha = 1;
}
// The chain as it plays out: where each frog is, and which fireflies are still to be taken.
function chained(s) {
  const c = s.chain, frogs = new Map(), left = [];
  if (s.phase !== "beat" || !c) return null;
  for (const l of c.links) {
    if (s.pt < l.at && !l.wasp) left.push(l);
    if (!l.by) continue;
    if (!l.from) { if (!frogs.has(l.by)) frogs.set(l.by, { x: l.x, y: l.y, high: 0 }); continue; }
    const u = clamp((s.pt - l.at + l.dur) / l.dur, 0, 1);
    if (u > 0) frogs.set(l.by, { x: mix(l.from.x, l.fx, u), y: mix(l.from.y, l.fy, u), high: Math.sin(u * Math.PI) });
    else if (!frogs.has(l.by)) frogs.set(l.by, { x: l.from.x, y: l.from.y, high: 0 });
  }
  return { frogs, left };
}
// The pond never quite holds still between folds: frogs hop, fireflies wander, wasps lunge at
// what they are after. It is all in the picture. Under the thumb everything settles where the
// rules have it, so what the preview shows is what will happen.
function idle(s, q, amp) {
  const t = s.real, at = { x: 0, y: 0, sx: 1, sy: 1, high: 0 };
  if (!amp || q.k === "stone") return at;
  if (q.k === "frog") {
    const every = 2.1 + q.id * 7 % 5 * .3, u = (t + q.id * 1.37) % every;
    if (u < .42) { const p = u / .42; at.high = Math.sin(p * Math.PI) * amp; at.x = Math.sin(p * TAU) * 7 * amp * (q.id % 2 ? 1 : -1); at.y = -at.high * 17; at.sx = 1 + at.high * .18; at.sy = 1 + at.high * .18; }
    else if (u < .58) { const k = Math.sin((u - .42) / .16 * Math.PI) * amp; at.sx = 1 + k * .2; at.sy = 1 - k * .18; }
    else if (u > every - .14) { const k = (u - every + .14) / .14 * amp; at.sx = 1 + k * .12; at.sy = 1 - k * .12; }
  } else if (q.k === "light") { at.x = (Math.sin(t * 1.3 + q.id) * 6 + Math.sin(t * 2.9 + q.id * 3) * 2) * amp; at.y = (Math.cos(t * 1.1 + q.id * 1.7) * 6 + Math.sin(t * 3.3 + q.id) * 2) * amp; }
  else {
    const to = aim(s, q, 100), d = Math.hypot(to.x - q.x, to.y - q.y) || 1, u = (t * .9 + q.id * .41) % 1.5, lunge = (u < .22 ? Math.sin(u / .22 * Math.PI / 2) : u < .7 ? 1 - (u - .22) / .48 : 0) * 19 * amp;
    at.x = (to.x - q.x) / d * lunge + Math.sin(t * 23 + q.id) * 1.6 * amp; at.y = (to.y - q.y) / d * lunge + Math.cos(t * 19 + q.id) * 1.6 * amp;
  }
  return at;
}
// The sheet swings after a fold and gives under a thumb.
function sway(g, s) {
  const slap = s.t - s.slapAt, grab = s.t - s.grabAt;
  const turn = slap < 1.4 ? Math.sin(slap * 15) * Math.exp(-slap * 4.2) * .022 : 0, give = grab < .8 ? Math.sin(grab * 22) * Math.exp(-grab * 7) * .014 : 0;
  g.translate(200, MID); g.rotate(turn + Math.sin(s.real * .7) * .0025); g.scale(1 - give, 1 - give); g.translate(-200, -MID);
}
function draw(g, s) {
  g.drawImage(night(), 0, 0, 400, 760);
  const f = s.fold, v = s.view && !s.view.no ? s.view : null, sliding = s.phase === "flap";
  const shape = f && s.view ? crease(f.ax, f.ay, f.bx, f.by) : sliding ? s.slap : null;
  const turn = sliding ? Math.min(1, s.pt / FLAP) : 1, lift = sliding ? Math.sin(Math.min(1, s.pt / FLAP) * Math.PI) : .55 + Math.sin(s.real * 9) * .07;
  const no = f && s.view && s.view.no;
  g.save(); sway(g, s);
  g.drawImage(pondSticker(), L, T, R - L, B - T);
  for (let i = 0; i < 3; i++) { const y = T + 110 + i * 190 + Math.sin(s.real * .4 + i) * 14; g.beginPath(); g.moveTo(L, y); for (let x = L; x <= R - 80; x += 95) g.quadraticCurveTo(x + 47, y + Math.sin(x * .03 + s.real * .8 + i * 2) * 26, x + 95, y + Math.sin(x * .017 - s.real * .5 + i) * 10); g.strokeStyle = "#8ff5e018"; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = "#9ff5e888"; g.lineWidth = 2; g.strokeRect(L, T, R - L, B - T);
  under(g, s);
  const amp = s.phase !== "still" ? 0 : f ? clamp(1 - (s.t - s.grabAt) * 8, 0, 1) : clamp((s.t - s.stillAt) * 3, 0, 1);
  const flying = s.phase === "beat" ? Math.min(1, s.pt / BEAT) : 1;
  const live = q => shape && !no && q.k !== "stone" && side(shape, q) < 0;
  // What is on its way: a pale ring where it will arrive after this fold.
  for (const q of s.coming) {
    const beat = 1 + Math.sin(s.real * 4 + q.id) * .12; g.setLineDash([4, 5]); ring(g, q.x, q.y, (q.k === "wasp" ? 19 : 14) * beat, q.k === "wasp" ? "#ff6a7acc" : "#e8ff9ecc", 2); g.setLineDash([]);
    disc(g, q.x, q.y, 3.5, q.k === "wasp" ? "#ff6a7a" : "#e8ff9e");
  }
  if (s.heron) {
    const h = s.heron, soon = h.in <= 1; glow(g, h.x, h.y, h.r * 1.2, "#ff6a7a", soon ? .2 : .08); g.setLineDash([10, 8]); g.lineDashOffset = s.real * 12; ring(g, h.x, h.y, h.r, soon ? "#ff6a7a" : "#c9a6b6aa", soon ? 4 : 2); g.setLineDash([]);
    if (!f) words(g, soon ? "heron strikes after this fold" : "heron in 2 folds", clamp(h.x, 100, 300), h.y - h.r - 11 < 200 ? h.y + h.r + 12 : h.y - h.r - 11, 13, soon ? "#ffb0b8" : "#d8c0cc", 800);
  }
  for (const q of s.th) if (q.k === "frog" && !live(q) && s.phase !== "beat") { const o = idle(s, q, amp); lilypad(g, q.x, q.y + Math.sin(s.real * 1.6 + q.id) * 1.5, q.id * 1.7); if (o.high > .05) ring(g, q.x, q.y + 6, 22 + o.high * 16, "#bffaf030", 2); }

  if (shape && !no) {
    const flap = cut(shape, -1), c = shape;
    if (flap.length > 2) {
      const turned = flap.map(p => over(c, p, turn)), far = Math.max(60, ...flap.map(p => -side(c, p)));
      // Where the paper is lifted from, the night shows through.
      path(g, flap); g.fillStyle = "#04031a99"; g.fill(); g.setLineDash([4, 6]); g.strokeStyle = "#8fd9d055"; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]);
      g.save(); g.translate(lift * 12, lift * 20); path(g, turned); g.fillStyle = "rgba(1,6,20,.4)"; g.fill(); g.restore();
      const reach = far * Math.max(.25, Math.abs(Math.cos(turn * Math.PI))), dir = turn > .5 ? 1 : -1;
      const paper = g.createLinearGradient(c.mx, c.my, c.mx + c.nx * reach * dir, c.my + c.ny * reach * dir);
      if (turn > .5) { paper.addColorStop(0, "#2f7480"); paper.addColorStop(Math.min(.2, 22 / reach), "#c9ecdd"); paper.addColorStop(Math.min(.45, 80 / reach), "#86c0b8"); paper.addColorStop(1, "#4f929c"); }
      else { paper.addColorStop(0, "#1c7f86"); paper.addColorStop(.15, "#2a9a9a"); paper.addColorStop(1, "#0d3f5c"); }
      path(g, turned); g.fillStyle = paper; g.globalAlpha = turn > .5 ? .5 : .93; g.fill(); g.globalAlpha = 1; g.strokeStyle = v?.red ? "#ff4d63" : "#e8fff8"; g.lineWidth = v?.red ? 3.5 : 2; g.stroke();
      const ends = flap.filter(p => Math.abs(side(c, p)) < .5); if (ends.length >= 2) { line(g, ends.slice(0, 2), "#ffffff", 3); g.save(); g.globalCompositeOperation = "lighter"; line(g, ends.slice(0, 2), "#8ff5e040", 13); g.restore(); }
      if (s.pieces.includes("hot") && ends.length >= 2) line(g, ends.slice(0, 2), "#ff9a3dcc", 5);
    }
  }

  // Everything on the paper. What is lifted rides the flap to where it will come down.
  const fed = new Set(), stung = new Set();
  if (v) { for (const m of v.meals) fed.add(m.x + ":" + m.y); for (const e of v.ev) if (e.kind === "sting") stung.add(e.x + ":" + e.y); }
  const order = { stone: 0, frog: 1, light: 2, wasp: 3, queen: 4 }, run = chained(s);
  for (const q of [...s.th].sort((a, b) => order[a.k] - order[b.k])) {
    if (run && run.frogs.has(q.id)) continue;
    let x = q.x, y = q.y;
    if (s.phase === "beat") {
      const w = s.went.find(o => o.id === q.id);
      if (w) { x = mix(w.x, q.x, flying); y = mix(w.y, q.y, flying); }
    }
    if (live(q)) {
      const p = over(shape, q, turn);
      if (!sliding) { g.globalAlpha = .25; body(g, s, q, q.x, q.y, 0); g.globalAlpha = 1; }
      x = p.x; y = p.y;
      // Off the paper is in the water: a frog swims back to the edge, anything else sinks.
      if (turn === 1 && (x < L || x > R || y < T || y > B)) { if (q.k === "frog") { x = clamp(x, L + 22, R - 22); y = clamp(y, T + 22, B - 22); } else { x = clamp(x, L + 6, R - 6); y = clamp(y, T + 6, B - 6); g.globalAlpha = .35; } }
    }
    const at = tenth(x) + ":" + tenth(y), born = s.phase === "beat" && s.was && !s.was.some(o => o.id === q.id);
    if (born) { ring(g, x, y, 40 * (1 - flying) + 12, "#ffffff", 2); g.globalAlpha = flying; }
    const o = idle(s, q, live(q) ? 0 : amp);
    g.save(); g.translate(x + o.x, y + o.y); g.scale(o.sx, o.sy);
    body(g, s, q, 0, 0, q.k === "wasp" || q.k === "queen" ? heading(s, q) : 0, stung.has(at) ? "sting" : fed.has(at) ? "fed" : "");
    g.restore(); g.globalAlpha = 1;
  }

  if (run) {
    for (const l of run.left) body(g, s, { k: "light", id: l.k, n: l.n }, l.fx, l.fy, 0);
    for (const [id, f] of run.frogs) { const q = s.th.find(o => o.id === id) ?? s.was.find(o => o.id === id); if (!q) continue; g.save(); g.translate(f.x, f.y - f.high * 26); g.scale(1 + f.high * .35, 1 + f.high * .35); body(g, s, q, 0, 0, 0, f.high ? "" : "fed"); g.restore(); }
  }

  // Where each wasp will fly: at rest, if the sheet stayed as it is; under the thumb, after the fold.
  if (s.phase === "still") {
    if (v) for (const w of v.steps.filter(w => w.k !== "frog" && s.th.some(q => q.k === "frog" && Math.hypot(q.x - w.tx, q.y - w.ty) < 70))) flight(g, s, { x: w.x, y: w.y }, { x: w.tx, y: w.ty }, "#ff6a7a");
    else if (!f) for (const w of s.th) if (w.k === "wasp" || w.k === "queen") flight(g, s, w, aim(s, w), "#ff6a7acc");
  }
  if (v && f) {
    // What this fold will do, said before the thumb lets go: where the frog starts to leap, one
    // number, and what would hurt. Nothing else is written on the pond.
    const beat = Math.sin(s.real * 12) * 2.5, shown = v.meals.slice(0, PEEK), more = v.meals.length > shown.length;
    for (const m of shown) {
      if (m.from) { g.setLineDash([7, 6]); g.lineDashOffset = -s.real * 40; line(g, [m.from, { x: (m.from.x + m.fx) / 2, y: (m.from.y + m.fy) / 2 - 18 }, { x: m.fx, y: m.fy }], "#b4ff8a", 3.5); g.setLineDash([]); }
      const at = m.fx == null ? m : { x: m.fx, y: m.fy };
      ring(g, at.x, at.y, 19 + beat, "#04202ccc", 6); ring(g, at.x, at.y, 19 + beat, "#ffe45c", 3);
      if (v.meals.length > 1) words(g, "" + m.k, at.x + 16, at.y - 16, 16, "#fff6a0");
    }
    // How far the frog can leap from the last one shown. What lies inside is for the eye to follow.
    const tip = shown[shown.length - 1];
    if (more && tip.fx != null) { g.setLineDash([3, 9]); g.lineDashOffset = -s.real * 16; ring(g, tip.fx, tip.fy, REACH.leap * (s.pieces.includes("hop") ? 1.5 : 1), "#b4ff8a99", 2); g.setLineDash([]); }
    const said = new Set();
    for (const e of v.ev) {
      if (e.kind === "sting" || e.kind === "taken" && e.what === "frog") { ring(g, e.x, e.y, 30 + beat, "#ff3552", 5); if (!said.has("sting")) { said.add("sting"); words(g, e.kind === "sting" ? "stung!" : "taken!", clamp(e.x, 40, 360), e.y - 40 < 250 ? e.y + 40 : e.y - 40, 17, "#ff8a96"); } }
      else if (e.kind === "splash" && e.what !== "frog") ring(g, e.x, e.y, 14 + beat, e.what === "light" ? "#ff9aa5" : "#8fd8ff", 3);
      else if (e.kind === "robbed") ring(g, e.x, e.y, 18, "#ff9aa5", 3);
      else if (e.kind === "join" || e.kind === "bull" || e.kind === "fight" || e.kind === "burn" || e.kind === "crush") ring(g, e.x, e.y, 22 + beat, e.kind === "join" ? "#ffd75e" : "#c58bff", 3);
    }
  }
  if (no) words(g, no, 200, clamp(f.by - 60, 180, 700), 16, "#ff9aa5");
  if (f) { ring(g, f.ax, f.ay, 11, "#ffffffcc", 2); disc(g, f.ax, f.ay, 3, "#fff"); g.setLineDash([2, 9]); line(g, [{ x: f.ax, y: f.ay }, { x: f.bx, y: f.by }], "#ffffff55", 2.5); g.setLineDash([]); ring(g, f.bx, f.by, 30, "#ffffff70", 2); }
  for (const q of s.tongues) {
    const p = (s.t - q.t) / .3; if (p < 0 || p > 1) continue;
    const k = Math.sin(Math.min(1, p * 1.15) * Math.PI), x = mix(q.x, q.tx, k), y = mix(q.y, q.ty, k) - 10 * k;
    line(g, [{ x: q.x, y: q.y - 4 }, { x, y }], "#ff7fa0", 6); disc(g, x, y, 7, "#ff9ab4"); glow(g, x, y, 24, "#fff6a0", .8);
  }
  g.restore();
  if (!s.ask) { status(g, s); held(g, s); }
  if (!f && s.phase === "still") hints(g, s);
  // The very first fold is shown by a light that goes from the firefly to the frog.
  if (!s.caught && s.stage === 0 && !f && s.phase === "still") {
    const a = s.th.find(q => q.k === "light"), b = s.th.find(q => q.k === "frog");
    if (a && b) { const t = (s.real * .7) % 1.4, p = Math.min(1, t), u = p * p * (3 - 2 * p), x = mix(a.x, b.x, u), y = mix(a.y, b.y, u); g.setLineDash([2, 10]); line(g, [a, b], "#ffffff55", 3); g.setLineDash([]); ring(g, a.x, a.y, 22, "#ffffffaa", 2); glow(g, x, y, 34, "#ffffff", .8); disc(g, x, y, 9, "#ffffffcc"); }
  }
  if (s.phase === "beat" && s.chain && s.chain.links.length > 1) {
    // The count climbs, bigger with every link, then the whole fold is paid at once.
    const c = s.chain, done = c.links.slice(0, c.i), last = done[done.length - 1];
    if (last) {
      const all = c.i === c.links.length, sum = all ? c.gain : done.reduce((t, l) => t + l.pay, 0), pop = 1 + .35 * Math.max(0, 1 - (s.pt - last.at) * 8);
      words(g, "×" + last.k, 200, 186, Math.min(64, 26 + done.length * 4.5) * pop, "#ffe45c");
      words(g, "+" + sum.toLocaleString("en-US"), 200, 240, Math.min(70, 22 + done.length * 3 + (all ? 16 : 0)) * pop, all ? "#ffffff" : "#eaffc0");
    }
  }
  const won = s.phase === "won" ? Math.min(1, s.pt * 5) : 0;
  if (won) { g.globalAlpha = won * .55; g.fillStyle = "#04031a"; g.fillRect(L, T, R - L, B - T); g.globalAlpha = 1; }
  // The carp leaps over the dimmed pond, and the words stay on top of the carp.
  leap(g, s);
  if (won) {
    g.globalAlpha = won;
    words(g, "Pond " + (s.stage + 1) + " fed", 200, 380, 34, "#fff6d0"); words(g, s.spare ? s.spare + (s.spare === 1 ? " fold" : " folds") + " to spare: +" + (s.spare * 250 * (s.stage + 1)).toLocaleString("en-US") : "Just before dawn", 200, 424, 18, "#b7c6ff"); g.globalAlpha = 1;
  }
}
const koi = () => sticker("koi", 340, 160, g => {
  g.translate(188, 80);
  g.beginPath(); g.moveTo(110, 0); g.bezierCurveTo(70, -52, -40, -44, -100, 0); g.bezierCurveTo(-40, 44, 70, 52, 110, 0); g.fillStyle = "#e8622c"; g.fill();
  oval(g, 30, -10, 34, 20, .3, "#fff0dc"); oval(g, -38, 12, 24, 15, -.4, "#fff0dc"); oval(g, 40, 46, 30, 11, .8, "#ff9a55cc"); oval(g, 40, -46, 30, 11, -.8, "#ff9a55cc");
  for (const y of [-17, 17]) { disc(g, 82, y, 8, "#ffe9a0"); disc(g, 84, y, 5, "#160b20"); disc(g, 86, y - 2, 1.6, "#fff"); }
});
function carp(g, x, y, a, size, wag) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(size, size);
  g.beginPath(); g.moveTo(-92, wag * .4); g.quadraticCurveTo(-150, wag - 56, -178, wag - 34); g.quadraticCurveTo(-140, wag, -178, wag + 38); g.quadraticCurveTo(-150, wag + 56, -92, wag * .4); g.fillStyle = "#ff9a55"; g.fill();
  g.drawImage(koi(), -188, -80, 340, 160); g.restore();
}
// The leap: out of the pond at the meal, over across the whole night, and back under.
function leap(g, s) {
  const c = s.leap; if (!c) return;
  const u = clamp(c.t / LEAP, 0, 1), dim = Math.min(1, c.t * 9, (1 - u) * 4);
  g.globalAlpha = .55 * dim; g.fillStyle = "#04031a"; g.fillRect(-20, -20, 440, 800); g.globalAlpha = 1;
  const at = v => { const high = Math.sin(clamp(v, 0, 1) * Math.PI); return { x: mix(c.x, 200, high) + c.dir * (v - .5) * 330, y: mix(c.y + 230, 330, Math.pow(high, .7)) }; };
  const p = at(u), q = at(u + .02), a = Math.atan2(q.y - p.y, q.x - p.x), size = 1.1 + .55 * Math.sin(u * Math.PI);
  for (let i = 1; i < 22; i++) { const v = u - i * .018; if (v < 0) break; const w = at(v), spread = i * 2.4; g.globalAlpha = (1 - i / 22) * dim; disc(g, w.x + Math.sin(i * 7.3) * spread, w.y + Math.cos(i * 4.1) * spread + i * i * .14, 5 - i * .16, i % 3 ? "#bffaf0" : "#ffe9a0"); }
  g.globalAlpha = 1; glow(g, p.x, p.y, 150 * size, "#ff9a40", .55 * dim); carp(g, p.x, p.y, a, size, Math.sin(c.t * 22) * 28);
}
function drawCard(g, it, x, y, r, s) {
  const k = r / 30;
  g.save(); g.translate(x, y); g.scale(k, k);
  const fly = (a, b, n = 1) => flyBody(g, s, { n, id: 3 }, a, b), frog = (a, b, n = 1) => frogBody(g, { ...s, th: [] }, { n, id: 2 }, a, b), wasp = (a, b) => waspBody(g, s, { k: "wasp", id: 4, n: 1 }, a, b, -.5);
  if (it.id === "lantern") fly(0, 0, 3);
  else if (it.id === "chorus") { fly(-14, 6); fly(14, 6); fly(0, -13); }
  else if (it.id === "stones") stoneBody(g, 0, 0);
  else if (it.id === "hot") { line(g, [{ x: -24, y: 22 }, { x: 24, y: -22 }], "#ff8a4a", 7); glow(g, 0, 0, 34, "#ff7a3a", .8); wasp(8, 8); }
  else if (it.id === "trout") { oval(g, -2, 4, 20, 10, -.2, "#7fd8ff"); g.beginPath(); g.moveTo(-18, 6); g.lineTo(-30, -4); g.lineTo(-30, 18); g.closePath(); g.fillStyle = "#7fd8ff"; g.fill(); disc(g, 11, 0, 3, "#06233a"); wasp(16, -16); }
  else if (it.id === "still") { for (let i = 0; i < 2; i++) box(g, -13 + i * 17, -18, 9, 36, 4, "#c9b6ff"); }
  else if (it.id === "carp") { g.scale(.2, .2); carp(g, 10, 0, -.5, 1, 14); }
  else if (it.id === "nest") { for (let i = 0; i < 3; i++) oval(g, 0, 14 + i * 4 - 4, 26 - i * 4, 8, 0, "#8a6a3a"); fly(-9, -2); fly(10, 0); }
  else if (it.id === "spawn") { frog(-11, 8); frog(12, -8); }
  else if (it.id === "hop") { frog(8, 6); g.setLineDash([3, 5]); g.beginPath(); g.moveTo(-28, 16); g.quadraticCurveTo(-14, -32, 4, -14); g.strokeStyle = "#dfffd0"; g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
  else if (it.id === "dew") { g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(22, 6, 0, 18); g.quadraticCurveTo(-22, 6, 0, -24); g.fillStyle = "#9ff5e8"; g.fill(); fly(0, 2); }
  else if (it.id === "glutton") frog(0, 2, 2);
  g.restore();
}
const splashes = (k, e, color, n = 12) => { k.burst(e.x, e.y, color, { n, speed: 200, size: 4 }); k.ring(e.x, e.y, 42, color, 3, .4); };
const FX = {
  grab(k, e) { k.sound("swish", .15); k.ring(e.x, e.y, 30, "#ffffff", 3, .25); k.buzz(5); },
  rustle(k) { k.sound("swish", .05); },
  letgo(k, e) { k.sound("drop", 2, .08); k.ring(e.x, e.y, 34, "#9ff5e8", 2, .4); },
  lit(k, e) { if (e.n > 1) k.sound("chord", [e.n * 2 + 1, e.n * 2 + 3, e.n * 2 + 6].slice(0, Math.min(3, e.n)), .11, .03); else k.sound("pluck", 7, .12); k.buzz(6 * e.n); },
  warn(k) { k.sound("thud", .1); k.buzz(18, 30, 18); },
  meal(k, e) { const i = Math.min(12, e.i); k.sound("note", 2 + i * 2, .26, .4); k.sound("gulp", .2 + i * .1); splashes(k, e, "#eaff70", 8 + i * 4); k.ring(e.x, e.y, 30 + i * 9, "#ffe45c", 2 + i * .6, .4); k.say(e.x, e.y - 28, "+" + e.v, "#eaffc0", 16 + i * 2); k.shake(1 + i * 1.3); k.buzz(6 + i * 3); },
  feast(k, e) {
    const n = Math.min(8, e.n); if (n < 2) return;
    k.sound("chord", [5, 7, 9, 12, 14, 17].slice(0, Math.min(6, n + 1)), .11, .05); k.flash("#fff2a0", .05 + .03 * n); k.ring(e.x, e.y, 80 + n * 30, "#ffe45c", 7, .6); k.burst(200, 240, "#fff3a0", { n: n * 14, speed: 260 + n * 40, size: 6, life: .9, pull: 200 }); k.shake(4 + n * 2); k.buzz(20, 40, 30);
  },
  sting(k, e) { k.sound("bad"); k.shake(14); k.flash("#ff2f48", .3); splashes(k, e, "#ff5668", 24); k.say(e.x, e.y + 40, "Stung!", "#ff9aa5", 26); k.buzz(80); },
  splash(k, e) { k.sound("drop", e.what === "frog" ? 3 : -2, .24); splashes(k, e, "#bffaf0", 16); if (e.what !== "frog" && e.what !== "light") k.sound("thud", .4); },
  rise(k, e) { k.sound("bad"); k.shake(12); splashes(k, e, "#ff5668", 30); k.say(200, 330, "She rises again. Once more!", "#ffb0b8", 22); },
  burn(k, e) { k.sound("snap", .5); splashes(k, e, "#ff9a3d", 16); },
  crush(k, e) { k.sound("thud", .8); splashes(k, e, "#c9d2e6", 16); k.shake(5); },
  fight(k, e) { k.sound("snap", .9); k.sound("chord", [6, 11], .12, .05); splashes(k, e, "#d9a8ff", 26); },
  join(k, e) { k.sound("chord", [e.n + 6, e.n + 9, e.n + 13], .12, .06); splashes(k, e, "#ffd75e", 10 + e.n * 3); k.say(e.x, Math.max(180, e.y - 30), "lantern " + e.n, "#ffe27a", 18); },
  bull(k, e) { k.sound("gulp", .9); k.sound("thud", .5); splashes(k, e, "#b4e04a", 20); k.say(e.x, e.y - 36, "huge", "#d8ff7a", 20); },
  robbed(k, e) { k.sound("drop", -6, .2); splashes(k, e, "#ff9aa5", 10); },
  heron(k, e) { k.sound("swish", 1); k.sound("thud", .9); k.shake(10); for (let i = 0; i < 3; i++) k.ring(e.x, e.y, 70 + i * 22, "#ffd0d8", 5 - i, .5); k.say(Math.max(70, Math.min(330, e.x)), Math.max(196, e.y), "HERON", "#ffd0d8", 30); },
  taken(k, e) { splashes(k, e, "#ff9aa5", 14); },
  grow(k, e) { k.sound("note", 9, .14, .3); splashes(k, e, "#9ff5e8", 8); },
  fade(k, e) { k.sound("drop", -8, .14); splashes(k, e, "#5a6a90", 8); },
  arrive(k, e) { k.sound(e.what === "wasp" ? "tick" : "pluck", e.what === "wasp" ? .12 : 11, .08); k.ring(e.x, e.y, 34, e.what === "wasp" ? "#ff6a7a" : "#eaff90", 2, .4); },
  gather(k) { k.sound("chord", [12, 16, 19, 24], .12, .09); k.say(200, 330, "Gathered! Each worth ×" + SWELL, "#eaff90", 26); k.buzz(20, 30, 20); },
  carp(k, e) { k.sound("chord", [0, 4, 7, 12, 16, 19], .1, .05); k.sound("thud", 1); k.sound("swish", 1); k.shake(12); k.flash("#ffd080", .18); splashes(k, e, "#bffaf0", 30); k.say(200, 330, "THE CARP!", "#ffe9b0", 44); k.buzz(40, 30, 60); },
  cleared(k, e) { k.sound("chord", [5, 9, 12, 16, 19], .13, .1); k.flash("#fff2c0", .16); for (let i = 0; i < 4; i++) k.burst(70 + i * 87, 500, "#eaff90", { n: 14, speed: 240, size: 5, dir: -Math.PI / 2, wide: 1.4, pull: 300, life: 1.2 }); k.buzz(30, 40, 60); },
  pond(k) { k.sound("swish", .5); k.sound("chord", [7, 11], .08, .09); },
  offer(k) { k.sound("chord", [7, 12], .06, .08); },
  chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },

};

export default {
  id: "pleat", name: "Fold", how: "Fold the pond. Land fireflies on frogs.", tip: "A frog that catches leaps on to the next firefly. Each catch in a row counts for more.", tint: "#0e5566",
  music: { root: 2, bpm: 84 }, bloom: .3, cover: .798, demo: 1, unseen: ["rand", "k", "tongues", "was", "went"],
  ladder: LADDER,
  begin(s) {
    Object.assign(s, { pieces: [], taken: [], turns: 0, slapAt: -9, grabAt: -9, stillAt: -9, longest: 0, chain: null, owed: 0, ids: 1, fold: null, meals: 0, kills: 0, robbed: 0, spare: 0, sore: 0, was: null, slap: null, tongues: [], went: [], words: 0, leap: null, caught: false, meter: 0, heat: .12 });
    s.laws = nights(s.r);
    layout(s, 0);
  },
  step, draw,
  chosen: choose,
  card: drawCard,
  tally: s => ({ pond: s.stage + 1, meals: s.meals, kills: s.kills, folds: s.folds, turns: s.turns }),
  build: s => [...s.pieces],
  players: PLAYERS, hand,
  // Folds made by habit, without a look at the pond.
  tricks: Object.fromEntries([
    ["fold the corners in", [[12, 142, 200, 445], [388, 142, 200, 445], [388, 748, 200, 445], [12, 748, 200, 445]]],
    ["fold in half", [[200, 744, 200, 160], [200, 146, 200, 730], [14, 445, 370, 445], [386, 445, 30, 445]]],
    ["fold up", [[200, 744, 200, 450], [200, 744, 200, 300]]],
  ].map(([name, folds]) => [name, (s, m) => { const [x, y, X, Y] = folds[Math.floor(m.n / 90) % folds.length], k = m.n % 90, q = Math.max(0, Math.min(1, (k - 10) / 40)); return { down: k < 60, x: x + (X - x) * q, y: y + (Y - y) * q }; }])),
  moves(s, input, r) {
    if (s.phase !== "still") return [{ path: [[.2, null, null]], lift: true }];
    const all = folds(boardFor(s), 8), list = [];
    while (all.length && list.length < 24) { const [ax, ay, bx, by] = all.splice(r.int(all.length), 1)[0]; list.push({ path: [[0, ax, ay], [.3, bx, by], [.34, bx, by]], lift: true }); }
    return list;
  },
  worth: s => s.got / s.goal * 300 + s.stage * 500 + s.th.filter(q => q.k === "frog").length * 40 - (s.most - s.folds < 0 ? 100 : 0),
  fx: FX,
};
