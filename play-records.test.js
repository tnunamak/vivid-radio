const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {installPlayRecords} = require("./play-records");

async function site(t, options) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "play-records-"));
  const app = express(); installPlayRecords(app, path.join(dir, "play"), options);
  const server = await new Promise(done => { const s = app.listen(0, "127.0.0.1", () => done(s)); });
  t.after(() => { server.close(); fs.rmSync(dir, {recursive: true, force: true}); });
  const post = (kind, body) => fetch(`http://127.0.0.1:${server.address().port}/play/api/${kind}`, {
    method: "POST", headers: {"content-type": "application/json"}, body: typeof body === "string" ? body : JSON.stringify(body)}).then(r => r.status);
  const read = kind => { try { return fs.readFileSync(path.join(dir, "play", kind + ".jsonl"), "utf8").trim().split("\n").map(l => JSON.parse(l)); } catch { return []; } };
  const get = (kind, key) => fetch(`http://127.0.0.1:${server.address().port}/play/api/${kind}`, {headers: key ? {authorization: "Bearer " + key} : {}});
  return {post, read, get};
}

test("a match and a rating are kept as they were sent", async t => {
  const {post, read} = await site(t);
  const long = Array.from({length: 20000}, (_, i) => [i, "m", 100.5, 200.5]);
  assert.equal(await post("play", {game: "swallow", seed: 7, log: long}), 204);
  assert.equal(await post("feel", {game: "swallow", feel: "hooked"}), 204);
  assert.deepEqual(read("play")[0].log, long);
  assert.equal(read("feel")[0].feel, "hooked");
});

test("nothing else can be written", async t => {
  const {post, read} = await site(t);
  assert.equal(await post("notes", {game: "swallow"}), 404);
  assert.equal(await post("play", {game: "../state"}), 400);
  assert.equal(await post("play", {}), 400);
  assert.equal(await post("play", {game: ["moon"]}), 400);
  assert.equal(await post("play", "{"), 400);
  assert.equal(await post("play", {game: "swallow", log: "x".repeat(1.1e6)}), 413);
  assert.deepEqual(read("play"), []);
});

test("a version is kept by name, and a name with no rules behind it is refused", async t => {
  const {post, read} = await site(t, {rules: path.join(__dirname, "play")});
  assert.equal(await post("play", {game: "lead", version: "lead-early", seed: 7}), 204);
  assert.equal(await post("feel", {game: "lead", feel: "version", chosen: "lead", other: "lead-early", first: "lead-early", second: "lead"}), 204);
  assert.equal(await post("feel", {game: "lead", feel: "version", chosen: null, other: null, first: "lead", second: "lead-early"}), 204);
  for (const version of ["lead-gone", "gone", "moon", "../lead", ["lead"], 4]) assert.equal(await post("play", {game: "lead", version}), 400, String(version));
  assert.equal(await post("feel", {game: "lead", feel: "version", chosen: "lead-gone"}), 400);
  assert.deepEqual([read("play").length, read("feel").length], [1, 2]);
});

test("a match says which edition of the scoring it was played by, or says nothing", async t => {
  const {post, read} = await site(t);
  for (const edition of [undefined, null, 1, 2, 99]) assert.equal(await post("play", {game: "swallow", edition}), 204, String(edition));
  for (const edition of [0, -1, 1.5, 100, "2", [2], {}, true]) assert.equal(await post("play", {game: "swallow", edition}), 400, JSON.stringify(edition));
  assert.deepEqual(read("play").map(q => q.edition), [undefined, null, 1, 2, 99]);
});

test("a flood is refused and the file cannot fill the station's disk", async t => {
  const busy = await site(t, {perMinute: 3, now: () => 0});
  assert.deepEqual(await Promise.all([1, 2, 3, 4].map(() => busy.post("feel", {game: "moon"}))).then(a => a.sort()), [204, 204, 204, 429]);
  const guessed = await site(t, {perMinute: 3, now: () => 0});
  assert.equal((await Promise.all([1, 2, 3, 4].map(() => guessed.get("play")))).filter(r => r.status === 429).length, 1);
  assert.equal(await guessed.post("feel", {game: "moon"}), 204);
  const full = await site(t, {maxBytes: 150});
  const codes = await Promise.all(Array.from({length: 6}, () => full.post("feel", {game: "moon"})));
  assert.ok(codes.includes(507));
  assert.ok(full.read("feel").map(r => JSON.stringify(r) + "\n").join("").length <= 150);
});

test("only the holder of the key can read the records back", async t => {
  const key = "ab".repeat(32), reader = require("node:crypto").createHash("sha256").update(key).digest("hex");
  const {post, get} = await site(t, {reader});
  await post("play", {game: "swallow", seed: 7});
  assert.equal((await get("play")).status, 404);
  assert.equal((await get("play", "cd".repeat(32))).status, 404);
  assert.equal((await get("../state", key)).status, 404);
  assert.equal((await get("feel", key)).status, 404);
  const mine = await get("play", key);
  assert.equal(mine.status, 200);
  assert.equal(JSON.parse(await mine.text()).seed, 7);
});
