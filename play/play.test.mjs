import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { advance, begin, clone, createInput, tuned } from "./kit/run.mjs";
import { Math as exact } from "./kit/maths.mjs";
import { mark, openSession, replay } from "./kit/session.mjs";
import { COMMANDS, createDesk } from "./kit/desk.mjs";
import { play } from "./kit/mind.mjs";
import { TRICKS } from "./kit/tricks.mjs";
import { middle, screen } from "./screen.mjs";
import { CLASSICS, load } from "./games/index.mjs";
import { tray, swapAt, top, LEFT, CELL } from "./games/flush.mjs";
import { createAgent } from "./agent.mjs";
import { createLab } from "./serve.mjs";
const games = await load(), read = name => readFile(new URL(name, import.meta.url), "utf8");

for (const game of games) {
  test(game.name + ": a written-down match plays again to the same end", () => {
    const first = play(game, { seed: 11, skill: .35, seconds: 25 }).record(), again = replay(game, JSON.parse(JSON.stringify(first))).record(); assert.deepEqual(again, first);
  });
  test(game.name + ": a copied match plays on like the original", () => {
    const { s, input } = play(game, { seed: 9, skill: .35, seconds: 6 }), twin = clone(s), other = structuredClone(input); assert.equal(mark(twin), mark(s));
    for (let n = 0; n < 600; n++) for (const [m, i] of [[s, input], [twin, other]]) { if (n % 40 === 0) i.queue.push({ type: n % 80 ? "up" : "down", x: 90 + n % 220, y: 300 + n % 300 }); else i.queue.push({ type: "move", x: 90 + n * 3 % 220, y: 300 + n * 2 % 300 }); advance(game, m, i); m.fx.length = 0; }
    assert.equal(mark(twin), mark(s));
  });
  test(game.name + ": every event has an answer on screen, and every word is short", () => {
    const seen = new Set(); for (const skill of [0, .7]) play(game, { seed: 3, skill, seconds: 30, each: (_, heard) => { for (const e of heard) seen.add(e.kind); } }); seen.delete("end"); for (const kind of seen) assert.equal(typeof game.fx[kind], "function", kind);
    assert.ok(game.how.length < 70 && game.tip.length < 100 && game.name.length < 16); for (const [normal, low, high] of Object.values(game.tune ?? {})) assert.ok(low <= normal && normal <= high);
  });
  test(game.name + ": waits for the first touch, and never acts on a finger the phone took away", () => {
    const s = begin(game, 21), input = createInput(), before = mark({ ...s, real: 0, tick: 0 }); for (let n = 0; n < 2400; n++) advance(game, s, input); assert.equal(mark({ ...s, real: 0, tick: 0 }), before);
    s.fx.length = 0; input.queue.push({ type: "down", x: 200, y: 400 }); advance(game, s, input); for (const y of [430, 470, 520]) { input.queue.push({ type: "move", x: 200, y }); advance(game, s, input); }
    s.fx.length = 0; input.queue.push({ type: "cancel", x: 200, y: 520 }); advance(game, s, input); assert.equal(input.down, false); assert.equal(input.released, false); assert.deepEqual(s.fx.filter(e => (game.letsGo ?? ["leap", "drop", "place", "flick"]).includes(e.kind)), []);
  });
}

// Skill has to pay, a poor run has to end, and no thumb that never looks may come near good
// play. The runs are shared out over every core.
const fair = games.filter(g => !CLASSICS.includes(g.id) && !g.calm), results = await screen(fair.map(g => g.id), { runs: 5, only: /^skill (0|1)$|^skill \.7$|habit/, seconds: 75 });
for (const game of fair) test(game.name + ": playing well pays, playing badly ends, and no habit wins", () => {
  const trials = results[game.id], score = name => middle(trials[name].map(r => r.score)), good = score("skill 1"); assert.ok(good > 1.8 * score("skill 0"), "skill barely changes the score: " + score("skill 0") + " to " + good); assert.ok(trials["skill 0"].filter(r => r.why !== "still going").length >= 3, "nobody ever loses");
  for (const name of Object.keys({ ...TRICKS, ...game.tricks })) assert.ok(score("habit " + name) < good / 2, name + " scores " + score("habit " + name) + " against " + good);
});

test("the rules use only maths that every machine rounds alike", async () => {
  const rules = [...games.map(g => "games/" + g.id + ".mjs"), ...["run", "circles", "tricks", "mind"].map(n => "kit/" + n + ".mjs")];
  const strays = text => { const code = text.replace(/\/\/.*$/gm, ""); return [/\*\*/.test(code) && "**", /\bMath\./.test(code) && !/import \{ Math \} from "\.{1,2}\/(kit\/)?maths\.mjs"/.test(code) && "the browser's Math", /globalThis|Date\.now|performance\.now/.test(code) && "the outside world"].filter(Boolean); };
  for (const file of rules) assert.deepEqual(strays(await read(file)), [], file); assert.deepEqual(strays("const a = Math.sin(1) ** 2;"), ["**", "the browser's Math"]);
  let h = 0; for (let n = 1; n < 4000; n++) { const x = n * .37 - 700; for (const v of [exact.sin(x), exact.cos(x), exact.atan2(x, n - 2000.5), exact.exp(x / 40), exact.log(n / 7), exact.pow(n / 9, 1.45), exact.hypot(x, n), exact.tan(x), exact.cbrt(x)]) for (const c of String(v)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); }
  assert.equal(h, 1860034835);
  for (const [name, ...at] of [["sin", 2.5], ["cos", -9], ["atan2", -3, -4], ["exp", -2.2], ["log", 9], ["pow", 1.3, 2.6], ["cbrt", -5]]) assert.ok(Math.abs(exact[name](...at) - Math[name](...at)) < 1e-14, name);
});
test("only a game's own numbers can be changed, and only as far as it allows", () => {
  const game = { name: "Test", tune: { weight: [2, 1, 3] } }; assert.deepEqual(tuned(game), { weight: 2 }); assert.deepEqual(tuned(game, { weight: 3 }), { weight: 3 }); assert.throws(() => tuned(game, { weight: 4 }), /goes from/); assert.throws(() => tuned(game, { colour: 1 }), /no number/);
  const moon = games.find(g => g.id === "moon"), dark = openSession(moon, { tune: { drain: .15 } }); dark.send("down", 200, 600); dark.pass(12); assert.equal(dark.s.over, true); assert.equal(replay(moon, dark.record()).record().mark, dark.record().mark);
});
test("whatever the page can do, an agent can do", async () => {
  // The page may only reach the lab through commands, so there is nothing it alone can do.
  const page = await read("app.mjs"), used = new Set([...page.matchAll(/\bdesk\.(?!mjs)(\w+)/g)].map(m => m[1])); assert.deepEqual([...used].filter(name => !["do", "settle", "screen", "game", "match", "last", "muted"].includes(name)), []);
  assert.doesNotMatch(page, /desk\.(screen|game|match|last|muted)\s*=[^=]/); assert.doesNotMatch(page, /\.(s|input)\.\w+\s*=[^=]/);
  const act = await createAgent(), known = act({ do: "help" }); for (const name of Object.keys(COMMANDS)) assert.ok(known[name], name);
  const kept = [], agent = await createAgent({ tell: (kind, body) => kept.push([kind, body.game]) }); agent({ do: "open", game: "moon" }); agent({ do: "start", seed: 4 }); agent({ do: "touch", type: "down", x: 200, y: 400 }); agent({ do: "wait", ms: 100 }); agent({ do: "pause" }); assert.throws(() => agent({ do: "touch", type: "move", x: 1, y: 1 }), /showing pause/); agent({ do: "resume" });
  for (let n = 0; n < 400 && agent({ do: "look" }).screen === "play"; n++) agent({ do: "wait", ms: 500 }); const end = agent({ do: "look" }); assert.equal(end.screen, "over"); assert.ok(end.last.why.length > 8); agent({ do: "rate", feel: "fine" }); assert.deepEqual(kept, [["play", "moon"], ["feel", "moon"]]); assert.equal(agent({ do: "games" }).find(g => g.id === "moon").feel, "fine"); agent({ do: "next" }); assert.equal(agent({ do: "look" }).screen, "title");
});
test("an agent can look back and try another future", async () => {
  const act = await createAgent(); assert.equal(act({ do: "games" }).length, games.length); act({ do: "open", game: "leap" }); act({ do: "start", seed: 4 }); act({ do: "save" });
  const up = act({ do: "drag", path: [[200, 400], [200, 540]], ms: 120 }); assert.ok(up.heard.some(e => e.kind === "leap")); assert.ok(act({ do: "wait", ms: 200 }).match.y < -40); assert.equal(act({ do: "load", id: 1 }).match.y, -40); assert.throws(() => act({ do: "fly" }), /Use one of/); assert.throws(() => act({ do: "open", game: "constructor" }), /No game/);
});
test("a page redrawn at any pace plays the same match", async () => {
  const { createMatch } = await import("./kit/match.mjs"), game = games.find(g => g.id === "moon"), tape = JSON.parse(await read("demos/moon.json")), marks = [[1 / 60], [1 / 120, 1 / 30], [.05, .003, .08]].map(paces => { const match = createMatch(game, { recording: tape }); for (let n = 0; !match.finished; n++) match.run(Math.min(paces[n % paces.length], (tape.ticks - match.s.tick) / 120 + 1e-9)); return match.session.record().mark; }); assert.deepEqual(marks, [tape.mark, tape.mark, tape.mark]);
});
test("Full House: a tapped card waits for a tapped square, and a lost finger swaps nothing", () => {
  const session = openSession(games.find(g => g.id === "flush"), { seed: 5 }), { s } = session, go = (type, x, y) => { session.send(type, x, y); session.tick(); }, a = tray(s, 1), w = swapAt(s), card = s.hand[1]; go("down", w.x, w.y); go("cancel", w.x, w.y); assert.equal(s.swaps, 2);
  go("down", a.x, a.y); go("up", a.x, a.y); assert.equal(s.pick, 1); const x = LEFT + CELL * 2.5, y = top(s) + CELL * 1.5; go("down", x, y); go("up", x, y); assert.equal(s.grid[7]?.id, card.id); assert.equal(s.pick, null);
});
test("the server hands out the games, keeps plays, and nothing else", async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); t.after(async () => { lab.close(); await rm(data, { recursive: true }); }); const url = "http://127.0.0.1:" + lab.address().port + "/", post = (kind, body, type = "application/json") => fetch(url + "api/" + kind, { method: "POST", headers: { "content-type": type }, body });
  assert.equal((await fetch(url)).status, 200); for (const g of games) for (const file of ["games/" + g.id + ".mjs", "art/" + g.id + ".webp", "demos/" + g.id + ".json"]) assert.equal((await fetch(url + file)).status, 200, file); for (const p of ["serve.mjs", "agent.mjs", "..%2fpackage.json", "games/..%2fserve.mjs", "%"]) assert.ok((await fetch(url + p)).status >= 400, p);
  assert.equal((await post("play", JSON.stringify({ game: "leap", score: 4 }))).status, 204); assert.equal((await post("play", JSON.stringify({ game: "../x" }))).status, 400); assert.equal((await post("play", "{}", "text/plain")).status, 405); assert.equal((await post("play", "{")).status, 400); assert.equal(JSON.parse(await readFile(join(data, "play.jsonl"), "utf8")).score, 4); await assert.rejects(stat(join(data, "feel.jsonl")));
});
test("every demo and cover belongs to a game", async () => { const ids = games.map(g => g.id).sort(); for (const [dir, end] of [["demos", ".json"], ["art", ".webp"]]) assert.deepEqual((await readdir(new URL(dir, import.meta.url))).filter(f => f.endsWith(end)).map(f => f.slice(0, -end.length)).sort(), ids); });
