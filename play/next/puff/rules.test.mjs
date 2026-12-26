// What must stay true of Puff, whoever draws it.
import test from "node:test";
import assert from "node:assert/strict";
import { N, STEP, after, aimOf, blow, breath, copy, dragOf, flow, guide, launch, measure, moving, newest, note, replay, start, step } from "./rules.mjs";
import { createHouse } from "./house.mjs";

const tap = [{ type: "down", x: 200, y: 600 }], plain = s => JSON.parse(JSON.stringify({ ...s, events: 0 }));
const still = (x, y, more = {}) => ({ x, y, vx: 0, vy: 0, r: N.FISH, side: 0, id: 0, breath: false, ...more });
// A pool laid out by hand, in the middle of a throw.
function scene(fish, { pearl = [200, 300], last = 1, left = [2, 2] } = {}) { const s = start(1); s.pearl.x = pearl[0]; s.pearl.y = pearl[1]; s.fish = fish.map((f, id) => ({ ...f, id })); s.throws = fish.length; s.last = last; s.left = left; s.phase = "slide"; return s; }
const rest = s => { let n = 0; while (s.phase === "slide") { step(s); assert.ok(++n < 2000, "a pool must come to rest"); } return s; };
function play(seed, levels = [3, 3], opens = seed % 2) {
  const s = start(seed, { opens }), log = [], p = levels.map((level, side) => createHouse({ side, seed: seed * 2 + side, level })), turns = [];
  while (s.phase !== "over") {
    assert.ok(s.tick < 120 * 400, "match " + seed + " runs on"); const hands = [p[0](s), p[1](s)]; hands.forEach((h, side) => h.forEach(e => note(log, s.tick, side, e)));
    const before = s.phase === "aim" ? { ...measure(s), turn: s.turn, fresh: !s.fish.length, left: [...s.left] } : null; step(s, hands); if (s.events.some(e => e.kind === "throw")) turns.push(before);
  }
  return { s, log, turns };
}

test("a match played back from its log is the same match, to the last digit", () => {
  for (const seed of [3, 8]) { const { s, log } = play(seed), again = replay(seed, JSON.parse(JSON.stringify(log)), s.tick, { opens: seed % 2 }); assert.deepEqual(plain(again), plain(s)); }
  const { s, log } = play(3), bent = structuredClone(log); bent.findLast(e => e[2] === "u" && e[4] < 620)[3] += .4; assert.notDeepEqual(plain(replay(3, bent, s.tick, { opens: 1 })), plain(s), "a changed finger must change the match");
});

test("the farther side throws, no side throws more than its fish, and every match ends", () => {
  let again = 0;
  for (let seed = 1; seed <= 15; seed++) {
    const { s, turns } = play(seed, [1 + seed % 5, 1 + seed % 3]); assert.equal(Math.max(...s.score), N.ROUNDS); assert.ok(turns.length <= N.EACH * 2 * (N.ROUNDS * 2 - 1));
    turns.forEach((t, i) => { if (t.fresh) return; assert.ok(t.left[t.turn] > 0); assert.ok(t.best[t.turn] >= t.best[1 - t.turn], "only the side that is behind may throw"); if (!turns[i - 1].fresh || t.turn === turns[i - 1].turn) again += t.turn === turns[i - 1].turn; });
  }
  assert.ok(again > 12, "a side that is still behind throws again");
});

test("who throws next is settled by the pearl, and the round stops when the side behind is out of fish", () => {
  const near = () => still(200, 340), far = () => still(200, 460, { side: 1 });
  let s = rest(scene([near(), far()], { last: 1 })); assert.deepEqual([s.phase, s.turn], ["aim", 1]); // They threw, are still behind, and throw again.
  s = rest(scene([near(), far()], { last: 0 })); assert.equal(s.turn, 1); // I threw into the lead.
  s = rest(scene([near(), far()], { last: 1, left: [3, 0] })); assert.deepEqual([s.phase, s.score], ["shown", [1, 0]]); // My three spare fish are not needed.
  s = rest(scene([near(), far()], { last: 0, left: [0, 1] })); assert.equal(s.turn, 1); // I have none left, but they may still answer.
  s = scene([still(200, 340), still(200, 260, { side: 1 })], { last: 1 }); assert.equal(after(s).front, 0, "an equal distance belongs to whoever was there first");
});

test("a fast fish never passes through a body or a bank, from any side", () => {
  for (let i = 0; i < 360; i++) {
    const a = i / 360 * Math.PI * 2, v = 4000, still2 = { x: 200, y: 400, vx: 0, vy: 0, r: N.PEARL }, off = (i % 9 - 4) * 5, f = { x: 200 - Math.cos(a) * 60 - Math.sin(a) * off, y: 400 - Math.sin(a) * 60 + Math.cos(a) * off, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: N.FISH }; let hits = 0;
    for (let n = 0; n < 4; n++) { flow([f, still2], STEP, e => { hits += e.kind === "bump"; }); assert.ok(Math.hypot(f.x - still2.x, f.y - still2.y) > N.FISH + N.PEARL - 1e-6, "overlap at " + i); }
    assert.ok(hits > 0, "missed at " + i); for (const b of [f, still2]) assert.ok(b.x > N.LEFT + b.r - 1e-6 && b.x < N.RIGHT - b.r + 1e-6 && b.y > N.TOP + b.r - 1e-6 && b.y < N.BOTTOM - b.r + 1e-6);
  }
  // At the hardest real throw, the blow lands at the touch and not a step later.
  const f = { x: 200, y: 600, vx: 0, vy: -N.HARD, r: N.FISH }, p = { x: 200, y: 300, vx: 0, vy: 0, r: N.PEARL }; let where = 0; while (!where) flow([f, p], STEP, e => { where = e.y; }); assert.ok(Math.abs(where - (300 + N.PEARL)) < 1e-9);
});

test("a crowded pool stays inside its banks and unmixed", () => {
  for (let seed = 1; seed <= 6; seed++) { const s = start(seed); for (let i = 0; i < 8; i++) { launch(s, i % 2, { a: (i - 4) * .12, v: N.HARD }); for (let n = 0; n < 900 && moving(s); n++) { if (n === 70) blow(s, [i % 2]); flow([s.pearl, ...s.fish], STEP); } const all = [s.pearl, ...s.fish]; all.forEach((a, j) => { assert.ok(a.x >= N.LEFT + a.r - 1e-6 && a.x <= N.RIGHT - a.r + 1e-6 && a.y >= N.TOP + a.r - 1e-6 && a.y <= N.BOTTOM - a.r + 1e-6); for (const b of all.slice(j + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - 1e-6); }); } }
});

test("two puffs in one step come from the same places, whoever is counted first", () => {
  const make = () => scene([still(180, 400, { breath: true }), still(214, 396, { side: 1, breath: true, vx: -300, vy: 40 })], { pearl: [197, 372] }), a = make(), b = make(); blow(a, [0, 1]); blow(b, [1, 0]);
  assert.deepEqual([a.pearl, a.fish], [b.pearl, b.fish]); assert.ok(a.fish[0].vx < -50 && a.fish[1].vx > 50, "each is pushed by the other"); assert.deepEqual([a.pearl.vx, a.pearl.vy], [0, 0]);
  const c = make(); step(c, [tap, tap]); assert.ok(c.fish.every(f => !f.breath)); assert.equal(c.events.filter(e => e.kind === "puff").length, 2);
});

test("one breath: a brake stops dead and leaves none; a coast keeps it for the other's throw", () => {
  const s = scene([still(200, 420, { side: 1 }), still(200, 500, { vy: -400, breath: true })], { last: 0 }); step(s, [tap]); assert.equal(Math.hypot(s.fish[1].vx, s.fish[1].vy), 0); assert.equal(breath(s, 0), null); assert.ok(s.pearl.vy === 0, "the pearl is out of reach");
  const d = scene([still(200, 340, { breath: true }), still(200, 374, { side: 1, vy: -200, breath: true })]), held = copy(d); step(d, [tap]); assert.ok(d.fish[1].vy > 0, "a soft shot is thrown back"); assert.equal(d.pearl.vy, 0, "a guard can defend without moving the pearl"); rest(held); assert.ok(breath(held, 0), "nothing is spent by waiting");
  launch(held, 0, { a: 0, v: N.SOFT }); assert.equal(held.fish.filter(f => f.side === 0 && f.breath).length, 2); assert.equal(newest(held, 0).breath, true);
});

test("a touch means one thing: a puff while a breath is held, else the start of an aim", () => {
  const s = scene([still(200, 340, { breath: true }), still(200, 395, { side: 1, vy: -200 })]); step(s, [tap]); step(s, [[{ type: "move", x: 200, y: 500 }]]); assert.equal(aimOf(s.fingers[0]), null, "the finger that puffed throws nothing");
  const q = start(4, { opens: 0 }); step(q, [[{ type: "down", x: 100, y: 500 }, { type: "up", x: 104, y: 490 }]]); assert.equal(q.throws, 0, "a short touch throws nothing"); step(q, [[{ type: "down", x: 100, y: 500 }, { type: "move", x: 100, y: 440 }, { type: "cancel", x: 100, y: 440 }]]); assert.equal(q.throws, 0, "a touch the phone took away throws nothing");
  const up = aimOf({ down: true, sx: 100, sy: 500, x: 120, y: 420 }), sling = aimOf({ down: true, sx: 100, sy: 500, x: 80, y: 580 }); assert.deepEqual(up, sling);
});

test("the guide, the hand and the house speak of the same water", () => {
  const s = start(5, { opens: 0 }); s.pearl.x = 40; const aim = { a: .3, v: 700 }, end = guide(s, aim).at(-1), to = dragOf(aim); step(s, [[{ type: "down", x: 200, y: 600 }, { type: "up", x: 200 + to.x, y: 600 + to.y }]]); rest(s);
  assert.ok(Math.hypot(s.fish[0].x - end.x, s.fish[0].y - end.y) < 4, "the mark is where it stops in empty water");
});

test("a puff can dislodge a guard touching the pearl, and a fish can still knock the pearl away", () => {
  for (const side of [0, 1]) {
    const s = scene([still(227, 300, { side: 1 - side, breath: true }), still(200, 334, { side, vy: -300, breath: true })], { last: side });
    const coast = copy(s);
    blow(s, [side]);
    assert.equal(rest(s).lead, side);
    assert.deepEqual([s.pearl.x, s.pearl.y], [200, 300]);
    assert.ok(rest(coast).pearl.y < 250, "actual contact moves it");
  }
});

test("an old miss can bend the next shot without spending the shooter's brake", () => {
  const s = scene([still(160, 420, { breath: true }), still(200, 410, { vy: -320, breath: true })], { last: 0 });
  const straight = copy(s);
  step(s, [[{ type: "down", x: 165, y: 420 }]]);
  assert.ok(s.fish[1].vx > 100 && s.fish[1].vy < -320);
  assert.deepEqual(s.fish.map(f => f.breath), [false, true]);
  assert.equal(s.events.find(e => e.kind === "puff").id, 0);
  step(straight, [tap]);
  assert.deepEqual(straight.fish.map(f => f.breath), [true, false]);
  assert.equal(straight.fish[1].vy, 0);
});

test("an early drag carries into the next aim, but a premature block can still miss", () => {
  const s = scene([still(200, 520, { breath: true, vy: -34 }), still(200, 340, { side: 1 })]);
  step(s, [tap]);
  rest(s);
  assert.ok(breath(s, 0));
  step(s, [[{ type: "up", x: 200, y: 520 }]]);
  assert.equal(s.throws, 3, "the drag launched the next fish");
  const early = scene([still(200, 340, { breath: true }), still(200, 430, { side: 1, vy: -400 })]);
  step(early, [tap]);
  assert.equal(breath(early, 0), null);
  assert.ok(early.fish[1].vy < 0, "the attacker is still outside the ring");
});

test("a rival can reach back to defend with an earlier fish", () => {
  const s = scene([
    still(200, 340, { side: 1, breath: true }),
    still(330, 465, { side: 1, breath: true }),
    still(200, 610, { vy: -510, breath: true }),
  ], { last: 0 });
  const rival = createHouse({ seed: 11, LATE: 0 });
  for (let i = 0; i < 200 && s.phase === "slide"; i++) step(s, [[], rival(s)]);
  assert.deepEqual(s.fish.slice(0, 2).map(f => f.breath), [false, true]);
  assert.equal(s.lead, 1);
});

test("the guide stops at the first fish, even around a bank, without playing the shot", () => {
  const s = start(5, { opens: 0 });
  const aim = { a: .8, v: 770 };
  const path = guide(s, aim);
  const rail = path.findIndex(p => p.x === N.RIGHT - N.FISH);
  assert.ok(rail > 0);
  const target = path[rail + 12];
  s.fish.push(still(target.x, target.y, { side: 1 }));
  s.throws++;
  const before = copy(s), end = guide(s, aim).at(-1);
  assert.deepEqual(plain(s), plain(before));
  assert.deepEqual(end.hit, { x: target.x, y: target.y, r: N.FISH });
  assert.ok(Math.abs(Math.hypot(end.x - target.x, end.y - target.y) - 2 * N.FISH) < 1e-6);
  launch(s, 0, aim);
  let bump;
  while (s.phase === "slide" && !bump) bump = step(s).events.find(e => e.kind === "bump");
  assert.ok(Math.hypot(bump.x - (target.x + end.x) / 2, bump.y - (target.y + end.y) / 2) < 1e-6);
});
