// Two versions of one game, played blind. The person must not learn which is which, must be
// able to leave and come back, and must not disturb the real game they know.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createAgent } from "./agent.mjs";
import { load } from "./games/index.mjs";
import { consentOf } from "./kit/consent.mjs";
import { createDesk } from "./kit/desk.mjs";
import { createMatch } from "./kit/match.mjs";
import { play } from "./kit/mind.mjs";
import { replay } from "./kit/session.mjs";
import { PAIRS, gameOf, loadPairs } from "./versions/pairs.mjs";

// Touch the glass ten times and it is over. Only the present rules have levels to climb.
const rules = (id, more) => ({ id, name: id, how: "Tap.", tip: "", fx: {}, begin(s) { s.taps = 0; }, step(s, i) { if (i.pressed) { s.taps++; s.score += 5; } if (s.taps === 10) s.end("Done."); }, ...more });
const now = rules("toy", { ladder: ["Harder."], step(s, i) { if (i.pressed) { s.taps++; s.score += 5; } if (s.taps === 10) s.win("Won."); } }), old = rules("toy"), other = rules("pip"), otherOld = rules("pip");
const pairs = [{ id: "toy toy-old", game: "toy", rules: { toy: now, "toy-old": old } }, { id: "pip pip-old", game: "pip", rules: { pip: other, "pip-old": otherOld } }];
const tap = (desk, n) => { for (let i = 0; i < n; i++) for (const type of ["down", "up"]) { desk.do("touch", { type, x: 200, y: 400 }); desk.match.pass(.05); if (desk.settle()) return; } };
function lab(chance = 0, keep = new Map()) { const told = [], desk = createDesk([now, other], { pairs, keep, chance: () => chance, tell: (kind, body) => told.push({ kind, ...body }) }); return { desk, told, keep, again: () => lab(1 - chance, new Map(JSON.parse(JSON.stringify([...keep])))) }; }
const both = desk => { for (const side of ["first", "second"]) { desk.do("open", { side }); desk.do("start", { seed: 3 }); tap(desk, 10); } return desk.do("choose"); };

test("play one, play the other, choose, and the next pair is there", () => {
  for (const [chance, first, second] of [[0, "toy", "toy-old"], [.9, "toy-old", "toy"]]) {
    const { desk, told } = lab(chance); assert.deepEqual(desk.do("choose"), { left: 2, of: 2, name: "toy", played: [] });
    assert.throws(() => desk.do("prefer", { side: "first" }), /Play both/); assert.deepEqual(both(desk).played, ["first", "second"]); assert.throws(() => desk.do("prefer", { side: "third" }), /Say/);
    const next = desk.do("prefer", { side: "second" }); assert.deepEqual([next.left, next.name, next.played], [1, "pip", []]);
    assert.deepEqual(told.map(q => q.version), [first, second, undefined]); assert.deepEqual(told.at(-1), { kind: "feel", game: "toy", feel: "version", chosen: second, other: first, first, second });
    both(desk); assert.deepEqual(desk.do("prefer", { side: "neither" }), { left: 0 }); assert.deepEqual([told.at(-1).chosen, told.at(-1).other], [null, null]); assert.throws(() => desk.do("open", { side: "first" }), /no two versions/);
  }
});
test("nothing the desk says tells the two apart", () => {
  const { desk } = lab(), heard = [], ask = (name, more) => heard.push(desk.do(name, more)); ask("choose");
  const seen = {}; for (const side of ["first", "second"]) { ask("open", { side }); ask("start", { seed: 3 }); tap(desk, 3); desk.do("pause"); ask("look"); desk.do("home"); desk.do("choose"); ask("open", { side }); seen[side] = desk.do("look").choose; ask("carry"); tap(desk, 7); ask("look"); ask("choose"); }
  assert.doesNotMatch(JSON.stringify(heard), /toy-old/); const { side: a, played: b, ...first } = seen.first, { side: c, played: d, ...second } = seen.second; assert.deepEqual(first, second); assert.equal(first.waiting, true, "both wait, whichever could before");
});
test("coming back finds the same pair, the same sides and the same run", () => {
  const one = lab(0); one.desk.do("choose"); one.desk.do("open", { side: "first" }); one.desk.do("start", { seed: 3 }); tap(one.desk, 10); one.desk.do("open", { side: "second" }); one.desk.do("start", { seed: 4 }); tap(one.desk, 4); one.desk.do("pause");
  const two = one.again(); assert.deepEqual(two.desk.do("choose").played, ["first"], "putting one down is not having had enough of it"); assert.equal(two.desk.do("open", { side: "second" }).waiting, true);
  two.desk.do("carry"); assert.equal(two.desk.match.s.score, 20); two.desk.do("pause"); assert.deepEqual(two.desk.do("choose").played, ["first", "second"]);
  two.desk.do("prefer", { side: "first" }); assert.equal(two.told.at(-1).chosen, "toy"); assert.equal(two.again().desk.do("choose").name, "pip");
});
test("enough of one is recorded so it can be played again", () => {
  const { desk, told } = lab(0); desk.do("choose"); desk.do("open", { side: "second" }); desk.do("start", { seed: 8 }); assert.deepEqual(desk.do("choose").played, [], "it was never touched");
  desk.do("open", { side: "second" }); desk.do("start", { seed: 8 }); tap(desk, 3); desk.do("choose"); const [run] = told; assert.deepEqual([told.length, run.version, run.quit, run.game], [1, "toy-old", true, "toy"]); assert.equal(replay(old, run).record().mark, run.mark);
  desk.do("open", { side: "first" }); desk.do("start"); desk.match.s.end("Test"); desk.do("pause"); assert.deepEqual(desk.do("choose").played, ["second", "first"], "it ended as somebody paused");
});
test("the real game keeps its own best, run, level and marks", () => {
  const { desk, keep, told } = lab(0); desk.do("open", { game: "toy" }); desk.do("start", { seed: 2 }); tap(desk, 4); desk.do("home"); const before = JSON.stringify(desk.do("games")), run = JSON.stringify(keep.get("run:toy"));
  desk.do("choose"); both(desk); assert.throws(() => desk.do("next")); desk.do("open", { side: "first" }); assert.throws(() => desk.do("rate", { feel: "hooked" })); desk.do("start"); tap(desk, 2); desk.do("home");
  assert.equal(JSON.stringify(desk.do("games")), before); assert.equal(JSON.stringify(keep.get("run:toy")), run); assert.equal(desk.do("look").pair, undefined);
  desk.do("open", { game: "toy" }); desk.do("carry"); tap(desk, 6); assert.deepEqual([desk.last.best, desk.last.climbed, "version" in told.at(-1)], [50, true, false]);
});
test("an agent at a prompt goes through the real pairs with the same commands", async () => {
  const told = [], act = await createAgent({ tell: (kind, body) => told.push(body) }); let at = act({ do: "choose" });
  while (at.left) {
    for (const side of ["first", "second"]) { act({ do: "open", side }); act({ do: "start", seed: 5 }); act({ do: "drag", path: [[200, 600], [200, 610]], ms: 300 }); act({ do: "wait", ms: 500 }); act({ do: "choose" }); }
    at = act({ do: "prefer", side: "first" });
  }
  assert.equal(told.filter(q => q.feel === "version").length, PAIRS.length); for (const run of told.filter(q => q.version)) assert.equal(act({ do: "replay", play: run }).mark, run.mark);
});

// A canvas that takes anything, so a picture that asks the kit for something it lacks fails here.
const canvas = () => new Proxy({}, { get: (own, name) => own[name] ?? (name === "canvas" ? { width: 400, height: 760 } : (...given) => name === "measureText" ? { width: String(given[0]).length * 9 } : canvas()), set(own, name, value) { own[name] = value; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: canvas }) }; // For pictures painted once and kept.
test("every pair is two versions of one listed game, each asked about once", async () => {
  const known = new Set((await load()).map(g => g.id)), all = await loadPairs(); assert.equal(new Set(all.map(q => q.id)).size, all.length);
  for (const names of PAIRS) { assert.equal(new Set(names).size, 2); assert.ok(known.has(gameOf(names[0]))); assert.equal(gameOf(names[0]), gameOf(names[1])); for (const name of names) assert.match(name, /^[a-z]{2,12}(-[a-z]{2,12})?$/); }
  for (const pair of all) for (const game of Object.values(pair.rules)) assert.equal(game.id, pair.game);
});
for (const { rules } of await loadPairs()) for (const [name, game] of Object.entries(rules)) test(name + " runs, draws and plays again with the present kit", async () => {
  const seen = new Set(), run = play(game, { seed: 5, skill: .35, seconds: 40, each: (_, heard) => { for (const e of heard) seen.add(e.kind); } }).record(); assert.equal(replay(game, run).record().mark, run.mark); seen.delete("end"); if (!game.ladder) seen.delete("offer"); assert.ok(run.score > 0);
  for (const kind of seen) if (!["offer", "chosen"].includes(kind)) assert.equal(typeof game.fx[kind], "function", kind);
  const match = createMatch(game, { recording: run }), g = canvas(); while (!match.finished) { match.run(1 / 30); match.draw(g); } assert.ok(match.s.score > 0);
  // The demo it was filmed with, when that is kept beside it, shows the kit still means the same.
  const demo = new URL("versions/" + name + ".json", import.meta.url); if (existsSync(demo)) { const tape = JSON.parse(await readFile(demo, "utf8")); assert.equal(replay(game, tape).record().mark, tape.mark); }
});

test("a choice between two versions is told only when both were played while recording was on", () => {
  for (const [first, second, told] of [[true, true, 1], [false, true, 0], [true, false, 0], [false, false, 0]]) {
    const keep = new Map(), consent = consentOf(keep), it = lab(0, keep), { desk } = it; let known = 0; desk.do("choose");
    for (const [side, on] of [["first", first], ["second", second]]) { consent.turn(on); desk.do("open", { side }); desk.do("start", { seed: 2 }); tap(desk, 4); desk.do("choose"); if (on) known++; }
    consent.turn(true); desk.do("prefer", { side: "first" }); assert.equal(it.told.filter(q => q.feel === "version").length, told, first + " " + second); assert.equal(it.told.filter(q => q.kind === "play").length, known);
  }
});
