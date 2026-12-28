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

// Looking ahead costs up to a thousand ticks of a race, which a slow phone would show as a jolt right when a hand comes.
// So it is done in slices, by a scout who flies ahead from where the player let go. Nobody touches in a flight, so what
// the scout comes to is what will be there, and mostly the answer is ready before the hand is.
const SLICE = 40, AHEAD = 90; // Ticks that are flown in one tick of the race, and how far ahead the scout goes.
const HOLDS = 180; // The same for two who hold on. The answer must be there before the player pulls: two ticks for the whole way.
const whole = work => { let q; while (!(q = work.next()).done); return q.value; };

const loose = (s, id) => id != null && !duel(s, id) && !inMoon(s, s.bodies[id]);
// Take this hand as soon as it is there, pull, and let go on gold: the way of the player from tick to tick, and how
// much nearer the moon it comes.
export const flown = (from, want) => whole(flying(from, want));
function* flying(from, want) {
  const s = structuredClone(from), here = far(s), way = []; let at = null, off = null;
  for (let t = 0; t < 480 && !s.over; t++) {
    yield; const due = [], k = at === null ? -1 : t - at;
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
function* behind(s) {
  const id = s.focus, c = structuredClone(s); let leaves = null;
  for (let t = 1; t < LATEST && !c.over && c.splashes === s.splashes; t++) {
    yield; step(c, []);
    if (c.focus !== id) leaves ??= t;
    if (t < SOON) continue;
    for (const next of [c.focus, c.other]) if (next !== id && loose(c, next) && course(c, c.bodies[next]) !== "fall" && approach(c.bodies[0], c.bodies[next]) === 0) return { rises: next, leaves: leaves ?? t };
  }
  return null;
}
// From which race on, and which of them this phone has not seen.
export const ASKS = [{ id: "letby", from: 6 }, { id: "hold", from: 11 }];
export const asked = (level, seen) => ASKS.find(it => level >= it.from && !seen.includes(it.id))?.id ?? null;

// Is this the moment? Both hands are flown to their ends.
function* both(s) {
  const id = s.focus, next = yield* behind(s), worse = next?.leaves >= THERE ? yield* flying(s, id) : null, better = worse && (yield* flying(s, next.rises));
  return better && better.metres >= worse.metres + GAIN ? { falls: id, ...next, worse, better } : null;
}
// Do these two get in, if nobody pulls?
function* carried(from) { const c = structuredClone(from); for (let t = 0; t < 360 && c.grip && !c.over; t++) { yield; step(c, []); } return c.winner === 0 || null; }

// Asked after every tick of a race. letby: null, or { falls, rises, leaves, worse, better }, and it looks ahead once for each hand that comes.
// hold: true, when these two get in by holding on.
export function fork(id) {
  let last = null, scout = null, work = null, found = null;
  const nears = s => {
    if (s.contest || s.escape || !loose(s, s.focus) || s.other != null && !loose(s, s.other)) return false;
    const p = s.bodies[0], b = s.bodies[s.focus];
    if (b.id === last || p.y < 4 || !(approach(p, b, horizon(s, b)) <= NEAR * K.step)) return false;
    last = b.id; return course(s, b) === "fall";
  };
  const goes = () => { work = nears(scout) ? both(scout) : null; };
  const letby = s => {
    if (s.grip || s.finger || s.catches < 2) return last = scout = work = found = null;
    if (!scout) { scout = structuredClone(s); goes(); }
    // What is here now cannot wait for the next slice.
    for (let i = 0; !found && (i < SLICE || scout.tick === s.tick); i++) {
      if (work) { const q = work.next(); if (q.done) { found = q.value; work = null; } }
      else if (scout.over || scout.tick >= s.tick + AHEAD) break;
      else { step(scout, []); goes(); }
    }
    return found && scout.tick === s.tick ? found : null;
  };
  const hold = s => {
    if (!s.grip || s.grip.pull || !leads(s)) return work = null;
    if (!work) { if (last === s.grip.id) return null; last = s.grip.id; work = carried(s); }
    for (let i = 0; i < HOLDS; i++) { const q = work.next(); if (q.done) { work = null; return q.value; } }
    return null;
  };
  const ask = { letby, hold }[id]; return s => !ask || s.over ? null : ask(s);
}
