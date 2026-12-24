// Everything you swim, you swim again. Each loop leaves one more of you in the water, doing
// what you just did, and every light any of you touches is worth as much as there are of you.
// Dive into the heart and all of you strike at once. Touch yourself first and you all vanish.
import { Math } from "../kit/maths.mjs";
import { STEP, TAU, clamp, dist, mix } from "../kit/run.mjs";
import { ball, box, disc, eyes, glow, line, ring, sky, text } from "../kit/ink.mjs";
import { deal, offer } from "../kit/journey.mjs";

export const LOOP = 576, QUICK = 384, EVERY = 6, MOST = 8; // ticks: 4.8 s, or 3.2 s in a quick tide
const R = 13, TOUCH = 22, NEAR = 44, GLIDE = 17, SLOTS = 4, BEASTS = 10, FULL = 18, HEART = 34, DARK = 1.7;
const HUES = ["#ff9f6b", "#ffd45c", "#7fe3a1", "#5fd3f0", "#9aa4ff", "#e08cff", "#ff86b5", "#c8f06a"];
export const HEALTH = [40, 250, 900, 2200, 5000, 9000, 15000, 24000, 36000, 60000];
const TIME = 52, CREAM = "#fff3c4", GOLD = "#ffd45c";

export const CHARMS = {
  thread: { name: "Thread", tint: "#8fe8ff", line: "A thread joins you all. Lights it sweeps ring." },
  twin: { name: "Twin", tint: "#ff9fd0", line: "The first you after a dive brings a mirror twin." },
  bloom: { name: "Bloom", tint: "#ffd45c", line: "A light that rings sets off the one nearest it." },
  elder: { name: "Elder", tint: "#ffb27a", line: "The oldest of you counts six times." },
  kiss: { name: "Kiss", tint: "#ff7f9e", line: "Once a loop, touching yourself pays 20 instead." },
  giant: { name: "Giants", tint: "#a8f08a", line: "Past yous are huge, and count double." },
  spark: { name: "Spark", tint: "#ffe98a", line: "Every close pass wakes all the dark lights.", late: true },
  quick: { name: "Quick tide", tint: "#7fe3d0", line: "Loops are a third shorter. You multiply sooner.", late: true },
  encore: { name: "Encore", tint: "#c7a6ff", line: "After a dive, two more of you stay.", late: true },
  wave: { name: "Second wave", tint: "#7fb0ff", line: "Dive with seven or more and you all strike twice.", late: true },
};
const LAWS = { few: "Only five of you fit here.", dark: "Dark lights sting.", shy: "Its heart opens only half the time.", whole: "It heals. One dive must break it." };
const has = (s, id) => s.charms.includes(id);

// ---- The beasts. Each moves the same way every loop, so what you did lands again. ----
const turn = (ph, k = 0) => Math.sin((ph + k) * TAU), eel = u => ({ x: 200 + 118 * Math.sin(u * TAU * 2), y: 410 + 215 * Math.cos(u * TAU) });
const KINDS = {
  jelly: { sky: ["#08263f", "#0b4a63", "#0a2f4c"], tint: "#5fc8e8", heart: () => ({ x: 200, y: 196 }), lights(ph) { const l = [{ x: 44, y: 138 }, { x: 356, y: 138 }]; for (let j = 0; j < 4; j++) for (let m = 0; m < 3; m++) l.push({ x: 74 + 84 * j + (12 + 13 * m) * turn(ph, j * .13 - m * .16), y: 368 + m * 128 + (j % 2) * 34 }); return l; } },
  star: { sky: ["#2a1240", "#4a2360", "#241340"], tint: "#e08cff", heart: () => ({ x: 200, y: 404 }), lights(ph) { const l = [[48, 140], [352, 140], [48, 690], [352, 690]].map(([x, y]) => ({ x, y })); for (let j = 0; j < 5; j++) for (const d of [104, 172]) { const a = (j + ph) / 5 * TAU - TAU / 4; l.push({ x: 200 + Math.cos(a) * d, y: 404 + Math.sin(a) * d * 1.18 }); } return l; } },
  ray: { sky: ["#0a2d2c", "#12594f", "#0a3336"], tint: "#69e0b0", heart: () => ({ x: 200, y: 286 }), lights(ph) { const l = []; for (const side of [-1, 1]) for (const d of [84, 128, 168]) l.push({ x: 200 + side * d, y: 306 + d * .25 + d * .62 * turn(ph, d * -.0009) }); for (let k = 0; k < 5; k++) l.push({ x: 200 + (18 + 24 * k) * turn(ph, -k * .12), y: 420 + 68 * k }); l.push({ x: 52, y: 146 }, { x: 348, y: 146 }); return l; } },
  crown: { sky: ["#3a1424", "#6a2a3a", "#331428"], tint: "#ff9f8a", heart: () => ({ x: 200, y: 404 }), lights(ph) { const l = []; for (let k = 0; k < 12; k++) { const odd = k % 2, a = k / 12 * TAU + .22 * turn(ph, odd * .5), d = 122 + (odd ? 40 : 0) + 42 * turn(ph, odd * .5); l.push({ x: clamp(200 + Math.cos(a) * d, 26, 374), y: 404 + Math.sin(a) * d * 1.45 }); } return l; } },
  eel: { sky: ["#10203a", "#1c3a6a", "#101d3c"], tint: "#7fa8ff", heart: ph => eel(ph), lights(ph) { const l = []; for (let k = 0; k < 13; k++) l.push(eel(ph - .075 - k * .056)); return l; } },
};
const PLAN = ["jelly", "star", "ray", "crown", "eel", "jelly", "star", "crown", "ray", "eel"];
const spots = s => KINDS[s.kind].lights(s.at / s.L), heartOf = (s, at = s.at) => KINDS[s.kind].heart(at / s.L);
const open = (s, at = s.at) => s.law !== "shy" || at / s.L > .5;

// Where one of you is at a moment of the loop.
export function path(q, at) { const n = q.way.length / 2, a = ((at / EVERY) % n + n) % n, i = Math.floor(a), f = a - i, j = (i + 1) % n; return { x: q.way[i * 2] + (q.way[j * 2] - q.way[i * 2]) * f, y: q.way[i * 2 + 1] + (q.way[j * 2 + 1] - q.way[i * 2 + 1]) * f }; }
// A loop ends somewhere else than it began, so its last moments glide back round to the start.
export function closed(way, from) {
  const n = way.length / 2, out = way.slice(), a = from % n, z = (from + n - 1) % n, dx = way[a * 2] - way[z * 2], dy = way[a * 2 + 1] - way[z * 2 + 1];
  for (let j = 0; j < GLIDE; j++) { const k = (from + n - GLIDE + j) % n, t = (j + 1) / (GLIDE + 1), f = t * t * (3 - 2 * t); out[k * 2] = Math.round(way[k * 2] + dx * f); out[k * 2 + 1] = Math.round(way[k * 2 + 1] + dy * f); }
  return out;
}
const stays = s => 1 + Math.floor(s.stage / 3) + (has(s, "encore") ? 2 : 0);
const many = s => s.past.length + 1, most = s => s.law === "few" ? 5 : MOST;
const blows = s => many(s) * (has(s, "wave") && many(s) >= 7 ? 2 : 1);
export const worth = s => s.power * blows(s);
export const fmt = n => n < 1e5 ? String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ",") : n < 1e6 ? Math.round(n / 1000) + "k" : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + "M";
const big = q => has(q, "giant") ? 1.6 : 1;

function join(s, way, gold) { s.past.push({ way, gold, hue: s.count % HUES.length, id: s.count++, fresh: true, born: s.t }); while (many(s) > most(s)) { const old = s.past.shift(); s.emit("leave", { ...path(old, s.at), hue: old.hue }); } }
function pay(s, k, body, x, y, from) {
  const n = many(s), w = n * (body > 0 && s.past[body - 1].gold ? 2 : 1) * (body > 0 && has(s, "giant") ? 2 : 1) * (body === 1 && has(s, "elder") ? 6 : 1);
  s.power += w; s.dark[k] = DARK; s.armed[k] = false; if (!body) fill(s, 1);
  s.emit("light", { x, y, n: 3 + Math.round((740 - y) / 62) + (k % 2), mine: body === 0, hue: body > 0 ? s.past[body - 1]?.hue ?? 0 : -1, w, from });
}
// A loop in which you ring enough becomes a golden you, and everything it rings counts double.
function fill(s, n) { const was = s.fill; s.fill = Math.min(FULL, was + n); if (was < FULL && s.fill === FULL) s.emit("gold", { x: s.x, y: s.y, first: !s.golds++ }); }
function strikeLight(s, list, k, body) {
  pay(s, k, body, list[k].x, list[k].y);
  if (!has(s, "bloom")) return;
  let next = -1, near = 210; for (let j = 0; j < list.length; j++) if (!s.dark[j]) { const d = dist(list[j], list[k]); if (d < near) { near = d; next = j; } }
  if (next >= 0) pay(s, next, body, list[next].x, list[next].y, { x: list[k].x, y: list[k].y });
}
function crash(s, x, y, what) {
  if (s.safe > 0) return;
  const lost = worth(s), free = s.grace; s.grace = false; if (!free) s.hearts--;
  s.emit("crash", { x, y, lost, free, all: s.past.map(q => ({ ...path(q, s.at), hue: q.hue })) });
  if (free) s.said = { str: "Free, this once. Don't touch yourself.", t: s.t, color: "#ffb3bf" };
  s.past = []; s.twinned = false; s.power = 0; s.near = {}; s.run = 0; s.fill = 0; s.safe = 1; s.stop = .2;
  if (s.hearts <= 0) s.end((what === "self" ? "You touched yourself" : "A dark light stung you") + (lost > s.left * .5 ? " with " + fmt(lost) + " ready. It needed " + fmt(s.left) + "." : " on beast " + s.stage + "."));
}
function arrive(s, n) {
  s.stage = n; s.kind = PLAN[n - 1]; s.law = n === BEASTS ? "whole" : s.next; s.full = s.left = Math.round(HEALTH[n - 1] * (s.level >= 1 ? 1.35 : 1));
  s.time = s.limit = s.level >= 3 ? TIME - 9 : TIME; s.dark = spots(s).map(() => 0); s.armed = s.dark.map(() => false); s.came = s.t; s.power = 0; s.near = {}; s.run = 0; s.fill = 0; s.safe = Math.max(s.safe, .8); s.dives = 0; s.clear = false;
  while (many(s) > most(s)) s.past.shift(); for (const q of s.past) q.fresh = true;
  s.note = n + " of " + BEASTS; if (s.law) s.said = { str: LAWS[s.law], t: s.t, color: "#ffffff" }; s.emit("arrive", { n });
}
const boss = (s, n) => n === BEASTS || n % 3 === 0 || s.level >= 4 && n % 2 === 0;
function draft(s) {
  const n = s.stage + 1; s.next = boss(s, n) ? n === BEASTS ? "whole" : s.r.pick(["few", "dark", "shy"].filter(q => q !== s.law)) : "";
  const pool = Object.entries(CHARMS).filter(([id, q]) => !has(s, id) && (!q.late || n > 3 || s.level)), drop = s.charms.length >= SLOTS ? CHARMS[s.charms[0]].name : "";
  const cards = deal(s, pool.map(([id, q]) => ({ id, name: q.name, line: q.line, tint: q.tint, tag: drop && "drops " + drop })), s.level >= 5 ? 2 : 3);
  offer(s, { title: "Beast " + n + ": " + fmt(HEALTH[n - 1] * (s.level >= 1 ? 1.35 : 1)), line: s.next ? LAWS[s.next] : "", cards, extra: drop || s.hearts < s.most ? [{ id: "skip", name: s.hearts < s.most ? "Take a heart instead" : "Keep my four" }] : [] });
}

// ---- The dive ----
function dive(s) {
  const n = many(s), flock = [{ x: s.x, y: s.y, hue: -1 }, ...s.past.slice().reverse().map(q => ({ ...path(q, s.at), hue: q.hue }))], twice = blows(s) > n;
  s.dive = { t: 0, hit: 0, n: blows(s), power: s.power, total: 0, flock: twice ? [...flock, ...flock] : flock, gap: clamp(.9 / blows(s), .07, .17) }; s.dives++; s.emit("dive", { n });
}
function diving(s, dt) {
  const d = s.dive, h = heartOf(s); d.t += dt;
  while (d.hit < d.n && d.t >= .2 + d.hit * d.gap) { d.hit++; d.total += d.power; s.emit("blow", { ...h, n: d.hit, of: d.n, total: d.total, breaks: d.total >= s.left && d.total - d.power < s.left }); }
  if (d.hit < d.n || d.t < .2 + d.n * d.gap + .16) return;
  s.dive = null; s.twinned = false; s.score += d.total; const dead = d.total >= s.left, over = d.total >= s.full * 2 && s.dives === 1; s.best = Math.max(s.best, d.total);
  if (!dead && s.law === "whole") { s.said = { str: "Short by " + fmt(s.left - d.total) + ". It heals.", t: s.t, color: "#ffffff" }; s.emit("short", h); }
  else { s.left = Math.max(0, s.left - d.total); if (!dead) { s.said = { str: fmt(s.left) + " to go", t: s.t, color: "#ffffff" }; s.emit("short", h); } }
  // Some of you stay, golden ones first: one at the start, more as the beasts grow.
  s.past = s.past.slice().sort((a, b) => (b.gold ? 99 : 0) + b.id - (a.gold ? 99 : 0) - a.id).slice(0, stays(s)).sort((a, b) => a.id - b.id); for (const q of s.past) q.fresh = true;
  s.power = 0; s.near = {}; s.run = 0; s.fill = 0; s.safe = 1; s.clear = false; s.x = clamp(h.x, 60, 340); s.y = Math.min(h.y + 120, s.H - 60); s.tx = s.x; s.ty = s.y; s.vx = s.vy = 0;
  if (dead) { s.beaten = s.stage; if (over && s.hearts < 5) { s.hearts++; s.most = Math.max(s.most, s.hearts); s.emit("heal", h); } s.emit("broken", { ...h, over, total: d.total }); s.gone = { t: s.t, over }; if (s.stage === BEASTS) { s.win("Ten beasts down, and every blow was you."); return; } s.done = .42; }
  else if (s.time <= 0) s.end("It got away with " + fmt(s.left) + " of " + fmt(s.full) + " left.");
}

export default {
  id: "echo", name: "Echo", how: "Drag to swim. Every loop, one more of you.", tip: "Leave yourself room. A loop along the edge is easier to live with than one through the middle.", tint: "#1fb5a7", holds: true,
  ladder: ["Beasts are a third tougher.", "You have two hearts.", "Beasts leave sooner.", "Every second beast has a rule.", "Only two cards to choose from.", "You see less of where you will swim."],
  music: { bpm: 100, root: -3 }, cover: .8, demo: .7,
  begin(s) {
    Object.assign(s, { x: 200, y: s.H * .72, vx: 0, vy: 0, tx: 200, ty: s.H * .72, px: 0, py: 0, at: 0, L: LOOP, run: 0, way: [], past: [], count: 0, near: {}, power: 0, hearts: s.level >= 2 ? 2 : 3, most: s.level >= 2 ? 2 : 3, safe: 0, charms: [], next: "", law: "", grace: true, dive: null, done: 0, gone: null, said: null, beaten: 0, best: 0, taught: 0, twinned: false, kissed: -1, fill: 0, golds: 0, meter: 1, heat: .2 });
    s.way = Array.from({ length: LOOP / EVERY * 2 }, (_, i) => i % 2 ? Math.round(s.y) : 200); arrive(s, 1); s.fx.length = 0;
  },
  step(s, i, dt) {
    if (i.pressed) { s.px = i.x; s.py = i.y; }
    if (i.down) { s.tx = clamp(s.tx + (i.x - s.px) * 1.35, 16, 384); s.ty = clamp(s.ty + (i.y - s.py) * 1.35, s.top + 6, s.H - 20); s.px = i.x; s.py = i.y; }
    s.at = (s.at + 1) % s.L; s.safe = Math.max(0, s.safe - dt); s.heat = clamp(.2 + many(s) * .1, 0, 1); s.dark = s.dark.map(v => Math.max(0, v - dt));
    if (s.done > 0) { if ((s.done -= dt) <= 0) { s.done = 0; draft(s); return; } }
    else if (s.dive) { diving(s, dt); if (s.dive || s.over) return; }
    // The body follows the thumb as fast as a body can.
    const e = 1 - Math.exp(-26 * dt), ox = s.x, oy = s.y; let dx = (s.tx - s.x) * e, dy = (s.ty - s.y) * e; const far = Math.hypot(dx, dy), can = 860 * dt; if (far > can) { dx *= can / far; dy *= can / far; }
    s.x += dx; s.y += dy; s.vx = (s.x - ox) / dt; s.vy = (s.y - oy) / dt;
    if (s.at % EVERY === 0) { const k = s.at / EVERY; s.way[k * 2] = Math.round(s.x); s.way[k * 2 + 1] = Math.round(s.y); }
    if (s.done > 0) return;
    if (++s.run >= s.L && s.at % EVERY === 0) {
      s.run = 0; const gold = s.fill >= FULL; s.fill = 0; const way = closed(s.way, s.at / EVERY + 1);
      join(s, way, gold); if (has(s, "twin") && !s.twinned) { s.twinned = true; join(s, way.map((v, n) => n % 2 ? v : 400 - v), gold); }
      s.emit("split", { x: s.x, y: s.y, n: many(s), hue: s.past.at(-1).hue }); if (s.stage === 1 && s.taught === 0) { s.taught = 1; s.said = { str: "That was you.", t: s.t, color: "#ffffff" }; }
    }
    const you = { x: s.x, y: s.y }, all = [you, ...s.past.map(q => path(q, s.at))], list = spots(s), size = big(s);
    for (let b = 0; b < all.length; b++) for (let k = 0; k < list.length; k++) if (!s.dark[k] && dist(all[b], list[k]) < (b ? R * size : R + 2) + 14) strikeLight(s, list, k, b);
    if (has(s, "thread") && s.at % 2 === 0) for (let b = 1; b < all.length; b++) { const p = all[b], q = all[b + 1] ?? you, lx = q.x - p.x, ly = q.y - p.y, l = lx * lx + ly * ly; if (l > 1 && (b < all.length - 1 || all.length > 1)) for (let k = 0; k < list.length; k++) if (!s.dark[k]) { const t = clamp(((list[k].x - p.x) * lx + (list[k].y - p.y) * ly) / l, 0, 1); if (Math.hypot(p.x + lx * t - list[k].x, p.y + ly * t - list[k].y) < 11) strikeLight(s, list, k, q === you ? 0 : b); } }
    if (s.law === "dark") for (let k = 0; k < list.length; k++) if (s.dark[k]) { const d = dist(you, list[k]); if (!s.armed[k]) s.armed[k] = d > 40 && s.dark[k] < DARK - .4; else if (d < 23) { crash(s, list[k].x, list[k].y, "dark"); return; } }
    // Passing close pays once, at the closest moment, and pays again only after parting.
    for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
      const d = dist(all[a], all[b]), touch = TOUCH * (a ? 1 : (1 + size) / 2), q = s.past[b - 1], id = (a ? s.past[a - 1].id : "you") + "-" + q.id;
      if (!a) {
        if (q.fresh) { if (d > touch + 22 && s.t - q.born > .35) q.fresh = false; continue; }
        if (d < touch && !s.safe) { if (has(s, "kiss") && s.kissed !== s.count) { s.kissed = s.count; q.fresh = true; s.power += 20 * many(s); s.emit("kiss", { x: all[b].x, y: all[b].y }); continue; } crash(s, (you.x + all[b].x) / 2, (you.y + all[b].y) / 2, "self"); return; }
      }
      const was = s.near[id];
      if (d < touch + NEAR - TOUCH) { if (was == null) s.near[id] = d; else if (was > 0) { if (d < was) s.near[id] = d; else if (d > was + 3) { s.near[id] = -1; const hair = !a && was < touch + 7, w = many(s) * (hair ? 10 : 4); s.power += w; if (!a) fill(s, hair ? 4 : 2); if (has(s, "spark")) s.dark = s.dark.map(v => Math.min(v, .3)); s.emit("pass", { x: (all[a].x + all[b].x) / 2, y: (all[a].y + all[b].y) / 2, mine: !a, hair, hue: q.hue, n: many(s) }); } } }
      else if (was != null && d > touch + 40) delete s.near[id];
    }
    // A heart that comes up under you is not a dive. You have to have been outside it.
    const h = heartOf(s), off = dist(you, h); if (off > HEART + 26) s.clear = true;
    if (s.power && s.clear && open(s) && off < HEART) { dive(s); return; }
    s.time -= dt; s.meter = Math.max(0, s.time / s.limit);
    if (s.time <= 0) { s.time = 0; if (s.power) { s.said = { str: "Time! All in.", t: s.t, color: GOLD }; dive(s); } else s.end("It got away with " + fmt(s.left) + " of " + fmt(s.full) + " left."); }
  },
  chosen(s, id) {
    if (id === "skip") { if (s.hearts < s.most) s.hearts++; } else { if (s.charms.length >= SLOTS) s.charms.shift(); s.charms.push(id); }
    const L = has(s, "quick") ? QUICK : LOOP;
    if (L !== s.L) { const n = L / EVERY, again = way => { const q = { way }, out = []; for (let k = 0; k < n; k++) { const p = path(q, k * way.length / 2 / n * EVERY); out.push(Math.round(p.x), Math.round(p.y)); } return out; }; for (const q of s.past) q.way = again(q.way); s.way = again(s.way); s.at = Math.floor(s.at / s.L * n) * EVERY; s.L = L; }
    arrive(s, s.stage + 1);
  },
  hand, bot: (s, m) => hand()(s, m), pick: weigh,
  players: {
    planner: { pick: weigh }, careless: { nerve: 4, pick: (s, ask, r) => r.int(ask.cards.length) },
    greedy: { over: 2, nerve: 99, pick: weigh }, timid: { nerve: 3, pick: weigh },
    "only crowd": { nerve: 8, pick: favour(["wave", "quick", "twin", "elder"]) }, "only lights": { pick: favour(["thread", "bloom", "spark", "giant"]) },
    "only brushes": { close: 26, pick: favour(["spark", "kiss", "giant", "quick"]) }, "only small dives": { nerve: 4, pick: favour(["encore", "elder", "thread", "twin"]) },
  },
  tally: s => ({ jars: s.beaten, best: s.best }),
  build: s => s.charms,

  draw(g, s) {
    const K = KINDS[s.kind], ph = s.at / s.L, list = spots(s), h = heartOf(s), n = many(s), can = worth(s), enough = can >= s.left, grown = clamp((s.t - s.came) * 3, 0, 1), dead = !!s.done || s.won;
    sky(g, s, ...K.sky);
    const beat = Math.max(0, 1 - (s.at % 72) / 40);
    if (!dead) { const hurt = s.dive?.hit ? Math.max(0, 1 - (s.dive.t - .2 - (s.dive.hit - 1) * s.dive.gap) * 5) : 0, swell = (.6 + .4 * grown) * (1 + hurt * .09); g.save(); g.translate(h.x + (enough && !s.dive ? Math.sin(s.real * 60) * 1.6 : 0), h.y); g.scale(swell, swell); g.translate(-h.x, -h.y); g.globalAlpha = grown; beast(g, s, K, ph, h, list, beat); g.restore(); g.globalAlpha = 1; }
    if (!dead) list.forEach((p, k) => {
      const d = s.dark[k];
      if (d) { const f = 1 - d / DARK, sting = s.law === "dark" && s.armed[k]; if (sting) { glow(g, p.x, p.y, 24, "#ff3355", .5); disc(g, p.x, p.y, 9, "#5a1230"); ring(g, p.x, p.y, 10, "#ff5a78", 2.5); } else disc(g, p.x, p.y, 3 + 5 * f, "#ffffff40"); }
      else { const b = 1 + beat * .14; glow(g, p.x, p.y, 34 * b, CREAM, .8); disc(g, p.x, p.y, 10 * b, CREAM); }
    });
    const all = [{ x: s.x, y: s.y }, ...s.past.map(q => path(q, s.at))], size = big(s), ahead = s.level >= 6 ? 5 : 9;
    if (has(s, "thread") && !s.dive && all.length > 1) { const row = [...all.slice(1), all[0]]; line(g, row, "#8fe8ff44", 7); line(g, row, "#d6f7ffcc", 2); }
    if (!s.dive) s.past.forEach((q, i) => {
      const p = all[i + 1], c = HUES[q.hue], soft = q.fresh || s.safe > 0; let was = p;
      // Where it is about to be, thinning as it goes.
      for (let k = 1; k <= ahead; k++) { const z = path(q, s.at + k * 7); g.globalAlpha = (soft ? .3 : .75) * (1 - k / (ahead + 2)); line(g, [was, z], c, (1 - k / (ahead + 3)) * 9 * size); was = z; }
      g.globalAlpha = soft ? .45 : 1; glow(g, p.x, p.y, 34 * size, c, .5); const z = path(q, s.at + 12); body(g, p, R * size, c, z.x - p.x, z.y - p.y); if (q.gold) { ring(g, p.x, p.y, R * size + 1, GOLD, 4); glow(g, p.x, p.y, 44 * size, GOLD, .35); } if (i === 0 && has(s, "elder")) ring(g, p.x, p.y, R * size + 5, "#ffe9b0", 3); g.globalAlpha = 1;
    });
    // A bright thread of water between you and a past self that is nearly too close.
    if (!s.dive) s.past.forEach((q, i) => { const p = all[i + 1], d = dist(p, s), f = 1 - (d - TOUCH * size) / 60; if (!q.fresh && !s.safe && f > 0) { ring(g, p.x, p.y, R * size + 5, "#ffffff", 1 + 3 * clamp(f, 0, 1)); } });
    if (!s.dive) {
      const c = HUES[s.count % HUES.length], v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), q = 1 + clamp(v / 2600, 0, .32), mine = []; for (let k = 14; k >= 1; k--) if (k * EVERY < s.run) { const p = path({ way: s.way }, Math.floor(s.at / EVERY) * EVERY - (k - 1) * EVERY); mine.push(p); } mine.push(all[0]); g.globalAlpha = .35; line(g, mine, c, 10); g.globalAlpha = 1;
      if (!s.safe || s.real * 12 % 2 < 1.3) { glow(g, s.x, s.y, 56, "#fff", .75); g.save(); g.translate(s.x, s.y); g.rotate(a); g.scale(q, 1 / q); g.rotate(-a); ball(g, 0, 0, R * 1.2, "#fff"); g.restore();
        // You fill with gold as you ring.
        const f = s.fill / FULL; if (f) { g.save(); g.beginPath(); g.arc(s.x, s.y, R * 1.2, 0, TAU); g.clip(); g.fillStyle = GOLD; g.fillRect(s.x - 20, s.y + R * 1.2 - f * R * 2.4, 40, 40); g.restore(); if (f >= 1) glow(g, s.x, s.y, 70, GOLD, .7); }
        eyes(g, s.x, s.y, R * 1.2, s.vx, s.vy); }
      // The loop fills up round you. When it closes, you come apart in two.
      ring(g, s.x, s.y, 25, c + "33", 4); g.beginPath(); g.arc(s.x, s.y, 25, -TAU / 4, -TAU / 4 + TAU * clamp(s.run / s.L, 0, 1)); g.strokeStyle = c; g.lineWidth = 4; g.lineCap = "round"; g.stroke();
    }
    if (!dead && !s.dive) heart(g, s, h, can, enough, beat);
    if (s.dive) flock(g, s, h);
    const said = s.said, age = said ? s.t - said.t : 9; if (said && age < 2 && !s.dive) { g.globalAlpha = clamp((2 - age) * 3, 0, 1); text(g, said.str, 201, 121, 21, "#0008"); text(g, said.str, 200, 119, 21, said.color); g.globalAlpha = 1; }
    else if (s.stage === 1 && enough && !s.dive && !dead) { text(g, "Dive into the heart", 200, 119, 21, GOLD); }
    s.charms.forEach((id, k) => { g.globalAlpha = .7; g.save(); picture(g, id, 200 + (k - (s.charms.length - 1) / 2) * 34, s.H - 16, 10); g.restore(); g.globalAlpha = 1; });
  },
  card(g, it, x, y, r) { picture(g, it.id, x, y, r); },
  fx: {
    light(k, e) { if (e.mine) { k.sound("note", e.n, .2); k.ring(e.x, e.y, 40, "#fff", 4); k.burst(e.x, e.y, CREAM, { n: 9, speed: 200 }); k.buzz(7); } else { k.sound("pluck", e.n, .06); k.ring(e.x, e.y, 24, HUES[e.hue] ?? "#fff", 3); k.burst(e.x, e.y, HUES[e.hue] ?? "#fff", { n: 4, speed: 130, size: 4 }); } },
    pass(k, e) { k.sound("tick", e.mine ? .08 : .02); k.burst(e.x, e.y, e.mine ? "#ffffff" : HUES[e.hue], { n: e.hair ? 20 : e.mine ? 10 : 3, speed: e.hair ? 340 : 210, size: 4, life: .4 }); if (e.mine) { k.sound("swish", .5); k.ring(e.x, e.y, e.hair ? 60 : 34, "#fff", 4); } if (e.hair) { k.say(e.x, e.y - 26, "So close", "#ffffff", 22); k.sound("chord", [9, 12], .07, .03); k.buzz(14); } },
    gold(k, e) { k.sound("chord", [10, 12, 14], .08, .04); k.ring(e.x, e.y, 60, GOLD, 6); k.burst(e.x, e.y, GOLD, { n: 14, speed: 260 }); if (e.first) k.say(e.x, e.y - 34, "Gold: this you counts double", GOLD, 19); k.buzz(16); },
    kiss(k, e) { k.say(e.x, e.y - 26, "Kiss", "#ffb0c4", 26); k.sound("chord", [7, 10, 12], .09, .04); k.burst(e.x, e.y, "#ff7f9e", { n: 24, speed: 280 }); },
    split(k, e) { k.sound("chord", [e.n, e.n + 2, e.n + 4], .1, .03); k.ring(e.x, e.y, 90, HUES[e.hue], 6, .45); k.buzz(12); }, leave(k, e) { k.burst(e.x, e.y, HUES[e.hue], { n: 8, speed: 120 }); },
    crash(k, e) { k.sound("bad"); k.shake(16); k.flash("#ff4365", .4); k.burst(e.x, e.y, "#fff", { n: 26, speed: 400, size: 7 }); for (const q of e.all) { k.burst(q.x, q.y, HUES[q.hue], { n: 12, speed: 240 }); k.ring(q.x, q.y, 44, HUES[q.hue], 4); } if (e.lost) k.say(200, 330, "\u2212" + fmt(e.lost), "#ff9db0", 50); k.buzz(90); },
    dive(k) { k.sound("swish", 1); }, heal(k, e) { k.sound("chord", [9, 12, 14], .08, .05); k.say(e.x, e.y + 110, "Twice over: a heart", "#ffb3bf", 25); },
    blow(k, e) { const f = e.n / e.of; k.sound("thud", .35 + f * .65); k.sound("note", 3 + e.n, .22); k.shake(4 + f * 11); k.ring(e.x, e.y, 90 + e.n * 34, HUES[e.n % HUES.length], 9, .5); k.burst(e.x, e.y, HUES[e.n % HUES.length], { n: 14, speed: 420, size: 7 }); k.buzz(10 + e.n * 3); if (e.breaks) { k.flash("#fff", .5); k.sound("snap", 1); } },
    short(k, e) { k.sound("bad"); k.ring(e.x, e.y, 120, "#fff", 4); },
    broken(k, e) { k.sound("chord", [5, 7, 9, 12, 14, 17], .12, .05); k.sound("thud", 1); k.flash("#fff", .8); k.shake(16); for (let i = 0; i < 6; i++) { k.ring(e.x, e.y, 160 + i * 90, HUES[i], 12, .5 + i * .1); k.burst(e.x, e.y, HUES[i], { n: 22, speed: 300 + i * 150, size: 9, life: .9 }); } k.buzz(60, 30, 90); },
    arrive(k) { k.sound("swish", .7); },
  },
};

// ---- Pictures ----
function body(g, p, r, c, dx, dy) { ball(g, p.x, p.y, r, c); eyes(g, p.x, p.y, r, dx, dy); }
function heart(g, s, h, can, enough, beat) {
  const on = open(s), r = HEART + (enough ? 5 : 2) * beat, c = enough ? GOLD : "#ff7f9e";
  if (!on) { disc(g, h.x, h.y, HEART * .8, "#00000055"); ring(g, h.x, h.y, HEART * .8, "#ffffff55", 4); if (can) text(g, fmt(can), h.x, h.y, 20, "#ffffff88"); return; }
  glow(g, h.x, h.y, enough ? 130 : 86, c, enough ? .8 : .5); disc(g, h.x, h.y, r, enough ? "#c98a14" : "#a8324f");
  // The rim is what it has left. The gold on it is what a dive would take now.
  const all = s.left / s.full, take = Math.min(1, can / s.left) * all; for (const [to, col] of [[all, "#ffffff66"], [take, GOLD]]) if (to > 0) { g.beginPath(); g.arc(h.x, h.y, r + 9, -TAU / 4, -TAU / 4 + TAU * to); g.strokeStyle = col; g.lineWidth = 8; g.lineCap = "round"; g.stroke(); }
  // Past enough, a second rim fills. Whole, it is worth a heart.
  if (enough && !s.dives) { g.beginPath(); g.arc(h.x, h.y, r + 19, -TAU / 4, -TAU / 4 + TAU * clamp(can / s.full - 1, 0, 1)); g.strokeStyle = "#ff9fb0"; g.lineWidth = 6; g.stroke(); }
  const str = can ? fmt(can) : fmt(s.left), z = str.length > 5 ? 20 : str.length > 3 ? 25 : 30; text(g, str, h.x, h.y + 1, z, can ? "#fff" : "#ffffff77", "center", 900);
}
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
  const c = CHARMS[id]?.tint ?? "#fff", u = r / 40, you = (dx, dy, q = 10, col = c) => { ball(g, x + dx * u, y + dy * u, q * u, col); if (r > 15) eyes(g, x + dx * u, y + dy * u, q * u, 1, 0); }, lamp = (dx, dy, q = 7) => { glow(g, x + dx * u, y + dy * u, q * 2.6 * u, CREAM, .8); disc(g, x + dx * u, y + dy * u, q * u, CREAM); }, l = (pts, w = 3, col = c) => line(g, pts.map(([a, b]) => ({ x: x + a * u, y: y + b * u })), col, w * u);
  if (id === "thread") { l([[-28, 18], [0, -20], [28, 14]], 4); you(-28, 18); you(0, -20); you(28, 14, 11, "#fff"); }
  else if (id === "twin") { l([[0, -30], [0, 30]], 2, "#ffffff55"); you(-18, 0, 14); you(18, 0, 14); }
  else if (id === "bloom") { lamp(-16, 8, 11); lamp(18, -12, 8); l([[-16, 8], [18, -12]], 3); }
  else if (id === "elder") { you(0, 2, 18); ring(g, x, y + 2 * u, 27 * u, "#ffe9b0", 4 * u); }
  else if (id === "kiss") { you(-13, 4, 14, "#fff"); you(13, 4, 14); l([[0, -26], [0, -16]], 4); }
  else if (id === "giant") { you(6, -2, 25); you(-24, 22, 8, "#fff"); }
  else if (id === "spark") { you(-20, 12, 11, "#fff"); you(20, -12, 11); l([[-6, -12], [2, -2], [-4, 2], [6, 12]], 4, "#fff"); }
  else if (id === "quick") { ring(g, x, y, 24 * u, c, 5 * u); l([[0, 0], [0, -15]], 4); l([[0, 0], [11, 5]], 4); }
  else if (id === "encore") { you(-20, 10, 11); you(0, -8, 11); you(20, 10, 11); }
  else if (id === "wave") for (const q of [12, 22, 32]) ring(g, x, y, q * u, c, 4 * u);
}

// ---- Simulated players: the same thumb, different wishes. ----
export function hand(wish = {}) {
  return (s, m) => {
    const skill = m.skill ?? .7;
    if (!m.on || s.dive) { m.on = true; m.fx = 200; m.fy = 420; m.wait = 0; m.dx = m.dy = 0; return { down: !s.dive, x: 200, y: 420 }; }
    if (--m.wait <= 0) {
      m.wait = 4 + Math.round((1 - skill) * 22 + m.r() * 4); const v = 320 + skill * 260, list = spots(s), h = heartOf(s), can = worth(s), n = many(s), nerve = (wish.nerve ?? 7) + (s.stage === BEASTS ? 1 : 0);
      const go = s.power && open(s) && (can >= s.left * (wish.over ?? 1) || n >= nerve && s.law !== "whole" && s.time > 9 && can > s.left * .25);
      let goal = null; if (go) goal = heartOf(s, s.at + 18);
      else { let near = 1e9; list.forEach((p, k) => { if (s.dark[k] > .25) return; let d = dist(p, s) + m.r() * (1 - skill) * 90; for (const q of s.past) if (dist(path(q, s.at + 30), p) < 50) d += 60; if (d < near) { near = d; goal = p; } }); goal ??= { x: 60, y: 420 }; }
      let best = null;
      for (let k = 0; k <= 32; k++) {
        const a = k / 16 * TAU, sp = k === 32 ? 0 : k < 16 ? v : v * .5, dx = Math.cos(a) * sp, dy = Math.sin(a) * sp; let cost = dist({ x: s.x + dx * .14, y: s.y + dy * .14 }, goal) + m.r() * (1 - skill) * 14;
        for (const t of [.05, .11, .18, .26, .35, .45]) {
          if (t > .1 + skill * .38) break; const x = clamp(s.x + dx * t, 16, 384), y = clamp(s.y + dy * t, s.top + 6, s.H - 20);
          for (const q of s.past) { const p = path(q, s.at + t * 120), d = Math.hypot(p.x - x, p.y - y), room = 26 * big(s) + 20 * t; if (d < room + 10) cost += (room + 10 - d) * (15 - t * 20) * (q.fresh ? .3 : 1); else if (wish.close && d < 48) cost -= wish.close; }
          if (!go && s.power && Math.hypot(x - h.x, y - h.y) < HEART + 12) cost += 120; if (s.law === "dark") list.forEach((p, k) => { if (s.dark[k] > t && Math.hypot(p.x - x, p.y - y) < 34) cost += 90 - t * 100; });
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
const LOVE = { thread: 9, twin: 6, bloom: 8, elder: 7, kiss: 5, giant: 6, spark: 5, quick: 6, encore: 5, wave: 6 };
function weigh(s, ask) {
  const gain = id => { let v = LOVE[id]; if (s.next === "few") v += { wave: -9, twin: -2, quick: 1, encore: 2, elder: 2 }[id] ?? 0; if (s.next === "dark") v += { giant: 1, kiss: 0, bloom: -3, thread: -1 }[id] ?? 0; if (s.next === "whole") v += { wave: 4, encore: -4, kiss: 2 }[id] ?? 0; if (id === "spark") v += (has(s, "bloom") + has(s, "thread")) * 3; if (id === "quick") v += has(s, "wave") * 2; if (id === "wave") v += has(s, "quick") * 3 + has(s, "twin"); return v; };
  const v = ask.cards.map(c => gain(c.id)), top = v.indexOf(Math.max(...v)); if (ask.extra.length && (s.hearts === 1 && s.charms.length > 1 || s.charms.length >= SLOTS && v[top] <= gain(s.charms[0]))) return ask.cards.length; return top;
}
