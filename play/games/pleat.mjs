// The pond is a sheet of paper. Take hold of it anywhere and put that spot somewhere else: it
// folds along the line half way between, and whatever was lifted lands mirrored on the far side.
// The paper stays shut. Fold it again and the count of catches carries on; tap to open it, keep
// the light and get a fresh pond. The night is counted in folds and a fresh pond costs three of
// them, so the question each time is whether the next fold is worth more on this pile or not. A sting loses the pile, and paper left alone springs open for half. After each fold the
// wasps fly the way their arrows said and a new one slips in where its ring showed.
import { Math } from "../kit/maths.mjs";
import { TAU, clamp, mix, random, tenth } from "../kit/run.mjs";
import { deal, offer } from "../kit/journey.mjs";
import { box, disc, glow, line, ring, text, eyes } from "../kit/ink.mjs";

export const L = 10, R = 390, T = 140, B = 750;
const SHORT = 30, FLAP = .26, BEAT = .34, OPEN = .42, LEAP = 1.3, MID = (T + B) / 2;
export const REACH = { meal: 30, sting: 28, pair: 30, frogs: 28, stone: 34, big: 12, leap: 74 };
// How many folds the paper takes before it must open, how long it waits for the next one, how much
// longer while a finger is already on it, how many folds a night holds, what a fresh pond costs of them,
// how many fireflies one lantern holds, how long a run of catches wakes the carp.
export const DEPTH = 3, SPRING = 3, GRACE = 1.5, CARP = 8, NIGHT = 24, FRESH = 3, WASPS = 6, LANTERN = 5;
// `goal` is in catches' worth: a run of n catches is worth n(n+1)/2. Set on paper: a short-sighted
// player banked about 500 a night in pleat.test.mjs, so the late ponds ask for more than that until
// their night eases it. No full run has measured them yet.
export const STAGES = [
  { goal: 80, lights: 16, wasps: 0 },
  { goal: 180, lights: 16, wasps: 1 },
  { goal: 280, lights: 16, wasps: 1 },
  { goal: 380, lights: 17, wasps: 1 },
  { goal: 480, lights: 17, wasps: 2 },
  { goal: 560, lights: 18, wasps: 2 },
  { goal: 640, lights: 18, wasps: 2 },
  { goal: 500, lights: 18, wasps: 1 },
];
// Each pond between the second and the last has its own night, shuffled every run and told before
// the draft, so no piece is right everywhere. `ease` scales the goal to what the night allows.
export const LAWS = {
  heron: { name: "The heron", line: "Every second fold it takes all in the marked ring.", ease: .9 },
  stiff: { name: "Stiff paper", line: "Only the smaller part of the paper will lift.", ease: .8 },
  murk: { name: "Murky night", line: "A lone firefly gives no light, but keeps the count going.", ease: .75 },
  lean: { name: "Dry week", line: "One frog fewer on this pond.", ease: .75 },
  swarm: { name: "Wasp nest", line: "Two wasps slip in with every fold.", ease: .8 },
  queen: { name: "The wasp queen", line: "Fold her off the pond into the water. Twice.", ease: .9 },
};
const NIGHTS = ["heron", "stiff", "murk", "lean", "swarm"];
export function nights(r) {
  const left = [...NIGHTS], out = ["", ""];
  while (out.length < 7) out.push(left.splice(r.int(left.length), 1)[0]);
  return [...out, "queen"];
}
export const PIECES = [
  { id: "chorus", name: "Chorus", line: "Every shut paper starts its count at 3, not 1.", tint: "#ff8fb0" },
  { id: "slow", name: "Damp paper", line: "The paper waits 5 seconds before it springs open.", tint: "#9ff5e8" },
  { id: "deep", name: "Fine paper", line: "The paper takes a fourth fold before it must open.", tint: "#c9b6ff" },
  { id: "tough", name: "Waxed paper", line: "A sting still keeps half the light you hold.", tint: "#ffd75e" },
  { id: "spare", name: "Long night", line: "Six more folds every night.", tint: "#d8ff5c" },
  { id: "stones", name: "Stones", line: "Two stones on each pond. A wasp you fold onto one counts as a catch.", tint: "#b9c3d8" },
  { id: "hot", name: "Burning crease", line: "Wasps the crease runs through burn, and count as catches.", tint: "#ff8a4a" },
  { id: "trout", name: "Trout", line: "A wasp you drop in the water counts as a catch.", tint: "#7fd8ff" },
  { id: "spawn", name: "Fourth frog", line: "A fourth frog on every pond.", tint: "#6fe05c" },
  { id: "hop", name: "Long legs", line: "Frogs leap half as far again from firefly to firefly.", tint: "#9dff9a" },
  { id: "glutton", name: "Glutton", line: "A frog that eats three grows huge: it eats wasps.", tint: "#b4e04a" },
];
const SLOTS = 3;
export const LADDER = [
  "Wasps fly much further each fold.",
  "The paper springs open a second sooner.",
  "Every night is four folds shorter.",
  "The heron hunts every pond.",
  "A stung frog stays gone for the whole pond.",
  "Paper that springs open by itself pays nothing.",
];

/* The rules of one fold. Pure: a board and a crease in, the next board and what happened out.
   The game, the preview under the thumb and every simulated player call these. */

export function crease(ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  return { mx: (ax + bx) / 2, my: (ay + by) / 2, nx: dx / len, ny: dy / len, len };
}
export const side = (c, p) => (p.x - c.mx) * c.nx + (p.y - c.my) * c.ny;
export function over(c, p, turn = 1) { const d = side(c, p), k = (1 - Math.cos(turn * Math.PI)) * d; return { x: p.x - k * c.nx, y: p.y - k * c.ny }; }
const SHEET = [{ x: L, y: T }, { x: R, y: T }, { x: R, y: B }, { x: L, y: B }];
// The part of one layer of paper on one side of a crease.
export function cut(c, keep, poly = SHEET) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = side(c, a) * keep, db = side(c, b) * keep;
    if (da >= 0) out.push({ x: a.x, y: a.y });
    if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  }
  return out;
}
const area = pts => Math.abs(pts.reduce((t, p, i) => { const q = pts[(i + 1) % pts.length]; return t + p.x * q.y - q.x * p.y; }, 0)) / 2;
// The layers after a fold: what stays, and what lands on top.
function layered(layers, c) {
  const out = [];
  for (const p of layers) {
    const stay = cut(c, 1, p), lift = cut(c, -1, p);
    if (stay.length > 2 && area(stay) > 200) out.push(stay);
    if (lift.length > 2 && area(lift) > 200) out.push(lift.map(q => over(c, q)));
  }
  return out;
}

// Why this crease cannot be made, or nothing.
export function refused(b, c) {
  if (b.law !== "stiff") return "";
  const layers = b.shut?.layers ?? [SHEET], sum = keep => layers.reduce((t, p) => t + area(cut(c, keep, p)), 0);
  return sum(-1) > sum(1) * 1.04 ? "Too stiff: lift the smaller part" : "";
}
const has = (b, id) => b.pieces.includes(id);
export const depthOf = b => DEPTH + (has(b, "deep") ? 1 : 0);
export const springOf = b => (has(b, "slow") ? 5 : SPRING) - (b.lv > 1 ? 1 : 0);
// A firefly is worth ten on the first pond, twenty on the second, and so on: the nights get richer.
export const worthOf = (b, n) => n * n * b.rich;
const near = (a, p, r) => { const dx = a.x - p.x, dy = a.y - p.y; return dx * dx + dy * dy <= r * r; };
const mealReach = (b, f) => REACH.meal + (f.n > 1 ? REACH.big : 0);
const stingReach = f => REACH.sting + (f.n > 1 ? REACH.big : 0);
export const waspStep = b => b.lv > 0 ? 104 : 80;
const hunter = q => q.k === "wasp" || q.k === "queen";

// Everything that is touching, meets.
function touch(b, out) {
  const th = b.th, gone = x => x.gone = true, live = k => th.filter(q => q.k === k && !q.gone);
  const prize = (x, y) => out.meals.push({ x, y, v: b.rich, wasp: true });
  for (const st of live("stone")) for (const q of th) if (!q.gone && (q.k === "wasp" || q.k === "light") && near(st, q, REACH.stone)) { gone(q); out.ev.push({ kind: "crush", what: q.k, x: st.x, y: st.y }); if (q.k === "wasp") { out.kills++; prize(st.x, st.y); } }
  const wasps = live("wasp");
  for (let i = 0; i < wasps.length; i++) for (let j = i + 1; j < wasps.length; j++) { const a = wasps[i], c = wasps[j]; if (a.gone || c.gone || !near(a, c, REACH.pair)) continue; gone(a); gone(c); out.kills += 2; out.ev.push({ kind: "fight", x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }); }
  const sting = (f, w) => {
    if (f.n > 1 && w.k === "wasp") { gone(w); out.kills++; prize(f.x, f.y); }
    else { gone(f); out.stung++; out.struck.push(f.id); out.ev.push({ kind: "sting", x: f.x, y: f.y }); }
  };
  for (const f of live("frog")) for (const q of th) if (!f.gone && !q.gone && hunter(q) && near(f, q, stingReach(f))) sting(f, q);
  const frogs = live("frog");
  for (let i = 0; i < frogs.length; i++) for (let j = i + 1; j < frogs.length; j++) { const a = frogs[i], c = frogs[j]; if (a.gone || c.gone || !near(a, c, REACH.frogs)) continue; gone(c); a.n = Math.min(3, a.n + c.n); out.ev.push({ kind: "bull", x: a.x, y: a.y }); }
  const lights = live("light");
  for (let i = 0; i < lights.length; i++) for (let j = i + 1; j < lights.length; j++) { const a = lights[i], c = lights[j]; if (a.gone || c.gone || !near(a, c, REACH.pair)) continue; gone(c); a.n = Math.min(LANTERN, a.n + c.n); out.ev.push({ kind: "join", x: a.x, y: a.y, n: a.n }); }
  // Catching. Then each frog that caught leaps on to the nearest firefly in reach, and again,
  // until there is none: one good catch can run across the whole pond.
  const eat = (f, q, from) => {
    q.gone = true; f.fed = (f.fed || 0) + 1;
    out.meals.push({ x: f.x, y: f.y, fx: q.x, fy: q.y, v: b.law === "murk" && q.n < 2 ? 0 : worthOf(b, q.n), n: q.n, by: f.id, from });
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
    for (const w of th) if (!f.gone && !w.gone && hunter(w) && near(f, w, stingReach(f))) sting(f, w);
  }
  for (const q of live("light")) for (const w of th) if (!q.gone && !w.gone && hunter(w) && near(w, q, REACH.sting)) { gone(q); out.ev.push({ kind: "robbed", x: q.x, y: q.y }); }
}

// Where a wasp means to go: the nearest frog small enough to sting.
export function aim(b, w, step = waspStep(b)) {
  let best = null, d = 1e9;
  for (const q of b.th) if (!q.gone && q.k === "frog" && q.n < 2) { const e = Math.hypot(q.x - w.x, q.y - w.y); if (e < d) { d = e; best = q; } }
  if (!best) return { x: w.x, y: w.y };
  const far = Math.min(d, w.k === "queen" ? step * .6 : step) / (d || 1);
  return { x: tenth(w.x + (best.x - w.x) * far), y: tenth(w.y + (best.y - w.y) * far) };
}

// The frogs a wasp will reach with the next fold unless they are moved.
export function threatened(b) {
  const to = b.th.filter(hunter).map(w => ({ k: w.k, ...aim(b, w) })), met = new Set();
  // Two wasps that meet on the way in kill each other first, as they do in a fold.
  for (let i = 0; i < to.length; i++) for (let j = i + 1; j < to.length; j++) if (!met.has(i) && !met.has(j) && to[i].k === "wasp" && to[j].k === "wasp" && near(to[i], to[j], REACH.pair)) met.add(i).add(j);
  return b.th.filter(f => f.k === "frog" && f.n < 2 && to.filter((p, i) => !met.has(i)).some(p => near(f, p, REACH.sting + 4))).map(f => ({ id: f.id, x: f.x, y: f.y }));
}

// One fold of the paper. The paper stays shut afterwards; `opened` lets it go.
export function beat(b, c) {
  const flat = !b.shut, was = b.shut ?? { depth: 0, count: 0, held: 0, base: b.th, layers: [SHEET] };
  const shut = { ...was, depth: was.depth + 1, layers: c ? layered(was.layers, c) : was.layers };
  const th = b.th.map(q => ({ ...q })), next = { ...b, th, shut, heron: b.heron && { ...b.heron } };
  if (flat) shut.base = b.th.map(q => ({ ...q }));
  const out = { b: next, ev: [], meals: [], kills: 0, stung: 0, struck: [], gain: 0, steps: [], end: "" };
  // What was lifted lands mirrored, and stays while the paper is shut.
  if (c) for (const q of th) {
    if (q.k === "stone") continue;
    const d = side(c, q);
    if (has(b, "hot") && q.k === "wasp" && Math.abs(d) < 30) { q.gone = true; out.ev.push({ kind: "burn", what: q.k, x: q.x, y: q.y }); out.kills++; out.meals.push({ x: q.x, y: q.y, v: b.rich, wasp: true }); continue; }
    if (d >= 0) continue;
    q.x = tenth(q.x - 2 * d * c.nx); q.y = tenth(q.y - 2 * d * c.ny);
    if (q.x >= L && q.x <= R && q.y >= T && q.y <= B) continue;
    out.ev.push({ kind: "splash", what: q.k, x: clamp(q.x, L, R), y: clamp(q.y, T, B) });
    // A frog swims back to the edge. Everything else is gone.
    if (q.k === "frog") { q.x = clamp(q.x, L + 22, R - 22); q.y = clamp(q.y, T + 22, B - 22); continue; }
    if (q.k === "queen" && q.n > 1) { q.n--; q.x = 200; q.y = MID; out.ev.push({ kind: "rise", x: q.x, y: q.y }); continue; }
    q.gone = true;
    if (q.k !== "light") { out.kills++; if (has(b, "trout")) out.meals.push({ x: clamp(q.x, L + 10, R - 10), y: clamp(q.y, T + 10, B - 10), v: b.rich, wasp: true }); }
  }
  touch(next, out);
  // Only what the fold itself does counts. A wasp that flies into a stone or a huge frog afterwards
  // is gone, but it is no catch: an empty fold never adds to the count.
  const made = out.meals.length;
  // The wasps all fly at once, the way they would have been drawn.
  const to = th.map(w => hunter(w) && !w.gone ? aim(next, w) : null);
  th.forEach((w, i) => { if (to[i]) { out.steps.push({ id: w.id, k: w.k, x: w.x, y: w.y, tx: to[i].x, ty: to[i].y }); w.x = to[i].x; w.y = to[i].y; } });
  touch(next, out);
  // What the ring showed slips in, even into an open mouth.
  for (const q of b.coming) th.push({ ...q, home: { x: q.x, y: q.y } });
  next.coming = [];
  touch(next, out);
  const h = next.heron;
  if (h && --h.in <= 0) {
    out.ev.push({ kind: "heron", x: h.x, y: h.y });
    for (const q of th) if (!q.gone && q.k !== "stone" && q.k !== "queen" && near(h, q, h.r)) { q.gone = true; out.ev.push({ kind: "taken", what: q.k, x: q.x, y: q.y }); if (q.k === "frog") { out.stung++; out.struck.push(q.id); } if (q.k === "wasp") out.kills++; }
    h.struck = true;
  }
  out.meals.length = made;
  next.th = th.filter(q => !q.gone);
  // The count carries on through every fold until the paper opens: the k-th catch counts k times.
  const start = was.count + (flat && has(b, "chorus") ? 2 : 0);
  out.meals.forEach((q, i) => { q.k = start + i + 1; q.pay = q.v * q.k; });
  out.gain = out.meals.reduce((t, q) => t + q.pay, 0);
  shut.count = out.meals.length ? start + out.meals.length : was.count;
  shut.held = was.held + out.gain;
  shut.struck = [...(was.struck ?? []), ...out.struck];
  next.queen = next.th.some(q => q.k === "queen");
  next.left = b.left - 1;
  out.end = out.stung ? "sting" : shut.depth >= depthOf(b) || next.left <= 0 ? "full" : "";
  return out;
}
// What the light in the shut paper is worth if it opens now, and why it opens.
export function pays(b, how) {
  const held = b.shut?.held ?? 0;
  if (how === "sting") return has(b, "tough") ? Math.floor(held / 2) : 0;
  if (how === "spring") return b.lv > 5 ? 0 : Math.floor(held / 2);
  return held;
}
// The paper opens: whatever was not caught flies back to where it was, a stung frog too. Wasps
// that slipped in stay.
export function opened(b, how = "tap") {
  const now = new Map(b.th.map(q => [q.id, q])), th = [];
  for (const q of b.shut.base) {
    const n = now.get(q.id); now.delete(q.id);
    if (q.k === "frog") { if (b.lv < 5 || !b.shut.struck?.includes(q.id)) th.push({ ...q }); } else if (n) th.push({ ...q, n: n.n });
  }
  for (const q of now.values()) if (q.k === "wasp") th.push({ id: q.id, k: q.k, n: 1, ...(q.home ?? { x: q.x, y: q.y }) });
  return { ...b, th, shut: null, got: b.got + pays(b, how), left: Math.max(0, b.left - FRESH), queen: th.some(q => q.k === "queen") };
}
export const cleared = b => !b.shut && b.got >= b.goal && !b.queen;
export const boardOf = s => ({ rich: 10 * (s.stage + 1), th: s.th, coming: s.coming, pieces: s.pieces, law: s.law, lv: s.level, shut: s.shut, left: s.left, heron: s.heron, got: s.got, goal: s.goal, queen: s.queen });
export const boardFor = s => boardOf(s);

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
// The rings on the water: the wasps that will slip in with the next fold.
export function promise(s) {
  if (!s.stage) return;
  let count = s.th.filter(q => q.k === "wasp").length + s.coming.length;
  for (let i = 0; i < (s.law === "swarm" ? 2 : 1) && count < WASPS; i++, count++) s.coming.push(thing(s, "wasp", spot(s, [...s.th.filter(q => q.k === "frog"), ...s.coming], 170)));
}
// Fireflies come back to the pond between one shut paper and the next.
export function refill(s) {
  const st = STAGES[s.stage];
  for (let i = s.th.filter(q => q.k === "light").length; i < st.lights; i++) {
    const mates = s.th.filter(q => q.k === "light");
    let p = spot(s, s.th, 64);
    // Fireflies like company: some come out close to one that is already there.
    if (mates.length && s.r() < .35) { const q = s.r.pick(mates), a = s.r() * TAU; p = { x: tenth(clamp(q.x + Math.cos(a) * 62, L + 30, R - 30)), y: tenth(clamp(q.y + Math.sin(a) * 62, T + 34, B - 34)) }; }
    s.th.push(thing(s, "light", p));
  }
}
function mark(s) {
  const some = s.th.filter(q => q.k === "frog" || q.k === "light"), q = some.length ? s.r.pick(some) : { x: 200, y: MID };
  s.heron = { x: tenth(clamp(q.x + s.r.in(-30, 30), L + 50, R - 50)), y: tenth(clamp(q.y + s.r.in(-30, 30), T + 50, B - 50)), r: 80, in: 2 };
}
export const nightOf = s => NIGHT + (s.pieces.includes("spare") ? 6 : 0) - (s.level > 2 ? 4 : 0);
export function layout(s, stage) {
  const st = STAGES[stage], law = s.laws[stage];
  Object.assign(s, { stage, th: [], coming: [], shut: null, got: 0, law, heron: null, queen: false, phase: "still", pt: 0, view: null, lost: "" });
  s.left = s.most = nightOf(s);
  s.goal = goalOf(s, stage);
  if (s.pieces.includes("stones")) for (let i = 0; i < 2; i++) s.th.push(thing(s, "stone", spot(s, s.th, 150, T + 120, B - 120)));
  if (stage === 0) {
    // The first pond teaches: the same three frogs, and a short run to start with.
    for (const [x, y] of [[118, 610], [286, 330], [110, 300]]) s.th.push(thing(s, "frog", { x, y }));
    for (const [x, y] of [[282, 600], [120, 540], [154, 486], [214, 448]]) s.th.push(thing(s, "light", { x, y }));
  } else {
    for (let i = 0; i < Math.max(2, 3 + (s.pieces.includes("spawn") ? 1 : 0) - (law === "lean" ? 1 : 0)); i++) s.th.push(thing(s, "frog", spot(s, s.th, 120, T + 70, B - 70)));
    for (let i = 0; i < st.wasps; i++) s.th.push(thing(s, "wasp", spot(s, s.th.filter(q => q.k === "frog"), 210)));
    if (law === "queen") { s.th.push(thing(s, "queen", spot(s, s.th.filter(q => q.k === "frog"), 220), { n: 2 })); s.queen = true; }
  }
  refill(s);
  if (law === "heron" || (s.level > 3 && stage > 0)) mark(s);
  promise(s);
}
export const nextLaw = (s, stage) => s.laws[stage] || (s.level > 3 ? "heron" : "");
export const goalOf = (s, stage) => 10 * (stage + 1) * Math.round(STAGES[stage].goal * (LAWS[s.laws[stage]]?.ease ?? 1));

// The fold is made. What was previewed is what happens.
export function make(s, c) {
  const out = beat(boardOf(s), c), b = out.b;
  s.was = s.th.map(q => ({ id: q.id, k: q.k, x: q.x, y: q.y, n: q.n }));
  Object.assign(s, { th: b.th, shut: b.shut, queen: b.queen, left: b.left, coming: [] });
  s.meals += out.meals.length; s.kills += out.kills; s.robbed += out.ev.filter(e => e.kind === "robbed" || e.kind === "taken" && e.what === "light").length;
  if (b.heron) { s.heron = { ...b.heron }; if (b.heron.struck) mark(s); }
  for (const e of out.ev) s.emit(e.kind, e);
  // The catches are then played out one after another, each quicker than the last.
  let at = .04;
  const links = out.meals.map((m, i) => { const dur = Math.max(.09, .2 * Math.pow(.9, i)), link = { x: m.x, y: m.y, fx: m.fx ?? m.x, fy: m.fy ?? m.y, from: m.from ?? null, by: m.by ?? 0, n: m.n ?? 1, wasp: !!m.wasp, k: m.k, pay: m.pay, at, dur }; at += dur; return link; });
  s.chain = links.length ? { links, end: at, i: 0, gain: out.gain, before: b.shut.held - out.gain } : null;
  for (const q of b.th) if (!s.was.some(o => o.id === q.id)) s.emit("arrive", { x: q.x, y: q.y, what: q.k });
  if (out.meals.length) s.caught = true;
  if (b.shut.count > s.longest) s.longest = b.shut.count;
  s.tongues = out.meals.filter(m => m.fx != null).map(m => ({ x: m.x, y: m.y, tx: m.fx, ty: m.fy, t: s.t }));
  s.went = out.steps; s.ending = out.end;
  s.slap = c; s.phase = "beat"; s.pt = 0; s.turns++; s.slapAt = s.t;
}

// The paper opens: tapped, full, stung, or sprung because nobody did anything.
export function release(s, how) {
  if (!s.shut) return;
  const before = s.shut, got = s.got, b = opened(boardOf(s), how), paid = b.got - got;
  s.flew = s.th.map(q => ({ id: q.id, x: q.x, y: q.y }));
  Object.assign(s, { th: b.th, shut: null, got: b.got, left: b.left, queen: b.queen, coming: [], view: null, fold: null, chain: null });
  s.score += paid; s.phase = "open"; s.pt = 0; s.stillAt = s.t; s.was = null; s.went = [];
  s.paid = { how, paid, held: before.held, count: before.count };
  s.emit("open", s.paid);
  if (!s.th.some(q => q.k === "frog")) s.lost = "A wasp stung your last frog.";
}

// After the paper has opened: is the pond fed, or is it dawn?
function settle(s) {
  s.phase = "still";
  if (cleared(boardOf(s))) {
    s.spare = s.left; s.score += (40 + s.spare * 20) * 10 * (s.stage + 1); s.phase = "won"; s.pt = 0; s.emit("cleared", { spare: s.spare });
    return;
  }
  // A lost run ends on how close it came and the best it managed: the reason to go again.
  const proud = s.longest > 2 ? "; your best count was " + s.longest + "." : ".";
  const over = why => s.end(why.slice(0, -1) + proud);
  if (s.lost) return over(s.lost);
  if (s.left <= 0) return over(s.got >= s.goal ? "Dawn came with the queen still alive." : "Dawn came " + (s.goal - s.got).toLocaleString("en-US") + " light short.");
  const n = s.th.length;
  refill(s); promise(s);
  for (const q of s.th.slice(n)) s.emit("arrive", { x: q.x, y: q.y, what: q.k });
}

const card = id => PIECES.find(p => p.id === id);
export function draft(s) {
  const stage = s.stage + 1, law = nextLaw(s, stage);
  // The first offers hold only the simple pieces.
  const simple = ["chorus", "slow", "deep", "tough", "spare", "stones", "spawn"], pool = PIECES.filter(p => !s.pieces.includes(p.id) && (stage > 2 || simple.includes(p.id)));
  offer(s, { title: "Pond " + (stage + 1) + " of " + STAGES.length, line: "Gather " + goalOf(s, stage).toLocaleString("en-US") + " light in " + nightOf(s) + " folds." + (law ? " " + LAWS[law].name + ": " + LAWS[law].line : ""), cards: deal(s, pool), extra: [{ id: "none", name: s.pieces.length ? "Keep what I have" : "Take nothing" }] });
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
    for (const q of s.th) {
      if (q === a || side(c, q) < 0 && q.k !== "stone") continue;
      const want = (a.k === "frog" && q.k === "light") || (a.k === "light" && (q.k === "frog" || q.k === "light")); if (!want) continue;
      const d = Math.hypot(m.x - q.x, m.y - q.y); if (d < 46 && (!best || d < best.d)) best = { d, ex: q.x - m.x, ey: q.y - m.y };
    }
  }
  if (best) { const k = Math.min(.8, 8 / (best.d || 1)); f.bx = tenth(f.bx + best.ex * k); f.by = tenth(f.by + best.ey * k); }
}
function hold(s, i) {
  // A finger that came down to hurry things along may still drag, but its tap opens nothing.
  const hurried = i.pressed && s.phase !== "still";
  if (hurried) {
    if (s.phase === "flap") make(s, s.slap);
    if (s.phase === "beat") finish(s);
    if (s.phase === "open") settle(s);
    if (s.over || s.phase !== "still") return;
  }
  if (s.phase !== "still") return;
  if (i.pressed) { s.grabAt = s.t; s.fold = { hurried, ax: i.sx, ay: i.sy, bx: i.x, by: i.y, far: 0, lit: 0, red: false, rustle: 0, px: i.x, py: i.y }; s.emit("grab", { x: i.x, y: i.y }); }
  const f = s.fold;
  if (!f) return;
  f.bx = i.x; f.by = i.y; f.far = Math.max(f.far, Math.hypot(f.bx - f.ax, f.by - f.ay));
  f.rustle += Math.hypot(i.x - f.px, i.y - f.py); f.px = i.x; f.py = i.y;
  if (f.rustle > 46) { f.rustle = 0; s.emit("rustle", { x: i.x, y: i.y }); }
  s.view = null;
  if (made(f)) {
    ease(s, f);
    const c = crease(f.ax, f.ay, f.bx, f.by), no = refused(boardOf(s), c);
    if (no) s.view = { no };
    else {
      const out = beat(boardOf(s), c), n = out.meals.length, red = out.stung > 0;
      s.view = { no: "", meals: out.meals.map(m => ({ x: m.x, y: m.y, v: m.v, k: m.k, pay: m.pay, from: m.from ?? null, fx: m.fx ?? null, fy: m.fy ?? null })), ev: out.ev, gain: out.gain, red, steps: out.steps, held: out.b.shut.held, soon: out.end ? [] : threatened(out.b) };
      if (n > f.lit) s.emit("lit", { n }); if (red && !f.red) s.emit("warn"); f.lit = n; f.red = red;
    }
  } else { f.lit = 0; f.red = false; }
  if (!i.down) {
    if (i.released && made(f) && s.view && !s.view.no) { s.slap = crease(f.ax, f.ay, f.bx, f.by); s.phase = "flap"; s.pt = 0; }
    // A tap on shut paper opens it. A drag put back where it began is only let go.
    else if (i.released && s.shut && !f.hurried && f.far < SHORT) { s.fold = null; release(s, "tap"); return; }
    else { s.emit("letgo", { x: i.x, y: i.y }); s.view = null; }
    s.fold = null;
  }
}

// One link of the chain lands: the count climbs.
function catchOne(s, c, l) {
  s.emit("meal", { x: l.fx, y: l.fy, i: l.k, v: l.pay });
  if (l.k === CARP) { s.emit("carp", { x: l.fx, y: l.fy }); s.stop = .3; s.leap = { t: 0, x: clamp(l.fx, 60, 340), y: clamp(l.fy, 250, 640), dir: l.fx > 200 ? -1 : 1 }; }
  if (c.i === c.links.length) { s.emit("feast", { x: l.fx, y: l.fy, n: c.links.length, gain: c.gain }); if (c.links.length >= 3) s.stop = Math.max(s.stop || 0, .14); }
}
// The beat has been seen. The paper either waits for the next fold or has to open.
function finish(s) {
  s.chain = null; s.stillAt = s.t; s.phase = "still";
  if (s.ending) return release(s, s.ending);
  s.spring = springOf(boardOf(s)); promise(s);
}
function step(s, i, dt) {
  if (s.leap && (s.leap.t += dt) > LEAP) s.leap = null;
  if (s.phase === "flap") { if ((s.pt += dt) >= FLAP) make(s, s.slap); }
  else if (s.phase === "beat") {
    const c = s.chain; s.pt += dt;
    while (c && c.i < c.links.length && s.pt >= c.links[c.i].at) catchOne(s, c, c.links[c.i++]);
    if (s.pt >= (c ? c.end + .2 : BEAT)) finish(s);
  }
  else if (s.phase === "open") { if ((s.pt += dt) >= OPEN) settle(s); }
  else if (s.phase === "won") {
    if ((s.pt += dt) >= .45) { if (s.stage === STAGES.length - 1) s.win("All eight ponds, and the queen under the water."); else { s.phase = "still"; draft(s); } return; }
  }
  else if (s.shut) {
    const was = Math.ceil(s.spring);
    s.spring -= dt;
    // It never springs from under a finger that has only just come down.
    if (s.spring <= (s.fold ? -GRACE : 0)) release(s, "spring");
    else if (s.spring > 0 && Math.ceil(s.spring) < was) s.emit("tick", { n: Math.ceil(s.spring) });
  }
  if (!s.over && s.phase !== "won") hold(s, i);
  s.meter = clamp(s.got / s.goal, 0, 1); s.note = "Pond " + (s.stage + 1) + " of " + STAGES.length;
  s.heat = clamp(.12 + s.stage * .08 + (s.shut ? .15 * s.shut.depth : 0), 0, 1);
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
  for (const a of b.th) if (a.k !== "stone") for (const q of marks) if (q !== a && Math.hypot(q.x - a.x, q.y - a.y) > SHORT && !(a.k === "frog" && q.k === "wasp") && !(a.k === "light" && q.k === "light" && pair++ % 9) && !(a.k === "light" && q.k === "wasp" && pair++ % 4)) list.push(drag(a.x, a.y, q.x, q.y));
  for (let n = 0; fan && n < fan; n++) {
    const t = n / fan * TAU, nx = Math.cos(t), ny = Math.sin(t);
    for (let k = -3; k <= 3; k++) { const d = k * 62; list.push(along(clamp(200 + nx * d, 30, 370), clamp(MID + ny * d * 1.3, 150, 720), nx, ny)); }
  }
  return list;
}
// What a fold still in hand is worth: about what a night brings in for each fold of it.
export const RATE = 22;
// How good a board is, counted in catches' worth.
export function value(b) {
  const frogs = b.th.filter(q => q.k === "frog"), wasps = b.th.filter(hunter), lights = b.th.filter(q => q.k === "light");
  const held = b.shut?.held ?? 0, have = (b.got + held) / b.rich;
  if (b.got + held >= b.goal && !b.queen) return 3000 + b.left * 100 + have;
  if (!frogs.length) return -9000;
  // A shut pile still has its fresh pond to pay for, whenever it is opened.
  // A lantern left on the pond is light for later.
  let v = have + lights.reduce((t, q) => t + (q.n * q.n - 1) * 3, 0) + Math.max(0, b.left - (b.shut ? FRESH : 0)) * RATE + frogs.length * 40 + frogs.reduce((t, f) => t + (f.n - 1) * 8, 0) - wasps.length * 3;
  if (b.law === "queen") v += !b.queen ? 300 : b.th.some(x => x.k === "queen" && x.n < 2) ? 120 : 0;
  if (b.queen) { const q = b.th.find(x => x.k === "queen"); v -= Math.min(q.x - L, R - q.x, q.y - T, B - q.y) * .2; }
  if (b.shut) {
    for (const w of wasps) { const to = aim(b, w); if (frogs.some(f => f.n < 2 && near(f, to, REACH.sting + 4))) v -= 8; }
    for (const q of lights) { let d = 999; for (const f of frogs) d = Math.min(d, Math.hypot(f.x - q.x, f.y - q.y)); v -= d * .004; }
  }
  return v;
}
// Looks `deep` folds ahead while the paper takes them, keeping only the few most promising. The
// answer is a drag, or "tap" to open now.
export function ponder(board, deep = 2, { wide = 5, fan = 6, then = 3 } = {}) {
  const tries = (b, n) => {
    const out = b.shut ? [{ move: "tap", b: opened(b, "tap"), end: true }] : [];
    for (const d of folds(b, n)) {
      const c = crease(...d); if (refused(b, c)) continue;
      const o = beat(b, c); out.push({ move: d, b: o.end ? opened(o.b, o.end) : o.b, end: !!o.end });
    }
    for (const t of out) t.v = value(t.b);
    return out.sort((a, b) => b.v - a.v);
  };
  const first = tries(board, fan);
  if (!first.length) return null;
  if (deep < 2) return first[0].move;
  let best = null;
  for (const node of first.slice(0, wide)) {
    let v = node.v;
    if (!node.end) v = Math.max(v, tries(node.b, then)[0]?.v ?? v);
    if (!best || v > best.v) best = { v, move: node.move };
  }
  return best.move;
}

// What a knowing player would take: rehearse the coming pond, with each set of pieces, on a few
// made-up layouts. It knows the rules well and never sees the real pond.
function rehearse(s, pieces, stage) {
  let got = 0;
  for (let n = 0; n < 3; n++) {
    const at = n < 2 ? stage : Math.min(STAGES.length - 1, stage + 2);
    const w = { r: random(911 + n * 313 + at), level: s.level, laws: s.laws, pieces, ids: 1 }; layout(w, at);
    let b = { ...boardOf(w), goal: 1e9 };
    while (b.left > 0 && b.th.some(q => q.k === "frog")) {
      const d = ponder(b, 1); if (!d) break;
      if (d === "tap") b = opened(b, "tap");
      else { const o = beat(b, crease(...d)); b = o.end ? opened(o.b, o.end) : o.b; }
      if (b.heron?.struck) { w.th = b.th; mark(w); b.heron = w.heron; }
      Object.assign(w, { th: [...b.th], coming: [...b.coming] });
      if (!b.shut) { w.coming = []; refill(w); }
      promise(w);
      b = { ...b, th: w.th, coming: w.coming };
    }
    got += Math.min(b.got / goalOf(s, at), 3) + (s.laws[at] === "queen" && !b.queen ? .3 : 0);
  }
  return got;
}
function judge(s, ask, id) {
  const stage = s.stage + 1, full = s.pieces.length >= SLOTS, swap = (out, into) => s.pieces.map(p => p === out ? into : p);
  if (ask.drop) return rehearse(s, id === "none" ? s.pieces : swap(id, ask.drop), stage);
  if (id === "none") return rehearse(s, s.pieces, stage) + .01;
  return full ? Math.max(...s.pieces.map(p => rehearse(s, swap(p, id), stage))) : rehearse(s, [...s.pieces, id], stage);
}
const bySum = score => (s, ask) => { const all = [...ask.cards, ...ask.extra]; let best = 0, top = -1e9; all.forEach((c, i) => { const v = score(s, ask, c.id); if (v > top) { top = v; best = i; } }); return best; };
const loving = list => bySum((s, ask, id) => { const at = list.indexOf(id), rank = at < 0 ? .2 + s.r() * .1 : 10 - at; if (ask.drop) { const held = list.indexOf(id); return id === "none" ? .5 : list.includes(ask.drop) && held < 0 ? 5 : -1; } return id === "none" ? .1 : rank; });
const careless = (s, ask, r) => r.int(ask.cards.length);

// A person's way of holding it: look, decide, drag. A little late and a little loose.
function hand(who, shake = 4) {
  return (s, m) => {
    if (s.phase !== "still") return { down: false };
    const turn = s.turns * 10 + s.left + s.stage * 100000;
    if (m.turn !== turn) { m.turn = turn; const d = ponder(boardOf(s), who.deep ?? 2, who.look) ?? drag(100, 600, 200, 400); m.drag = d === "tap" ? d : d.map(v => v + m.r.in(-shake, shake)); m.k = 0; }
    const k = m.k++;
    if (m.drag === "tap") { if (k > 80) m.turn = -1; return { down: k > 20 && k < 30, x: 200, y: 600 }; }
    const [ax, ay, bx, by] = m.drag;
    if (k < 30) return { down: false, x: ax, y: ay };
    const u = clamp((k - 30) / 36, 0, 1);
    if (k < 80) return { down: true, x: mix(ax, bx, u), y: mix(ay, by, u) };
    if (k > 130) m.turn = -1;
    return { down: false, x: bx, y: by };
  };
}
export const PLAYERS = {
  planner: { deep: 2, pick: bySum(judge) },
  careless: { deep: 2, pick: careless },
  greedy: { deep: 1, pick: bySum(judge) },
  timid: { deep: 2, pick: loving(["tough", "spare", "slow", "stones", "spawn"]) },
  "only long": { deep: 2, pick: loving(["chorus", "deep", "hop"]) },
  "only safe": { deep: 2, pick: loving(["tough", "spare", "spawn"]) },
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
  const n = q.n, bob = Math.sin(s.real * 5 + q.id * 2.3) * 1.6, beat = Math.sin(s.real * 40 + q.id * 4);
  if (n > 1) {
    // Joined fireflies make a lantern, and it says how many are in it.
    const r = 9 + Math.min(5, n) * 1.8;
    glow(g, x, y + bob, 30 + n * 7, "#ffc23a", .7 + .15 * Math.sin(s.real * 3 + q.id));
    for (const k of [-1, 1]) oval(g, x + k * (r + 3), y - 6 + bob, 8, 3 + beat * 1.6, k * -.5, "#e8fbffb0");
    disc(g, x, y + bob, r, "#ffd45a"); ring(g, x, y + bob, r, "#fff3c0", 2); words(g, "" + n * n, x, y + bob + 1, n > 3 ? 15 : 17, "#3a2400");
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
const coins = v => v.toLocaleString("en-US");
function status(g, s) {
  // The light kept, against what the pond wants. Under it, the light still in the shut paper.
  const x = L, y = 100, v = s.fold && s.view && !s.view.no ? s.view : null, before = s.shut?.held ?? 0;
  const beating = s.phase === "beat" && s.chain, so = beating ? s.chain.before + s.chain.links.slice(0, s.chain.i).reduce((t, l) => t + l.pay, 0) : before;
  const inside = so, got = Math.min(1, s.got / s.goal), more = Math.min(1, (s.got + inside) / s.goal), enough = s.got + (v ? v.held : so) >= s.goal;
  box(g, x, y, 222, 30, 15, "#101a36");
  if (more > got) box(g, x, y, Math.max(30, 222 * more), 30, 15, v?.red ? "#7d3040" : enough ? "#3f7d3a" : "#7d7040");
  if (got > 0) box(g, x, y, Math.max(30, 222 * got), 30, 15, "#b8860f");
  if (s.shut || v?.red || v && enough) {
    words(g, "+" + coins(inside), x + 66, y + 14, 25, v?.red ? "#ff8a96" : "#ffe45c");
    words(g, v?.red ? "stung: lost" : enough ? "enough!" : "of " + coins(Math.max(0, s.goal - s.got)), x + 165, y + 15, 14, v?.red ? "#ff8a96" : enough ? "#b4ff8a" : "#e8e0c0", 800);
  } else words(g, coins(s.got) + " / " + coins(s.goal) + " light", x + 111, y + 15, 17, "#fff");
  // The paper springs open when this runs out.
  if (s.shut && s.phase === "still") { const u = clamp(s.spring / springOf(boardOf(s)), 0, 1), low = s.spring < 1; box(g, x, y + 33, Math.max(5, 222 * u), 5, 2.5, low && Math.sin(s.real * 20) > 0 ? "#ffffff" : low ? "#ff6a7a" : "#9ff5e8"); }
  // Folds left before dawn.
  words(g, "" + s.left, 268, y + 15, 30, s.left <= 2 ? "#ff9aa5" : "#dfe6ff");
  words(g, s.left === 1 ? "last fold!" : "folds left", 335, y + (s.shut ? 8 : 16), 15, s.left <= 2 ? "#ff9aa5" : "#b7c6ff", 800);
  if (s.shut) words(g, "opening: " + FRESH, 335, y + 27, 13, "#b7c6ff", 800);
}
function held(g, s) {
  s.pieces.forEach((id, i) => { const x = 30 + i * 30, y = B - 18; g.globalAlpha = .6; disc(g, x, y, 16, "#08142acc"); ring(g, x, y, 16, card(id).tint, 1.5); g.save(); drawCard(g, card(id), x, y, 9, s); g.restore(); g.globalAlpha = 1; });
}
function hints(g, s) {
  let text = "", more = "";
  if (s.stage === 0 && !s.caught) { text = "Grab the paper."; more = "Fold a firefly onto a frog."; }
  else if (s.stage === 0 && s.shut) { text = "Fold again: the count goes on."; more = "Tap to keep it: a fresh pond costs " + FRESH + "."; }
  else if (s.stage === 0) { text = "Firefly on firefly makes a lantern."; more = "Two make one that pays 4."; }
  else if (s.stage === 1 && s.left === s.most) { text = "Wasps slip in at the red rings."; more = "A sting loses the light you hold."; }
  else if (s.law && s.left === s.most && !s.shut) { text = LAWS[s.law].name; more = LAWS[s.law].line; }
  if (!text) return;
  const y = 712;
  words(g, text, 200, y - 12, 18, "#fff6d0"); words(g, more, 200, y + 12, s.law ? 13 : 16, "#dfe9ff", 800);
}
// The carp, asleep under the paper. A long chain brings it up.
function under(g, s) {
  if (s.leap) return;
  const stir = Math.min(1, (s.shut?.count ?? 0) / CARP);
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
// The shut paper: each fold lays another thickness on the pile, and the dark water shows round it.
function pile(g, layers, alpha) {
  g.save(); g.beginPath(); g.rect(L, T, R - L, B - T); g.clip(); g.globalAlpha = alpha;
  for (const p of layers) {
    g.save(); g.translate(5, 8); path(g, p); g.fillStyle = "#00000055"; g.fill(); g.restore();
    path(g, p); g.fillStyle = "#2a8a9255"; g.fill(); g.strokeStyle = "#c9ecdd88"; g.lineWidth = 1.5; g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
}
// A frog a wasp will reach with the next fold.
function danger(g, s, q) {
  const p = Math.sin(s.real * 9);
  ring(g, q.x, q.y, 28 + p * 3, "#20040acc", 7); ring(g, q.x, q.y, 28 + p * 3, "#ff3552", 3.5);
  words(g, "!", q.x + 25, q.y - 24, 30 + p * 3, "#ff5668");
}
function draw(g, s) {
  g.drawImage(night(), 0, 0, 400, 760);
  const f = s.fold, v = s.view && !s.view.no ? s.view : null, sliding = s.phase === "flap";
  const shape = f && s.view ? crease(f.ax, f.ay, f.bx, f.by) : sliding ? s.slap : null;
  const turn = sliding ? Math.min(1, s.pt / FLAP) : 1, lift = sliding ? Math.sin(Math.min(1, s.pt / FLAP) * Math.PI) : .55 + Math.sin(s.real * 9) * .07;
  const no = f && s.view && s.view.no;
  g.save(); sway(g, s);
  const opening = s.phase === "open" ? Math.min(1, s.pt / OPEN) : 1;
  g.globalAlpha = s.shut ? .3 : .3 + .7 * opening; g.drawImage(pondSticker(), L, T, R - L, B - T); g.globalAlpha = 1;
  if (s.shut) pile(g, s.shut.layers, 1);
  for (let i = 0; i < 3; i++) { const y = T + 110 + i * 190 + Math.sin(s.real * .4 + i) * 14; g.beginPath(); g.moveTo(L, y); for (let x = L; x <= R - 80; x += 95) g.quadraticCurveTo(x + 47, y + Math.sin(x * .03 + s.real * .8 + i * 2) * 26, x + 95, y + Math.sin(x * .017 - s.real * .5 + i) * 10); g.strokeStyle = "#8ff5e018"; g.lineWidth = 2; g.stroke(); }
  g.strokeStyle = s.shut && s.phase === "still" && s.spring < 1 && Math.sin(s.real * 20) > 0 ? "#ff6a7a" : "#9ff5e888"; g.lineWidth = 2; g.strokeRect(L, T, R - L, B - T);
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
    const c = shape;
    for (const layer of s.shut?.layers ?? [SHEET]) {
      const flap = cut(c, -1, layer);
      if (flap.length < 3) continue;
      const turned = flap.map(p => over(c, p, turn)), far = Math.max(60, ...flap.map(p => -side(c, p)));
      // Where the paper is lifted from, the night shows through.
      path(g, flap); g.fillStyle = "#04031a99"; g.fill(); g.setLineDash([4, 6]); g.strokeStyle = "#8fd9d055"; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]);
      g.save(); g.translate(lift * 12, lift * 20); path(g, turned); g.fillStyle = "rgba(1,6,20,.4)"; g.fill(); g.restore();
      const reach = far * Math.max(.25, Math.abs(Math.cos(turn * Math.PI))), dir = turn > .5 ? 1 : -1;
      const paper = g.createLinearGradient(c.mx, c.my, c.mx + c.nx * reach * dir, c.my + c.ny * reach * dir);
      if (turn > .5) { paper.addColorStop(0, "#2f7480"); paper.addColorStop(Math.min(.2, 22 / reach), "#c9ecdd"); paper.addColorStop(Math.min(.45, 80 / reach), "#86c0b8"); paper.addColorStop(1, "#4f929c"); }
      else { paper.addColorStop(0, "#1c7f86"); paper.addColorStop(.15, "#2a9a9a"); paper.addColorStop(1, "#0d3f5c"); }
      path(g, turned); g.fillStyle = paper; g.globalAlpha = turn > .5 ? .45 : .93; g.fill(); g.globalAlpha = 1; g.strokeStyle = v?.red ? "#ff4d63" : "#e8fff8"; g.lineWidth = v?.red ? 3.5 : 2; g.stroke();
      const ends = flap.filter(p => Math.abs(side(c, p)) < .5); if (ends.length >= 2) { line(g, ends.slice(0, 2), "#ffffff", 3); if (s.pieces.includes("hot")) line(g, ends.slice(0, 2), "#ff9a3dcc", 5); }
    }
  }

  // Everything on the paper. What is lifted rides the flap to where it will come down.
  const fed = new Set(), stung = new Set();
  if (v) { for (const m of v.meals) fed.add(m.x + ":" + m.y); for (const e of v.ev) if (e.kind === "sting") stung.add(e.x + ":" + e.y); }
  const order = { stone: 0, frog: 1, light: 2, wasp: 3, queen: 4 }, run = chained(s);
  for (const q of [...s.th].sort((a, b) => order[a.k] - order[b.k])) {
    if (run && run.frogs.has(q.id)) continue;
    let x = q.x, y = q.y;
    if (s.phase === "open") {
      const w = s.flew.find(o => o.id === q.id);
      if (w) { x = mix(w.x, q.x, opening); y = mix(w.y, q.y, opening); }
    } else if (s.phase === "beat") {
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
    if (v) for (const w of v.steps) flight(g, s, { x: w.x, y: w.y }, { x: w.tx, y: w.ty }, "#ff6a7a");
    else if (!f) for (const w of s.th) if (w.k === "wasp" || w.k === "queen") flight(g, s, w, aim(s, w), "#ff6a7acc");
  }
  if (v && f) {
    // What this fold will do, said before the thumb lets go: the whole run, and what would hurt.
    const beat = Math.sin(s.real * 12) * 2.5;
    for (const m of v.meals) {
      if (m.from) { g.setLineDash([7, 6]); g.lineDashOffset = -s.real * 40; line(g, [m.from, { x: (m.from.x + m.fx) / 2, y: (m.from.y + m.fy) / 2 - 18 }, { x: m.fx, y: m.fy }], "#b4ff8a", 3.5); g.setLineDash([]); }
      const at = m.fx == null ? m : { x: m.fx, y: m.fy };
      ring(g, at.x, at.y, 19 + beat, "#04202ccc", 6); ring(g, at.x, at.y, 19 + beat, "#ffe45c", 3);
    }
    const last = v.meals[v.meals.length - 1];
    if (last) words(g, "" + last.k, clamp((last.fx ?? last.x) + 18, 24, 376), (last.fy ?? last.y) - 20, 26, "#fff6a0");
    for (const e of v.ev) {
      if (e.kind === "sting" || e.kind === "taken" && e.what === "frog") { ring(g, e.x, e.y, 30 + beat, "#ff3552", 6); words(g, "STUNG", clamp(e.x, 40, 360), e.y - 40 < 165 ? e.y + 42 : e.y - 40, 19, "#ff8a96"); }
      else if (e.kind === "splash" && e.what !== "frog") ring(g, e.x, e.y, 14 + beat, e.what === "light" ? "#ff9aa5" : "#8fd8ff", 3);
      else if (e.kind === "robbed") ring(g, e.x, e.y, 18, "#ff9aa5", 3);
      // A lantern this fold would make, and what it will pay.
      else if (e.kind === "join") { ring(g, e.x, e.y, 17 + beat, "#ffd45a", 3); words(g, "" + e.n * e.n, e.x, e.y - 30 < 165 ? e.y + 32 : e.y - 30, 20, "#ffd45a"); }
    }
    for (const q of v.soon) danger(g, s, q);
  } else if (!f && s.phase === "still") for (const q of threatened(boardOf(s))) danger(g, s, q);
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
  if (s.phase === "beat" && s.chain) {
    // The count climbs, bigger with every link, and carries on from fold to fold.
    const c = s.chain, done = c.links.slice(0, c.i), last = done[done.length - 1];
    if (last) { const pop = 1 + .35 * Math.max(0, 1 - (s.pt - last.at) * 8); words(g, "×" + last.k, 200, 190, Math.min(70, 28 + last.k * 3) * pop, "#ffe45c"); }
  }
  const paid = s.phase === "open" || s.phase === "still" && !s.shut && !f && s.paid && s.t - s.stillAt < 1.3 ? s.paid : null;
  if (paid && !s.ask) {
    const sting = paid.how === "sting", spring = paid.how === "spring";
    words(g, sting ? "Stung!" : spring ? "Sprang open" : paid.count > 1 ? paid.count + " in a row" : "Opened", 200, 250, 28, sting ? "#ff8a96" : "#fff6d0");
    words(g, (paid.how === "full" ? "Paper full. " : "") + "A fresh pond: " + FRESH + " folds", 200, 338, 16, "#b7c6ff", 800);
    words(g, sting && !paid.paid ? coins(paid.held) + " lost" : "+" + coins(paid.paid) + (spring || sting ? " (half)" : ""), 200, 296, sting ? 30 : 46, sting ? "#ff8a96" : "#ffe45c");
  }
  const won = s.phase === "won" ? Math.min(1, s.pt * 5) : 0;
  if (won) { g.globalAlpha = won * .55; g.fillStyle = "#04031a"; g.fillRect(L, T, R - L, B - T); g.globalAlpha = 1; }
  // The carp leaps over the dimmed pond, and the words stay on top of the carp.
  leap(g, s);
  if (won) {
    g.globalAlpha = won;
    words(g, "Pond " + (s.stage + 1) + " fed", 200, 380, 34, "#fff6d0"); words(g, s.spare ? s.spare + (s.spare === 1 ? " fold" : " folds") + " to spare: +" + coins(s.spare * 200 * (s.stage + 1)) : "Just before dawn", 200, 424, 18, "#b7c6ff"); g.globalAlpha = 1;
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
  if (it.id === "chorus") { fly(-14, 6); fly(14, 6); fly(0, -13); }
  else if (it.id === "slow") { g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(24, 6, 0, 20); g.quadraticCurveTo(-24, 6, 0, -24); g.fillStyle = "#9ff5e8"; g.fill(); }
  else if (it.id === "deep") { for (let i = 0; i < 4; i++) { box(g, -22 + i * 3, 10 - i * 10, 38, 14, 3, i % 2 ? "#c9b6ff" : "#8f7fd0"); } }
  else if (it.id === "tough") { box(g, -20, -20, 40, 40, 14, "#ffd75e"); fly(0, 0); }
  else if (it.id === "spare") { disc(g, 0, 0, 22, "#d8ff5c"); disc(g, 9, -7, 18, "#08142a"); }
  else if (it.id === "stones") stoneBody(g, 0, 0);
  else if (it.id === "hot") { line(g, [{ x: -24, y: 22 }, { x: 24, y: -22 }], "#ff8a4a", 7); glow(g, 0, 0, 34, "#ff7a3a", .8); wasp(8, 8); }
  else if (it.id === "trout") { oval(g, -2, 4, 20, 10, -.2, "#7fd8ff"); g.beginPath(); g.moveTo(-18, 6); g.lineTo(-30, -4); g.lineTo(-30, 18); g.closePath(); g.fillStyle = "#7fd8ff"; g.fill(); disc(g, 11, 0, 3, "#06233a"); wasp(16, -16); }
  else if (it.id === "spawn") { frog(-11, 8); frog(12, -8); }
  else if (it.id === "hop") { frog(8, 6); g.setLineDash([3, 5]); g.beginPath(); g.moveTo(-28, 16); g.quadraticCurveTo(-14, -32, 4, -14); g.strokeStyle = "#dfffd0"; g.lineWidth = 3; g.stroke(); g.setLineDash([]); }
  else if (it.id === "glutton") frog(0, 2, 2);
  g.restore();
}
const splashes = (k, e, color, n = 12) => { k.burst(e.x, e.y, color, { n, speed: 200, size: 4 }); k.ring(e.x, e.y, 42, color, 3, .4); };
const FX = {
  grab(k, e) { k.sound("swish", .15); k.ring(e.x, e.y, 30, "#ffffff", 3, .25); k.buzz(5); },
  rustle(k) { k.sound("swish", .05); },
  letgo(k, e) { k.sound("drop", 2, .08); k.ring(e.x, e.y, 34, "#9ff5e8", 2, .4); },
  lit(k, e) { const n = Math.min(12, e.n); if (n > 1) k.sound("chord", [n + 2, n + 5, n + 9], .11, .03); else k.sound("pluck", 7, .12); k.buzz(4 * n + 4); },
  tick(k, e) { k.sound("tick", .12 + (3 - e.n) * .04); k.buzz(8); },
  open(k, e) {
    k.sound("swish", .7);
    if (e.how === "sting") return;
    if (e.paid) { const n = Math.min(10, e.count); k.sound("chord", [5, 9, 12, 16, 19, 24].slice(0, Math.min(6, 2 + (n >> 1))), .12, .06); k.flash("#fff2a0", .03 + .012 * n); k.burst(200, 440, "#fff3a0", { n: 10 + n * 10, speed: 280 + n * 30, size: 5, life: .9, pull: 200 }); k.shake(2 + n); k.buzz(14, 30, 20); }
  },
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
  join(k, e) { k.sound("chord", [e.n + 6, e.n + 9, e.n + 13], .12, .06); splashes(k, e, "#ffd75e", 10 + e.n * 3); k.say(e.x, Math.max(180, e.y - 30), "lantern " + e.n * e.n, "#ffe27a", 18); },
  bull(k, e) { k.sound("gulp", .9); k.sound("thud", .5); splashes(k, e, "#b4e04a", 20); k.say(e.x, e.y - 36, "huge", "#d8ff7a", 20); },
  robbed(k, e) { k.sound("drop", -6, .2); splashes(k, e, "#ff9aa5", 10); },
  heron(k, e) { k.sound("swish", 1); k.sound("thud", .9); k.shake(10); for (let i = 0; i < 3; i++) k.ring(e.x, e.y, 70 + i * 22, "#ffd0d8", 5 - i, .5); k.say(Math.max(70, Math.min(330, e.x)), Math.max(196, e.y), "HERON", "#ffd0d8", 30); },
  taken(k, e) { splashes(k, e, "#ff9aa5", 14); },
  arrive(k, e) { k.sound(e.what === "wasp" ? "tick" : "pluck", e.what === "wasp" ? .12 : 11, .08); k.ring(e.x, e.y, 34, e.what === "wasp" ? "#ff6a7a" : "#eaff90", 2, .4); },
  carp(k, e) { k.sound("chord", [0, 4, 7, 12, 16, 19], .1, .05); k.sound("thud", 1); k.sound("swish", 1); k.shake(12); k.flash("#ffd080", .18); splashes(k, e, "#bffaf0", 30); k.say(200, 330, "THE CARP!", "#ffe9b0", 44); k.buzz(40, 30, 60); },
  cleared(k, e) { k.sound("chord", [5, 9, 12, 16, 19], .13, .1); k.flash("#fff2c0", .16); for (let i = 0; i < 4; i++) k.burst(70 + i * 87, 500, "#eaff90", { n: 14, speed: 240, size: 5, dir: -Math.PI / 2, wide: 1.4, pull: 300, life: 1.2 }); k.buzz(30, 40, 60); },
  pond(k) { k.sound("swish", .5); k.sound("chord", [7, 11], .08, .09); },
  offer(k) { k.sound("chord", [7, 12], .06, .08); },
  chosen(k) { k.sound("chord", [9, 14, 17], .08, .05); k.buzz(14); },

};

export default {
  id: "pleat", name: "Fold", how: "Fold the pond. Land fireflies on frogs.", tip: "Folding on makes each catch count for more. A fresh pond costs three folds.", tint: "#0e5566",
  music: { root: 2, bpm: 84 }, bloom: .3, cover: .798, demo: 1, unseen: ["rand", "k", "tongues", "was", "went", "flew"],
  ladder: LADDER,
  begin(s) {
    Object.assign(s, { pieces: [], taken: [], turns: 0, slapAt: -9, grabAt: -9, stillAt: -9, longest: 0, chain: null, ids: 1, fold: null, meals: 0, kills: 0, robbed: 0, spare: 0, spring: 0, ending: "", paid: null, was: null, slap: null, tongues: [], went: [], flew: [], leap: null, caught: false, meter: 0, heat: .12 });
    s.laws = nights(s.r);
    layout(s, 0);
  },
  step, draw,
  chosen: choose,
  card: drawCard,
  tally: s => ({ pond: s.stage + 1, meals: s.meals, kills: s.kills, folds: s.left, turns: s.turns }),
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
    if (s.shut) list.push({ path: [[0, 200, 600], [.08, 200, 600]], lift: true });
    return list;
  },
  worth: s => (s.got + (s.shut?.held ?? 0) * .8) / s.goal * 300 + s.stage * 500 + s.th.filter(q => q.k === "frog").length * 40 + Math.max(0, s.left - (s.shut ? FRESH : 0)) * RATE * 10 * (s.stage + 1) / s.goal * 300,
  fx: FX,
};
