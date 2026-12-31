const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {createSongArchive, createRemote} = require("./song-archive.js");

const songId = n => String(n).repeat(16);
const sha = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const HOUR = 3600000;

// A small object store that, like the real one, refuses bytes that do not match their signed digest.
async function storage(t) {
  const objects = new Map(), faults = {down:false, damage:false, gets:0};
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (faults.down) return res.writeHead(503).end();
    if (!/^AWS4-HMAC-SHA256 Credential=reader\/\d{8}\/garage\/s3\//.test(req.headers.authorization)) return res.writeHead(403).end();
    if (req.method === "PUT") {
      const bytes = Buffer.concat(chunks);
      if (sha(bytes) !== req.headers["x-amz-content-sha256"]) return res.writeHead(400).end();
      objects.set(req.url, bytes);
      return res.end();
    }
    faults.gets++;
    const bytes = objects.get(req.url);
    if (!bytes) return res.writeHead(404).end();
    const body = faults.damage ? Buffer.concat([bytes.subarray(1), Buffer.from("x")]) : bytes;
    if (!faults.pause) return res.end(body);
    res.writeHead(200, {"content-length":body.length}).write(body.subarray(0, 400));
    if (await faults.pause === "cut") res.destroy(); else res.end(body.subarray(400));
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const env = {JAM_S3_ENDPOINT:"http://127.0.0.1:" + server.address().port, JAM_S3_REGION:"garage",
    JAM_S3_BUCKET:"radio", JAM_S3_ACCESS_KEY:"reader", JAM_S3_SECRET_KEY:"fixture"};
  return {objects, faults, env};
}
function shelf(t, songs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "jam-archive-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const library = path.join(root, "library");
  const dir = n => path.join(library, songId(n)), audio = n => path.join(dir(n), "audio.mp3");
  for (const n of songs) {
    fs.mkdirSync(dir(n), {recursive:true});
    fs.writeFileSync(audio(n), Buffer.alloc(1000, n));
    fs.writeFileSync(path.join(dir(n), "meta.json"), JSON.stringify({id:songId(n), file:"audio.mp3", title:"Song " + n, durationSec:65}));
    fs.utimesSync(audio(n), n, n); // song 1 is the oldest
  }
  return {root, library, dir, audio, here:() => songs.filter(n => fs.existsSync(audio(n)))};
}
const quiet = () => {};
// Storage sends 400 bytes of each song, then waits for "rest" or "cut".
function hold(store) {
  let go;
  store.faults.pause = new Promise(resolve => { go = resolve; });
  return how => { store.faults.pause = null; go(how); };
}
const bytesOf = async stream => Buffer.concat(await stream.toArray());

test("the disk keeps the newest songs up to its limit, and a stored song comes back unchanged", async t => {
  const store = await storage(t), songs = shelf(t, [1,2,3,4]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:2000, log:quiet});
  await archive.sweep();
  assert.deepEqual(songs.here(), [3,4]);
  assert.equal(store.objects.size, 4);
  assert.deepEqual(archive.status(), {enabled:true, trouble:false, lost:0, stored:4, onDisk:2, bytesOnDisk:2000});
  assert.equal(archive.size(songs.dir(1), "audio.mp3"), 1000);
  assert.equal(archive.ready(songs.dir(1), "audio.mp3"), true);
  const before = store.faults.gets;
  await Promise.all([1,2,3].map(() => archive.local(songs.dir(1), "audio.mp3")));
  assert.equal(store.faults.gets, before + 1, "listeners who ask together share one fetch");
  assert.deepEqual(fs.readFileSync(songs.audio(1)), Buffer.alloc(1000, 1));
  await archive.sweep();
  assert.deepEqual(songs.here(), [1,4], "a song just played outlasts one nobody asked for");
  assert.equal(fs.readdirSync(songs.dir(1)).some(name => name.endsWith(".part")), false);
});

test("songs on air, played within the hour or shared stay on the disk", async t => {
  const store = await storage(t), songs = shelf(t, [1,2,3,4]);
  let clock = 10 * HOUR;
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0,
    busy:() => [songId(1)], now:() => clock, log:quiet});
  await archive.local(songs.dir(2), "audio.mp3");
  fs.linkSync(songs.audio(3), path.join(songs.root, "shared.mp3"));
  await archive.sweep();
  assert.deepEqual(songs.here(), [1,2,3]);
  clock += 2 * HOUR;
  await archive.sweep();
  assert.deepEqual(songs.here(), [1,3]);
});

test("nothing leaves the disk while storage is away, damaged or different from the disk", async t => {
  const store = await storage(t), songs = shelf(t, [1,2]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet});
  store.faults.down = true;
  await assert.rejects(archive.sweep());
  assert.deepEqual(songs.here(), [1,2]);
  store.faults.down = false; store.faults.damage = true;
  await archive.sweep();
  assert.deepEqual(songs.here(), [1,2]);
  assert.equal(archive.status().stored, 0, "a copy that did not read back is not counted");
  store.faults.damage = false;
  const roomy = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:1e6, log:quiet});
  await roomy.sweep();
  fs.writeFileSync(songs.audio(1), Buffer.alloc(1000, 9)); // same size, other sound
  await archive.sweep();
  assert.deepEqual(songs.here(), [1], "the disk has a sound that storage does not");
  await archive.local(songs.dir(2), "audio.mp3");
  await roomy.sweep();
  store.objects.clear();
  await createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet}).sweep();
  assert.deepEqual(songs.here(), [1,2], "storage lost its copies");
  await createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet}).sweep();
  assert.deepEqual(songs.here(), [], "both were stored again before they left");
  assert.deepEqual(fs.readFileSync(await archive.local(songs.dir(1), "audio.mp3")), Buffer.alloc(1000, 9));
});

test("while storage is away stored songs are listed but not chosen, and return with it", async t => {
  const store = await storage(t), songs = shelf(t, [1,2]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:1000, log:quiet});
  await archive.sweep();
  assert.deepEqual(songs.here(), [2]);
  store.faults.down = true;
  await assert.rejects(archive.local(songs.dir(1), "audio.mp3"), error => error.code !== "ENOENT");
  assert.equal(archive.size(songs.dir(1), "audio.mp3"), 1000);
  assert.equal(archive.ready(songs.dir(1), "audio.mp3"), false);
  assert.equal(archive.ready(songs.dir(2), "audio.mp3"), true);
  store.faults.down = false;
  await archive.sweep();
  assert.equal(archive.ready(songs.dir(1), "audio.mp3"), true);
  store.faults.damage = true;
  await assert.rejects(archive.local(songs.dir(1), "audio.mp3"));
  assert.deepEqual(songs.here(), [2], "damaged bytes never become the song");
  assert.equal(archive.ready(songs.dir(1), "audio.mp3"), false, "the station does not choose it again");
  assert.equal(archive.status().trouble, false, "one bad copy is not an outage");
  await assert.rejects(archive.local(songs.dir(3), "audio.mp3"), {code:"ENOENT"});
});

test("the shared timeline skips a stored song, which is then on the disk for the next pick", async t => {
  const store = await storage(t), songs = shelf(t, [1,2,3]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet});
  await archive.sweep();
  const before = store.faults.gets;
  assert.deepEqual([1,2,3].map(n => archive.onDisk(songs.dir(n), "audio.mp3")), [false,false,false]);
  while (songs.here().length < 2) await new Promise(setImmediate);
  assert.equal(store.faults.gets, before + 2, "a long list of candidates does not fetch them all");
  assert.equal(archive.onDisk(songs.dir(1), "audio.mp3"), true);
});

test("one lost song does not keep storage marked as away", async t => {
  const store = await storage(t), songs = shelf(t, [1,2]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet});
  await archive.sweep();
  store.faults.down = true;
  await assert.rejects(archive.local(songs.dir(1), "audio.mp3"));
  assert.equal(archive.status().trouble, true);
  store.faults.down = false;
  for (const key of store.objects.keys()) if (key.includes(songId(1))) store.objects.delete(key);
  await archive.sweep();
  assert.equal(archive.status().trouble, false);
  assert.equal(archive.ready(songs.dir(2), "audio.mp3"), true);
});

test("storage is off without settings and refuses half of them", async t => {
  assert.equal(createRemote({}), null);
  assert.throws(() => createRemote({JAM_S3_BUCKET:"radio"}), /JAM_S3_SECRET_KEY/);
  const songs = shelf(t, [1]);
  assert.throws(() => createSongArchive({library:songs.library, remote:{}, limitBytes:NaN}), /JAM_LIBRARY_DISK_MB/);
  const archive = createSongArchive({library:songs.library, remote:null, limitBytes:0});
  await archive.sweep();
  assert.deepEqual(songs.here(), [1]);
  assert.equal(await archive.local(songs.dir(1), "audio.mp3"), songs.audio(1));
});

test("a listener hears a stored song while the rest is still on its way", async t => {
  const store = await storage(t), songs = shelf(t, [1]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet});
  await archive.sweep();
  const go = hold(store), before = store.faults.gets;
  const [one, two] = await Promise.all([1,2].map(() => archive.open(songs.dir(1), "audio.mp3")));
  assert.equal(one.size, 1000);
  assert.deepEqual(await bytesOf(one.read(100, 399)), Buffer.alloc(300, 1));
  const left = one.read(0, 999);
  left.on("error", quiet);
  await once(left, "readable");
  left.destroy(); // this listener leaves
  const end = bytesOf(two.read(990, 999)), whole = bytesOf(two.read(0, 999)), file = archive.local(songs.dir(1), "audio.mp3");
  assert.equal(songs.here().length, 0, "an unproven song has no name yet");
  go("rest");
  assert.deepEqual(await end, Buffer.alloc(10, 1));
  assert.deepEqual(await whole, Buffer.alloc(1000, 1));
  assert.equal(await file, songs.audio(1));
  assert.equal(store.faults.gets, before + 1, "everybody shares one fetch");
  assert.deepEqual(await bytesOf(two.read(0, 999)), Buffer.alloc(1000, 1), "a late read follows the finished file");
  assert.deepEqual(await archive.open(songs.dir(1), "audio.mp3"), {file:songs.audio(1)});
});

test("a stored song that breaks off, goes quiet or is damaged never ends well or stays on the disk", async t => {
  const store = await storage(t), songs = shelf(t, [1]);
  const archive = createSongArchive({library:songs.library, remote:createRemote(store.env, 300), limitBytes:0, log:quiet});
  await archive.sweep();
  for (const how of ["cut", "quiet", "damage"]) {
    const go = hold(store);
    store.faults.damage = how === "damage";
    const song = await archive.open(songs.dir(1), "audio.mp3");
    const whole = bytesOf(song.read(0, 999)), file = archive.local(songs.dir(1), "audio.mp3");
    const ends = Promise.all([assert.rejects(whole, how), assert.rejects(file, how)]);
    if (how !== "quiet") go(how === "cut" ? "cut" : "rest");
    await ends;
    go("rest");
    assert.deepEqual(fs.readdirSync(songs.dir(1)).filter(name => !name.endsWith(".json")), [], how);
  }
  assert.equal(archive.ready(songs.dir(1), "audio.mp3"), false, "a damaged copy is not offered again");
});

test("a slow disk is not taken for silent storage", async t => {
  const store = await storage(t), remote = createRemote(store.env, 100);
  store.objects.set("/radio/slow", Buffer.alloc(1000, 5));
  const go = hold(store), got = [];
  for await (const chunk of remote.get("slow")) { got.push(chunk); await new Promise(done => setTimeout(done, 250)); go("rest"); }
  assert.equal(Buffer.concat(got).length, 1000);
});

test("the station plays, lists and shares a song that only storage has", {timeout:30000}, async t => {
  const store = await storage(t), songs = shelf(t, [1,2]);
  await createSongArchive({library:songs.library, remote:createRemote(store.env), limitBytes:0, log:quiet}).sweep();
  assert.deepEqual(songs.here(), []);
  const child = spawn(process.execPath, ["server.js"], {cwd:__dirname, stdio:["ignore","pipe","ignore"],
    env:{...process.env, ...store.env, DATA_DIR:songs.root, PORT:"0", AZIZAM_API_KEY:"", LIBRARY_LOOKUP:"off"}});
  t.after(async () => { child.kill(); await once(child, "close"); });
  let output = "", base;
  for await (const chunk of child.stdout) {
    output += chunk;
    base = output.match(/listening on :(\d+)\n/);
    if (base) break;
  }
  assert.ok(base, output);
  const get = (url, init) => fetch("http://127.0.0.1:" + base[1] + url, init);
  const {tracks} = await (await get("/api/library")).json();
  assert.deepEqual(tracks.map(song => song.bytes), [1000,1000]);
  store.faults.down = true;
  const away = await get(`/audio/${songId(1)}?replay=1`);
  assert.equal(away.status, 503);
  assert.equal(away.headers.get("retry-after"), "15");
  assert.equal((await get(`/audio/${songId(3)}?replay=1`)).status, 404);
  store.faults.down = false;
  const part = await get(`/audio/${songId(1)}?replay=1`, {headers:{Range:"bytes=10-19"}});
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 10-19/1000");
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), Buffer.alloc(10, 1));
  const go = hold(store), url = `/audio/${songId(2)}?replay=1`;
  const early = await get(url), first = await early.body.getReader().read();
  assert.equal(early.headers.get("content-length"), "1000");
  assert.equal(early.headers.get("accept-ranges"), "bytes");
  assert.ok(first.value.length > 0, "the song starts before storage has sent all of it");
  const head = await get(url, {method:"HEAD"});
  assert.deepEqual([head.status, head.headers.get("content-length")], [200, "1000"]);
  const opening = await get(url, {headers:{Range:"bytes=0-0"}});
  assert.deepEqual([opening.status, opening.headers.get("content-range"), (await opening.arrayBuffer()).byteLength], [206, "bytes 0-0/1000", 1]);
  const beyond = await get(url, {headers:{Range:"bytes=1000-"}});
  assert.deepEqual([beyond.status, beyond.headers.get("content-range")], [416, "bytes */1000"]);
  const seek = get(url, {headers:{Range:"bytes=900-"}});
  go("rest");
  assert.deepEqual(Buffer.from(await (await seek).arrayBuffer()), Buffer.alloc(100, 2));
  assert.equal((await get(`/api/share/${songId(2)}`, {method:"POST"})).status, 200);
  assert.equal(fs.statSync(path.join(songs.root, "shared", songId(2), "audio.mp3")).nlink, 2);
  fs.rmSync(path.join(songs.root, "shared"), {recursive:true}); // a disk fault
  assert.equal((await get(`/api/share/${songId(1)}`, {method:"POST"})).ok, false);
  assert.equal((await get("/healthz")).status, 200, "a failed share does not stop the station");
});
