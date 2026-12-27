// Which game an opening in the sea shows: what is new here first, then all of them in turn.
import assert from "node:assert/strict";
import test from "node:test";
import { choose, next } from "./next/seen.mjs";
import { SHOWN } from "./next/games.mjs";
import { existsSync, readFileSync } from "node:fs";
import { named } from "./named.mjs";

test("what is new comes first, and then every game has its turn", () => {
  const all = ["a", "b", "c", "d"].map(id => ({ id, fresh: id === "c" })), met = []; let last = null;
  for (let n = 0; n < 5; n++) met.push(last = choose(all, last, !n).id);
  assert.deepEqual(met, ["c", "d", "a", "b", "c"]);
  assert.equal(choose(all, "c", true).id, "d", "the one that was shown last does not come twice, however new it is");
  assert.equal(choose(all.map(q => ({ ...q, fresh: false })), "gone", true).id, "a", "a game that is no longer there leads to the first");
});
test("each of today's games has its picture and its address", () => {
  let last = null; const met = new Set();
  for (const _ of SHOWN) { const it = next(last, false); met.add(last = it.id); assert.ok(it.name); assert.ok(existsSync(new URL(".." + it.picture, import.meta.url)), it.picture); assert.equal(it.page, "/play/?game=" + it.id); for (const head of it.heads) assert.ok(named(readFileSync(new URL(".." + head + (head.endsWith("/") ? "index.html" : ""), import.meta.url), "utf8")).length > 9, head + " names its files"); }
  assert.deepEqual([...met].sort(), SHOWN.map(([id]) => id).sort());
});
