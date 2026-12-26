// The other shore can see the star and the strokes already made. If
// you repeat a catch, it tries to leave that particular swing a bad ball.
import { Math } from "../../kit/maths.mjs";
import { W, H, clamp, random } from "../../kit/run.mjs";
import { END, SPAN, closest, fall, openings, ribbon, stroke } from "./fall.mjs";

const LOOKS = [2, 3, 8, 15, 26], SLIP = [.162, .162, .087, .059, .035];
export const LEVELS = LOOKS.length;

function repeat(past, moves, side) {
  const seen = [...past, ...moves].filter(m => m.side !== side);
  const last = seen.at(-1);
  if (!last) return;
  for (const m of seen.slice(-5, -1)) {
    const d = Math.hypot(m.hand.at(-2) - last.hand.at(-2), m.hand.at(-1) - last.hand.at(-1));
    if (Math.abs(m.at - last.at) < 74 && d < 69) return last;
  }
}

// A swing is a curve. Friction costs a little reach at the glass edge.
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

// Try the familiar swing against a proposed answer. Only use the part
// that would fit on the phone at the new place. A change of aim or pace
// beats this read without giving either hand a different set of rules.
function reply(world, strokes, path, past, preview) {
  const free = openings(strokes);
  if (!free.length) return 147;
  const { at } = closest(path, free, path.x[past.at], path.y[past.at]);
  const m = stroke(path, at, past.side);
  for (let i = 0; i < SPAN * 2; i += 2) {
    m.hand[i] = clamp(past.hand[i], Math.ceil(5 - m.x), Math.floor(W - 5 - m.x));
    m.hand[i + 1] = clamp(past.hand[i + 1], Math.ceil(5 - m.y), Math.floor(H - 5 - m.y));
  }
  fall(world, [...strokes, m], preview);
  return (preview.x[END] - W / 2) * (past.side ? -1 : 1);
}

export function choose(s) {
  const r = random(s.seed ^ Math.imul(s.round + 1, 0x7a1701) ^ Math.imul(s.moves.length + 1, 0x2f5249));
  const work = ribbon();
  let plan = swing(s, r, work);
  // A missed serve awards a point without giving the other player a
  // touch. Take a little more care getting the star into play. Once
  // the rally starts the first attempt stands, mistakes and all.
  if (!s.moves.length) {
    for (let i = 0; i < 2; i++) {
      if (fall(s.world, [plan.move], work).side === s.turn) break;
      plan = swing(s, r, work);
    }
  }
  return plan;
}

function swing({ world, past, moves, path, free, turn, level }, r, work) {
  const dir = turn ? 1 : -1, repeated = repeat(past, moves, turn);
  const test = repeated && ribbon();
  const count = LOOKS[level - 1] + (repeated ? 1 : 0), slip = SLIP[level - 1];
  let best = -Infinity, choice;
  for (let j = 0; j < count; j++) {
    const [first, last] = r.pick(free);
    const t = j === 0 && repeated ? repeated.at : first + r.int(last - first - SPAN + 1);
    // At a crossing, aim at the same knot a real finger would get.
    const { at } = closest(path, free, path.x[t], path.y[t]);
    const angle = j === 0 ? 0 : r.in(-1.5, 1.5) * (j % 4 === 0 ? 2 : 1);
    const reach = r.in(25, 117), x = dir * Math.cos(angle) * reach, y = Math.sin(angle) * reach;
    const bend = r.in(-.48, .48), duration = r.int(19) + 9, curl = r.in(-.36, .18);
    const m = stroke(path, at, turn);
    brush(m, x, y, bend, duration, curl);
    const strokes = [...moves, m];
    fall(world, strokes, work);
    const margin = dir * (work.x[END] - W / 2);
    const read = margin > 0 && repeated ? reply(world, strokes, work, repeated, test) : 0;
    const value = (margin > 0 ? W : 0) + margin + r.in(-19, 19) + read * .72;
    if (value > best) {
      best = value;
      choice = { at, x, y, bend, duration, curl };
    }
  }
  const { at, x, y, bend, duration, curl } = choice;
  const aimX = clamp(path.x[at] + (r() - r()) * slip * 115, 13, W - 13);
  const aimY = clamp(path.y[at] + (r() - r()) * slip * 115, 24, H - 63);
  const target = closest(path, free, aimX, aimY).at;
  const m = stroke(path, target, turn), miss = () => (r() - r()) * slip;
  brush(m, x + miss() * 130, y + miss() * 130, bend + miss(), duration, curl + miss(), aimX, aimY);
  return { move: m, length: duration + 7, aimX, aimY };
}
