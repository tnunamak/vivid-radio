// Red, in the game where a line can be broken. It sees old pictures, has a finger like everybody and swims under
// the same rules. It rings the fish that are worth the way. When the other has begun a long ring around some fish,
// it may go and cut that line. First it stops and looks at the place (`eye`), for as long as the other needs to
// see it and to answer: close the ring, or go another way. Then it swims there, and gives up when there is nothing left to cut.
// It breaks no line in any other way. A line that is in its way it goes round, and where there is no way round it looks first.
// While it may cut nothing it swims somewhere else then, for it never waits in front of a line.
import { Math } from "../../kit/maths.mjs";
import { STEP, TAU, W, H, clamp, dist, mix } from "../../kit/run.mjs";
import { breaks, ring } from "./wake.mjs";

// pace: how fast its finger goes, in the lagoon. delay, wait: ticks until it sees, and that it looks before it goes. blur: how far
// it misses. laps: how wide its rings are. cut: what a fish is worth that the other loses, against one of its own.
// These seven are how Red was before it had one number for its strength. The recordings of that time still need them.
export const RED = [
  { pace: 86, delay: 44, blur: 12, laps: [84], cut: .5, wait: 78 },
  { pace: 90, delay: 42, blur: 11.5, laps: [84], cut: .6, wait: 72 },
  { pace: 108, delay: 36, blur: 9, laps: [70, 84], cut: .7, wait: 66 },
  { pace: 198, delay: 20, blur: 3, laps: [38, 53, 70, 84], cut: 1.2, wait: 46 },
  { pace: 205, delay: 18, blur: 2.5, laps: [38, 53, 70, 84], cut: 1.3, wait: 42 },
  { pace: 218, delay: 15, blur: 2, laps: [38, 53, 70, 84], cut: 1.4, wait: 38 },
  { pace: 230, delay: 12, blur: 1.5, laps: [38, 53, 70, 84], cut: 1.5, wait: 34 },
];
// One number says how strong Red is: 0 to MOST. It has the same thoughts everywhere. The weaker it is, the slower its finger goes
// and the more it misses, the later it sees, the bigger its rings are and the less it takes what is best. Even the strongest is no
// faster than the player, sees as late as a person does, and looks before it cuts.
// loose: how often it takes a lesser ring. next: what it gives for a good ring after this one. guard: how it shuns one that can be cut.
// A finger that misses more needs more line for the same ring, so its widest is smaller, or the line would fray before it closes.
export const MOST = 300;
const LEAST = { pace: 80, delay: 44, blur: 12, small: 72, cut: .4, wait: 78, loose: .6, next: 0, guard: 0 }, BEST = { pace: 230, delay: 24, blur: 1.5, small: 32, cut: 1.5, wait: 34, loose: 0, next: 1, guard: .7 }, made = new Map();
export function strength(force) {
  if (!made.has(force)) { const r = { sure: true, again: 60 }; for (const n in BEST) r[n] = mix(LEAST[n], BEST[n], force / MOST); r.delay = Math.round(r.delay); r.wait = Math.round(r.wait); r.laps = Array.from({ length: 8 }, (_, i) => mix(r.small, 85.5 - r.blur, i / 7)); made.set(force, r); }
  return made.get(force);
}
// The seven Reds on the ladder, each with its place on that scale. After a loss the next one is half a step easier.
// From one to the next, simulated hands of middling skill lose at most about a third of all matches more (the weakest of them two in
// five, at the sixth). So the last one is not the strongest there is: that one waits in the evenings (./evening.mjs).
export const STATIONS = [5, 35, 65, 105, 150, 200, 255];
export const station = (level, lost = 0, all = STATIONS) => Math.round(mix(all[level - 1], all[level - 2] ?? 0, lost / 2));
// The station after a win. Whoever wins by CLEAR fish or more skips one, so that a good hand soon meets a Red that can beat it. From
// the fourth on nobody is left out: each is as big a step as somebody can take, and two at once were a wall right after an easy win.
export const CLEAR = 14, SKIPS = 4;
export const after = (level, lead) => Math.min(STATIONS.length, level + (lead >= CLEAR && level + 2 <= SKIPS ? 2 : 1));
// Whoever leaves a match with Red so many fish ahead meets the easier Red as after a loss. Of matches like that one in seven is still won, by simulated hands.
export const BEHIND = 7;
// Where somebody stands after a match: a win goes up, a second loss in a row one down, and a draw goes nowhere.
export function climb(level, lost, winner, lead) {
  if (winner === 0) return { level: after(level, lead), lost: 0 };
  return winner === null || !lost ? { level, lost: winner === 1 ? 1 : lost } : { level: level - 1, lost: 0 };
}
export const red = s => s.force === undefined ? RED[s.level - 1] : strength(s.force);

// Where the fish of a cut ring go to whoever cut it (k.loyal), a cut is worth more to Red and so is the danger to its own ring. It looks at a
// ring that has only just begun (early), and sets off when it may come a little too late (dares, in px).
const PLAIN = { gain: 0, risk: 1, early: .62, dares: 0 }, LOYAL = { gain: 1, risk: 2, early: .9, dares: 40 }, bent = k => k.loyal ? LOYAL : PLAIN;
const BEYOND = 26, AGAIN = 600; // How far through the line it swims, and the ticks from one look to the next.
const SCHOOLS = 12; // It thinks about so many schools, one or a few in a tick, for the way round a line is the longest thought of all.

export const mind = seed => ({ hand: { down: false, x: W / 2, y: H / 2 }, route: [], value: 0, plan: null, eye: null, think: null, until: 0, rand: seed | 0 });
function chance(m) { let t = m.rand = m.rand + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

const length = w => w.at(-1).d - w[0].d, turn = (me, c) => Math.cos(me.angle) * (c.y - me.y) - Math.sin(me.angle) * (c.x - me.x) > 0 ? -1 : 1; // Which way round it swims.
const long = way => { let all = 0; for (let i = 1; i < way.length; i++) all += dist(way[i - 1], way[i]); return all; };

// The fish that a ring gets for the way it takes. Best first.
function schools(board, me, r, k) {
  const all = [];
  for (const f of board.fish) { const off = board.fish.map(q => dist(f, q)); for (const lap of r.laps) {
    let x = 0, y = 0, n = 0;
    board.fish.forEach((q, i) => { if (off[i] <= lap - 6) { x += q.x; y += q.y; n++; } });
    const c = { x: clamp(x / n, k.left + lap, k.right - lap), y: clamp(y / n, k.top + lap, k.bottom - lap) };
    const got = []; for (const q of board.fish) if (dist(c, q) <= lap - 4) got.push(q.id);
    const value = got.length / (Math.max(20, dist(me, c) - lap) + TAU * lap + 25);
    if (got.length) all.push({ c, lap, got, value });
  } }
  return all.sort((a, b) => b.value - a.value);
}
// What the Red with a strength takes: a good ring also ends near the next good one, and is closed before the other can come and cut it.
// need: how many fish are still worth something.
function choice(m, all, me, foe, r, need, k) {
  for (const o of all) o.n = Math.min(need, o.got.length);
  return all.slice(0, SCHOOLS).map(({ c, lap, got, n }) => {
    const far = Math.max(1, dist(me, c)), end = { x: c.x + (me.x - c.x) * lap / far, y: c.y + (me.y - c.y) * lap / far }, way = Math.max(20, dist(me, end)) + TAU * lap + 25, was = length(me.wake), a = Math.atan2(end.y - c.y, end.x - c.x), side = turn(me, c); let risk = 0;
    for (let i = 0; i <= 16; i++) { // Where the line will be, how much of it lies behind that place, and who is there first.
      const on = dist(me, end) + TAU * lap * i / 16, b = a + side * TAU * i / 16; if (was + on < k.long) continue;
      risk = Math.max(risk, Math.min(1, (way - 45 - Math.max(on + k.fresh, dist(foe, { x: c.x + Math.cos(b) * lap, y: c.y + Math.sin(b) * lap }))) / 90));
    }
    const safe = n * (1 - r.guard * risk * bent(k).risk); let value = safe / way;
    if (n < need) for (const o of all) {
      const on = way + r.next * (Math.abs(dist(end, o.c) - o.lap) + TAU * o.lap + 25), worth = more => (safe + r.next * Math.min(more, need - n)) / on; if (worth(o.n) <= value) continue; // Not even with all its fish.
      let more = 0; for (const id of o.got) more += !got.includes(id); if (more) value = Math.max(value, worth(more));
    }
    return { c, lap, n, value: value * (1 - r.loose * chance(m)) };
  }).sort((a, b) => b.value - a.value);
}
// The nearest place where the other's line can break, if it has begun a ring.
function weak(board, me, k) {
  const it = ring(board, 0, bent(k).early); if (!it) return null;
  const w = board.needles[0].wake; let best = null;
  for (let j = it.j + 1; j < w.length; j += 4) if (breaks(w, w[j].d, k)) { const far = dist(me, w[j]); if (!best || far < best.far) best = { x: w[j].x, y: w[j].y, far, count: it.count, left: it.left }; }
  return best;
}

// Where the way crosses the other's line and would break it, or comes so near that a tremble could. Right beside the
// swimmer only a true crossing counts, or it could never leave a line that it lies next to.
const NEAR = 6, SOON = 24;
function across(w, way, k) {
  const soon = { long: k.long - SOON, fresh: k.fresh - SOON }, me = way[0];
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], b = way[i], x = b.x - a.x, y = b.y - a.y, all = x * x + y * y || 1;
    for (let j = 1; j < w.length; j++) {
      const p = w[j], o = w[j - 1]; if (Math.min(p.x, o.x) > Math.max(a.x, b.x) + NEAR || Math.max(p.x, o.x) < Math.min(a.x, b.x) - NEAR || Math.min(p.y, o.y) > Math.max(a.y, b.y) + NEAR || Math.max(p.y, o.y) < Math.min(a.y, b.y) - NEAR || !breaks(w, p.d, soon)) continue;
      const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / all, 0, 1), near = Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y) < NEAR && dist(me, p) > 2 * NEAR;
      const s = (o.x - a.x) * y - (o.y - a.y) * x, e = (p.x - a.x) * y - (p.y - a.y) * x, u = p.x - o.x, v = p.y - o.y, f = (a.x - o.x) * v - (a.y - o.y) * u, g = (b.x - o.x) * v - (b.y - o.y) * u;
      if (near || s > 0 !== e > 0 && f > 0 !== g > 0) return { x: p.x, y: p.y, count: 0 };
    }
  }
  return null;
}
// A way there that breaks nothing: straight, or by one more place. Nothing if there is none.
function round(w, me, to, k) {
  if (!across(w, [me, to], k)) return [];
  let best = null, least = Infinity;
  for (const far of [45, 95, 160, 240]) for (let i = 0; i < 16; i++) {
    const by = { x: clamp(me.x + far * Math.cos(TAU * i / 16), k.left, k.right), y: clamp(me.y + far * Math.sin(TAU * i / 16), k.top, k.bottom) }, long = dist(me, by) + dist(by, to);
    if (long < least && !across(w, [me, by, to], k)) { least = long; best = [by]; }
  }
  return best;
}

// Somewhere else, as far as it can get without breaking anything. from: the first of the 16 ways that it tries.
function away(w, me, from, k) {
  for (const far of [170, 110, 65, 35]) for (let i = 0; i < 16; i++) {
    const a = TAU * (from + i * 7) / 16, to = { x: clamp(me.x + far * Math.cos(a), k.left, k.right), y: clamp(me.y + far * Math.sin(a), k.top, k.bottom) };
    if (dist(me, to) > far * .7 && !across(w, [me, to], k)) return [to];
  }
  return [];
}

// last: what happened in the tick before.
export function play(s, board, last, k) {
  const m = s.cpu, r = red(s), me = s.needles[1], shy = s.shy && !s.broke, off = () => (chance(m) - .5) * 2 * r.blur;
  const box = (x, y) => ({ x: clamp(x, k.left, k.right), y: clamp(y, k.top, k.bottom) }), rest = () => { m.plan = m.eye = m.think = null; m.route = []; };
  const through = at => { const far = Math.max(1, dist(me, at)); return [box(at.x + (at.x - me.x) * BEYOND / far, at.y + (at.y - me.y) * BEYOND / far)]; };
  // A short pull back of the finger, and it stops where it is instead of gliding on over the line.
  const halt = () => { m.hand.x += (me.x - me.tx) / k.gain; m.hand.y += (me.y - me.ty) / k.gain; };
  const see = at => { halt(); m.plan = "look"; m.eye = { x: at.x, y: at.y, since: s.tick }; m.think = null; m.route = []; m.until = s.tick + (r.again ?? AGAIN); };
  if (!m.hand.down) { if (board) m.hand.down = true; return m.hand; }
  if (me.still > 0) { rest(); return m.hand; }
  // Done. This one (sure) goes on with its ring when it has only crossed a line on the way, or closed an empty little loop.
  // It also goes on with a cut when it has only closed a loop of its own: the other has seen it look.
  const goes = () => m.plan === "look" || m.plan === "cut", keeps = e => r.sure && (goes() ? e.kind === "loop" : m.plan === "ring" && m.route.length > 2 && (e.kind === "snap" || !e.catch?.length));
  if (last.some(e => (e.kind === "loop" && e.side || e.kind === "snap" && e.by) && !keeps(e))) rest();
  const need = k.goal - s.score[1], home = open => { // The shortest way over its own line, which closes the ring that it has begun.
    const it = ring({ needles: [{ wake: me.wake }], fish: m.fish }, 0, open); if (!it) return null;
    const at = me.wake[it.j], far = Math.max(1, it.left); return { count: it.count, way: [box(at.x + (at.x - me.x) * 30 / far, at.y + (at.y - me.y) * 30 / far)] };
  };
  if (board && r.sure) { // Where the fish will be: two pictures show how they drift. Those that are caught are gone.
    const old = m.old, ahead = old && (r.delay * STEP + .6) / ((board.tick - old.tick) * STEP), here = new Set(s.fish.map(f => f.id)); m.old = { tick: board.tick, fish: board.fish };
    m.fish = board.fish.filter(f => here.has(f.id)).map(f => { const o = old?.fish.find(q => q.id === f.id); return { id: f.id, ...(o ? box(f.x + (f.x - o.x) * ahead, f.y + (f.y - o.y) * ahead) : { x: f.x, y: f.y }) }; });
    board = { ...board, fish: m.fish };
  }
  let made = false;
  if (board) {
    const w = board.needles[0].wake, at = shy ? null : weak(board, me, k) ?? (goes() ? across(w, [me, ...through(m.eye)], k) ?? (r.sure && m.plan === "cut" ? across(w, [me, { x: me.tx, y: me.ty }, ...m.route], k) : null) : null); // It may be past the place that it looked at, but not yet over the line.
    if (goes()) {
      if (!at) { halt(); rest(); }
      else { m.eye = { x: at.x, y: at.y, since: m.eye.since }; if (m.plan === "cut" && dist(me, at) > 40) m.route = through(at); }
    } else if (r.sure) { // It cuts when it can be there in time, and when that is worth more than what is left of its own ring.
      const way = at && r.wait * STEP * k.speed + at.far + 8, mine = m.plan === "ring" ? m.n / Math.max(44, long([me, ...m.route]) + 18) : 1 / k.speed;
      if (at && s.tick >= m.until && way < at.left * 1.05 + (.1 - r.delay * STEP) * k.speed + bent(k).dares && (s.score[0] + at.count >= k.goal || k.loyal && at.count >= need ? 3 : 1) * (at.count * (r.cut + bent(k).gain) + .8) / (way + 26) > mine) see(at);
      else if (m.plan === "ring" && !m.home) { const it = home(.35); if (it && it.count >= Math.min(need, m.n) && !across(w, [me, ...it.way], k)) { m.route = it.way; m.home = 1; } }
    } else if (at && s.tick >= m.until && at.count * r.cut / (at.far + r.wait * STEP * r.pace * .5 + 40) > (m.plan ? m.value : 0)) see(at);
    if (!m.plan && !m.think) { const all = schools(board, me, r, k); m.think = { schools: r.sure ? choice(m, all, me, board.needles[0], r, need, k) : all.slice(0, SCHOOLS).map(({ c, lap, value }) => ({ c, lap, value })), line: w, wall: null }; made = true; }
  }
  // Which schools are the best is enough for one tick. The way to them comes from the next one on.
  for (let i = !r.sure ? 1 : made ? 0 : 4; i && m.think && !m.plan; i--) {
    const it = m.think.schools.shift(), w = m.think.line;
    if (it) {
      const { c, lap } = it, a = Math.atan2(me.y - c.y, me.x - c.x), way = turn(me, c), circle = [];
      // It crosses the ring's own line on its way there, so that once around closes it, from inside as from outside.
      const over = dist(me, c) > lap ? -10 : 10;
      for (let i = 0; i < (r.sure ? 21 : 19); i++) { const b = a + way * TAU * i / 16, far = lap + (i ? i > 16 ? r.sure ? 1.4 * over : -over : 0 : over); circle.push(box(c.x + Math.cos(b) * far + off(), c.y + Math.sin(b) * far + off())); }
      const by = round(w, me, circle[0], k), stop = by ? across(w, circle, k) : across(w, [me, circle[0]], k);
      if (stop || !by) m.think.wall ??= stop;
      else { m.plan = "ring"; m.value = it.value; m.route = [...by, ...circle]; m.think = null; if (r.sure) { m.n = it.n; m.home = 0; } }
    } else if (m.think.wall && !shy) see(m.think.wall);
    else { m.route = away(w, me, Math.floor(chance(m) * 16), k); m.plan = m.route.length ? "away" : null; m.value = 0; m.think = null; }
  }
  if (m.plan === "look" && s.tick - m.eye.since >= r.wait) { m.plan = "cut"; m.route = through(m.eye); }
  // The swimmer still glides when the finger is there. A cut is done when the swimmer has come to rest.
  if (!m.route.length && m.plan === "cut" && Math.hypot(me.tx - me.x, me.ty - me.y) < k.rest) rest();
  const to = m.route[0] ?? { x: me.tx, y: me.ty }, x = to.x - me.tx, y = to.y - me.ty, far = Math.hypot(x, y), step = Math.min(1, r.pace * STEP / (far || 1)), on = far ? 8 / far : 0;
  // Close by it sees at once that a line has come into its way, and stops.
  if (m.plan !== "cut" && across(s.needles[0].wake, [me, { x: me.tx + x * (step + on), y: me.ty + y * (step + on) }], k)) { halt(); if (m.plan !== "look") rest(); return m.hand; }
  if (!m.route.length) return m.hand;
  m.hand.x += x * step / k.gain; m.hand.y += y * step / k.gain;
  if (step === 1) { m.route.shift(); if (!m.route.length && m.plan !== "cut") { const it = r.sure && m.plan === "ring" && m.home < 2 && home(.7); if (it) { m.route = it.way; m.home++; } else rest(); } }
  return m.hand;
}
