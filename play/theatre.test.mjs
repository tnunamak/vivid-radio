// The story has to be true, and has to say where it stops being sure.
import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "./games/index.mjs";
import { play } from "./kit/mind.mjs";
import { pack } from "./kit/tape.mjs";
import { ROOT } from "./files.mjs";
import { rulesFor, stamp } from "./rules.mjs";
import { ask, compare, gather } from "./theatre.mjs";

const [rally] = await load(["rally"]), poor = play(rally, { seed: 3, skill: 0, seconds: 60 }).record(), START = Date.parse("2026-12-20T20:00:00Z"), at = s => new Date(START + s * 1000).toISOString();
// What the site kept before there were visits, and what it keeps now.
const old = { ...poor, edition: 1, fps: 60, jolts: 0, sharp: 2, at: at(100) }, quit = { ...poor, quit: true, why: "", log: null, at: at(200) };
const tick = s => s * 120, visit = (more = [], { phone = "cd".repeat(8), id = "ab".repeat(8), t0 = 0 } = {}) => ({ v: 1, visit: id, phone, n: 0, at: at(t0 + 300), events: [[0, "visit", { clock: START + t0 * 1000, opened: 1, w: 412, h: 785, lens: true }], [50, "rules", { name: stamp() }], [4000, "do", { name: "open", game: "rally", seen: .5, screen: "title" }], [6000, "do", { name: "start", screen: "play" }],
  [6000, "start", { run: 0, game: "rally", edition: 1, seed: poor.seed, height: poor.height, level: 0, best: 0, plays: 1 }], [6000 + poor.ticks / .12, "hand", { run: 0, tick: poor.ticks, log: pack(poor.log), mark: poor.mark }], [6000 + poor.ticks / .12, "end", { run: 0, tick: poor.ticks, score: poor.score, mark: poor.mark, how: "over", why: poor.why }], ...more] });
async function folder(t, { trace = [], play = [] }) { const dir = await mkdtemp(join(tmpdir(), "theatre-")); t.after(() => rm(dir, { recursive: true })); for (const [name, rows] of Object.entries({ trace, play })) await writeFile(join(dir, name + ".jsonl"), rows.map(r => JSON.stringify(r) + "\n").join("")); return dir; }
const told = async (dir, ...a) => JSON.parse(await ask([...a, "--from", dir, "--json"]));

test("old rows still read, with and without a finger", async t => {
  const dir = await folder(t, { play: [old, quit, { game: "check", at: at(1) }] }), [sitting] = await told(dir, "visits"); assert.deepEqual(sitting.matches.map(m => m.how), ["over", "left"]);
  const { facts } = await told(dir, "tell", "last"); assert.ok(facts.some(f => f.kind === "ended" && f.match === 1)); assert.ok(facts.some(f => f.kind === "lost" && f.match === 2)); assert.equal(facts.some(f => f.kind === "unsure"), false);
});
test("a visit is told in order, and what is only guessed is kept apart with its reason", async t => {
  const end = 6000 + poor.ticks / .12, dir = await folder(t, { trace: [visit([[end + 100, "idle", { where: "over", x: 9, y: 9 }], [end + 200, "idle", { where: "over", x: 9, y: 9 }], [end + 300, "idle", { where: "over", x: 9, y: 9 }], [end + 900, "fault", { what: "It broke", where: "app.mjs:1" }], [end + 1000, "hidden"]])] });
  const { facts, guesses } = await told(dir, "tell", "abab"); assert.deepEqual(facts.map(f => f.t), facts.map(f => f.t).toSorted((a, b) => a - b));
  for (const kind of ["visit", "open", "start", "first points", "heart", "ended", "warning", "idle", "fault", "away", "last"]) assert.ok(facts.some(f => f.kind === kind), kind);
  assert.ok(guesses.length && guesses.every(g => g.because)); assert.match(guesses.map(g => g.text).join(), /looked like a button/); assert.match(await ask(["tell", "last", "--from", dir]), /guesses, not checked with anybody/);
});
test("the list of visits says how long each game took to its first picture", async t => {
  const dir = await folder(t, { trace: [visit([[4900, "drawn", { game: "hitch", ms: 1234 }], [4950, "drawn", { game: "\u001b[2J", ms: 5 }], [4960, "drawn", { game: "unfell", ms: 1e300 }]])] });
  assert.deepEqual((await told(dir, "visits"))[0].opened, [{ game: "hitch", ms: 1234 }]); assert.match(await ask(["visits", "--from", dir]), /first picture: hitch 1\.2 s\)/);
  assert.ok((await told(dir, "tell", "abab")).facts.some(f => f.kind === "drawn" && f.text === "hitch showed its first picture after 1.2 s."));
});
test("what a stranger made up neither stops the reader nor steers the terminal", async t => {
  const id = "99".repeat(8), wild = { v: 1, visit: id, phone: id, n: 0, at: at(400), events: [[0, "visit", { clock: 1e300 }], [2, "idle"], [3, "start", { run: 0, game: "rally", version: true, seed: 1, height: 700 }], [1e300, "hidden"], [5, "rules", { name: "../../evil" }]] };
  const row = more => ({ game: "rally", seed: 1, height: 700, ticks: 120, log: [], score: 1, why: "over", at: at(10), ...more });
  const dir = await folder(t, { trace: [visit(), wild], play: [row({ ticks: 1e300 }), row({ ticks: 1e12 }), row({ log: "!" }), row({ log: pack(Array(5001).fill([0, "m", 1, 1])).repeat(9000) }), row({ tune: { gravity: 1e300 } }), row({ version: "../x" }), row({ version: true }), row({ game: ["rally"] }), row({ why: "\u001b[2Jgone\u0007" })] });
  const seen = await ask(["visits", "--from", dir]), all = await ask(["compare", "rally", "--from", dir]); assert.match(seen, /rally/); assert.match(all, /gone/); assert.doesNotMatch(seen + all, /[\u0000-\u0009\u000b-\u001f]/);
  assert.equal(gather({ trace: [wild], play: [] })[0].rules, undefined); await ask(["tell", id, "--from", dir]);
});
test("made-up fingers split over many matches, or from a new phone, leave everybody else readable", async t => {
  const other = "88".repeat(8), bomb = pack(Array(5001).fill([0, "m", 1, 1])).repeat(390), begin = (run, more) => [1, "start", { run, game: "rally", seed: 1, height: 700, ...more }];
  const full = length => ({ v: 1, visit: other, phone: other, n: 0, at: at(500), events: Array.from({ length }, (_, run) => [begin(run), [2, "hand", { run, tick: 9, log: bomb }]]).flat() }), odd = { ...full(1), visit: "77".repeat(8), phone: "77".repeat(8), events: [begin(0, { tune: { speed: 1e300, gravity: null } }), [2, "hand", { run: 0, tick: 9 }]] };
  const few = await folder(t, { trace: [visit(), full(2), odd] }), hoard = await folder(t, { trace: [visit(), full(400), odd] });
  const steer = await folder(t, { trace: [{ ...odd, events: [begin(0, { tune: { "\u001b[2Jspeed": 9 } }), [2, "hand", { run: 0, tick: 9 }]] }] });
  for (const [dir, id] of [[few, "7777"], [steer, "7777"]]) assert.doesNotMatch(await ask(["tell", id, "--from", dir]), /[\u0000-\u0009\u000b-\u001f]/);
  assert.match(await ask(["compare", "rally", "--from", few]), /rally: /); for (const what of [["visits"], ["tell", "abab"]]) assert.match(await ask([...what, "--from", hoard]), /rally|Front Wall/); // Unpacked, the hoard is 700 million steps.
});
test("a match on a page left open for eight days is still told", async () => {
  const late = visit(); late.events = late.events.map(([ms, ...e], i) => [ms + (i > 2 ? 8 * 864e5 : 0), ...e]); assert.equal(gather({ trace: [late], play: [] })[0].runs.length, 1);
});
test("the state at a moment is the state the player had", async t => {
  const dir = await folder(t, { trace: [visit()] }), end = JSON.parse(await ask(["state", "last", "1", "--from", dir])), half = JSON.parse(await ask(["state", "last", "1", String(poor.ticks / 240), "--from", dir]));
  assert.deepEqual([end.sure, end.state.score, end.state.over], ["exact", poor.score, true]); assert.equal(half.state.over, false); await assert.rejects(ask(["state", "last", "7", "--from", dir]), /1 matches/); await assert.rejects(ask(["tell", "zz", "--from", dir]), /No visit/);
});
test("a match is never said to be exact when it is not", async () => {
  assert.equal((await rulesFor({ ...old })).sure, "exact"); assert.equal((await rulesFor({ ...old, mark: "00000000" }, { deep: 1 })).sure, "differs");
});
test("the name of the rules changes with any rule, and with nothing else", async t => {
  const dir = await mkdtemp(join(tmpdir(), "stamp-")); t.after(() => rm(dir, { recursive: true })); for (const part of ["games", "kit", "versions", "next", "heart/river"]) await cp(join(ROOT, part), join(dir, part), { recursive: true });
  assert.equal(stamp(dir), stamp()); await writeFile(join(dir, "app.mjs"), "x"); assert.equal(stamp(dir), stamp()); await writeFile(join(dir, "games/rally.mjs"), (await readFile(join(dir, "games/rally.mjs"), "utf8")) + " "); assert.notEqual(stamp(dir), stamp());
});
test("everybody who played one game is counted once, however often they came", async () => {
  const all = gather({ trace: [visit(), visit([], { id: "12".repeat(8), t0: 9000 }), visit([], { id: "34".repeat(8), phone: "ef".repeat(8), t0: 20000 })], play: [old] }), c = await compare(all, "rally"); assert.deepEqual([c.people, c.unknown, c.runs, c.ended], [2, true, 4, 4]); assert.equal(c.ends[0][1], 4);
});
