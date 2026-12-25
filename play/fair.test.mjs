import test from "node:test";
import assert from "node:assert/strict";
import { CLASSICS, load } from "./games/index.mjs";
import { TRICKS } from "./kit/tricks.mjs";
import { middle, screen } from "./screen.mjs";
const games = await load();

// Skill has to pay, a poor run has to end, and no thumb that never looks may come near good
// play. The runs are shared out over every core. A match against somebody is won or lost, not
// scored, so it answers for this in its own test.
const fair = games.filter(g => !CLASSICS.includes(g.id) && !g.calm && !g.players && !g.versus), only = /^skill (0|1)$|^skill \.7$|habit/;
// The score of Little Sun is how far you got, so a clock that stops everybody early hides who plays well.
const FAR = ["sun"], results = { ...await screen(fair.map(g => g.id).filter(id => !FAR.includes(id)), { runs: 5, only, seconds: 75 }), ...await screen(FAR, { runs: 5, only, seconds: 180 }) };
for (const game of fair) test(game.name + ": playing well pays, playing badly ends, and no habit wins", () => {
  const trials = results[game.id], score = name => middle(trials[name].map(r => r.score)), good = score("skill 1"); assert.ok(good > 1.8 * score("skill 0"), "skill barely changes the score: " + score("skill 0") + " to " + good); assert.ok(trials["skill 0"].filter(r => r.why !== "still going").length >= 3, "nobody ever loses");
  for (const name of Object.keys({ ...TRICKS, ...game.tricks })) assert.ok(score("habit " + name) < good / 2, name + " scores " + score("habit " + name) + " against " + good);
});
