import test from "node:test";
import assert from "node:assert/strict";
import { STEP, dist, random, tenth } from "../../kit/run.mjs";
import { pack } from "../../kit/tape.mjs";
import { EVENINGS, LAST, LEVELS, N, SNAP, start, step, run, view } from "./rules.mjs";
import { mark } from "../../kit/session.mjs";
import { GAMES } from "../games.mjs";
import { MOST, RED, STATIONS, station, strength } from "./red.mjs";
import { claims, resolve, inside, offer } from "./wake.mjs";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + " != " + b);
const length = w => w.at(-1).d - w[0].d;
const kinds = s => s.events.map(e => e.kind);

function wake(points) {
  let d = 0;
  return points.map(([x, y], i) => {
    if (i) d += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    return { x, y, d };
  });
}

// Coordinates up through the last point of this step. A resting line
// has no sweep. This lets us put two crossings a fraction of a pixel apart.
function board(a, b, fish = [], pearl = null, spendBoth = N.spendBoth) {
  const needles = [a, b].map(points => ({ wake: wake(points) }));
  return { needles, score: [0, 0], events: [], fish: fish.map(([x, y]) => ({ x, y })), pearl, spendBoth };
}
function sweep(s, active = [0], limit = N.length) {
  resolve(s, s.needles.map(({ wake: w }, i) => active.includes(i) ? dist(w.at(-2), w.at(-1)) : 0), limit);
  return s;
}

test("a short swipe between frames closes the opening, a touch never jumps", () => {
  const s = start(7, { cpu: false }), x = s.needles[0].x;
  assert.equal(s.fish.length, 41);
  step(s, { down: true, x: 7, y: 600 });
  near(s.needles[0].x, x);
  step(s, { down: false, x: 55, y: 600 });
  for (let i = 0; i < 40; i++) step(s);
  assert.deepEqual(s.score, [4, 0]);
  assert.ok(s.needles[0].x - x <= N.lead);
  const swipe = run(7, { cpu: false }, [[[0, "d", 7, 600], [0, "u", 55, 600]]], 40);
  assert.deepEqual(swipe.score, s.score);
  const stopped = structuredClone(s.needles[0].wake);
  step(s, { down: true, x: 330, y: 230 });
  assert.deepEqual(s.needles[0].wake, stopped);
});

test("the cap, parked wake and travel budget apply to both hands", () => {
  const s = start(4, { cpu: false });
  for (let t = 0; t < 500; t++) {
    const before = s.needles.map(n => ({ x: n.x, y: n.y }));
    const finger = { down: true, x: 160 + 110 * Math.cos(t / 85), y: 400 + 150 * Math.sin(t / 85) };
    step(s, [finger, finger]);
    for (const [i, n] of s.needles.entries()) {
      assert.ok(dist(n, before[i]) <= N.speed * STEP + 1e-8);
      assert.ok(Math.hypot(n.tx - n.x, n.ty - n.y) <= N.lead);
      assert.ok(length(n.wake) <= N.length + 1e-8);
    }
  }
  const w = sweep(board([[0, 0], [559, 0], [561, 0]], [[0, 90]])).needles[0].wake;
  near(w[0].x, 1);
  near(length(w), N.length);
});

test("a center on any edge is outside the patch", () => {
  const rect = wake([[0, 0], [10, 0], [10, 10], [0, 10]]);
  for (const [x, y] of [[0, 5], [10, 5], [5, 0], [5, 10], [0, 0]]) {
    assert.equal(inside({ x, y }, rect), false);
  }
  assert.ok(inside({ x: 5, y: .001 }, rect));
});

test("the bill must pass through, including a vertex, not just brush or turn", () => {
  const edge = [[0, 0], [10, 0], [20, 0]];
  for (const stroke of [
    [[10, -1], [10, 0]], [[10, -2], [10, 0], [9, -1]],
    [[7, 0], [9, 0]], [[9, 0], [10, 0], [10, 2]], [[0, -1], [0, 1]],
  ]) assert.equal(sweep(board(stroke, edge)).pearl, null);
  for (const stroke of [[[10, -1], [10, 1]], [[10, -1], [10, 0], [10, 1]]]) {
    assert.deepEqual(kinds(sweep(board(stroke, edge))), ["pin"]);
  }
  assert.equal(sweep(board([[9, 0], [11, 0]], [[9, 1], [10, 0], [11, 1]])).pearl, null);
});

test("the closer scores on either side, even borrowing backwards from the pearl", () => {
  const line = [[10, -5], [10, 20], [30, 20], [30, 1], [30, -1]];
  for (const side of [0, 1]) for (const reverse of [false, true]) {
    const edge = reverse ? [[40, 0], [0, 0]] : [[0, 0], [40, 0]];
    const pair = [line, edge], marks = [5, reverse ? 30 : 10];
    if (side) { pair.reverse(); marks.reverse(); }
    const s = sweep(board(...pair, [[20, 10], [4, 10], [31, 10]], { x: 10, y: 0, marks }), [side]);
    assert.deepEqual(s.score, side ? [0, 1] : [1, 0]);
    assert.equal(s.pearl, null);
    assert.equal(s.events[0].side, side);
    assert.deepEqual(s.events[0].catch, [{ x: 20, y: 10 }]);
    near(length(s.needles[side].wake), 1);
    near(length(s.needles[1 - side].wake), 40);
  }
});

test("a private catch spends one line and releases the pearl", () => {
  const s = sweep(board([[0, 0], [20, 0], [20, 20], [10, 20], [10, 1], [10, -1]],
    [[5, -5], [5, 5]], [[12, 6]], { x: 5, y: 0, marks: [5, 5] }));
  assert.deepEqual(kinds(s), ["drop", "loop"]);
  assert.equal(s.pearl, null);
  assert.deepEqual(s.score, [1, 0]);
  near(length(s.needles[1].wake), 10);
});

test("two cuts in a single tick go in travel order, even on an empty catch", () => {
  for (const spendBoth of [false, true]) {
    const s = sweep(board([[-1, 0], [1, 0]], [[.5, -1], [.5, 5], [-.5, 5], [-.5, -1]], [], null, spendBoth));
    assert.deepEqual(kinds(s), ["pin", "loop"]);
    near(s.events[0].x, -.5);
    near(s.events[1].x, .5);
    assert.equal(s.events[1].catch.length, 0);
    near(length(s.needles[0].wake), .5);
    near(length(s.needles[1].wake), spendBoth ? 0 : 13);
  }
});

test("fraying before the cut makes a new pearl, fraying after cannot undo a catch", () => {
  for (const before of [true, false]) {
    const s = board([[0, -1], [0, 10], [10, 10], [10, 1], [10, -1]], [[-1, 0], [11, 0]],
      [[5, 5]], { x: 0, y: 0, marks: [1, 1] });
    sweep(s, [0], before ? 29.5 : 30.5);
    assert.deepEqual(kinds(s), before ? ["drop", "pin"] : ["loop"]);
    assert.equal(s.score[0], before ? 0 : 1);
    if (before) near(s.pearl.x, 10);
  }
});

test("each line can shed a pearl, parking preserves it", () => {
  for (const side of [0, 1]) {
    const s = board([[-1, 0], [19, 0], [21, 0]], [[0, -1], [0, 19], [0, 21]], [], { x: 0, y: 0, marks: [1, 1] });
    s.needles[1 - side].wake.pop();
    sweep(s, [side], 20);
    assert.deepEqual(kinds(s), ["drop"]);
    assert.equal(s.pearl, null);
  }
});

test("both bills crossing fresh water in one step credit only the later one", () => {
  for (const late of [0, 1]) {
    const paths = [[[0, -1], [0, 10], [10, 10], [10, 1.5], [10, -.5]], [[-1, 0], [9.5, 0], [11.5, 0]]];
    if (late) paths.reverse();
    const s = sweep(board(...paths, [[5, 5]], { x: 0, y: 0, marks: [1, 1] }), [0, 1]);
    assert.equal(s.score[late], 1);
    assert.equal(s.events[0].side, late);
  }
});

test("simultaneous shared closers wash out, independent private closers both score", () => {
  const tied = sweep(board([[0, -1], [0, 10], [10, 10], [10, 1], [10, -1]],
    [[-1, 0], [9, 0], [11, 0]], [[5, 5]], { x: 0, y: 0, marks: [1, 1] }), [0, 1]);
  assert.equal(tied.pearl, null);
  assert.deepEqual(tied.score, [0, 0]);
  assert.equal(tied.fish.length, 1);
  const curl = x => [[x, 0], [x + 20, 0], [x + 20, 10], [x + 10, 1], [x + 10, -1]];
  const both = sweep(board(curl(0), curl(50), [[17, 3], [67, 3]]), [0, 1]);
  assert.deepEqual(both.score, [1, 1]);
});

test("two simultaneous first contacts never choose a pearl by side order", () => {
  const a = [[0, -3], [0, 5], [10, 5], [10, 1], [10, -1]], b = [[12, 0], [1, 0], [-1, 0]];
  for (const pair of [[a, b], [b, a]]) {
    const s = sweep(board(...pair, [[5, 2]]), [0, 1]);
    assert.equal(s.pearl, null);
    assert.equal(s.fish.length, 1);
    assert.deepEqual(s.score, [0, 0]);
  }
});

test("the moving hint traces the actual enclosed fish and never suggests an expired pearl", () => {
  const s = board([[0, -1], [0, 80], [60, 80], [60, 40]], [[-10, 0], [80, 0]],
    [[30, 20], [33, 30], [150, 6]], { x: 0, y: 0, marks: [1, 10] });
  const h = offer(s, 0, N);
  assert.equal(h.count, 2);
  assert.equal(offer(s, 0, { ...N, length: 190 }), null);
  const w = s.needles[0].wake;
  w.push({ ...h.end, d: w.at(-1).d + dist(w.at(-1), h.end) });
  sweep(s);
  assert.equal(s.score[0], 2);
  assert.ok(s.events[0].catch.every(f => inside(f, h.polygon)));
});

test("the rival sees no fingers, aim or future and can be replayed as a second hand", () => {
  const s = start(7), twin = start(7, { cpu: false }), snap = view(s);
  assert.ok(!("tx" in snap.needles[0]) && !("finger" in snap.needles[0]));
  for (let i = 0; i < 480; i++) {
    const hand = { down: true, x: 140 + Math.min(i, 25), y: 550 - Math.max(0, Math.min(i - 70, 90)) };
    step(s, hand);
    if (i < N.delay) near(s.needles[1].x, N.copper[0]);
    step(twin, [hand, s.needles[1].finger]);
  }
  assert.deepEqual(snap, view(start(7)));
  assert.ok(s.score[1] > 0);
  assert.deepEqual(view(twin), view(s));
});

test("real strokes replay from packed logs, including a retouch and a steal", () => {
  const log = [], s = start(7), parked = start(7);
  const stops = [[0, 160, 600], [25, 181, 600], [55, 199, 600], [135, 199, 526], [200, 155, 526],
    [250, 150, 560], [325, 153, 600], [401, 221, 597], [462, 232, 536]];
  let stolen = 0, pinned = Infinity, turned = Infinity;
  for (let t = 0; t < 600; t++) {
    const i = stops.findIndex(([end]) => end >= t);
    if (i >= 0) {
      const [end, x, y] = stops[i], [from, a, b] = stops[Math.max(0, i - 1)];
      const f = (t - from) / (end - from || 1);
      log.push([t, t ? "m" : "d", a + (x - a) * f, b + (y - b) * f]);
    } else if (t === 463 || t === 520) log.push([t, t === 463 ? "u" : "d", 232, 536]);
    const [tick, letter, x, y] = log.at(-1);
    const hand = tick === t ? { down: letter !== "u", x, y } : null;
    step(s, hand);
    // Without the offer, Copper continues the wide turn. With it,
    // the finger eventually turns inside and takes the shorter cut.
    step(parked, t < 55 ? hand : null);
    if (s.pearl) pinned = Math.min(t, pinned);
    if (dist(s.needles[1], parked.needles[1]) > 1) turned = Math.min(t, turned);
    for (const e of s.events) if (e.pearl) stolen += e.catch.length;
  }
  assert.ok(turned >= pinned + N.delay && turned < 300);
  assert.equal(stolen, 4);
  assert.deepEqual(s.score, [5, 4]);
  const packed = pack(log.map(([t, l, x, y]) => [t, l, tenth(x), tenth(y)]));
  // Same stroke, but the erasing variant takes away the answering loop.
  assert.deepEqual(run(7, { spendBoth: true }, [packed], s.tick).score, [4, 4]);
  assert.deepEqual(run(7, {}, [packed], s.tick), s);
  assert.deepEqual(run(7, {}, [log]), run(7, {}, [packed]));
});

test("idle, two live fingers and solo matches all end at the goal or horn", () => {
  const stopped = run(5, { cpu: false }, [[], []]);
  assert.equal(stopped.t, N.seconds);
  assert.equal(stopped.winner, null);
  for (const seed of [1, 7, 19, 37]) {
    const s = run(seed, {}, [[]]);
    assert.ok(s.over && s.t <= N.seconds);
    assert.ok(s.t === N.seconds || Math.max(...s.score) >= N.goal);
    assert.equal(s.fish.length + s.score[0] + s.score[1], 41);
    const final = structuredClone(s);
    step(s, { down: true, x: 40, y: 70 });
    assert.deepEqual(s, final);
  }
  const log = [[0, "d", 110, 450], [8, "m", 170, 450]];
  const duel = run(4, { cpu: false }, [log, log]);
  assert.equal(duel.t, N.seconds);
  assert.equal(duel.winner, 0);
});

// The game as it is played now: only a closed ring scores, and who swims through a long line breaks it.
const swum = (points, angle = 0) => { let d = 0; const wake = points.map(([x, y], i) => { if (i) d += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]); return { x, y, d }; }), end = wake.at(-1); return { x: end.x, y: end.y, tx: end.x, ty: end.y, angle, speed: 0, still: 0, wake, finger: { down: true, x: 200, y: 400 } }; };
// Red lies stretched out and still. The first swimmer goes straight down through it, so far from where Red began.
function through(at, snap = true) {
  const s = start(1, { cpu: false, snap }); s.needles = [swum([[at, 380], [at, 390]]), swum([[20, 400], [380, 400]])];
  const events = []; for (let i = 1; i <= 40; i++) { step(s, [{ down: true, x: 200, y: 400 + i }, null]); events.push(...s.events); } return { s, events };
}
test("swimming through a long line breaks it there, costs its owner what was behind and scores nothing", () => {
  const { s, events } = through(290), e = events.find(e => e.kind === "snap");
  assert.equal(events.filter(e => e.kind === "snap").length, 1); assert.equal(e.side, 1); assert.equal(e.by, 0);
  assert.ok(Math.abs(e.x - 290) < .01 && Math.abs(e.y - 400) < .01); assert.ok(Math.abs(s.needles[1].wake[0].x - 290) < .01);
  assert.ok(Math.abs(e.dead[0].x - 20) < .01 && Math.abs(e.dead.at(-1).x - 290) < .01);
  assert.ok(s.needles[0].wake[0].y < 381, "the cutter keeps its own line"); assert.deepEqual(s.score, [0, 0]); assert.equal(s.pearl, null); assert.equal(s.broke, true);
});
test("a short piece and the fresh piece behind the swimmer hold", () => {
  for (const at of [20 + SNAP.long - 5, 380 - SNAP.fresh + 5]) { const { s, events } = through(at); assert.equal(events.filter(e => e.kind === "snap").length, 0, "at " + at); assert.equal(s.needles[1].wake[0].x, 20); }
});
test("what lies fresh behind a swimmer is measured at the moment of the crossing, not at the end of the step", () => {
  // Red swims 1.4 on in this step. The place of the crossing is 80 behind Red only when 1.3 of them are done.
  for (const [t, broke] of [[.1 / 1.4, 0], [1.2 / 1.4, 0], [1.35 / 1.4, 1]]) {
    const at = SNAP.long + .8, from = at + SNAP.fresh - 1.3, red = [[0, 400], [from, 400], [from + 1.4, 400]], me = [[at, 300], [at, 400 - 1.4 * t], [at, 400 + 1.4 * (1 - t)]];
    const s = start(1, { cpu: false, snap: true }); s.needles = [swum(me), swum(red)]; s.events = []; resolve(s, [1.4, 1.4], SNAP.length, SNAP);
    assert.equal(s.events.filter(e => e.kind === "snap").length, broke, "at " + t);
  }
});
test("every crossing of the other's line has an answer: it breaks, or it says that it held", () => {
  for (const [at, breaks] of [[290, 1], [20 + SNAP.long - 5, 0], [380 - SNAP.fresh + 5, 0]]) { const { events } = through(at), seen = events.filter(e => e.kind === "snap" || e.kind === "hold"); assert.equal(seen.length, 1, "at " + at); const [e] = seen; assert.equal(e.kind, breaks ? "snap" : "hold"); assert.ok(e.by === 0 && e.side === 1 && Math.abs(e.x - at) < .01 && Math.abs(e.y - 400) < .01); }
  assert.ok(!through(20 + SNAP.long - 5, false).events.some(e => e.kind === "hold"), "an earlier recording would replay otherwise");
});
test("a ring that closes tells of the piece before it, which goes as well", () => {
  for (const snap of [true, false]) { const s = start(1, { cpu: false, snap }); s.needles = [swum([[100, 300], [200, 300], [260, 300], [260, 360], [200, 360], [200, 301]]), swum([[20, 700], [30, 700]])]; const events = []; for (let i = 1; i <= 12 && !events.length; i++) { step(s, [{ down: true, x: 200, y: 400 - i }, null]); events.push(...s.events.filter(e => e.kind === "loop")); }
    assert.equal(events.length, 1); const [e] = events; if (!snap) { assert.ok(!("rest" in e)); continue; } assert.ok(Math.abs(e.rest[0].x - 100) < .01 && Math.abs(e.rest.at(-1).x - e.x) < .01); assert.ok(Math.abs(e.paths[0][0].x - e.x) < .01); }
});
test("ten seconds before the end one more school comes up, as far from the one as from the other", () => {
  let far = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = start(seed, { snap: true, cpu: false }), r = random(seed); for (const n of s.needles) Object.assign(n, swum([[r.in(20, 380), r.in(110, 690)], [r.in(20, 380), r.in(110, 690)]])); s.tick = Math.round((SNAP.seconds - SNAP.late) / STEP) - 2; const was = s.fish.length;
    step(s); assert.equal(s.fish.length, was); step(s); assert.equal(s.fish.length, was + SNAP.big); const e = s.events.find(e => e.kind === "rise"), [a, b] = s.needles.map(n => dist(n, e)); assert.ok(e && Math.min(a, b) > 90, "somebody is there already"); far = Math.max(far, Math.abs(a - b));
    assert.equal(new Set(s.fish.map(f => f.id)).size, s.fish.length); for (const f of s.fish.slice(-SNAP.big)) assert.ok(dist(f, e) < 25 && f.x > 40 && f.x < 360 && f.y > SNAP.top && f.y < SNAP.bottom); step(s); assert.equal(s.fish.length, was + SNAP.big);
  }
  assert.ok(far < 45, "one had it " + far + " nearer"); const old = start(1, { cpu: false }); old.tick = 3598; const n = old.fish.length; step(old); step(old); step(old); assert.equal(old.fish.length, n);
});
test("whoever lost the line drifts for a moment and can then swim on", () => {
  const { s } = through(290), was = s.needles[1].x; for (let i = 1; i <= 20; i++) step(s, [null, { down: true, x: 200, y: 400 + i }]); assert.equal(s.needles[1].x, was);
  for (let i = 1; i <= 100; i++) step(s, [null, { down: true, x: 200, y: 420 + i }]); assert.ok(s.needles[1].y > 440);
});
test("in the game of the earlier recordings a crossing still ties the two lines", () => { const { events } = through(290, false); assert.ok(events.some(e => e.kind === "pin")); assert.ok(!events.some(e => e.kind === "snap")); });

test("the fastest finger is no faster than the top speed, and the swimmer turns with it at once", () => {
  const s = start(1, { cpu: false, snap: true }), n = s.needles[0]; Object.assign(n, { x: 200, y: 400, tx: 200, ty: 400 }); let x = 200, turned = 0;
  step(s, [{ down: true, x, y: 400 }]);
  for (let i = 0; i < 40; i++) { const at = n.x, d = n.wake.at(-1).d; x += 9; step(s, [{ down: true, x, y: 400 }]); assert.ok(n.speed <= SNAP.speed + 1e-9 && n.x - at <= SNAP.speed / 120 + 1e-9 && n.wake.at(-1).d - d <= SNAP.speed / 120 + 1e-9); }
  assert.ok(n.speed > .95 * SNAP.speed && n.tx - n.x <= SNAP.lead + 1e-9);
  while (Math.cos(n.angle) > 0) { x -= 9; step(s, [{ down: true, x, y: 400 }]); turned++; } assert.ok(turned <= 4, turned + " ticks until it swims back");
});

// A finger that draws one big, slow ring after another, in ever new places, which gives Red a lot to cut.
function rings(seed, level, shy) {
  const s = start(seed, { snap: true, level, force: STATIONS[level - 1], shy }), out = []; let look = 0, a = seed, x = 200, y = 400;
  while (!s.over && s.t < 24) { a += .0125; x += Math.cos(a) * .38 + .1 * Math.cos(seed + s.tick / 700); y += Math.sin(a) * .38 + .1 * Math.sin(seed + s.tick / 500); step(s, [{ down: true, x, y }]); const { cpu } = s; if (cpu.eye) look = s.tick - cpu.eye.since; for (const e of s.events) if (e.kind === "snap") out.push({ by: e.by, look, broke: s.broke }); if (!cpu.eye) look = 0; }
  return { s, out };
}
test("Red looks at a line before it breaks it, and breaks none of somebody who has never seen that", () => {
  let cuts = 0, sudden = 0; const times = STATIONS.map(() => []);
  for (let level = 1; level <= LEVELS; level++) for (let seed = 1; seed <= 14; seed++) {
    for (const { by, look } of rings(seed, level, false).out) if (by) { cuts++; times[level - 1].push(look); if (look < 28) sudden++; }
    if (level < 4 && seed < 8) for (const { by, broke } of rings(seed, level, true).out) assert.ok(!by || broke, `level ${level}, seed ${seed}: a line broke before any was broken`);
  }
  assert.ok(cuts > 25, cuts + " breaks by Red"); assert.equal(sudden, 0, sudden + " of " + cuts + " came without a warning");
  for (const [i, all] of times.entries()) if (all.length > 5) assert.ok(all.sort((a, b) => a - b)[all.length >> 1] >= strength(STATIONS[i]).wait, "level " + (i + 1));
});

// Wide rings by a slow finger wall Red in while it may cut nothing.
test("Red never waits in front of a line", () => {
  const idle = [];
  for (const seed of [2, 5, 9, 14, 17]) {
    const level = 1 + seed % LEVELS, s = start(seed, { snap: true, level, force: STATIONS[level - 1], shy: true }), red = s.needles[1]; let a = seed, x = 200, y = 400, from = null, still = 0;
    while (!s.over) {
      a += .0125; x += Math.cos(a) * .5 + .15 * Math.cos(seed + s.tick / 700); y += Math.sin(a) * .5 + .15 * Math.sin(seed + s.tick / 500); step(s, [{ down: true, x, y }]);
      if (!from || s.cpu.eye || red.still || dist(red, from) > 6) { from = { x: red.x, y: red.y }; still = 0; } else if (++still === 150) idle.push([seed, level, s.tick].join("/"));
    }
  }
  assert.deepEqual(idle, [], "it stood still for more than a second");
});
test("Red's look lasts until it has cut, also when its finger is there before the swimmer or it closes a loop of its own on the way", () => {
  for (const [early, own] of [[0], [6], [12], [16], [0, true]]) {
    const s = start(3, { snap: true, force: 190 }), m = s.cpu; s.needles = [swum(Array.from({ length: 91 }, (_, i) => [20 + 4 * i, 460])), swum([[270, 600], [270, 498]])]; s.fish = [];
    Object.assign(m, { plan: "cut", eye: { x: 270, y: 460 + early, since: 0 }, route: [{ x: 270, y: 434 + early }], until: 1e9 }); m.hand = { down: true, x: 270, y: 498 }; s.needles[1].finger = { ...m.hand }; if (own) s.events = [{ kind: "loop", side: 1, x: 270, y: 498, catch: [] }]; let cut = false, plan;
    for (let i = 0; i < 90 && !cut; i++) { plan = m.plan; step(s, []); cut = s.events.some(e => e.kind === "snap" && e.by); }
    assert.ok(cut, "no cut from " + early + (own ? " after a loop of its own" : "")); assert.equal(plan, "cut", early + " short of the line it came without a look");
  }
});

// Matches from before Red had one number for its strength, one at each level, with the marks that they had then.
test("a recording from the time of the seven Reds still ends as it did", async () => {
  const was = ["aa9e086d 16,14", "96fe689c 18,18", "5ffcca46 22,12", "505d3ce2 0,22", "1fa056de 8,21", "d0797349 10,25", "df9802d3 3,21"], rules = await GAMES.doublecross.load();
  for (const [i, end] of was.entries()) {
    const level = i + 1, { s, step } = GAMES.doublecross.begin(rules, level, { snap: 1, level, shy: +(level % 3 === 0) }); let a = level, x = 200, y = 400; while (!s.over) { a += .0125; x += Math.cos(a) * .38; y += Math.sin(a) * .38; step([["m", x, y]]); }
    assert.equal(mark(s) + " " + s.score, end, "level " + level); assert.deepEqual(GAMES.doublecross.tune({ s }), { snap: 1, level, shy: +(level % 3 === 0) });
  }
});
test("a recording says how strong Red was, and plays the same match again", async () => {
  const rules = await GAMES.doublecross.load(), play = s => { for (let i = 0, a = 1, x = 200, y = 400; i < 1200 && !s.over; i++) { a += .0125; x += Math.cos(a) * .38; y += Math.sin(a) * .38; step(s, [{ down: true, x, y }]); } return s; }, ends = new Set();
  for (const force of [80, 200, 210]) { const s = play(start(4, { snap: true, level: 6, force })), tune = JSON.parse(JSON.stringify(rules.named(s))); assert.deepEqual(tune, { snap: 2, level: 6, force, shy: 0 }); const end = mark(play(GAMES.doublecross.begin(rules, 4, tune).s)); assert.equal(end, mark(s)); ends.add(end); }
  assert.equal(ends.size, 3, "two strengths played the same match");
});

// Red alone in the pool: how long it takes to 21, and how many of its loops catch nothing.
function alone(force) { let t = 0, loops = 0, empty = 0; for (let seed = 1; seed <= 12; seed++) { const s = start(seed, { snap: true, level: 7, ...(force !== undefined && { force }) }); while (!s.over) { step(s, []); for (const e of s.events) if (e.kind === "loop") { loops++; empty += !e.catch.length; } } t += s.t / 12; } return { t, empty: empty / loops }; }
test("each Red on the ladder is stronger than the one before, and the last closes its rings around fish", () => {
  const all = STATIONS.map(alone), times = all.map(q => q.t); assert.equal(STATIONS.length, LEVELS); assert.equal(STATIONS.at(-1), MOST);
  for (let i = 1; i < LEVELS; i++) assert.ok(times[i] < times[i - 1], "level " + (i + 1) + ": " + times.map(t => t.toFixed(1)).join(" "));
  const before = alone(); assert.ok(before.empty > .3 && all.at(-1).empty < .15, `${all.at(-1).empty} of its loops are empty, before ${before.empty}`); assert.ok(times.at(-1) < before.t - 2, times.at(-1) + " s, before " + before.t);
});
test("Red gets stronger without a step, and is never faster or quicker to see than a person", () => {
  for (let f = 1; f <= MOST; f++) { const a = strength(f - 1), b = strength(f); assert.ok(b.pace > a.pace && b.pace - a.pace < 1 && b.blur < a.blur && b.delay <= a.delay && a.delay - b.delay <= 1 && b.wait <= a.wait && a.wait - b.wait <= 1 && Math.abs(b.laps[0] - a.laps[0]) < .5 && b.laps.length === a.laps.length, "at " + f); }
  assert.ok(strength(MOST).delay >= 24 && strength(MOST).wait >= 34); let fast = 0; const s = start(2, { snap: true, force: MOST }), red = s.needles[1]; while (!s.over) { const { x, y } = red; step(s, []); fast = Math.max(fast, Math.hypot(red.x - x, red.y - y) / STEP); } assert.ok(fast <= SNAP.speed + 1e-6);
  for (let level = 1; level <= LEVELS; level++) { const below = STATIONS[level - 2] ?? 0; assert.equal(station(level), STATIONS[level - 1]); assert.ok(station(level, 1) < station(level) && station(level, 1) > below); }
});
test("the last school is fair also when both are in one corner", () => {
  const far = force => { let most = 0; const r = random(5); for (let i = 0; i < 400; i++) { const s = start(1 + i, { snap: true, cpu: false, ...(force && { force }) }), x = i % 2 ? 20 : 380, y = i % 4 < 2 ? 110 : 690; for (const n of s.needles) { const at = [x + r.in(0, 110) * (i % 2 ? 1 : -1), y + r.in(0, 110) * (i % 4 < 2 ? 1 : -1)]; Object.assign(n, swum([at, at])); } s.tick = Math.round((SNAP.seconds - SNAP.late) / STEP) - 1; step(s); const e = s.events.find(e => e.kind === "rise"), [a, b] = s.needles.map(n => dist(n, e)); most = Math.max(most, Math.abs(a - b)); assert.ok(s.fish.slice(-SNAP.big).every(f => f.x > 40 && f.x < 360 && f.y > SNAP.top && f.y < SNAP.bottom)); } return most; };
  const now = far(100), before = far(0); assert.ok(now < 62, "one had it " + now + " nearer"); assert.ok(before > 90, "the earlier recordings keep theirs: " + before);
});

// An evening has one more rule. loyal: a cut takes the fish that show the colour of the line, wherever it goes through.
const EVENING = { snap: true, evening: "loyal" }, turn = (from, to, r = 60) => Array.from({ length: 60 }, (_, i) => { const a = from + (to - from) * i / 59; return [200 + r * Math.cos(a), 400 + r * Math.sin(a)]; });
// The second swimmer has drawn a tail and then so much of a ring around four fish. The first swims down through it at x.
function robbed(x, arc, opts = EVENING, tail = 170, far = {}) {
  const s = start(1, { cpu: false, ...opts }), ring = turn(Math.PI, Math.PI + arc), y = x < 140 ? 380 : 320, long = Array.from({ length: 40 }, (_, i) => [140 - tail + tail * i / 40, 400]);
  s.needles = [swum([[x, y], [x, y + 8]]), swum([...(tail ? long : []), ...ring])]; s.fish.splice(4); s.fish.forEach((f, i) => Object.assign(f, { x: 190 + 5 * i, y: 395, vx: 0, vy: 0 })); s.fish.push({ ...s.fish[0], id: 40, x: 30, y: 600, ...far });
  const events = []; for (let i = 1; i <= 45; i++) { step(s, [{ down: true, x: 200, y: 400 + i }, null]); events.push(...s.events); } return { s, events, prize: events.find(e => e.kind === "prize"), cut: events.find(e => e.kind === "snap") };
}
test("in the evening of loyal fish a cut anywhere through a line takes the fish of its colour, and where none has it, it takes none", () => {
  const { s, prize, cut } = robbed(210, 5); assert.ok(cut && prize, "nothing was cut"); assert.deepEqual(s.score, [4, 0]); assert.equal(prize.side, 0); assert.deepEqual(prize.catch.map(f => f.id), [0, 1, 2, 3]); assert.deepEqual(s.fish.map(f => f.id), [40]); assert.ok(prize.catch.every(f => inside(f, prize.polygon)));
  const tail = robbed(100, 5, EVENING, 300); assert.ok(tail.cut.dead.at(-1).x < 130, "it was not cut before the ring"); assert.deepEqual(tail.prize?.catch.map(f => f.id), [0, 1, 2, 3], "a cut before the ring left fish that had the colour"); assert.deepEqual(tail.s.score, [4, 0]);
  const late = robbed(210, 5, EVENING, 170, { whose: 1, since: 99 }); assert.equal(late.prize.catch.length, 5, "a fish still had the colour when its ring was gone, and was not taken");
  const open = robbed(180, 3); assert.ok(open.cut); assert.ok(!open.prize, "less than half of a ring is none"); assert.equal(open.s.fish.length, 5);
  const before = robbed(210, 5, { snap: true }); assert.ok(before.cut); assert.ok(!before.prize); assert.deepEqual(before.s.score, [0, 0]); assert.equal(before.s.fish.length, 5);
});
test("whole matches of that evening: no fish is lost or counted twice, every cut takes all that had the colour and no others, and the recording plays the same", async () => {
  const rules = await GAMES.doublecross.load(), hand = seed => { let a = seed, x = 200, y = 400; const r = random(seed); let bend = .02; return tick => { if (tick % 200 === 0) bend = r.in(.012, .034) * (r() < .5 ? 1 : -1); a += bend; x += Math.cos(a) * .6; y += Math.sin(a) * .6; return { down: true, x, y }; }; };
  const taken = [0, 0]; let cuts = 0, rich = 0, poor = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const s = start(seed, { ...EVENING, level: 6, force: 210 }), tune = JSON.parse(JSON.stringify(rules.named(s))), again = GAMES.doublecross.begin(rules, seed, tune).s, one = hand(seed), two = hand(seed), whole = s.fish.length; assert.deepEqual(tune, { snap: 2, level: 6, force: 210, shy: 0, evening: "loyal" });
    let late = 0; while (!s.over) {
      const had = [0, 1].map(side => s.fish.filter(f => f.whose === side).map(f => f.id)), were = new Map(s.fish.map(f => [f.id, { ...f }])); step(s, [one(s.tick)]); step(again, [two(again.tick)]); late += s.events.some(e => e.kind === "rise") ? s.fish.filter(f => f.id >= LAST).length : 0;
      for (const e of s.events) if (e.kind === "snap") { const won = s.events.find(q => q.kind === "prize" && q.side === e.by)?.catch ?? []; assert.deepEqual(won.map(f => f.id), had[e.side], "seed " + seed + ", " + s.t); taken[e.by] += won.length; cuts++; if (won.length) rich++; else poor++; }
      for (const f of s.fish) { const was = were.get(f.id); assert.ok(was?.whose === undefined || was.whose === f.whose || s.tick - was.since >= 30, "a colour flickers"); }
      if (s.tick % 40 === 0) for (const [id, side] of claims(s, [], EVENINGS.loyal.loyal)) { const f = s.fish.find(f => f.id === id); assert.ok(f.whose === side || s.tick - f.since < 30, "a fish does not show whose ring it is in"); }
      if (s.events.length) assert.equal(s.fish.length + s.score[0] + s.score[1], whole + late, "seed " + seed + ", " + s.t);
    }
    assert.equal(mark(again), mark(s));
  }
  assert.ok(taken[0] + taken[1] > 40 && taken[1] > 10, taken + " fish were taken"); assert.ok(rich > 10 && poor > 3, rich + " of " + cuts + " cuts took fish");
});
