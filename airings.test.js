const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { Router } = require("express");

// Run the public routes and clock on a fixture volume without listening on a
// port or starting the studio. Keep two history entries to force a trim.
const server = fs.readFileSync(path.join(__dirname, "server.js"), "utf8");
function section(first, last = first, closing = "\n}") {
  const from = server.indexOf(first);
  const through = server.indexOf(last, from);
  const end = server.indexOf(closing, through);
  assert.ok(from >= 0 && through >= from && end > through, first);
  return server.slice(from, server.indexOf("\n", end + 1));
}
const radio = new vm.Script([
  section("const CONFIG ="),
  section("const TRACKS_DIR =", "function emit("),
  section("const hasListeners =", "function advanceTimeline("),
  section("function recordDirectory("),
  section("function trackInfo("),
  section("const audience=", "const catalog=", ";"),
  section("function upcomingProjection(", 'app.get("/api/state"'),
  section('app.post("/api/skip"'),
  "CONFIG.historyLimit = 2; loadState(); audience",
].join("\n"));

const now = 2_000_000;
const listener = "listener-test-browser";
const [a, b, c, d, e, f, g, h, i, j] = Array.from({ length: 10 }, (_, i) => String(i).repeat(16));
const live = { id: a, startedAt: now - 10_000 };
const saved = id => ({ id, airedAt: null, savedBeforeAir: true });

function station(t, state, tracks, library = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jam-airings-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "state.json");
  fs.writeFileSync(file, JSON.stringify(state));
  for (const [folder, ids] of [["tracks", tracks], ["library", library]]) {
    fs.mkdirSync(path.join(dir, folder));
    for (const id of ids) {
      const base = path.join(dir, folder, id);
      fs.mkdirSync(base);
      fs.writeFileSync(path.join(base, "audio.mp3"), "");
      fs.writeFileSync(path.join(base, "meta.json"), JSON.stringify({ id, file: "audio.mp3", durationSec: 200 }));
    }
  }
  const clock = { at: now, step: 0 };
  const env = {
    require, fs, path, console, crypto: require("node:crypto"), ...require("./library-match"), ...require("./maintenance"), ...require("./line"), queuePolicy: require("./queue-policy"), process: { env: { DATA_DIR: dir } },
    Date: class extends Date { static now() { const at = clock.at; clock.at += clock.step; return at; } },
    currentShift: () => null, songWorlds: {of: () => undefined}, studioVersion: "test", production: {}, ahead: null, writingFor: null,
    listeners: [], taste: { playlists: [] }, styleIndex: { songs: [], buckets: {} },
  };
  let app = Router();
  let audience = radio.runInNewContext({ ...env, app });
  t.after(() => audience.close());
  function request(url, body, query = {}) {
    let reply;
    app({ url, method: body ? "POST" : "GET", query, body, get: key => key === "X-Jam-Listener" ? listener : undefined },
      { set() { return this; }, json(result) { reply = JSON.parse(JSON.stringify(result)); } },
      error => assert.fail(error || url));
    return reply;
  }
  return {
    restart(at) {
      audience.close();
      clock.at = at;
      app = Router();
      const context = vm.createContext({ ...env, app });
      audience = radio.runInContext(context);
      vm.runInContext(section("holdIdleClock(Date.now());", "advanceTimeline();", ";"), context);
    },
    clock, read: (preview = true) => request("/api/state", null, preview ? { preview: "1" } : {}),
    skip: tap => request("/api/skip", { listener, ...tap }),
    library: () => request("/api/library").tracks,
    stored: () => JSON.parse(fs.readFileSync(file, "utf8")),
    onDisk: (folder, id) => fs.existsSync(path.join(dir, folder, id, "audio.mp3")),
  };
}

test("a song change on restart keeps the idle checkpoint for the next restart", t => {
  const current = { id: a, startedAt: now - 180_000 };
  const r = station(t, { current, queue: [b, c] }, [a, b, c]);
  r.read(false);
  r.restart(now + 20_000); // A ends during the grace period, before another live poll.
  const checkpoint = r.stored().lastSeen;
  assert.equal(r.read().current.id, b);

  r.restart(now + 1_800_000);
  assert.equal(r.read().studio.audience, false);
  const back = r.read(false);
  assert.deepEqual([checkpoint, back.current.id, back.current.elapsedSec], [now, b, 70]);
  assert.deepEqual(r.stored().queue, [c]);
});

test("an invalid listener, old start or wrong song cannot wake the studio", t => {
  const r = station(t, { current: live, queue: [b], lastSeen: 0 }, [a, b]);
  for (const tap of [
    { ...live, listener: "room-only" }, { ...live, listener: [listener] },
    { ...live, startedAt: String(live.startedAt) }, { ...live, id: b },
  ]) {
    assert.equal(r.skip(tap).stale, true);
    const view = r.read();
    assert.deepEqual([view.room.listeners, view.audience.listeners, view.studio.audience], [0, 0, false]);
    assert.equal(r.stored().lastSeen, 0);
  }
});

test("a tap cannot start a queued song and then vote on it", t => {
  const r = station(t, { current: null, lastSeen: 0, queue: [b, c] }, [b, c]);
  assert.equal(r.skip({ id: b, startedAt: now }).stale, true);
  const view = r.read();
  assert.equal(view.studio.audience, false);
  assert.equal(view.current, null);
  assert.deepEqual(view.queue.map(song => song.id), [b, c]);
});

test("a delayed tap cannot spend frozen time or skip the next airing", t => {
  const lastSeen = now - 1_800_000;
  const current = { id: a, startedAt: lastSeen - 20_000 };
  const r = station(t, { current, lastSeen, queue: [b] }, [a, b]);
  assert.equal(r.skip(current).stale, true);
  assert.equal(r.read().studio.audience, false);
  assert.equal(r.stored().lastSeen, lastSeen);
  assert.deepEqual(r.stored().current, current);
  const back = r.read(false);
  assert.equal(back.current.id, a);
  assert.equal(back.current.elapsedSec, 110);
  assert.equal(r.skip(current).stale, true);
  assert.equal(r.read().current.startedAt, back.current.startedAt);
});

test("a valid tap without a successor renews the ballot and studio for their own windows", t => {
  let elapsed = 0;
  t.mock.method(performance, "now", () => elapsed);
  // At exactly 90 seconds the studio is idle, but no start time has shifted.
  const current = { id: a, startedAt: now - 100_000 };
  const r = station(t, { current, lastSeen: now - 90_000 }, [a]);
  assert.equal(r.read().studio.audience, false);
  assert.deepEqual(r.skip(current), { skipped: false, stale: true, reason: "nothing else to play" });
  for (const [age, listeners, active] of [[24_999, 1, true], [25_000, 0, true], [89_999, 0, true], [90_000, 0, false]]) {
    elapsed = age;
    r.clock.at = now + age;
    const view = r.read();
    assert.deepEqual([view.room.listeners, view.room.votes, view.studio.audience], [listeners, 0, active]);
  }
});

test("a tap just before expiry and the winning switch use the same station time", t => {
  const current = { id: a, startedAt: now - 199_999 };
  const r = station(t, { current, lastSeen: now - 60_000, queue: [b, c] }, [a, b, c]);
  r.clock.step = 1;
  assert.deepEqual(r.skip(current), { skipped: true });
  assert.deepEqual(r.stored().current, { id: b, startedAt: now, firstAir: true });
  assert.equal(r.stored().lastSeen, now);
});

test("an expired tap cannot renew presence or vote on the successor", t => {
  const current = { id: a, startedAt: now - 200_000 };
  const lastSeen = now - 60_000;
  const r = station(t, { current, queue: [b, c] }, [a, b, c]);
  r.clock.at = lastSeen;
  r.read(false);
  r.clock.at = now;
  assert.equal(r.skip(current).stale, true);
  assert.equal(r.read().current.id, b);
  assert.equal(r.stored().lastSeen, lastSeen);
  r.clock.at = lastSeen + 90_000;
  assert.equal(r.read().studio.audience, false);
});

test("catch-up cannot admit a tap for the start it is about to assign", t => {
  const current = { id: a, startedAt: now - 200_000 };
  for (const queue of [[], [b, c]]) {
    const r = station(t, { current, lastSeen: 0, queue }, [a, ...queue]);
    const tap = { id: queue[0] || a, startedAt: now };
    assert.equal(r.skip(tap).stale, true);
    const view = r.read();
    assert.equal(view.current.id, tap.id);
    assert.equal(view.current.startedAt, now);
    assert.equal(view.room.listeners, 0);
    assert.equal(view.studio.audience, false);
  }
});

test("a trim remembers broadcasts even when the recording is still needed", t => {
  const history = [saved(d), { id: d, airedAt: 13 }, { id: b, airedAt: 21 }, { id: c, airedAt: 0 }];
  const r = station(t, { current: live, queue: [b, c], history }, [a, b, c, d]);
  assert.equal(r.skip(live).skipped, true);
  const s = r.stored();
  assert.deepEqual(s.history, [{ id: a, airedAt: live.startedAt }, saved(d)]);
  assert.deepEqual(s.lastAir, { [b]: 21, [c]: 0, [d]: 13 });
  for (const id of [a, b, c, d]) assert.ok(r.onDisk("tracks", id));
  assert.equal(r.library().find(song => song.id === d).airedAt, 13);
  assert.equal(s.current.firstAir, false);
  assert.equal(r.skip(s.current).skipped, true);
  assert.deepEqual(r.stored().current, { id: c, startedAt: now, firstAir: false });
});

test("broadcast evidence survives moving, missing, already archived and immovable files", t => {
  // History order wins even if the wall clock was set back between broadcasts.
  const history = [saved(a), saved(c), { id: c, airedAt: 43 }, { id: c, airedAt: 80 },
    { id: d, airedAt: 0 }, saved(e), { id: f, airedAt: null }, { id: g, airedAt: 34 },
    { id: h, airedAt: 56 }, { id: i, airedAt: 78 }, { id: j, airedAt: "19" }];
  // g is already in the library, h is missing, i has a nonempty destination.
  const r = station(t, { current: live, queue: [b], history, lastAir: { [e]: 65 } },
    [a, b, c, d, e, f, i, j], [g, i]);
  assert.equal(r.skip(live).skipped, true);
  const last = r.stored().lastAir;
  assert.deepEqual(last, { [c]: 43, [d]: 0, [e]: 65, [g]: 34, [h]: 56, [i]: 78 });
  assert.ok(r.onDisk("tracks", i));
  for (const id of [c, d, e, f, g, j]) assert.ok(r.onDisk("library", id));
  const songs = r.library();
  assert.deepEqual(songs.filter(song => song.airedAt != null).map(song => song.airedAt),
    [live.startedAt, 78, 65, 43, 34, 0]);
  for (const id of [f, j]) assert.equal(Object.hasOwn(songs.find(song => song.id === id), "airedAt"), false);
});
