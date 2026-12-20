const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Router } = require("express");
const { installCatalog } = require("./catalog.js");
const { createStore, libraryUrl } = require("./public/library.js");

const recordingId = n => String(n).repeat(16);

// Run the registered routes against a small on-disk library without starting the station.
function catalog(t, state, recordings) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "jam-library-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const directory = id => path.join(root, "tracks", id);
  const metadata = id => path.join(directory(id), "meta.json");
  for (const [id, created] of recordings) {
    fs.mkdirSync(directory(id), { recursive: true });
    const track = { id, file: "audio.mp3" };
    if (created != null) track.createdAt = new Date(created).toISOString();
    fs.writeFileSync(path.join(directory(id), track.file), "");
    fs.writeFileSync(metadata(id), JSON.stringify(track));
    fs.utimesSync(metadata(id), 1, 1);
  }
  const router = Router();
  const trackInfo = id => JSON.parse(fs.readFileSync(metadata(id), "utf8"));
  installCatalog(router, root, () => state, trackInfo, directory, () => {});
  function request(url, query, body) {
    let reply;
    const get = header => header === "X-Jam-Listener" ? "listener-test-browser" : undefined;
    router({ method: body ? "POST" : "GET", url, get, query, body }, {
      set() { return this; },
      json(value) { reply = JSON.parse(JSON.stringify(value)); },
    }, error => assert.fail(error || url));
    return reply;
  }
  return {
    read: (query = {}) => request("/api/library", query),
    like: id => request("/api/likes", {}, { id }),
  };
}

test("a retune can save an unheard song without erasing earlier broadcasts of others", t => {
  const [saved, repeated, retired, legacy] = [1, 2, 3, 4].map(recordingId);
  const state = {
    queue: [], likes: {}, lastAir: { [retired]: 20_000, [legacy]: null },
    history: [
      { id: saved, airedAt: null, savedBeforeAir: true },
      { id: repeated, airedAt: null, savedBeforeAir: true },
      { id: retired, airedAt: null, savedBeforeAir: true },
      { id: repeated, airedAt: 30_000 }, { id: repeated, airedAt: 10_000 },
      { id: legacy, airedAt: null },
    ],
  };
  const { read } = catalog(t, state, [[saved, 40_000], [repeated, 500], [retired, 500], [legacy]]);
  const { tracks } = read();
  assert.deepEqual(tracks.map(song => [song.id, song.airedAt]), [
    [saved, null], [repeated, 30_000], [retired, 20_000], [legacy, undefined],
  ]);
  assert.deepEqual(tracks[0], {
    id: saved, file: "audio.mp3", createdAt: new Date(40_000).toISOString(),
    airedAt: null, liked: false, likeCount: 0, bytes: 0,
  });
  assert.equal(Object.hasOwn(tracks[3], "airedAt"), false);
});

test("Liked includes the live song and the queue, and follows a first airing without reindexing", t => {
  const [live, queued, other] = [1, 2, 3].map(recordingId);
  const state = {
    current: { id: live, startedAt: 30_000 }, queue: [queued], likes: {},
    history: [{ id: other, airedAt: 20_000 }],
  };
  const { read, like } = catalog(t, state, [[live, 100], [queued, 200], [other, 300]]);
  like(live);
  like(queued);
  for (const sort of ["recent", "popular"])
    assert.deepEqual(read({ sort }).tracks.map(song => song.id), [other]);
  const liked = () => read({ sort: "liked" }).tracks.map(song => [song.id, song.airedAt]);
  assert.deepEqual(liked(), [[live, 30_000], [queued, null]]);
  state.history.unshift({ id: live, airedAt: state.current.startedAt });
  state.current = { id: state.queue.shift(), startedAt: 50_000 };
  assert.deepEqual(liked(), [[queued, 50_000], [live, 30_000]]);
});

test("popular pages break ties by recency and recording ID without inventing air dates", t => {
  const [saved, aired, older, favorite] = [1, 2, 3, 4].map(recordingId);
  const state = {
    queue: [], likes: { [saved]: 2, [aired]: 2, [older]: 2, [favorite]: 3 },
    history: [
      { id: saved, airedAt: null, savedBeforeAir: true },
      { id: aired, airedAt: 40_000 }, { id: older, airedAt: 30_000 },
    ],
  };
  const { read } = catalog(t, state, [[saved, 40_000], [aired, 500], [older, 500], [favorite, 200]]);
  assert.deepEqual(read().tracks.map(song => song.id), [saved, aired, older, favorite]);
  const first = read({ sort: "popular", limit: 2 });
  const second = read({ sort: "popular", limit: 2, offset: 2 });
  assert.equal(first.total, 4);
  assert.equal(second.total, 4);
  assert.deepEqual([...first.tracks, ...second.tracks].map(song => [song.id, song.airedAt]), [
    [favorite, undefined], [saved, null], [aired, 40_000], [older, 30_000],
  ]);
});

const mk = (n, extra = {}) => Array.from({ length: n }, (_, i) =>
  ({ id: "t" + i, title: "T" + i, likeCount: i, liked: false, airedAt: 1000 - i, ...extra }));

function rig(all, opts = {}) {
  const calls = [], plays = [];
  const store = createStore({
    mix: opts.mix,
    fetchLibrary: async (url) => {
      calls.push(url);
      const u = new URL(url, "http://x");
      const off = +u.searchParams.get("offset"), lim = +u.searchParams.get("limit");
      const q = u.searchParams.get("q");
      const pool = q ? all.filter((t) => t.title.includes(q)) : all;
      return { tracks: pool.slice(off, off + lim), total: pool.length };
    },
    heart: opts.heart || (async () => true),
    replay: (t) => plays.push(t.id),
  });
  return { store, calls, plays };
}

test("url carries offset, limit, query and sort", () => {
  assert.equal(libraryUrl("a b", "popular", 50), "/api/library?offset=50&limit=50&q=a+b&sort=popular");
});

test("song details distinguish private playback from the station's air dates and queue", () => {
  const page = require("node:fs").readFileSync("public/index.html", "utf8");
  const fields = {};
  const $ = id => fields[id] ??= { focus() {} };
  const env = {
    $, window: {}, document: { createElement: () => ({}), querySelector: () => ({}) },
    state: { serverNow: 125, current: { id: "live" }, queue: [{ id: "queued" }] }, mode: "live",
    currentTrack: () => env.archiveTrack, castSession: null, updateLyrics() {},
    fmtTime: String, fmtDur: () => "2:00",
  };
  const airing = page.match(/function stationAiring\(\)[\s\S]*?^}/m)[0];
  const open = page.match(/function openDetail\([\s\S]*?^}/m)[0];
  const click = page.match(/^\$\("npTitle"\)\.onclick.*$/m)[0];
  require("node:vm").runInNewContext(airing + "\n" + open + "\n" + click, env);
  for (const [track, label] of [
    [{ id: "live", airedAt: 42 }, "Live now"],
    [{ id: "queued", airedAt: null }, "in the queue"],
    [{ id: "saved", airedAt: null }, "saved before airing"],
    [{ id: "legacy" }, "Air date unknown"],
    [{ id: "old", airedAt: 0 }, "aired 0"],
  ]) {
    env.mode = "live";
    env.openDetail(track);
    assert.equal($("sheetMeta").textContent, `${label} · 2:00`);
    env.mode = "archive";
    env.archiveTrack = track;
    $("npTitle").onclick();
    const station = track.id === "live" ? "On air at 125" : label;
    assert.equal($("sheetMeta").textContent, `Private replay · ${station} · 2:00`);
  }
  env.openDetail(env.state.current);
  assert.equal($("sheetMeta").textContent, "On air at 125 · 2:00");
  delete env.state.serverNow;
  env.archiveTrack = env.state.current;
  $("npTitle").onclick();
  assert.equal($("sheetMeta").textContent, "Private replay · Last station update · 2:00");
});

test("paginates without duplicating rows", async () => {
  const { store } = rig(mk(120));
  await store.reload();
  assert.equal(store.s.tracks.length, 50);
  await store.loadMore(); await store.loadMore();
  assert.equal(store.s.tracks.length, 120);
  assert.equal(new Set(store.s.tracks.map((t) => t.id)).size, 120);
  assert.equal(store.loadMore(), null);
});

test("a stale search answer never overwrites a newer one", async () => {
  const all = mk(5); const release = [];
  const store = createStore({
    fetchLibrary: (url) => new Promise((res) => release.push(() =>
      res({ tracks: /q=old/.test(url) ? [all[0]] : [all[1]], total: 1 }))),
    heart: async () => true, replay() {},
  });
  const a = store.setQuery("old"), b = store.setQuery("new");
  release[1](); await b; release[0](); await a;
  assert.deepEqual(store.s.tracks.map((t) => t.id), ["t1"]);
  assert.equal(store.s.loading, false);
});

test("like is optimistic and rolls back on failure", async () => {
  const ok = rig(mk(2)); await ok.store.reload();
  const t = ok.store.s.tracks[1];
  const p = ok.store.like(t);
  assert.equal(t.liked, true); assert.equal(t.likeCount, 2);
  assert.equal(await p, true);
  const bad = rig(mk(2), { heart: async () => false }); await bad.store.reload();
  const u = bad.store.s.tracks[1];
  assert.equal(await bad.store.like(u), false);
  assert.equal(u.liked, false); assert.equal(u.likeCount, 1);
});

test("unlike sends false", async () => {
  const seen = [];
  const { store } = rig(mk(1, { liked: true, likeCount: 3 }), { heart: async (t, on) => (seen.push(on), true) });
  await store.reload(); await store.like(store.s.tracks[0]);
  assert.deepEqual(seen, [false]); assert.equal(store.s.tracks[0].likeCount, 2);
});

test("mix off or nothing playing: next is not handled", async () => {
  const { store, plays } = rig(mk(3)); await store.reload();
  assert.equal(store.next(), false);
  store.play(store.s.tracks[0]); assert.equal(store.next(), false);
  assert.deepEqual(plays, ["t0"]);
});

test("mix advances through the list, loads the next page, then wraps", async () => {
  const { store, plays } = rig(mk(51), { mix: true }); await store.reload();
  store.play(store.s.tracks[48]);
  assert.equal(store.next(), true); assert.equal(plays.at(-1), "t49");
  store.play(store.s.tracks[49]);
  assert.equal(store.next(), true);          // end of page: async fetch
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(plays.at(-1), "t50");
  assert.equal(store.next(), true);          // end of everything: wrap
  assert.equal(plays.at(-1), "t0");
});

test("mix follows the current search results", async () => {
  const { store, plays } = rig(mk(20), { mix: true });
  await store.setQuery("T1");                // T1, T10..T19
  store.play(store.s.tracks[0]); store.next();
  assert.equal(plays.at(-1), "t10");
});

test("refresh prepends a newly aired song and keeps loaded rows", async () => {
  const all = mk(60); const { store } = rig(all);
  await store.reload(); await store.loadMore();
  all.unshift({ id: "new", title: "N", likeCount: 0, liked: false, airedAt: 2000 });
  await store.refresh();
  assert.equal(store.s.tracks[0].id, "new");
  assert.equal(store.s.tracks.length, 61);
});

test("a saved recording that goes live leaves Recent, even on a previously loaded page", async () => {
  for (const size of [2, 60]) {
    const all = mk(size);
    all.at(-1).airedAt = null;
    const { store } = rig(all);
    await store.reload();
    await store.loadMore();
    const live = all.pop();
    all.unshift({ id: "just-aired", airedAt: 2000 });
    await store.refresh(live.id);
    assert.deepEqual(store.s.tracks, all);
  }
});

test("view mounts once, keeps the search box across polls, and draws rows", async () => {
  class N {
    constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
      this.classList = { add: (c) => (this.className += " " + c), toggle: (c, on) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean)); on ? set.add(c) : set.delete(c); this.className = [...set].join(" "); },
        contains: (c) => this.className.split(/\s+/).includes(c) }; this.className = ""; this.textContent = ""; }
    get firstChild() { return this.children[0]; } get nextSibling() { const p = this.parent; return p && p.children[p.children.indexOf(this) + 1]; }
    append(...k) { k.forEach((c) => { c.parent = this; this.children.push(c); }); }
    appendChild(c) { this.append(c); return c; }
    insertBefore(c, ref) { this.children = this.children.filter((x) => x !== c); c.parent = this;
      const i = ref ? this.children.indexOf(ref) : this.children.length; this.children.splice(i, 0, c); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
    setAttribute(k, v) { this.attrs[k] = v; } addEventListener(e, f) { this.listeners[e] = f; }
    querySelector(sel) { const c = sel.replace(".", ""); const walk = (n) => { for (const k of n.children) {
      if (k.tag === c || k.className.split(/\s+/).includes(c)) return k; const r = walk(k); if (r) return r; } };
      return walk(this); }
  }
  const host = new N("div"); const doc = { createElement: (t) => new N(t), getElementById: (id) => (id === "history" ? host : null) };
  const all = mk(3);
  all[0].airedAt = null;
  delete all[1].airedAt;
  const win = { document: doc, jamListener:"listener-test-browser", fetch: async (_,options) => { assert.equal(options.headers["X-Jam-Listener"],"listener-test-browser"); return { ok: true, json: async () => ({ tracks: structuredClone(all), total: 3 }) }; },
    jamHeart: async () => true, jamReplay() {}, localStorage: { getItem: () => null, setItem() {} } };
  const lib = require("./public/library.js").init(win);
  lib.render({ history: [{ id: "t0" }] });
  await new Promise(resolve => setImmediate(resolve));
  const input = host.children[0];
  assert.equal(host.children[2].tag, "div");
  const list = host.children[3];
  assert.equal(list.children.length, 3);
  const firstRow = list.children[0];
  lib.render({ history: [{ id: "t0" }] });
  assert.equal(host.children[0], input); assert.equal(list.children[0], firstRow);
  assert.equal(firstRow.parts.title.textContent, "T0");
  assert.equal(firstRow.parts.sub.textContent, "Not aired yet");
  assert.equal(list.children[1].parts.sub.textContent, "Air date unknown");
  const airedAt = Date.UTC(2026, 11, 19, 12);
  const date = new Date(airedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  all[0] = { ...all[0], airedAt };
  lib.render({ history: [{ id: "t0", airedAt }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(list.children[0], firstRow);
  assert.equal(firstRow.parts.sub.textContent, date);

  // Liked is a collection of its own now, not a sort of these results.
  assert.equal(host.querySelector(".lib-sorts").children.some(button => button.textContent === "Liked"), false);
  assert.equal(lib.next(), false);
});

test("library rows carry the public file size for an honest download estimate", t => {
  const id = recordingId(1);
  const lib = catalog(t, { current: null, queue: [], history: [], likes: {}, hearts: {} }, [[id, 1]]);
  assert.equal(lib.read({ ids: id }).tracks[0].bytes, 0);
  assert.equal(lib.read({}).tracks[0].bytes, 0);
});
