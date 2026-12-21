import test from "node:test";
import assert from "node:assert/strict";
import { createTideLog, poolFor } from "../../public/tide-log.mjs";

const KEY = "tide-log:v1";
const launch = (x = 1, y = 0, power = 0.5) => ({ x, y, power });

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}
const denied = {
  getItem() { throw new Error("denied"); },
  setItem() { throw new Error("denied"); },
  removeItem() { throw new Error("denied"); },
};
// Play one pool through begin/record/complete; returns final state.
function finish(log, index, shots = 3, chain = 1) {
  log.begin(index);
  log.record(index, [launch()]);
  return log.complete(index, { shots, chain });
}

test("pools have fixed unsigned seeds and gentle, then varied difficulty", () => {
  assert.deepEqual(poolFor(0), { index: 0, seed: poolFor(0).seed, difficulty: 0 });
  for (const i of [0, 1, 7, 8, 9, 100, 100000]) {
    const pool = poolFor(i);
    assert.equal(pool.index, i);
    assert.ok(Number.isInteger(pool.seed) && pool.seed >= 0 && pool.seed <= 0xffffffff);
    assert.equal(poolFor(i).seed, pool.seed, "seed is fixed");
    assert.ok(pool.difficulty >= 0 && pool.difficulty <= 2);
  }
  const climb = Array.from({ length: 9 }, (_, i) => poolFor(i).difficulty);
  assert.deepEqual(climb, [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);
  const later = new Set(Array.from({ length: 40 }, (_, i) => poolFor(9 + i).difficulty));
  assert.ok(later.size > 1, "difficulty varies after the climb");
  assert.ok([...later].every((d) => d >= 1.25 && d <= 2));
  assert.notEqual(poolFor(1).seed, poolFor(2).seed);
  for (const bad of [-1, 1.5, NaN, "1", null, 1_000_001]) {
    assert.throws(() => poolFor(bad), RangeError);
  }
});

test("finishing the next pool opens exactly one more; state is a copy", () => {
  const log = createTideLog(memoryStorage());
  assert.deepEqual(log.read(), { next: 0, active: null, recent: [], stored: true });
  assert.deepEqual(log.begin(0).active, { index: 0, shots: [] });
  const recorded = log.record(0, [launch(3, 4, 0.25), launch(0, -2, 1)]);
  assert.deepEqual(recorded.active.shots, [
    { x: 0.6, y: 0.8, power: 0.25 },
    { x: 0, y: -1, power: 1 },
  ]);
  recorded.active.shots.push(launch());
  recorded.recent.push({ index: 0, shots: 1, chain: 9 });
  assert.equal(log.read().active.shots.length, 2, "returned state is detached");
  const done = log.complete(0, { shots: 2, chain: 1 });
  assert.deepEqual(done, {
    next: 1, active: null, recent: [{ index: 0, shots: 2, chain: 1 }], stored: true,
  });
});

test("anti-skip and double completion change nothing", () => {
  const log = createTideLog(memoryStorage());
  assert.equal(log.begin(1).active, null, "cannot begin past next");
  assert.equal(log.record(0, [launch()]).active, null, "cannot record before begin");
  assert.equal(log.complete(0, { shots: 1, chain: 0 }).next, 0, "cannot complete before begin");
  finish(log, 0);
  const again = log.complete(0, { shots: 1, chain: 9 });
  assert.equal(again.next, 1, "second completion does not advance");
  assert.deepEqual(again.recent, [{ index: 0, shots: 3, chain: 1 }], "nor improve bests");
  assert.equal(log.begin(2).active, null);
  assert.equal(log.begin(-1).active, null);
  assert.equal(log.begin(0.5).active, null);
});

test("replaying a cleared pool improves bests without farming unlocks", () => {
  const log = createTideLog(memoryStorage());
  finish(log, 0, 5, 2);
  finish(log, 1, 4, 1);
  const replayed = finish(log, 0, 3, 1); // fewer shots, shorter chain
  assert.equal(replayed.next, 2, "replay does not advance next");
  assert.deepEqual(replayed.recent[0], { index: 0, shots: 3, chain: 2 },
    "best shots and best chain are kept independently, newest first");
  const worse = finish(log, 0, 9, 0);
  assert.deepEqual(worse.recent[0], { index: 0, shots: 3, chain: 2 });
  // The same pool can be recorded again after each replay begins.
  log.begin(0);
  assert.equal(log.record(0, [launch(), launch()]).active.shots.length, 2);
  assert.equal(log.begin(0).active.shots.length, 2, "re-beginning resumes, not wipes");
  assert.deepEqual(log.begin(2).active, { index: 2, shots: [] },
    "beginning another pool replaces the one unfinished swim");
});

test("progress and the unfinished swim survive reload", () => {
  const storage = memoryStorage();
  const first = createTideLog(storage);
  finish(first, 0, 4, 2);
  first.begin(1);
  first.record(1, [launch(1, 1, 0.75)]);
  const reloaded = createTideLog(storage);
  assert.deepEqual(reloaded.read(), {
    next: 1,
    active: { index: 1, shots: [{ x: 0.707107, y: 0.707107, power: 0.75 }] },
    recent: [{ index: 0, shots: 4, chain: 2 }],
    stored: true,
  });
  assert.equal(reloaded.complete(1, { shots: 1, chain: 3 }).next, 2);
});

test("unavailable or denying storage keeps working in memory", () => {
  for (const storage of [null, undefined, {}, denied]) {
    const log = createTideLog(storage);
    assert.deepEqual(log.read(), { next: 0, active: null, recent: [], stored: false });
    assert.equal(finish(log, 0).next, 1);
    assert.equal(log.read().stored, false);
    assert.deepEqual(log.reset(), { next: 0, active: null, recent: [], stored: false });
  }
  // Writes denied after a successful read: progress is kept, not lost
  // to the older stored payload on the next operation.
  const storage = memoryStorage();
  const log = createTideLog(storage);
  finish(log, 0);
  storage.setItem = () => { throw new Error("quota"); };
  const state = finish(log, 1);
  assert.equal(state.next, 2);
  assert.equal(state.stored, false);
  assert.equal(log.read().next, 2);
});

test("malformed stored data falls back to a fresh, repairable log", () => {
  const badPayloads = [
    "not json", "[]", "null", '{"v":2,"rev":1,"next":3,"active":null,"recent":[]}',
    '{"v":1,"rev":1,"next":-1,"active":null,"recent":[]}',
    '{"v":1,"rev":1,"next":1,"active":{"index":2,"shots":[]},"recent":[]}',
    '{"v":1,"rev":1,"next":1,"active":null,"recent":[{"index":1,"shots":1,"chain":0}]}',
    '{"v":1,"rev":1,"next":2,"active":null,"recent":[' +
      '{"index":0,"shots":1,"chain":0},{"index":0,"shots":2,"chain":0}]}',
    '{"v":1,"rev":1,"next":1,"active":{"index":1,"shots":[{"x":0,"y":0,"power":0.5}]},"recent":[]}',
    "x".repeat(20_000),
  ];
  for (const raw of badPayloads) {
    const storage = memoryStorage({ [KEY]: raw });
    const log = createTideLog(storage);
    assert.deepEqual(log.read(), { next: 0, active: null, recent: [], stored: false }, raw.slice(0, 40));
    assert.equal(finish(log, 0).stored, true, "next write repairs storage");
    assert.equal(createTideLog(storage).read().next, 1);
  }
});

test("malformed launches and scores are refused whole", () => {
  const log = createTideLog(memoryStorage());
  log.begin(0);
  log.record(0, [launch()]);
  for (const shots of [
    "nope", [null], [{ x: 0, y: 0, power: 0.5 }], [launch(1, 0, -0.1)],
    [launch(1, 0, 1.1)], [launch(NaN, 0)], [{ x: 1, y: 0 }],
  ]) {
    assert.equal(log.record(0, shots).active.shots.length, 1);
  }
  assert.equal(log.record(1, [launch()]).active.index, 0, "wrong pool refused");
  for (const score of [null, {}, { shots: 0, chain: 0 }, { shots: 1.5, chain: 0 },
    { shots: 1, chain: -1 }, { shots: 10000, chain: 0 }]) {
    assert.equal(log.complete(0, score).next, 0);
    assert.equal(log.read().active.index, 0, "swim stays active");
  }
});

test("stored data stays bounded however much is played", () => {
  const storage = memoryStorage();
  const log = createTideLog(storage);
  log.begin(0);
  const many = Array.from({ length: 5000 }, () => launch(1, 1, 0.123456789));
  assert.equal(log.record(0, many).active.shots.length, 64);
  log.complete(0, { shots: 64, chain: 64 });
  for (let i = 1; i < 40; i++) finish(log, i);
  const state = log.read();
  assert.equal(state.next, 40);
  assert.equal(state.recent.length, 12);
  assert.equal(state.recent[0].index, 39);
  assert.ok(storage.data.get(KEY).length < 4096, "payload stays small");
  const parsed = JSON.parse(storage.data.get(KEY));
  assert.equal(parsed.v, 1);
});

test("a stale tab rebases instead of overwriting newer progress", () => {
  const storage = memoryStorage();
  const stale = createTideLog(storage);
  const freshTab = createTideLog(storage);
  finish(freshTab, 0, 4, 2);
  freshTab.begin(1);
  freshTab.record(1, [launch()]);
  // The stale tab still thinks pool 0 is next; its completion lands as
  // a replay best at most, never rewinding next or stealing the swim.
  assert.equal(stale.begin(0).active.index, 1, "stale begin cannot hijack the swim");
  assert.equal(stale.record(0, [launch(), launch()]).active.index, 1);
  assert.equal(stale.complete(0, { shots: 1, chain: 9 }).next, 1);
  assert.deepEqual(stale.read().recent, [{ index: 0, shots: 4, chain: 2 }]);
  assert.equal(freshTab.complete(1, { shots: 2, chain: 1 }).next, 2);
  assert.equal(stale.read().next, 2, "stale tab sees newer progress on read");
  // Reset in one tab is honoured by the other, not resurrected.
  freshTab.reset();
  assert.deepEqual(stale.read(), { next: 0, active: null, recent: [], stored: true });
  assert.equal(finish(stale, 0).next, 1);
});

test("explicit reset clears memory and storage", () => {
  const storage = memoryStorage();
  const log = createTideLog(storage);
  finish(log, 0);
  log.begin(1);
  assert.deepEqual(log.reset(), { next: 0, active: null, recent: [], stored: true });
  assert.equal(storage.data.has(KEY), false);
  assert.deepEqual(createTideLog(storage).read(),
    { next: 0, active: null, recent: [], stored: true });
  assert.equal(finish(log, 0).next, 1, "log is usable after reset");
});

test("a saved aim is identical when the same pool is reloaded and extended", () => {
  const storage = memoryStorage(), log = createTideLog(storage);
  log.begin(0);
  for (let i=0; i<20000; i+=40) {
    const shots = Array.from({length:40}, (_,j) => launch(Math.sin(i+j),Math.cos(i+j),.65321));
    const first = log.record(0, shots).active.shots;
    const next = createTideLog(storage).read().active.shots;
    assert.deepEqual(next, first);
    assert.deepEqual(log.record(0, [...next,launch()]).active.shots.slice(0,-1), first);
  }
  for(const bad of [Number.MIN_VALUE, Number.MAX_VALUE]){
    assert.deepEqual(log.record(0, [launch(bad,bad)]).active.shots.length,41);
  }
});
