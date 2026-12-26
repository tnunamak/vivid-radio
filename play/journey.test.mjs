// The run every long game is built on, tried with the smallest game that can have one.
import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./games/index.mjs";
import { createDesk } from "./kit/desk.mjs";
import { deal, offer, places } from "./kit/journey.mjs";
import { play } from "./kit/mind.mjs";
import { random } from "./kit/run.mjs";
import { openSession, replay } from "./kit/session.mjs";

// Touch the glass to score what your cards say. Three stages of ten, then you have won.
const POOL = ["one", "two", "ten", "none"].map(id => ({ id, name: id, line: id }));
const toy = {
  id: "toy", name: "Toy", how: "", tip: "", ladder: ["Each stage asks for more.", "And more."], fx: {},
  begin(s) { Object.assign(s, { worth: 1, stage: 0, got: 0 }); },
  step(s, i) {
    if (i.pressed) { s.got += s.worth; s.score += s.worth; }
    if (s.got < 10 + s.level * 5) return;
    s.got = 0; if (++s.stage === 3) s.win("Done."); else offer(s, { title: "Pick", cards: deal(s, POOL), extra: [{ id: "skip", name: "Skip" }] });
  },
  chosen(s, id) { s.worth += { one: 1, two: 2, ten: 10 }[id] ?? 0; },
};
const tapping = { hand: (s, m) => ({ down: m.n % 20 < 6, x: 200, y: 700 }), seconds: 60 };

test("a run asks, waits for the answer, and can be won", () => {
  const rich = play(toy, { ...tapping, pick: (s, ask) => Math.max(0, ask.cards.findIndex(q => q.id === "ten")) });
  assert.ok(rich.s.won && rich.s.over && rich.s.stage === 3);
  const poor = play(toy, { ...tapping, pick: (s, ask) => ask.cards.length });
  assert.ok(poor.s.won && poor.s.worth === 1 && poor.s.tick > rich.s.tick, "skipping is an answer too");
});
test("a run with choices in it plays again to the same end, on any level", () => {
  const { record } = play(toy, { ...tapping, seed: 9, rung: 2 }), kept = record();
  assert.equal(kept.level, 2); assert.equal(replay(toy, kept).record().mark, kept.mark);
});
test("only a finger that goes down and up on one card chooses it", () => {
  const q = openSession(toy, { seed: 3 }); q.send("wake"); q.tick(); offer(q.s, { title: "Pick", cards: POOL.slice(0, 3) });
  const [a, b] = places(q.s).map(r => [r.x + 40, r.y + 20]), go = (type, [x, y]) => { q.send(type, x, y); q.tick(); }, still = () => assert.ok(q.s.ask);
  go("down", a); go("up", a); still(); // Too soon to have been read.
  q.pass(.5); go("down", a); go("up", b); still(); go("down", a); go("cancel", a); still(); go("down", a); go("move", b); go("move", a); go("up", a); still();
  const held = q.s.t; q.pass(1); assert.equal(q.s.t, held, "the match waits");
  go("down", b); go("up", b); assert.equal(q.s.ask, null); assert.equal(q.s.worth, 3);
});
test("an offer never repeats a card, and is news", () => {
  const s = { r: random(4) }, first = deal(s, [...POOL, { id: "five" }, { id: "six" }], 3).map(q => q.id), then = deal(s, [...POOL, { id: "five" }, { id: "six" }], 3).map(q => q.id);
  assert.equal(new Set(first).size, 3); assert.equal(first.filter(id => then.includes(id)).length, 0);
});
test("winning opens the next level, and a run put down can be picked up", () => {
  const keep = new Map(), desk = createDesk([toy], { keep }), tap = n => { for (let i = 0; i < n; i++) { for (const type of ["down", "up"]) { desk.do("touch", { type, x: 200, y: 700 }); desk.match.pass(.05); } } };
  const finish = () => { while (!desk.match.s.over) { if (desk.match.s.ask) { desk.match.pass(.5); const r = places(desk.match.s)[0]; for (const type of ["down", "up"]) { desk.do("touch", { type, x: r.x + 9, y: r.y + 9 }); desk.match.pass(.05); } } else tap(1); } desk.settle(); };
  desk.do("open", { game: "toy" }); assert.throws(() => desk.do("start", { level: 1 }), /before it/);
  desk.do("start", { seed: 5 }); tap(4); desk.do("pause"); const was = desk.match.record().mark;
  const later = createDesk([toy], { keep: new Map(JSON.parse(JSON.stringify([...keep]))) }); assert.ok(later.do("open", { game: "toy" }).waiting);
  later.do("carry"); assert.equal(later.match.record().mark, was); assert.equal(later.match.s.score, 4);
  desk.do("resume"); finish(); assert.equal(desk.last.climbed, true); assert.equal(desk.do("games")[0].level, 1); assert.equal(desk.do("games")[0].waiting, false);
  desk.do("start"); assert.equal(desk.match.s.level, 1, "again is the level that just opened"); desk.do("start", { level: 0 }); desk.do("start"); assert.equal(desk.match.s.level, 0, "again is otherwise the same level"); desk.do("home"); desk.do("open", { game: "toy" }); desk.do("start"); assert.equal(desk.match.s.level, 1);
  desk.do("home"); keep.set("run:toy", { ...desk.match?.record(), seed: 1, ticks: 1, log: [], mark: "0" }); desk.do("open", { game: "toy" }); assert.throws(() => desk.do("carry"), /older rules/);
});
test("a run that ends just as somebody leaves still counts", () => {
  for (const way of ["home", "next", "choose", "pause"]) {
    const keep = new Map(), told = [], desk = createDesk([toy], { keep, tell: (kind, body) => told.push(body) }); desk.do("open", { game: "toy" }); desk.do("start", { seed: 5 });
    desk.do("touch", { type: "down", x: 200, y: 700 }); desk.match.pass(.3); desk.do("pause"); assert.ok(keep.get("run:toy")); desk.do("resume");
    desk.match.s.score = 50; desk.match.s.win("Won."); desk.do(way);
    if (way === "pause") assert.equal(desk.screen, "over", "a finished run shows how it ended, so Restart cannot throw it away");
    const [it] = desk.do("games"); assert.deepEqual([it.best, it.level, it.waiting, told.length, !!told[0].quit], [50, 1, false, 1, false], way);
  }
});
test("leaving any way keeps a long run, and lets go of the finger that was on the glass", () => {
  for (const way of [desk => desk.do("home"), desk => desk.do("next"), desk => { desk.do("pause"); desk.do("home"); }]) {
    const keep = new Map(), desk = createDesk([toy], { keep }); desk.do("open", { game: "toy" }); desk.do("start", { seed: 5 });
    desk.do("touch", { type: "down", x: 200, y: 700 }); desk.match.pass(.3); assert.ok(desk.match.input.down); way(desk);
    desk.do("open", { game: "toy" }); desk.do("carry"); assert.equal(desk.match.s.score, 1); desk.match.tick(); assert.equal(desk.match.input.down, false);
  }
});
test("a new edition of the scoring starts its own best, level and run, and the old ones stay stored", () => {
  // What a phone already holds today, written before there were editions.
  const run = openSession(toy, { seed: 5 }); run.send("down", 200, 700); run.pass(.3); const held = { "best:toy": 900, "level:toy": 1, "run:toy": { ...run.record(), stamp: "ab".repeat(8) }, phone: "ab".repeat(8), "plays:toy": 7, "feel:toy": "hooked" }, keep = new Map(Object.entries(structuredClone(held)));
  const told = [], lab = game => createDesk([game], { keep, tell: (kind, body) => told.push(body) }), shown = desk => { const [q] = desk.do("games"); return [q.best, q.level, q.waiting, q.plays, q.feel]; };
  const finish = (desk, score) => { desk.do("touch", { type: "down", x: 200, y: 700 }); desk.match.pass(.3); desk.match.s.score = score; desk.match.s.win("Won."); desk.settle(); };
  for (const game of [toy, { ...toy, edition: 1 }]) assert.deepEqual(shown(lab(game)), [900, 1, true, 7, "hooked"]);
  const next = lab({ ...toy, edition: 2 }); assert.deepEqual(shown(next), [0, 0, false, 7, "hooked"]);
  next.do("open", { game: "toy" }); assert.throws(() => next.do("carry"), /no run/); assert.throws(() => next.do("start", { level: 1 }), /before it/); next.do("start", { seed: 5 }); finish(next, 40);
  assert.deepEqual([next.last.beat, next.last.best, next.last.climbed, told.at(-1).edition], [0, 40, true, 2]); assert.deepEqual(shown(next).slice(0, 3), [40, 1, false]);
  next.do("rate", { feel: "hooked" }); assert.deepEqual([told.at(-1).score, told.at(-1).edition], [40, 2]);
  next.do("start"); next.do("touch", { type: "down", x: 200, y: 700 }); next.match.pass(.3); next.do("home"); assert.equal(shown(lab({ ...toy, edition: 2 }))[2], true); assert.deepEqual(shown(lab({ ...toy, edition: 3 })).slice(0, 3), [0, 0, false]);
  for (const name of ["best:toy", "level:toy", "run:toy"]) assert.deepEqual(keep.get(name), held[name], name);
  const first = lab(toy); first.do("open", { game: "toy" }); first.do("carry"); assert.equal(first.match.s.score, 1); finish(first, 950); assert.deepEqual([first.last.beat, keep.get("best:toy"), keep.get("best:toy:2"), told.at(-1).edition], [900, 950, 40, 1]);
});
test("every game's edition is one the site will take", async () => { for (const { id, edition = 1 } of await load()) assert.ok(Number.isInteger(edition) && edition >= 1 && edition <= 99, id); });
