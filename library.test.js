const test = require("node:test");
const assert = require("node:assert/strict");
const { createStore, libraryUrl } = require("./public/library.js");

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
  const win = { document: doc, jamListener:"listener-test-browser", fetch: async (_,options) => { assert.equal(options.headers["X-Jam-Listener"],"listener-test-browser"); return { ok: true, json: async () => ({ tracks: all, total: 3 }) }; },
    jamHeart: async () => true, jamReplay() {}, localStorage: { getItem: () => null, setItem() {} } };
  const lib = require("./public/library.js").init(win);
  lib.render({ history: [{ id: "t0" }] });
  await new Promise((r) => setTimeout(r, 5));
  const input = host.children[0];
  assert.equal(host.children[2].tag, "div");
  const list = host.children[3];
  assert.equal(list.children.length, 3);
  const firstRow = list.children[0];
  lib.render({ history: [{ id: "t0" }] });
  assert.equal(host.children[0], input); assert.equal(list.children[0], firstRow);
  assert.equal(firstRow.parts.title.textContent, "T0");
  assert.equal(lib.next(), false);
});
