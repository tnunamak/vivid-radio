const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Router } = require("express");
const { installCatalog } = require("./catalog.js");
const { createStore } = require("./public/library.js");

const id = n => n.toString(16).padStart(16, "0");
const [a, b, c, d] = [1, 2, 3, 4].map(id);
const listener = "collection-listener-1";

// Exercise the same handlers with a changing station clock, without a server.
function catalog(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "jam-collection-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const directory = key => path.join(root, "tracks", key);
  const songs = new Map([
    [a, { title: "Echo", tags: "bossa nova, brushed drums", references: [{ artist: "Credit A", title: "Other work" }] }],
    [b, { title: "Echo", tags: "piano, slow", libraryTags: ["quiet keys"] }],
    [c, { title: "Current" }],
    [d, { title: "Queued" }],
  ]);
  for (const [key, song] of songs) {
    Object.assign(song, { id: key, file: "audio.mp3", durationSec: 90, caption: "recording instructions" });
    fs.mkdirSync(directory(key), { recursive: true });
    fs.writeFileSync(path.join(directory(key), song.file), "");
    fs.writeFileSync(path.join(directory(key), "meta.json"), JSON.stringify(song));
  }
  const state = {
    current: { id: c, startedAt: 9000 }, queue: [d], likes: {},
    history: [{ id: b, airedAt: 8000 }, { id: a, airedAt: 7000 }],
  };
  const router = Router(), accesses = [];
  const { mine } = installCatalog(router, root, () => state, key => {
    accesses.push(key);
    return songs.get(key);
  }, directory, () => assert.fail("reading the library must not save state"));
  function read(query) {
    const result = { status: 200 };
    const get = name => name === "X-Jam-Listener" ? listener : undefined;
    router({ method: "GET", url: "/api/library", get, query }, {
      status(code) { result.status = code; return this; },
      set(name, value) { result[name] = value; return this; },
      json(body) { result.body = structuredClone(body); },
    }, err => assert.fail(err || "No library response"));
    return result;
  }
  return { read, state, songs, accesses, mine, directory };
}

test("recording lookup keeps exact identity through retunes and skips missing audio", t => {
  const { read, state, directory } = catalog(t);
  const query = { ids: [d, a, id(50), c, b].join(",") };
  const reply = read(query);
  assert.equal(reply["Cache-Control"], "private, no-store");
  assert.deepEqual(reply.body.tracks.map(t => [t.id, t.airedAt]), [[d, null], [a, 7000], [c, 9000], [b, 8000]]);
  assert.deepEqual(read({}).body.tracks.map(t => t.id), [b, a]);
  state.history.unshift({ id: c, airedAt: 9000 });
  state.current = { id: d, startedAt: 12000 }; state.queue = [];
  fs.unlinkSync(path.join(directory(a), "audio.mp3"));
  const refreshed = read(query).body;
  assert.equal(refreshed.total, 3);
  assert.deepEqual(refreshed.tracks.map(t => [t.id, t.airedAt]), [[d, 12000], [c, 9000], [b, 8000]]);
});

test("lookup rejects an invalid batch before reading even the first song", t => {
  const { read, accesses } = catalog(t);
  for (const ids of ["", [a, b], a + ",broken", a + "," + a, "A".repeat(16),
    Array.from({ length: 51 }, (_, n) => id(n)).join(",")]) {
    assert.equal(read({ ids }).status, 400);
  }
  assert.deepEqual(accesses, []);
});

test("search finds display tags and real reference credits without searching listener identities", t => {
  const { read } = catalog(t);
  for (const [q, expected] of [["BRUSHED DRUMS", a], ["credit a", a], ["Other work", a], ["quiet keys", b]]) {
    assert.deepEqual(read({ q }).body.tracks.map(t => t.id), [expected]);
  }
  assert.equal(read({ q: listener }).body.total, 0);
});

const collection = require("./public/collection.js");

function browser() {
  const data = new Map([["jj.listener", JSON.stringify(listener)]]);
  let writes = 0;
  const win = {
    jamListener: listener, crypto, navigator: { onLine: true },
    localStorage: {
      getItem(key) { return data.get(key) ?? null; },
      setItem(key, value) { writes++; data.set(key, value); },
    },
  };
  return { win, data, writes: () => writes };
}

test("playlist order survives reload and renaming without copying song text or favorite state", () => {
  const { win, data, writes } = browser();
  const shelf = collection.openPlaylists(win);
  assert.deepEqual(shelf.lists, []);
  assert.equal(writes(), 0);
  const first = shelf.create("   Two versions   ", b);
  const second = shelf.create("Later");
  shelf.add(first.id, a);
  assert.throws(() => shelf.add(first.id, b), /already/i);
  assert.throws(() => shelf.add(first.id, { station: a, track: c }), /recording/i);
  assert.throws(() => shelf.rename(second.id, "two versions"), /name/i);
  assert.throws(() => shelf.rename(first.id, "   "), /name/i);
  assert.throws(() => shelf.move(first.id, 0, -1));
  shelf.move(first.id, 1, -1);
  shelf.rename(first.id, "Echoes");
  const expected = [{ id: first.id, name: "Echoes", ids: [a, b] }, { id: second.id, name: "Later", ids: [] }];
  assert.deepEqual(collection.playlists(win), expected);
  assert.equal(writes(), 5);
  delete win.jamListener; // cold offline page reads the existing identity
  assert.deepEqual(collection.playlists(win), expected);
  assert.equal(writes(), 5);
  const reopened = collection.openPlaylists(win);
  reopened.remove(first.id, 0);
  reopened.drop(second.id);
  assert.deepEqual(collection.playlists(win), [{ ...expected[0], ids: [b] }]);
  data.set("jj.listener", JSON.stringify("another-listener-22"));
  assert.deepEqual(collection.playlists(win), []);
  assert.throws(() => reopened.add(first.id, c), /changed/i);
  data.set("jj.listener", JSON.stringify(listener));
  assert.deepEqual(collection.playlists(win)[0].ids, [b]);
});

test("storage errors and stale tabs cannot overwrite the last good list or claim persistence", () => {
  const { win, data, writes } = browser();
  const stale = collection.openPlaylists(win), current = collection.openPlaylists(win);
  const list = current.create("One", a);
  assert.throws(() => stale.create("Another"), /changed/i);
  win.localStorage.setItem = () => { throw new Error("quota"); };
  assert.throws(() => current.remove(list.id, 0), /save/i);
  assert.deepEqual(current.lists[0].ids, [a]);
  const key = [...data.keys()].find(key => key !== "jj.listener");
  data.set(key, "[broken");
  assert.throws(() => collection.openPlaylists(win), /read/i);
  assert.deepEqual(collection.playlists(win), []);
  assert.equal(data.get(key), "[broken");
  Object.defineProperty(win, "localStorage", { get() { throw new Error("blocked"); } });
  assert.throws(() => collection.openPlaylists(win), /storage/i);
  assert.deepEqual(collection.playlists(win), []);
  assert.equal(writes(), 1);
});

test("a long playlist is resolved by id, never by result position, title or broken input", async () => {
  const ids = Array.from({ length: 52 }, (_, index) => id(index + 1));
  const calls = [];
  const tracks = await collection.lookup([...ids, "broken", a], async url => {
    const keys = new URL(url, "http://local").searchParams.get("ids").split(",");
    calls.push(keys.length);
    assert.ok(!keys.includes("broken"));
    const matches = keys.filter(key => key !== b).map(key => ({ id: key, title: "Echo" }));
    return { tracks: [...matches.reverse(), { id: id(500) }, { id: b, station: c }] };
  });
  assert.deepEqual(calls, [50, 2]);
  assert.equal(tracks.get(a).title, "Echo");
  assert.equal(tracks.has(b), false);
  assert.equal(tracks.has(id(500)), false);
  assert.equal(tracks.size, 51);
});

function room(status = 201) {
  const calls = [];
  const win = { navigator: { onLine: true }, fetch: async (url, options) => {
    calls.push({ url, ...options });
    if (url === "/api/private/access")
      return { status: 204, headers: { get: key => key === "X-Jam-Room" ? "draft-room" : null } };
    assert.equal(url, "/api/private");
    return { status, json: async () => ({ id: d }) };
  } };
  return { win, calls };
}

test("a draft is inert until confirmation, freezes exact refs and sends only editable text", async () => {
  const { win, calls } = room();
  const refs = [{ track: b }, { station: c, track: a }];
  const submit = await collection.stationDraft(win, refs);
  assert.deepEqual(calls.map(c => c.url), ["/api/private/access"]);
  refs[0].track = d;
  const result = submit("  Slower  ", "Keep the rhythm, no vocals");
  await assert.rejects(submit("Other", ""), /already/i);
  assert.equal(await result, d);
  assert.equal(calls.length, 2);
  const call = calls[1];
  assert.equal(call.method, "POST");
  assert.deepEqual(call.headers, {
    "Content-Type": "application/json", "X-Jam-Private": "1", "X-Jam-Room": "draft-room",
  });
  assert.deepEqual(JSON.parse(call.body), {
    kind: "station", name: "Slower", text: "Keep the rhythm, no vocals",
    from: [{ track: b }, { station: c, track: a }],
  });
  await assert.rejects(submit("Again", ""), /already/i);
  assert.equal(calls.length, 2);
});

test("offline, missing room, invalid references and stale drafts cannot create a station", async () => {
  const { win, calls } = room();
  for (const refs of [[], [{ track: "broken" }], [{ station: "", track: a }],
    [{ track: a }, { track: a }], [{ track: b, caption: "do not send" }],
    Array.from({ length: 101 }, (_, n) => ({ track: id(n) }))]) {
    await assert.rejects(collection.stationDraft(win, refs));
  }
  assert.equal(calls.length, 0);
  const submit = await collection.stationDraft(win, [{ track: a }]);
  await assert.rejects(submit("Name", "https://example.invalid/song"), /link/i);
  await assert.rejects(submit("x".repeat(81), ""));
  await assert.rejects(submit("", "x".repeat(1001)));
  win.navigator.onLine = false;
  await assert.rejects(submit("", ""), /online/i);
  await assert.rejects(collection.stationDraft(win, [{ track: a }]), /online/i);
  assert.equal(calls.length, 1);
  win.navigator.onLine = true;
  win.fetch = async () => ({ status: 204, headers: { get: () => null } });
  await assert.rejects(collection.stationDraft(win, [{ track: a }]), /room/i);
  for (const [code, message] of [[403, /room/i], [404, /sound/i], [409, /full/i], [412, /changed/i]]) {
    const denied = room(code);
    const send = await collection.stationDraft(denied.win, [{ track: a }]);
    await assert.rejects(send("", ""), message);
    assert.equal(denied.calls.length, 2);
  }
});

test("playlist replay keeps the order chosen at Play and hands back to the current broadcast exactly once", async () => {
  const songs = [a, b, c].map(id => ({ id, title: "Echo" }));
  const heard = [];
  const player = createStore({
    mix: true, replay: t => heard.push(t.id),
    fetchLibrary: async () => ({ tracks: [songs[1], songs[0]], total: 2 }),
  });
  await player.reload();
  const queue = [songs[2], songs[0], songs[1]];
  player.playSequence(queue);
  queue.reverse(); // edits to the source and later browsing cannot program playback
  await player.setQuery("something else");
  assert.equal(player.next(), true);
  assert.equal(player.next(), true);
  assert.equal(player.next(), false);
  assert.equal(player.s.playingId, null);
  assert.deepEqual(heard, [c, a, b]);
  player.playSequence(songs, 1);
  assert.equal(player.next(), true);
  player.stop();
  assert.equal(player.next(), false);
  assert.deepEqual(heard, [c, a, b, b, c]);
});

test("a pending legacy Mix page cannot seize an independently started playlist, even on the same song", async () => {
  let finish;
  const one = { id: a }, two = { id: b }, three = { id: c }, heard = [];
  const player = createStore({
    mix: true, replay: t => heard.push(t.id),
    fetchLibrary: url => /offset=0/.test(url) ? { tracks: [one], total: 2 }
      : new Promise(resolve => { finish = () => resolve({ tracks: [two], total: 2 }); }),
  });
  await player.reload();
  player.play(one);
  assert.equal(player.next(), true);
  player.playSequence([one, three]);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(heard, [a, a]);
  assert.equal(player.next(), true);
  assert.deepEqual(heard, [a, a, c]);
});

// Drive the classic scripts through their public navigation and actual handlers.
// This fixture implements the small DOM surface the drawer uses, without a browser.
function drawer() {
  const doc = { activeElement: null };
  class Element {
    constructor(tag) {
      this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.listeners = {};
      this.value = this.textContent = this.className = "";
      this.classList = {
        add: cls => this.classList.toggle(cls, true),
        contains: cls => this.className.split(/\s+/).includes(cls),
        toggle: (cls, yes) => {
          const classes = new Set(this.className.split(/\s+/));
          if (yes) classes.add(cls); else classes.delete(cls);
          this.className = [...classes].join(" ").trim();
        },
      };
    }
    matches(selector) { return selector.startsWith(".") ? this.classList.contains(selector.slice(1)) : this.tag === selector; }
    closest(selector) { return selector === "[hidden]" && this.hidden ? this : this.parentNode?.closest(selector); }
    get isConnected() { return this === root || !!this.parentNode?.isConnected; }
    get text() { return this.textContent + this.children.map(c => c.text).join(""); }
    all(selector) {
      if (this.hidden) return [];
      return [...(this.matches(selector) ? [this] : []), ...this.children.flatMap(c => c.all(selector))];
    }
    querySelector(selector) { return this.all(selector)[0]; }
    append(...nodes) { for (const n of nodes) this.appendChild(n); }
    appendChild(n) { this.insertBefore(n, null); return n; }
    insertBefore(n, ref) {
      n.remove(); n.parentNode = this;
      this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, n);
    }
    replaceChildren(...nodes) { for (const c of [...this.children]) c.remove(); this.append(...nodes); }
    remove() {
      if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
      this.parentNode = null;
    }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    addEventListener(k, fn) { this.listeners[k] = fn; }
    focus() { doc.activeElement = this; }
    async click() {
      assert.ok(this.isConnected && !this.disabled && !this.closest("[hidden]"), "unavailable control " + this.text);
      this.focus();
      if (this.type === "submit") await this.parentNode.listeners.submit({ preventDefault() {} });
      else await this.listeners.click();
      await new Promise(resolve => setImmediate(resolve));
    }
  }
  const root = new Element("div");
  doc.createElement = tag => new Element(tag);
  doc.getElementById = key => key === "history" ? root : null;
  const get = selector => {
    const item = selector.startsWith(".") ? root.querySelector(selector)
      : root.all("button").find(b => b.text === selector);
    assert.ok(item, "Missing " + selector + " among " + root.all("button").map(b => b.text));
    return item;
  };
  return { doc, root, get, click: selector => get(selector).click() };
}

async function library(t, options = {}) {
  const ui = drawer(), db = catalog(t), local = options.local || browser();
  ui.doc.documentElement = { dataset: options.rehearsal ? { rehearsal: "" } : {} };
  const downloaded = options.downloaded || new Map(), listeners = {};
  const posts = [], replays = [], hearts = [], reads = [];
  const setDownloads = new Set();
  const win = {
    ...local.win, document: ui.doc,
    addEventListener(type, callback) { listeners[type] = callback; },
    jamDownloads: {
      subscribe(fn) { setDownloads.add(fn); },
      list: async () => [...downloaded.values()].map(t => ({ id: t.id, title: t.title, tags: t.tags })),
      async save(t) {
        if (options.downloadFailure) throw Error("No space for this download");
        downloaded.set(t.id, t);
        setDownloads.forEach(fn => fn());
      },
      async remove(id) { downloaded.delete(id); setDownloads.forEach(fn => fn()); },
    },
    jamReplay(song) { replays.push(song.id); },
    async jamHeart(song, on) { hearts.push([song.id, on]); return true; },
    async fetch(url, request) {
      if (request.method === "POST") {
        assert.equal(url, "/api/private");
        posts.push(request);
        return { status: options.status || 201, json: async () => ({ id: c }) };
      }
      reads.push(url);
      if (url === "/api/private/access") return {
        status: options.unpaired ? 200 : 204, headers: { get: () => "bound-room" },
      };
      assert.ok(url.startsWith("/api/library?"));
      assert.equal(request.headers["X-Jam-Listener"], listener);
      if (options.failCatalog) throw Error("offline");
      const query = Object.fromEntries(new URL(url, "http://local").searchParams);
      const reply = db.read(query);
      return { ok: reply.status === 200, json: async () => reply.body };
    },
  };
  const context = { window: win, URLSearchParams, clearTimeout, setTimeout };
  for (const script of ["collection", "library"]) {
    require("node:vm").runInNewContext(fs.readFileSync("public/" + script + ".js", "utf8"), context);
  }
  const lib = win.jamLibrary;
  lib.render({ ...db.state, myLikes: options.liked || [] });
  await new Promise(resolve => setImmediate(resolve));
  return { ...ui, ...db, win, lib, local, posts, reads, replays, hearts, downloaded, listeners };
}

test("find two identically titled recordings, save to one list, edit, reload, play and return to live", async t => {
  const ui = await library(t);
  const { root, get, click, doc, win, lib, local, posts, replays } = ui;
  const titles = root.all(".lib-play").map(n => n.attrs["aria-label"]);
  assert.notEqual(titles[0], titles[1]);
  assert.equal(root.all(".lib-play").length, 2);
  for (const b of root.all("button")) assert.equal(b.all("button").length, 1);
  await click("bossa nova");
  assert.equal(root.all(".lib-play").length, 1);
  await click(".lib-heart");
  assert.deepEqual(ui.hearts, [[a, true]]);
  const origin = get(".lib-options");
  await origin.click();
  assert.doesNotMatch(get(".lib-editor").text, /recording instructions/);
  assert.equal(get(".lib-credit").text, "Credit A");
  await click("Add to playlist");
  get(".lib-input").value = "Sunday";
  await click("Create and add");
  assert.equal(doc.activeElement, origin);
  const input = get(".lib-search");
  lib.render({ ...ui.state, myLikes: [], likes: {} });
  assert.equal(get(".lib-heart").attrs["aria-pressed"], "false");
  assert.equal(get(".lib-search"), input);

  lib.add(ui.songs.get(b)); // the same entry point as the now-playing sheet
  await click("Sunday");
  assert.deepEqual(collection.playlists(win)[0].ids, [a, b]);
  await click("Playlists");
  await click(".lib-item");
  await click("Edit playlist");
  await root.all(".lib-order")[1].querySelector("button").click();
  assert.deepEqual(collection.playlists(win)[0].ids, [b, a]);
  await click("Rename");
  get(".lib-input").value = "Evening";
  await click("Save name");
  assert.equal(collection.playlists(win)[0].name, "Evening");
  assert.deepEqual(posts, []); assert.deepEqual(replays, []);

  const again = await library(t, { local, liked: [a] });
  await again.click("Playlists");
  await again.click(".lib-item");
  assert.equal(again.root.all(".lib-heart")[1].attrs["aria-pressed"], "true");
  await again.click("Play playlist");
  await again.click("All playlists");
  await again.click("Back to library");
  again.lib.render({ myLikes: [], likes: {}, current: { id: d, startedAt: 11000 } });
  assert.equal(again.lib.next(), true);
  assert.deepEqual(again.replays, [b, a]);
  assert.equal(again.lib.next(), false);
  assert.equal(again.root.querySelector(".lib-now"), undefined);
  assert.deepEqual(again.posts, []);
});

test("private generation requires the final button, preserves the note and never retunes or starts playing", async t => {
  const { win, lib, root, get, click, posts, replays, songs } = await library(t);
  const source = collection.openPlaylists(win);
  const list = source.create("Keep this name local", b);
  source.add(list.id, a);
  await lib.moreLike({ ...songs.get(b), directive: "Never send this", url: "https://example.invalid" });
  assert.equal(root.querySelector("textarea").value, "More like this");
  await click("Back");
  assert.deepEqual(posts, []);
  await click("Playlists"); await click(".lib-item"); await click("More like this");
  assert.deepEqual(posts, []);
  const note = root.querySelector("textarea");
  note.value = "Slower. Keep the drums.";
  lib.render({ myLikes: [a], likes: { [a]: 1 }, current: songs.get(c) });
  assert.equal(root.querySelector("textarea"), note);
  const accept = get("Create private station");
  await accept.click();
  assert.equal(posts.length, 1);
  assert.deepEqual(JSON.parse(posts[0].body), {
    kind: "station", name: "", text: note.value, from: [{ track: b }, { track: a }],
  });
  assert.equal(posts[0].headers["X-Jam-Room"], "bound-room");
  assert.equal(root.querySelector("a").href, "/studio/listen.html");
  assert.deepEqual(replays, []);
});

test("a changed or missing private room never quietly sends a new request", async t => {
  const unpaired = await library(t, { unpaired: true });
  await unpaired.click(".lib-options");
  assert.equal(unpaired.root.querySelector(".lib-station"), undefined);
  const ui = await library(t, { status: 412 });
  await ui.click(".lib-options"); await ui.click("More like this");
  await ui.click("Create private station");
  assert.match(ui.get(".lib-editor").text, /room changed/i);
  assert.equal(ui.get("Create private station").disabled, true);
  assert.equal(ui.posts.length, 1);
});

test("downloads stay independent of likes and playlist edits and remain playable after a failed lookup", async t => {
  const ui = await library(t);
  const { lib, root, get, win, local, click, downloaded } = ui;
  await root.all(".lib-options")[1].click();
  await click("Download");
  assert.equal(get(".lib-download").text, "Remove download");
  assert.deepEqual([...downloaded.keys()], [a]);
  assert.deepEqual(ui.hearts, []);
  await click("Back");
  lib.add(ui.songs.get(b));
  get(".lib-input").value = "Trip";
  await click("Create and add");
  lib.add(ui.songs.get(a)); await click("Trip");
  const again = await library(t, { local, downloaded, failCatalog: true });
  again.win.navigator.onLine = false;
  again.listeners.offline();
  await again.click("Playlists"); await again.click(".lib-item");
  const choices = again.root.all(".lib-play");
  assert.equal(choices[0].disabled, true);
  assert.equal(choices[1].disabled, false);
  assert.equal(again.root.querySelector(".lib-station"), undefined);
  await again.click("Play available songs");
  assert.deepEqual(again.replays, [a]); assert.equal(again.lib.next(), false);
  await again.click("All playlists"); await again.click("Back to library");
  await again.click("Downloads");
  assert.equal(again.get(".lib-offline").href, "/downloads.html");
  await again.click(".lib-options"); await again.click("Remove download");
  assert.equal(downloaded.has(a), true);
  await again.click("Remove from this device");
  assert.equal(again.root.querySelector(".lib-play"), undefined);
  assert.deepEqual([...downloaded.keys()], []);
  assert.deepEqual(collection.playlists(win)[0].ids, [b, a]);
  assert.deepEqual(again.posts, []);
});

test("a failed download remains retryable without marking the song saved", async t => {
  const ui = await library(t, { downloadFailure: true });
  await ui.click(".lib-options"); await ui.click("Download");
  assert.match(ui.get(".lib-editor").text, /No space/);
  assert.equal(ui.get("Download").disabled, false);
  assert.equal(ui.downloaded.size, 0);
});

test("removing an unavailable or valid song updates the exact order and restores whole-list creation", async t => {
  const { win, root, get, click, posts } = await library(t);
  const source = collection.openPlaylists(win);
  const list = source.create("Archive", b);
  source.add(list.id, id(999));
  source.add(list.id, a);
  await click("Playlists"); await click(".lib-item");
  assert.equal(get("More like this").disabled, true);
  assert.equal(root.all(".lib-play")[1].disabled, true);
  await click("Edit playlist");
  await root.all("button").filter(b => b.text === "Remove")[1].click();
  await click("Done editing");
  assert.equal(get("More like this").disabled, false);
  await click("Edit playlist"); await click("Remove"); await click("Done editing");
  assert.equal(get("More like this").disabled, false);
  await click("More like this"); await click("Create private station");
  assert.deepEqual(JSON.parse(posts[0].body).from, [{ track: a }]);
  await click("Back");
  await click("Edit playlist"); await click("Delete");
  assert.equal(collection.playlists(win).length, 1);
  await click("Delete playlist");
  assert.deepEqual(collection.playlists(win), []);
});

test("a refused replay never shows a phantom playlist or advances it on the next end", () => {
  const player = createStore({ mix: true, replay: () => false });
  assert.equal(player.playSequence([{ id: a }, { id: b }]), false);
  assert.equal(player.s.playingId, null);
  assert.equal(player.next(), false);
});

test("a failed change to Liked cannot label the previous search results as favorites", async () => {
  const player = createStore({
    async fetchLibrary(url) {
      if (url.includes("sort=liked")) throw Error("unreachable");
      return { tracks: [{ id: a, liked: false }], total: 1 };
    },
  });
  await player.reload();
  await player.setSort("liked");
  assert.equal(player.s.error, true);
  assert.deepEqual(player.s.tracks, []);
});

test("a refused local save keeps the editor, its text and the original playlist", async t => {
  const ui = await library(t);
  collection.openPlaylists(ui.win).create("Saved", a);
  await ui.click("Playlists"); await ui.click(".lib-item"); await ui.click("Edit playlist"); await ui.click("Rename");
  ui.win.localStorage.setItem = () => { throw Error("blocked"); };
  ui.get(".lib-input").value = "Proposed";
  await ui.click("Save name");
  assert.equal(ui.get(".lib-input").value, "Proposed");
  assert.match(ui.get(".lib-editor").text, /Couldn’t save/);
  assert.equal(collection.playlists(ui.win)[0].name, "Saved");
  assert.deepEqual(ui.posts, []);
});

test("a blocked store does not disable catalog replay or silently invent a saved playlist", async t => {
  const local = browser();
  local.win.localStorage = { getItem() { throw Error("blocked"); } };
  const ui = await library(t, { local });
  await ui.click("Playlists");
  assert.match(ui.get(".lib-notice").text, /storage/);
  await ui.click("Back to library");
  await ui.click(".lib-play");
  assert.deepEqual(ui.replays, [b]);
  assert.equal(local.writes(), 0);
});

test("the playlist editor excludes private records, a scoped draft never drops its station id", async t => {
  const ui = await library(t);
  const track = { id: a, station: c, title: "From this room", caption: "Unsent", lyrics: "Unsent" };
  ui.lib.add(track);
  assert.match(ui.get(".lib-editor").text, /public recording/);
  assert.deepEqual(collection.playlists(ui.win), []);
  await ui.lib.moreLike(track);
  await ui.click("Create private station");
  assert.deepEqual(JSON.parse(ui.posts[0].body).from, [{ track: a, station: c }]);
  assert.doesNotMatch(ui.posts[0].body, /From this room|Unsent/);
  assert.ok(ui.reads.every(url => !url.startsWith("/api/private") || url === "/api/private/access"));
});

test("the details Save action offers playlists and downloads without starting playback", async t => {
  const { lib, songs, root, get, click, posts, replays } = await library(t);
  lib.actions(songs.get(a));
  assert.ok(get("Add to playlist"));
  assert.ok(get("Download"));
  assert.match(get(".lib-editor").text, /bossa nova/);
  await click("Back");
  lib.actions({ ...songs.get(a), private: true });
  assert.equal(root.querySelector(".lib-download"), undefined);
  assert.deepEqual(posts, []);
  assert.deepEqual(replays, []);
});

test("rehearsal offers only local playlists, replay and supported catalog controls", async t => {
  const { lib, songs, root, get, click, posts, reads } = await library(t, { rehearsal: true });
  assert.equal(root.querySelector(".lib-downloads"), undefined);
  lib.actions(songs.get(a));
  assert.equal(root.querySelector(".lib-download"), undefined);
  assert.equal(root.querySelector(".lib-station"), undefined);
  await click("Add to playlist");
  get(".lib-input").value = "Try it";
  await click("Create and add");
  await click("Playlists"); await click(".lib-item");
  assert.ok(get("Play playlist"));
  assert.equal(root.querySelector(".lib-station"), undefined);
  await lib.moreLike(songs.get(a));
  assert.equal(root.querySelector("textarea"), undefined);
  assert.ok(reads.every(path => path.startsWith("/api/library?")));
  assert.deepEqual(posts, []);
});

test("saving from details while the destination list is open keeps its editor current", async t => {
  const { win, lib, songs, root, get, click } = await library(t);
  collection.openPlaylists(win).create("One", b);
  await click("Playlists"); await click(".lib-item");
  lib.add(songs.get(a)); await click("One");
  assert.equal(root.all(".lib-play").length, 2);
  await click("Edit playlist"); await click("Rename");
  get(".lib-input").value = "Still mine";
  await click("Save name");
  assert.deepEqual(collection.playlists(win)[0].ids, [b, a]);
  assert.equal(collection.playlists(win)[0].name, "Still mine");
});

test("a playlist follows a previously queued first airing without retuning or discarding the selected order", async t => {
  const { win, lib, root, click, posts } = await library(t);
  collection.openPlaylists(win).create("Soon", d);
  await click("Playlists"); await click(".lib-item");
  assert.match(root.querySelector(".lib-meta").text, /Not aired yet/);
  const startedAt = Date.UTC(2026, 11, 19, 12);
  lib.render({ current: { id: d, startedAt }, likes: {}, myLikes: [d] });
  const date = new Date(startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  assert.match(root.querySelector(".lib-meta").text, new RegExp(date));
  assert.equal(root.querySelector(".lib-heart").attrs["aria-pressed"], "true");
  assert.deepEqual(posts, []);
});

test("a lost station response cannot automatically create a second station", async () => {
  const { win, calls } = room();
  const send = await collection.stationDraft(win, [{ track: a }]);
  let attempts = 0;
  win.fetch = async () => { attempts++; throw Error("lost response"); };
  await assert.rejects(send("One", "Edited once"), /Check My stations/);
  await assert.rejects(send("One", "Edited once"), /already sent/);
  assert.equal(attempts, 1);
  assert.equal(calls.length, 1);
});

test("an unreadable id stays removable without entering a request or a media path", async t => {
  const local = browser();
  collection.openPlaylists(local.win).create("Missing", a);
  const key = [...local.data.keys()].find(key => key !== "jj.listener");
  const corrupt = JSON.parse(local.data.get(key));
  corrupt[0].ids.unshift("../other-room");
  local.data.set(key, JSON.stringify(corrupt));
  const ui = await library(t, { local });
  await ui.click("Playlists"); await ui.click(".lib-item");
  assert.equal(ui.root.all(".lib-play")[0].disabled, true);
  assert.ok(ui.reads.every(url => !url.includes("other-room")));
  assert.ok(ui.root.all("img").every(img => !img.src?.includes("other-room")));
  assert.equal(local.writes(), 1);
  await ui.click("Edit playlist"); await ui.click("Remove");
  assert.deepEqual(collection.playlists(ui.win)[0].ids, [a]);
});

test("going offline between songs never advances into an undownloaded recording", async t => {
  const local = browser();
  const shelf = collection.openPlaylists(local.win);
  const p = shelf.create("First and last", b);
  shelf.add(p.id, a); shelf.add(p.id, c);
  const downloaded = new Map([[c, { id: c, title: "Saved third song" }]]);
  const ui = await library(t, { local, downloaded });
  await ui.click("Playlists"); await ui.click(".lib-item"); await ui.click("Play playlist");
  ui.win.navigator.onLine = false;
  ui.listeners.offline();
  assert.equal(ui.lib.next(), true);
  assert.deepEqual(ui.replays, [b, c]);
  assert.equal(ui.lib.next(), false);
});

test("a playlist larger than studio admission keeps playing and never silently drops station seeds", async t => {
  const local = browser(), shelf = collection.openPlaylists(local.win);
  const list = shelf.create("Long");
  for (let n = 1; n <= 101; n++) shelf.add(list.id, id(n));
  const ui = await library(t, { local });
  await ui.click("Playlists"); await ui.click(".lib-item");
  assert.match(ui.get(".lib-copy").text, /100 songs/);
  assert.equal(ui.get(".lib-station").disabled, true);
  assert.equal(ui.reads.filter(url => url.includes("?ids=")).length, 3);
  await ui.click("Play available songs");
  assert.equal(ui.replays[0], a);
  assert.deepEqual(ui.posts, []);
});

test("a local radio origin with only getRandomValues can still save a playlist", () => {
  const { win } = browser();
  win.crypto = { getRandomValues: values => crypto.getRandomValues(values) };
  const shelf = collection.openPlaylists(win);
  const first = shelf.create("One", a), second = shelf.create("Two", a);
  assert.notEqual(first.id, second.id);
  assert.deepEqual(collection.playlists(win), [first, second]);
});

test("a repeated id in damaged storage cannot collapse rows or be silently overwritten", () => {
  const { win, data, writes } = browser();
  collection.openPlaylists(win).create("One", a);
  const key = [...data.keys()].find(key => key !== "jj.listener");
  const [list] = JSON.parse(data.get(key));
  list.ids.push(a);
  const broken = JSON.stringify([list]);
  data.set(key, broken);
  assert.throws(() => collection.openPlaylists(win), /read/i);
  assert.equal(data.get(key), broken);
  assert.equal(writes(), 1);
});

test("a private song missing its station cannot be reinterpreted as a public recording", async t => {
  const ui = await library(t);
  const reads = ui.reads.length;
  for (const scope of [{ private: true }, { room: c }, { station: "" }]) {
    await ui.lib.moreLike({ id: a, ...scope });
    assert.equal(ui.root.querySelector("textarea"), undefined);
    assert.match(ui.get(".lib-editor").text, /unavailable/);
  }
  assert.equal(ui.reads.length, reads);
  assert.deepEqual(ui.posts, []);
});

test("the distinguishing label follows the selected version into the save and studio editors", async t => {
  const ui = await library(t);
  const chosen = ui.root.all(".lib-play")[1].querySelector("b").text;
  assert.notEqual(chosen, "Echo");
  await ui.root.all(".lib-options")[1].click();
  assert.ok(ui.get(".lib-heading").text.includes(chosen));
  await ui.click("Add to playlist");
  assert.ok(ui.get(".lib-copy").text.includes(chosen));
  await ui.click("Back"); await ui.root.all(".lib-options")[1].click();
  await ui.click("More like this");
  assert.ok(ui.get(".lib-source").text.includes(chosen));
  await ui.click("Create private station");
  assert.deepEqual(JSON.parse(ui.posts[0].body).from, [{ track: a }]);
  assert.ok(!ui.posts[0].body.includes("Echo"));
});

test("loss of connectivity during a stalled lookup immediately releases the downloaded songs", async t => {
  const local = browser(), shelf = collection.openPlaylists(local.win);
  const playlist = shelf.create("Train", a);
  shelf.add(playlist.id, b);
  const downloaded = new Map([[b, { id: b, title: "Local recording" }]]);
  const ui = await library(t, { local, downloaded });
  const fetch = ui.win.fetch;
  let finish;
  ui.win.fetch = (url, request) => url.includes("?ids=")
    ? new Promise(resolve => { finish = () => resolve(fetch(url, request)); })
    : fetch(url, request);
  await ui.click("Playlists");
  // The list action returns its pending promise. Simulate a network change
  // while that promise is still outstanding.
  const pending = ui.get(".lib-item").click();
  assert.equal(typeof finish, "function");
  ui.win.navigator.onLine = false;
  ui.listeners.offline();
  const choices = ui.root.all(".lib-play");
  finish();
  await pending;
  assert.equal(choices.length, 2);
  assert.equal(choices[0].disabled, true);
  assert.equal(choices[1].disabled, false);
  await ui.click("Play available songs");
  assert.deepEqual(ui.replays, [b]);
});

test("two versions with equal short ids still have distinct option labels", async t => {
  const ui = await library(t);
  const other = "f000000000000001";
  const p = collection.openPlaylists(ui.win);
  const list = p.create("Versions", a);
  p.add(list.id, other);
  const copy = { ...ui.songs.get(a), id: other };
  ui.songs.set(other, copy);
  fs.mkdirSync(ui.directory(other));
  fs.writeFileSync(path.join(ui.directory(other), copy.file), "");
  await ui.click("Playlists"); await ui.click(".lib-item");
  const labels = ui.root.all(".lib-options").map(b => b.attrs["aria-label"]);
  assert.equal(new Set(labels).size, 2);
});
