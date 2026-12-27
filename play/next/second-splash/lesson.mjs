import { STEP, clamp } from "../../kit/run.mjs";
import { wrap } from "./water.mjs";
import { owns, ring } from "./ring.mjs";
import { schools, until } from "./shoal.mjs";
import { carries } from "./carry.mjs";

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

export const GOAL = "Catch gold!";
// What a stroke that missed was missing.
export const WRONG = { pull: "Pull to gold", aim: "Aim at gold", early: "Wait for gold", beaten: "Go sooner!" };

// Ticks in which a fish that has landed can still slide onto the gold, and
// in which one that bites in the water can still leap with the same stroke.
const SLIDE = 36, BITE = 60;

// Follows each leap of White from the water back to the water.
export function judge() {
  let flight = null, bite = null, sent = null;
  function miss() {
    const it = flight, why = it.hand === "tap" ? "pull" : it.taker ? "beaten" : it.late ? "early" : "aim";
    // Nobody sent a fish that only bounced.
    return !it.done && !it.free && it.hand ? { kind: "wrong", why, from: { x: it.x, y: it.y }, went: it.went, gold: it.goal } : null;
  }
  const right = e => ({ kind: "right", launch: flight.launch, hand: flight.hand, own: flight.own, second: !!e.second, from: { x: flight.x, y: flight.y }, x: e.x, y: e.y });
  return {
    reset() { flight = bite = sent = null; },
    // How the leap of the last step was sent, if there was one.
    get sent() { return sent; },
    // hand: "aimed" when a lift with a real pull sent the fish, "tap" when
    // a lift without one did. A finger that rests can also send it, and
    // then the fish goes with the finger still down.
    tick(s, events, hand) {
      let said = null;
      sent = null;
      for (const e of events) {
        if (e.kind === "leap" && !e.who) {
          if (flight?.down != null) said = miss();
          const f = s.players[0], v = Math.hypot(f.vx, f.vy);
          const off = g => Math.abs(wrap(Math.atan2(g.x - e.x, g.y - e.y) - Math.atan2(f.vx, f.vy)));
          const goal = schools(s).sort((a, b) => off(a) - off(b))[0];
          const by = hand ?? (f.hand ? Math.hypot(f.hand.dx, f.hand.dy) > .12 ? "held" : "tap" : null);
          sent = by;
          flight = { x: e.x, y: e.y, launch: f.launches, hand: by, goal: { n: goal.n, x: goal.x, y: goal.y },
            late: until(s, goal) > Math.hypot(goal.x - e.x, goal.y - e.y) / v, taker: null,
            // Who carries gold goes home, and who sees somebody carry it may go for him. Neither has missed the school.
            free: !!s.held?.length, own: e.from === 0 && e.kick > 13 };
          if (bite && s.tick - bite.tick < BITE) { flight.done = true; said = right(bite); }
          bite = null;
        }
        if ((e.kind === "take" || e.kind === "scatter") && flight && e.who && !e.stolen && e.n === flight.goal.n) flight.taker ??= e.who;
        // A held catch comes twice, on the bite and when it counts.
        if (!e.who && e.who !== null && (e.kind === "take" || e.kind === "scatter" && !e.stolen) && !flight?.done) {
          if (flight) { flight.done = true; said = right(e); }
          else bite ??= { x: e.x, y: e.y, second: e.second, tick: s.tick };
        }
        // Gold brought home and gold robbed are answers of their own, also in a flight that has caught some.
        const did = e.who ? "" : e.home ? "home" : e.kind === "rob" ? "ram" : "";
        if (did && flight) { flight.done = true; said = { ...right(e), did }; }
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

// When to help. The hand goes with every touch. It comes back when the
// finger has been gone for a moment, and for three seconds nobody has
// pulled the fish anywhere or caught a thing. A tap is no pull. Who pulls
// back like a slingshot has understood the game in another way, so nothing
// may tell them to pull towards the gold.
const HESITATE = 3 / STEP, GONE = 1 / STEP;
export function coach() {
  let commands = true, missing = null, still = 0, idle = 0, yes = 0, slings = 0;
  return {
    reset() { commands = true; missing = null; still = idle = yes = 0; },
    // Somebody else may be here.
    meet() { slings = 0; },
    // sent: how the finger sent the fish in this step, if it did. back: and
    // whether that was a slingshot.
    tick(s, said, sent, back) {
      const f = s.players[0], pulled = sent === "aimed" || sent === "held";
      still = f.hand ? 0 : still + 1;
      idle = pulled || said?.kind === "right" ? 0 : idle + 1;
      if (pulled) slings += back ? 1 : -1;
      if (said?.kind === "right") { commands = false; missing = null; yes++; }
      else if (said) missing = said.why;
    },
    get yes() { return yes; },
    get stuck() { return still >= HESITATE; },
    get slings() { return slings > 0; },
    get hand() { return still >= GONE && idle >= HESITATE && slings <= 0; },
    // The command for this moment. pass: letting go now reaches the gold.
    word(s, pass) {
      const f = s.players[0];
      if (s.over || !s.tick) return "";
      if (still >= HESITATE) return "Press and pull";
      if (!commands && !missing || !f.hand || !f.wet) return "";
      // What was wrong with the last stroke has been said. It goes at once.
      return pass ? "Let go!" : missing || slings > 0 || f.hand.way?.back ? "" : WRONG.pull;
    },
  };
}

// The two halves of the rule, each at the moment itself: White has gold, or
// somebody else has it and White has none. Each is said until it was done
// twice, in whatever race that is. After that his home, which burns while he
// carries gold, says it alone. who: the fish it is about. was: what was said
// last. It stays with the same fish for as long as that one has gold.
// Nothing is said while a robbery of his own is still to be seen.
const LOOK = 96;
export const TWICE = "2";
export function task(s, had, robbed = -Infinity, was = null) {
  if (s.over || !s.home || !s.held.length || s.tick - robbed < LOOK) return null;
  if (carries(s, 0)) return had.includes("home" + TWICE) ? null : { did: "home", who: 0 };
  if (had.includes("ram" + TWICE)) return null;
  if (was?.did === "ram" && carries(s, was.who)) return { did: "ram", who: was.who };
  // The one that is nearest to White, for he cannot go for two.
  const [f] = s.players, far = ({ who }) => Math.hypot(s.players[who].x - f.x, s.players[who].y - f.y);
  return { did: "ram", who: s.held.reduce((a, b) => far(b) < far(a) ? b : a).who };
}

// The harder skills, one to a race size, each at the moment it can be
// done: a finger rests on the water and letting go now would do it. First
// the wave of the last leap that lifts the fish that made it. Then the
// wave that shakes a catch out of a rival. Gives the fish to look at.
export function skill(s, had, targets = []) {
  const f = s.players[0];
  if (s.over || !f.hand || !f.wet) return null;
  // At night the wave under him is the sign, and there is only one new thing: a leap from it.
  if (owns(s) && !had.includes("ring")) return ring(s)?.lit ? f : null;
  if (!had.includes("own") && !owns(s)) return s.level > 1 && f.from === 0 && f.kick > 13 ? f : null;
  const hit = !s.home && s.level > 2 && !had.includes("knock") && targets.find(t => t.take);
  return hit ? s.players[hit.who] : null;
}

// How long the word on a miss stays, and how far the race slows down for it to
// be read. Praise is shorter, and the race goes on under it at full speed.
export const HOLD = 1.25, PRAISE = .75;
export const ease = (verdict, tick) => {
  const age = verdict?.kind === "wrong" ? (tick - verdict.tick) * STEP : 9;
  return age < .5 ? .45 + .55 * clamp(age / .5, 0, 1) ** 2 : 1;
};
