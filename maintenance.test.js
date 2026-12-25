const {test, describe} = require("node:test");
const assert = require("node:assert/strict");
const {execFileSync, spawn} = require("node:child_process");
const {once} = require("node:events");
const {setTimeout: delay} = require("node:timers/promises");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const {createMaintenance, serviceDown} = require("./maintenance");
const {createStations} = require("./private-stations");

const MIN = 60_000;
function folder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jam-break-"));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}
function lab(t, dir = folder(t), clock = {at: 1_000_000}) {
  const calls = [];
  const copy = () => {
    const m = createMaintenance({dir, now: () => clock.at, fetch: (url, init) => new Promise((resolve, reject) => {
      calls.push({url, resolve, reject});
      init?.signal?.addEventListener("abort", () => reject(init.signal.reason));
    })});
    t.after(m.close);
    return m;
  };
  return {dir, clock, calls, copy, ...copy()};
}
const ask = (owner, until, reason = "recording") => ({owner, reason, until});

test("one owner holds the switch; saying it twice is harmless; it ends by itself and survives a restart", t => {
  const {on, off, status, clock, copy, dir} = lab(t);
  assert.equal(status().state, "off");
  assert.equal(on(ask("A", clock.at + 70 * MIN)).state, "clear");
  const since = status().since;
  clock.at += MIN;
  assert.equal(on(ask("A", clock.at + 90 * MIN)).since, since, "moving the end is the same break");
  assert.throws(() => on(ask("B", clock.at + MIN)), error => error.status === 409 && error.more.owner === "A");
  assert.throws(() => off({owner: "B"}), {status: 409});
  assert.equal(copy().status().owner, "A", "a restarted station reads the same switch");
  clock.at += 90 * MIN;
  assert.equal(status().state, "off", "nobody had to turn it off");
  assert.equal(off({owner: "A"}).state, "off");
  assert.equal(off({owner: "A"}).state, "off");
  assert.equal(on(ask("B", clock.at + MIN)).owner, "B");
  assert.equal(off({owner: "B"}).state, "off");
  for (const bad of [{}, ask("", clock.at + MIN), ask("A", clock.at), ask("A", clock.at + 7 * 60 * MIN), ask("A", clock.at + MIN, " "), ask("A", "soon")])
    assert.throws(() => on(bad), {status: 400});
  fs.writeFileSync(path.join(dir, "maintenance.json"), "{");
  assert.equal(status().state, "off", "a damaged switch never keeps the studio closed");
});

test("work under way finishes with its cover, nothing new starts, and clear stays clear", async t => {
  const {on, status, start, part, send, closed, calls, clock} = lab(t);
  let end, coverDone;
  const song = start("a song", async () => {
    void part("a cover", () => new Promise(done => { coverDone = done; }));
    await new Promise(done => { end = done; });
    const reply = send("render");
    calls.at(-1).resolve("audio");
    return reply;
  });
  assert.equal(on(ask("A", clock.at + 70 * MIN)).state, "draining");
  assert.deepEqual(status().work, ["a song", "a cover"]);
  assert.equal(closed(), true);
  assert.equal(start("a song", () => assert.fail("nothing new")), null);
  end();
  assert.equal(await song, "audio", "a song that has started may still reach the recorder");
  assert.equal(status().state, "draining", "its cover is still being made");
  coverDone(); await delay(1);
  assert.equal(status().state, "clear");
  await assert.rejects(send("a caller that forgot to ask"), /taking a break/);
  assert.equal(calls.length, 1);
  assert.equal(status().state, "clear");
});

test("a request nobody waits for counts until the gateway has had its time", async t => {
  const {on, status, start, send, clock} = lab(t);
  const cancel = new AbortController();
  const song = start("a song", () => send("render", {signal: cancel.signal}, 5 * MIN));
  await delay(1);
  clock.at += MIN;
  cancel.abort();
  await assert.rejects(song);
  assert.equal(on(ask("A", clock.at + 70 * MIN)).state, "draining");
  assert.match(status().work[0], /nobody waits for/);
  clock.at += 4 * MIN - 1;
  assert.equal(status().state, "draining");
  clock.at += 2;
  assert.equal(status().state, "clear");
});

test("a disk that cannot be written starts no song and never throws at the radio", async t => {
  const {dir, start, part, status, calls} = lab(t);
  fs.writeFileSync(path.join(dir, "studio-work"), "in the way");
  assert.equal(start("a song", () => assert.fail("another copy could not see this one")), null);
  assert.equal(await part("a cover", async () => "made"), "made", "what has started goes on");
  assert.equal(calls.length, 0);
  assert.throws(status, "and nobody is told the cards are free");
});

test("a second copy and a crashed copy both count", async t => {
  const one = lab(t), two = one.copy();
  let end;
  const song = two.start("a song", () => new Promise(done => { end = done; }));
  assert.equal(one.on(ask("A", one.clock.at + 70 * MIN)).state, "draining");
  assert.match(one.status().work[0], /another copy/);
  assert.equal(two.start("a song", () => {}), null, "the other copy sees the switch at once");
  end(); await song;
  assert.equal(one.status().state, "clear");
  one.off({owner: "A"});
  void two.start("a song", () => two.send("render", {}, 5 * MIN)); // and then this copy is killed
  await delay(1);
  two.close();
  one.on(ask("A", one.clock.at + 70 * MIN));
  one.clock.at += 5 * MIN - 1;
  assert.equal(one.status().state, "draining", "the gateway may still be recording");
  one.clock.at += 3 * MIN;
  assert.equal(one.status().state, "clear", "a crash cannot hold it for ever");
});

test("the switch turned on by another copy in the very moment a song starts stops that song", t => {
  let between = null;
  const clock = {get at() { const act = between; between = null; act?.(); return 1_000_000; }};
  const one = lab(t, folder(t), clock), two = one.copy();
  // The first look finds no break and reads no clock, so this runs just before the record is written.
  between = () => assert.equal(two.on(ask("A", 1_000_000 + 70 * MIN)).state, "clear");
  assert.equal(one.start("a song", () => assert.fail("the cards were promised to someone else")), null);
  assert.equal(between, null, "the other copy did act in between");
  assert.equal(one.status().state, "clear");
});

test("an absent service pauses the studio longer each time, and a bad draft does not", t => {
  const {failed, worked, closed, away, clock} = lab(t);
  const down = Error("Writing service returned HTTP 503.", {cause: Object.assign(Error(), {service: "Writing", status: 503})});
  assert.equal(failed(Error("Lyrics needed more work")), false);
  assert.equal(serviceDown(Object.assign(Error(), {service: "Recording", status: 400})), false);
  assert.equal(serviceDown(new TypeError("fetch failed")), true);
  assert.equal(serviceDown(Error("x", {cause: new DOMException("late", "TimeoutError")})), true);
  assert.equal(closed(), false);
  failed(down); failed(down);
  assert.equal(closed(), true);
  assert.equal(away(), null, "one hiccup is not worth telling anyone");
  clock.at += 18_000;
  assert.equal(closed(), false);
  failed(down);
  assert.deepEqual(away(), {planned: false});
  clock.at += 18_000;
  assert.equal(closed(), true, "the second pause is longer");
  for (let i = 0; i < 9; i++) { clock.at += 5 * MIN; assert.equal(closed(), false); failed(down); }
  worked();
  assert.deepEqual([closed(), away()], [false, null]);
});

test("every request that costs the cards or the writer goes through the switch", () => {
  const raw = fs.readFileSync("server.js", "utf8");
  const direct = [...raw.matchAll(/\bfetch\(\s*CONFIG\.gatewayBase \+ "([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(direct, ["/v1/models"], "listing the models costs nothing; anything else must use gateway()");
  assert.equal([...raw.matchAll(/writers\.route\(([^)]*)\)/g)].every(m => m[1].endsWith("gateway")), true);
  assert.match(raw, /createRecordingPulse\(\{\s*fetch:gateway, start:/);
  assert.match(raw, /createTimer\(\{[^}]*\n?[^}]*send:\(url,init\)=>gateway/);
});

test("personal stations play on without early repeats, and a request keeps its turns", async t => {
  const clock = {at: 1e9}, dir = folder(t);
  const songs = Array.from({length: 80}, (_, i) => ({id: i.toString(16).padStart(16, "0"), title: "S" + i, durationSec: 200,
    caption: "", file: "a", tags: i < 5 ? "piano" : "other"}));
  let away = {planned: true, until: clock.at + 180 * MIN}, made = 0, broken = false;
  const s = createStations({dir, now: () => clock.at, timers: false, spareBytes: 0,
    away: () => away, mayStart: () => !away, failed: () => broken,
    publicTrack: id => songs.find(x => x.id === id),
    library: ({text}, wide) => text === "nothing here" ? [] : songs.slice(0, wide ? 80 : 5).map(track => ({track, score: 1, signature: track.id})),
    produce: async ({dir}) => { made++; if (broken) throw Error("away"); fs.writeFileSync(path.join(dir, "audio.mp3"), "a"); return {title: "New", duration: 100, lyrics: ""}; }});
  t.after(s.close);
  const {id, studio} = s.create({text: "piano"});
  assert.deepEqual(studio.away, away);
  let playing = null; const heard = [];
  while (clock.at < away.until) {
    const {station} = s.presence(id, "owner", playing ? {playing} : {});
    playing = {id: station.upNext[0].id};
    heard.push(playing.id); clock.at += 200_000;
  }
  assert.ok(heard.length > 50);
  assert.equal(new Set(heard).size, heard.length, "nothing comes twice in three hours");
  assert.deepEqual(heard.slice(0, 5), songs.slice(0, 5).map(x => x.id), "songs that suit come first");
  const odd = s.create({text: "nothing here"});
  assert.deepEqual(odd.station.upNext, [], "a station nothing suits waits while the current music goes on");
  const song = s.create({text: "a birthday song", kind: "song"}, "guest");
  await delay(5);
  assert.equal(made, 0);
  const now = room => s.snapshot(room).stations.find(x => x.id === song.id);
  away = null; broken = true;
  for (let i = 0; i < 5; i++) { s.tick(); await delay(5); }
  assert.ok(made >= 5);
  assert.notEqual(now("guest").stage, "failed", "an absent studio uses up no attempt");
  broken = false; s.tick(); await delay(5);
  assert.equal(now("guest").stage, "ready");
});

// ------------------------------------------------------------ the whole station
const KEY = "ab".repeat(32), listener = "listener-break-browser";
const audio = execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=220:duration=65", "-f", "flac", "pipe:1"], {maxBuffer: 4e6});
async function station(t, {state = {}, library = 12, gate = () => null, env = {}}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "jam-break-")), log = [];
  const ids = Array.from({length: library}, (_, i) => (i + 1).toString(16).padStart(16, "0"));
  for (const id of ids) {
    const dir = path.join(root, id === ids[0] ? "tracks" : "library", id);
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(path.join(dir, "audio.flac"), audio);
    fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify({id, title: "Old " + id.at(-1), file: "audio.flac", durationSec: 200, tags: "folk", family: "f" + id.at(-1)}));
  }
  fs.writeFileSync(path.join(root, "state.json"), JSON.stringify({current: {id: ids[0], startedAt: Date.now()}, ...state}));
  let titles = 0;
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const chunk of req) raw += chunk;
    if (req.url.endsWith("/models")) return res.writeHead(503).end();
    if (req.url.startsWith("/gateway/")) return res.end(JSON.stringify({workflows: []}));
    log.push(req.url);
    const held = gate(req.url, res); if (held === "done") return; await held;
    if (req.url.endsWith("/audio/generate")) return res.end(audio);
    if (!req.url.endsWith("/chat/completions")) return res.end(JSON.stringify({data: [{b64_json: "YWJj"}]}));
    const {messages, model} = JSON.parse(raw), system = messages[0].content;
    const song = system.startsWith("You are a record producer") ? {essentials: "An instrumental waltz", lookups: [], routes: [{brief: "Slow waltz", voice: "instrumental"}]}
      : model === "fast" ? {} : system.includes("last songwriter") ? {decision: "keep"}
      : {title: "Fresh " + ++titles, tags: ["waltz"], lyrics: "[Instrumental]", intent: {},
        caption: "A slow acoustic waltz, bowed bass, delicate strings, warm piano and an open instrumental melody."};
    res.end(JSON.stringify({choices: [{message: {content: JSON.stringify(song)}}]}));
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  let child, url;
  const stop = async () => { if (child?.exitCode === null && child.signalCode === null) { child.kill("SIGKILL"); await once(child, "exit"); } };
  async function boot() {
    child = spawn(process.execPath, ["server.js"], {cwd: __dirname, env: {...process.env, DATA_DIR: root, PORT: "0", QUEUE_TARGET: "3",
      JAM_SONGWRITER: "off", AZIZAM_API_KEY: "fixture", LIBRARY_LOOKUP: "off", AZIZAM_BASE: "http://127.0.0.1:" + server.address().port,
      JAM_MAINTENANCE_HASH: crypto.createHash("sha256").update(KEY).digest("hex"), ...env}});
    child.stderr.on("data", () => {});
    const [line] = await once(child.stdout, "data");
    url = "http://127.0.0.1:" + String(line).match(/listening on :(\d+)/)[1];
  }
  t.after(async () => { await stop(); fs.rmSync(root, {recursive: true, force: true}); });
  await boot();
  const api = async (route, method = "GET", body, headers = {}) => {
    const r = await fetch(url + route, {method, body: body && JSON.stringify(body), headers: {"Content-Type": "application/json", "X-Jam-Listener": listener, ...headers}});
    return {status: r.status, headers: r.headers, body: await r.json().catch(() => null)};
  };
  const read = async () => (await api("/api/state")).body;
  return {root, log, ids, api, read, restart: async () => { await stop(); await boot(); },
    turn: (method, body, key = KEY) => api("/api/maintenance", method, body, {Authorization: "Bearer " + key}),
    async until(ready, label, tries = 900) {
      for (let i = 0; i < tries; i++) { const s = await read(); if (ready(s)) return s; await delay(100); }
      assert.fail("Never reached: " + label + " " + JSON.stringify((await read()).studio));
    }};
}

describe("the station through a break", {concurrency: true}, () => {
  test("a break during a recording: it finishes, the library plays, a restart changes nothing, requests are made in order", {timeout: 240000}, async t => {
    let release; const held = new Promise(done => { release = done; }); let first = true;
    const r = await station(t, {gate: url => { if (url.endsWith("/audio/generate") && first) { first = false; return held; } }});
    await r.until(s => s.studio.stage === "rendering", "a recording");
    assert.equal((await r.turn("GET", null, "cd".repeat(32))).status, 404);
    assert.equal((await r.api("/api/maintenance")).status, 404);
    const body = {owner: "recorder", reason: "a long recording", until: Date.now() + 60 * MIN};
    assert.equal((await r.turn("POST", body)).body.state, "draining");
    assert.equal((await r.turn("POST", {...body, owner: "other"})).status, 409);
    // Requests arrive while the last song is still being recorded, and after.
    const ask = text => r.api("/api/retune", "POST", {text});
    await ask("first wish");
    release();
    const last = await r.until(s => s.studio.ready === 1 && s.studio.stage === "resting", "the last song, then rest");
    assert.equal(last.studio.away.planned, true);
    assert.equal(last.studio.lastError, null);
    assert.doesNotMatch(JSON.stringify(last), /a long recording|"recorder"/, "listeners are not shown the owner's business");
    for (let i = 0; i < 100 && (await r.turn("GET")).body.state !== "clear"; i++) await delay(100);
    assert.equal((await r.turn("GET")).body.state, "clear");
    await ask("second wish");
    const quiet = r.log.length;
    await r.restart();
    assert.equal((await r.turn("GET")).body.state, "clear");
    await ask("third wish");
    // The fresh song airs first, then songs that had left the rotation. None comes twice.
    const aired = [];
    for (let i = 0; i < 9; i++) {
      const {current} = await r.read();
      aired.push(current.title);
      assert.equal((await r.api("/api/skip", "POST", {listener, id: current.id, startedAt: current.startedAt})).body.skipped, true);
    }
    assert.match(aired[1], /^Fresh/);
    assert.equal(new Set(aired).size, 9);
    await delay(3500);
    assert.equal(r.log.length, quiet, "nothing reached the gateway");
    assert.equal((await r.read()).directive.text, "third wish");
    assert.equal((await r.turn("DELETE", {owner: "recorder"})).body.state, "off");
    const after = await r.until(s => s.studio.ready === 3, "three requests answered");
    assert.deepEqual(after.queue.filter(q => !q.reserve).map(q => q.directive), ["first wish", "second wish", "third wish"]);
    assert.equal(after.studio.away, null);
  });

  test("a personal song asked for in a break is kept and made afterwards", {timeout: 180000}, async t => {
    const r = await station(t, {});
    await r.turn("POST", {owner: "recorder", reason: "test", until: Date.now() + 60 * MIN});
    const mine = {"X-Jam-Private": "1"};
    const reply = await r.api("/api/private", "POST", {kind: "song", text: "a birthday waltz"}, mine);
    assert.equal(reply.status, 201);
    assert.equal(reply.body.studio.away.planned, true);
    const cookie = reply.headers.get("set-cookie").split(";")[0];
    await delay(2500);
    const list = async () => (await r.api("/api/private", "GET", null, {cookie})).body.stations[0];
    assert.equal((await list()).tracks.length, 0);
    await r.turn("DELETE", {owner: "recorder"});
    for (let i = 0; i < 900 && !(await list()).tracks.length; i++) await delay(100);
    assert.equal((await list()).tracks.length, 1);
  });

  test("a writer that is away becomes a break nobody planned, and ends by itself", {timeout: 180000}, async t => {
    let down = true;
    const r = await station(t, {env: {JAM_RETRY_MS: "3000"}, gate: (url, res) => { if (down && url.endsWith("/chat/completions")) { res.writeHead(503).end(); return "done"; } }});
    await r.until(s => s.studio.stage === "retrying", "one hiccup is an ordinary retry");
    const s = await r.until(s => s.studio.stage === "resting", "a break");
    assert.deepEqual(s.studio.away, {planned: false});
    assert.equal(s.studio.lastError, null);
    await r.api("/api/retune", "POST", {text: "a wish"});
    await r.api("/api/retune", "POST", {text: "another wish"});
    down = false;
    const back = await r.until(s => s.studio.ready >= 2, "both requests");
    assert.equal(back.studio.away, null);
    assert.deepEqual(back.queue.filter(q => !q.reserve).slice(0, 2).map(q => q.directive), ["a wish", "another wish"]);
  });
});

test("the command waits for its own break only, through a restart, and never shows the key", async () => {
  const {run} = await import("./scripts/maintenance.mjs");
  let at = 0; const said = [];
  const go = (args, replies) => run(args, {say: line => said.push(line), now: () => at, sleep: async ms => { at += ms; },
    call: async () => { const next = replies.length > 1 ? replies.shift() : replies[0]; if (next instanceof Error) throw next; return next; }});
  const reply = (state, owner = "A") => ({status: 200, body: {state, owner, until: 5}});
  assert.equal(await go(["wait", "--owner", "A"], [reply("draining"), Error("restarting"), reply("clear")]), 0);
  assert.equal(await go(["wait", "--owner", "A"], [reply("draining"), reply("off", undefined)]), 2);
  assert.equal(await go(["wait", "--owner", "A"], [reply("clear", "B")]), 2);
  assert.equal(await go(["wait", "--owner", "A", "--timeout", "1m"], [reply("draining")]), 3);
  assert.equal(await go(["on", "--owner", "B", "--reason", "x", "--for", "2h"], [{status: 409, body: {owner: "A"}}]), 2);
  await assert.rejects(go(["on", "--owner", "B", "--reason", "x", "--for", "soon"], [reply("clear")]), /90m/);
});
