const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createQueue, createEngine, createJournal, bindMediaSession, configureAudioSession,
  createOwnership, readSession, writeSession,
} = require("./public/playback.js");

const song = n => ({ id: String(n).repeat(16).slice(0, 16), title: "Song " + n });
const ids = entries => entries.map(e => e.track.id[0]);
// A seeded generator makes every shuffle in these tests repeatable.
function seeded(seed = 7) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

test("a song can appear twice and each occurrence keeps its own key", () => {
  const q = createQueue();
  q.replace([song(1), song(2), song(1)]);
  const keys = q.view().items.map(i => i.key);
  assert.equal(new Set(keys).size, 3);
  assert.equal(q.advance().track.id, song(2).id);
  const again = q.advance();
  assert.equal(again.track.id, song(1).id);
  assert.notEqual(again.key, keys[0]);
});

test("repeat one repeats only an automatic end; Next still moves on", () => {
  const q = createQueue();
  q.replace([song(1), song(2)]);
  q.setRepeat("one");
  const first = q.current().key;
  assert.equal(q.advance({ auto: true }).key, first);
  assert.equal(q.advance().track.id, song(2).id);
});

test("the queue ends without repeat and wraps with repeat all", () => {
  const q = createQueue();
  q.replace([song(1), song(2)], 1);
  assert.equal(q.advance({ auto: true }), null);
  assert.equal(q.current().track.id, song(2).id, "the last song stays current at the end");
  q.setRepeat("all");
  assert.equal(q.advance({ auto: true }).track.id, song(1).id);
  assert.equal(q.back().track.id, song(2).id, "back from the first song wraps with repeat all");
});

test("shuffle plays every song once per cycle and a new cycle never repeats the last song", () => {
  for (let seed = 1; seed < 40; seed++) {
    const q = createQueue({ random: seeded(seed) });
    q.replace([1, 2, 3, 4, 5].map(song), 2, { shuffle: true, repeat: "all" });
    assert.equal(q.current().track.id, song(3).id, "shuffle starts with the chosen song");
    const cycle = [q.current().track.id];
    for (let i = 0; i < 4; i++) cycle.push(q.advance({ auto: true }).track.id);
    assert.equal(new Set(cycle).size, 5, "no repeats before every song has played");
    const last = cycle.at(-1);
    assert.notEqual(q.advance({ auto: true }).track.id, last);
  }
});

test("turning shuffle off returns to the listener's order at the same song", () => {
  const q = createQueue({ random: seeded(3) });
  q.replace([1, 2, 3, 4, 5].map(song));
  q.setShuffle(true);
  const now = q.advance().track.id;
  q.setShuffle(false);
  assert.equal(q.current().track.id, now);
  assert.deepEqual(ids(q.view().items), ["1", "2", "3", "4", "5"]);
});

test("play next, add, move and remove edit only the upcoming songs", () => {
  const q = createQueue();
  q.replace([1, 2, 3].map(song));
  q.playNext(song(9));
  q.add(song(8));
  assert.deepEqual(ids(q.upcoming()), ["9", "2", "3", "8"]);
  const eight = q.view().items.find(i => i.track.id[0] === "8").key;
  assert.equal(q.move(eight, 0), true);
  assert.deepEqual(ids(q.upcoming()), ["8", "9", "2", "3"]);
  assert.equal(q.move(q.current().key, 2), false, "the current song can't be moved");
  const nine = q.view().items.find(i => i.track.id[0] === "9").key;
  assert.deepEqual(q.remove(nine), { removed: true, current: false });
  assert.deepEqual(ids(q.upcoming()), ["8", "2", "3"]);
  const before = q.revision;
  assert.deepEqual(q.remove(q.current().key), { removed: true, current: true });
  assert.equal(q.current().track.id, song(8).id, "the following song becomes current");
  assert.ok(q.revision > before);
});

test("a stored queue restores exactly and rejects inconsistent snapshots", () => {
  const q = createQueue({ random: seeded(5) });
  q.replace([1, 2, 3, 1].map(song), 1, { shuffle: true, repeat: "all", context: { kind: "playlist", id: "p" } });
  const snap = JSON.parse(JSON.stringify(q.snapshot()));
  const r = createQueue();
  assert.equal(r.restore(snap), true);
  assert.deepEqual(r.view().items, q.view().items);
  assert.equal(r.current().key, q.current().key);
  assert.deepEqual(r.view().context, { kind: "playlist", id: "p" });
  for (const broken of [
    { ...snap, v: 2 }, { ...snap, pos: 9 }, { ...snap, base: snap.base.slice(1) },
    { ...snap, seq: [...snap.seq, snap.seq[0]], base: [...snap.base, snap.base[0]] },
    { ...snap, repeat: "forever" }, { ...snap, seq: snap.seq.map(e => ({ ...e, track: {} })) },
  ]) assert.equal(createQueue().restore(broken), false);
});

/* ------------------------------------------------------------ engine */
// Enough of HTMLMediaElement to drive the engine's decisions. A test plays the
// browser's part by firing events in the order a real element would.
function fakeMedia() {
  const target = new EventTarget();
  const media = Object.defineProperties(target, Object.getOwnPropertyDescriptors({
    paused: true, ended: false, seeking: false, readyState: 0, currentTime: 0, duration: NaN,
    error: null, attrs: {}, plays: 0, playResult: null, loads: [],
    getAttribute(name) { return this.attrs[name] ?? null; },
    removeAttribute(name) { delete this.attrs[name]; },
    load() {},
    set src(url) { this.attrs.src = url; this.loads.push(url); this.ended = false; this.readyState = 0; this.currentTime = 0; },
    get src() { return this.attrs.src; },
    play() {
      this.plays++;
      if (this.playResult) return this.playResult;
      this.paused = false;
      return Promise.resolve();
    },
    pause() { if (!this.paused) { this.paused = true; this.fire("pause"); } },
    fire(type) { this.dispatchEvent(new Event(type)); },
  }));
  return media;
}
const settle = () => new Promise(r => setImmediate(r));

test("each occurrence ends once even when the browser repeats ended", () => {
  const media = fakeMedia(), ends = [];
  const engine = createEngine(media, { onEnded: (key, gen) => ends.push([key, gen]) });
  engine.load({ key: "a", url: "/audio/a" });
  media.fire("ended"); media.fire("ended");
  assert.equal(ends.length, 1);
  engine.load({ key: "a", url: "/audio/a" });
  media.fire("ended");
  assert.equal(ends.length, 2, "a new generation of the same song may end again");
});

test("a late play() rejection from a replaced source cannot change the state", async () => {
  const media = fakeMedia();
  let reject;
  media.playResult = new Promise((_, r) => { reject = r; });
  const engine = createEngine(media);
  engine.load({ key: "a", url: "/audio/a" });
  media.playResult = null;
  engine.load({ key: "b", url: "/audio/b" });
  media.fire("playing");
  reject(Object.assign(Error("blocked"), { name: "NotAllowedError" }));
  await settle();
  assert.equal(engine.state().observed, "playing");
  assert.equal(engine.state().key, "b");
});

test("a blocked first play asks for a gesture and keeps the wish", async () => {
  const media = fakeMedia(), asked = [];
  media.playResult = Promise.reject(Object.assign(Error("no"), { name: "NotAllowedError" }));
  media.playResult.catch(() => {});
  const engine = createEngine(media, { onNeedsGesture: s => asked.push(s.reason) });
  engine.load({ key: "a", url: "/audio/a" });
  await settle();
  assert.deepEqual(asked, ["needs-gesture"]);
  assert.equal(engine.state().desired, "playing");
  assert.equal(engine.state().observed, "paused");
});

test("a pause the listener chose is never resumed by recovery; a system pause is reported as interrupted", () => {
  let t = 0;
  const media = fakeMedia();
  const engine = createEngine(media, { now: () => t });
  engine.load({ key: "a", url: "/audio/a" });
  media.fire("playing");
  engine.pause("user");
  assert.equal(engine.state().observed, "paused");
  assert.equal(engine.state().desired, "paused");
  t += 60000;
  assert.equal(engine.check(), "idle");
  assert.equal(media.plays, 1, "no recovery play after a chosen pause");

  engine.play("user");
  media.fire("playing");
  media.paused = true; media.fire("pause"); // the headset was unplugged
  assert.equal(engine.state().observed, "interrupted");
  assert.equal(engine.state().desired, "playing");
  t += 60000;
  assert.equal(engine.check(), "idle", "an interruption waits for the listener");
});

test("a frozen element escalates once per check and stops at a bounded ask", () => {
  let t = 0;
  const media = fakeMedia(), asked = [];
  const engine = createEngine(media, { now: () => t, onNeedsGesture: () => asked.push(t), positionFor: () => 42 });
  engine.load({ key: "a", url: "/audio/a" });
  media.fire("playing");
  media.currentTime = 10; media.fire("timeupdate");
  const steps = [];
  for (let i = 0; i < 12; i++) { t += 7000; steps.push(engine.check()); }
  assert.deepEqual(steps.filter(s => !["waiting", "asked"].includes(s)), ["wait", "play", "reload", "reload", "ask"]);
  assert.equal(media.loads.length, 3, "the original load plus two bounded reloads of the same song");
  assert.ok(media.loads.every(url => url === "/audio/a"), "recovery never changes the song");
  assert.equal(asked.length, 1);
  assert.equal(engine.state().observed, "error");
});

test("progress clears a stall and casting suspends the watchdog", () => {
  let t = 0;
  const media = fakeMedia();
  const engine = createEngine(media, { now: () => t });
  engine.load({ key: "a", url: "/audio/a" });
  media.fire("playing");
  t += 7000;
  assert.equal(engine.check({ remote: true }), "idle");
  assert.equal(engine.check(), "wait");
  media.currentTime = 3;
  t += 1000;
  assert.equal(engine.check(), "ok");
});

test("the journal keeps no query strings, blob URLs or long ids", () => {
  const journal = createJournal({ limit: 3 });
  journal.note("load", { url: "/audio/abcdef0123456789?replay=1", blob: "blob:https://x/y", id: "a".repeat(32), obj: { nested: 1 } });
  const [row] = journal.rows();
  assert.equal(row.url, "/audio/abcdef0123456789");
  assert.equal(row.blob, "blob:");
  assert.equal(row.id, "…");
  assert.equal("obj" in row, false);
  for (let i = 0; i < 5; i++) journal.note("x");
  assert.equal(journal.rows().length, 3);
});

test("media session handlers are guarded one by one and position is only finite", () => {
  const calls = [];
  const session = {
    setActionHandler(action, f) { if (action === "seekto") throw Error("unsupported"); calls.push([action, !!f]); },
    setPositionState(p) { calls.push(["position", p]); },
  };
  const bound = bindMediaSession(session, { play() {}, pause() {}, seekto() {}, nexttrack() {} });
  assert.deepEqual(bound.actions().sort(), ["nexttrack", "pause", "play"]);
  assert.equal(bound.position({ duration: NaN, position: 1 }), false);
  assert.equal(bound.position({ duration: 100, position: 120 }), true);
  assert.deepEqual(calls.at(-1), ["position", { duration: 100, position: 100, playbackRate: 1 }]);
  bound.state("buffering");
  assert.equal(session.playbackState, "paused", "never claim playing before sound");
  bound.state("playing");
  assert.equal(session.playbackState, "playing");
});

test("audio session asks for playback once and tolerates its absence", () => {
  const nav = { audioSession: { type: "auto" } };
  assert.equal(configureAudioSession(nav), true);
  assert.equal(nav.audioSession.type, "playback");
  assert.equal(configureAudioSession(nav), false);
  assert.equal(configureAudioSession({}), false);
  const throwing = { get audioSession() { throw Error("frozen"); } };
  assert.equal(configureAudioSession(throwing), false);
});

test("a tab that starts sound asks the others to yield, never itself", () => {
  const channels = [];
  class Channel {
    constructor() { channels.push(this); }
    postMessage(data) { for (const c of channels) if (c !== this) c.onmessage?.({ data }); }
    close() {}
  }
  const yields = [];
  const a = createOwnership({ id: "a", Channel, onYield: d => yields.push("a<-" + d.id) });
  createOwnership({ id: "b", Channel, onYield: d => yields.push("b<-" + d.id) });
  a.claim();
  assert.deepEqual(yields, ["b<-a"]);
});

test("a stored session older than a week, from the future or another version is ignored", () => {
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  writeSession(storage, "s", { position: 12, mode: "private" }, 1000);
  assert.equal(readSession(storage, "s", 2000).position, 12);
  assert.equal(readSession(storage, "s", 1000 + 8 * 86400000), null);
  assert.equal(readSession(storage, "s", 0 - 120000), null);
  store.set("s", JSON.stringify({ v: 0, at: 1000, position: 1 }));
  assert.equal(readSession(storage, "s", 2000), null);
  store.set("s", "{not json");
  assert.equal(readSession(storage, "s", 2000), null);
});

/* ------------------------------------------------------------ choosing and waiting */
test("choosing a row selects that exact occurrence, earlier or later, and unknown keys change nothing", () => {
  const q = createQueue();
  q.replace([song(1), song(2), song(3)], 1);           // playing B in A/B/C
  const [a, , c] = q.view().items.map(i => i.key);
  assert.equal(q.select(a).key, a, "a played row is chosen, not the end of the list");
  assert.equal(q.index, 0);
  assert.equal(q.select(c).key, c);
  const before = q.revision;
  assert.equal(q.select("gone"), null);
  assert.equal(q.select(undefined), null);
  assert.equal(q.revision, before, "an unknown key is inert");
  q.remove(a);
  assert.equal(q.select(a), null, "a removed key is stale and inert");
  assert.equal(q.current().key, c);
});

test("choosing works the same with duplicates, shuffle and repeat", () => {
  const q = createQueue({ random: seeded(3) });
  q.replace([song(1), song(2), song(1), song(3)], 0, { shuffle: true });
  q.setRepeat("all");
  const items = q.view().items;
  const twins = items.filter(i => i.track.id === song(1).id).map(i => i.key);
  for (const key of twins) {
    assert.equal(q.select(key).key, key, "each copy of the same song is its own row");
    assert.equal(q.view().items[q.index].key, key);
  }
  q.setRepeat("one");
  const other = items.find(i => i.track.id === song(3).id).key;
  assert.equal(q.select(other).key, other);
  assert.equal(q.advance({ auto: true }).key, other, "repeat one stays on the chosen song");
  q.setShuffle(false);
  assert.equal(q.current().key, other, "turning shuffle off keeps the chosen song");
});

test("a waiting list puts a first song at the front without passing over the others", () => {
  const q = createQueue();
  q.add(song(1)); q.add(song(2));
  assert.deepEqual(ids(q.view().items), ["1", "2"]);
  q.playNext(song(3), { first: true });
  assert.deepEqual(ids(q.view().items), ["3", "1", "2"]);
  assert.equal(q.current().track.id, song(3).id);
  q.setShuffle(true); q.setShuffle(false);
  assert.deepEqual(ids(q.view().items), ["3", "1", "2"], "the listener's order keeps it first");
  q.playNext(song(4));
  assert.deepEqual(ids(q.view().items), ["3", "4", "1", "2"], "an ordinary play next still follows the current song");
});

/* ------------------------------------------------------------ one recording, two occurrences */
test("a different occurrence of the same recording starts at its own offset", () => {
  const media = fakeMedia();
  const engine = createEngine(media);
  engine.load({ key: "a", url: "/audio/x?replay=1" });
  media.readyState = 4; media.currentTime = 37;
  engine.load({ key: "b", url: "/audio/x?replay=1", at: 0 });
  assert.equal(media.currentTime, 0, "manual Next to the same recording starts again");
  assert.equal(media.loads.length, 1, "no reload is needed");
  media.currentTime = 50;
  engine.load({ key: "c", url: "/audio/x?replay=1", at: 12 });
  assert.equal(media.currentTime, 12, "an explicit offset is honoured");
  media.currentTime = 20;
  engine.load({ key: "c", url: "/audio/x?replay=1" });
  assert.equal(media.currentTime, 20, "the same occurrence keeps its place, so a live airing stays aligned");
});

test("before metadata arrives a new occurrence waits to be cued", () => {
  const media = fakeMedia();
  const engine = createEngine(media);
  engine.load({ key: "a", url: "/audio/x", at: 30 });
  engine.load({ key: "b", url: "/audio/x", at: 0 });
  media.readyState = 1; media.currentTime = 0; media.fire("loadedmetadata");
  assert.equal(media.currentTime, 0, "the earlier offset does not leak into the new occurrence");
});

/* ------------------------------------------------------------ storage and interruptions */
test("a session survives storage that throws when it is first touched", () => {
  const denied = () => { throw Object.assign(Error("denied"), { name: "SecurityError" }); };
  assert.equal(readSession(denied, "s"), null);
  assert.equal(writeSession(denied, "s", { position: 1 }), false);
  assert.equal(writeSession(() => null, "s", { position: 1 }), false, "no storage is not a success");
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(writeSession(() => storage, "s", { position: 3, mode: "private" }, 1000), true);
  assert.equal(readSession(() => storage, "s", 2000).position, 3);
});

test("only a session interruption can bring sound back, and a chosen pause cancels it", () => {
  const { createInterruption } = require("./public/playback.js");
  let t = 0;
  const call = createInterruption({ now: () => t });
  call.session("interrupted"); t += 200; call.paused(); t += 30000;
  assert.equal(call.session("active"), true, "a call that ends resumes once");
  assert.equal(call.session("active"), false);

  const unplug = createInterruption({ now: () => t });
  unplug.paused(); t += 5000;
  assert.equal(unplug.session("active"), false, "an unplugged headset never resumes on the speaker");
  unplug.paused(); t += 60000; unplug.session("interrupted"); t += 1000;
  assert.equal(unplug.session("active"), false, "a later call does not revive an earlier unplug");

  const chosen = createInterruption({ now: () => t });
  chosen.paused(); chosen.session("interrupted");
  chosen.clear();                                   // the listener pressed Pause or Stop
  assert.equal(chosen.session("active"), false);

  const old = createInterruption({ now: () => t });
  old.paused(); old.session("interrupted"); t += 121000;
  assert.equal(old.session("active"), false, "a long interruption waits for the listener");
});

test("a failed source is an error, not an interruption, and the same address is fetched again", () => {
  const media = fakeMedia();
  const engine = createEngine(media);
  engine.load({ key: "a", url: "/audio/x?replay=1" });
  media.error = { code: 4 }; media.fire("error");
  media.paused = true; media.fire("pause");            // the element stops with the failure
  assert.equal(engine.state().observed, "error");
  assert.equal(engine.state().reason, "unsupported");
  engine.load({ key: "b", url: "/audio/x?replay=1" });
  assert.equal(media.loads.length, 2, "a failed element loads the address again");
});

test("in a waiting list the second song can move up to play first", () => {
  const q = createQueue();
  q.add(song(1)); q.add(song(2)); q.add(song(3));
  const second = q.view().items[1].key;
  assert.equal(q.lead(second), true);
  assert.deepEqual(ids(q.view().items), ["2", "1", "3"]);
  assert.equal(q.current().key, second);
  assert.equal(q.lead(second), false, "the first song is already first");
  assert.equal(q.lead("gone"), false);
});
