import test from "node:test";
import assert from "node:assert/strict";
import root, { FORKS, GOALS, LONG, THINGS, beats, rootsFor, speedOf, weigh, worth } from "./games/root.mjs";
import { openSession } from "./kit/session.mjs";
import { play } from "./kit/mind.mjs";

// A thumb that lands, drags so far to one side and down, and stays there.
const drag = (q, far, seconds, side = 0) => { const heard = []; if (!q.input.down) { q.send("down", 235, 520); heard.push(...q.tick()); } q.send("move", 235 + side * 60, 528 + far * (side ? 85 : 105)); for (let n = 0; n < seconds * 120; n++) heard.push(...q.tick()); return heard; };
const id = name => THINGS.findIndex(t => t.id === name);
// The fourth pull of a root, with this line, and one danger of our choosing on the way up.
const open = (line = [], kind, deep = 200) => {
  const q = openSession(root, { seed: 4 }); q.tick(); const { s } = q; s.line = line.map(id); s.pot = s.line.reduce((n, t) => n + THINGS[t].kg, 0); s.roots = 2; s.goal = 1e9; s.gap = 170;
  s.paid = s.line.map(t => THINGS[t].kg); s.pulls = 3; Object.assign(s.thing, { k: 3, deep, d: deep, loose: 1, at: 0, paths: [{ tier: 8, side: 0, R: 40, list: kind ? [{ kind, q: 90, crack: 0, gone: false, mad: 0 }] : [] }] }); return q;
};
const has = (heard, kind) => heard.some(e => e.kind === kind);

test("each thing outweighs everything before it on the line", () => { let sum = 0; for (const t of THINGS) { assert.ok(t.kg >= sum * .9, t.id); sum += t.kg; } });
test("the first thing is out within a second of a pull", () => { const q = openSession(root, { seed: 4 }); q.tick(); assert.ok(has(drag(q, 1, 1), "pop")); assert.equal(q.s.line.length, 1); });
test("whoever is in the line really helps to pull", () => {
  const time = line => { const q = open(line); let n = 0; while (!has(drag(q, 1, 1 / 120), "pop") && n++ < 999); return n; };
  assert.ok(time([]) > time(["radish", "boot"])); assert.ok(time(["radish", "boot"]) > time(["radish", "turnip", "piano"]) + 8); assert.ok(speedOf(open(["turnip", "piano", "mammoth"]).s) > 150);
});
test("a stone stops a weak line, a boot kicks one lot and is tired, a strong line bursts it", () => {
  const a = open(); assert.ok(!has(drag(a, 1, 1.4), "pop")); const b = open(["boot", "gnome"], "stone"); assert.ok(has(drag(b, 1, 1.1), "help")); assert.deepEqual(b.s.tired, [id("boot")]); assert.ok(b.s.line.includes(id("boot")));
  const c = open(["turnip", "piano", "mammoth", "chest"], "stone"), heard = drag(c, 1, 1.1); assert.ok(has(heard, "smash") && !has(heard, "help"));
});
test("wasps sting a fast pull, let a slow one by, and a pig eats them", () => {
  const a = open(["radish", "gnome"], "nest"); assert.ok(has(drag(a, 1, 1.2), "sting")); assert.deepEqual(a.s.line, [id("radish")]);
  const b = open(["radish", "gnome"], "nest"); assert.ok(!has(drag(b, .45, 2), "sting")); assert.equal(b.s.line.length, 2);
  const c = open(["pig", "piano"], "nest"), heard = drag(c, 1, 1.3); assert.ok(has(heard, "eaten") && !has(heard, "sting")); assert.deepEqual(c.s.tired, [id("pig")]);
});
test("there are always two sides to choose from, whoever is in the line", () => {
  // Field 3, five of its bigger things up: nothing near in size is left for a second side.
  const q = open(["pig", "piano", "cow", "carriage"]), { s } = q; s.stage = 3; s.pulls = 4; Object.assign(s.thing, { k: 4, d: 20 }); s.thing.paths[0].tier = id("cottage"); assert.ok(has(drag(q, 1, .4), "pop"));
  assert.equal(s.pulls, 5); assert.deepEqual(s.thing.paths.map(p => typeof THINGS[p.tier]?.id), ["string", "string"]);
});
test("the thumb chooses the side until the thing gives", () => {
  const q = openSession(root, { seed: 4 }); q.tick(); drag(q, 1, 1); q.send("up", 235, 625); q.tick(); q.pass(.5); const { s } = q; assert.equal(s.thing.paths.length, 2); q.send("down", 235, 520); q.tick(); q.send("move", 190, 540); q.pass(.1); assert.equal(s.thing.paths[s.thing.at].side, -1); q.send("move", 280, 540); q.pass(.1); assert.equal(s.thing.paths[s.thing.at].side, 1);
});
test("both sides pay the same, do different jobs, and are never missing", () => {
  // Every field, every pull, and lines of neighbours in size wherever they start.
  for (let stage = 1; stage <= 8; stage++) for (let k = 1; k < LONG; k++) for (let low = 0; low + k <= THINGS.length; low++) {
    const q = open(["radish"]), { s } = q, up = Array.from({ length: k }, (_, n) => low + n); s.stage = stage; s.line = up.slice(0, -1); s.pulls = k - 1; Object.assign(s.thing, { k: k - 1, d: 4 }); s.thing.paths[0].tier = up.at(-1); assert.ok(has(drag(q, 1, .3), "pop"));
    const [a, b] = s.thing.paths, where = [stage, k, low].join(); assert.ok(THINGS[a?.tier] && THINGS[b?.tier], where); assert.notEqual(THINGS[a.tier].job, THINGS[b.tier].job, where); assert.ok(!s.line.includes(a.tier) && !s.line.includes(b.tier), where); assert.equal(s.thing.pay, worth(stage, k)); assert.equal(a.list.length, b.list.length);
  }
});
test("a friend who does a job makes the pull worth three, and so does a line that bursts a stone", () => {
  const paid = (line, kind) => { const q = open(line, kind); q.s.thing.pay = 1000; const was = q.s.pot; for (let n = 0; n < 999 && !has(drag(q, 1, 1 / 120), "pop"); n++); return q.s.pot - was; };
  assert.equal(paid(["radish", "boot"], "stone"), 3000); assert.equal(paid(["radish", "gnome"], "stone"), 1000); assert.equal(paid(["radish", "turnip", "piano"], "stone"), 3000);
});
test("from field 3 a whole root falls short unless somebody helped with one of the last two", () => {
  for (let n = 3; n <= 8; n++) { const pays = Array.from({ length: LONG }, (_, k) => worth(n, k)), all = pays.reduce((a, b) => a + b); assert.ok(all * 1.5 < GOALS[n - 1], "field " + n); assert.ok((all + pays[4] * 2) * 1.5 > GOALS[n - 1], "field " + n); }
});
// The same two sides four times over. Only the line differs, and so does the better side.
test("the better side depends on who is in the line", t => {
  const ask = (stage, k, gap, line, tired, left, right) => {
    const q = open(line), { s } = q, side = ([gain, kind], at) => ({ tier: id(gain), side: at, R: 40, list: [150, 70].map(q => ({ kind, q, crack: 0, gone: false, mad: 0 })) }); Object.assign(s, { stage, pulls: k, gap, tired: tired.map(id), paid: line.map((_, n) => worth(stage, n)) });
    Object.assign(s.thing, { k, deep: 205, d: 205, loose: 0, at: -1, pay: worth(stage, k), paths: [side(left, -1), side(right, 1)] }); const to = s.thing.paths[FORKS.answer(s, s.thing.paths)];
    t.diagnostic("field " + stage + " pull " + (k + 1) + " pays " + s.thing.pay + ", " + line.join(" ") + (tired.length ? " (tired: " + tired.join(" ") + ")" : "") + ": " + s.thing.paths.map(p => { const w = weigh(s, p); return p.list[0].kind + "/" + THINGS[p.tier].id + (beats(s, p) ? " x3" : "") + " eyes " + Math.round(w.left) + " value " + w.value.toFixed(2); }).join("  or  ") + " -> " + (to.side < 0 ? "left" : "right")); return to.side;
  };
  const left = ["cow", "nest"], right = ["piano", "stone"];
  const line = ["boot", "gnome", "pig", "chest"];
  assert.equal(ask(3, 4, 170, line, ["boot", "gnome", "chest"], left, right), -1, "only the pig is fresh: spend it on the wasps");
  assert.equal(ask(3, 4, 170, line, ["boot", "pig"], left, right), 1, "only the chest fits: spend it on the stones");
  assert.equal(ask(3, 4, 170, line, ["boot", "pig", "gnome"], left, right), -1, "the chest is all there is: save it for the deeper pull");
  assert.equal(ask(3, 4, 100, line, ["boot", "pig", "gnome"], left, right), 1, "no time to go past slowly: spend it now");
});
test("a mistake costs the last in the line, and an empty line the root", () => { const a = open(["radish"], "nest"), had = a.s.hearts; drag(a, 1, 1.2); assert.equal(a.s.line.length, 0); assert.equal(a.s.hearts, had); const b = open([], "nest"); drag(b, 1, 1.4); assert.equal(b.s.hearts, had - 1); });
test("keeping banks the line and uses a root", () => {
  const q = open(["boot", "pig"]), { s } = q, pot = s.pot, had = s.hearts; q.send("down", 70, 710); q.tick(); q.send("up", 70, 710); q.tick(); assert.equal(s.got, pot); assert.equal(s.hearts, had - 1); assert.equal(s.line.length, 0);
});
test("going far past the goal gives roots back", () => { assert.equal(rootsFor(80, 80), 0); assert.equal(rootsFor(200, 80), 1); assert.equal(rootsFor(501, 80), 2); assert.equal(GOALS.length, 9); });
const run = (wish, seed) => play(root, { seed, seconds: 900, skill: wish.skill ?? .7, hand: root.hand(wish) }).s;
test("every run ends, and a beginner who never keeps still has something", () => { for (const name of ["planner", "beginner", "greedy", "timid"]) for (const seed of [1, 2, 3]) { const s = run(root.players[name], seed); assert.ok(s.over && s.real < 890, name + seed); assert.ok(s.score > 0 || name !== "beginner", name + seed); } });
// Two sides, two dangers each. A friend is in the line who can deal with one of them.
test("on the same ground, going where the line can help beats going where it cannot", t => {
  const go = side => { const q = open(["radish", "gnome", "pig"]), { s } = q, two = kind => [130, 60].map(at => ({ kind, q: at, crack: 0, gone: false, mad: 0 })); Object.assign(s.thing, { at: 0, paths: [{ tier: 8, side: 0, R: 40, list: two(side) }] }); s.gap = 160; for (let n = 0; n < 999; n++) if (has(drag(q, 1, 1 / 120), "pop")) break; return s; };
  const pig = go("nest"), stones = go("stone"), told = q => q.line.length + " in line, eyes " + Math.round(q.gap) + " away after " + q.thing.k + " pulls, " + q.t.toFixed(1) + " s"; t.diagnostic("with help: " + told(pig) + "; without: " + told(stones)); assert.equal(pig.line.length, 4); assert.ok(pig.gap - stones.gap > 60 || stones.line.length < 4, pig.gap + " against " + stones.gap);
});
