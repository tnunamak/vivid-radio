import { clamp, STEP } from "../../kit/run.mjs";
import { ashore, meals } from "./shoal.mjs";
import { C, R, wrap } from "./water.mjs";

// Why gold gets loose. Only the crest of a cupped wave can shake it out of a
// mouth, see swallow() in shoal.mjs. So whoever loses or steals it was half a
// sea away, and the wave has to be seen doing it: how it comes, where it
// strikes, and the gold that rides home on it. This only reads the race.

// A wave of a rival shows this many ticks before it can strike a holder.
export const SEEN = 60;
// How long a stolen catch rides home, by the metres its wave has run.
export const lasting = run => Math.round(clamp(20 + .24 * run, 22, 44));

// What a shaken catch goes home on. e: the spill, in the tick it happens.
export function raid(s, e) {
  const f = s.players[e.who], w = s.waves?.find(w => w.tick === e.wave && w.who === e.from);
  if (!w) return { start: { x: f.x, y: f.y }, origin: null, run: 0 };
  return { start: { x: f.x, y: f.y }, origin: w.a, wave: w.tick, by: e.from, run: R * Math.abs(wrap(f.a - w.a)) };
}

// The way home: back along the shore on which the wave came, to the splash
// that made it, and up behind the leap to the thief. Gives the place at t,
// from 0 to 1, at one speed all the way.
const SPLIT = 44, IN = 3, TURN = 10;
export function home({ start, origin, run }, mouth) {
  const all = [];
  if (origin === null) for (let i = 0; i <= SPLIT; i++) all.push({ x: start.x + (mouth.x - start.x) * i / SPLIT, y: start.y + (mouth.y - start.y) * i / SPLIT });
  else {
    const a0 = Math.atan2(start.x, start.y), way = wrap(origin - a0), r0 = Math.hypot(start.x, start.y), along = Math.max(0, run - TURN), arc = Math.ceil(SPLIT * .7);
    const shore = d => { const a = a0 + Math.sign(way) * d / R, r = r0 + (R - IN - r0) * clamp(d / 5, 0, 1); return { x: Math.sin(a) * r, y: Math.cos(a) * r }; };
    for (let i = 0; i < arc; i++) all.push(shore(along * i / arc));
    const from = shore(along), over = { x: Math.sin(origin) * (R - IN), y: Math.cos(origin) * (R - IN) };
    for (let i = 0; i <= SPLIT - arc; i++) { const t = i / (SPLIT - arc), e = 1 - t; all.push({ x: e * e * from.x + 2 * e * t * over.x + t * t * mouth.x, y: e * e * from.y + 2 * e * t * over.y + t * t * mouth.y }); }
  }
  const far = [0]; for (let i = 1; i < all.length; i++) far.push(far[i - 1] + Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y));
  const length = far.at(-1) || 1;
  return t => {
    const d = clamp(t, 0, 1) * length; let i = 1; while (i < all.length - 1 && far[i] < d) i++;
    const k = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1), 0, 1), p = all[i - 1], q = all[i];
    return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
  };
}

// Which rival's waves are about to strike a fish that holds gold, or have just
// done it, and how much that matters to White: all of it if the gold is or was
// his, half if it is another's. moves: what has happened to the gold, see hoard.mjs.
export function strikes(s, moves = []) {
  const all = new Map();
  for (const { who } of meals(s)) {
    // Where he lies or comes down. A low hop can also end at once, under him.
    const f = s.players[who], places = [ashore(f), ...(!f.wet && Math.hypot(f.x, f.y) > R - 10 ? [Math.atan2(f.x, f.y)] : [])];
    for (const w of s.waves) {
      if (!w.who || w.who === who || !(w.swell > .25)) continue;
      // It comes up within a tenth of a second.
      const near = Math.max(...places.map(a => { const left = R * Math.abs(wrap(a - w.a)) / (C * STEP) - (s.tick - w.tick); return left > -14 ? clamp((SEEN - left) / 12, 0, 1) : 0; }));
      if (near > 0) all.set(w, Math.max(all.get(w) ?? 0, near * (who ? .5 : 1)));
    }
  }
  for (const { way, robbed } of moves) {
    const w = way?.by && s.waves.find(w => w.tick === way.wave && w.who === way.by);
    if (w) all.set(w, Math.max(all.get(w) ?? 0, robbed ? .5 : 1));
  }
  return all;
}
