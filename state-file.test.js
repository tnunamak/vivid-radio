// A stopped server, a full disk or a broken file must never empty the radio: likes, requests and history.
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const {spawn} = require("node:child_process"), {once} = require("node:events");

async function start(t, dir) {
  const child = spawn(process.execPath, ["server.js"], {cwd: __dirname, env: {...process.env, DATA_DIR: dir, PORT: "0", AZIZAM_API_KEY: "fixture", LIBRARY_LOOKUP: "off", IDLE_QUEUE_TARGET: "0", WORLD_PULSE: "0", AZIZAM_BASE: "http://127.0.0.1:9"}});
  let out = ""; child.stderr.on("data", part => { out += part; }); child.stdout.on("data", part => { out += part; });
  const stop = async (signal = "SIGKILL") => { if (child.exitCode === null && child.signalCode === null) { child.kill(signal); await once(child, "exit"); } };
  t.after(() => stop());
  for (let i = 0; i < 300 && !/:(\d+)/.test(out); i++) { assert.equal(child.exitCode, null, out); await new Promise(done => setTimeout(done, 50)); }
  return {stop, out: () => out};
}
const folder = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jam-state-")); t.after(() => fs.rmSync(dir, {recursive: true, force: true, maxRetries: 5})); return dir; };
const full = {likes: {["a".repeat(16)]: {"listener-one": 5}}, stats: {written: 955, faded: 150, startedAt: 7}, history: [], events: []};
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const settled = async file => { for (let i = 0; i < 200; i++) { try { if (read(file).stats) return read(file); } catch { /* not yet */ } await new Promise(done => setTimeout(done, 50)); } return read(file); };

test("a state file cut off in the middle gives way to the last one that could be read, and is kept", {timeout: 60000}, async t => {
  const dir = folder(t), file = path.join(dir, "state.json"), text = JSON.stringify(full);
  fs.writeFileSync(file, text); await (await start(t, dir)).stop();
  assert.deepEqual(read(file + ".good").likes, full.likes);
  for (const broken of [text.slice(0, 40), "", "[]"]) {
    fs.writeFileSync(file, broken); const before = fs.readdirSync(dir).filter(name => name.includes(".unread-")).length;
    await (await start(t, dir)).stop();
    const aside = fs.readdirSync(dir).filter(name => name.startsWith("state.json.unread-")); assert.equal(aside.length, before + 1);
    assert.ok(aside.some(name => fs.readFileSync(path.join(dir, name), "utf8") === broken));
    fs.copyFileSync(file, file + ".now"); let now; try { now = read(file + ".now"); } catch { now = null; }
    if (now && !Array.isArray(now)) { assert.deepEqual(now.likes, full.likes); assert.equal(now.stats.written, 955); }
    assert.deepEqual(read(file + ".good").likes, full.likes, "the good copy stays");
  }
  fs.rmSync(file); await (await start(t, dir)).stop(); assert.deepEqual(read(file + ".good").likes, full.likes);
});

test("a save never touches the file that is there: it puts a whole new one in its place", {timeout: 60000}, async t => {
  const dir = folder(t), file = path.join(dir, "state.json"), old = path.join(dir, "old-link");
  fs.writeFileSync(file, JSON.stringify({...full, queue: [], current: {id: "b".repeat(16), startedAt: 1}})); fs.linkSync(file, old); const text = fs.readFileSync(old, "utf8");
  await start(t, dir); // the song that plays is not on the disk, so the start saves at once
  for (let i = 0; i < 200 && fs.statSync(file).ino === fs.statSync(old).ino; i++) await new Promise(done => setTimeout(done, 50));
  assert.notEqual(fs.statSync(file).ino, fs.statSync(old).ino); assert.equal(fs.readFileSync(old, "utf8"), text); assert.deepEqual((await settled(file)).likes, full.likes);
  assert.deepEqual(fs.readdirSync(dir).filter(name => name.endsWith(".tmp")), []);
});

test("an empty folder is a first run, and broken shelves are kept too", {timeout: 60000}, async t => {
  const dir = folder(t); let s = await start(t, dir); assert.ok(!/cannot read/.test(s.out()), s.out()); await s.stop();
  fs.writeFileSync(path.join(dir, "listeners.json"), "[{"); s = await start(t, dir); assert.match(s.out(), /cannot read listeners\.json/); assert.ok(fs.readdirSync(dir).some(name => name.startsWith("listeners.json.unread-")));
});
