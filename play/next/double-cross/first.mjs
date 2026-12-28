// What the first match of Double Cross has to teach: a loop is closed by crossing your own trail,
// and the fish inside it are yours. Then the other half: who swims through a long line cuts it, and
// its fish are free. ../../kit/lesson.mjs shows it.
import { Math } from "../../kit/maths.mjs";
import { H, W, TAU, clamp } from "../../kit/run.mjs";
import { rests } from "../../kit/lesson.mjs";
import { SNAP as N, start, step } from "./rules.mjs";
import { breaks, ring } from "./wake.mjs";

// The same sea with red asleep in it, a clock that waits, and schools that hardly drift, so that they are
// still there when a careful loop comes round. uses: what has worked already. After the loop comes the cut.
export function practice(seed, options, uses = 0) {
  const s = start(seed, { ...options, snap: true, cpu: false }); for (const f of s.fish) { f.vx *= .3; f.vy *= .3; }
  if (uses) { stage(s, 1); s.cut = true; } return s;
}

// Somebody (who) has nearly closed a big loop around a school, and the other one waits outside, in front of the piece
// that can break. Both ways to be there come up in every match. Here it is at once.
const WIDE = 66, BEFORE = 90, LOW = 204; // The words stand above it.
function stage(s, who, far = 78) {
  let best = null, value = -Infinity;
  for (const f of s.fish) for (let i = 0; i < 16; i++) for (const turn of [-1, 1]) {
    const c = { x: clamp(f.x, N.left + WIDE + 4, N.right - WIDE - 4), y: clamp(f.y, LOW + WIDE, N.bottom - WIDE - 90) }, a = i * TAU / 16, x = c.x + (WIDE + far) * Math.cos(a), y = c.y + (WIDE + far) * Math.sin(a);
    const from = a - turn * HALF, tail = { x: c.x + WIDE * Math.cos(from) + turn * BEFORE * Math.sin(from), y: c.y + WIDE * Math.sin(from) - turn * BEFORE * Math.cos(from) };
    const out = [[x, y, 80], [tail.x, tail.y, 40]].reduce((n, [x, y, rim]) => n + Math.max(0, rim - x, x - W + rim, N.top + rim - y, y - N.bottom + rim + 20), 0), v = 10 * s.fish.filter(q => Math.hypot(q.x - c.x, q.y - c.y) < WIDE - 14).length - 5 * out;
    if (v > value) { value = v; best = { c, a, x, y, from, tail, turn }; }
  }
  const { c, a, x, y, from, tail, turn } = best, way = []; let d = 0;
  const lay = (n, points, angle) => { d = 0; n.wake = points.map((p, i) => ({ ...p, d: d += i ? Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) : 0 })); const end = n.wake.at(-1); Object.assign(n, { x: end.x, y: end.y, tx: end.x, ty: end.y, angle, speed: 0 }); };
  for (let i = 0; i < 15; i++) way.push({ x: tail.x + (c.x + WIDE * Math.cos(from) - tail.x) * i / 15, y: tail.y + (c.y + WIDE * Math.sin(from) - tail.y) * i / 15 });
  for (let i = 0; i <= 60; i++) { const b = from + turn * ROUND * i / 60; way.push({ x: c.x + WIDE * Math.cos(b), y: c.y + WIDE * Math.sin(b) }); }
  const end = from + turn * ROUND, other = s.needles[1 - who]; lay(s.needles[who], way, end + turn * TAU / 4);
  lay(other, [{ x: x + 46 * Math.cos(a), y: y + 46 * Math.sin(a) }, { x: x + 22 * Math.cos(a), y: y + 22 * Math.sin(a) }, { x, y }], a + Math.PI);
  return { c, end, turn };
}
const HALF = TAU * .48, ROUND = TAU * .81;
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

// The outline of a swimmer, whose place is the tip of its bill: bill, both fins and the tail.
export const body = n => [[0, 0], [-19, 11], [-19, -11], [-37, 0], [-45, 7], [-45, -7]].map(([u, v]) => ({ x: n.x + u * Math.cos(n.angle) - v * Math.sin(n.angle), y: n.y + u * Math.sin(n.angle) + v * Math.cos(n.angle) }));
// Where "You" stands: centred over the swimmer, with a gap of half its height. No other fish may be nearer to the word, and no line may cross
// it, or it goes beside the swimmer or below it. Below is last, for there the hand comes. No place at all: null, and no word, for it would name another.
export function tag(s, wide, high) {
  const mine = body(s.needles[0]), xs = mine.map(p => p.x), ys = mine.map(p => p.y), left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), low = Math.max(...ys), x = (left + right) / 2, y = (top + low) / 2, w = wide / 2, h = high / 2;
  const others = [...s.fish, ...body(s.needles[1])], lines = s.needles.flatMap(n => n.wake);
  for (const spot of [{ x, y: top - GAP - h }, { x: left - GAP - w, y }, { x: right + GAP + w, y }, { x, y: low + GAP + h }]) {
    const far = p => Math.hypot(Math.max(0, Math.abs(p.x - spot.x) - w), Math.max(0, Math.abs(p.y - spot.y) - h)), near = all => Math.min(...all.map(far));
    if (near(others) > near(mine) + FIN && near(lines) > 3 && spot.x - w > N.left && spot.x + w < N.right && spot.y - h > N.top && spot.y + h < N.bottom) return spot;
  }
  return null;
}
const GAP = 11, FIN = 6; // Half the height of the swimmer, and half the length of a little fish.

export const say = s => s.cut ? "Cut Red's glowing line!" : ready(s) ? "Cross your trail!" : "Loop the fish!";
// The loop that the match opens with, three quarters round its fish, and nobody has swum yet.
const ready = s => !s.score[0] && s.needles[0].wake.at(-1).d < 420;

// Where the hand goes, from the fish itself: right through the trail in the opening, and else around the
// nearest school and out across the line that led there. The ring closes under the finger, then the finger leaves
// the glass, and then the fish leave the ring, so that nobody waits for them with the finger down.
export function path(s) {
  const n = s.needles[0]; if (s.cut) return through(s); if (ready(s)) return [{ x: n.x, y: n.y, down: true, ms: 0 }, { x: n.x, y: n.y, down: true, ms: 300 }, { x: n.x + 52, y: n.y + 4, down: true, ms: 600 }, { x: n.x + 52, y: n.y + 4, down: false, end: true, ms: 120 }];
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

// Straight through the other's line, where it can break, and out on the other side.
function through(s) {
  const n = s.needles[0], w = s.needles[1].wake, all = w.filter(p => breaks(w, p.d, N)); if (!all.length) return null;
  const mid = (all[0].d + all.at(-1).d) / 2, near = p => Math.hypot(p.x - n.x, p.y - n.y) + .5 * Math.abs(p.d - mid), p = all.reduce((a, b) => near(b) < near(a) ? b : a), far = Math.max(1, Math.hypot(p.x - n.x, p.y - n.y));
  const to = { x: clamp(p.x + (p.x - n.x) * 34 / far, N.left + 3, N.right - 3), y: clamp(p.y + (p.y - n.y) * 34 / far, N.top + 3, N.bottom - 3) };
  return [{ x: n.x, y: n.y, down: true, ms: 0 }, { x: n.x, y: n.y, down: true, ms: 300 }, { ...to, down: true, ms: 600 }, { ...to, down: false, end: true, ms: 120 }];
}

export function judge(s, how) {
  if (s.cut) {
    const e = s.events.find(e => e.kind === "snap" && !e.by), n = s.needles[0]; if (e) return { yes: "Cut! Fish are free!", x: e.x, y: e.y, shape: e.dead };
    return how.up >= 75 && how.far > 30 && !s.line?.way.length ? { no: "Cut where it glows!", x: n.x, y: n.y } : null;
  }
  const e = s.events.find(e => e.kind === "loop" && !e.side), n = s.needles[0];
  if (e?.catch.length) return { yes: "Looped " + e.catch.length + "! +" + e.catch.length, x: e.x, y: e.y, shape: e.polygon.concat(e.polygon[0]), next: true, again: 1500 };
  // A little curl in the open sea is no try.
  if (e) { const xs = e.polygon.map(p => p.x), ys = e.polygon.map(p => p.y), wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), near = Math.min(...s.fish.map(f => Math.hypot(f.x - e.x, f.y - e.y))); if (wide < 26 || wide < 60 && near > 45) return null; }
  if (e) return { no: "Fish go inside!", x: e.x, y: e.y };
  return how.up >= 75 && how.far > 30 && !s.line?.way.length ? { no: "Cross your trail!", x: n.x, y: n.y } : null;
}

// What the rival does with the same move: it looks at the line of somebody who has nearly closed a loop, and cuts it.
export const threat = {
  copy(from) {
    const s = structuredClone(from), { c, end, turn } = stage(s, 0, 52), w = s.needles[0].wake, me = s.needles[1], at = w.filter(p => breaks(w, p.d, N)).reduce((a, b) => Math.hypot(b.x - me.x, b.y - me.y) < Math.hypot(a.x - me.x, a.y - me.y) ? b : a);
    s.shy = false; s.fish = s.fish.map(f => ({ ...f, vx: f.vx * .3, vy: f.vy * .3 })); s.cpu.hand.down = true; me.finger.down = true; Object.assign(me.finger, { x: s.cpu.hand.x, y: s.cpu.hand.y });
    Object.assign(s.cpu, { plan: "look", eye: { x: at.x, y: at.y, since: s.tick } }); s.goes = { c, end, turn, x: 0, y: 0 }; return s;
  },
  // The player's own swimmer goes on closing it, slowly.
  step(s) {
    const n = s.needles[0], q = s.goes, old = n.finger; q.end += q.turn * 26 / WIDE / 120; const x = q.c.x + WIDE * Math.cos(q.end), y = q.c.y + WIDE * Math.sin(q.end);
    return step(s, [{ down: true, x: old.x + (x - n.tx) / N.gain, y: old.y + (y - n.ty) / N.gain }]);
  },
  happens: s => s.events.some(e => e.kind === "snap" && e.by), lead: 236, after: 100,
  say: s => s.needles[0].still || s.needles[0].wake[0].d ? "Red cut your line!" : "Red cuts too!", goes: s => s.needles[1],
};

// What the next matches teach, one in each.
const mine = s => s.events.find(e => e.kind === "loop" && !e.side), cuts = s => s.cpu?.plan === "look" || s.cpu?.plan === "cut";
// Red has a loop that is nearly closed, and its line can be cut close by.
function chance(s) {
  if (s.over || s.tick % 12 || !s.needles) return false; const it = ring(s, 1, .34), n = s.needles[0], w = s.needles[1].wake;
  return !!it && w.some((p, j) => j > it.j && breaks(w, p.d, N) && Math.hypot(p.x - n.x, p.y - n.y) < 150);
}
// Red looks at the player's own ring, or is on its way to cut it, and that is nearly closed.
function hunted(s) {
  const eye = !s.over && cuts(s) && s.cpu.eye, it = eye && ring(s, 0, .34);
  return !!it && it.polygon.some(p => Math.hypot(p.x - eye.x, p.y - eye.y) < 20);
}
export const ideas = [
  { id: "cut", text: "Cut Red's glowing line!", when: chance, did: s => s.events.some(e => e.kind === "snap" && !e.by) },
  { id: "close", text: "Close it fast!", when: s => s.cpu?.plan === "look" && hunted(s), holds: hunted, did: s => cuts(s) && mine(s)?.catch.length > 0 },
  { id: "more", text: "Loop two schools!", when: s => !s.over && s.score[0] >= 6 && mine(s)?.catch.length > 0 && mine(s).catch.length < 6, did: s => mine(s)?.catch.length > 6 },
];
