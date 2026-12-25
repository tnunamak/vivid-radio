// Everything you swim, you swim again: each loop leaves one more of you, repeating it. You carry
// one flame. Touch a past self and he takes it along the way you already know, then gives it back
// when you touch him again. Every hand-off makes it worth more, and burns faster. But whoever has
// carried it is burnt, and burns you. Dive into the heart before there is nobody left to trust.
import { Math } from "../kit/maths.mjs";
import { STEP, TAU, clamp, dist, mix } from "../kit/run.mjs";
import { ball, box, disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

export const LOOP = 576, EVERY = 6; // ticks: a loop is 4.8 s, written down twenty times a second
const R = 13, TOUCH = 21, REACH = 31, GLIDE = 17, SLOTS = 4, BEASTS = 10, HEART = 34, DARK = 1.5, HOLD = .4, PART = 120, MERCY = .35;
const HUES = ["#ff9f6b", "#ffd45c", "#7fe3a1", "#5fd3f0", "#9aa4ff", "#e08cff", "#ff86b5", "#c8f06a"];
export const HEALTH = [80, 600, 2400, 7000, 18000, 40000, 80000, 150000, 260000, 400000];
const TIME = 60, CREW = [2, 3, 3, 4, 4, 5], CREAM = "#fff3c4", GOLD = "#ffd45c";

export const CHARMS = {
  thread: { name: "Thread", tint: "#8fe8ff", line: "A thread ties you to the flame. Lights it sweeps count double." },
  bloom: { name: "Bloom", tint: "#ffd45c", line: "A light that rings sets off the one nearest it." },
  twin: { name: "Twin", tint: "#ff9fd0", line: "The newest you has a mirror twin." },
  wick: { name: "Slow wick", tint: "#ffb27a", line: "In a past you's hands it burns slowly, and lights count triple." },
  giant: { name: "Giants", tint: "#a8f08a", line: "Past yous are huge: easy to reach, easy to hit." },
  graze: { name: "Graze", tint: "#ff7f9e", line: "Brush past a burnt you: once each, it counts as a pass." },
  relay: { name: "Relay", tint: "#7fb0ff", line: "Once a hold, a past you can pass it to another he meets.", late: true },
  again: { name: "Again", tint: "#c7a6ff", line: "Every past you can carry it twice, but it burns faster.", late: true },
  ember: { name: "Ember", tint: "#ff8a5a", line: "A flame that dies or dives leaves its light behind.", late: true },
  spark: { name: "Spark", tint: "#ffe98a", line: "Every pass wakes all the dark lights.", late: true },
};
const LAWS = { few: "Only two past yous fit here.", fast: "The flame burns fast here.", whole: "It heals. One dive must break it." };
const has = (s, id) => s.charms.includes(id);

// ---- The beasts. Each moves the same way every loop, so what you did lands again. ----
const turn = (ph, k = 0) => Math.sin((ph + k) * TAU), eel = u => ({ x: 200 + 118 * Math.sin(u * TAU * 2), y: 410 + 215 * Math.cos(u * TAU) });
const KINDS = {
  jelly: { sky: ["#08263f", "#0b4a63", "#0a2f4c"], tint: "#5fc8e8", heart: () => ({ x: 200, y: 196 }), lights(ph) { const l = [{ x: 44, y: 138 }, { x: 356, y: 138 }]; for (let j = 0; j < 4; j++) for (let m = 0; m < 3; m++) l.push({ x: 74 + 84 * j + (12 + 13 * m) * turn(ph, j * .13 - m * .16), y: 368 + m * 128 + (j % 2) * 34 }); return l; } },
  star: { sky: ["#2a1240", "#4a2360", "#241340"], tint: "#e08cff", heart: () => ({ x: 200, y: 404 }), lights(ph) { const l = [[48, 140], [352, 140], [48, 690], [352, 690]].map(([x, y]) => ({ x, y })); for (let j = 0; j < 5; j++) for (const d of [104, 172]) { const a = (j + ph) / 5 * TAU - TAU / 4; l.push({ x: 200 + Math.cos(a) * d, y: 404 + Math.sin(a) * d * 1.18 }); } return l; } },
  ray: { sky: ["#0a2d2c", "#12594f", "#0a3336"], tint: "#69e0b0", heart: () => ({ x: 200, y: 286 }), lights(ph) { const l = []; for (const side of [-1, 1]) for (const d of [84, 128, 168]) l.push({ x: 200 + side * d, y: 306 + d * .25 + d * .62 * turn(ph, d * -.0009) }); for (let k = 0; k < 5; k++) l.push({ x: 200 + (18 + 24 * k) * turn(ph, -k * .12), y: 420 + 68 * k }); l.push({ x: 52, y: 146 }, { x: 348, y: 146 }); return l; } },
  crown: { sky: ["#3a1424", "#6a2a3a", "#331428"], tint: "#ff9f8a", heart: () => ({ x: 200, y: 404 }), lights(ph) { const l = []; for (let k = 0; k < 12; k++) { const odd = k % 2, a = k / 12 * TAU, d = 122 + odd * 30 + 46 * turn(ph); l.push({ x: clamp(200 + Math.cos(a) * d, 26, 374), y: 404 + Math.sin(a) * d * 1.45 }); } return l; } },
  eel: { sky: ["#10203a", "#1c3a6a", "#101d3c"], tint: "#7fa8ff", heart: ph => eel(ph), lights(ph) { const l = []; for (let k = 0; k < 13; k++) l.push(eel(ph - .075 - k * .056)); return l; } },
};
const PLAN = ["jelly", "crown", "ray", "star", "eel", "jelly", "ray", "crown", "star", "eel"];
const spots = s => KINDS[s.kind].lights(s.at / s.L), heartOf = (s, at = s.at) => KINDS[s.kind].heart(at / s.L);
// ---- What sets three of them apart. The jelly is plain, and the eel's heart swims. ----
// The crown breathes: its teeth shut over the heart while its points are drawn in.
export const open = (s, at = s.at) => s.kind !== "crown" || turn(at / s.L) > 0;
// The ray turns a shield towards the flame, a little slower than a flame can move.
const SHIELD = 82, COVER = 1.25, TURN = 3.4, bend = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const shielded = (s, p, h = heartOf(s)) => s.kind === "ray" && Math.abs(bend(Math.atan2(p.y - h.y, p.x - h.x), s.face)) < COVER;
// The star's arms pull their lights in when you come near. They only ring for who you were.
const FOLD = 58, folds = (s, k) => s.kind === "star" && k > 3, folded = (s, p, k) => folds(s, k) && dist(s, p) < FOLD;

// Where one of you is at a moment of the loop.
export function path(q, at) { const n = q.way.length / 2, a = ((at / EVERY) % n + n) % n, i = Math.floor(a), f = a - i, j = (i + 1) % n; return { x: q.way[i * 2] + (q.way[j * 2] - q.way[i * 2]) * f, y: q.way[i * 2 + 1] + (q.way[j * 2 + 1] - q.way[i * 2 + 1]) * f }; }
// A loop ends somewhere else than it began, so its last moments glide back round to the start.
export function closed(way, from) {
  const n = way.length / 2, out = way.slice(), a = from % n, z = (from + n - 1) % n, dx = way[a * 2] - way[z * 2], dy = way[a * 2 + 1] - way[z * 2 + 1];
  for (let j = 0; j < GLIDE; j++) { const k = (from + n - GLIDE + j) % n, t = (j + 1) / (GLIDE + 1), f = t * t * (3 - 2 * t); out[k * 2] = Math.round(way[k * 2] + dx * f); out[k * 2 + 1] = Math.round(way[k * 2 + 1] + dy * f); }
  return out;
}
const crew = s => (s.law === "few" ? 2 : CREW[Math.min(CREW.length, s.stage) - 1]) + (has(s, "twin") ? 1 : 0);
export const fmt = n => n < 1e5 ? String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",") : n < 1e6 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
const wide = s => has(s, "giant") ? 1.55 : 1, reach = s => REACH + (has(s, "giant") ? 14 : 0), touch = s => TOUCH + (has(s, "giant") ? 11 : 0);

// ---- The flame ----
// The first pass adds one to the multiplier, the second two, the third three.
export const times = n => 1 + n * (n + 1) / 2;
export const worth = s => Math.round(s.base * times(s.passes));
export const burns = (s, held) => Math.max(1.6, 4.4 - .28 * s.passes) * (s.law === "fast" ? .7 : 1) * (has(s, "again") ? .75 : 1) * (held && has(s, "wick") ? 2 : 1);
const holder = s => s.past.find(q => q.id === s.who);
// Who could take it from you now.
export const ready = (s, q) => !q.fresh && !q.asleep && q.id !== s.who && q.carried < (has(s, "again") ? 2 : 1);
// One who has carried it is burnt, and burns you, until the flame is new.
export const burnt = (s, q) => !q.fresh && !q.asleep && q.id !== s.who && !ready(s, q);
function light(s, base = 0) { s.who = -1; s.base = base; s.passes = 0; s.fuse = 1; for (const q of s.past) { q.carried = 0; q.near = 99; q.brushed = false; } }
function handTo(s, q, from, steps = 1) {
  // Whoever lets go of it cannot burn you before you have had time to see it and get clear.
  const was = holder(s); if (was) { was.fresh = true; was.born = s.t; }
  s.passes += steps; s.who = q ? q.id : -1; if (q) q.carried++; s.fuse = 1; s.relayed = s.parted = false; s.hop = { x: from.x, y: from.y, t: s.t };
  if (has(s, "spark")) s.dark = s.dark.map(v => Math.min(v, .25));
  const p = q ? path(q, s.at) : s; s.emit("pass", { x: p.x, y: p.y, n: s.passes, hue: q ? q.hue : -1, mine: !q || !!from.you });
}
function ringLight(s, list, k, mine, by = 1) {
  const one = j => { s.base += (1 + s.passes) * by; s.dark[j] = DARK; s.emit("light", { ...list[j], n: 3 + Math.round((740 - list[j].y) / 62) + (j % 2), mine }); }; one(k);
  if (!has(s, "bloom")) return;
  let next = -1, near = 220; for (let j = 0; j < list.length; j++) if (!s.dark[j] && !folded(s, list[j], j)) { const d = dist(list[j], list[k]); if (d < near) { near = d; next = j; } } if (next >= 0) one(next);
}
// Where you are now, for whoever swims it after you.
function note(s) { if (s.at % EVERY === 0) { const k = s.at / EVERY; s.way[k * 2] = Math.round(s.x); s.way[k * 2 + 1] = Math.round(s.y); } }
function join(s, way) {
  // Someone who hardly swam has nowhere to carry it, and sleeps.
  let l = 400, r = 0, u = 800, d = 0; for (let k = 0; k < way.length; k += 2) { l = Math.min(l, way[k]); r = Math.max(r, way[k]); u = Math.min(u, way[k + 1]); d = Math.max(d, way[k + 1]); }
  const add = (w, twin) => s.past.push({ way: w, twin, hue: s.count % HUES.length, id: s.count++, fresh: true, born: s.t, carried: 0, asleep: Math.hypot(r - l, d - u) < 210 });
  if (has(s, "twin")) s.past = s.past.filter(q => !q.twin || q.id === s.who); add(way, false); if (has(s, "twin")) add(way.map((v, n) => n % 2 ? v : 400 - v), true);
  trim(s);
}
// Whoever swims most like the newest makes room, so you stay spread out. Never the one with the flame.
const apart = (a, b) => { let d = 0; for (let k = 0; k < a.way.length; k += 8) d += Math.min(200, Math.hypot(a.way[k] - b.way[k], a.way[k + 1] - b.way[k + 1])); return d; };
function trim(s) { while (s.past.length > crew(s)) { const last = s.past.at(-1); let old = null, least = 1e9; for (const q of s.past) if (q !== last && q.id !== s.who) { const d = q.asleep ? 0 : apart(q, last); if (d < least) { least = d; old = q; } } old ??= last; s.past.splice(s.past.indexOf(old), 1); s.emit("leave", { ...path(old, s.at), hue: old.hue }); } }
function crash(s, q, x, y) {
  const lost = worth(s), free = s.grace; s.grace = false; if (!free) s.hearts--;
  s.emit("crash", { x, y, lost: s.passes ? lost : 0, hue: q.hue }); if (free) s.said = { str: "He is burnt. That one was free.", t: s.t, color: "#ffb3bf" };
  s.past = s.past.filter(o => o !== q); light(s); s.safe = 1; s.stop = .2;
  if (s.hearts <= 0) s.end("You hit a burnt you" + (lost > s.left * .5 ? " with " + fmt(lost) + " alight. It needed " + fmt(s.left) + "." : " on beast " + s.stage + "."));
}
function arrive(s, n) {
  s.stage = n; s.kind = PLAN[n - 1]; s.law = n === BEASTS ? "whole" : s.next; s.full = s.left = Math.round(HEALTH[n - 1] * (s.level >= 1 ? 1.35 : 1));
  s.time = s.limit = TIME + 6 * (n - 1) - (s.level >= 3 ? 12 : 0); s.dark = spots(s).map(() => 0); s.came = s.t; s.safe = Math.max(s.safe, .8); s.dives = 0; s.clear = false; s.face = TAU / 4; light(s, s.kept); s.kept = 0; trim(s);
  for (const q of s.past) q.fresh = true; s.note = n + " of " + BEASTS; if (s.law) s.said = { str: LAWS[s.law], t: s.t, color: "#ffffff" }; s.emit("arrive", { n });
}
const boss = (s, n) => n === BEASTS || n > 3 && n % 2 === 0 || s.level >= 4 && n > 2;
function draft(s) {
  const n = s.stage + 1; s.next = boss(s, n) ? n === BEASTS ? "whole" : s.r.pick(["few", "fast"].filter(q => q !== s.ruled)) : ""; if (s.next) s.ruled = s.next;
  const pool = Object.entries(CHARMS).filter(([id, q]) => !has(s, id) && (!q.late || n > 3 || s.level)), drop = s.charms.length >= SLOTS ? CHARMS[s.charms[0]].name : "";
  const cards = deal(s, pool.map(([id, q]) => ({ id, name: q.name, line: q.line, tint: q.tint, tag: drop && "drops " + drop })), s.level >= 5 ? 2 : 3);
  offer(s, { title: "Beast " + n + ": " + fmt(HEALTH[n - 1] * (s.level >= 1 ? 1.35 : 1)), line: s.next ? LAWS[s.next] : "", cards, extra: drop || s.hearts < s.most ? [{ id: "skip", name: s.hearts < s.most ? "Take a heart instead" : "Keep my four" }] : [] });
}

// ---- The dive ----
// One blow for every pass, and each blow brings the number up to what that pass made it.
function dive(s) {
  const n = s.passes + 1, carriers = s.past.filter(q => q.carried), flock = [{ x: s.x, y: s.y, hue: -1 }]; for (let k = 1; k < n; k++) { const q = carriers[(k - 1) % Math.max(1, carriers.length)]; flock.push(q ? { ...path(q, s.at), hue: q.hue } : { x: k % 2 ? 0 : 400, y: s.H, hue: k % HUES.length }); }
  s.dive = { t: 0, hit: 0, n, base: s.base, total: 0, flock, gap: clamp(1 / n, .07, .17) }; s.dives++; s.emit("dive", { n });
}
function diving(s, dt) {
  const d = s.dive, h = heartOf(s); d.t += dt; s.time = Math.max(0, s.time - dt);
  // You come out below the heart, no faster than you can swim, so the next of you can follow.
  const dx = clamp(h.x, 60, 340) - s.x, dy = Math.min(h.y + 110, s.H - 60) - s.y, off = Math.hypot(dx, dy), go = Math.min(1, 700 * dt / (off || 1)); s.x += dx * go; s.y += dy * go; note(s);
  while (d.hit < d.n && d.t >= .2 + d.hit * d.gap) { const was = d.total; d.total = Math.round(d.base * times(d.hit)); d.hit++; s.emit("blow", { ...h, n: d.hit, of: d.n, total: d.total, breaks: d.total >= s.left && was < s.left }); }
  if (d.hit < d.n || d.t < .2 + d.n * d.gap + .16) return;
  s.dive = null; const dead = d.total >= s.left, over = d.total >= s.full * 2 && s.dives === 1, had = Math.min(d.total, s.left); s.best = Math.max(s.best, d.total);
  if (!dead) { const whole = s.law === "whole"; s.said = { str: whole ? "Short by " + fmt(s.left - d.total) + ". It heals." : fmt(s.left - d.total) + " to go", t: s.t, color: "#ffffff" }; if (!whole) s.left -= d.total; s.emit("short", h); } else s.left = 0;
  // More than it had left earns nothing, and a full clock pays three times what an empty one does.
  if (dead || s.law !== "whole") s.score += Math.round(had * (1 + 2 * s.time / s.limit));
  const kept = has(s, "ember") ? d.base : 0; light(s, kept); s.kept = dead ? kept : 0; for (const q of s.past) q.fresh = true;
  s.safe = .8; s.clear = false; s.tx = s.x; s.ty = s.y; s.vx = s.vy = 0;
  if (dead) { s.beaten = s.stage; s.hearts = Math.min(s.most, s.hearts + 1); if (over && s.hearts < 5) { s.hearts++; s.most = Math.max(s.most, s.hearts); s.emit("heal", h); } s.emit("broken", { ...h, over, total: d.total }); if (s.stage === BEASTS) { s.win("Ten beasts down, and every blow was you."); return; } s.done = .42; }
  else if (s.time <= 0) s.end("It got away with " + fmt(s.left) + " of " + fmt(s.full) + " left.");
}

export default {
  id: "echo", name: "Echo", how: "Drag to swim. Pass the flame to who you were.", tip: "The loop you swim now is the partner you pass to next. Swim it past the heart.", tint: "#1fb5a7", holds: true,
  ladder: ["Beasts are a third tougher.", "You have two hearts.", "Beasts leave sooner.", "Every second beast has a rule.", "Only two cards to choose from.", "You see less of where you will swim."],
  music: { bpm: 100, root: -3 }, cover: .8, demo: .7,
  begin(s) {
    Object.assign(s, { x: 200, y: s.H * .72, vx: 0, vy: 0, tx: 200, ty: s.H * .72, px: 0, py: 0, at: 0, L: LOOP, run: 0, way: [], past: [], count: 0, who: -1, base: 0, passes: 0, fuse: 1, hop: null, relayed: false, parted: false, kept: 0, hearts: s.level >= 2 ? 2 : 3, most: s.level >= 2 ? 2 : 3, safe: 0, charms: [], next: "", law: "", ruled: "", grace: true, dive: null, done: 0, said: null, beaten: 0, best: 0, face: TAU / 4, clear: false, meter: 1, heat: .2 });
    s.way = Array.from({ length: LOOP / EVERY * 2 }, (_, i) => i % 2 ? Math.round(s.y) : 200); arrive(s, 1); s.fx.length = 0;
    // Someone is already swimming, so the first pass can come at once.
    join(s, Array.from({ length: LOOP / EVERY * 2 }, (_, i) => { const a = (i >> 1) / (LOOP / EVERY) * TAU; return Math.round(i % 2 ? 470 - 120 * Math.cos(a) : 200 + 125 * Math.sin(a * 2)); })); s.past[0].fresh = false;
  },
  step(s, i, dt) {
    if (i.pressed) { s.px = i.x; s.py = i.y; }
    if (i.down) { s.tx = clamp(s.tx + (i.x - s.px) * 1.35, 16, 384); s.ty = clamp(s.ty + (i.y - s.py) * 1.35, s.top + 6, s.H - 20); s.px = i.x; s.py = i.y; }
    s.at = (s.at + 1) % s.L; s.safe = Math.max(0, s.safe - dt); s.heat = clamp(.2 + s.passes * .09, 0, 1); s.dark = s.dark.map(v => Math.max(0, v - dt));
    if (s.done > 0) { if ((s.done -= dt) <= 0) { s.done = 0; draft(s); return; } }
    else if (s.dive) { diving(s, dt); if (s.dive || s.over) return; }
    // The body follows the thumb as fast as a body can.
    const e = 1 - Math.exp(-26 * dt), ox = s.x, oy = s.y; let dx = (s.tx - s.x) * e, dy = (s.ty - s.y) * e; const far = Math.hypot(dx, dy), can = 860 * dt; if (far > can) { dx *= can / far; dy *= can / far; }
    s.x += dx; s.y += dy;
    if (s.kind === "ray") {
      const h = heartOf(s), q = holder(s), f = q ? path(q, s.at) : s, by = bend(Math.atan2(f.y - h.y, f.x - h.x), s.face); s.face += clamp(by, -TURN * dt, TURN * dt);
      const d = dist(s, h); if (d < SHIELD && dist({ x: ox, y: oy }, h) >= SHIELD - 1 && shielded(s, s, h)) { s.x = h.x + (s.x - h.x) / (d || 1) * SHIELD; s.y = h.y + (s.y - h.y) / (d || 1) * SHIELD; }
    }
    s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt;
    note(s); if (s.done > 0) return;
    if (++s.run >= s.L && s.at % EVERY === 0) { s.run = 0; join(s, closed(s.way, s.at / EVERY + 1)); s.emit("split", { x: s.x, y: s.y, n: s.past.length, hue: s.past.at(-1).hue }); if (s.count === 2) s.said = { str: "That was you.", t: s.t, color: "#ffffff" }; }
    const you = { x: s.x, y: s.y }, list = spots(s), near = reach(s), hit = touch(s), keeper = holder(s), him = keeper && path(keeper, s.at);
    for (let k = 0; k < list.length; k++) if (!s.dark[k] && !folded(s, list[k], k)) {
      const p = list[k]; if (dist(you, p) < R + 16) ringLight(s, list, k, true); else if (him && dist(him, p) < R * wide(s) + 14) ringLight(s, list, k, false, has(s, "wick") ? 3 : 1);
      else if (him && has(s, "thread")) { const lx = him.x - s.x, ly = him.y - s.y, f = clamp(((p.x - s.x) * lx + (p.y - s.y) * ly) / (lx * lx + ly * ly || 1), 0, 1); if (Math.hypot(s.x + lx * f - p.x, s.y + ly * f - p.y) < 11) ringLight(s, list, k, false, 2); }
    }
    for (const q of s.past.slice()) {
      const p = path(q, s.at), d = dist(p, you); if (q.fresh) { if (d > near + 14 && s.t - q.born > .45) q.fresh = false; continue; }
      if (q.id === s.who) {
        // Once you have let him go, he gives it back at a touch, and is burnt from then on.
        if (d > PART) s.parted = true; else if (s.parted && d < near) handTo(s, null, p);
      } else if (burnt(s, q)) {
        if (s.safe || s.t - (s.hop?.t ?? -9) < MERCY) continue; if (d < hit) { crash(s, q, (p.x + s.x) / 2, (p.y + s.y) / 2); return; }
        if (has(s, "graze") && s.passes && !q.brushed) { if (d < near + 16) q.near = Math.min(q.near, d); else if (q.near < 99) { q.brushed = true; s.passes++; s.fuse = 1; s.emit("graze", { ...p, n: s.passes }); } }
      } else if (s.who === -1 && !q.asleep && d < near && s.base && s.t - (s.hop?.t ?? -9) > HOLD) { handTo(s, q, { ...you, you: true }); }
    }
    if (has(s, "relay") && !s.relayed) { const q = holder(s); if (q) { const p = path(q, s.at); if (s.t - s.hop.t > .4) for (const o of s.past) if (ready(s, o) && dist(path(o, s.at), p) < REACH) { handTo(s, o, p); s.relayed = true; break; } } }
    // A flame that has been passed burns whoever holds it.
    if (s.passes && (s.fuse -= dt / burns(s, s.who !== -1)) <= 0) { const p = holder(s) ? path(holder(s), s.at) : you; s.emit("out", { ...p, lost: worth(s) }); light(s, has(s, "ember") ? s.base : 0); }
    // A heart that comes up under you is not a dive. You have to have been outside it.
    const h = heartOf(s), off = dist(you, h); if (off > HEART + 26) s.clear = true;
    if (s.who === -1 && s.base && s.clear && open(s) && off < HEART) { dive(s); return; }
    // Out of time, the flame goes in by itself at half its worth: diving a moment sooner is always better.
    s.time -= dt; s.meter = Math.max(0, s.time / s.limit);
    if (s.time <= 0) { s.time = 0; if (s.base) { s.who = -1; s.base = Math.ceil(s.base / 2); s.emit("late", { x: s.x, y: s.y }); dive(s); } else s.end("It got away with " + fmt(s.left) + " of " + fmt(s.full) + " left."); }
  },
  chosen(s, id) {
    if (id === "skip") { if (s.hearts < s.most) s.hearts++; } else { if (s.charms.length >= SLOTS) s.charms.shift(); s.charms.push(id); }
    arrive(s, s.stage + 1);
  },
  hand, bot: (s, m) => hand()(s, m), pick: weigh,
  players: {
    planner: { pick: weigh }, careless: { nerve: 3, pick: (s, ask, r) => r.int(ask.cards.length) },
    greedy: { over: 2, nerve: 99, pick: weigh }, timid: { nerve: 2, pick: weigh },
    waits: { waits: true, pick: weigh }, "last ten seconds": { waits: true, late: 10, pick: weigh }, "every beast alike": { alike: true, pick: weigh }, "stay on him": { stays: true, pick: weigh }, "rock on the edge": { rocks: true, pick: (s, ask, r) => { const i = ask.cards.findIndex(c => c.id === "graze"); return i >= 0 ? i : weigh(s, ask); } }, "only lights": { pick: favour(["bloom", "thread", "spark", "ember"]) }, "only passes": { nerve: 9, pick: favour(["again", "relay", "twin", "graze"]) },
    "only safe": { pick: favour(["wick", "giant", "ember", "graze"]) }, "only small dives": { nerve: 3, pick: favour(["ember", "bloom", "spark", "thread"]) },
  },
  tally: s => ({ jars: s.beaten, best: s.best }),
  build: s => s.charms,

  draw(g, s) {
    const K = KINDS[s.kind], ph = s.at / s.L, list = spots(s), h = heartOf(s), can = worth(s), enough = can >= s.left, grown = clamp((s.t - s.came) * 3, 0, 1), dead = !!s.done || s.won, mine = s.who === -1, beat = Math.max(0, 1 - (s.at % 72) / 40);
    sky(g, s, ...K.sky);
    const hurt = s.dive?.hit ? Math.max(0, 1 - (s.dive.t - .2 - (s.dive.hit - 1) * s.dive.gap) * 5) : 0, swell = (.6 + .4 * grown) * (1 + hurt * .09);
    if (!dead) {
      g.save(); g.translate(h.x + (enough && !s.dive ? Math.sin(s.real * 60) * 1.6 : 0), h.y); g.scale(swell, swell); g.translate(-h.x, -h.y); g.globalAlpha = grown; beast(g, s, K, ph, h, list, beat); g.restore(); g.globalAlpha = 1;
      list.forEach((p, k) => { const d = s.dark[k]; if (d) disc(g, p.x, p.y, 3 + 4 * (1 - d / DARK), "#ffffff38"); else { const f = folds(s, k) ? clamp((dist(s, p) - FOLD + 14) / 60, 0, 1) : 1; if (folds(s, k)) ring(g, p.x, p.y, 12, K.tint, 3); glow(g, p.x, p.y, 24 * f + 1, CREAM, .5); disc(g, p.x, p.y, 2 + (5.5 + beat) * f, CREAM); } });
      if (!s.dive) heart(g, s, h, can, enough, beat, s.base && dist(keeperAt(s), h) < 125);
    }
    if (s.dive) { flock(g, s, h); return badges(g, s); }
    const you = { x: s.x, y: s.y }, size = wide(s), ahead = s.level >= 6 ? 5 : 8, keeper = holder(s), at = keeper ? path(keeper, s.at) : you;
    if (keeper) { line(g, [you, at], has(s, "thread") ? "#8fe8ffcc" : "#ffd45c3c", has(s, "thread") ? 4 : 3); }
    if (s.base && !dead) flame(g, s, at);
    // Until you have parted, a ring shows how far. Then he is ringed, ready to be caught.
    if (keeper) { const d = dist(you, at); if (!s.parted) ring(g, at.x, at.y, PART, "#ffffff" + (d > PART * .6 ? "66" : "30"), 2); else ring(g, at.x, at.y, 42 + beat * 6, "#ffffff", 4); }
    for (const q of s.past) {
      const p = path(q, s.at), c = HUES[q.hue], z = path(q, s.at + 12), lit = q === keeper, coal = burnt(s, q);
      if (q.fresh || q.asleep) { g.globalAlpha = q.fresh ? .4 : .2; disc(g, p.x, p.y, R * size, q.fresh ? c : "#9fb3c8"); eyes(g, p.x, p.y, R * size, z.x - p.x, z.y - p.y, { shut: q.asleep }); g.globalAlpha = 1; continue; }
      // Where he is about to be. The one with the flame shows much more of his way.
      let was = p; const many = lit ? ahead * 2 : ahead; for (let k = 1; k <= many; k++) { const e = path(q, s.at + k * 8); g.globalAlpha = .8 * (1 - k / (many + 2)); line(g, [was, e], lit ? GOLD : coal ? "#ff4a3a" : c, (1 - k / (many + 3)) * (lit ? 12 : 8) * size); was = e; }
      g.globalAlpha = 1; if (coal) { disc(g, p.x, p.y, (R + 5) * size, "#ff4a3a"); body(g, p, R * size, "#3a1a22", z.x - p.x, z.y - p.y); continue; } if (mine && s.base) ring(g, p.x, p.y, (R + 8) * size + beat * 4, "#ffffffcc", 3); body(g, p, R * size, c, z.x - p.x, z.y - p.y);
    }
    const c = HUES[s.count % HUES.length], v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), q = 1 + clamp(v / 2600, 0, .32), wake = []; for (let k = 12; k >= 1; k--) if (k * EVERY < s.run) wake.push(path({ way: s.way }, Math.floor(s.at / EVERY) * EVERY - (k - 1) * EVERY)); wake.push(you); g.globalAlpha = .4; line(g, wake, c, 9); g.globalAlpha = 1;
    if (!s.safe || s.real * 12 % 2 < 1.3) { g.save(); g.translate(s.x, s.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a); ball(g, 0, 0, R * 1.2, "#fff"); eyes(g, 0, 0, R * 1.2, s.vx, s.vy); g.restore(); }
    // The loop fills up round you. When it closes, you come apart in two.
    g.beginPath(); g.arc(s.x, s.y, 21, -TAU / 4, -TAU / 4 + TAU * clamp(s.run / s.L, 0, 1)); g.strokeStyle = c; g.lineWidth = 3; g.lineCap = "round"; g.stroke();
    if (s.base && !dead) price(g, s, at, can, enough);
    const said = s.said, age = said ? s.t - said.t : 9; if (said && age < 2.2) { g.globalAlpha = clamp((2.2 - age) * 3, 0, 1); text(g, said.str, 201, 121, 20, "#0008"); text(g, said.str, 200, 119, 20, said.color); g.globalAlpha = 1; }
    else if (s.stage < 3 && enough && mine && !dead) text(g, "Dive into the heart", 200, 119, 20, GOLD); else if (s.stage === 1 && !dead && s.base) text(g, mine ? s.past.some(q => ready(s, q)) ? "Touch him to pass the flame" : "" : s.parted ? "Now catch him" : "Let him go", 200, 119, 20, GOLD);
    badges(g, s);
  },
  card(g, it, x, y, r) { picture(g, it.id, x, y, r); },
  fx: {
    light(k, e) { k.sound(e.mine ? "note" : "pluck", e.n, e.mine ? .16 : .1); k.ring(e.x, e.y, 32, e.mine ? "#fff" : GOLD, 3); k.burst(e.x, e.y, e.mine ? CREAM : GOLD, { n: 7, speed: 190, size: 4 }); if (e.mine) k.buzz(6); },
    pass(k, e) { const c = e.hue < 0 ? "#ffffff" : HUES[e.hue]; k.sound("chord", [e.n + 2, e.n + 4, e.n + 7], .11, .03); k.sound("snap", .5); k.ring(e.x, e.y, 60 + e.n * 9, GOLD, 7, .4); k.burst(e.x, e.y, GOLD, { n: 14 + e.n * 2, speed: 260 + e.n * 25, size: 5 }); k.burst(e.x, e.y, c, { n: 8, speed: 200 }); k.shake(2 + e.n * .8); k.buzz(18); },
    out(k, e) { k.sound("bad"); k.burst(e.x, e.y, "#8a94a8", { n: 22, speed: 150, size: 8 }); k.say(e.x, e.y - 30, "Burnt out", "#c8d2e6", 25); k.buzz(40); },
    graze(k, e) { k.say(e.x, e.y - 60, "Close!", "#ffb0c4", 26); k.sound("chord", [e.n + 3, e.n + 5], .09, .03); k.burst(e.x, e.y, "#ff7f9e", { n: 24, speed: 280 }); },
    split(k, e) { k.sound("chord", [e.n, e.n + 2], .07, .03); k.ring(e.x, e.y, 80, HUES[e.hue], 5, .4); }, leave(k, e) { k.burst(e.x, e.y, HUES[e.hue], { n: 8, speed: 120 }); },
    crash(k, e) { k.sound("bad"); k.shake(16); k.flash("#ff4365", .4); k.burst(e.x, e.y, "#fff", { n: 26, speed: 400, size: 7 }); k.burst(e.x, e.y, HUES[e.hue], { n: 22, speed: 300 }); if (e.lost) k.say(200, 585, "\u2212" + fmt(e.lost), "#ff9db0", 50); k.buzz(90); },
    late(k) { k.sound("bad"); k.say(200, 585, "Too late. Half as strong.", "#ffd0d8", 25); }, offer(k) { k.sound("swish", .5); }, chosen(k) { k.sound("snap", .8); k.buzz(12); }, dive(k) { k.sound("swish", 1); }, heal(k, e) { k.sound("chord", [9, 12, 14], .08, .05); k.say(e.x, e.y + 110, "Twice over: a heart", "#ffb3bf", 25); },
    blow(k, e) { const f = e.n / e.of; k.sound("thud", .35 + f * .65); k.sound("note", 3 + e.n, .22); k.shake(4 + f * 11); k.ring(e.x, e.y, 90 + e.n * 34, HUES[e.n % HUES.length], 9, .5); k.burst(e.x, e.y, HUES[e.n % HUES.length], { n: 14, speed: 420, size: 7 }); k.buzz(10 + e.n * 3); if (e.breaks) { k.flash("#fff", .5); k.sound("snap", 1); } },
    short(k, e) { k.sound("bad"); k.ring(e.x, e.y, 120, "#fff", 4); },
    broken(k, e) { k.sound("chord", [5, 7, 9, 12, 14, 17], .12, .05); k.sound("thud", 1); k.flash("#fff", .8); k.shake(16); for (let i = 0; i < 6; i++) { k.ring(e.x, e.y, 160 + i * 90, HUES[i], 12, .5 + i * .1); k.burst(e.x, e.y, HUES[i], { n: 22, speed: 300 + i * 150, size: 9, life: .9 }); } k.buzz(60, 30, 90); },
    arrive(k) { k.sound("swish", .7); },
  },
};

// ---- Pictures ----
function body(g, p, r, c, dx, dy) { ball(g, p.x, p.y, r, c); eyes(g, p.x, p.y, r, dx, dy); }
const keeperAt = s => { const q = holder(s); return q ? path(q, s.at) : s; };
function heart(g, s, h, can, enough, beat, crowded) {
  const on = open(s), r = HEART + (enough ? 5 : 2) * beat;
  if (on) glow(g, h.x, h.y, enough ? 120 : 76, enough ? GOLD : "#ff7f9e", enough ? .7 : .4); disc(g, h.x, h.y, r, !on ? "#00000066" : enough ? "#c98a14" : "#a8324f");
  // The rim is what it has left. The gold on it is what a dive would take now.
  const all = s.left / s.full, take = Math.min(1, can / s.left) * all; for (const [to, col] of [[all, "#ffffff5c"], [take, GOLD]]) if (to > 0) { g.beginPath(); g.arc(h.x, h.y, r + 8, -TAU / 4, -TAU / 4 + TAU * to); g.strokeStyle = col; g.lineWidth = 7; g.lineCap = "round"; g.stroke(); }
  if (s.kind === "crown") { const out = HEART + 14, tip = 6 + 44 * clamp(.5 + turn(s.at / s.L) * 1.6, 0, 1); g.fillStyle = "#ffb4a4"; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, w = .5; g.beginPath(); g.moveTo(h.x + Math.cos(a - w) * out, h.y + Math.sin(a - w) * out); g.lineTo(h.x + Math.cos(a) * Math.min(tip, out - 2), h.y + Math.sin(a) * Math.min(tip, out - 2)); g.lineTo(h.x + Math.cos(a + w) * out, h.y + Math.sin(a + w) * out); g.closePath(); g.fill(); } }
  if (s.kind === "ray") { const q = SHIELD - R; for (const [w, col] of [[17, "#0a3336"], [11, "#c9ffe6"]]) { g.beginPath(); g.arc(h.x, h.y, q, s.face - COVER, s.face + COVER); g.lineWidth = w; g.lineCap = "round"; g.strokeStyle = col; g.stroke(); } const e = { x: h.x + Math.cos(s.face) * q, y: h.y + Math.sin(s.face) * q }; disc(g, e.x, e.y, 15, "#c9ffe6"); eyes(g, e.x, e.y, 15, Math.cos(s.face), Math.sin(s.face)); }
  // One number at a time: near the heart, only the flame's.
  if (crowded) return; const str = fmt(s.left); text(g, str, h.x, h.y + 1, str.length > 5 ? 17 : str.length > 3 ? 20 : 25, on ? "#ffffffcc" : "#ffffff66");
}
// The one bright thing on the screen. It burns behind the bodies, so you can tell them apart.
function flame(g, s, p) {
  const n = s.passes, r = 20 + Math.min(16, n * 1.7), low = n && s.fuse < .35, t = s.real;
  glow(g, p.x, p.y, 74 + n * 7, low ? "#ff4a3a" : "#ffb63c", .85);
  for (const [k, c] of [[1, "#ff7a2c"], [.7, "#ffc94a"], [.42, "#fffbe6"]]) { const q = r * k; g.globalAlpha = .82; g.beginPath(); for (let i = 0; i <= 6; i++) { const x = p.x + (i / 3 - 1) * q * .85, y = p.y - 12 - (i % 2 ? q * (1.5 + .35 * Math.sin(t * 17 + i * 2.1)) : q * .55) * (1 - Math.abs(i / 3 - 1) * .5); g[i ? "lineTo" : "moveTo"](x, y); } g.quadraticCurveTo(p.x + q * .7, p.y - 6, p.x, p.y - 6); g.quadraticCurveTo(p.x - q * .7, p.y - 6, p.x - q * .85, p.y - 12); g.fillStyle = c; g.fill(); } g.globalAlpha = 1;
  if (n) { ring(g, p.x, p.y, 28, "#00000066", 6); g.beginPath(); g.arc(p.x, p.y, 28, -TAU / 4, -TAU / 4 + TAU * clamp(s.fuse, 0, 1)); g.strokeStyle = low ? "#ff5a48" : "#fff0b8"; g.lineWidth = 6; g.lineCap = "round"; g.stroke(); }
}
// The one big number.
function price(g, s, p, can, enough) {
  const n = s.passes, fresh = Math.max(0, 1 - (s.t - (s.hop?.t ?? -9)) * 5), z = (24 + Math.min(26, n * 2.8)) * (1 + fresh * .45), str = fmt(can), x = clamp(p.x, 20 + str.length * z * .3, 380 - str.length * z * .3), y = p.y < 175 ? p.y + 56 : p.y - 62 - n * 1.5; text(g, str, x + 2, y + 3, z, "#000a", "center", 900); text(g, str, x, y, z, enough ? GOLD : "#fff", "center", 900);
}
function badges(g, s) { s.charms.forEach((id, k) => { g.save(); g.globalAlpha = .7; picture(g, id, 200 + (k - (s.charms.length - 1) / 2) * 34, s.H - 16, 10); g.restore(); }); g.globalAlpha = 1; }
function flock(g, s, h) {
  const d = s.dive, f = d.hit / d.n; g.globalAlpha = .5; g.fillStyle = "#050a18"; g.fillRect(-260, -260, 920, s.H + 520); g.globalAlpha = 1;
  glow(g, h.x, h.y, 120 + 260 * f, f > .6 ? GOLD : "#ff7f9e", .9);
  for (let i = d.hit; i < d.n; i++) { const q = d.flock[i], t = clamp((d.t - i * d.gap) / .2, 0, 1), e = t * t, p = { x: mix(q.x, h.x, e), y: mix(q.y, h.y, e) }, c = q.hue < 0 ? "#fff" : HUES[q.hue], b = Math.max(0, e - .3); if (t) line(g, [{ x: mix(q.x, h.x, b), y: mix(q.y, h.y, b) }, p], c, 14); body(g, p, R * 1.15, c, h.x - q.x, h.y - q.y); }
  if (d.hit) { const pop = 1 + Math.max(0, 1 - (d.t - .2 - (d.hit - 1) * d.gap) * 9) * .22, str = fmt(d.total), z = Math.min(46 + d.hit * 8, 640 / str.length) * pop, y = clamp(h.y, 230, 560); text(g, str, 203, y + 4, z, "#0008", "center", 900); text(g, str, 200, y, z, d.total >= s.left ? GOLD : "#fff", "center", 900); }
}
function beast(g, s, K, ph, h, list, beat) {
  const c = K.tint, big = s.stage === BEASTS;
  g.lineCap = g.lineJoin = "round";
  const soft = (pts, w, a) => { line(g, pts, c + a, w); };
  if (s.kind === "jelly") {
    for (let j = 0; j < 4; j++) { const root = { x: 104 + 64 * j, y: 262 }, a = list.slice(2 + j * 3, 5 + j * 3); soft([root, ...a, { x: a[2].x + 10 * turn(ph, .2), y: a[2].y + 70 }], 20, "22"); soft([root, ...a, { x: a[2].x + 10 * turn(ph, .2), y: a[2].y + 70 }], 5, "66"); }
    const w = 172 + 6 * turn(ph * 2), y = 272; g.beginPath(); g.moveTo(200 - w, y); g.bezierCurveTo(200 - w, 60, 200 + w, 60, 200 + w, y); for (let k = 0; k < 6; k++) { const x = 200 + w - (k + .5) * w / 3; g.quadraticCurveTo(x, y + 34 + 6 * turn(ph, k * .2), 200 + w - (k + 1) * w / 3, y); } g.closePath(); g.fillStyle = c + "33"; g.fill(); g.strokeStyle = c + "99"; g.lineWidth = big ? 7 : 4; g.stroke();
  } else if (s.kind === "star") {
    for (let j = 0; j < 5; j++) { const [a, b] = list.slice(4 + j * 2, 6 + j * 2), tip = { x: b.x + (b.x - a.x) * .35, y: b.y + (b.y - a.y) * .35 }; soft([h, tip], 74, "1e"); soft([h, tip], 46, "2c"); }
    disc(g, h.x, h.y, 78, c + "38"); ring(g, h.x, h.y, 78 + 4 * beat, c + "88", 4);
  } else if (s.kind === "ray") {
    const l = list.slice(0, 3), r = list.slice(3, 6), tail = list.slice(6, 11); g.beginPath(); g.moveTo(200, 200); g.quadraticCurveTo(110, 214, l[2].x - 14, l[2].y); g.quadraticCurveTo(l[0].x, l[0].y + 40, 200, 392); g.quadraticCurveTo(r[0].x, r[0].y + 40, r[2].x + 14, r[2].y); g.quadraticCurveTo(290, 214, 200, 200); g.closePath(); g.fillStyle = c + "33"; g.fill(); g.strokeStyle = c + "99"; g.lineWidth = 4; g.stroke(); soft([{ x: 200, y: 380 }, ...tail], 16, "22"); soft([{ x: 200, y: 380 }, ...tail], 5, "77");
  } else if (s.kind === "crown") {
    line(g, list, c + "22", 40, true); line(g, list, c + "66", 4, true); list.forEach(p => line(g, [h, p], c + "24", 14)); disc(g, h.x, h.y, 70, c + "33");
  } else { const pts = []; for (let k = 0; k <= 30; k++) pts.push(eel(ph - k * .027)); for (let k = 30; k > 0; k--) line(g, [pts[k], pts[k - 1]], c + "55", 46 - k * 1.25); disc(g, h.x, h.y, 48, c + "77"); }
}
function picture(g, id, x, y, r) {
  const c = CHARMS[id]?.tint ?? "#fff", u = r / 40, at = (dx, dy) => ({ x: x + dx * u, y: y + dy * u }), you = (dx, dy, q = 10, col = c) => { const p = at(dx, dy); ball(g, p.x, p.y, q * u, col); if (r > 15) eyes(g, p.x, p.y, q * u, 1, 0); }, lamp = (dx, dy, q = 7, col = CREAM) => { const p = at(dx, dy); glow(g, p.x, p.y, q * 2.6 * u, col, .8); disc(g, p.x, p.y, q * u, col); }, l = (pts, w = 3, col = c) => line(g, pts.map(q => at(...q)), col, w * u);
  const fire = (dx, dy, q = 12) => { glow(g, x + dx * u, y + dy * u, q * 2.4 * u, "#ffb63c", .8); for (const [k, col] of [[1, "#ff7a2c"], [.55, "#ffe27a"]]) { g.beginPath(); g.moveTo(x + dx * u, y + (dy - q * 1.6 * k) * u); g.quadraticCurveTo(x + (dx + q * 1.4 * k) * u, y + (dy + q * .7) * u, x + dx * u, y + (dy + q * .8) * u); g.quadraticCurveTo(x + (dx - q * 1.4 * k) * u, y + (dy + q * .7) * u, x + dx * u, y + (dy - q * 1.6 * k) * u); g.fillStyle = col; g.fill(); } };
  if (id === "thread") { l([[-26, 16], [26, -12]], 4); you(-26, 16, 11, "#fff"); fire(26, -12, 12); lamp(0, 2); }
  else if (id === "bloom") { l([[-16, 8], [18, -12]], 3); lamp(-16, 8, 11); lamp(18, -12, 9); }
  else if (id === "twin") { l([[0, -30], [0, 30]], 2, "#ffffff55"); you(-17, 0, 13); you(17, 0, 13); }
  else if (id === "wick") { you(0, 16, 13); fire(0, -10, 14); }
  else if (id === "giant") { you(6, -2, 25); you(-26, 22, 8, "#fff"); }
  else if (id === "graze") { you(-13, 4, 14, "#fff"); you(13, 4, 14); l([[0, -26], [0, -16]], 4); }
  else if (id === "relay") { you(-22, 14, 11); you(22, 14, 11, "#ffd45c"); fire(0, -10, 11); }
  else if (id === "again") { you(0, 4, 13); fire(-18, -12, 9); fire(18, -12, 9); }
  else if (id === "ember") { l([[-22, 20], [22, 20]], 8, "#6a3a34"); fire(0, 8, 13); }
  else if (id === "spark") { fire(0, 2, 11); for (let k = 0; k < 5; k++) lamp(28 * Math.cos(k * 1.257 - 1.57), 28 * Math.sin(k * 1.257 - 1.57), 5); }
}

// ---- Simulated players: the same thumb, different wishes. ----
// Where to go to meet a past self: the first place on his way that can be reached in time.
export function meet(s, q, v, most = 3, aside = 0) {
  for (let t = .08; t < most; t += .06) { const p = path(q, s.at + t * 120), d = dist(p, s); if (Math.max(0, d - REACH * .6) / v <= t) { const z = path(q, s.at + t * 120 + 12), l = Math.hypot(z.x - p.x, z.y - p.y) || 1, side = ((s.x - p.x) * -(z.y - p.y) + (s.y - p.y) * (z.x - p.x)) >= 0 ? 1 : -1; return { x: clamp(p.x - (z.y - p.y) / l * aside * side, 16, 384), y: clamp(p.y + (z.x - p.x) / l * aside * side, 98, s.H - 20), t }; } }
  return null;
}
export function hand(wish = {}) {
  return (s, m) => {
    const skill = m.skill ?? .7;
    if (!m.on || s.dive) { m.on = true; m.fx = 200; m.fy = 420; m.wait = 0; m.dx = m.dy = 0; return { down: !s.dive, x: 200, y: 420 }; }
    if (--m.wait <= 0) {
      m.wait = 4 + Math.round((1 - skill) * 22 + m.r() * 4); const v = 340 + skill * 260, list = spots(s), h = heartOf(s), can = worth(s), mine = s.who === -1, left = s.passes ? s.fuse * burns(s, !mine) : 9, home = dist(s, h) / v + .25;
      let goal = null, dives = false;
      if (wish.blind) dives = mine && s.base > 0 && open(s) && can >= s.left;
      else if (!mine) { const p = meet(s, holder(s), v, left + .5); goal = p ?? path(holder(s), s.at + 40);
        // He must be let go before he can be caught. Under the star he gathers best alone, so catch him late.
        if (!s.parted && !wish.stays || s.kind === "star" && !wish.alike && !wish.stays && left > (p ? p.t : 1) + .7) { const f = path(holder(s), s.at + 40), a = Math.atan2(s.y - f.y, s.x - f.x); goal = { x: clamp(f.x + Math.cos(a) * 150, 20, 380), y: clamp(f.y + Math.sin(a) * 150, 110, s.H - 40) }; } }
      else if (s.base) {
        const full = can >= s.left * (wish.over ?? 1), stop = s.passes >= (wish.nerve ?? 5 + s.stage) && s.law !== "whole"; dives = full || stop;
        // The crown: be there as the teeth open, and pass once more rather than wait.
        if (dives && !wish.alike && !open(s, s.at + home * 120)) dives = false;
        if (!dives) { let best = null; for (const q of s.past) if (ready(s, q)) { const p = meet(s, q, v, Math.min(3, left), 0); if (p && (!best || p.t < best.t)) best = p; } if (best && s.base >= (s.passes ? 0 : 8)) goal = best; else if (s.passes && left < home + .9 && can > s.left * .08) dives = true; }
        if (dives && !open(s) && left > .6) dives = false;
      }
      // Rock across a burnt self's edge, for as long as that pays.
      if (wish.rocks && mine && s.passes && has(s, "graze") && worth(s) < s.left) { let q = null, near = 170; for (const o of s.past) if (burnt(s, o)) { const d = dist(path(o, s.at), s); if (d < near) { near = d; q = o; } } if (q && (s.past.every(o => !ready(s, o)) || near < 70)) { const p = path(q, s.at + 24), a = Math.atan2(s.y - p.y, s.x - p.x), d = near > 47 ? 36 : 62; goal = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }; dives = false; } }
      if (wish.waits && s.time > (wish.late ?? -1)) dives = false;
      if (dives) goal = heartOf(s, s.at + 18);
      // The ray: round the shield, whichever way is shorter.
      if (dives && !wish.alike && shielded(s, s, h)) { const a = Math.atan2(s.y - h.y, s.x - h.x), side = bend(a, s.face) >= 0 ? 1 : -1; goal = { x: h.x + Math.cos(a + side * .9) * (SHIELD + 14), y: h.y + Math.sin(a + side * .9) * (SHIELD + 14) }; }
      if (!goal) { let near = 1e9; list.forEach((p, k) => { if (s.dark[k] > .25 || folds(s, k)) return; const d = dist(p, s) + m.r() * (1 - skill) * 90; if (d < near) { near = d; goal = p; } }); goal ??= { x: 60, y: 420 }; }
      const wobble = (1 - skill) * 16; goal = { x: goal.x + m.r.in(-wobble, wobble), y: goal.y + m.r.in(-wobble, wobble) };
      let best = null;
      for (let k = 0; k <= 32; k++) {
        const a = k / 16 * TAU, sp = k === 32 ? 0 : k < 16 ? v : v * .5, dx = Math.cos(a) * sp, dy = Math.sin(a) * sp; let cost = dist({ x: s.x + dx * .12, y: s.y + dy * .12 }, goal);
        for (const t of [.04, .09, .15, .22, .3, .4]) {
          if (t > .1 + skill * .35) break; const x = clamp(s.x + dx * t, 16, 384), y = clamp(s.y + dy * t, s.top + 6, s.H - 20);
          for (const q of s.past) if (burnt(s, q)) { const p = path(q, s.at + t * 120), d = Math.hypot(p.x - x, p.y - y), room = touch(s) + 6 + 14 * t; if (d < room) cost += (room - d) * (15 - t * 24); }
          if (!dives && mine && s.base && Math.hypot(x - h.x, y - h.y) < HEART + 10) cost += 120;
        }
        if (!best || cost < best.cost) best = { cost, dx, dy };
      }
      m.dx = best.dx; m.dy = best.dy;
    }
    const nx = s.tx + m.dx * STEP, ny = s.ty + m.dy * STEP; if (nx < 17 || nx > 383) m.dx = 0; if (ny < s.top + 7 || ny > s.H - 21) m.dy = 0;
    m.fx += m.dx * STEP / 1.35; m.fy += m.dy * STEP / 1.35; return { down: true, x: m.fx, y: m.fy };
  };
}
function favour(ids) { return (s, ask) => { for (const id of ids) { const i = ask.cards.findIndex(c => c.id === id); if (i >= 0) return i; } return ask.extra.length ? ask.cards.length : 0; }; }
const LOVE = { thread: 7, bloom: 7, twin: 7, wick: 7, giant: 5, graze: 6, relay: 6, again: 7, ember: 7, spark: 6 };
function weigh(s, ask) {
  const gain = id => { let v = LOVE[id]; if (s.next === "few") v += { again: 3, twin: 3, relay: -3 }[id] ?? 0; if (s.next === "fast") v += { wick: 5, ember: 2 }[id] ?? 0; if (id === "spark") v += (has(s, "bloom") + has(s, "thread")) * 2; if (id === "relay") v += has(s, "twin") * 2; if (id === "wick" || id === "ember") v += has(s, "thread") * 2; return v; };
  const v = ask.cards.map(c => gain(c.id)), top = v.indexOf(Math.max(...v)); if (ask.extra.length && (s.hearts === 1 && s.charms.length > 1 || s.charms.length >= SLOTS && v[top] <= gain(s.charms[0]))) return ask.cards.length; return top;
}
