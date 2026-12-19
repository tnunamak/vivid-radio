const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");
const { createHash } = require("node:crypto");
const express = require("express");
const { installCatalog } = require("./catalog");
const { installPrivate } = require("./private-access");
const { createStations } = require("./private-stations");
const { openPlaylists, stationDraft } = require("./public/collection");

// Run the registered middleware (including its JSON parser and room check)
// in memory. This fixture never opens a port or starts studio production.
function dispatch(router, token, url, { method = "GET", body, headers } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Cookie", "__Host-jam-room=" + token);
  if (body) requestHeaders.set("Content-Length", String(Buffer.byteLength(body)));
  const req = Object.assign(Readable.from(body ? [Buffer.from(body)] : []), {
    url, method, headers: Object.fromEntries(requestHeaders),
    get: express.request.get, is: express.request.is,
  });
  return new Promise((resolve, reject) => {
    const headers = new Headers();
    router(req, {
      set(name, value) {
        if (typeof name === "string") headers.set(name, value);
        else for (const [k, v] of Object.entries(name)) headers.set(k, v);
        return this;
      },
      status(code) { this.code = code; return this; },
      sendStatus(code) { resolve({ status: code, headers }); },
      json(body) { resolve({ status: this.code || 200, headers, json: async () => body }); },
    }, error => reject(error || Error("Missing route " + url)));
  });
}

test("confirmed library choices reach the private studio only in the room that opened the draft", async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "collection-room-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let token = "a".repeat(43);
  const room = createHash("sha256").update(token).digest("hex");
  const publicId = "1".repeat(16), station = "2".repeat(16), track = "3".repeat(16);
  const directory = id => path.join(dir, "library", id);
  fs.mkdirSync(directory(publicId), { recursive: true });
  fs.writeFileSync(path.join(directory(publicId), "audio.mp3"), "fixture");
  const router = express.Router();
  const source = { id: publicId, file: "audio.mp3", tags: "funk, bass", directive: "Never send this" };
  const catalog = installCatalog(router, dir, () => ({}), id => id === publicId ? source : null, directory);
  const file = path.join(dir, "private-stations.json");
  const privateMedia = path.join(dir, "private-stations", station, track);
  fs.mkdirSync(privateMedia, { recursive: true });
  fs.writeFileSync(path.join(privateMedia, "audio.mp3"), "fixture");
  fs.writeFileSync(file, JSON.stringify({ version: 1, stations: [{
    id: station, room, kind: "station", name: "Earlier station", text: "A different note",
    tracks: [{ id: track, title: "Earlier song", duration: 120, cover: false,
      lyrics: "Keep private", caption: "A solo piano and sustained violin" }],
  }] }));
  let jobs = 0;
  const stations = createStations({ dir, limit: 5, publicTrack: catalog.recording, produce() { jobs++; } });
  t.after(() => stations.close());
  installPrivate(router, dir, stations);
  const records = () => JSON.parse(fs.readFileSync(file)).stations;
  const data = new Map([["jj.listener", JSON.stringify("collection-test-1")]]);
  const calls = [];
  const win = {
    crypto,
    localStorage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
    async fetch(url, options) {
      const reply = await dispatch(router, token, url, options);
      calls.push([url, reply.status]);
      return reply;
    },
  };
  openPlaylists(win).create("On this device", publicId);
  const saved = openPlaylists(win).lists[0].ids.map(track => ({ track }));
  const single = await stationDraft(win, saved);
  assert.deepEqual(calls, [["/api/private/access", 204]]);
  assert.equal(records().length, 1);
  const id = await single("Quiet", "Keep the rhythm, lose the voice");
  const made = records().find(p => p.id === id);
  assert.equal(made.text, "Keep the rhythm, lose the voice");
  assert.equal(made.seed.recordings, 1);
  assert.ok(made.seed.examples[0].sounds.includes("funk"));
  const refs = [...saved, { station, track }];
  const mixed = await stationDraft(win, refs);
  const mix = await mixed("Two", "Make the strings softer");
  const created = records().find(p => p.id === mix);
  assert.equal(created.text, "Make the strings softer");
  assert.equal(created.seed.recordings, 2);
  assert.match(JSON.stringify(created.seed), /piano/);
  assert.match(JSON.stringify(created.seed), /funk/);
  assert.doesNotMatch(JSON.stringify(created), /Keep private|Never send this|On this device|Earlier song/);

  const stale = await stationDraft(win, refs);
  token = "b".repeat(43);
  await assert.rejects(stale("", "New edit"), /changed/);
  assert.deepEqual(calls.at(-1), ["/api/private", 412]);
  await assert.rejects(stale("", "No retry"), /already/);
  const other = await stationDraft(win, refs);
  await assert.rejects(other("", ""), /unavailable/);
  assert.deepEqual(calls.at(-1), ["/api/private", 404]);
  assert.equal(records().length, 3);
  assert.equal(jobs, 0);
});

// Run the actual My stations script with a private API, a deterministic
// media element and a clock we advance on demand. No public player is loaded.
async function listeningRoom(t, { active = "one", limit = 8, omitStamp = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "collection-listen-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "private-stations.json");
  const ids = { one: "1".repeat(16), many: "2".repeat(16), empty: "3".repeat(16) };
  let token = "r".repeat(43);
  const room = createHash("sha256").update(token).digest("hex");
  function recording(station, n, revision = 0) {
    const id = String(n).repeat(16);
    const folder = path.join(dir, "private-stations", station, id);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "audio.mp3"), "fixture");
    return { id, title: "Night music", duration: 120, cover: false, revision,
      lyrics: "Private words", caption: "A solo piano and sustained violin" };
  }
  const single = recording(ids.one, 4), earlier = recording(ids.many, 5), latest = recording(ids.many, 6, 1);
  const base = { room, text: "Personal request", kind: "station" };
  const original = [
    { ...base, id: ids.one, kind: "song", name: "Single", tracks: [single] },
    { ...base, id: ids.many, name: "Archive", revision: 1, tracks: [earlier, latest] },
    { ...base, id: ids.empty, name: "Saved", tracks: [] },
  ];
  fs.writeFileSync(file, JSON.stringify({ version: 1, stations: original }));
  const router = express.Router(), requests = [], presence = [];
  let jobs = 0;
  const stations = createStations({ dir, limit, produce() { jobs++; },
    publicTrack() { assert.fail("A private selection cannot enter the public catalog"); } });
  t.after(() => stations.close());
  installPrivate(router, dir, { ...stations, presence(id) { presence.push(id); } });
  const html = fs.readFileSync("public/studio/listen.html", "utf8");
  const timers = new Map(), storage = new Map([["jj-private-active", ids[active]]]);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  class Node {
    constructor(tag) {
      this.tag = tag; this.children = []; this.events = {}; this.classList = { toggle() {} };
      this.hidden = false; this.value = ""; this.textContent = "";
    }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this[key] = value; }
    getAttribute(key) { return this[key]; }
    removeAttribute(key) { delete this[key]; }
    querySelector(selector) { return this[selector] ||= new Node(selector); }
    addEventListener(key, handler) { this.events[key] = handler; }
    matches() { return false; }
    reset() { nodes["request-text"].value = nodes["request-name"].value = ""; }
    focus() { document.activeElement = this; }
    scrollIntoView() {}
    async click() {
      assert.ok(!this.hidden && !this.disabled, "Control unavailable " + this.textContent);
      this.focus();
      await this.events.click();
      await settle();
    }
  }
  const nodes = {};
  for (const m of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
    nodes[m[2]] = new Node(m[1]);
    nodes[m[2]].hidden = /\bhidden\b/.test(m[0]);
  }
  const get = id => nodes[id] || [...nodes.stations.children, ...nodes.tracks.children.flatMap(row => row.children)]
    .find(button => button.id === id);
  const document = { getElementById: get, querySelector: selector => win.querySelector(selector),
    createElement: tag => new Node(tag) };
  get("request-name").parentElement = get("request-form");
  const audio = Object.assign(get("audio"), {
    paused: true, duration: 120, currentTime: 0, loads: 0,
    async play() { this.paused = false; this.events.play(); },
    pause() { this.paused = true; },
    load() { this.loads++; this.currentTime = 0; },
  });
  const win = new Node("window");
  const fixture = {
    ids, single, earlier, latest, get, audio, win, document, storage, requests, presence,
    jobs: () => jobs, records: () => JSON.parse(fs.readFileSync(file)).stations,
    switchRoom() { token = "s".repeat(43); },
    forget() { token = ""; },
    removeAudio() { fs.unlinkSync(path.join(dir, "private-stations", ids.one, single.id, "audio.mp3")); },
    fillSlot() { stations.create({ kind: "station", name: "Last slot", text: "Bass" }, room); },
    poll: async () => { await timers.get(5000)?.(); await settle(); },
    submit: async () => { await get("request-form").events.submit({ preventDefault() {} }); await settle(); },
    sources() { return get("tracks").children.flatMap(row => row.children.filter(c => c.className?.includes("track-source"))); },
    creates: () => requests.filter(r => r.url === "/api/private" && r.method === "POST"),
  };
  const context = {
    window: win, Headers, document,
    sessionStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    setInterval(fn, ms) { timers.set(ms, fn); return ms; }, clearInterval(ms) { timers.delete(ms); },
    setTimeout() {}, clearTimeout() {},
    async fetch(url, options) {
      assert.ok(url === "/api/private" || url.startsWith("/api/private/"));
      const reply = await dispatch(router, token, url, options);
      const method = options.method || "GET";
      if (omitStamp) reply.headers.delete("X-Jam-Room");
      requests.push({ url, method, status: reply.status, draft: options.headers.get("X-Jam-Room"),
        body: options.body && JSON.parse(options.body), room: reply.headers.get("X-Jam-Room") });
      if (reply.json) reply.headers.set("Content-Type", "application/json");
      if (fixture.hold && method === "POST" && url === "/api/private") await fixture.hold;
      if (fixture.lost && method === "POST" && url === "/api/private") throw Error("Lost response");
      return { ...reply, ok: reply.status >= 200 && reply.status < 300 };
    },
  };
  require("node:vm").runInNewContext(fs.readFileSync("public/studio/listen.js", "utf8"), context);
  await settle();
  assert.equal(requests[0].status, 200);
  assert.equal(get("station-count").textContent, "3");
  return fixture;
}

test("My stations creates from one private song only on confirmation and leaves the source playing", async t => {
  const ui = await listeningRoom(t);
  const { get, audio, ids, single, storage } = ui;
  await get("toggle").click();
  audio.currentTime = 45;
  const { src, loads } = audio;
  assert.ok(src.endsWith(ids.one + "/audio/" + single.id));
  assert.equal(ui.sources().length, 1);
  await ui.sources()[0].click();
  assert.equal(get("request-panel").hidden, false);
  assert.match(get("request-source").textContent, /Night music/);
  assert.equal(get("request-text").value, "More like this");
  await get("close-form").click();
  assert.equal(ui.creates().length, 0);
  await ui.sources()[0].click();
  get("request-name").value = "After hours";
  get("request-text").value = "Keep the piano, lower the strings";
  await ui.poll();
  assert.equal(ui.creates().length, 0);
  await ui.submit();
  assert.equal(ui.creates().length, 1);
  const [request] = ui.creates();
  assert.equal(request.status, 201);
  assert.equal(request.draft, ui.requests[0].room);
  assert.deepEqual(request.body, { kind: "station", name: "After hours", text: "Keep the piano, lower the strings",
    from: [{ station: ids.one, track: single.id }] });
  assert.equal(ui.records().at(-1).seed.recordings, 1);
  assert.doesNotMatch(JSON.stringify(ui.records().at(-1)), /Private words|Night music|Personal request/);
  assert.equal(get("station-count").textContent, "4");
  assert.equal(get("request-panel").hidden, true);
  assert.deepEqual([audio.src, audio.currentTime, audio.paused, audio.loads], [src, 45, false, loads]);
  assert.equal(storage.get("jj-private-active"), ids.one);
  assert.deepEqual([...storage.keys()].sort(), ["jj-private-active", "jj-private-history"]);
  assert.deepEqual(ui.presence, []);
  assert.equal(ui.jobs(), 0);
});

test("an earlier private request is a distinct choice, independent of the current recording", async t => {
  const ui = await listeningRoom(t, { active: "many" });
  const { get, audio, ids, earlier, latest } = ui;
  assert.equal(ui.sources().length, 2);
  const [now, old] = ui.sources();
  assert.notEqual(now["aria-label"], old["aria-label"]);
  await old.click();
  assert.match(get("request-source").textContent, /Earlier request/i);
  assert.ok(audio.src.endsWith(latest.id));
  await ui.submit();
  assert.deepEqual(ui.creates()[0].body.from, [{ station: ids.many, track: earlier.id }]);
  assert.ok(audio.src.endsWith(latest.id));
  assert.equal(audio.paused, true);
  assert.deepEqual(ui.presence, []);
  await get("new-station").click();
  assert.equal(get("request-source").hidden, true);
  assert.equal(get("request-text").value, "");
  await get("retune-open").click();
  assert.equal(get("request-source").hidden, true);
  assert.equal(get("request-text").value, "Personal request");
});

test("opening a saved empty station from the library waits for an explicit Play", async t => {
  const ui = await listeningRoom(t, { active: "empty" });
  await ui.poll();
  assert.deepEqual(ui.presence, []);
  assert.match(ui.get("track-subtitle").textContent, /press play/i);
  await ui.get("toggle").click();
  assert.deepEqual(ui.presence, [ui.ids.empty]);
});

test("a 412 or changed-room poll blocks the private draft without losing the edit or sending it twice", async t => {
  for (const pollFirst of [false, true]) {
    const ui = await listeningRoom(t);
    await ui.sources()[0].click();
    ui.get("request-text").value = "Keep this edit";
    ui.switchRoom();
    if (pollFirst) await ui.poll();
    else await ui.submit();
    assert.equal(ui.get("request-panel").hidden, false);
    assert.equal(ui.get("request-text").value, "Keep this edit");
    assert.match(ui.get("form-error").textContent, /room changed/i);
    assert.equal(ui.get("submit-request").disabled, true);
    assert.equal(ui.get("lock").disabled, true);
    await ui.submit(); await ui.poll();
    assert.deepEqual(ui.creates().map(r => r.status), pollFirst ? [] : [412]);
    assert.equal(ui.records().length, 3);
    assert.deepEqual(ui.presence, []);
    assert.equal(ui.jobs(), 0);
    ui.win.events.pagehide();
    assert.equal(ui.get("request-text").value, "");
    assert.equal(ui.get("request-source").textContent, "");
  }
});

test("a lost reply never auto-repeats creation and a locked room clears private sources", async t => {
  const ui = await listeningRoom(t);
  await ui.sources()[0].click();
  ui.lost = true;
  await ui.submit();
  assert.match(ui.get("form-error").textContent, /check My stations/i);
  await ui.submit();
  assert.equal(ui.records().length, 4);
  assert.equal(ui.creates().length, 1);
  ui.forget();
  await ui.poll();
  assert.equal(ui.get("request-panel").hidden, true);
  assert.match(ui.get("room-status").textContent, /locked/i);
  assert.equal(ui.get("request-source").textContent, "");
  assert.equal(ui.sources().length, 0);
  assert.equal(ui.audio.src, undefined);
  assert.deepEqual(ui.presence, []);
});

test("closing returns to the same song, and a saved station comes into focus without starting", async t => {
  const ui = await listeningRoom(t, { active: "many" });
  const { get, document, audio } = ui;
  await ui.sources()[1].click();
  await ui.poll();
  await get("close-form").click();
  assert.ok(document.activeElement === ui.sources()[1]);
  await ui.poll();
  assert.ok(document.activeElement === ui.sources()[1]);
  await ui.sources()[1].click();
  await ui.submit();
  const saved = () => get("stations").children.at(-1);
  assert.ok(document.activeElement === saved());
  await ui.poll();
  assert.ok(document.activeElement === saved());
  assert.ok(audio.src.endsWith(ui.latest.id));
  await saved().click();
  assert.deepEqual(ui.presence, []);
  assert.equal(audio.paused, true);
  assert.match(get("track-subtitle").textContent, /press play/i);
  await get("toggle").click();
  assert.deepEqual(ui.presence, [ui.records().at(-1).id]);
});

test("broken private audio, capacity and invalid input never become unseeded stations", async t => {
  const full = await listeningRoom(t, { limit: 3 });
  assert.equal(full.sources()[0].disabled, true);
  assert.match(full.get("capacity-note").textContent, /no free slots/i);
  for (const status of [404, 409]) {
    const ui = await listeningRoom(t, { limit: 4 });
    await ui.sources()[0].click();
    ui.get("request-text").value = "https://example.invalid/song";
    await ui.submit();
    assert.equal(ui.creates().length, 0);
    ui.get("request-text").value = "Softer bass";
    if (status === 404) ui.removeAudio(); else ui.fillSlot();
    await ui.submit();
    assert.deepEqual(ui.creates().map(c => c.status), [status]);
    assert.equal(ui.creates()[0].body.from.length, 1);
    assert.equal(ui.get("request-text").value, "Softer bass");
    assert.match(ui.get("form-error").textContent, status === 404 ? /unavailable/i : /limit/i);
    assert.equal(ui.jobs(), 0);
  }
});

test("leaving an inspiration draft cannot seed a later ordinary station or retune", async t => {
  const ui = await listeningRoom(t, { active: "many" });
  const note = ui.get("retune-note"), request = ui.get("request-text");
  assert.ok(note, "retuning needs a warning about losing sound references");
  function warning(shown) {
    assert.equal(note.hidden, !shown);
    assert.equal(request.getAttribute("aria-describedby"), shown ? "retune-note" : undefined);
  }
  await ui.sources()[0].click();
  warning(false);
  await ui.get("close-form").click();
  await ui.get("new-station").click();
  warning(false);
  ui.get("request-text").value = "Spare and syncopated";
  await ui.submit();
  assert.deepEqual(ui.creates()[0].body, {
    kind: "station", name: "Spare and syncopated", text: "Spare and syncopated",
  });
  assert.equal(ui.presence.length, 1);
  await ui.get("retune-open").click();
  warning(true);
  assert.equal(ui.get("request-heading").textContent, "Spare and syncopated");
  assert.equal(ui.get("request-source").hidden, true);
  await ui.get("close-form").click();
  warning(false);
  await ui.get("retune-open").click();
  warning(true);
  ui.get("request-text").value = "Change the rhythm";
  await ui.submit();
  const retune = ui.requests.find(r => r.method === "POST" && r.url === "/api/private/" + ui.presence[0]);
  assert.deepEqual(retune.body, { text: "Change the rhythm" });
  warning(false);
});

test("an active station keeps its source, position and existing presence while choosing an earlier song", async t => {
  const ui = await listeningRoom(t, { active: "many" });
  await ui.get("toggle").click();
  ui.audio.currentTime = 77;
  const before = [...ui.presence];
  assert.ok(before.length && before.every(id => id === ui.ids.many));
  await ui.sources()[1].click();
  await ui.submit();
  assert.deepEqual(ui.presence, before);
  assert.deepEqual(ui.creates()[0].body.from, [{ station: ui.ids.many, track: ui.earlier.id }]);
  assert.ok(ui.audio.src.endsWith(ui.latest.id));
  assert.equal(ui.audio.currentTime, 77);
  assert.equal(ui.audio.paused, false);
  assert.equal(ui.jobs(), 0);
});

test("a private page without its room marker cannot offer a source and late replies cannot reopen a closed room", async t => {
  const unbound = await listeningRoom(t, { omitStamp: true });
  assert.equal(unbound.sources().length, 0);
  const ui = await listeningRoom(t);
  await ui.sources()[0].click();
  let release;
  ui.hold = new Promise(resolve => { release = resolve; });
  const pending = ui.submit();
  await ui.submit();
  assert.equal(ui.creates().length, 1);
  ui.win.events.pagehide();
  release();
  await pending;
  assert.equal(ui.get("request-panel").hidden, true);
  assert.equal(ui.get("request-source").textContent, "");
  assert.equal(ui.get("stations").children.length, 0);
  assert.equal(ui.audio.src, undefined);
  assert.deepEqual(ui.presence, []);
});
