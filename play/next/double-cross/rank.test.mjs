import assert from "node:assert/strict";
import test from "node:test";
import { random } from "../../kit/run.mjs";
import { MOST, station } from "./red.mjs";
import { RANK, after, both, marks, read } from "./rank.mjs";

// Somebody who beats the Red of this strength every other time, on the ladder of the page.
function career(hand, matches, seed, it = read(), all = []) {
  const r = random(seed); let level = 1, lost = 0;
  for (let i = 0; i < matches; i++) { const force = station(level, lost), won = +(r() < 1 / (1 + Math.exp((force - hand) / RANK.spread))); it = after(it, force, won); all.push(it); if (won) { level = Math.min(7, level + 1); lost = 0; } else if (++lost === 2) { level = Math.max(1, level - 1); lost = 0; } }
  return all;
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

test("the rank finds out how strong somebody is", () => {
  for (const hand of [60, 130, 200, 270]) { const ends = Array.from({ length: 60 }, (_, i) => career(hand, 40, i + 1).at(-1).at); assert.ok(Math.abs(mean(ends) - hand) < 12, hand + " was taken for " + mean(ends)); }
});
test("there are 20 marks, none before ten matches, and none is ever lost again", () => {
  assert.equal(marks({ best: MOST }), 20); assert.equal(marks(read()), 0); assert.ok(career(280, 9, 3).every(it => marks(it) === 0));
  for (let seed = 1; seed <= 20; seed++) { const up = career(260, 60, seed), was = up.at(-1), bad = career(220, 10, seed, was); assert.ok(marks(was) > 10); assert.ok([...up, ...bad].every((it, i, all) => !i || it.best >= all[i - 1].best), "it fell"); assert.ok(career(60, 120, seed, was).at(-1).at < 100, "it still follows the hand"); }
});
test("a value that so many matches can't have led to is thrown out when it is read, and every true one is kept", () => {
  for (const it of [...career(MOST + 200, 200, 1), ...career(40, 60, 2), ...career(170, 60, 3)]) assert.deepEqual(read(it), it);
  let it = read(); for (let i = 0; i < 60; i++) { it = after(it, MOST, 1); assert.deepEqual(read(it), it, "nobody can do better than this"); assert.equal(read({ ...it, best: it.best + .1 }).best, i < 9 ? 0 : read({ ...it, best: -1 }).best); assert.ok(read({ ...it, at: it.at + .1 }).at <= it.at); }
  const last = career(100, 12, 4).at(-1).last, own = read({ played: 12, at: last.at(-1), best: 0, last }); assert.ok(marks(own) < 9 && own.best > 0); assert.equal(read({ ...own, best: RANK.top }).best, own.best, "more than 12 matches can bring"); assert.equal(read({ ...own, at: 3 }).at, last.at(-1));
  for (const wrong of [[...last.slice(0, 9), RANK.top], [RANK.top, ...last.slice(1)]]) { let now = read({ ...own, last: wrong }); for (let i = 0; i < 30; i++) now = after(now, 100, i % 2); assert.ok(now.best < 160, "one wrong match of the last ten made it " + now.best); }
  assert.deepEqual(read({ played: 0, at: 200, best: 200, last: [200] }), read());
});
test("a win over a weak Red says little, a draw against an equal one nothing", () => {
  const it = read({ played: 50, at: 200, last: [], best: 0 }); assert.ok(after(it, 20, 1).at - 200 < .2); assert.equal(after(it, 200, .5).at, 200); assert.ok(after(it, 200, 1).at > 202 && after(it, 200, 0).at < 198);
});
test("what lies on the phone is read back, a damaged one too, and of two pages the one that has seen more goes on with the better best", () => {
  const it = career(200, 30, 1).at(-1); assert.deepEqual(read(JSON.parse(JSON.stringify(it))), it);
  for (const bad of [null, 7, "x", [], { played: -1, at: "9", last: [null, "a", 3e9], best: NaN }]) { const now = after(read(bad), 100, 1); assert.ok(Number.isFinite(now.at) && now.last.every(Number.isFinite) && now.best >= 0); }
  const a = read({ played: 12, at: 90, best: 150, last: [90] }), b = read({ played: 14, at: 80, best: 120, last: [80] }); for (const it of [both(a, b), both(b, a)]) assert.deepEqual(it, { ...b, best: 150 });
});
