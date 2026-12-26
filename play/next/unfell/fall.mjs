// The ribbon is the actual flight. Its 481 knots include the instant before
// gravity starts and the one at which the sun touches down.
import { Math } from "../../kit/maths.mjs";
import { W, STEP, clamp, random } from "../../kit/run.mjs";

import { END, SEA, BEACH, G, current, fly, star, wet } from "./motion.mjs";

export { END, SEA, BEACH };
export const SPAN = 54, REACH = 59;
export const shore = x => +(x >= W / 2);

// Half-open intervals. A touch spends .45 seconds wherever it lands, even
// when the next throw sends the sun far away from the hand that spent it.
export function openings(strokes) {
  const free = [];
  let first = 0;
  for (const { at } of [...strokes].sort((a, b) => a.at - b.at)) {
    if (at >= first + SPAN) free.push([first, at]);
    first = at + SPAN;
  }
  if (END >= first + SPAN) free.push([first, END]);
  return free;
}

export function closest(path, free, x, y) {
  let best = Infinity, at = -1;
  for (const [first, end] of free) {
    for (let i = first; i <= end; i++) {
      const d = (path.x[i] - x) ** 2 + (path.y[i] - y) ** 2;
      if (d < best) { best = d; at = Math.min(i, end - SPAN); }
    }
  }
  return { at, distance: Math.sqrt(best) };
}

// One byte per axis, relative to the place the *first* finger caught
// the star. Never move the recording with a later flight.
export function stroke(path, at, side) {
  return { at, side, x: path.x[at], y: path.y[at], hand: new Int8Array(SPAN * 2) };
}

export function put(move, age, dx, dy) {
  const x = clamp(Math.round(dx), -127, 127), y = clamp(Math.round(dy), -127, 127);
  for (let j = age * 2; j < SPAN * 2; j += 2) {
    move.hand[j] = x;
    move.hand[j + 1] = y;
  }
}

export function ribbon() {
  return { x: new Float64Array(END + 1), y: new Float64Array(END + 1), hits: [], pulls: [], side: -1 };
}

export function fall(world, strokes, path = ribbon()) {
  const body = star(world);
  const { hits, pulls } = path;
  hits.length = pulls.length = 0;
  path.x[0] = body.x; path.y[0] = body.y;
  const order = [...strokes].sort((a, b) => a.at - b.at);
  let next = 0, move = order[next], pull;
  for (let t = 0; t < END; t++) {
    current(body, t);
    if (move && t >= move.at) {
      const { x, y } = body;
      const i = 2 * (t - move.at);
      if (i === 0) {
        pull = { at: t, power: 0, peak: 0, grip: 0, caught: -1, when: t, side: move.side };
        pulls.push(pull);
      }
      const dx = move.hand[i], dy = move.hand[i + 1];
      // A close pass catches, a graze only brushes. Once caught, stretch
      // is a spring and the last tenth of a second of swing adds a kick.
      const d2 = (x - move.x - dx) ** 2 + (y - move.y - dy) ** 2;
      pull.grip = Math.max(pull.grip, Math.min(1, 1.28 - d2 / (REACH * REACH)));
      if (pull.caught === -1 && pull.grip > .15) pull.caught = t;
      const u = dx - (x - move.x) * .67 + 3 * (dx - (move.hand[i - 6] || 0));
      const v = dy - (y - move.y) * .67 + 3 * (dy - (move.hand[i - 5] || 0));
      const pressure = (1 - 0.45 * wet(y)) * STEP * 3 * G;
      const force = pressure * pull.grip * Math.max(0, 1 - d2 / 44000) / Math.sqrt(52 ** 2 + u * u + v * v);
      const power = force * Math.hypot(u, v);
      if (power > pull.peak) { pull.peak = power; pull.when = t; }
      pull.power += power;
      body.vx += force * u;
      body.vy += force * v;
      if (i === 2 * SPAN - 2) move = order[++next];
    }
    fly(body, world, t, hits);
    path.x[t + 1] = body.x; path.y[t + 1] = body.y;
  }
  path.side = shore(body.x);
  return path;
}

function sky(r) {
  const x = r.in(86, 314), vx = r.in(-182, 182);
  const rx = r.in(77, 108);
  const bx = clamp(x + vx * .76 + r.pick([-1, 1]) * r.in(.25, .87) * rx, 62, 338);
  const bells = [{ x: bx, y: r.in(185, 384), rx, ry: rx * r.in(.58, .83) }];
  const count = r.pick([3, 3, 4]);
  for (let i = 0; i < 28 && bells.length < count; i++) {
    const x = r.in(45, 355), y = r.in(120, 521);
    const rx = bells.length === 1 ? r.in(52, 75) : r.in(30, 54), ry = rx * r.in(.56, .86);
    if (bells.every(b => ((b.x - x) / (rx + b.rx + 36)) ** 2 + ((b.y - y) / (ry + b.ry + 32)) ** 2 > 1)) {
      bells.push({ x, y, rx, ry });
    }
  }
  const wind = r.pick([-1, 1]) * r.in(93, 223), swell = r.in(-1, 1);
  const species = ["moon", "wheel", "jet"];
  const first = r.int(species.length);
  for (let i = 0; i < bells.length; i++) {
    const b = bells[i];
    b.kind = species[(first + i) % species.length];
    b.spin = r.pick([-1, 1]);
    b.slope = b.spin * r.in(.51, 1.08);
  }
  return { wind, swell, x, y: 9, vx, vy: r.in(70, 161), bells };
}

export function moment(seed) {
  const r = random(seed), path = ribbon();
  let best, high = -1;
  for (let i = 0; i < 36; i++) {
    const world = sky(r);
    fall(world, [], path);
    const margin = Math.abs(path.x[END] - W / 2);
    const skip = path.hits.find(h => h.kind === "skip" || h.kind === "dive");
    const arc = skip && Math.abs(skip.x - path.x[END]);
    const rank = 4 * path.hits.some(h => h.kind === "bell" && h.speed > 84) +
      3 * (margin > 33 && margin < 136) + 2 * !!(skip && skip.t > 196 && skip.t < 430) +
      !!(arc > 49) + (world.bells.length >= 3);
    if (rank > high) { high = rank; best = world; }
    if (rank === 11) break;
  }
  return best;
}
