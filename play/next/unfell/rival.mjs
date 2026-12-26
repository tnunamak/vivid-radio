// A rival reads the settled fall, chooses a place to catch it and makes
// one continuous swing. It can be wrong about both the place and the swing.
import { Math } from "../../kit/maths.mjs";
import { W, H, clamp, random } from "../../kit/run.mjs";
import { END, SPAN, closest, fall, ribbon, stroke } from "./fall.mjs";

const LOOKS = [2, 4, 8, 15, 26];
export const LEVELS = LOOKS.length;

// Roll the hand through a curve. The tip can turn back before release.
function brush(m, x, y, bend, duration, curl, originX = m.x, originY = m.y) {
  const left = Math.max(-127, Math.ceil(5 - originX)), right = Math.min(127, Math.floor(W - 5 - originX));
  const top = Math.max(-127, Math.ceil(5 - originY)), bottom = Math.min(127, Math.floor(H - 5 - originY));
  for (let i = 1; i < SPAN; i++) {
    const t = Math.min(1, i / duration);
    const u = t * (2 - t) + curl * t * t, v = 4 * bend * t * (1 - t);
    m.hand[2 * i] = clamp(Math.round(x * u - y * v), left, right);
    m.hand[2 * i + 1] = clamp(Math.round(x * v + y * u), top, bottom);
  }
}

export function choose({ world, moves, path, free, turn, seed, round, level }) {
  const r = random(seed ^ Math.imul(round + 1, 0x7a1701) ^ Math.imul(moves.length + 1, 0x2f5249));
  const dir = turn ? 1 : -1, work = ribbon();
  const count = LOOKS[level - 1], slip = .15 - .023 * level;
  let best = -Infinity, choice;
  for (let j = 0; j < count; j++) {
    const [first, last] = r.pick(free);
    const t = first + r.int(last - first - SPAN + 1);
    // Everything it chooses must be reachable by a finger on the screen,
    // including at a crossing of the same line with itself.
    const { at } = closest(path, free, path.x[t], path.y[t]);
    const angle = j === 0 ? 0 : r.in(-1.5, 1.5) * (j % 4 === 0 ? 2 : 1);
    const reach = r.in(25, 117), x = dir * Math.cos(angle) * reach, y = Math.sin(angle) * reach;
    const bend = r.in(-.48, .48), duration = r.int(19) + 9, curl = r.in(-.36, .18);
    const m = stroke(path, at, turn);
    brush(m, x, y, bend, duration, curl);
    fall(world, [...moves, m], work);
    const margin = dir * (work.x[END] - W / 2);
    const value = margin + r.in(-19, 19);
    if (value > best) {
      best = value;
      choice = { at, x, y, bend, duration, curl };
    }
  }
  const { at, x, y, bend, duration, curl } = choice;
  const aimX = clamp(path.x[at] + (r() - r()) * slip * 115, 13, W - 13);
  const aimY = clamp(path.y[at] + (r() - r()) * slip * 115, 24, 644);
  const target = closest(path, free, aimX, aimY).at;
  const m = stroke(path, target, turn), miss = () => (r() - r()) * slip;
  brush(m, x + miss() * 130, y + miss() * 130, bend + miss(), duration, curl + miss(), aimX, aimY);
  return { move: m, length: duration + 7, aimX, aimY };
}
