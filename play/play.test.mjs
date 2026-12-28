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
import { load } from "./games/index.mjs";
import { SHOWN } from "./next/games.mjs";
import { PAIRS } from "./versions/pairs.mjs";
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

test("Pleat: a firefly just set down clings to the water, and a moment later the paper can move it again", () => {
  const pleat = games.find(g => g.id === "pleat"), s = begin(pleat, 5), i = createInput(); s.t = 60; Object.assign(s, { frogs: [], wasps: [], school: 99, more: 99, sting: 99, flies: [{ id: 90, x: 100, y: 400, a: 0, v: 0, gold: false, born: -9, seed: 1 }] });
  const go = n => { while (n--) { s.frogs = []; s.wasps = []; s.meter = 1; advance(pleat, s, i); } }, fold = (from, to) => { i.queue.push({ type: "down", x: from, y: 400 }); go(2); i.queue.push({ type: "move", x: to, y: 400 }); go(2); i.queue.push({ type: "up", x: to, y: 400 }); go(70); return s.flies[0].x; };
  const there = fold(100, 280); assert.ok(there > 260, there); assert.ok(Math.abs(fold(280, 100) - there) < 8, "it moved at once"); go(180); assert.ok(fold(280, 100) < 140, "it never moves again");
});

test("the rules use only maths that every machine rounds alike", async () => {
  const rules = [...games.map(g => "games/" + g.id + ".mjs"), ...PAIRS.flat().filter(name => name.includes("-")).map(name => "versions/" + name + ".mjs"), ...["run", "circles", "tricks", "mind"].map(n => "kit/" + n + ".mjs")];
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
  const page = await read("app.mjs"), used = new Set([...page.matchAll(/\bdesk\.(?!mjs)(\w+)/g)].map(m => m[1])); assert.deepEqual([...used].filter(name => !["do", "settle", "screen", "game", "match", "last", "turn", "muted"].includes(name)), []);
  assert.doesNotMatch(page, /desk\.(screen|game|match|last|turn|muted)\s*=[^=]/); assert.doesNotMatch(page, /\.(s|input)\.\w+\s*=[^=]/);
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
  assert.equal((await fetch(url)).status, 200); for (const g of games) for (const file of ["games/" + g.id + ".mjs", "art/" + g.id + ".webp", "demos/" + g.id + ".json"]) assert.equal((await fetch(url + file)).status, 200, file); for (const file of ["pairs", ...PAIRS.flat().filter(name => name.includes("-"))]) assert.equal((await fetch(url + "versions/" + file + ".mjs")).status, 200, file); for (const p of ["versions/lead-early.json", "serve.mjs", "agent.mjs", "..%2fpackage.json", "games/..%2fserve.mjs", "%"]) assert.ok((await fetch(url + p)).status >= 400, p);
  assert.equal((await post("play", JSON.stringify({ game: "leap", score: 4 }))).status, 204); assert.equal((await post("play", JSON.stringify({ game: "../x" }))).status, 400); assert.equal((await post("play", "{}", "text/plain")).status, 405); assert.equal((await post("play", "{")).status, 400); assert.equal(JSON.parse(await readFile(join(data, "play.jsonl"), "utf8")).score, 4); for (const version of ["lead-gone", "moon", "../lead", ["lead"]]) assert.equal((await post("play", JSON.stringify({ game: "lead", version }))).status, 400, String(version)); await assert.rejects(stat(join(data, "feel.jsonl")));
});
test("every demo and cover belongs to a game", async () => { const ids = games.map(g => g.id); for (const [dir, end, more] of [["demos", ".json", []], ["art", ".webp", [...SHOWN.map(([id]) => id), "river"]]]) assert.deepEqual((await readdir(new URL(dir, import.meta.url))).filter(f => f.endsWith(end)).map(f => f.slice(0, -end.length)).sort(), [...ids, ...more].sort()); });
test("in Pile Up a chain lives while every dropped ball finds its twin first, and a ball let go on gold cannot end it", async () => {
  const { default: pile } = await import("./games/merge.mjs"), q = openSession(pile, { seed: 3 }), { s } = q, floor = s.H - 40, seen = [];
  const pass = n => { for (let i = 0; i < n; i++) for (const e of q.tick()) if (e.kind === "merge") seen.push(e.n); else if (e.kind === "snap") seen.push("over"); }, tap = (k, x) => { Object.assign(s, { now: k }); q.send("down", x, 300); pass(2); q.send("up", x, 300); pass(150); };
  const lie = (k, x, r) => s.list.push({ id: s.id++, k, x, y: floor - r, vx: 0, vy: 0, r, a: 0, born: s.t, pop: 0 });
  // One drop finds its like, and what they become finds its like beside it.
  lie(2, 120, 28); lie(3, 184, 36); tap(2, 120); assert.deepEqual(seen, [1, 2]);
  // The next drop finds its twin first as well, so the chain goes on.
  const clear = () => { s.list.length = 0; }; clear(); lie(1, 200, 21); tap(1, 200); assert.deepEqual(seen, [1, 2, 3]);
  // One that lands on the bare floor ends it, however quick the thumb, and the next merge starts again.
  clear(); tap(0, 262); assert.deepEqual(seen, [1, 2, 3, "over"]); clear(); lie(2, 200, 28); tap(2, 200); assert.deepEqual(seen, [1, 2, 3, "over", 1]);
  // Let go on gold: the twin is knocked away under the falling ball, and the chain lives all the same.
  clear(); lie(1, 200, 21); const twin = s.list.at(-1); Object.assign(s, { now: 1 }); q.send("down", 200, 300); pass(2); q.send("up", 200, 300); pass(2); s.list.splice(s.list.indexOf(twin), 1); pass(200); assert.equal(s.list.length, 1); assert.equal(s.chain, 1);
});

test("Drumskin: let go as a marble lands and it springs up; hold it a moment and it is flung across", () => {
  const drum = games.find(g => g.id === "drum"), throwAfter = held => {
    const s = begin(drum, 5), i = createInput(), at = { x: 110, y: 690 }; s.marbles = s.marbles.slice(0, 1); Object.assign(s.marbles[0], { x: 110, h: 260, vx: 0, vh: 0, air: true });
    i.queue.push({ type: "down", ...at }); for (let n = 0; s.marbles[0].air; n++) { assert.ok(n < 400, "it lands"); advance(drum, s, i); }
    for (let n = 0; n < held * 120; n++) advance(drum, s, i); i.queue.push({ type: "up", ...at }); for (let n = 0; n < 3; n++) advance(drum, s, i); assert.ok(s.marbles[0].vh > 300, "it flies"); return s.marbles[0].vx;
  };
  const up = Math.abs(throwAfter(0)), across = throwAfter(.7); assert.ok(across > 60, across + " across"); assert.ok(up < across * .35, up + " against " + across);
});

test("Moonstring: a near miss pulls the star closer, a far miss does not, and a far star pays more", () => {
  const moon = games.find(g => g.id === "moon"), swing = (reach, star) => { // the string is laid by hand: out to `reach`, and back
    const s = begin(moon, 5), i = createInput(); s.embers = []; const q = { ...s.stars[0], x: 200 + star, y: 400, home: { x: 200 + star, y: 400 }, drift: 0, lit: false, ready: true, born: -9 }; s.stars = [q, { ...q, x: 60, home: { x: 60, y: 400 } }];
    const lay = x => { s.now.fill(200 + x); s.was.fill(200 + x); s.tick = 1; advance(moon, s, i); }; i.queue.push({ type: "down", x: 200, y: 600 }); lay(0); lay(reach); lay(0); const score = s.score; for (let n = 0; n < 60; n++) { s.now.fill(200); s.was.fill(200); advance(moon, s, i); } return { near: q.x - 200, lit: q.lit, score };
  };
  assert.ok(swing(100, 130).near < 115, "a near miss"); assert.equal(swing(30, 130).near, 130, "a far miss"); const close = swing(150, 60), wide = swing(150, 130); assert.ok(close.lit && wide.lit); assert.ok(wide.score > close.score + 5, wide.score + " against " + close.score);
});

test("Pleat: a firefly that was folded over and not eaten stays where the paper put it, and only a fold that moves nothing costs light", () => {
  const pleat = games.find(g => g.id === "pleat"), fold = (flies, from, to) => {
    const s = begin(pleat, 5), i = createInput(); s.t = 60; Object.assign(s, { frogs: [], wasps: [], school: 99, more: 99, sting: 99 }); s.flies = flies.map(([x, y], n) => ({ id: 90 + n, x, y, a: 0, v: 0, gold: false, born: -9, seed: n }));
    const go = n => { while (n--) { s.frogs = []; s.wasps = []; advance(pleat, s, i); } }; i.queue.push({ type: "down", x: from[0], y: from[1] }); go(2); i.queue.push({ type: "move", x: to[0], y: to[1] }); go(2); const light = s.meter; i.queue.push({ type: "up", x: to[0], y: to[1] }); go(90); return { at: s.flies.slice(0, flies.length).map(q => [Math.round(q.x), Math.round(q.y)]), lost: light - s.meter };
  };
  const paired = fold([[100, 400], [280, 420]], [100, 400], [280, 400]), gap = Math.hypot(paired.at[0][0] - paired.at[1][0], paired.at[0][1] - paired.at[1][1]); assert.ok(paired.at[0][0] > 240 && gap < 45, JSON.stringify(paired.at));
  // Flicked against the edge and up, twice without looking, the pond must not end in one pile.
  const pond = [[80, 200], [150, 330], [220, 450], [290, 570], [340, 660]], left = fold(pond, [68, 420], [10, 420]), swept = fold(left.at, [200, 163], [200, 105]), pile = Math.max(...swept.at.map(q => swept.at.filter(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 60).length)); assert.ok(pile <= 2, JSON.stringify(swept.at));
  const far = fold([[100, 700], [160, 560], [240, 600], [330, 650], [350, 500]], [243, 129], [298, 83]).at; assert.ok(far.filter(([x, y]) => x <= 40 || x >= 360 || y <= 134 || y >= 712).length < 2, "they lie on the edge: " + JSON.stringify(far));
  const nothing = fold([[280, 420]], [100, 400], [280, 400]); assert.ok(nothing.lost > paired.lost + .02, nothing.lost + " against " + paired.lost);
});
