// A match is written down as a seed and a finger. What is written down must play again to the same end.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { load } from "./games/index.mjs";
import { tenth } from "./kit/run.mjs";
import { openSession, replay } from "./kit/session.mjs";

test("a finger a hair left of the edge plays again the same", () => {
  for (const v of [-0, -.01, -.049]) assert.ok(Object.is(tenth(v), 0), String(v)); assert.equal(tenth(-.06), -.1); assert.equal(tenth(12.34), 12.3);
  // Writing minus nought down makes it nought, so rules that can tell them apart would part ways.
  const game = { id: "edge", begin(s) { s.way = 0; }, step(s, i) { if (i.pressed) s.way = 1 / i.x; } }, first = openSession(game); first.send("down", -.01, 400); first.pass(.1);
  const run = first.record(); assert.equal(replay(game, JSON.parse(JSON.stringify(run))).record().mark, run.mark);
});

// The film on a game's first page is a match somebody could have played. When the rules change
// it shows a game that is no longer there, and its cover does too.
const games = await load(), tape = async game => JSON.parse(await readFile(new URL("demos/" + game.id + ".json", import.meta.url), "utf8"));
const end = ({ mark, score, ticks }) => ({ mark, score, ticks }), plays = (game, demo) => assert.deepEqual(end(replay(game, demo).record()), end(demo), "The rules have changed since this demo. Make it and the cover again with shots.mjs.");
for (const game of games) test(game.name + ": the demo still ends as it did when it was made", async () => plays(game, await tape(game)));
test("a demo made by other rules is refused", async () => {
  const moon = games.find(g => g.id === "moon"), demo = await tape(moon);
  assert.throws(() => plays({ ...moon, step: (s, input, dt) => moon.step(s, input, dt * 1.001) }, demo), /rules have changed/);
  assert.throws(() => plays(moon, { ...demo, seed: demo.seed + 1 }), /rules have changed/);
});
