const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test(
  "retuning a full station puts playable, newly scored audio next without interrupting live",
  { timeout: 20000 },
  async (t) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "radio-test-"));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const source = execFileSync(
      "ffmpeg",
      ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=65", "-f", "flac", "pipe:1"],
      { maxBuffer: 4000000 },
    );
    const ids = ["a", "b", "c"].map((letter) => letter.repeat(16));
    for (const id of ids) {
      const dir = path.join(root, "tracks", id);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "audio.flac"), source);
      fs.writeFileSync(
        path.join(dir, "meta.json"),
        JSON.stringify({
          id,
          title: id === ids[2] ? "One </script> & Two" : id,
          directive: "private request",
          file: "audio.flac",
          durationSec: 65,
          tags: "folk",
        }),
      );
    }
    fs.writeFileSync(
      path.join(root, "state.json"),
      JSON.stringify({ current: { id: ids[0], startedAt: Date.now() }, queue: ids.slice(1) }),
    );
    const caption =
      "A plucked violin line gives way to a rumbling bass and a high, surprisingly fragile solo.";
    let render;
    const chatModels = [];
    const gateway = http.createServer(async (req, res) => {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      if (req.url.endsWith("/audio/generate")) {
        render = JSON.parse(raw);
        return res.end(source);
      }
      if (req.url.endsWith("/chat/completions")) chatModels.push(JSON.parse(raw).model);
      const song = { title: "The Night Porter", caption, tags: ["club"], lyrics: "[Instrumental]" };
      res.end(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(song) } }],
          data: [{ b64_json: "YWJj" }],
        }),
      );
    });
    gateway.listen(0, "127.0.0.1");
    await once(gateway, "listening");
    t.after(() => gateway.close());
    const child = spawn(process.execPath, ["server.js"], {
      cwd: __dirname,
      env: {
        ...process.env,
        DATA_DIR: root,
        PORT: "0",
        QUEUE_TARGET: "2",
        LLM_MODEL: "next-writer",
        MUSIC_MODEL: "next-renderer",
        AZIZAM_API_KEY: "fixture",
        AZIZAM_BASE: "http://127.0.0.1:" + gateway.address().port,
      },
    });
    t.after(async () => {
      if (child.exitCode === null) {
        child.kill();
        await once(child, "exit");
      }
    });
    child.stderr.pipe(process.stderr);
    const [line] = await once(child.stdout, "data");
    const url = "http://127.0.0.1:" + String(line).match(/listening on :(\d+)/)[1];
    const read = async () => (await fetch(url + "/api/state")).json();
    const tune = async (body) =>
      (
        await fetch(url + "/api/retune", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).json();
    const library = await fetch(url + "/vendor/three-160.min.js");
    assert.equal(library.status, 200);
    assert.match(await library.text(), /THREE/);
    assert.equal((await read()).queue.length, 2);
    await tune({ text: "Porto instrumental only" });
    let state = await read();
    assert.equal(state.history[0].id, ids[2]);
    assert.equal(state.queue[0].id, ids[1]);
    for (let i = 0; i < 100 && !state.station.lastError && !state.retuneStatus.ready; i++) {
      await delay(120);
      state = await read();
    }
    assert.equal(state.station.lastError, null);
    assert.equal(state.current.id, ids[0]);
    assert.equal(state.queue.length, 2);
    assert.equal(state.queue[0].templates[0].title, "Porto");
    assert.equal(state.queue[0].caption, caption);
    assert.equal(render.tags, caption);
    assert.equal(render.model, "next-renderer");
    assert.deepEqual(chatModels.slice(-2), ["next-writer", "next-writer"]);
    const audio = await fetch(url + "/audio/" + state.queue[0].id);
    assert.ok(audio.ok && (await audio.arrayBuffer()).byteLength > 10000);
    const id = ids[2];
    const saved = await fetch(url + "/api/share/" + id, { method: "POST" });
    assert.deepEqual(await saved.json(), { path: "/s/" + id });
    fs.rmSync(path.join(root, "tracks", id), { recursive: true });
    const page = await (await fetch(url + "/s/" + id + "?t=28")).text();
    assert.match(page, /One &lt;\/script&gt; &amp; Two/);
    assert.doesNotMatch(page, /private request/);
    assert.equal(page.match(/property="og:image"/g)?.length, 1);
    assert.doesNotMatch(page, /journey\.jpg/);
    const landing = await (await fetch(url + "/")).text();
    assert.match(landing, /property="og:image" content="https:\/\/jellyfishjam\.vivid\.fish\/journey\.jpg"/);
    const record = JSON.parse(page.match(/id="sharedRecord">(.+?)<\/script>/)[1]);
    assert.equal(record.start, 28);
    assert.equal(record.title, "One </script> & Two");
    const range = await fetch(url + "/audio/" + id + "?replay=1", { headers: { Range: "bytes=0-63" } });
    assert.equal(range.status, 206);
    assert.equal((await range.arrayBuffer()).byteLength, 64);
    assert.equal((await read()).current.id, ids[0]);
    assert.equal(
      (await fetch(url + "/s/missing", { redirect: "manual" })).headers.get("location"),
      "/?expired=1",
    );
    assert.equal((await tune({ text: "Senegalese mbalax", influence: 0 })).directive.influence, 0);
    assert.equal((await read()).directive.influence, 0);
    assert.equal((await tune({ reset: true })).directive.text, "");
    const listenerA = "listener-browser-A";
    const listenerB = "listener-browser-B";
    const join = async (listener) =>
      (await fetch(url + "/api/state", { headers: { "X-Jam-Listener": listener } })).json();
    const vote = async (body) =>
      (
        await fetch(url + "/api/skip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      ).json();
    const airing = (await join(listenerA)).current;
    assert.equal((await join(listenerB)).room.needed, 2);
    assert.equal((await vote({ via: "button" })).skipped, false);
    const first = { listener: listenerA, id: airing.id, startedAt: airing.startedAt };
    assert.equal((await vote(first)).skipped, false);
    assert.equal((await vote(first)).votes, 1);
    assert.equal((await read()).current.id, airing.id);
    assert.equal((await vote({ ...first, listener: listenerB })).skipped, true);
    assert.notEqual((await read()).current.id, airing.id);
    assert.equal((await vote(first)).stale, true);
  },
);

test("the lyric timer never floods the gateway with a whole song at once", async () => {
  // Exercise the actual timer, with a gateway that holds requests open.
  const source = fs.readFileSync(path.join(__dirname, "server.js"), "utf8");
  const timer = source.match(/async function transcribeTimings[\s\S]*?^}/m)[0];
  let active = 0,
    peak = 0;
  const fakeFetch = async () => {
    peak = Math.max(peak, ++active);
    await delay(15);
    active--;
    return { ok: true, json: async () => ({ text: "test" }) };
  };
  const fakeFiles = {
    mkdtempSync() {
      return "scratch";
    },
    rmSync() {},
    readFileSync() {
      return Buffer.alloc(10);
    },
  };
  const transcribe = new Function(
    "fetch",
    "run",
    "fs",
    "CONFIG",
    "path",
    timer + ";return transcribeTimings;",
  )(fakeFetch, async () => {}, fakeFiles, {}, path);
  const segments = await transcribe("fixture.mp3", 21);
  assert.deepEqual(
    segments.map((s) => s.start),
    [0, 4, 8, 12, 16, 20],
  );
  assert.equal(peak, 2);
});

test("the player and film skip estimated lines even when they overlap a transcription match", () => {
  const page = fs.readFileSync(path.join(__dirname, "public/index.html"), "utf8");
  const lookup = page.match(/function lyricLineAt[\s\S]*?^}/m)[0];
  const lineAt = new Function(lookup + ";return lyricLineAt;")();
  const record = {
    timings: [
      { start: 0, end: 12, measured: false },
      { start: 10, end: 15, measured: true },
      { start: 15, end: 19 },
    ],
  };
  assert.equal(lineAt(record, 9), -1);
  assert.equal(lineAt(record, 10), 1);
  assert.equal(lineAt(record, 15), -1);
});

test("a refrain can repeat across windows without pulling an unmatched line into the chorus", () => {
  const { alignLines } = require("./lyric-alignment");
  const lines = alignLines(
    "[Verse]\nSing it again\nA hundred little birds\nThe missing phrase\nSing it again",
    [
      { start: 4, end: 8, text: "sing it again a hundred" },
      { start: 8, end: 12, text: "little birds" },
      { start: 22, end: 26, text: "sing it again" },
    ],
  );
  assert.deepEqual(
    lines.map((l) => l.start),
    [4, 6.4, null, 22],
  );
  assert.equal(lines[1].end, 12);
  assert.equal(lines[2].measured, false);
  assert.equal(
    alignLines("Qué bonito día", [{ start: 2, end: 6, text: "que bonito dia" }])[0].measured,
    true,
  );
});

test("skip needs a majority of active browsers for this airing and a playable successor", () => {
  let clock = 0;
  const room = require("./skip-votes").skipVotes(() => clock);
  const [a, b, c] = ["a", "b", "c"].map((x) => x.repeat(20));
  const live = { id: "song", startedAt: 1 };
  const cast = (listener, ready = true) => room.vote(live, { ...live, listener }, ready);
  for (const id of [a, b, c]) room.snapshot(live, id, true);
  assert.equal(cast(a).skipped, false);
  assert.equal(cast(a).votes, 1);
  assert.equal(cast(b, false).skipped, false);
  assert.equal(cast(c).skipped, true);
  const repeat = { ...live, startedAt: 2 };
  assert.equal(room.snapshot(repeat, a).votes, 0);
  assert.equal(room.vote(repeat, { ...live, listener: a }, true).stale, true);
  room.leave(c);
  assert.equal(room.snapshot(repeat, a).needed, 2);
  clock = 26000;
  assert.equal(room.vote(repeat, { ...repeat, listener: a }, true).stale, true);
  room.snapshot(repeat, a, true);
  assert.equal(room.vote(repeat, { ...repeat, listener: a }, true).skipped, true);
});
