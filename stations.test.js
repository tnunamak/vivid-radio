const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("./public/stations.js");
const { createQueue } = require("./public/playback.js");

const song = (id, extra = {}) => ({ id, title: "Song " + id, ...extra });
const fresh = id => song(id, { station: "s1", fresh: true });
const station = (id, upNext = [], extra = {}) => ({ id, name: "Station " + id, text: "warm synths",
  kind: "station", stage: "ready", upNext, tracks: [], touched: 1, ...extra });
const ids = queue => queue.view().items.slice(queue.index + 1).map(e => e.track.id);
const settle = () => new Promise(resolve => setImmediate(resolve));

// The studio's API, the page's player and a clock, around the real queue.
function setup({ stations = [], made = station("s1", [song("a"), song("b"), song("c")]), now = null } = {}) {
  const calls = [], data = { stations, kept: [], studio: { streams: 1, freshEvery: 1, full: false }, made, fail: 0 };
  const reply = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => structuredClone(body) });
  async function fetch(path, { method, body, headers }) {
    body = body && JSON.parse(body); calls.push({ method, path, body });
    if (method !== "GET") assert.equal(headers["X-Jam-Private"], "1");
    if (data.fail) { if (data.fail === "network") throw Error("offline"); return reply(data.fail, { error: "No." }); }
    const [, id, action] = path.match(/^\/api\/private(?:\/([^/]+))?(?:\/(\w+))?$/), s = data.stations.find(s => s.id === id);
    if (method === "GET") return reply(200, data);
    if (!id) { data.stations.unshift({ ...data.made, name: body.name || data.made.name, kind: body.kind }); return reply(201, { id: data.made.id, station: data.stations[0], studio: data.studio }); }
    if (!s) return reply(404, { error: "That station is gone." });
    if (method === "DELETE") { data.stations = data.stations.filter(o => o !== s); return reply(204); }
    if (action === "keep") return reply(204);
    if (!action) Object.assign(s, body);
    return reply(200, { station: s, studio: data.studio });
  }
  const timers = new Map(); let n = 0;
  const clock = { setTimeout(f, ms) { timers.set(++n, { f, ms }); return n; }, clearTimeout(id) { timers.delete(id); } };
  const run = async ms => { for (const [id, t] of [...timers]) if (t.ms === ms) { timers.delete(id); await t.f(); } await settle(); };
  const queue = createQueue(), log = { loads: [], said: [], live: 0 };
  let heard = now, on = true;
  const player = {
    now: () => heard, listening: () => on, say: (text, action) => log.said.push({ text, action }),
    toLive() { log.live++; heard = { track: song("air"), live: true, position: 9 }; },
    take(entry, keep, position = 0) { heard = { track: entry.track, live: false, position }; if (!keep) log.loads.push(entry.track.id); },
  };
  const ctl = S.createController({ client: S.createClient(fetch), queue, player, clock });
  // What the page does when the sounding song ends.
  const end = async () => { if (!ctl.ended() && queue.index + 1 < queue.length) player.take(queue.advance()); ctl.moved(); await settle(); };
  return { ctl, queue, log, data, calls, end, run, player, pause() { on = false; ctl.moved(); }, resume() { on = true; ctl.moved(); }, sent: path => calls.filter(c => c.path.endsWith(path)) };
}

test("a station from the song on air keeps that song sounding", async () => {
  const x = setup({ now: { track: song("air"), live: true, position: 40 } });
  await x.ctl.fromSong(song("air")); await settle();
  assert.deepEqual(x.log.loads, []);
  assert.equal(x.ctl.active, true);
  assert.equal(x.ctl.name, "More like Song air");
  assert.deepEqual(ids(x.queue), ["a", "b", "c"]);
  assert.deepEqual(x.calls[0].body.from, [{ track: "air" }]);
});

test("a station from another song plays that song first", async () => {
  const x = setup({ now: { track: song("air"), live: true, position: 40 } });
  await x.ctl.fromSong(song("old")); await settle();
  assert.deepEqual(x.log.loads, ["old"]);
});

test("a station from words plays at once and is named at a word boundary", async () => {
  const x = setup();
  await x.ctl.fromWords("slow warm synths with a voice that sounds far away"); await settle();
  assert.deepEqual(x.log.loads, ["a"]);
  assert.equal(x.ctl.name, "Slow warm synths with a voice that");
});

test("with nothing suitable, the music goes on until the first song is ready", async () => {
  const x = setup({ made: station("s1"), now: { track: song("air"), live: true, position: 3 } });
  await x.ctl.fromWords("death metal"); await settle();
  assert.equal(x.ctl.active, false);
  assert.equal(x.ctl.waiting.id, "s1");
  assert.deepEqual([x.log.loads, x.log.live], [[], 0]);
  x.data.stations[0].upNext = [fresh("n1")];
  await x.run(4000);
  assert.deepEqual(x.log.loads, [], "a song is not cut off");
  await x.end();
  assert.deepEqual(x.log.loads, ["n1"]);
  assert.equal(x.ctl.active, true);
});

test("a new station that must wait leaves the old one playing", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.data.made = station("s2");
  await x.ctl.fromWords("death metal"); await settle();
  assert.equal(x.ctl.station.id, "s1");
  assert.equal(x.ctl.waiting.id, "s2");
  await x.end();
  assert.deepEqual(x.log.loads, ["a", "b"]);
});

test("a fresh song goes ahead of library songs, never ahead of the listener's own choice", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.queue.playNext(song("mine"));
  x.data.stations[0].upNext = [fresh("n1"), song("a"), song("b")];
  await x.run(12000);
  assert.deepEqual(ids(x.queue), ["mine", "n1", "b", "c"]);
  assert.deepEqual(x.log.loads, ["a"], "the playing song is untouched");
});

test("a lost reply keeps the queue playing, and heard songs are reported once it returns", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); x.ctl.moved(); await settle();
  x.data.fail = "network";
  await x.end(); await x.end();
  assert.deepEqual(x.log.loads, ["a", "b", "c"]);
  x.data.fail = 0; const before = x.calls.length;
  await x.run(12000);
  assert.deepEqual(x.calls[before].body.heard.map(t => t.id), ["b", "c"]);
  await x.run(12000);
  assert.equal(x.calls.at(-1).body.heard, undefined);
});

test("a station that runs dry waits, then plays the next song by itself", async () => {
  const x = setup({ made: station("s1", [song("a")]) });
  await x.ctl.fromWords("warm"); await settle();
  x.data.stations[0].upNext = [];
  await x.end();
  assert.equal(x.ctl.dry, true);
  x.data.stations[0].upNext = [fresh("n1")];
  await x.run(4000);
  assert.deepEqual(x.log.loads, ["a", "n1"]);
  assert.equal(x.ctl.dry, false);
});

test("a paused listener does not hold a place in the studio", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.pause(); await settle();
  const before = x.sent("/presence").length;
  await x.run(12000); await x.run(12000);
  assert.equal(x.sent("/presence").length, before);
});

test("playing anything else ends the station", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.player.take(x.queue.replace([song("other")])); x.ctl.moved(); await settle();
  assert.equal(x.ctl.active, false);
  assert.equal(x.ctl.snapshot(), null);
  const before = x.calls.length;
  await x.run(12000);
  assert.equal(x.calls.length, before);
});

test("undo removes a new station and leaves the song alone", async () => {
  const x = setup({ now: { track: song("old"), live: false, position: 61 } });
  await x.ctl.fromSong(song("old")); await settle();
  x.log.said.at(-1).action.run(); await settle();
  assert.equal(x.ctl.active, false);
  assert.deepEqual([x.log.loads, x.log.live, x.data.stations], [[], 0, []]);
  assert.equal(x.player.now().position, 61);
});

test("a new sound drops the songs lined up for the old one; a new name does not", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  await x.ctl.change("s1", { name: "Evening" }); await settle();
  assert.equal(x.queue.context.title, "Evening");
  assert.deepEqual(ids(x.queue), ["b", "c"]);
  x.data.stations[0].upNext = [song("x"), song("y")];
  await x.ctl.change("s1", { text: "colder" }); await settle();
  assert.deepEqual(ids(x.queue), ["x", "y"]);
  assert.deepEqual(x.log.loads, ["a"]);
});

test("a deleted station can be brought back until the studio is told", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.ctl.remove("s1");
  assert.equal(x.log.live, 1);
  assert.equal(x.calls.some(c => c.method === "DELETE"), false);
  x.log.said.at(-1).action.run(); await settle();
  assert.equal(x.ctl.stations.length, 1);
  x.ctl.remove("s1"); await x.run(7000);
  assert.equal(x.calls.some(c => c.method === "DELETE"), true);
  assert.equal(x.ctl.stations.length, 0);
});

test("a heart on a private song stays in the studio's private list", async () => {
  const x = setup({ made: station("s1", [fresh("n1")]) });
  await x.ctl.fromWords("warm"); await x.ctl.load();
  const t = x.queue.current().track;
  assert.equal(await x.ctl.heart(t), true);
  assert.deepEqual(x.sent("/keep")[0].body, { track: "n1", keep: true });
  assert.equal(x.ctl.isKept(t), true);
  assert.equal(await x.ctl.heart(t), false);
  assert.equal(x.ctl.kept.length, 0);
});

test("one song is made without touching what plays", async () => {
  const x = setup({ made: station("s1"), now: { track: song("air"), live: true, position: 3 } });
  await x.ctl.fromWords("a song about rain", "song"); await settle();
  assert.deepEqual([x.log.loads, x.log.live, x.ctl.active, x.ctl.waiting], [[], 0, false, null]);
});

test("a reload offers the station back at the same place", async () => {
  const x = setup({ stations: [station("s1", [song("b"), song("c")])] });
  x.ctl.resume({ station: { id: "s1", name: "Station s1" }, track: song("a"), position: 33 }); await settle();
  assert.equal(x.player.now().position, 33);
  assert.deepEqual(ids(x.queue), ["b", "c"]);
});

test("a station removed elsewhere lets its queued songs finish", async () => {
  const x = setup();
  await x.ctl.fromWords("warm"); await settle();
  x.data.stations = [];
  await x.run(12000);
  assert.equal(x.ctl.active, false);
  assert.deepEqual(ids(x.queue), ["b", "c"]);
});

test("the studio sentence is silent when every song is new", () => {
  assert.equal(S.studioSentence({ streams: 1, freshEvery: 1, full: false }), "");
  assert.match(S.studioSentence({ streams: 4, freshEvery: 3.1, full: false }), /4 stations right now, so about 1 song in 3 is brand new/);
  assert.match(S.studioSentence({ streams: 9, freshEvery: 9, full: true }), /busy/);
});

test("a late answer never replaces what the listener chose meanwhile", async () => {
  const other = x => { x.player.take(x.queue.replace([song("other")])); x.ctl.moved(); };
  const live = x => { x.queue.replace([]); x.player.toLive(); x.ctl.moved(); };
  for (const choose of [other, live, x => x.pause()]) {
    const x = setup({ now: { track: song("old"), live: false, position: 61 } });
    x.queue.replace([song("old")]);
    const asked = x.ctl.fromSong(song("old")); choose(x);
    const playing = x.player.now(), loads = [...x.log.loads];
    await asked; await settle();
    assert.equal(x.ctl.active, false);
    assert.deepEqual([x.player.now(), x.log.loads], [playing, loads]);
    const said = x.log.said.at(-1);
    assert.equal(said.action.label, "Play");
    said.action.run(); await settle();
    assert.equal(x.ctl.active, true, "one tap still starts it");
  }
});

test("of two stations asked for together, the last one plays", async () => {
  const x = setup({ stations: [station("s1", [song("a")]), station("s2", [song("b")])] });
  await Promise.all([x.ctl.play("s1"), x.ctl.play("s2")]); await settle();
  assert.equal(x.ctl.station.id, "s2");
  assert.deepEqual(x.log.loads, ["b"]);
});

test("an old undo leaves a later station playing and supplied", async () => {
  const x = setup({ now: { track: song("air"), live: true, position: 40 } });
  await x.ctl.fromSong(song("air")); await settle();
  const undo = x.log.said.at(-1).action;
  x.data.made = station("s2", [song("d"), song("e"), song("f")]);
  await x.ctl.fromSong(song("old")); x.ctl.moved(); await settle();
  undo.run(); await settle();
  assert.equal(x.ctl.station.id, "s2");
  assert.deepEqual(x.data.stations.map(s => s.id), ["s2"]);
  const before = x.sent("/s2/presence").length;
  await x.run(12000);
  assert.ok(x.sent("/s2/presence").length > before);
});

test("undo puts back the songs that were lined up before", async () => {
  const x = setup({ now: { track: song("p2"), live: false, position: 61 } });
  x.queue.replace([song("p1"), song("p2"), song("p3")], 1, { context: { title: "Mine" } });
  await x.ctl.fromSong(song("p2")); await settle();
  x.log.said.at(-1).action.run(); await settle();
  assert.deepEqual([x.queue.current().track.id, ids(x.queue), x.queue.context.title], ["p2", ["p3"], "Mine"]);
  assert.deepEqual([x.log.loads, x.log.live], [[], 0]);
});

test("a station still being made waits through the music, and a new choice ends the wait", async () => {
  const ask = async () => {
    const x = setup({ made: station("s1"), now: { track: song("m1"), live: false, position: 3 } });
    x.queue.replace([song("m1"), song("m2")]);
    await x.ctl.fromWords("death metal"); x.ctl.moved(); await settle();
    return x;
  };
  let x = await ask();
  await x.end();
  assert.equal(x.ctl.waiting.id, "s1", "the next song by itself is not a choice");
  await x.end(); x.queue.replace([]); x.player.toLive(); x.ctl.moved(); await settle();
  assert.equal(x.ctl.waiting.id, "s1", "nor is live radio after the last one");
  x = await ask();
  x.queue.replace([]); x.player.toLive(); x.ctl.moved(); await settle();
  assert.equal(x.ctl.waiting, null);
  x.data.stations[0].upNext = [fresh("n1")];
  await x.run(4000); await x.end();
  assert.deepEqual(x.log.loads, []);
});

test("a station that ran dry stays silent while the listener is paused", async () => {
  const x = setup({ made: station("s1", [song("a")]) });
  await x.ctl.fromWords("warm"); await settle();
  x.data.stations[0].upNext = [];
  await x.end(); x.pause(); await settle();
  x.data.stations[0].upNext = [fresh("n1")];
  await x.run(4000);
  assert.deepEqual(x.log.loads, ["a"]);
  x.resume(); await settle();
  assert.deepEqual(x.log.loads, ["a", "n1"]);
});

test("a song that is over does not come back when its station answers late", async () => {
  const x = setup({ now: { track: song("air"), live: true, position: 200 } });
  const asked = x.ctl.fromSong(song("air"));
  x.player.now().track = song("next"); x.ctl.moved();
  await asked; await settle();
  assert.deepEqual([x.log.loads, x.ctl.active, x.player.now().track.id], [[], false, "next"]);
  assert.equal(x.log.said.at(-1).action.label, "Play");
});
