import test from "node:test";
import assert from "node:assert/strict";
import { clumsy, judge, luck, together, unlike } from "./battery.mjs";
import { random } from "./kit/run.mjs";
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)), PIECES = ["a", "b", "c", "d"];
const run = (far, more = {}) => ({ far, won: false, early: null, idle: 2, offered: PIECES, took: PIECES.slice(far % 3, far % 3 + 2), print: [.5, .5, 0], ...more });
const good = () => ({
  stages: true, thumbs: { steady: many(12, i => run(7 + i % 2)), ordinary: many(12, i => run(5 + i % 3)), shaky: many(12, i => run(3 + i % 2)) }, careless: many(12, i => run(3 + i % 2)),
  deals: many(6, i => many(3, k => run([4, 7, 5, 8, 6, 5][(i + k * 2) % 6], { early: [3, 9, 5, 7, 4, 8][(i * 3 + k) % 6] }))),
  loves: { "only a": many(3, i => run(4, { print: [.8 + i / 50, .2 - i / 50, 0] })), "only b": many(3, i => run(4, { print: [.1, .1 + i / 50, .8 - i / 50] })) },
  pieces: PIECES.slice(0, 2).map(id => ({ id, runs: many(12, i => run(4 + i % 3)) })),
});
const failed = results => judge(results).marks.filter(m => !m.passed).map(m => m.text), spoil = change => { const q = good(); change(q); return failed(q); };

test("A game with everything keeps every mark", () => assert.deepEqual(failed(good()), []));
test("Each missing thing is noticed", () => {
  const all = far => many(12, () => run(far));
  for (const [text, change] of [
    ["good hands matter", q => { q.thumbs.shaky = all(7); }],
    ["practice pays at every level", q => { q.thumbs.ordinary = q.thumbs.steady; }],
    ["good choices matter", q => { q.careless = all(7); }],
    ["hands and head both count", q => { q.thumbs.shaky = all(7); q.careless = all(1); }],
    ["the deal does not decide the run", q => { q.deals = many(6, i => many(3, () => run(3 + i))); }],
    ["a bad deal is still a real run", q => { q.deals[0] = many(3, () => run(1)); q.deals[1] = many(3, () => run(1)); }],
    ["a good start does not settle it", q => { for (const r of q.deals.flat()) r.early = r.far * 10; }],
    ["no single stage is the wall", q => { for (const r of q.deals.flat()) r.far = 4; }],
    ["no long wait with nothing to do", q => { for (const r of q.deals.flat()) r.idle = 11; }],
    ["different builds are played differently", q => { q.loves["only b"] = q.loves["only a"]; }],
    ["every piece has a use", q => { for (const r of q.deals.flat()) r.took = ["a", "b"]; }],
    ["losing any one piece can be lived with", q => { q.pieces[1].runs = all(2); }],
  ]) assert.ok(spoil(change).includes(text), text);
});
test("Luck is what the deal decided, and rank agreement runs from -1 to 1", () => {
  assert.equal(luck([[1, 1], [5, 5], [9, 9]]), 1); assert.equal(luck([[1, 9], [9, 1], [5, 5]]), 0);
  assert.equal(together([1, 2, 3], [4, 6, 9]), 1); assert.equal(together([1, 2, 3], [9, 6, 4]), -1); assert.equal(together([1, 2, 3], [5, 5, 5]), 0);
  assert.equal(unlike([1, 0], [0, 1]), 1);
});
test("Steady thumbs change nothing, and shaky ones press late and wide", () => {
  const hand = (_, m) => ({ down: ++m.n % 60 > 30, x: 200, y: 400 }), track = thumbs => { const mind = { n: 0 }, held = clumsy(hand, thumbs, random(4)); return many(600, () => ({ ...held(null, mind) })); };
  const plain = track({ late: 0, miss: 0 }), shaky = track({ late: 20, miss: 20 });
  assert.ok(plain.every((q, i) => q.down === ((i + 1) % 60 > 30) && q.x === 200));
  assert.ok(shaky.some((q, i) => q.down !== plain[i].down)); assert.ok(shaky.some(q => q.down && Math.abs(q.x - 200) > 4)); assert.ok(shaky.every(q => !q.down || Math.abs(q.x - 200) <= 20));
});
