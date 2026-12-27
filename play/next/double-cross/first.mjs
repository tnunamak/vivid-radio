// What the first match of Double Cross has to teach: a loop is closed by crossing your own trail,
// and the fish inside it are yours. ../../kit/lesson.mjs shows it.
import { Math } from "../../kit/maths.mjs";
import { H, W, TAU, clamp } from "../../kit/run.mjs";
import { rests } from "../../kit/lesson.mjs";
import { N, start, step } from "./rules.mjs";

// The same sea with red asleep in it, a clock that waits, and schools that hardly drift, so that they are
// still there when a careful loop comes round.
export function practice(seed, options) { const s = start(seed, { ...options, cpu: false }); for (const f of s.fish) { f.vx *= .3; f.vy *= .3; } return s; }
export function wait(s) { s.tick = 0; s.t = 0; }

// In a match the fish swims further than the finger does, so a loop that is drawn with care comes out
// wide, misses the fish and is longer than the trail. Here it swims exactly where the finger went, at its
// own pace, however slowly somebody draws, and it finishes the line after the finger is gone. It waits until the
// finger pulls, or it would swim after every tremble and tie its own trail in knots.
export function follow(s, rows) {
  const n = s.needles[0], q = s.line ??= { way: [], from: null, at: null };
  for (const { down, x, y } of rows) {
    if (!down) { q.from = q.at = null; continue; }
    q.at ??= { x, y }; if (!q.from && rests(q.at, x, y)) continue;
    if (!q.from) { q.way = []; q.from = { x: n.x - q.at.x, y: n.y - q.at.y }; }
    const p = { x: clamp(x + q.from.x, N.left, N.right), y: clamp(y + q.from.y, N.top, N.bottom) }, last = q.way.at(-1) ?? n;
    for (let k = Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / NEAR), i = 1; i <= k; i++) q.way.push({ x: last.x + (p.x - last.x) * i / k, y: last.y + (p.y - last.y) * i / k });
  }
  while (q.way.length > 1 && Math.hypot(q.way[0].x - n.x, q.way[0].y - n.y) < AHEAD) q.way.shift();
  const to = q.way[0], old = n.finger; if (to && !q.from && q.way.length === 1 && Math.hypot(to.x - n.x, to.y - n.y) < 2) q.way = [];
  if (!q.way.length) return old.down && !q.from ? [{ ...old, down: false }] : [];
  // The rules move the fish's aim by so much of what the finger moves.
  const go = { down: true, x: old.x + (to.x - n.tx) / N.gain, y: old.y + (to.y - n.ty) / N.gain }; return old.down ? [go] : [{ ...old, down: true }, go];
}
const AHEAD = 17, NEAR = 5;
export const you = s => s.needles[0], rival = s => s.needles[1];

export const say = s => ready(s) ? "Cross your trail!" : "Loop the fish!";
// The loop that the match opens with, three quarters round its fish, and nobody has swum yet.
const ready = s => !s.score[0] && s.needles[0].wake.at(-1).d < 420;

// Where the hand goes, from the fish itself: right through the trail in the opening, and else around the
// nearest school and out across the line that led there.
export function path(s) {
  const n = s.needles[0]; if (ready(s)) return [{ x: n.x, y: n.y, down: true, ms: 0 }, { x: n.x, y: n.y, down: true, ms: 380 }, { x: n.x + 78, y: n.y + 6, down: true, ms: 750 }, { x: n.x + 78, y: n.y + 6, down: false, end: true, ms: 120 }];
  let best = null, value = -Infinity;
  for (const f of s.fish) {
    const near = s.fish.filter(q => Math.hypot(q.x - f.x, q.y - f.y) < 34), x = near.reduce((a, q) => a + q.x, 0) / near.length, y = near.reduce((a, q) => a + q.y, 0) / near.length, far = Math.hypot(x - n.x, y - n.y);
    const v = near.length * 30 - far - 200 * (x < 72 || x > W - 72 || y < N.top + 62 || y > H - 122) - 90 * (far < 62); if (v > value) { value = v; best = { x, y, far }; }
  }
  if (!best) return null;
  const { x, y } = best, a = Math.atan2(n.y - y, n.x - x), turn = a > 0 === n.x > x ? 1 : -1, way = [{ x: n.x, y: n.y, down: true, ms: 0 }, { x: n.x, y: n.y, down: true, ms: 300 }], put = (x, y, ms) => way.push({ x: clamp(x, N.left + 3, N.right - 3), y: clamp(y, N.top + 3, N.bottom - 3), down: true, even: true, ms });
  put(x + 44 * Math.cos(a), y + 44 * Math.sin(a), 4.3 * Math.max(20, best.far - 44));
  // Once round, and then out across the line that began it.
  for (let i = 1; i <= 28; i++) { const b = a + turn * TAU * 1.1 * i / 28, far = 44 + 24 * Math.max(0, i - 25) / 3; put(x + far * Math.cos(b), y + far * Math.sin(b), 41); }
  way.push({ ...way.at(-1), down: false, ms: 120 }); return way;
}

export function judge(s, how) {
  const e = s.events.find(e => e.kind === "loop" && !e.side), n = s.needles[0];
  if (e?.catch.length) return { yes: "Looped " + e.catch.length + "! +" + e.catch.length, x: e.x, y: e.y, shape: e.polygon.concat(e.polygon[0]) };
  // A little curl in the open sea is no try.
  if (e) { const xs = e.polygon.map(p => p.x), ys = e.polygon.map(p => p.y), wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), near = Math.min(...s.fish.map(f => Math.hypot(f.x - e.x, f.y - e.y))); if (wide < 26 || wide < 60 && near > 45) return null; }
  if (e) return { no: "Fish go inside!", x: e.x, y: e.y };
  return how.up >= 75 && how.far > 30 && !s.line?.way.length ? { no: "Cross your trail!", x: n.x, y: n.y } : null;
}

// What the rival does with the same move: from the opening on, while nobody swims against it.
export const threat = {
  copy: from => structuredClone(from), step: s => step(s, [[]]), happens: s => s.score[1] > 0, lead: 210, after: 110, part: 20,
  say: s => s.score[1] ? "Red +" + s.score[1] : "Red loops fish too!", goes: s => s.needles[1],
};

// What the next matches teach, one in each.
const mine = s => s.events.find(e => e.kind === "loop" && !e.side), knot = s => !s.over && s.events.some(e => e.kind === "pin");
export const ideas = [
  { id: "share", text: "Cross red again!", when: knot, did: s => !!mine(s)?.pearl && mine(s).catch.length > 0 },
  { id: "more", text: "Loop two schools!", when: s => !s.over && s.score[0] >= 6 && mine(s)?.catch.length > 0 && mine(s).catch.length < 6, did: s => mine(s)?.catch.length > 6 },
  { id: "first", text: "Cross before red!", when: knot },
];
