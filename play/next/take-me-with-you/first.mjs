// What the first flight of Take Me With You has to teach: hold a hand, pull down, let go, and you fly
// up. ../../kit/lesson.mjs shows it.
import { clamp } from "../../kit/run.mjs";
import { K, course, inMoon, start, step } from "./rules.mjs";

// The same sea, with Gold in it who does not reach for anybody. Every try starts from the opening,
// where a pull never comes out weak because the swing was just on its way down.
export const practice = (seed, uses = 0) => start(seed + uses, { level: 1 });
export function asleep(s) { for (const r of s.crew) { r.ready = Infinity; r.plan = null; } }

export const say = s => s.grip ? "Pull, let go!" : "Grab a hand!";

// at gives a place of the sea on the glass, and h, how tall the glass is.
export function path(s, at) {
  if (s.grip) { // Off the glass right at the bottom, or the swing is lost.
    const { x, y } = s.finger ?? { x: 200, y: 300 }, low = y + 130;
    return [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: 350 }, { x, y: low, down: true, even: true, ms: 320 }, { x, y: low, down: false, ms: 0 }];
  }
  // The whole move in one: touch, hold until the hands have met, pull down, let go. When they meet is tried in a copy.
  const b = s.bodies[s.focus] ?? s.bodies.slice(1).filter(b => b.link == null).sort((a, b) => far(a, s.bodies[0]) - far(b, s.bodies[0]))[0], q = at(b), x = clamp(q.x, 50, 350), y = clamp(q.y, 150, q.h - 190);
  const c = structuredClone(s); let ticks = 0; for (const due = [["d", x, y]]; ticks < 240 && !c.grip; ticks++) { if (c.crew) asleep(c); step(c, due.splice(0)); }
  const low = Math.min(q.h - 40, y + 130);
  return [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: ticks / .12 + 350 }, { x, y: low, down: true, even: true, ms: 320 }, { x, y: low, down: false, ms: 0 }];
}
export const you = s => s.bodies[0];
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The hands have met, and the swing is where a pull lifts best. It waits there for a finger that takes its time.
export const rests = (s, how) => !!s.grip && how.half && how.ticks >= 42;

export function judge(s, how) {
  const p = s.bodies[0], end = s.events.find(e => e.kind === "release"), arc = [];
  if (s.events.some(e => e.kind === "moon")) return { yes: "Into the moon!", x: p.x, y: p.y, all: true };
  if (end && end.who !== "cancel") {
    if (end.who === "them" || end.vy < RISE || how.far < PULL) return { no: missing(how, end.who === "them"), x: p.x, y: p.y, again: 1100 };
    for (let t = 0; t <= end.vy / K.gravity; t += .05) arc.push({ x: p.x + end.vx * t, y: p.y + (end.vy - K.gravity * t / 2) * t });
    return { yes: "You flew!", x: p.x, y: p.y, shape: arc, again: 1700 };
  }
  if (s.events.some(e => e.kind === "catch")) return { step: "Caught a hand" };
  return !s.grip && how.up === 45 ? { no: "Press and hold!", x: p.x, y: p.y } : null;
}
// Metres a second upwards that anybody would call flying, and how far a finger goes in a pull. Two who
// only hang on each other can swing up too, and that is not the move.
export const RISE = 3, PULL = 30;
// Ticks after the pull began. Before EARLY no pull lifts, however long it is. Until LATE the swing still
// gains, and afterwards it is on its way back.
const EARLY = 19, LATE = 40, SHORT = 60;
// What a pull that did not fly was missing. One that missed two things hears of the second at the next try.
function missing({ far, pull, still }, gone) {
  const moving = still < pull ? pull - still : pull; // A finger that never went a whole point in a tick has not rested, it was slow.
  if (moving > LATE) return "Pull faster!";
  if (far < PULL || far < SHORT && pull >= EARLY && pull <= LATE) return "Pull further down!";
  return gone || pull > LATE ? "Let go sooner!" : "Let go later!";
}

// The first race goes on as the lesson did, from hand to hand, until the player has flown twice.
export const onward = { times: 2, say: s => s.over ? "" : s.grip ? "Pull, let go!" : "Grab a hand!", did: s => s.events.some(e => e.kind === "release" && e.who !== "cancel" && e.who !== "them" && e.vy >= RISE) };

// What the next matches teach, one in each.
const event = (s, kind) => s.events.some(e => e.kind === kind);
export const ideas = [
  { id: "two", text: "Bring a hand!", when: s => !s.over && !s.grip && inMoon(s, s.bodies[0]), did: s => event(s, "moon") },
  { id: "keep", text: "Keep holding on!", when: s => !s.over && !!s.grip && course(s, s.bodies[s.grip.id]) === "moon", did: s => event(s, "moon") },
  { id: "throw", text: "Throw Gold down!", when: s => !s.over && !!s.grip && s.bodies[s.grip.id].badge === 1, did: s => event(s, "throw") },
];
