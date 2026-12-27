// Red, in the game where a line can be broken. It sees old pictures, has a finger like everybody and swims under
// the same rules. It rings the fish that are worth the way. When the other has begun a long ring around some fish,
// it may go and cut that line. First it stops and looks at the place (`eye`), for as long as the other needs to
// see it and to answer: close the ring, or go another way. Then it swims there, and gives up when there is nothing left to cut.
// It breaks no line in any other way. A line that is in its way it goes round, and where there is no way round it looks first.
// While it may cut nothing it swims somewhere else then, for it never waits in front of a line.
import { Math } from "../../kit/maths.mjs";
import { STEP, TAU, W, H, clamp, dist } from "../../kit/run.mjs";
import { breaks, ring } from "./wake.mjs";

// pace: how fast its finger goes, in the lagoon. delay, wait: ticks until it sees, and that it looks before it goes. blur: how far
// it misses. laps: how wide its rings are. cut: what a fish is worth that the other loses, against one of its own.
// The first three draw big slow rings: whoever waits until one is nearly closed cuts away a lot. From the fourth on it takes what is best.
export const RED = [
  { pace: 86, delay: 44, blur: 12, laps: [84], cut: .5, wait: 78 },
  { pace: 90, delay: 42, blur: 11.5, laps: [84], cut: .6, wait: 72 },
  { pace: 108, delay: 36, blur: 9, laps: [70, 84], cut: .7, wait: 66 },
  { pace: 198, delay: 20, blur: 3, laps: [38, 53, 70, 84], cut: 1.2, wait: 46 },
  { pace: 205, delay: 18, blur: 2.5, laps: [38, 53, 70, 84], cut: 1.3, wait: 42 },
  { pace: 218, delay: 15, blur: 2, laps: [38, 53, 70, 84], cut: 1.4, wait: 38 },
  { pace: 230, delay: 12, blur: 1.5, laps: [38, 53, 70, 84], cut: 1.5, wait: 34 },
];
const BEYOND = 26, AGAIN = 600; // How far through the line it swims, and the ticks from one look to the next.
const SCHOOLS = 12; // It thinks about so many schools, one in a tick, for the way round a line is the longest thought of all.

export const mind = seed => ({ hand: { down: false, x: W / 2, y: H / 2 }, route: [], value: 0, plan: null, eye: null, think: null, until: 0, rand: seed | 0 });
function chance(m) { let t = m.rand = m.rand + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

// The fish that a ring gets for the way it takes. Best first.
function schools(board, me, r, k) {
  const all = [];
  for (const f of board.fish) for (const lap of r.laps) {
    let x = 0, y = 0, n = 0;
    for (const q of board.fish) if (dist(f, q) <= lap - 6) { x += q.x; y += q.y; n++; }
    const c = { x: clamp(x / n, k.left + lap, k.right - lap), y: clamp(y / n, k.top + lap, k.bottom - lap) };
    n = 0; for (const q of board.fish) if (dist(c, q) <= lap - 4) n++;
    const value = n / (Math.max(20, dist(me, c) - lap) + TAU * lap + 25);
    if (n) all.push({ c, lap, value });
  }
  return all.sort((a, b) => b.value - a.value);
}
// The nearest place where the other's line can break, if it has begun a ring.
function weak(board, me, k) {
  const it = ring(board, 0, .62); if (!it) return null;
  const w = board.needles[0].wake; let best = null;
  for (let j = it.j + 1; j < w.length; j += 4) if (breaks(w, w[j].d, k)) { const far = dist(me, w[j]); if (!best || far < best.far) best = { x: w[j].x, y: w[j].y, far, count: it.count }; }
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
  const m = s.cpu, r = RED[s.level - 1], me = s.needles[1], shy = s.shy && !s.broke, off = () => (chance(m) - .5) * 2 * r.blur;
  const box = (x, y) => ({ x: clamp(x, k.left, k.right), y: clamp(y, k.top, k.bottom) }), rest = () => { m.plan = m.eye = m.think = null; m.route = []; };
  const through = at => { const far = Math.max(1, dist(me, at)); return [box(at.x + (at.x - me.x) * BEYOND / far, at.y + (at.y - me.y) * BEYOND / far)]; };
  // A short pull back of the finger, and it stops where it is instead of gliding on over the line.
  const halt = () => { m.hand.x += (me.x - me.tx) / k.gain; m.hand.y += (me.y - me.ty) / k.gain; };
  const see = at => { halt(); m.plan = "look"; m.eye = { x: at.x, y: at.y, since: s.tick }; m.think = null; m.route = []; m.until = s.tick + AGAIN; };
  if (!m.hand.down) { if (board) m.hand.down = true; return m.hand; }
  if (me.still > 0) { rest(); return m.hand; }
  if (last.some(e => e.kind === "loop" && e.side || e.kind === "snap" && e.by)) rest(); // Done.
  if (board) {
    const w = board.needles[0].wake, goes = m.plan === "look" || m.plan === "cut", at = shy ? null : weak(board, me, k) ?? (goes ? across(w, [me, ...through(m.eye)], k) : null);
    if (goes) {
      if (!at) { halt(); rest(); }
      else { m.eye = { x: at.x, y: at.y, since: m.eye.since }; if (m.plan === "cut" && dist(me, at) > 40) m.route = through(at); }
    } else if (at && s.tick >= m.until && at.count * r.cut / (at.far + r.wait * STEP * r.pace * .5 + 40) > (m.plan ? m.value : 0)) see(at);
    if (!m.plan) m.think ??= { schools: schools(board, me, r, k).slice(0, SCHOOLS), line: w, wall: null };
  }
  if (m.think && !m.plan) {
    const it = m.think.schools.shift(), w = m.think.line;
    if (it) {
      const { c, lap, value } = it, a = Math.atan2(me.y - c.y, me.x - c.x), way = Math.cos(me.angle) * (c.y - me.y) - Math.sin(me.angle) * (c.x - me.x) > 0 ? -1 : 1, circle = [];
      // It crosses the ring's own line on its way there, so that once around closes it, from inside as from outside.
      const over = dist(me, c) > lap ? -10 : 10;
      for (let i = 0; i < 19; i++) { const b = a + way * TAU * i / 16, far = lap + (i ? i > 16 ? -over : 0 : over); circle.push(box(c.x + Math.cos(b) * far + off(), c.y + Math.sin(b) * far + off())); }
      const by = round(w, me, circle[0], k), stop = by ? across(w, circle, k) : across(w, [me, circle[0]], k);
      if (stop || !by) m.think.wall ??= stop;
      else { m.plan = "ring"; m.value = value; m.route = [...by, ...circle]; m.think = null; }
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
  if (step === 1) { m.route.shift(); if (!m.route.length && m.plan !== "cut") rest(); }
  return m.hand;
}
