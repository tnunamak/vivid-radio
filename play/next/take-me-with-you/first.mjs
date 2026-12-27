// What the first flight of Take Me With You has to teach: hold a hand, pull down, let go, and you fly
// up. ../../kit/lesson.mjs shows it.
import { clamp } from "../../kit/run.mjs";
import { K, course, inMoon, start, step, wrap } from "./rules.mjs";
import { altitude } from "./meeting.mjs";

// The same sea, with Gold in it who does not reach for anybody. Every try starts from the opening,
// where a pull never comes out weak because the swing was just on its way down.
export const practice = (seed, uses = 0) => start(seed + uses, { level: 1 });
export function asleep(s) { for (const r of s.crew) { r.ready = Infinity; r.plan = null; } }

// One order for the one move: nothing while a throw carries the player up, and nothing about a hand that is out of reach.
export const say = s => s.over || !s.grip && (s.flight && s.bodies[0].vy > 0 || s.focus == null) ? "" : "Pull down, let go!";

// How far it still is, in whole metres. It shrinks while a throw carries the player up.
export const far = (s, b = s.bodies[0]) => Math.max(0, Math.ceil(Math.hypot(wrap(b.x - s.moon), b.y - altitude(s)) - K.radius));

// What it is all about: these two, hand in hand, up to the moon. They get the speed of the high diver, who
// comes out of the sea fast enough to pass it. All the rest is the rules, which also say that they are in.
const CLIMB = 1.2;
export function goal(from) {
  const s = structuredClone(from), [p, b] = s.bodies; asleep(s); step(s, [["d", 200, 400]]); return thrown(s, p, b);
}
function thrown(s, p, b) {
  // The sea goes round in a circle. They fly past the player, never by the way behind their back, which nobody sees.
  const you = s.bodies[0].x, x = wrap(p.x - you) + wrap(b.x - p.x) / 2, y = (p.y + b.y) / 2;
  for (const q of [p, b]) { q.vx = (wrap(s.moon - you) - x) / CLIMB; q.vy = (K.moon - y) / CLIMB + K.gravity * CLIMB / 2; }
  return s;
}

// The same for Gold, who holds on to somebody from the start and does so all the way, as it does in a race on its way in.
export const threat = {
  copy(from) { const s = structuredClone(from); step(s, [["d", 200, 400]]); asleep(s); const [gold] = s.crew; gold.move = { at: s.tick, lift: Infinity, dx: 0, dy: 0 }; return thrown(s, s.bodies[gold.id], s.bodies[gold.grip.id]); },
  step(s) { asleep(s); step(s, []); }, happens: s => s.winner === 1, lead: 200, after: 40,
  say: s => s.over ? "Gold wins!" : "Gold wants it too!", goes: s => s.bodies[s.crew[0].id],
};

// at gives a place of the sea on the glass, and h, how tall the glass is.
export function path(s, at) {
  if (s.grip) { // Off the glass right at the bottom, or the swing is lost.
    const { x, y } = s.finger ?? { x: 200, y: 300 }, low = y + 130;
    return [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: 350 }, { x, y: low, down: true, even: true, ms: 320 }, { x, y: low, down: false, ms: 0 }];
  }
  // The whole move in one: touch, hold until the hands have met, pull down, let go. When they meet is tried in a copy.
  const b = s.bodies[s.focus] ?? s.bodies.slice(1).filter(b => b.link == null).sort((a, b) => apart(a, s.bodies[0]) - apart(b, s.bodies[0]))[0], q = at(b), x = clamp(q.x, 50, 350), y = clamp(q.y, 150, q.h - 190);
  const c = structuredClone(s); let ticks = 0; for (const due = [["d", x, y]]; ticks < 240 && !c.grip; ticks++) { if (c.crew) asleep(c); step(c, due.splice(0)); }
  const low = Math.min(q.h - 40, y + 130);
  return [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: ticks / .12 + 350 }, { x, y: low, down: true, even: true, ms: 320 }, { x, y: low, down: false, ms: 0 }];
}
export const you = s => s.bodies[0];
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The hands have met, and the swing is where a pull lifts best. It waits there for a finger that takes its time.
export const rests = (s, how) => !!s.grip && how.half && how.ticks >= 42;

export function judge(s, how) {
  const p = s.bodies[0], end = s.events.find(e => e.kind === "release"), arc = [];
  if (s.events.some(e => e.kind === "moon")) return { yes: "Into the moon!", x: p.x, y: p.y, all: true };
  if (end && end.who !== "cancel") {
    if (end.who === "them" || !flew(p, end.vy) || how.far < PULL) return { no: missing(how, end.who === "them"), x: p.x, y: p.y, again: 1100 };
    for (let t = 0; t <= end.vy / K.gravity; t += .05) arc.push({ x: p.x + end.vx * t, y: p.y + (end.vy - K.gravity * t / 2) * t });
    // The moon is still far away, so the praise says what this throw is worth on the way there, and stands until its top.
    return { yes: far(s, start(s.seed, { level: 1 }).bodies[0]) - Math.min(...arc.map(q => far(s, q))) + " m closer!", x: p.x, y: p.y, shape: arc, again: Math.max(1700, end.vy / K.gravity * 1000 + 700) };
  }
  if (s.events.some(e => e.kind === "catch")) return { step: "Caught a hand" };
  return !s.grip && how.up === 45 ? { no: "Press and hold!", x: p.x, y: p.y } : null;
}
// A flight goes up, and at its top the diver is a whole body higher than where everybody starts. PULL is how
// far a finger goes: two who only hang on each other can swing up too, and that is not the move.
export const RISE = 3, PULL = 30, OPENING = 2.6, BODY = 2;
export const flew = ({ y }, vy) => vy >= RISE && y + vy * vy / (2 * K.gravity) >= OPENING + BODY;
// Until LATE ticks after the pull began the swing still gains, and afterwards it is on its way back. A pull
// that is SHORT lifts nobody a body high, whenever the finger goes.
const LATE = 40, SHORT = 60;
// What a pull that did not fly was missing. One that missed two things hears of the second at the next try.
function missing({ far, pull, still, x, y, from }, gone) {
  if (Math.abs(x - from.x) > .75 * (y - from.y)) return "Pull straight down!"; // To the side or up, no other moment to let go helps.
  const moving = still < pull ? pull - still : pull; // A finger that never went a whole point in a tick has not rested, it was slow.
  if (moving > LATE) return "Pull faster!";
  if (far < SHORT) return "Pull further down!";
  return gone || pull > LATE ? "Let go sooner!" : "Let go later!";
}

// The first race goes on as the lesson did, from hand to hand, until the player has flown twice.
export const onward = { times: 2, say, did: s => s.events.some(e => e.kind === "release" && e.who !== "cancel" && e.who !== "them" && flew(s.bodies[0], e.vy)) };

// What the next matches teach, one in each.
const event = (s, kind) => s.events.some(e => e.kind === kind);
export const ideas = [
  { id: "two", text: "Bring a hand!", when: s => !s.over && !s.grip && inMoon(s, s.bodies[0]), did: s => event(s, "moon") },
  { id: "keep", text: "Keep holding on!", when: s => !s.over && !!s.grip && course(s, s.bodies[s.grip.id]) === "moon", did: s => event(s, "moon") },
  { id: "throw", text: "Throw Gold down!", when: s => !s.over && !!s.grip && s.bodies[s.grip.id].badge === 1, did: s => event(s, "throw") },
];
