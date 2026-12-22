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
const { openPlaylists } = require("./public/collection");
const { createClient } = require("./public/stations");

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
      json(body) { resolve({ status: this.code || 200, ok: (this.code || 200) < 300, headers, json: async () => body }); },
    }, error => reject(error || Error("Missing route " + url)));
  });
}

test("chosen songs reach the studio, and a private one only from its own room", async t => {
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
  const client = createClient(win.fetch);
  const saved = openPlaylists(win).lists[0].ids.map(track => ({ track }));
  await client.list();
  const single = await client.create({ text: "Keep the rhythm, lose the voice", from: saved, name: "Quiet" });
  const made = records().find(p => p.id === single.id);
  assert.equal(made.text, "Keep the rhythm, lose the voice");
  assert.equal(made.seed.recordings, 1);
  assert.ok(made.seed.examples[0].sounds.includes("funk"));
  const refs = [...saved, { station, track }];
  const mix = await client.create({ text: "Make the strings softer", from: refs });
  const created = records().find(p => p.id === mix.id);
  assert.equal(created.seed.recordings, 2);
  assert.match(JSON.stringify(created.seed), /piano/);
  assert.match(JSON.stringify(created.seed), /funk/);
  assert.doesNotMatch(JSON.stringify(created), /Keep private|Never send this|On this device|Earlier song/);

  // Another room, in the same browser, never inherits the first room's song.
  token = "b".repeat(43);
  await assert.rejects(client.create({ from: refs }), { status: 412 });
  await assert.rejects(client.create({ from: refs }), { status: 412 });
  await client.list();
  await assert.rejects(client.create({ from: refs }), { status: 404 });
  assert.equal(records().length, 3);
  assert.equal(jobs, 0);
});
