const test = require("node:test");
const assert = require("node:assert/strict");
const { skipVotes } = require("./skip-votes");

const [a, b, c] = ["a", "b", "c"].map(letter => letter.repeat(16));
const live = { id: "song", startedAt: 100 };

test("a tap counts the browsers present when it arrives, even one millisecond before expiry", () => {
  let ms = 0;
  const room = skipVotes(() => ms++);
  room.snapshot(live, b, true);
  room.snapshot(live, c, true);

  ms = 24_999;
  assert.deepEqual(room.vote(live, { ...live, listener: a }, true), {
    listeners: 3, votes: 1, needed: 2, voted: true, skipped: false,
  });
  // At 25 seconds the threshold falls. Only another tap can skip.
  assert.deepEqual(room.snapshot(live, a), {
    listeners: 2, votes: 1, needed: 1, voted: true,
  });
  assert.equal(room.vote(live, { ...live, listener: a }, true).skipped, true);
});

test("the pair cooldown starts at the winning tap and survives leaving", () => {
  let ms = 0;
  const room = skipVotes(() => ms++);
  room.snapshot(live, b, true);
  assert.equal(room.vote(live, { ...live, listener: a }, true).skipped, true); // 1 ms
  room.leave(a);
  const repeat = { ...live, startedAt: 200 };
  ms = 59_999;
  room.snapshot(repeat, b, true);
  assert.equal(room.snapshot(repeat, a, true).retryInSec, 1); // 60,000 ms
  assert.equal(room.snapshot(repeat, a).needed, 1); // 60,001 ms
});

test("wall clock corrections cannot extend a pair's wait or evict its listeners", t => {
  let wall = 100_000, elapsed = 0;
  t.mock.method(Date, "now", () => wall);
  t.mock.method(performance, "now", () => elapsed);
  const room = skipVotes();
  room.snapshot(live, b, true);
  assert.equal(room.vote(live, { ...live, listener: a }, true).skipped, true);
  const repeat = { ...live, startedAt: 200 };

  wall -= 1_000;
  assert.equal(room.snapshot(repeat, a).retryInSec, 60);
  wall += 90_000;
  elapsed = 24_999;
  assert.deepEqual(room.snapshot(repeat, a), {
    listeners: 2, votes: 0, needed: 2, voted: false, retryInSec: 36,
  });
  elapsed++;
  assert.equal(room.snapshot(repeat, a).listeners, 0);
  elapsed = 59_999;
  room.snapshot(repeat, b, true);
  const retry = { ...repeat, listener: a };
  assert.deepEqual(room.vote(repeat, retry, true), {
    listeners: 2, votes: 1, needed: 2, voted: true, retryInSec: 1, skipped: false,
  });
  elapsed++;
  assert.equal(room.vote(repeat, retry, true).skipped, true);
});

test("only a valid tap for this airing checks in, even when there is nothing to play next", () => {
  const room = skipVotes(() => 0);
  const tap = { ...live, listener: a };
  const stale = { skipped: false, stale: true };
  assert.deepEqual(room.vote(null, tap, true), stale);
  assert.deepEqual(room.vote(live, { ...tap, id: "other" }, true), stale);
  assert.deepEqual(room.vote(live, { ...tap, startedAt: "100" }, true), stale);
  assert.deepEqual(room.vote(live, { ...tap, listener: "short" }, true), stale);
  assert.equal(room.snapshot(live, a).listeners, 0);

  assert.deepEqual(room.vote(live, tap, false), stale);
  assert.deepEqual(room.snapshot(live, a), {
    listeners: 1, votes: 0, needed: 1, voted: false,
  });
  assert.equal(room.vote(live, tap, true).skipped, true);
});

test("a browser's vote ends on leave, expiry or a new airing, even if the station reuses its object", () => {
  let ms = 0;
  const room = skipVotes(() => ms);
  const current = { ...live };
  const tap = { ...live, listener: a };
  for (const listener of [a, b, c]) room.snapshot(current, listener, true);
  assert.equal(room.vote(current, tap, true).votes, 1);
  assert.equal(room.snapshot({ ...current }, a).voted, true);
  assert.equal(room.vote({ ...current }, tap, true).votes, 1);
  room.leave(a);
  assert.equal(room.snapshot(current, a, true).votes, 0);
  room.vote(current, tap, true);
  ms = 25_000;
  for (const listener of [a, b, c]) assert.equal(room.snapshot(current, listener, true).votes, 0);

  room.vote(current, tap, true);
  current.startedAt++;
  assert.equal(room.vote(current, tap, true).stale, true);
  assert.equal(room.snapshot(current, a).votes, 0);
  room.vote(current, { ...current, listener: a }, true);
  current.id = "other";
  assert.equal(room.snapshot(current, a).votes, 0);
});
