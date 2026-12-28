const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { EventEmitter, once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function waitForListening(child, signal) {
  return new Promise((resolve, reject) => {
    let stdout = "", stderr = "";
    const finish = (error, url) => {
      child.stdout.off("data", onData);
      child.stderr?.off("data", onErrorData);
      child.off("close", onClose);
      child.off("error", onError);
      signal?.removeEventListener("abort", onAbort);
      if (error) reject(error); else resolve(url);
    };
    const onData = chunk => {
      stdout += String(chunk);
      const match = stdout.match(/listening on :(\d+)\r?\n/);
      if (match) finish(null, "http://127.0.0.1:" + match[1]);
    };
    const onErrorData = chunk => { stderr += String(chunk); };
    const onError = error => finish(new Error("Station could not start: " + error.message + "\n" + stdout + stderr));
    const onClose = (code, why) => finish(new Error("Station stopped before listening (" + (why ?? code) + "):\n" + stdout + stderr));
    const onAbort = () => finish(new Error("Station did not start before the test ended:\n" + stdout + stderr));
    child.stdout.on("data", onData);
    child.stderr?.on("data", onErrorData);
    child.once("close", onClose);
    child.once("error", onError);
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}

// Wait for the observed state; the enclosing test owns the one overall deadline.
async function untilState(t, read, ready, ms = 100) {
  for (;;) {
    t.signal.throwIfAborted();
    const state = await read();
    if (ready(state)) return state;
    await delay(ms, undefined, { signal: t.signal });
  }
}

test("a station's listening line may arrive in pieces, and an early exit explains why", async () => {
  const { PassThrough } = require("node:stream");
  const fixture = () => Object.assign(new EventEmitter(), { stdout: new PassThrough(), exitCode: null, signalCode: null });
  const child = fixture();
  const address = waitForListening(child);
  child.stdout.write("starting\n[jam] listening on :12");
  child.stdout.write("345\nother output\n");
  assert.equal(await address, "http://127.0.0.1:12345");
  const early = fixture();
  const stopped = waitForListening(early);
  early.stdout.write("startup failed before listening\n");
  early.emit("close", 1, null);
  await assert.rejects(stopped, /startup failed before listening/);
});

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
    let render, writerBrief;
    const chatModels = [];
    const gateway = http.createServer(async (req, res) => {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      if (req.url.endsWith("/models")) return res.end(JSON.stringify({data:[
        {id:"next-renderer",azizam_alias:true,azizam_resolves_to:{audio_generate:"ace-music-v1-flash"}},
        {id:"ace-music-v1-flash",azizam_workflow:true,azizam_workflow_id:"audio.generate.ace-music-v1-flash",
         azizam_intent:"audio.generate",azizam_backend:"comfyui",azizam_manifest_version:"0.1.0",private:"excluded"},
      ]}));
      if (req.url.endsWith("/audio/generate")) {
        res.setHeader("X-Audio-Model","changed-during-draft");
        render = JSON.parse(raw);
        return res.end(source);
      }
      if (req.url.endsWith("/chat/completions")) {
        const {model,messages} = JSON.parse(raw);
        chatModels.push(model);
        if (model === "next-writer" && messages[1].content.includes('"performance":') && !writerBrief) writerBrief = messages[1].content;
      }
      const song = { intent: {effect:"A private musical intention",pitch:0, extra:"excluded"}, title: "The Night Porter", caption, tags: ["club"], lyrics: "[Instrumental]" };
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
        LIBRARY_LOOKUP:"off", AZIZAM_BASE: "http://127.0.0.1:" + gateway.address().port,
      },
    });
    t.after(async () => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill();
        await once(child, "exit");
      }
    });
    child.stderr.pipe(process.stderr);
    const url = await waitForListening(child, t.signal);
    const read = async () => (await fetch(url + "/api/state", {signal:t.signal})).json();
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
    if (!state.station.lastError && !state.retuneStatus.ready)
      state = await untilState(t, read, s => s.station.lastError || s.retuneStatus.ready, 120);
    assert.equal(state.station.lastError, null);
    assert.equal(state.current.id, ids[0]);
    // two fresh songs, plus the song the retune displaced as archive reserve
    assert.equal(state.queue.filter((song) => !song.reserve).length, 2);
    assert.deepEqual(state.queue.filter((song) => song.reserve).map((song) => song.id), [ids[2]]);
    assert.equal(state.studio.ready, 2);
    assert.equal(state.queue[0].templates[0].title, "Porto");
    assert.equal(state.queue[0].caption, caption);
    assert.equal(render.tags, caption);
    const log = JSON.parse(fs.readFileSync(path.join(root,"studio-log.json")));
    const queued = log.find(e=>e.type==="queued" && e.trackId===state.queue[0].id);
    assert.equal(queued.request,"Porto instrumental only");
    assert.equal(queued.instrumental,true);
    assert.equal(queued.durationSec,state.queue[0].durationSec);
    const written = log.find(e=>e.type==="written" && e.attempt===queued.attempt);
    assert.equal(written.effect,"A private musical intention");
    assert.equal(written.pitch,0);
    assert.doesNotMatch(JSON.stringify({render,state}),/private musical intention/);
    assert.doesNotMatch(JSON.stringify(written),/excluded/);
    assert.equal(queued.attempt,state.queue[0].attempt);
    assert.ok(log.some(e=>e.type==="written" && e.attempt===queued.attempt && e.caption===caption));
    const evidencePath = path.join(root,"tracks",queued.trackId,"studio.json");
    const evidence = JSON.parse(fs.readFileSync(evidencePath));
    assert.equal(fs.statSync(evidencePath).mode & 0o777,0o600);
    assert.equal(evidence.attempt,queued.attempt);
    const audit = JSON.parse(require("node:child_process").execFileSync(process.execPath,
      ["scripts/eval/recording.cjs",path.dirname(evidencePath)]));
    assert.equal(audit.evidence,"verified");
    assert.equal(audit.sameDecode,true);
    assert.match(audit.studioVersion,/^jam-[a-f0-9]{16}$/);
    assert.equal(audit.studioVersion,state.studio.studioVersion);
    assert.equal(queued.studioVersion,audit.studioVersion);
    assert.equal(state.queue[0].studioVersion,audit.studioVersion);
    assert.equal(audit.renderer.catalog.resolved,"ace-music-v1-flash");
    assert.equal(audit.renderer.reported,"changed-during-draft");
    assert.ok(Number.isInteger(audit.seed) && audit.seed>=0 && audit.seed<2**32);
    assert.equal(evidence.observed.source.rmsDbfs3s.length,21);
    assert.notEqual(evidence.observed.source.pcmSha256,evidence.observed.master.pcmSha256);
    assert.doesNotMatch(JSON.stringify(state),/changed-during-draft|pcmSha256|rmsDbfs3s/);
    assert.equal(evidence.plan.effect,written.effect);
    assert.equal(evidence.plan.writer,"next-writer");
    assert.equal(evidence.observed.lyrics.status,"instrumental-request");
    assert.equal(evidence.observed.lyrics.matchedLines,null);
    assert.equal(evidence.submitted.duration,evidence.plan.intendedSec+25);
    assert.equal(evidence.plan.writerSeconds, render.duration);
    assert.ok(writerBrief.includes(`"seconds":${render.duration},`));
    const track = state.queue[0];
    assert.equal(evidence.submitted.sha256,require("./studio-evidence").renderDigest({
      model:evidence.submitted.model, duration:evidence.submitted.duration, seed:audit.seed, tags:track.caption, lyrics:track.lyrics,
    }));
    assert.doesNotMatch(JSON.stringify(evidence),/excluded|private request/);
    assert.equal(render.model, "next-renderer");
    assert.deepEqual(chatModels.slice(-2), ["next-writer", "next-writer"]);
    for (const id of [state.queue[0].id, ids[0]]) {
      const {sheet,id:recordingId}=await (await fetch(url+"/api/score/"+id)).json();
      assert.equal(recordingId,id);
      assert.match(sheet.recording,/^[a-f0-9]{64}$/);
      if (id === queued.trackId) assert.equal(sheet.recording,evidence.observed.master.pcmSha256);
      assert.equal(sheet.version,1);
      assert.ok(sheet.durationMs>=60000);
    }
    assert.equal((await fetch(url+"/api/direction-v1/live.mjs")).status,200);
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
    assert.equal((await join(listenerB)).room.needed, 1);
    assert.equal((await vote({ via: "button" })).skipped, false);
    const first = { listener: listenerA, id: airing.id, startedAt: airing.startedAt };
    assert.equal((await vote(first)).skipped, true);
    const next = await join(listenerA);
    assert.notEqual(next.current.id, airing.id);
    assert.equal(next.room.needed, 2);
    assert.equal((await join(listenerB)).room.needed, 1);
    const second = {listener:listenerA,id:next.current.id,startedAt:next.current.startedAt};
    assert.equal((await vote(second)).skipped, false);
    assert.equal((await vote(second)).votes, 1);
    assert.equal((await vote({...second,listener:listenerB})).skipped, true);
    assert.equal((await vote(first)).stale, true);
  },
);

test("the lyric timer never floods the gateway with a whole song at once", async () => {
  // Exercise the actual timer, with a gateway that holds requests open.
  let active = 0,
    peak = 0;
  const fakeFetch = async () => {
    peak = Math.max(peak, ++active);
    await delay(15);
    active--;
    return { ok: true, json: async () => ({ text: "test" }) };
  };
  const transcribe = require("./lyric-timing").createTimer({
    send:fakeFetch, run:async (_,args)=>fs.writeFileSync(args.at(-1),"audio"),
  });
  const segments = await transcribe("fixture.mp3", 21);
  assert.deepEqual(
    segments.map((s) => s.start),
    [0, 6, 12, 18],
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

test("skip counts distinct active browsers for this airing and a playable successor", () => {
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
  assert.equal(room.snapshot(repeat, a).needed, 1);
  clock = 26000;
  // a browser throttled past the presence window can still use its own skip button
  assert.equal(room.vote({ ...repeat, id: "other" }, { ...repeat, listener: a }, true).stale, true);
  assert.equal(room.snapshot(repeat, a).listeners, 0);
  assert.equal(room.vote(repeat, { ...repeat, listener: a }, true).skipped, true);
});

// ---------------------------------------------------------------- station behaviour
// These run the real server.js against fixture songs and a fake gateway.
const NOW = () => Date.now();
const source = execFileSync(
  "ffmpeg",
  ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=3", "-f", "flac", "pipe:1"],
  { maxBuffer: 4000000 },
);
const idOf = (n) => String(n).repeat(16);

// songs: [{id, durationSec?, mtime?}]; stateJson: written as state.json
async function boot(t, { songs, stateJson, env = {}, respond }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "radio-test-"));
  for (const song of songs) {
    const dir = path.join(root, "tracks", song.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "audio.flac"), source);
    const meta = path.join(dir, "meta.json");
    fs.writeFileSync(
      meta,
      JSON.stringify({ id: song.id, title: "Song " + song.id[0], file: "audio.flac", durationSec: song.durationSec ?? 200, tags: "folk", ...song.meta }),
    );
    if (song.mtime) fs.utimesSync(meta, song.mtime / 1000, song.mtime / 1000);
  }
  fs.writeFileSync(path.join(root, "state.json"), JSON.stringify(stateJson));
  const hits = [], pulseHits = [], activity = new EventEmitter();
  const gateway = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if(req.url.endsWith("/models")) return res.writeHead(503).end();
    if(req.url.startsWith("/gateway/v1/")) {
      pulseHits.push(req.url); activity.emit("pulse");
      return res.end(JSON.stringify({workflows:[]}));
    }
    hits.push(req.url); activity.emit("hit");
    if (respond) return respond(req.url, raw, res);
    // never answers well: the point is whether the station asks at all
    res.statusCode = 500;
    res.end("fixture gateway is down");
  });
  gateway.listen(0, "127.0.0.1");
  await once(gateway, "listening");
  t.after(() => gateway.close());
  const child = spawn(process.execPath, ["server.js"], {
    cwd: __dirname,
    env: { ...process.env, DATA_DIR: root, PORT: "0", AZIZAM_API_KEY: "fixture",
      LIBRARY_LOOKUP:"off", AZIZAM_BASE: "http://127.0.0.1:" + gateway.address().port, ...env },
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) { child.kill(); await once(child, "exit"); }
    // Only now: a station that still writes would make this fail and leave the gateway open.
    fs.rmSync(root, { recursive: true, force: true });
  });
  child.stderr.on("data", () => {});
  const url = await waitForListening(child, t.signal);
  const api = async (route, init = {}, listener) =>
    (await fetch(url + route, {
      signal: t.signal, ...init,
      headers: { "Content-Type": "application/json", ...(listener ? { "X-Jam-Listener": listener } : {}) },
    })).json();
  const read = (listener, preview = false) => api("/api/state" + (preview ? "?preview=1" : ""), {}, listener);
  const skip = (listener, airing) =>
    api("/api/skip", { method: "POST", body: JSON.stringify({ listener, id: airing.id, startedAt: airing.startedAt }) });
  const waitForHit = async () => { if (!hits.length) await once(activity, "hit", {signal:t.signal}); };
  const waitForPulse = async () => { if (!pulseHits.length) await once(activity, "pulse", {signal:t.signal}); };
  return { root, hits, pulseHits, read, skip, api, waitForHit, waitForPulse };
}
const lone = "listener-lone-browser";

test("a lone listener skips at once even with an empty studio queue, to the least recently aired song", { timeout: 20000 }, async (t) => {
  const [a, b, c, d] = [1, 2, 3, 4].map(idOf);
  const now = NOW();
  const radio = await boot(t, {
    // d was never aired; c aired long ago; b aired recently; a is on air
    songs: [{ id: a, mtime: now - 4000 }, { id: b, mtime: now - 3000 }, { id: c, mtime: now - 2000 }, { id: d, mtime: now - 1000 }],
    stateJson: {
      current: { id: a, startedAt: now - 20000 }, queue: [],
      history: [{ id: b, airedAt: now - 600000 }, { id: c, airedAt: now - 3600000 }],
      lastSeen: now,
    },
    env: { QUEUE_TARGET: "1" },
  });
  const first = await radio.read(lone);
  assert.deepEqual(first.queue.map((q) => [q.id, q.reserve]), [[d, true], [c, true], [b, true]]);
  assert.equal(first.studio.ready, 0);
  assert.equal(first.studio.backfill, 3);
  assert.deepEqual(first.studio.reserve, { ready: 3, target: 3 });
  assert.equal(first.room.needed, 1);
  const result = await radio.skip(lone, first.current);
  assert.equal(result.skipped, true);
  const after = await radio.read(lone);
  assert.equal(after.current.id, d);
  assert.equal(after.current.firstAir,null); // no reliable provenance for this legacy file
  assert.equal(after.history[0].id, a);
  // the song just skipped goes to the back, and the reserve refills from the archive
  assert.deepEqual(after.queue.map((q) => q.id), [c, b, a]);
  assert.ok(after.queue.every((q) => q.reserve));
});

test("fresh studio music airs before the reserve, which only fills the gap", { timeout: 20000 }, async (t) => {
  const [a, b, c, d, e] = [1, 2, 3, 4, 5].map(idOf);
  const now = NOW();
  const radio = await boot(t, {
    songs: [a, b, c, d, e].map((id, i) => ({ id, mtime: now - 5000 + i * 1000 })),
    stateJson: {
      current: { id: a, startedAt: now - 20000 }, queue: [e],
      history: [{ id: b, airedAt: now - 5000 }, { id: c, airedAt: now - 9000 }, { id: d, airedAt: now - 7000 }],
      lastSeen: now,
    },
    env: { QUEUE_TARGET: "2" },
  });
  const state = await radio.read(lone);
  assert.deepEqual(state.queue.map((q) => [q.id, q.reserve]), [[e, false], [c, true], [d, true]]);
  assert.equal(state.studio.ready, 1);
  assert.equal(state.studio.target, 2);
  assert.equal(state.station.songsReady, 1);
  // backfill is not generated music: the studio still asks the gateway for a fresh song
  await radio.waitForHit();
  assert.ok(radio.hits.length > 0, "generation must not be starved by backfill");
});

test("a song that ends airs the next archive song instead of looping, and loops only when it is alone", { timeout: 20000 }, async (t) => {
  const [a, b] = [1, 2].map(idOf);
  const now = NOW();
  const two = await boot(t, {
    songs: [{ id: a, durationSec: 60 }, { id: b }],
    stateJson: { current: { id: a, startedAt: now - 61000 }, queue: [], history: [], lastSeen: now },
  });
  const state = await two.read(lone);
  assert.equal(state.current.id, b);
  assert.equal(state.history[0].id, a);

  const alone = await boot(t, {
    songs: [{ id: a, durationSec: 60 }],
    stateJson: { current: { id: a, startedAt: now - 61000 }, queue: [], history: [], lastSeen: now },
  });
  const held = await alone.read(lone);
  assert.equal(held.current.id, a);
  assert.ok(held.current.elapsedSec < 60);
  assert.equal(held.current.firstAir,false);
  const refused = await alone.skip(lone, held.current);
  assert.equal(refused.skipped, false);
  assert.equal(refused.reason, "nothing else to play");
});

test("an unplayable queued song is dropped instead of aired", { timeout: 20000 }, async (t) => {
  const [a, b, c] = [1, 2, 3].map(idOf);
  const now = NOW();
  const radio = await boot(t, {
    songs: [{ id: a, durationSec: 60 }, { id: c }],
    stateJson: { current: { id: a, startedAt: now - 61000 }, queue: [b], history: [], lastSeen: now },
  });
  const state = await radio.read(lone);
  assert.equal(state.current.id, c);
  assert.ok(!state.queue.some((q) => q.id === b));
});

test("the shared clock keeps running for a listener who returns within 90 seconds and holds after longer idle", { timeout: 20000 }, async (t) => {
  const [a, b] = [1, 2].map(idOf);
  const now = NOW();
  // returned within the window: the song kept playing the whole time
  const soon = await boot(t, {
    songs: [{ id: a }, { id: b }],
    stateJson: { current: { id: a, startedAt: now - 100000 }, queue: [], history: [], lastSeen: now - 60000 },
  });
  const asked = NOW();
  const back = await soon.read(lone);
  assert.ok(back.serverNow >= asked && back.serverNow <= NOW());
  assert.equal(back.current.id, a);
  assert.equal(back.current.startedAt, now - 100000);
  assert.ok(back.current.elapsedSec > 97, "elapsed " + back.current.elapsedSec);
  assert.equal(back.current.elapsedSec, (back.serverNow - back.current.startedAt) / 1000);

  // gone for half an hour: the song was frozen 90 seconds after the last listener
  const idle = await boot(t, {
    songs: [{ id: a }, { id: b }],
    stateJson: { current: { id: a, startedAt: now - 1800000 - 20000 }, queue: [], history: [], lastSeen: now - 1800000 },
  });
  // looking without listening (preview) must not wake or move the station
  const peek = await idle.read(lone, true);
  assert.equal(peek.studio.stage, "paused");
  assert.equal(peek.studio.audience, false);
  const beforeWake = NOW();
  const woke = await idle.read(lone);
  assert.equal(woke.current.id, a);
  // The clock froze at 110s. The server received the wake between these two readings.
  assert.ok(woke.current.startedAt >= beforeWake - 110000);
  assert.ok(woke.current.startedAt <= woke.serverNow - 110000);
  assert.equal(woke.current.elapsedSec, (woke.serverNow - woke.current.startedAt) / 1000);
  assert.ok(woke.current.elapsedSec > 107, "elapsed " + woke.current.elapsedSec);
  await delay(1100);
  const later = await idle.read(lone);
  assert.ok(later.current.elapsedSec > woke.current.elapsedSec + 0.9);
  assert.equal(later.current.id, woke.current.id);
  assert.equal(later.current.startedAt, woke.current.startedAt);
  assert.ok(Math.abs((later.current.elapsedSec - woke.current.elapsedSec) - (later.serverNow - woke.serverNow) / 1000) < 1e-9);
});

test("the studio makes nothing while nobody listens and says why", { timeout: 20000 }, async (t) => {
  const [a] = [1].map(idOf);
  const now = NOW();
  const radio = await boot(t, {
    songs: [{ id: a }],
    stateJson: { current: { id: a, startedAt: now - 1000 }, queue: [], history: [], lastSeen: now - 600000 },
    env: { QUEUE_TARGET: "2" },
  });
  await radio.waitForPulse();
  await delay(1500, undefined, {signal:t.signal});
  assert.equal(radio.hits.length, 0);
  assert.deepEqual(radio.pulseHits, ["/gateway/v1/workflows"], "beat discovery is not making a song and uploads nothing when absent");
  const quiet = await radio.read(lone, true);
  assert.equal(quiet.studio.stage, "paused");
  assert.equal(quiet.studio.ready, 0);
  assert.equal(quiet.studio.target, 2);
  assert.match(quiet.studio.detail, /no one/);
  // the first listener wakes it; the fake gateway fails, which the studio reports honestly
  await radio.read(lone);
  await radio.waitForHit();
  assert.ok(radio.hits.length > 0);
  const state = await untilState(t, () => radio.read(lone), s => !!s.studio.lastError);
  assert.ok(state.studio.lastError, "failed generation must be visible");
  assert.equal(state.studio.stage, "retrying");
  assert.ok(state.studio.since <= Date.now());
  assert.match(state.studio.detail, /writing service.*500/i);
  assert.equal(state.studio.production.failed, 1);
  assert.equal(state.studio.production.rejected, 0);
  const log = JSON.parse(fs.readFileSync(path.join(radio.root, "studio-log.json")));
  assert.ok(log.some(e => e.type === "failed" && e.stage === "writing" && e.status === 500));
  assert.doesNotMatch(JSON.stringify({state, log}), /fixture gateway is down/);
});

test("hearts belong to a browser, count once, and can be removed from the library", { timeout: 30000 }, async t=>{
  const [a,b]=[idOf(1),idOf(2)];
  const r=await boot(t,{songs:[{id:a},{id:b}],stateJson:{current:{id:a,startedAt:NOW()},history:[{id:b,airedAt:NOW()-300000}]}});
  const vote=(listener,liked)=>r.api("/api/likes",{method:"POST",body:JSON.stringify({id:b,liked})},listener);
  const shelf=(listener)=>r.api("/api/library?sort=liked",{},listener);
  const other="listener-second-browser";
  assert.equal((await vote(lone,true)).likes,1);
  assert.equal((await vote(lone,true)).likes,1);
  assert.equal((await shelf(other)).total,0);
  assert.equal((await vote(other,true)).likes,2);
  assert.equal((await shelf(lone)).tracks[0].likeCount,2);
  assert.equal((await vote(lone,false)).likes,1);
  assert.equal((await vote(lone,false)).likes,1);
  assert.equal((await shelf(lone)).total,0);
  assert.equal((await shelf(other)).tracks[0].id,b);
  assert.equal((await r.api("/api/library?sort=popular&q=FOLK&limit=1")).tracks[0].id,b);
});
test("older recordings leave rotation but remain searchable, playable and shareable",{ timeout: 30000 }, async t=>{
  const ids=Array.from({length:63},(_,i)=>(i+1).toString(16).padStart(16,"0"));
  const now=NOW();
  const r=await boot(t,{songs:ids.map(id=>({id,meta:id===ids.at(-1)?{studioVersion:"jam-test"}:{}})),stateJson:{current:{id:ids[0],startedAt:now-250000},queue:[ids[1]],history:ids.slice(2).map((id,i)=>({id,airedAt:now-(i+1)*300000}))}});
  const old=ids.at(-1);
  assert.ok(fs.existsSync(path.join(r.root,"library",old,"audio.flac")));
  const page=await r.api("/api/library?offset=50&limit=50");
  assert.ok(page.tracks.some(t=>t.id===old));
  assert.deepEqual((await r.api("/api/library?studioVersion=jam-test")).tracks.map(t=>t.id),[old]);
  assert.equal((await r.api("/api/library?studioVersion=legacy")).total,page.total-1);
  assert.equal((await r.api("/api/library?studioVersion=absent")).total,0);
  assert.equal((await r.api("/api/share/"+old,{method:"POST"})).path,"/s/"+old);
  assert.ok(fs.existsSync(path.join(r.root,"shared",old,"audio.flac")));
});
test("a crowd favorite can return as an encore after six other songs",{ timeout: 30000 }, async t=>{
  const ids=Array.from({length:9},(_,i)=>idOf(i+1));
  const now=NOW();
  const r=await boot(t,{songs:ids.map(id=>({id})),stateJson:{current:{id:ids[0],startedAt:now-12000},likes:{[ids[7]]:3,[ids[1]]:9},history:ids.slice(1).map((id,i)=>({id,airedAt:now-(i+1)*300000}))}});
  const air=await r.read(lone);
  assert.equal(air.queue[0].id,ids[7]);
  assert.equal(air.queue[0].encore,true);
  await r.skip(lone,air.current);
  assert.equal((await r.read(lone)).current.id,ids[7]);
});

test("legacy hearts link once without inflating or taking another listener's count",{ timeout: 30000 }, async t=>{
  const a=idOf(1),b=idOf(2);
  const r=await boot(t,{songs:[{id:a},{id:b}],stateJson:{current:{id:a,startedAt:NOW()},likes:{[b]:1},history:[{id:b,airedAt:NOW()-300000}]}});
  const link=listener=>r.api("/api/library/import",{method:"POST",body:JSON.stringify({ids:[b,b,a]})},listener);
  assert.deepEqual((await link(lone)).liked,[b]);
  assert.deepEqual((await link(lone)).liked,[b]);
  assert.deepEqual((await link("listener-second-browser")).liked,[]);
  assert.equal((await r.api("/api/library?sort=liked",{},lone)).tracks[0].likeCount,1);
  assert.equal((await r.api("/api/likes",{method:"POST",body:JSON.stringify({id:b,liked:false})},lone)).likes,0);
});

test("one draft overlaps a blocked recording and retuning discards both", {timeout:25000}, async t=>{
  const audio=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=220:duration=65","-f","flac","pipe:1"],{maxBuffer:4000000});
  let writes=0, renders=0, readings=0, sketches=0;
  const a=idOf(1);
  // Free play can select an instrumental and legitimately skip the sketch.
  const directive={text:"vocal pop",at:NOW(),influence:0,readingVersion:6,
    sound:{essentials:"vocal pop",routes:[{brief:"solo singer",voice:"sung"}]}};
  const r=await boot(t,{songs:[{id:a}],stateJson:{directive,current:{id:a,startedAt:NOW()}},env:{QUEUE_TARGET:"2"},
    respond(url,raw,res){
      if(url.endsWith("/audio/generate")){
        assert.equal(JSON.parse(raw).seed,undefined);
        if(++renders===1)return; // Only retuning can release this render.
        return res.end(audio);
      }
      if(!url.endsWith("/chat/completions"))return res.end(JSON.stringify({data:[{b64_json:"YWJj"}]}));
      const {messages,model}=JSON.parse(raw);
      if(model==="jam-songwriter"){
        sketches++;
        res.writeHead(503);
        return res.end();
      }
      if(messages[0].content.startsWith("You are a record producer")){
        const reading = ++readings === 1 ? {} : {essentials:"An instrumental waltz",lookups:[],routes:[{brief:"Slow waltz",voice:"instrumental"}]};
        return res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(reading)}}]}));
      }
      const song=model==="fast"?{}:messages[0].content.includes("last songwriter")?{decision:"keep"}:{
        intent:{carry:"Triple metre",change:"Piano takes over"},title:"Instrumental "+(++writes),tags:["pop"],
        lyrics:writes<=2 ? "Sing a little louder for me tonight "+writes : "[Instrumental]",
        caption:"A slow acoustic waltz, bowed bass, delicate strings, warm piano and an open instrumental melody."};
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(song)}}]}));
    }});
  const until = ready => untilState(t, () => r.read(lone), ready);
  const held=await until(s=>s.studio.production?.draftReady);
  assert.equal(held.studio.stage,"rendering");
  assert.equal(writes,2);
  assert.equal(sketches,2);
  assert.equal(renders,1);
  assert.equal(held.studio.production.ratio,null);
  await r.api("/api/retune",{method:"POST",body:JSON.stringify({text:"Instrumental only"})});
  const full=await until(s=>s.studio.ready===2 && s.studio.production.draftReady);
  assert.deepEqual(full.queue.filter(x=>!x.reserve).map(x=>x.title),["Instrumental 3","Instrumental 4"]);
  assert.equal(readings,2);
  assert.equal(full.directive.sound.essentials,"An instrumental waltz");
  assert.equal(writes,5);
  assert.equal(sketches,2,"instrumental retune skips the specialist");
  assert.equal(renders,3);
  const log=JSON.parse(fs.readFileSync(path.join(r.root,"studio-log.json")));
  const [first,second]=full.queue.filter(x=>!x.reserve).map(track=>
    log.find(e=>e.type==="written" && e.attempt===track.attempt));
  assert.ok(first.attempt && second.attempt);
  assert.equal(first.previousAttempt,undefined);
  assert.equal(first.carry,undefined);
  assert.equal(second.previousAttempt,first.attempt);
  assert.equal(second.carry,"Triple metre");
  assert.equal(second.change,"Piano takes over");
  assert.equal(full.studio.production.completed,2);
  assert.ok(full.studio.production.producedSec>=120 && full.studio.production.ratio>1);
  // A full audio queue can hold one text draft. Its turn only comes after playback advances.
  await r.skip(lone,full.current);
  const refilled=await until(s=>s.studio.ready===2 && s.studio.production.draftReady && s.current.id===full.queue[0].id);
  assert.deepEqual(refilled.queue.filter(t=>!t.reserve).map(t=>t.title),["Instrumental 4","Instrumental 5"]);
  assert.equal(renders,4);
  assert.equal(writes,6);
});

test("a rejected draft reports a safe reason and never reaches recording", {timeout:12000}, async t=>{
  let writes=0;
  const a=idOf(1);
  // Exercise lyric rejection on a vocal draft. Free play can legitimately
  // select a wordless arrangement before the lyric reviewer ever runs.
  const directive={text:"a sung ballad",at:NOW(),influence:0,readingVersion:6,
    sound:{essentials:"a sung ballad",routes:[{brief:"solo singer",voice:"sung"}]}};
  const r=await boot(t,{songs:[{id:a}],stateJson:{directive,current:{id:a,startedAt:NOW()}},env:{QUEUE_TARGET:"1"},
    respond(url,raw,res){
      const {messages,model}=JSON.parse(raw);
      const reply=model==="fast"?{}:messages[0].content.includes("last songwriter")?
        {decision:"revise",focus:"lyrics",direction:"private unpublished text"}:
        {...require("./songs/dont-make-me-say-it-for-you.json"),lyrics:"Unreleased line "+(++writes)};
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(reply)}}]}));
    }});
  const s = await untilState(t, () => r.read(lone), s => s.studio.production.rejected);
  assert.equal(s.studio.production.completed,0);
  assert.equal(s.studio.production.ratio,null);
  assert.match(s.studio.production.lastIssue,/Lyrics/);
  assert.doesNotMatch(JSON.stringify(s),/private unpublished text/);
  const log = JSON.parse(fs.readFileSync(path.join(r.root,"studio-log.json")));
  const failure = log.find(e=>e.type==="rejected");
  assert.match(failure.reason,/private unpublished text/);
  assert.ok(log.some(e=>e.attempt===failure.attempt && e.type==="revision"));
  assert.ok(!r.hits.includes("/v1/audio/generate"));
});

test("archive reserve prefers the current tuning, after fresh songs and encores, without breaking repeat protection", { timeout: 20000 }, async (t) => {
  const [a, unrelated, compatible, recent, fresh, encore] = [1, 2, 3, 4, 5, 6].map(idOf);
  const fillers = ["7", "8", "9", "a", "b", "c"].map((x) => x.repeat(16));
  const now = NOW();
  const tuningAt = now - 60000;
  const radio = await boot(t, {
    songs: [
      { id: a, mtime: now - 5000, meta: { tuningAt, directive: "Senegalese mbalax sabar", tags: ["mbalax", "sabar"], caption: "Sabar drums and mbalax guitar on air" } },
      // never aired and newest: the old neutral order would lead the reserve with this
      { id: unrelated, mtime: now - 1000, meta: { directive: "sleep drone", tags: ["ambient", "drone"], caption: "A slow synth wash with no pulse" } },
      // aired long ago, made for different words, but tags/caption fit the tuning
      { id: compatible, mtime: now - 4000, meta: { tuningAt: tuningAt - 999999, directive: "Dakar dancefloor", tags: ["mbalax", "sabar", "percussion"], caption: "Sabar drums over bright mbalax guitar" } },
      // exact same directive, but aired within the last six: repeat protection caps it
      { id: recent, mtime: now - 3000, meta: { tuningAt: tuningAt - 888888, directive: "Senegalese mbalax sabar", tags: ["mbalax", "sabar"], caption: "Another sabar and mbalax take" } },
      { id: fresh, mtime: now - 2000, meta: { tuningAt, directive: "Senegalese mbalax sabar", tags: ["mbalax"], caption: "Fresh mbalax for this tuning" } },
      { id: encore, mtime: now - 6000, meta: { directive: "harbor folk", tags: ["folk"], caption: "A harbor folk ballad" } },
    ],
    stateJson: {
      current: { id: a, startedAt: now - 20000 }, queue: [fresh],
      directive: { text: "Senegalese mbalax sabar", by: "fixture", at: tuningAt, readingVersion: 2, soundStatus: "ready" },
      likes: { [encore]: 3 },
      history: [
        { id: recent, airedAt: now - 300000 },
        ...fillers.map((id, i) => ({ id, airedAt: now - (i + 2) * 300000 })),
        { id: compatible, airedAt: now - 3600000 },
        { id: encore, airedAt: now - 7200000 },
      ],
      lastSeen: now,
    },
    env: { QUEUE_TARGET: "1", RESERVE_TARGET: "4" },
  });
  const state = await radio.read(lone);
  // fresh first, then the encore, then the tuning-compatible archive song;
  // the unrelated never-aired song and the just-aired same-directive song wait
  assert.deepEqual(state.queue.map((q) => [q.id, q.reserve]),
    [[fresh, false], [encore, true], [compatible, true], [unrelated, true]]);
  assert.equal(state.queue[1].encore, true);
  assert.ok(!state.queue.some((q) => q.id === recent));
});

test("free play keeps neutral reserve order, defers exact duplicates, and never strands on duplicates alone", { timeout: 20000 }, async (t) => {
  const [a, x, y, z] = [1, 2, 3, 4].map(idOf);
  const now = NOW();
  const duplicate = { tags: ["ambient", "drone"], caption: "The same synth wash, take two" };
  const radio = await boot(t, {
    songs: [
      { id: a, mtime: now - 5000, meta: { tags: ["mbalax", "sabar"], caption: "Sabar drums on air" } },
      { id: x, mtime: now - 1000, meta: { ...duplicate } },
      { id: y, mtime: now - 2000, meta: { ...duplicate } },
      // matches what is on air, but with no directive there is no tuning to prefer it by
      { id: z, mtime: now - 3000, meta: { tags: ["mbalax", "sabar"], caption: "Sabar drums from the archive" } },
    ],
    stateJson: {
      current: { id: a, startedAt: now - 20000 }, queue: [],
      history: [{ id: z, airedAt: now - 3600000 }],
      lastSeen: now,
    },
    env: { QUEUE_TARGET: "1" },
  });
  const state = await radio.read(lone);
  // neutral least-recently-aired order, except the exact duplicate of x waits behind z
  assert.deepEqual(state.queue.map((q) => q.id), [x, z, y]);

  // duplicates alone still fill the reserve instead of stranding the station
  const only = await boot(t, {
    songs: [
      { id: a, mtime: now - 5000 },
      { id: x, mtime: now - 1000, meta: { ...duplicate } },
      { id: y, mtime: now - 2000, meta: { ...duplicate } },
    ],
    stateJson: { current: { id: a, startedAt: now - 20000 }, queue: [], history: [], lastSeen: now },
    env: { QUEUE_TARGET: "1", RESERVE_TARGET: "2" },
  });
  assert.deepEqual((await only.read(lone)).queue.map((q) => q.id), [x, y]);
});

test("private Back restarts, then walks aired songs even as the live history moves", () => {
  const page = fs.readFileSync("public/index.html","utf8");
  const choose = new Function(page.match(/function previousChoice[\s\S]*?^}/m)[0]+";return previousChoice")();
  const live={id:"now",startedAt:12}, a={id:"A",airedAt:8}, b={id:"B",airedAt:4};
  const history=[{id:"unplayed"},a,b];
  const restart=choose(live, history, 3);
  assert.deepEqual(restart,[live,a,b]);
  assert.deepEqual(choose(live, history, 0),[a,b]);
  const back=choose(live, [live,...history], 0, restart);
  assert.deepEqual(back,[a,b]);
  assert.deepEqual(choose(a, [], 0, back),[b]);
  assert.equal(choose(b, history, 0),null);
  assert.deepEqual(choose(b, history, 20),[b]);
});

test("installing or updating the offline player cannot force a second navigation", () => {
  const page = fs.readFileSync("public/index.html","utf8");
  const worker = fs.readFileSync("public/sw.js","utf8");
  assert.match(page, /navigator\.serviceWorker\.register\(/);
  assert.doesNotMatch(page, /location\.reload\s*\(/);
  assert.doesNotMatch(worker, /\.navigate\s*\(/);
});

test("first airing follows broadcast evidence across a skip, saved draft and encore", { timeout: 30000 }, async t=>{
  const [a,b,c]=[1,2,3].map(idOf);
  const r=await boot(t,{songs:[{id:a},{id:b},{id:c}],stateJson:{
    queue:[a],history:[{id:b,airedAt:null,savedBeforeAir:true},{id:c,airedAt:NOW()-600000}],lastSeen:NOW()}});
  let s=await r.read(lone);
  for(const [id,firstAir] of [[a,true],[b,true],[c,false]]){
    assert.equal(s.current.id,id);
    assert.equal(s.current.firstAir,firstAir);
    const persisted=JSON.parse(fs.readFileSync(path.join(r.root,"state.json")));
    assert.equal(persisted.current.firstAir,firstAir);
    if(id===c)break;
    assert.equal((await r.skip(lone,s.current)).skipped,true);
    s=await r.read(lone);
  }
});

test("a capped half-room vote works even when most of the audience is passive", () => {
  const room = require("./skip-votes").skipVotes(() => 0);
  const current = {id:"live",startedAt:1};
  const listeners = Array.from({length:100}, (_,i)=>String(i).padStart(16,"0"));
  for (const [i,id] of listeners.entries()) {
    const needed = [1,1,2,2,3,3][i] ?? 4;
    assert.equal(room.snapshot(current,id,true).needed,needed);
  }
  for (const [i,listener] of listeners.slice(0,4).entries()) {
    const result = room.vote(current,{...current,listener},true);
    assert.equal(result.skipped,i===3);
  }
});

test("a pair shares immediate skips without letting one browser run through the queue",()=>{
  let now=0;
  const room=require("./skip-votes").skipVotes(()=>now);
  const a="a".repeat(20), b="b".repeat(20);
  const current={id:"live",startedAt:1};
  const tap=listener=>room.vote(current,{...current,listener},true);
  room.snapshot(current,b,true);
  assert.ok(tap(a).skipped);
  current.startedAt++;
  room.leave(a);
  assert.equal(tap(a).skipped,false);
  assert.equal(tap(a).votes,1);
  assert.equal(room.snapshot(current,b).needed,1);
  assert.ok(tap(b).skipped);
  current.startedAt++;
  now=59999;
  room.snapshot(current,b,true);
  assert.equal(tap(a).skipped,false);
  now++;
  assert.equal(room.snapshot(current,a).needed,1);
  assert.ok(tap(a).skipped);
  current.startedAt++;
  room.leave(b);
  assert.ok(tap(a).skipped);
  current.startedAt++;
  assert.ok(tap(a).skipped);
});

test("sharing the displayed record cannot borrow the live cue or let a late request win",async()=>{
  const elements = new Map();
  const $ = id=>{
    if(!elements.has(id))elements.set(id,{showModal(){this.open=true;}});
    return elements.get(id);
  };
  const requests=[];
  const live={id:"a".repeat(16),title:"Live",durationSec:100};
  const other={id:"b".repeat(16),title:"Library",durationSec:120};
  const window={MediaRecorder:{isTypeSupported:()=>true},jamFilmReady:true};
  require("node:vm").runInNewContext(fs.readFileSync("public/moments.js","utf8"),{
    window,$,navigator:{},location:{origin:"https://example.test"},URL,analyser:{},castSession:null,
    currentTrack:()=>live,audio:{currentTime:58},fmtDur:String,lyricLineAt:()=>-1,
    MediaRecorder:window.MediaRecorder,HTMLCanvasElement:{prototype:{captureStream(){}}},
    fetch:(url,opts)=>new Promise(resolve=>requests.push({url,opts,resolve})),
  });
  const first=$("send").onclick();
  assert.equal($("momentCue").value,58);
  const second=window.jamShareSong(other);
  assert.equal($("momentCue").value,0);
  assert.equal($("makeClip").hidden,true);
  assert.equal(requests[1].url,"/api/share/"+other.id);
  assert.equal(requests[1].opts.method,"POST");
  requests[0].resolve(Response.json({path:"/s/"+live.id}));
  await first;
  assert.equal($("sendLink").disabled,true);
  requests[1].resolve(Response.json({path:"/s/"+other.id}));
  await second;
  assert.equal($("sendLink").disabled,false);
  assert.equal($("momentTitle").textContent,"Library");
});

test("lyrics frame each return, keep short rests readable and never count context as synced", () => {
  const page = fs.readFileSync("public/index.html","utf8");
  const [at,context] = ["lyricLineAt","lyricContext"].map(name => {
    const start = page.indexOf("function " + name + "(");
    return new Function(page.slice(start,page.indexOf("\n}",start)+2) + ";return "+name)();
  });
  const hit = (start,text) => ({text,start,end:start+2,measured:true});
  const miss = {text:"unknown",measured:false};
  const timings = [hit(8,"hook"),hit(11,"verse"),miss,hit(17,"hook"),miss,hit(48,"outro")];
  const frame = time => {
    const li = at({timings},time);
    return [li,context(timings,time,li)];
  };
  assert.deepEqual(frame(0),[-1,-1]);
  assert.deepEqual(frame(7),[-1,0]);
  assert.deepEqual(frame(8),[0,0]);
  assert.deepEqual(frame(10),[-1,0]);
  assert.deepEqual(frame(15),[-1,2]);
  assert.deepEqual(frame(17),[3,3]);
  assert.deepEqual(frame(21),[-1,-1]);
  assert.deepEqual(frame(50),[-1,-1]);
  assert.deepEqual(frame(9),[0,0]);
  assert.equal(context([miss],1,-1),-1);
  assert.equal(context([hit(0,"a"),miss,miss,miss,miss,hit(6,"b")],3,-1),-1);
});

test("a recognizer outage switches to backup, preserves time gaps and cleans files", async t=>{
  const {createTimer}=require("./lyric-timing");
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"lyric-test-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  let primary=0;
  const stats={};
  const timer=createTimer({
    run:async (_,args)=>fs.writeFileSync(args.at(-1),args[args.indexOf("-ss")+1]),
    send:async (_, {body})=>{
      const start=Number(await body.get("file").text());
      if (body.get("model")==="qwen3-asr-1.7b") {
        primary++;
        if (start===0) return {ok:true,json:async()=>({text:"hello ".repeat(100)})};
        throw Error("offline");
      }
      assert.equal(body.get("model"),"stt-quality");
      return {ok:start!==6,json:async()=>({text:"one more line"})};
    },
  });
  const segments=await timer(path.join(root,"one.mp3"),29,stats);
  assert.deepEqual(segments.map(x=>[x.start,x.end]),[[0,6],[12,18],[18,24],[24,29]]);
  assert.equal(stats.rejectedWindows,1);
  assert.equal(stats.failedWindows,1);
  assert.equal(stats.fallbackWindows,4);
  assert.ok(primary>=2 && primary<=3);
  assert.deepEqual(fs.readdirSync(root),[]);
});

test("a timing deadline counts untouched windows and never invents a transcript",async()=>{
  let now=0;
  const stats={};
  const timer=require("./lyric-timing").createTimer({now:()=>now,run:async()=>{now=61000;throw Error("failed")}});
  assert.deepEqual(await timer("fixture.mp3",19,stats),[]);
  assert.equal(stats.failedWindows,4);
  await assert.rejects(timer("fixture.mp3",Infinity),/duration/);
});

test("only Persian-tagged, single-script lyrics request Persian transcription",()=>{
  const {languageHint}=require("./lyric-timing");
  const song={tags:"Persian pop",lyrics:"[Verse 1]\nفقط نترس"};
  assert.equal(languageHint(song),"fa");
  assert.equal(languageHint({...song,lyrics:song.lyrics+"\nstay here"}),undefined);
  assert.equal(languageHint({...song,tags:"pop"}),undefined);
});

test("common word coincidences fail, but a short response beside a phrase survives",()=>{
  const {timingFor,repair}=require("./lyric-timing");
  const lines=timingFor({lyrics:"hold me\nturn the key\nmy love"},[
    {start:0,end:2,text:"hold me"},{start:12,end:17,text:"turn the key my love"}]);
  assert.deepEqual(lines.map(l=>l.measured),[false,true,true]);
  const old=lines.map(l=>({...l,measured:false,start:null,end:null}));
  old[1]={...lines[1],start:12,end:16};
  assert.deepEqual(repair(old,lines),old);
  old[1].end=15;
  assert.deepEqual(repair(old,lines),[old[0],old[1],lines[2]]);
  assert.deepEqual(repair(old,lines.slice(1)),old);
});

test("an overnight writing shift expires and cannot send gateway credentials to OpenRouter",async t=>{
  const {route,readShift,model}=require("./writer-route");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"writer-route-"));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"writer-shift.json");
  const start=Date.now(),end=start+60000;
  const cfg={llmModel:"default",gatewayBase:"http://gateway",apiKey:"local-only"};
  const shift={start,end,key:"sk-or-test"};
  fs.writeFileSync(file,JSON.stringify(shift),{mode:0o600});
  assert.equal(readShift(dir,start-1),undefined);
  assert.equal(readShift(dir,end),undefined);
  assert.deepEqual(readShift(dir,start),shift);
  fs.writeFileSync(file,JSON.stringify({start,end,credential:"personal"}));
  assert.equal(readShift(dir,start,""),undefined);
  assert.deepEqual(readShift(dir,start,shift.key),shift);
  assert.equal(readShift(dir,end,shift.key),undefined);
  fs.writeFileSync(file,JSON.stringify(shift));
  const hosted=route(cfg,readShift(dir,start));
  fs.chmodSync(file,0o644);
  assert.equal(readShift(dir,start),undefined);
  const local=route(cfg,readShift(dir,end));
  for(const name of ["default","fast"]){
    const body={model:name,messages:[],reasoning_effort:"xhigh",stream:false};
    await hosted.request(body,null,(url,options)=>{
      assert.equal(url,"https://openrouter.ai/api/v1/chat/completions");
      assert.equal(options.headers.Authorization,"Bearer "+shift.key);
      assert.equal(options.redirect,"error");
      const sent=JSON.parse(options.body);
      assert.equal(sent.model,model);
      assert.equal(sent.provider.data_collection,"deny");
      assert.equal(sent.provider.zdr,true);
      assert.equal(sent.provider.max_price.completion,0.2);
      assert.equal(sent.reasoning_effort,undefined);
    });
    await local.request(body,null,(url,options)=>{
      assert.equal(url,"http://gateway/v1/chat/completions");
      assert.equal(options.headers.Authorization,"Bearer local-only");
      assert.deepEqual(JSON.parse(options.body),body);
    });
  }
  await assert.rejects(route(cfg,{...shift,end:start-1}).request({}),/ended/);
});

test("Persian spacing recovery needs a confirmed song and preserves the original spelling",()=>{
  const {timingFor}=require("./lyric-timing");
  const song={tags:"Persian folk",lyrics:"آمد به خانه\nاز پشت پنجره دیدم"};
  const anchor={start:0,end:6,text:"آمد به خانه"};
  const phrase={start:6,end:12,text:"ازپشت پنجره دیدن"};
  const before=timingFor(song,[anchor]);
  const after=timingFor(song,[anchor,phrase]);
  assert.deepEqual(after[0],before[0]);
  assert.deepEqual(after[1],{text:"از پشت پنجره دیدم",measured:true,start:6,end:12,match:"persian-phrase"});
  assert.equal(timingFor(song,[phrase])[1].measured,false);
  assert.equal(timingFor({...song,tags:"pop"},[anchor,phrase])[1].measured,false);
  assert.equal(timingFor({...song,lyrics:song.lyrics+"\nhello"},[anchor,phrase])[1].measured,false);
});

test("Persian recovery rejects ambiguous returns, missing clips and competing lines",()=>{
  const {recoverPersian}=require("./lyric-alignment");
  const anchor={measured:true,start:0,end:6};
  const line={text:"از پشت پنجره دیدم",measured:false};
  const clip={start:6,end:12,text:"ازپشت پنجره دیدن"};
  const unchanged=(lines,clips)=>assert.deepEqual(recoverPersian(lines,clips),lines);
  unchanged([anchor,line,line],[clip]);
  unchanged([anchor,line],[clip,{...clip,start:12,end:18}]);
  unchanged([anchor,line],[{...clip,text:clip.text+" "+clip.text}]);
  unchanged([anchor,line],[{...clip,text:"ازپشت"},{start:18,end:24,text:"پنجره دیدن"}]);
  unchanged([anchor,line,{...line,text:"از پشت پنجره دیدی"}],[clip]);
  unchanged([anchor,line],[{...clip,start:4}]);
  unchanged([anchor,{...line,text:"نترس"}],[{...clip,text:"نترس"}]);
});

test("a well-attested slow line can span two adjacent clips, never a missing clip",()=>{
  const {timingFor}=require("./lyric-timing");
  const song={lyrics:"six clicks then silence then the hallway with the light off"};
  const first={start:24,end:30,text:"Six clicks, then silence."};
  const last={start:30,end:36,text:"In the hallway with the light off, I count the"};
  const line=(a,b)=>timingFor(song,[a,b])[0];
  assert.deepEqual(line(first,last),{text:song.lyrics,measured:true,start:24,end:34.2});
  assert.equal(line({...first,start:24,end:28},last).measured,false);
  assert.equal(line({...first,text:"six clicks then silence"}, {...last,text:"And a thousand strangers with the light off"}).measured,false);
  assert.equal(timingFor({lyrics:"I'm not waiting up"},[
    {start:0,end:6,text:"I'm not who you thought I was"},{start:6,end:12,text:"waiting up"}])[0].measured,false);
});

test("a held cover cannot hold audio off air and attaches to its own track later", {timeout:30000},async t=>{
  const bytes=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=220:duration=65","-f","flac","pipe:1"],{maxBuffer:4e6});
  const directive={text:"instrumental only",at:NOW(),influence:0,readingVersion:6,
    sound:{essentials:"waltz",routes:[{brief:"piano",voice:"instrumental"}]}};
  let image, count=0;
  const a=idOf(1);
  const radio=await boot(t,{songs:[{id:a}],stateJson:{directive,current:{id:a,startedAt:NOW()}},
    env:{QUEUE_TARGET:"1"},respond(url,raw,res){
      if(url.endsWith("/images/generations")) { image=res; return; }
      if(url.endsWith("/audio/generate")) return res.end(bytes);
      const song={title:"Waltz "+(++count),caption:"A very intimate piano and brushed snare waltz with double bass and shimmering tremolo strings.",tags:["waltz"],lyrics:"[Instrumental]"};
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(song)}}]}));
    }});
  const track = await untilState(t, async () => (await radio.read(lone)).queue.find(q=>!q.reserve), Boolean);
  assert.ok(image);
  assert.ok(track,"recording must queue before cover responds");
  assert.ok(!track.cover);
  image.end(JSON.stringify({data:[{b64_json:"YWJj"}]}));
  const file=path.join(radio.root,"tracks",track.id,"cover.png");
  // A file can exist before the write completes. The API publishes the
  // cover only after the bytes and updated metadata are both in place.
  await untilState(t, () => radio.read(lone), s => s.queue.find(q=>q.id===track.id)?.cover, 50);
  assert.equal(fs.readFileSync(file,"utf8"),"abc");
  assert.equal((await radio.read(lone)).queue.find(q=>q.id===track.id).cover,"cover.png");
  assert.equal(fs.existsSync(path.join(radio.root,"tracks",a,"cover.png")),false);
});

test("unsupported taste inputs cannot replace an existing shelf with a fake song", { timeout: 30000 }, async t => {
  const {root,api} = await boot(t,{songs:[],stateJson:{}});
  const add = input => api("/api/listeners",{method:"POST",body:JSON.stringify({name:"test",input})});
  assert.equal((await add("Artist — Title, Band — Track")).count,2);
  assert.match((await add("example@example.org")).error,/email/i);
  assert.match((await add("https://open.spotify.com/playlist/invalid")).error,/no tracks/i);
  const [shelf] = JSON.parse(fs.readFileSync(path.join(root,"listeners.json"),"utf8"));
  assert.deepEqual(shelf.songs.map(s=>s.title),["Title","Track"]);
});
