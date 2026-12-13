const test = require("node:test");
const assert = require("node:assert/strict");
const { songs } = require("./data/style-index.json");
const { arrangements, program, compose, rejection } = require("./director");
let seed = 1847;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("the score book is grounded in real library entries", () => {
  for (const [title] of arrangements)
    assert.ok(
      songs.some((s) => s.title === title),
      title,
    );
  for (const query of ["Röyksopp", "royksopp", "Porto", "The Summoning", "NTO", "HYBS"]) {
    const record = program(songs, [], query, [], random).templates[0];
    assert.ok(
      [record.artist, record.title].some((s) => s.toLowerCase() === query.toLowerCase()) ||
        (query === "royksopp" && record.artist === "Röyksopp"),
      query,
    );
  }
});

test("a free-play hour ranges across the library, without repeating the same leads", () => {
  const recent = [];
  for (let i = 0; i < 60; i++) {
    const next = program(songs, recent, "", [], random);
    assert.ok(!recent.slice(0, 12).some((p) => p.templates[0].title === next.templates[0].title));
    assert.notEqual(next.family, recent[0]?.family);
    assert.ok(!recent.slice(0, 5).some((p) => p.form === next.form || p.scene === next.scene));
    recent.unshift(next);
  }
  assert.ok(new Set(recent.map((p) => p.family)).size >= 15);
  assert.ok(new Set(recent.map((p) => p.templates[0].title)).size >= 30);
});

test("a recent lyric cliché or title gets a rewrite before audio is ordered", async () => {
  const recent = [{ title: "Headlight Prayer" }, { title: "Borrowed Shoes" }];
  const ok = {
    title: "Cut the Deck",
    tags: ["jazz"],
    caption: "a".repeat(100),
    lyrics: "[Instrumental]",
  };
  assert.ok(rejection({ ...ok, lyrics: "Neon ".repeat(45) }, recent));
  let writes = 0;
  const song = await compose(
    program(songs, recent, "Porto"),
    "Porto",
    recent,
    165,
    async () => assert.fail("no lyric pitches on instrumental"),
    async (_, brief) => {
      assert.match(brief, /Borrowed Shoes/);
      return ++writes === 1 ? { ...ok, title: "Borrowed Time" } : ok;
    },
  );
  assert.equal(writes, 2);
  assert.equal(song.title, ok.title);
  assert.equal(song.caption, ok.caption);
});

test("guest requests, alternate hooks, and the previous record reach the writer", async () => {
  const guest = [{ title: "Example", artist: "Sample", tags: ["jazz"] }];
  const plan = program(songs, [], "The Summoning", guest, random);
  const song = await compose(
    plan,
    "The Summoning",
    [{ title: "Once", tags: "bass" }],
    180,
    async () => ({ pitches: [{ hook: "surprise" }] }),
    async (_, brief) => {
      for (const phrase of ["Example", "The Summoning", "surprise", "bass"])
        assert.ok(brief.includes(phrase));
      return {
        title: "Opera",
        tags: ["metal"],
        caption: "a".repeat(120),
        lyrics: "A face in the doorway\n".repeat(10),
      };
    },
  );
  assert.equal(song.templates[1], guest[0]);
});

test("a malformed reply retries once, and an explicit instrumental request wins", async () => {
  const plan = program(songs, [], "The Summoning instrumental only");
  assert.equal(plan.instrumental, true);
  let n = 0;
  const song = await compose(plan, "instrumental only", [], 180, null, async () => {
    if (!n++) throw new SyntaxError("bad escape");
    return { title: "Swallow", caption: "a".repeat(120), tags: ["jazz"], lyrics: "[Instrumental]" };
  });
  assert.equal(song.lyrics, "[Instrumental]");
  assert.equal(n, 2);
  await assert.rejects(
    compose(plan, "instrumental only", [], 180, null, async () => ({
      title: "Wrong",
      caption: "a".repeat(120),
      tags: ["jazz"],
      lyrics: "some words ".repeat(40),
    })),
    /Instrumental only/,
  );
});

test("an artist steers a run without trapping it on one reference", () => {
  const recent = [];
  for (let i = 0; i < 16; i++) {
    const plan = program(songs, recent, "Röyksopp", [], random);
    recent.unshift(plan);
  }
  assert.equal(recent.at(-1).templates[0].artist, "Röyksopp");
  assert.ok(new Set(recent.map((p) => p.templates[0].title)).size > 10);
});

test("free play gives the whole collection a chance regardless of authored production notes", () => {
  const recent = [];
  for (let i = 0; i < 200; i++) recent.unshift(program(songs, recent, "", [], random));
  assert.ok(
    recent.filter((p) => arrangements.some(([title]) => p.templates[0].title === title)).length < 40,
  );
});

test("request only keeps the studio brief independent of the owner's library", async () => {
  const options = {
    influence: 0,
    sound: { essentials: "sabar interlocking drums", variations: ["brass responses", "vocal trio"] },
  };
  const recent = [{ title: "Paper", tags: "metal", family: "heavy", liked: true }];
  const plan = program(songs, recent, "Senegalese mbalax", [], random, options);
  assert.deepEqual(plan.templates, []);
  await compose(
    plan,
    "Senegalese mbalax",
    recent,
    180,
    async () => ({}),
    async (_, brief) => {
      assert.match(brief, /sabar/);
      assert.doesNotMatch(brief, /metal|Tim's|Liked Songs/);
      return {
        title: "Circle",
        caption: "a".repeat(100),
        tags: ["mbalax"],
        lyrics: "Take another turn\n".repeat(14),
      };
    },
  );
});
