import test from "node:test";
import assert from "node:assert/strict";
import { fun } from "./fun.mjs";
import { createDesk } from "./kit/desk.mjs";
const at = second => new Date(1.8e12 + second * 1000).toISOString(), run = (game, end, long, more) => ({ game, at: at(end), ticks: long * 120, ...more });

test("The game people keep starting comes before the one they leave", () => {
  const [top, low] = fun([run("cake", 60, 60), run("cake", 9000, 20, { quit: true }), run("moon", 100, 60), run("moon", 170, 60), run("moon", 240, 65), run("moon", 20000, 60)]);
  assert.deepEqual([top.game, top.longest, top.back, top.again], ["moon", 3, 1, .5]);
  assert.deepEqual([low.game, low.quits, low.quitAt, low.again], ["cake", 1, 20, 0]);
});
test("What somebody says counts before what we counted", () => {
  const plays = [run("moon", 100, 60), run("moon", 170, 60), run("cake", 60, 60)], said = [{ game: "moon", feel: "no", at: at(1) }, { game: "cake", feel: "no", at: at(1) }, { game: "cake", feel: "hooked", at: at(2) }];
  assert.deepEqual(fun(plays, said).map(g => g.game + " " + g.feel), ["cake hooked", "moon no"]);
});
test("A run walked away from is reported once, and one that may be carried on is not", () => {
  const match = () => ({ game: {}, s: { woke: true, over: false }, input: {}, send() {}, record: () => ({ game: "x", ticks: 240, log: [1] }) }), told = [], games = [{ id: "short" }, { id: "long", ladder: ["a"] }];
  const desk = createDesk(games, { tell: (kind, q) => told.push([kind, q.quit, q.log]), begin: match }), gone = ["play", true, null];
  desk.do("open", { game: "short" }); desk.do("start"); desk.do("pause"); desk.do("start"); assert.deepEqual(told, [gone]); desk.do("home"); assert.deepEqual(told, [gone, gone]);
  desk.do("open", { game: "long" }); desk.do("start"); desk.do("pause"); desk.do("home"); assert.equal(told.length, 2); desk.do("open", { game: "long" }); desk.do("start"); assert.equal(told.length, 3);
});
