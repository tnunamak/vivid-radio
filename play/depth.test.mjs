import test from "node:test";
import assert from "node:assert/strict";
import { depth } from "./depth.mjs";
import { load } from "./games/index.mjs";
import { TRICKS } from "./kit/tricks.mjs";
import { middle, screen } from "./screen.mjs";
const games = await load();

// A long game is judged on choices instead: one hand, different wishes, whole runs.
for (const game of games.filter(g => g.players)) test(game.name + ": weighing each choice beats every fixed wish, and runs end", async () => {
  const results = await depth(game.id, { runs: 48, seconds: 480 }), mean = name => results[name].reduce((t, r) => t + r.score, 0) / results[name].length, good = mean("planner");
  for (const name of Object.keys(game.players)) if (name !== "planner") assert.ok(good > (name === "greedy" ? 1 : 1.25) * mean(name), name + " scores " + Math.round(mean(name)) + " against " + Math.round(good));
  assert.ok(results.planner.filter(r => r.over).length === 48, "a good run never ends");
  const habits = await screen([game.id], { runs: 5, only: /^skill (0|1)$|habit/, seconds: 75 }), trials = habits[game.id], score = name => middle(trials[name].map(r => r.score)), top = score("skill 1");
  assert.ok(top > 1.8 * score("skill 0"), "skill barely changes the score");
  for (const name of Object.keys({ ...TRICKS, ...game.tricks })) assert.ok(score("habit " + name) < top / 2, name + " scores " + score("habit " + name) + " against " + top);
});
