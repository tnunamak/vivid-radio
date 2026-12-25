import test from "node:test";
import assert from "node:assert/strict";
import { choices, fun } from "./fun.mjs";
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
test("Every run walked away from is reported with its finger, and one that may be carried on says so", () => {
  const match = () => ({ game: {}, s: { woke: true, over: false }, input: {}, send() {}, record: () => ({ game: "x", ticks: 240, log: [1] }) }), told = [], games = [{ id: "short" }, { id: "long", ladder: ["a"] }];
  const desk = createDesk(games, { tell: (kind, q) => told.push([kind, q.quit, q.log, !!q.down]), begin: match }), gone = ["play", true, [1], false];
  desk.do("open", { game: "short" }); desk.do("start"); desk.do("pause"); desk.do("start"); assert.deepEqual(told, [gone]); desk.do("home"); assert.deepEqual(told, [gone, gone]);
  desk.do("open", { game: "long" }); desk.do("start"); desk.do("pause"); desk.do("home"); assert.deepEqual(told.slice(2), [["play", true, [1], true]]); desk.do("open", { game: "long" }); desk.do("start"); assert.deepEqual(told.slice(3), [gone]);
});
test("A long run put down and carried on is one run, and one never picked up again was walked away from", () => {
  const down = (end, long, seed) => run("root", end, long, { quit: true, down: true, seed }); let [g] = fun([down(20, 20, 5), down(500, 40, 5), run("root", 900, 70, { seed: 5 })]); assert.deepEqual([g.runs, g.quits], [1, 0]);
  [g] = fun([down(20, 20, 5), down(500, 40, 5), run("root", 900, 70, { seed: 6 })]); assert.deepEqual([g.runs, g.quits, g.quitAt], [2, 1, 40]);
  [g] = fun([down(20, 20, 5), run("root", 60, 20, { quit: true, seed: 5 })]); assert.deepEqual([g.runs, g.quits], [1, 1]);
});
test("Being chosen over another game counts, and each pair is asked about once", () => {
  assert.deepEqual(fun([run("cake", 60, 60), run("cake", 130, 60), run("moon", 20000, 60)], [{ game: "moon", feel: "again", over: "cake", at: at(3) }]).map(g => [g.game, g.beat, g.lost]), [["moon", 1, 0], ["cake", 0, 1]]);
  let over; const match = () => ({ game: {}, s: { woke: true, get over() { return over; } }, input: {}, send() {}, record: () => ({ score: 1, log: [] }) }), told = [], keep = new Map(), fresh = () => createDesk([{ id: "one" }, { id: "two" }], { keep, tell: (kind, q) => told.push(q), begin: match }); let desk = fresh();
  const finish = game => { over = false; desk.do("open", { game }); desk.do("start"); over = true; desk.settle(); };
  finish("one"); finish("one"); assert.equal(desk.do("look").pair, undefined); finish("two"); assert.deepEqual(desk.do("look").pair, ["one", "two"]);
  desk = fresh(); assert.equal(desk.do("look").pair, undefined); finish("one"); finish("two");
  assert.throws(() => desk.do("prefer", { game: "six" })); desk.do("prefer", { game: "two" }); assert.deepEqual(told.at(-1), { game: "two", feel: "again", over: "one" });
  assert.equal(desk.do("look").pair, undefined); finish("two"); finish("one"); assert.equal(desk.do("look").pair, undefined);
});
test("Blind choices are counted for each pair, and their runs are not the game's own", () => {
  const said = (first, second, chosen) => ({ game: "lead", feel: "version", first, second, chosen, other: chosen && (chosen === first ? second : first), at: at(9) }), feels = [said("lead", "lead-early", "lead"), said("lead-early", "lead", "lead"), said("lead", "lead-early", null)];
  assert.deepEqual(choices(feels), [{ chosen: { lead: 2, "lead-early": 0 }, same: 1, first: 1 }]);
  const [lead, ...more] = fun([run("lead", 60, 60), run("lead", 130, 60, { version: "lead-early" })], feels); assert.deepEqual([lead.runs, lead.feel, lead.beat, more.length], [1, null, 0, 0]);
});
