// The moment in a race that shows what its moon asks for. High moon: a hand that falls comes within reach, and right
// behind it one that rises. Far moon: two who are on their way in, if nobody pulls. Nothing is staged. The race itself
// has such moments, and each is taken only if it keeps its promise: it is flown to its end in a copy first.
// ./trial.mjs lets the player try it.
import { crest, duel, inMoon, step } from "./rules.mjs";
import { K, approach, course, horizon, wrap } from "./meeting.mjs";
import { far, leads, worth } from "./first.mjs";

const NEAR = 62, SOON = 30, LATEST = 170; // Ticks: how far off the first hand is, and between which the second comes.
const THERE = 8; // For so many ticks at least the first one can be taken. ./trial.mjs makes a time of it in which somebody can choose.
const PULL = 110, HANG = 36, STROKE = 24; // A good pull: so far down, begun and done after so many ticks.
const GAIN = 5; // Metres by which the better way has to win.

const loose = (s, id) => id != null && !duel(s, id) && !inMoon(s, s.bodies[id]);
// Take this hand as soon as it is there, pull, and let go on gold: the way of the player from tick to tick, and how
// much nearer the moon it comes.
export function flown(from, want) {
  const s = structuredClone(from), here = far(s), way = []; let at = null, off = null;
  for (let t = 0; t < 480 && !s.over; t++) {
    const due = [], k = at === null ? -1 : t - at;
    if (!s.finger && s.focus === want) due.push(["d", 200, 400]);
    if (k >= HANG && k <= HANG + STROKE) due.push(["m", 200, 400 + PULL * (k - HANG) / STROKE]);
    if (k === HANG + STROKE + 1) off = t + (crest(s)?.early ?? 0) + 4;
    if (off !== null && t >= off) due.push(["u", 200, 400 + PULL]);
    step(s, due);
    if (at === null && s.grip) { if (s.grip.id !== want) return null; at = t; }
    const p = s.bodies[0]; way.push({ x: p.x, y: p.y });
    if (at !== null && !s.grip) {
      // The rest of the way up is free flight.
      const metres = here - far(s) + worth(s), top = Math.max(0, p.vy) / K.gravity;
      for (let u = .05; u < top; u += .05) way.push({ x: wrap(p.x + p.vx * u), y: p.y + (p.vy - K.gravity * u / 2) * u });
      return { way, metres, caught: at };
    }
  }
  return s.winner === 0 ? { way, metres: here, caught: at } : null;
}
// Who comes after this one, if the player takes nobody, and after how many ticks is this one gone?
function behind(s) {
  const id = s.focus, c = structuredClone(s); let leaves = null;
  for (let t = 1; t < LATEST && !c.over && c.splashes === s.splashes; t++) {
    step(c, []);
    if (c.focus !== id) leaves ??= t;
    if (t < SOON) continue;
    for (const next of [c.focus, c.other]) if (next !== id && loose(c, next) && course(c, c.bodies[next]) !== "fall" && approach(c.bodies[0], c.bodies[next]) === 0) return { rises: next, leaves: leaves ?? t };
  }
  return null;
}
// From which race on, and which of them this phone has not seen.
export const ASKS = [{ id: "letby", from: 6 }, { id: "hold", from: 11 }];
export const asked = (level, seen) => ASKS.find(it => level >= it.from && !seen.includes(it.id))?.id ?? null;

// Asked after every tick of a race. letby: null, or { falls, rises, leaves, worse, better }, and it looks ahead once for each hand that comes.
// hold: true, when these two get in by holding on.
export function fork(id) {
  let last = null;
  const letby = s => {
    if (s.grip || s.finger || s.catches < 2 || s.contest || s.escape || !loose(s, s.focus) || s.other != null && !loose(s, s.other)) return null;
    const p = s.bodies[0], b = s.bodies[s.focus];
    if (b.id === last || p.y < 4 || !(approach(p, b, horizon(s, b)) <= NEAR * K.step)) return null;
    last = b.id; if (course(s, b) !== "fall") return null;
    const next = behind(s), worse = next?.leaves >= THERE ? flown(s, b.id) : null, better = worse && flown(s, next.rises);
    return better && better.metres >= worse.metres + GAIN ? { falls: b.id, ...next, worse, better } : null;
  };
  const hold = s => {
    if (!s.grip || s.grip.pull || last === s.grip.id || !leads(s)) return null;
    last = s.grip.id; const c = structuredClone(s); for (let t = 0; t < 360 && c.grip && !c.over; t++) step(c, []);
    return c.winner === 0 || null;
  };
  const look = { letby, hold }[id]; return s => !look || s.over ? null : look(s);
}
