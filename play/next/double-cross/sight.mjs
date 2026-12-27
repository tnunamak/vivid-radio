// What both pictures show of a break: the part of a line that can break, the place where somebody is about to cut
// it, and the fish that go free. All of it follows the rules, and none of it goes back into them.
import { clamp, dist, mix } from "../../kit/run.mjs";
import { SNAP as N } from "./rules.mjs";
import { red } from "./red.mjs";
import { breaks } from "./wake.mjs";

// How a line burns at d: 1 where it can break, 0 where it can't. The change lies inside the part that can.
const SOFT = 12;
export const ripe = (first, last, d) => clamp(Math.min(d - first - N.long, last - N.fresh - d) / SOFT, 0, 1);

function along(w, p) { // The way the line runs there.
  let best = 1, least = Infinity;
  for (let i = 1; i < w.length; i++) { const far = dist(w[i], p); if (far < least) { least = far; best = i; } }
  const a = w[Math.max(0, best - 3)], b = w[Math.min(w.length - 1, best + 3)]; return Math.atan2(b.y - a.y, b.x - a.x);
}

// The mark where Red is about to cut: place, the way of the line there, how sure it is, and how much to show of it. It
// stands for as long as Red looks, and grows until it goes. It comes and goes softly. The player's own cuts have none:
// a line says by itself where it can be cut.
export function marks() {
  let was = null;
  return s => {
    const eye = !s.over && s.cpu?.eye, w = s.needles[0].wake;
    if (eye && w.length > 1) { const f = was && dist(was, eye) < 60 ? .3 : 1; was = { side: 1, x: mix(was?.x ?? eye.x, eye.x, f), y: mix(was?.y ?? eye.y, eye.y, f), along: along(w, eye), sure: s.cpu.plan === "cut" ? 1 : clamp((s.tick - eye.since) / red(s).wait, 0, 1), show: Math.min(1, (was?.show ?? 0) + .12) }; }
    else if (was) was = was.show > .1 ? { ...was, show: was.show - .1 } : null;
    return was ? [was] : [];
  };
}

// The fish of a broken loop, by id: how far each is through its leap to freedom, 0 to 1.
export const FREE = .95; // Seconds. Until then they belong to nobody.
export function freed(effects, clock) {
  const all = new Map();
  for (const e of effects) if (e.free && clock - e.at < FREE) e.free.forEach((id, i) => all.set(id, clamp((clock - e.at - .05 - .03 * (i % 6)) / .7, 0, 1)));
  return all;
}
// How much of a score has arrived on its bar: a fish that was caught, or taken with a cut, counts there once it has swum home.
export function arrived(s, side, effects, clock, due) {
  let away = 0;
  for (const e of effects) if (e.catch && e.side === side) for (let j = 0; j < e.catch.length; j++) away += clock - e.at < due(j);
  return clamp((s.score[side] - away) / N.goal, 0, 1);
}
