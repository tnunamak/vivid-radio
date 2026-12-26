import { STEP, clamp } from "../../kit/run.mjs";
import { wrap } from "./water.mjs";
import { schools, until } from "./shoal.mjs";

// Everything the game says while somebody learns it. The first race is the
// lesson. A command names what to do now, in three words at most, and
// leaves with the first stroke that worked. All of this only reads the race.

// Before the first touch the whole move is shown over and over: the hand
// makes the stroke, and when it lets go a pale fish flies and eats.
const STROKE = 2.6, FLIGHT = .95, REST = 1.1;
export function showing(waiting) {
  if (waiting < .7) return { stroke: 0, flight: 0 };
  const t = (waiting - .7) % (STROKE + FLIGHT + REST), gone = t - STROKE;
  return { stroke: t < STROKE ? t / STROKE : 0, flight: gone > 0 ? Math.min(2, gone / FLIGHT) : 0 };
}

export const GOAL = "Eat the gold!";
// What a stroke that missed was missing.
export const WRONG = { pull: "Pull to gold", aim: "Point at gold", early: "Wait for gold", beaten: "Go sooner!" };

// Ticks in which a fish that has landed can still slide onto the gold, and
// in which one that bites in the water can still leap with the same stroke.
const SLIDE = 36, BITE = 60;

// Follows each leap of White from the water back to the water.
export function judge() {
  let flight = null, bite = null;
  function miss() {
    const it = flight, why = it.hand === "tap" ? "pull" : it.taker ? "beaten" : it.late ? "early" : "aim";
    // Nobody sent a fish that only bounced.
    return !it.done && it.hand ? { kind: "wrong", why, from: { x: it.x, y: it.y }, went: it.went, gold: it.goal } : null;
  }
  const right = e => ({ kind: "right", launch: flight.launch, hand: flight.hand, own: flight.own, from: { x: flight.x, y: flight.y }, x: e.x, y: e.y });
  return {
    reset() { flight = bite = null; },
    // hand: "aimed" when a lift with a real pull sent the fish, "tap" when
    // a lift without one did. A finger that rests can also send it, and
    // then the fish goes with the finger still down.
    tick(s, events, hand) {
      let said = null;
      for (const e of events) {
        if (e.kind === "leap" && !e.who) {
          if (flight?.down != null) said = miss();
          const f = s.players[0], v = Math.hypot(f.vx, f.vy);
          const off = g => Math.abs(wrap(Math.atan2(g.x - e.x, g.y - e.y) - Math.atan2(f.vx, f.vy)));
          const goal = schools(s).sort((a, b) => off(a) - off(b))[0];
          const by = hand ?? (f.hand ? Math.hypot(f.hand.dx, f.hand.dy) > .12 ? "held" : "tap" : null);
          flight = { x: e.x, y: e.y, launch: f.launches, hand: by, goal: { n: goal.n, x: goal.x, y: goal.y },
            late: until(s, goal) > Math.hypot(goal.x - e.x, goal.y - e.y) / v, taker: null, own: e.from === 0 && e.kick > 13 };
          if (bite && s.tick - bite.tick < BITE) { flight.done = true; said = right(bite); }
          bite = null;
        }
        if ((e.kind === "take" || e.kind === "scatter") && flight && e.who && !e.stolen && e.n === flight.goal.n) flight.taker ??= e.who;
        // A held catch comes twice, on the bite and when it counts.
        if (!e.who && e.who !== null && (e.kind === "take" || e.kind === "scatter" && !e.stolen) && !flight?.done) {
          if (flight) { flight.done = true; said = right(e); }
          else bite ??= { x: e.x, y: e.y, tick: s.tick };
        }
      }
      const f = s.players[0];
      if (flight && events.some(e => e.kind === "land" && !e.who)) Object.assign(flight, { down: s.tick, went: { x: f.x, y: f.y } });
      // A fish can still slide onto the gold right after it has landed.
      if (flight?.down != null && s.tick - flight.down >= SLIDE) {
        said ??= miss();
        flight = null;
      }
      return said;
    },
  };
}

// When to help. The hand goes with every touch, and for good after the
// first stroke that worked. It comes back after three seconds without a
// finger, or after a stroke that missed.
const HESITATE = 3 / STEP;
export function coach() {
  let commands = true, missing = null, still = 0, yes = 0;
  return {
    reset() { commands = true; missing = null; still = yes = 0; },
    tick(s, said) {
      still = s.players[0].hand ? 0 : still + 1;
      if (said?.kind === "right") { commands = false; missing = null; yes++; }
      else if (said) missing = said.why;
    },
    get yes() { return yes; },
    get stuck() { return still >= HESITATE; },
    get hand() { return still >= HESITATE || !!missing && missing !== "beaten"; },
    // The command for this moment. pass: letting go now reaches the gold.
    word(s, pass) {
      const f = s.players[0];
      if (s.over || !s.tick) return "";
      if (still >= HESITATE) return "Press and pull";
      if (!commands && !missing || !f.hand || !f.wet) return "";
      // What was wrong with the last stroke has been said. It goes at once.
      return pass ? "Let go!" : missing ? "" : WRONG.pull;
    },
  };
}

// The harder skills, one to a race size, each at the moment it can be
// done: a finger rests on the water and letting go now would do it. First
// the wave of the last leap that lifts the fish that made it. Then the
// wave that shakes a catch out of a rival. Gives the fish to look at.
export function skill(s, had, targets = []) {
  const f = s.players[0];
  if (s.over || !f.hand || !f.wet) return null;
  if (!had.includes("own")) return s.level > 1 && f.from === 0 && f.kick > 13 ? f : null;
  const hit = s.level > 2 && !had.includes("knock") && targets.find(t => t.take);
  return hit ? s.players[hit.who] : null;
}

// How long a verdict stays, and how far the race slows down to be read.
export const HOLD = 1.25;
export const ease = (verdict, tick) => {
  const age = verdict ? (tick - verdict.tick) * STEP : 9;
  return age < .5 ? .45 + .55 * clamp(age / .5, 0, 1) ** 2 : 1;
};
