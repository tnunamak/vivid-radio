import test from "node:test";
import assert from "node:assert/strict";
import root, { FORKS, GOALS, THINGS, rootsFor, speedOf } from "./root.mjs";
import { openSession } from "../kit/session.mjs";
import { play } from "../kit/mind.mjs";

// A thumb that lands, drags so far to one side and down, and stays there.
const drag = (q, far, seconds, side = 0) => { const heard = []; if (!q.input.down) { q.send("down", 235, 520); heard.push(...q.tick()); } q.send("move", 235 + side * 60, 528 + far * (side ? 85 : 105)); for (let n = 0; n < seconds * 120; n++) heard.push(...q.tick()); return heard; };
const id = name => THINGS.findIndex(t => t.id === name);
// The fourth pull of a root, with this line, and one danger of our choosing on the way up.
const open = (line = [], kind, deep = 200) => {
  const q = openSession(root, { seed: 4 }); q.tick(); const { s } = q; s.line = line.map(id); s.pot = s.line.reduce((n, t) => n + THINGS[t].kg, 0); s.roots = 2; s.goal = 1e9; s.gap = 170;
  s.pulls = 3; Object.assign(s.thing, { k: 3, deep, d: deep, loose: 1, at: 0, paths: [{ tier: 8, side: 0, R: 40, list: kind ? [{ kind, q: 90, crack: 0, gone: false, mad: 0 }] : [] }] }); return q;
};
const has = (heard, kind) => heard.some(e => e.kind === kind);

test("each thing outweighs everything before it on the line", () => { let sum = 0; for (const t of THINGS) { assert.ok(t.kg >= sum * .9, t.id); sum += t.kg; } });
test("the first thing is out within a second of a pull", () => { const q = openSession(root, { seed: 4 }); q.tick(); assert.ok(has(drag(q, 1, 1), "pop")); assert.equal(q.s.line.length, 1); });
test("whoever is in the line really helps to pull", () => {
  const time = line => { const q = open(line); let n = 0; while (!has(drag(q, 1, 1 / 120), "pop") && n++ < 999); return n; };
  assert.ok(time([]) > time(["radish", "boot"])); assert.ok(time(["radish", "boot"]) > time(["radish", "turnip", "piano"]) + 6); assert.ok(speedOf(open(["radish", "turnip", "piano", "mammoth"]).s) > 150);
});
test("a stone stops a weak line, a boot kicks one lot and is tired, a strong line bursts it", () => {
  const a = open(); assert.ok(!has(drag(a, 1, 1.4), "pop")); const b = open(["boot", "gnome"], "stone"); assert.ok(has(drag(b, 1, 1.1), "help")); assert.deepEqual(b.s.tired, [id("boot")]); assert.ok(b.s.line.includes(id("boot")));
  const c = open(["radish", "turnip", "piano", "mammoth", "chest"], "stone"), heard = drag(c, 1, 1.1); assert.ok(has(heard, "smash") && !has(heard, "help"));
});
test("wasps sting a fast pull, let a slow one by, and a pig eats them", () => {
  const a = open(["radish", "gnome"], "nest"); assert.ok(has(drag(a, 1, 1.2), "sting")); assert.deepEqual(a.s.line, [id("radish")]);
  const b = open(["radish", "gnome"], "nest"); assert.ok(!has(drag(b, .45, 2), "sting")); assert.equal(b.s.line.length, 2);
  const c = open(["pig", "piano"], "nest"), heard = drag(c, 1, 1.3); assert.ok(has(heard, "eaten") && !has(heard, "sting")); assert.deepEqual(c.s.tired, [id("pig")]);
});
test("the thumb chooses the side until the thing gives", () => {
  const q = openSession(root, { seed: 4 }); q.tick(); drag(q, 1, 1); q.send("up", 235, 625); q.tick(); q.pass(.5); const { s } = q; assert.equal(s.thing.paths.length, 2); q.send("down", 235, 520); q.tick(); q.send("move", 190, 540); q.pass(.1); assert.equal(s.thing.paths[s.thing.at].side, -1); q.send("move", 280, 540); q.pass(.1); assert.equal(s.thing.paths[s.thing.at].side, 1);
});
test("a mistake costs the last in the line, and an empty line the root", () => { const a = open(["radish"], "nest"), had = a.s.hearts; drag(a, 1, 1.2); assert.equal(a.s.line.length, 0); assert.equal(a.s.hearts, had); const b = open([], "nest"); drag(b, 1, 1.4); assert.equal(b.s.hearts, had - 1); });
test("keeping banks the line and uses a root", () => {
  const q = open(["boot", "pig"]), { s } = q, pot = s.pot, had = s.hearts; q.send("down", 70, 710); q.tick(); q.send("up", 70, 710); q.tick(); assert.equal(s.got, pot); assert.equal(s.hearts, had - 1); assert.equal(s.line.length, 0);
});
test("going far past the goal gives roots back", () => { assert.equal(rootsFor(80, 80), 0); assert.equal(rootsFor(200, 80), 1); assert.equal(rootsFor(501, 80), 2); assert.equal(GOALS.length, 9); });
const run = (wish, seed) => play(root, { seed, seconds: 900, skill: wish.skill ?? .7, hand: root.hand(wish) }).s, fields = s => s.won ? 9 : s.stage - 1;
test("every run ends, and a beginner who never keeps still has something", () => { for (const name of ["planner", "beginner", "greedy", "timid"]) for (const seed of [2]) { const s = run(root.players[name], seed); assert.ok(s.over && s.real < 890, name + seed); assert.ok(s.score > 0 || name !== "beginner", name + seed); } });
// Two sides, two dangers each. A friend is in the line who can deal with one of them.
test("on the same ground, going where the line can help beats going where it cannot", t => {
  const go = side => { const q = open(["radish", "gnome", "pig"]), { s } = q, two = kind => [130, 60].map(at => ({ kind, q: at, crack: 0, gone: false, mad: 0 })); Object.assign(s.thing, { at: 0, paths: [{ tier: 8, side: 0, R: 40, heft: 0, list: two(side) }] }); s.gap = 160; for (let n = 0; n < 999; n++) if (has(drag(q, 1, 1 / 120), "pop")) break; return s; };
  const pig = go("nest"), stones = go("stone"), told = q => q.line.length + " in line, eyes " + Math.round(q.gap) + " away after " + q.thing.k + " pulls, " + q.t.toFixed(1) + " s"; t.diagnostic("with help: " + told(pig) + "; without: " + told(stones)); assert.equal(pig.line.length, 4); assert.ok(pig.gap - stones.gap > 60 || stones.line.length < 4, pig.gap + " against " + stones.gap);
});
// Eight ways of choosing, twenty runs each. It takes longer than a quick check may.
test("no fixed way to choose a side comes near choosing what the line can answer", { skip: !process.env.BATCH && "a batch: run it with BATCH=1" }, t => {
  const mean = f => { const runs = Array.from({ length: 20 }, (_, n) => run({ fork: f }, n * 97 + 5)), list = runs.map(fields).sort((a, b) => a - b); t.diagnostic(f.padEnd(8) + (list.reduce((a, b) => a + b) / 20).toFixed(2) + " fields, " + runs.filter(s => s.won).length + " won, " + Math.round(runs.reduce((n, s) => n + s.real, 0) / 20) + "s, median " + runs.map(s => s.score).sort((a, b) => a - b)[10]); return list.reduce((a, b) => a + b) / 20; };
  const good = mean("answer"); for (const f of Object.keys(FORKS)) if (f !== "answer") assert.ok(mean(f) < good * .9, f);
});
