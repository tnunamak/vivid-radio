// What the first match of Double Cross has to teach: a loop is closed by crossing your own trail,
// and the fish inside it are yours. ../../kit/lesson.mjs shows it.
import { Math } from "../../kit/maths.mjs";
import { H, W, TAU, clamp } from "../../kit/run.mjs";
import { N, start } from "./rules.mjs";

// The same sea with orange asleep in it, and a clock that waits.
export const practice = (seed, options) => start(seed, { ...options, cpu: false });
export function wait(s) { s.tick = 0; s.t = 0; }

export const say = s => ready(s) ? "Close the loop!" : "Loop the fish!";
// The loop that the match opens with, three quarters round its fish, and nobody has swum yet.
const ready = s => !s.score[0] && s.needles[0].wake.at(-1).d < 420;

// Where the hand goes: right through the trail in the opening, and else around the nearest fish and
// out across the trail that led there. The fish swims further than the finger does, so the same round
// drawn slowly comes out wide. At this pace it closes.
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
  for (let i = 1; i <= 28; i++) { const b = a + turn * TAU * 1.08 * i / 28; put(x + (44 + 17 * i / 28) * Math.cos(b), y + (44 + 17 * i / 28) * Math.sin(b), 41); }
  way.push({ ...way.at(-1), down: false, ms: 120 }); return way;
}

export function judge(s, how) {
  const e = s.events.find(e => e.kind === "loop" && !e.side), n = s.needles[0];
  if (e?.catch.length) return { yes: "Looped " + e.catch.length + "! +" + e.catch.length, x: e.x, y: e.y, shape: e.polygon.concat(e.polygon[0]) };
  if (e) return { no: "Fish go inside!", x: e.x, y: e.y };
  return how.up === 75 && how.far > 30 ? { no: "Cross your trail!", x: n.x, y: n.y } : null;
}

// What the next matches teach, one in each.
const mine = s => s.events.find(e => e.kind === "loop" && !e.side), knot = s => !s.over && s.events.some(e => e.kind === "pin");
export const ideas = [
  { id: "share", text: "Cross orange again!", when: knot, did: s => !!mine(s)?.pearl && mine(s).catch.length > 0 },
  { id: "more", text: "Loop two schools!", when: s => !s.over && s.score[0] >= 6 && mine(s)?.catch.length > 0 && mine(s).catch.length < 6, did: s => mine(s)?.catch.length > 6 },
  { id: "first", text: "Cross before orange!", when: knot },
];
