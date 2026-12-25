// A match is written down as a seed and a finger. What is written down must play again to the same end.
import test from "node:test";
import assert from "node:assert/strict";
import { tenth } from "./kit/run.mjs";
import { openSession, replay } from "./kit/session.mjs";

test("a finger a hair left of the edge plays again the same", () => {
  for (const v of [-0, -.01, -.049]) assert.ok(Object.is(tenth(v), 0), String(v)); assert.equal(tenth(-.06), -.1); assert.equal(tenth(12.34), 12.3);
  // Writing minus nought down makes it nought, so rules that can tell them apart would part ways.
  const game = { id: "edge", begin(s) { s.way = 0; }, step(s, i) { if (i.pressed) s.way = 1 / i.x; } }, first = openSession(game); first.send("down", -.01, 400); first.pass(.1);
  const run = first.record(); assert.equal(replay(game, JSON.parse(JSON.stringify(run))).record().mark, run.mark);
});
