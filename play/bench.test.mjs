import test from "node:test";
import assert from "node:assert/strict";
import { SEEDS, judge } from "./bench.mjs";
const run = (stages, build, more = {}) => ({ stages, build, score: stages * 100, seconds: 360, over: true, won: 0, ...more }), many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const KITS = [["a", "b", "c"], ["d", "e", "f"], ["g", "h", "a"], ["b", "e", "i"]];
const deep = () => ({
  planner: many(12, i => run(i % 3 ? 6 : 8, KITS[i % 4], { won: i % 3 ? 0 : 1 })), careless: many(12, i => run(2, [KITS[i % 4][0]])),
  "only a": many(12, () => run(4, ["a"])), "only d": many(12, () => run(4, ["d"])), "habit tap": many(3, () => run(0, [])),
});
const failed = results => judge(results).marks.filter(m => !m.passed).map(m => m.text);

test("A game with real choices keeps every promise", () => assert.deepEqual(failed(deep()), []));
test("Each way of faking depth is caught", () => {
  const spoil = change => { const q = deep(); change(q); return failed(q); };
  assert.ok(spoil(q => { q["only a"] = many(12, () => run(7, ["a"])); }).includes("planning beats every fixed plan"));
  assert.ok(spoil(q => { for (const r of q.planner) r.build = ["a", "b", "c"]; }).includes("nothing is compulsory"));
  assert.ok(spoil(q => { for (const r of q.planner) r.build = ["a", "b", "c"]; }).includes("the best runs differ"));
  assert.ok(spoil(q => { for (const r of q.planner) r.seconds = 80; }).includes("a good run lasts long enough to matter"));
  assert.ok(spoil(q => { q.careless = many(12, () => run(0, [])); }).includes("a careless player gets somewhere and then loses"));
  assert.ok(spoil(q => { q["habit tap"] = many(3, () => run(5, [])); }).includes("no blind habit goes far"));
  assert.ok(spoil(q => { q.planner[3].over = false; }).includes("every run ends"));
});
test("Practice and held matches never share a deal", () => {
  const practice = new Set(many(500, SEEDS.practice)); assert.ok(many(500, SEEDS.held).every(seed => !practice.has(seed)));
});
