// Riposte played many times over by simulated hands: reading each blow has to beat every habit.
import test from "node:test";
import assert from "node:assert/strict";
import game from "./games/riposte.mjs";
import { play } from "./kit/mind.mjs";

test("fitting the mark to the speed of the blow clearly beats any fixed order, and safe blocks rarely win", () => {
  const total = name => { const w = game.players[name]; let sum = 0, won = 0; for (let n = 0; n < 16; n++) { const { s } = play(game, { seed: n * 97 + 5, skill: .5, hand: game.hand(w), pick: w.pick, seconds: 300 }); sum += s.score; won += s.won ? 1 : 0; } return { sum, won }; };
  const fit = total("planner").sum; for (const name of ["early to late", "always the latest", "middle first"]) assert.ok(fit > total(name).sum * 1.4, name + " " + fit / total(name).sum);
  assert.ok(total("timid").won <= 3);
});
test("one spot every time, or the latest mark in reach every time, falls at least a tenth behind", () => {
  const total = name => { const w = game.players[name]; let sum = 0, won = 0; for (let n = 0; n < 10; n++) { const { s } = play(game, { seed: n * 97 + 5, skill: .7, hand: game.hand(w), pick: w.pick, seconds: 300 }); sum += s.at; won += s.won ? 1 : 0; } return { sum, won }; };
  const fit = total("planner"); for (const name of ["one safe spot", "one late spot", "latest he can hit", "burning first else latest", "fire last of all"]) { const lazy = total(name); assert.ok(lazy.sum * 1.1 <= fit.sum, name + " felled " + lazy.sum + " against " + fit.sum); assert.ok(lazy.won < fit.won, name + " won " + lazy.won); }
});
