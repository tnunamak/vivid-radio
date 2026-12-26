// What the first hunt of Hitch has to teach: press and pull the light through the serpent's loop,
// let go so that it rises, and the serpent ties itself. ../../kit/lesson.mjs shows it, and the serpent in the picture follows the hand of show.mjs.
import { start } from "./rules.mjs";
import { opening } from "./signals.mjs";
import { show } from "./show.mjs";

export const practice = seed => start(seed);
export const you = s => s.phase === "hunt" ? s.sun : null;
export const say = s => opening(s)?.lift && s.sun.down ? "Let go now!" : s.knot ? "Pull it tight!" : "Swim through it!";

// The hand makes the first stroke of the demonstration that runs in the picture, then waits, lifted,
// for the knot. After a touch there is no demonstration.
export function path(seed) {
  const { s, next } = show(seed), way = []; let ticks = 0, lift = null;
  while (!next()) {
    ticks++; const { down, fx: x, fy: y } = s.sun;
    if (!lift && down) { if (!way.length) way.push({ x, y, down, ms: 0 }); else if (ticks % 6 === 0) way.push({ x, y, down, even: true, ms: 50 }); }
    else if (!lift && way.length) lift = ticks;
  }
  const { x, y } = way.at(-1); way.push({ x, y: y - 26, down: false, ms: 200 }, { x, y: y - 26, down: false, ms: (ticks - lift) / .12 }); return way;
}

export function judge(s, how) {
  const head = s.animal.p[0], e = kind => s.events.some(e => e.kind === kind);
  if (e("knot")) { const a = s.animal.p, from = Math.round(s.finish.links[0]), to = Math.round(s.finish.links.at(-1)); return { yes: "Tied it! +1", x: s.finish.x, y: s.finish.y, z: .4, shape: a.slice(from, to + 1).map(p => ({ x: p.x, y: p.y, z: p.z })), again: 1900 }; }
  if (e("caught")) return { no: "Swim away sooner!", x: head.x, y: head.y, again: 900 };
  if (e("thread")) return { step: "Through the loop" };
  // Whoever only tapped would wait for the serpent's next pass without a word.
  return how.up === 40 && how.far < 25 && !s.knot && !s.grab ? { no: "Pull the light!", x: s.sun.x, y: s.sun.y, again: 900 } : null;
}
