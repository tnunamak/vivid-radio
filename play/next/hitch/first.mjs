// What the first hunt of Hitch has to teach: press and pull the light through the serpent's loop,
// let go so that it rises, and the serpent ties itself. ../../kit/lesson.mjs shows it, and the serpent in the picture follows the hand of show.mjs.
import { start, step } from "./rules.mjs";
import { opening } from "./signals.mjs";
import { show } from "./show.mjs";

export const practice = seed => start(seed);
export const you = s => s.phase === "hunt" ? s.sun : null;
// The pale line ends with the knot. After it the light swims to another place, and that is not of the move.
export const goes = s => you(s) ?? false;
// Once the light was let go the serpent follows it and ties itself, so there is nothing to say. The words are
// back when it does not come.
const FOLLOWS = 1.6;
export const say = s => s.sun.down ? held(opening(s)) : s.knot || s.sun.fx && s.sun.age < FOLLOWS ? "" : "Pull to tie it!";
// The same goes for a finger that stays down after the head went through, or when there is no loop any more.
const held = gate => gate?.lift ? "Let go now!" : !gate || gate.entered ? "" : "Pull to tie it!";
// The loop that is meant, along the serpent itself, and then the knot that it became.
export const lit = s => { const gate = opening(s)?.loop, [from, to] = s.finish ? ends(s) : gate ? [gate.i, gate.j] : []; return to ? s.animal.p.slice(Math.round(from), Math.round(to) + 1).map(({ x, y, z }) => ({ x, y, z })) : null; };
const ends = s => [s.finish.links[0], s.finish.links.at(-1)];

// The hand makes the first stroke of the demonstration that runs in the picture, then waits, lifted,
// for the knot. After a touch there is no demonstration. at is the place of the light on the glass, where the
// finger goes down: the rules only ask how far it moves.
export function path(seed, at) {
  const { way, after } = stroke(seed), dx = at.x - way[0].x, dy = at.y - way[0].y, went = way.map(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
  const { x, y } = went.at(-1); return [...went, { x, y: y - 26, down: false, ms: 200 }, { x, y: y - 26, down: false, ms: after }];
}
// A whole hunt is played to find it, which takes longer than a picture may. So the page asks for it before the first one.
let last = null;
export function stroke(seed) {
  if (last?.seed === seed) return last;
  const { s, next } = show(seed), way = []; let ticks = 0, lift = null, tied = 0;
  while (!next()) {
    ticks++; if (s.events.some(e => e.kind === "knot")) tied = ticks; const { down, fx: x, fy: y } = s.sun;
    if (!lift && down) { if (!way.length) way.push({ x, y, down, ms: 0 }); else if (ticks % 6 === 0) way.push({ x, y, down, even: true, ms: 50 }); }
    else if (!lift && way.length) lift = ticks;
  }
  return last = { seed, way, after: (ticks - lift) / .12, tied };
}

// What the serpent wants: a light that nobody pulls away. next() goes on with it, as in show.mjs.
export function idle(seed) { const s = start(seed); return { s, next() { step(s, { down: false, x: 200, y: 482 }); } }; }
export const threat = {
  happens: ({ s }) => s.score[1] > 0, lead: 220, after: 90,
  say: ({ s }) => s.score[1] ? "Serpent +1" : "It wants your light!", goes: ({ s }) => s.animal.p[0],
};

// The serpent waits as long as a finger only rests on the light. The hand pulls after as many ticks.
export const rests = (s, how) => s.sun.down && !how.half && how.ticks >= 30;

export function judge(s, how) {
  const head = s.animal.p[0], e = kind => s.events.some(e => e.kind === kind);
  if (e("knot")) { return { yes: "Tied it! +1", x: s.finish.x, y: s.finish.y, z: .4, shape: lit(s), again: 1900 }; }
  if (e("caught")) return { no: "Swim away sooner!", x: head.x, y: head.y, again: 900 };
  if (e("thread")) return { step: "Through the loop" };
  // Whoever only tapped would wait for the serpent's next pass without a word.
  return how.up === 40 && how.far < 25 && !s.knot && !s.grab ? { no: "Pull the light!", x: s.sun.x, y: s.sun.y, again: 900 } : null;
}
