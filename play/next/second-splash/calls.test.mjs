import test from "node:test";
import assert from "node:assert/strict";
import { BEGIN, CALL, calls } from "./calls.mjs";
import { start } from "./rules.mjs";
import { goal } from "./shoal.mjs";

const at = level => { const s = start(5, { level, home: true }), call = calls(); call.reset(); return { s, call, next: (events = [], ticks = 1) => { s.tick += ticks; s.events = events; call.tick(s); return call.read(s)?.text; } }; };
const point = who => ({ kind: "scatter", who, home: true });

test("the sea says how many it takes when White leaps for the first time, and only then", () => {
  for (const level of [1, 2, 3, 4]) {
    const { s, next } = at(level);
    assert.equal(next(), undefined); assert.equal(next([{ kind: "leap", who: 1 }]), undefined);
    assert.equal(next([{ kind: "leap", who: 0 }]), undefined); assert.equal(next([], BEGIN), `First to ${goal(s)}!`); assert.equal(next([], CALL), undefined);
    next([{ kind: "leap", who: 0 }]); assert.equal(next([], BEGIN), undefined);
  }
});

test("whoever needs only one more is called out once, White too, and nothing covers it", () => {
  const { s, next } = at(1), last = goal(s) - 1, bring = who => { s.score[who]++; return next([point(who)]); };
  for (let i = 1; i < last; i++) assert.equal(bring(1), undefined, "a rival's point is no news for the whole sea");
  assert.match(bring(1), /^\w+ needs one!$/); assert.match(next([point(0)]), /needs one!$/);
  assert.equal(next([], CALL), undefined); assert.equal(next([point(1)]), undefined, "said twice");
  s.score[0] = last - 1; assert.equal(bring(0), "One more!"); s.over = true; assert.equal(next(), undefined, "it stays over the end");
});

test("each point of White's is said, in three words at most", () => {
  const { s, next } = at(4); s.score[0] = 1; assert.equal(next([point(0)]), "Home!");
  const old = start(5, { level: 4 }), call = calls(); call.reset(); old.events = [{ kind: "leap", who: 0 }, point(0)]; call.tick(old); assert.equal(call.read(old), null, "an old race speaks of homes");
});
