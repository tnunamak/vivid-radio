// What both pictures show of a break: the part of a line that can break, the place where somebody is about to cut
// it, and the fish that go free. All of it follows the rules, and none of it goes back into them.
import { clamp, dist, mix } from "../../kit/run.mjs";
import { SNAP as N } from "./rules.mjs";
import { RED } from "./red.mjs";
import { breaks } from "./wake.mjs";

// How thick a line is at d: 1 where it can break, 0 where it can't. The change lies inside the part that can.
const SOFT = 12;
export const thick = (first, last, d) => clamp(Math.min(d - first - N.long, last - N.fresh - d) / SOFT, 0, 1);

// Where I am about to swim through the other's line and break it. Nothing while I only swim along it.
const REACH = 78, SLANT = Math.sin(.44);
export function ahead(s, side = 0) {
  const n = s.needles[side], w = s.needles[1 - side].wake; let best = null;
  if (n.speed < 20 || n.still > 0) return null;
  const x = Math.cos(n.angle) * REACH, y = Math.sin(n.angle) * REACH;
  for (let i = 1; i < w.length; i++) {
    const a = w[i - 1], b = w[i], u = b.x - a.x, v = b.y - a.y, det = x * v - y * u;
    if (Math.abs(det) < SLANT * REACH * Math.hypot(u, v) || !breaks(w, a.d, N) || !breaks(w, b.d, N)) continue;
    const t = ((a.x - n.x) * v - (a.y - n.y) * u) / det, f = ((a.x - n.x) * y - (a.y - n.y) * x) / det;
    if (t >= 0 && t <= 1 && f >= 0 && f <= 1 && (!best || t < best.t)) best = { t, x: n.x + x * t, y: n.y + y * t };
  }
  return best;
}
function along(w, p) { // The way the line runs there.
  let best = 1, least = Infinity;
  for (let i = 1; i < w.length; i++) { const far = dist(w[i], p); if (far < least) { least = far; best = i; } }
  const a = w[Math.max(0, best - 3)], b = w[Math.min(w.length - 1, best + 3)]; return Math.atan2(b.y - a.y, b.x - a.x);
}

// The marks where a line is about to be cut: side, place, the way of the line there, how sure it is, and how much
// to show of it. Red's mark stands for as long as Red looks, and fills up until it goes. They come and go softly.
export function marks() {
  const shown = [null, null];
  return s => {
    const eye = !s.over && s.cpu?.eye, mine = !s.over && ahead(s);
    const now = [mine && { x: mine.x, y: mine.y, sure: 1 - mine.t }, eye && { x: eye.x, y: eye.y, sure: s.cpu.plan === "cut" ? 1 : clamp((s.tick - eye.since) / RED[s.level - 1].wait, 0, 1) }];
    for (const side of [0, 1]) {
      const it = now[side], was = shown[side], w = s.needles[1 - side].wake;
      if (it && w.length > 1) { const f = was && dist(was, it) < 60 ? .3 : 1; shown[side] = { side, x: mix(was?.x ?? it.x, it.x, f), y: mix(was?.y ?? it.y, it.y, f), along: along(w, it), sure: it.sure, show: Math.min(1, (was?.show ?? 0) + .12) }; }
      else if (was) shown[side] = was.show > .1 ? { ...was, show: was.show - .1 } : null;
    }
    return shown.filter(Boolean);
  };
}

// The fish of a broken loop, by id: how far each is through its leap to freedom, 0 to 1.
export const FREE = .95; // Seconds. Until then they belong to nobody.
export function freed(effects, clock) {
  const all = new Map();
  for (const e of effects) if (e.free && clock - e.at < FREE) e.free.forEach((id, i) => all.set(id, clamp((clock - e.at - .05 - .03 * (i % 6)) / .7, 0, 1)));
  return all;
}
// How much of a score has arrived on its bar: a caught fish counts there once it has swum home.
export function arrived(s, side, effects, clock, due) {
  let away = 0;
  for (const e of effects) if (e.kind === "loop" && e.side === side) for (let j = 0; j < e.catch.length; j++) away += clock - e.at < due(j);
  return clamp((s.score[side] - away) / N.goal, 0, 1);
}
