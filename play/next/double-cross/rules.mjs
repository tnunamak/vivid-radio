// Double Cross. Coordinates are in the 400 x 760 pool. The clock starts
// with the first step. The page holds the opening still until a touch.
// A crossing happens as the bill comes out the other side, in travel
// order within a tick. A knot expires at the instant either tail passes
// it. A self-cross wins an exact tie with a shared cut. Simultaneous
// shared closers wash out both lines, leaving the fish. The end of a
// scoring tick settles the match. A tie at the horn is a draw so even
// two parked fingers finish. A quick flick carries through on release.
// Normally only the closer spends a wake. Set spendBoth to erase
// the borrowed one as well, even on an empty cut.
import { Math } from "../../kit/maths.mjs";
import { W, H, STEP, TAU, clamp, dist, random, tenth } from "../../kit/run.mjs";
import { unpack } from "../../kit/tape.mjs";
import { dye, resolve } from "./wake.mjs";
import { steer } from "./rival.mjs";
import { mind, MOST, RED, red, play } from "./red.mjs";

export const N = Object.freeze({
  spendBoth: false, goal: 21, seconds: 40, gain: 2.2, give: .055, speed: 260, lead: 44, glide: 38, release: .018, rest: .025, length: 560,
  left: 12, right: W - 12, top: 95, bottom: H - 52, rim: 35,
  opening: [157, 511], radius: 56, startAngle: -.38, endAngle: .17, arcSteps: 55,
  looseX: 37, looseY: -80, copper: [310, 318],
  // Loose shoals. The opening four are always in reach of the first stroke.
  schools: [[273, 251, 3], [205, 379, 5], [96, 210, 4], [322, 155, 3],
    [308, 515, 4], [253, 630, 5], [69, 366, 3], [83, 634, 4], [175, 158, 3], [326, 390, 3]],
  openingCount: 4, scatter: 24, inner: 13, outer: 25, slow: 8, fast: 18, drift: .14,
  // Both the moving hint and the opponent look for these cuts.
  sample: 14, reach: 200, follow: 26, commit: 70,
  delay: 22, observe: 6, pace: 152, gather: 49, lap: 53, outside: 25,
  waypoints: 18, contest: 175, interest: 1.15, rethink: 42,
});

// The game as it is played now: only a closed ring scores, and who swims through the other's long line breaks it
// there (./wake.mjs). A break costs at least `long` of the line, the `fresh` piece behind the swimmer holds, and the
// owner drifts for `still` seconds. When `late` seconds are left, one more school of `big` comes up, as far from the one as from the other. Both swim at one top speed, which nearly every finger reaches. Only the way in
// a second has that limit: the place that the swimmer makes for is never further ahead than `lead`, so it turns with the finger.
export const SNAP = Object.freeze({ ...N, gain: 2.5, lead: 18, glide: 18, speed: 175, long: 220, fresh: 80, still: .8, late: 10, big: 8, tight: 21 });
export const LEVELS = RED.length;
// The evenings after the seventh Red. Each changes one rule. loyal: whoever cuts a line gets the fish that show its colour. They show it from the moment that only so much of a ring is missing.
// A recording holds only numbers, so it names an evening by its place in this list (named): a new one goes to the end.
export const EVENINGS = Object.freeze({ loyal: Object.freeze({ ...SNAP, loyal: .64 }) });
export const numbers = s => s.evening ? EVENINGS[s.evening] : s.snap ? SNAP : N;

function needle(points, angle) {
  let d = 0;
  const wake = points.map((p, i) => {
    if (i) d += dist(p, points[i - 1]);
    return { ...p, d };
  });
  const { x, y } = wake.at(-1);
  return { x, y, tx: x, ty: y, angle, speed: 0, wake, finger: { down: false, x: 0, y: 0 } };
}

// snap: the game as it is now, with the level of Red. shy: somebody who has never seen a line break. Red goes round
// their lines until they have broken one (s.broke), and breaks none before.
// force: how strong Red is (./red.mjs). Recordings from before there was one have none, and their Red goes by the level alone.
// evening: one of EVENINGS, or none.
// Without snap it is the game of the earlier recordings, whose state must keep its form: their marks count every field.
export function start(seed = 1, { cpu = true, spendBoth = N.spendBoth, snap = false, level = 1, force = null, shy = false, evening = null } = {}) {
  const r = random(seed), [x, y] = N.opening;
  const curl = [{ x: x + N.looseX, y: y + N.looseY }];
  for (let i = 0; i <= N.arcSteps; i++) {
    const a = N.startAngle + (TAU * .75 + N.endAngle - N.startAngle) * i / N.arcSteps;
    curl.push({ x: x + N.radius * Math.cos(a), y: y + N.radius * Math.sin(a) });
  }
  const fish = [];
  function school(cx, cy, count) {
    const heading = r.in(0, TAU), phase = r.in(0, TAU), pace = r.in(N.slow, N.fast);
    for (let i = 0; i < count; i++) {
      const a = phase + TAU * i / count, radius = r.in(N.inner, N.outer);
      const dir = heading + r.in(-N.drift, N.drift);
      fish.push({ id: fish.length, x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius,
        vx: pace * Math.cos(dir), vy: pace * Math.sin(dir) });
    }
  }
  school(x, y, N.openingCount);
  for (const [cx, cy, n] of N.schools) school(cx + r.in(-N.scatter, N.scatter), cy + r.in(-N.scatter, N.scatter), n);
  const s = { seed, spendBoth, inbox: [], tick: 0, t: 0, over: false, winner: null, score: [0, 0], events: [], fish, pearl: null,
    needles: [needle(curl, N.endAngle), needle([{ x: N.copper[0], y: N.copper[1] }], Math.PI)],
    cpu: cpu ? { route: [], hand: { down: false } } : null };
  if (snap) { s.snap = true; s.level = clamp(level | 0, 1, LEVELS); s.shy = !!shy; s.broke = false; for (const n of s.needles) n.still = 0; if (cpu) s.cpu = mind(seed); if (force !== null) s.force = clamp(force | 0, 0, MOST); if (Object.hasOwn(EVENINGS, evening ?? "")) s.evening = evening; }
  return s;
}

// The last school, close together, where both have the same way to it and nobody is near.
function rise(s, k) {
  // In the earlier recordings it kept further from the edges, and could come up much nearer to one when both were in a corner.
  const [side, up, down, even, room] = s.force === undefined ? [75, 75, 95, 1, 2] : [50, 40, 40, 4, 3];
  const [a, b] = s.needles, r = random(s.seed ^ 0x5eed); let best = null, least = Infinity;
  for (let y = k.top + up; y <= k.bottom - down; y += 20) for (let x = k.left + side; x <= k.right - side; x += 20) {
    const one = dist(a, { x, y }), two = dist(b, { x, y }), cost = even * Math.abs(one - two) + room * Math.max(0, 130 - Math.min(one, two)) + .05 * (one + two);
    if (cost < least) { least = cost; best = { x, y }; }
  }
  const heading = r.in(0, TAU);
  for (let i = 0; i < k.big; i++) { const a = TAU * i / (k.big - 1), far = i ? k.tight : 0; s.fish.push({ id: LAST + i, x: best.x + Math.cos(a) * far, y: best.y + Math.sin(a) * far, vx: k.slow * Math.cos(heading), vy: k.slow * Math.sin(heading) }); }
  s.events.push({ kind: "rise", ...best });
}
export const LAST = 60; // The ids of the last school begin here.

// The rules of this match and the numbers it began with, as they go into its recording. ../games.mjs begins one from them.
// snap 1 had seven Reds. Since 2 one number says how strong it is.
export const named = s => ({ snap: s.force === undefined ? 1 : 2, level: s.level, ...(s.force !== undefined && { force: s.force }), shy: +s.shy, ...(s.evening && { evening: 1 + Object.keys(EVENINGS).indexOf(s.evening) }) });

// Wake nodes are immutable. Copy the arrays so a picture still shows
// only what was there when it was taken. Neither thumb nor aim is visible.
export function view(s) {
  return { tick: s.tick, t: s.t, score: s.score.slice(), over: s.over, winner: s.winner, pearl: s.pearl,
    needles: s.needles.map(({ x, y, angle, speed, wake }) => ({ x, y, angle, speed, wake: wake.slice() })),
    fish: s.fish.map(({ id, x, y }) => ({ id, x, y })) };
}

function touch(n, report, N) {
  const old = n.finger, down = !!report.down;
  const x = tenth(report.x ?? old.x), y = tenth(report.y ?? old.y);
  if (old.down) {
    n.tx = clamp(n.tx + (x - old.x) * N.gain, N.left, N.right);
    n.ty = clamp(n.ty + (y - old.y) * N.gain, N.top, N.bottom);
    const dx = n.tx - n.x, dy = n.ty - n.y, far = Math.hypot(dx, dy), max = down ? N.lead : N.glide;
    if (far > max) {
      n.tx = n.x + dx * max / far;
      n.ty = n.y + dy * max / far;
    }
  }
  n.finger = { down, x, y };
}

function swim(n, reports, N) {
  if (reports) for (const e of Array.isArray(reports) ? reports : [reports]) touch(n, e, N);
  if (n.still > 0) { n.still--; n.speed = 0; n.tx = n.x; n.ty = n.y; return 0; } // This line has just been broken.
  const dx = n.tx - n.x, dy = n.ty - n.y, far = Math.hypot(dx, dy);
  if (far < N.rest) { n.speed = 0; n.tx = n.x; n.ty = n.y; return 0; }
  const give = n.finger.down ? N.give : N.release;
  const move = Math.min(N.speed * STEP, far * (1 - Math.exp(-STEP / give)));
  n.angle = Math.atan2(dy, dx);
  n.speed = move / STEP;
  n.x += dx * move / far;
  n.y += dy * move / far;
  n.wake.push({ x: n.x, y: n.y, d: n.wake.at(-1).d + move });
  return move;
}

// One fixed step. A hand is {down,x,y}, several reports in order, or
// nothing for no change. Pass [silver, copper] with {cpu:false}.
export function step(s, fingers = []) {
  if (s.over) return s;
  const last = s.events; s.events = [];
  const hands = Array.isArray(fingers) ? fingers : [fingers];
  let copper = hands[1]; const k = numbers(s);
  if (s.cpu) {
    if (s.tick % N.observe === 0) s.inbox.push(view(s));
    const picture = s.inbox[0]?.tick + (s.snap ? red(s) : N).delay <= s.tick ? s.inbox.shift() : null;
    copper = s.snap ? play(s, picture, last, k) : steer(s.cpu, picture, N);
  }
  s.t = ++s.tick * STEP;
  for (const f of s.fish) {
    if (f.x < N.left + N.rim && f.vx < 0 || f.x > N.right - N.rim && f.vx > 0) f.vx *= -1;
    if (f.y < N.top + N.rim && f.vy < 0 || f.y > N.bottom - N.rim && f.vy > 0) f.vy *= -1;
    f.x += f.vx * STEP;
    f.y += f.vy * STEP;
  }
  if (s.snap && s.tick === Math.round((k.seconds - k.late) / STEP)) rise(s, k);
  const moves = [swim(s.needles[0], hands[0], k), swim(s.needles[1], copper, k)];
  if (moves[0] || moves[1]) resolve(s, moves, k.length, s.snap ? k : null);
  if (k.loyal) dye(s, k.loyal);
  if (s.snap && !s.broke && s.events.some(e => e.kind === "snap" && !e.by)) s.broke = true;
  const [a, b] = s.score;
  if (s.t >= N.seconds || Math.max(a, b) >= N.goal) {
    s.over = true;
    s.winner = a === b ? null : a > b ? 0 : 1;
    s.events.push({ kind: "end", winner: s.winner });
  }
  return s;
}

// Kit logs are zero-based [tick, "d"|"m"|"u"|"c", x, y], plain or packed.
// Omit the second log for the live opponent. A partial run can be resumed.
export function run(seed, options, logs, ticks = N.seconds / STEP) {
  const s = start(seed, options), at = [0, 0], tapes = logs.map(unpack);
  while (!s.over && s.tick < ticks) step(s, tapes.map((log, i) => {
    const news = [];
    while (at[i] < log.length && log[at[i]][0] <= s.tick) {
      const [, letter, x, y] = log[at[i]++];
      if (letter === "w") continue;
      news.push({ down: letter === "d" || letter === "m", x, y });
    }
    return news;
  }));
  return s;
}
