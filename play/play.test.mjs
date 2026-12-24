import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { simulate, replay, clone, begin, advance, createInput, finger, random } from "./kit/run.mjs";
import { load, ORIGINALS } from "./games/index.mjs";
import { createSession } from "./agent.mjs";
import { createLab } from "./serve.mjs";
const games = await load(), mid = l => l.sort((a, b) => a - b)[l.length >> 1];
for (const game of games) {
  test(game.name + ": the same finger gives the same match", () => { const log = [], a = simulate(game, 11, .7, { seconds: 60, log }), b = replay(game, { seed: 11, H: 760, log, ticks: a.tick }); assert.deepEqual({ ...b }, { ...a }); });
  test(game.name + ": a copied match plays on like the original", () => {
    const hand = (s, from) => { const input = createInput(), mind = { skill: .5, r: random(3) }; for (let n = 0; n < 900; n++) { finger(input, game.bot(s, mind)); advance(game, s, input); s.fx.length = 0; } return JSON.stringify(s); }, s = begin(game, 9); s.fx.length = 0; const input = createInput(); for (let n = 0; n < 240; n++) { advance(game, s, input); s.fx.length = 0; } assert.equal(JSON.stringify(JSON.parse(JSON.stringify(s))), JSON.stringify(s)); const twin = clone(s); assert.equal(hand(twin), hand(s));
  });
  test(game.name + ": every event has an answer on screen", () => { const seen = new Set(); for (const seed of [3, 4, 5]) for (const skill of [.2, .9]) simulate(game, seed, skill, { seconds: 45, each: s => { for (const e of s.fx) seen.add(e.kind); } }); seen.delete("end"); for (const kind of seen) assert.equal(typeof game.fx[kind], "function", kind); });
  test(game.name + ": says how to play in a few words", () => { assert.ok(game.how.length < 70 && game.tip.length < 100 && game.name.length < 16); });
}
// A game whose score does not follow skill gives a person nothing to get better at.
for (const game of games.filter(g => ORIGINALS.includes(g.id))) test(game.name + ": playing well pays, and playing badly ends", () => {
  const runs = skill => Array.from({ length: 7 }, (_, i) => simulate(game, i * 97 + 5, skill, { seconds: 150 })), low = runs(0), high = runs(.9); assert.ok(mid(high.map(s => s.score)) > 1.8 * mid(low.map(s => s.score)), "skill barely changes the score"); assert.ok(low.filter(s => s.over).length >= 4, "nobody ever loses"); for (const s of low) if (s.over) assert.ok(s.why.length > 8);
});
test("an agent can play, look back, and try another future", async () => {
  const act = await createSession(); assert.equal(act({ do: "games" }).length, games.length); act({ do: "start", game: "leap", seed: 4 }); act({ do: "save" }); const up = act({ do: "drag", path: [[200, 400], [200, 540]], ms: 120 }); assert.ok(up.events.includes("leap")); assert.ok(act({ do: "wait", ms: 200 }).state.y < -40); assert.equal(act({ do: "load", id: 1 }).state.y, -40); assert.throws(() => act({ do: "fly" }), /Use one of/); assert.throws(() => act({ do: "start", game: "constructor" }), /No game/);
});
test("the server hands out the games, keeps plays, and nothing else", async t => {
  const data = await mkdtemp(join(tmpdir(), "lab-")), lab = createLab({ data }); await new Promise(r => lab.listen(0, "127.0.0.1", r)); t.after(async () => { lab.close(); await rm(data, { recursive: true }); }); const url = "http://127.0.0.1:" + lab.address().port + "/", post = (kind, body, type = "application/json") => fetch(url + "api/" + kind, { method: "POST", headers: { "content-type": type }, body });
  assert.equal((await fetch(url)).status, 200); for (const g of games) { assert.equal((await fetch(url + "games/" + g.id + ".mjs")).status, 200); assert.equal((await fetch(url + "art/" + g.id + ".webp")).status, 200); } for (const p of ["serve.mjs", "agent.mjs", "..%2fpackage.json", "games/..%2fserve.mjs", "%"]) assert.ok((await fetch(url + p)).status >= 400, p);
  assert.equal((await post("play", JSON.stringify({ game: "leap", score: 4 }))).status, 204); assert.equal((await post("play", JSON.stringify({ game: "../x" }))).status, 400); assert.equal((await post("play", "{}", "text/plain")).status, 405); assert.equal((await post("play", "{")).status, 400); assert.equal(JSON.parse(await readFile(join(data, "play.jsonl"), "utf8")).score, 4); await assert.rejects(stat(join(data, "feel.jsonl")));
});
