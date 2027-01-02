const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const {createSongWorlds, readWorlds, question} = require("./song-worlds");
const SEA = path.join(__dirname, "public/sea"), names = readWorlds(SEA).map(w => w.name);
const song = id => ({title: "Song " + id, tags: "pop", caption: "quiet", art: {subject: "a lamp"}});
function setup(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worlds-")), file = path.join(dir, "song-worlds.json"), asked = [];
  const make = more => createSongWorlds({file, dir: SEA, logger() {}, list: async () => ["a", "b", "c"], read: id => song(id), ask: async (...q) => { asked.push(q); return {1: names.slice(0, 10), 2: names.slice(5, 15), 3: names.slice(9, 19)}; }, ...options, ...more});
  return {file, asked, make};
}
test("every world of the stage says what it is, and the image of the station has the files it reads", () => {
  assert.ok(names.length > 30); assert.match(fs.readFileSync(path.join(__dirname, "Dockerfile"), "utf8"), /COPY [^\n]* song-worlds\.js /);
  const {user} = question(readWorlds(SEA), [song("x")]); for (const n of names) assert.ok(user.includes(`\n${n}: `), n);
});
test("each song is asked for once, and the answer is still there after a restart", async () => {
  const {make, asked} = setup(), one = make(); assert.equal(one.of("a"), undefined);
  assert.equal(await one.round(), true); assert.deepEqual(one.of("b"), names.slice(5, 15)); assert.equal(await one.round(), false);
  const two = make(); assert.deepEqual(two.of("c"), names.slice(9, 19)); assert.equal(await two.round(), false); assert.equal(asked.length, 1);
});
test("names that are no worlds are left out, and a song that gets no good answer is given up after three", async () => {
  let n = 0; const {make} = setup({ask: async () => { if (n++) return {1: "none", 2: ["atlantis"]}; return {1: ["atlantis", names[3], names[3], names[1], names[2]], 2: "none", 3: ["atlantis"]}; }}), it = make();
  while (await it.round()); assert.deepEqual(it.of("a"), [names[3], names[1], names[2]]); assert.equal(it.of("b"), undefined); assert.equal(n, 3);
});
test("nothing is asked while the studio is at work or rests, and a broken model is asked ever more seldom", async () => {
  const waits = [], turns = [], clock = {set(f, ms) { waits.push(ms); turns.push(f); return {}; }}; let busy = true, rests = true, asked = 0;
  const it = setup({clock, idle: () => !busy, start: action => rests ? null : action(), ask: async () => { asked++; throw Error("503"); }}).make(); it.start();
  const go = async () => { turns.at(-1)(); await new Promise(r => setTimeout(r, 15)); };
  await go(); busy = false; await go(); assert.equal(asked, 0); rests = false; waits.length = 0; for (let i = 0; i < 4; i++) await go();
  assert.equal(asked, 4); assert.ok(waits.every((w, i) => !i || w > waits[i - 1]), waits.join());
});
test("a file that cannot be read begins anew, and without the worlds the station goes on", async () => {
  const {file, make} = setup(); fs.writeFileSync(file, "{broken"); const it = make(); assert.equal(it.of("a"), undefined); await it.round(); assert.ok(it.of("a"));
  const none = make({dir: "/nowhere"}); none.start(); assert.equal(none.of("zzz"), undefined);
});
test("a song that begins while the songs are looked through goes first, and the question is asked later", async () => {
  let busy = false, asked = 0; const it = setup({idle: () => !busy, list: async () => { busy = true; return ["a"]; }, ask: async () => { asked++; return {1: names.slice(0, 10)}; }}).make();
  assert.equal(await it.round(), false); assert.equal(asked, 0);
  const free = setup({ask: async () => { asked++; return {1: names.slice(0, 10)}; }, list: async () => ["a"]}).make(); assert.equal(await free.round(), true); assert.equal(asked, 1);
});
