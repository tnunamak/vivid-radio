const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { makeBallot, cleanLyrics, scoreBallot, validateInputs } = require("./lyric-ballot.cjs");

const source = [
  {
    id: "request-1",
    request: "Write an intimate folk song.",
    choices: [
      {
        writer: "baseline",
        title: "Original draft",
        lyrics: "[Verse 1]\nA line of song.\n[softly] A line again.",
      },
      { writer: "revised", title: "Second draft", lyrics: "[Intro — guitar]\nA different line." },
    ],
  },
];

test("blind ballots shuffle opaque choices and remove titles and directions", () => {
  const { blind, key } = makeBallot(source);
  assert.equal(blind.length, 1);
  assert.equal(blind[0].request, source[0].request);
  assert.equal(blind[0].choices.length, 2);
  assert.notDeepEqual(
    blind[0].choices.map((choice) => choice.id),
    source[0].choices.map((choice) => choice.title),
  );
  assert.doesNotMatch(
    JSON.stringify(blind),
    /baseline|revised|Original draft|Second draft|Verse 1|softly|Intro/,
  );
  assert.deepEqual(
    blind[0].choices.map((choice) => choice.lyrics).sort(),
    ["A different line.", "A line of song.\nA line again."].sort(),
  );
  assert.deepEqual(key[0].choices.map((choice) => choice.writer).sort(), ["baseline", "revised"]);
});

test("choice labels stay paired with the right writer, even for duplicate lyrics", () => {
  const input = [
    {
      id: "r",
      choices: [
        { writer: "one", title: "same a", lyrics: "same words" },
        { writer: "two", title: "same b", lyrics: "same words" },
      ],
    },
  ];
  const { blind, key } = makeBallot(input);
  const vote = [{ id: blind[0].id, winner: blind[0].choices[0].id, reason: "The vowel movement." }];
  const report = scoreBallot(key, vote);
  assert.equal(report.wins[key[0].choices.find((choice) => choice.id === vote[0].winner).writer], 1);
  assert.equal(report.items, 1);
});

test("scoring requires one valid decision per comparison", () => {
  const { blind, key } = makeBallot(source);
  const winner = blind[0].choices[0].id;
  assert.throws(() => scoreBallot(key, []), /exactly one choice/);
  assert.throws(
    () => scoreBallot(key, [{ id: blind[0].id, winner: "wrong" }]),
    /not one of its choices/,
  );
  assert.throws(
    () =>
      scoreBallot(key, [
        { id: blind[0].id, winner, reason: "test" },
        { id: blind[0].id, winner, reason: "test" },
      ]),
    /missing, unknown, or repeated/,
  );
  const report = scoreBallot(key, [
    { id: blind[0].id, winner: "none", reason: "Neither feels finished." },
  ]);
  assert.deepEqual(report.wins, {});
  assert.equal(report.none, 1);
});

test("inputs need distinct IDs and at least two fully labeled choices", () => {
  assert.throws(() => validateInputs([]), /non-empty array/);
  assert.throws(() => validateInputs([{ id: "r", choices: [source[0].choices[0]] }]), /at least two/);
  assert.throws(() => validateInputs([source[0], source[0]]), /unique/);
  assert.equal(cleanLyrics("  [Chorus]\n  Sung line.  "), "Sung line.");
});

test("filesystem mode writes a readable ballot and a private key", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lyric-ballot-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const { blind, key } = makeBallot(source);
  fs.writeFileSync(path.join(root, "blind.json"), JSON.stringify(blind));
  fs.writeFileSync(path.join(root, "key.json"), JSON.stringify(key), { mode: 0o600 });
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "blind.json"))).length, 1);
  assert.equal(fs.statSync(path.join(root, "key.json")).mode & 0o777, 0o600);
});

test("caption ballots isolate the sound brief and keep the scoring key separate", () => {
  const input = structuredClone(source);
  input[0].choices[0].caption = "Alto over piano.";
  input[0].choices[1].caption = "Tenor with brass.";
  const { blind, key } = makeBallot(input, "caption");
  assert.doesNotMatch(JSON.stringify(blind), /lyrics|Original draft|baseline|revised|A line/);
  const winner = blind[0].choices.find((c) => c.caption === "Tenor with brass.").id;
  const vote = { id: blind[0].id, winner, reason: "The brass answers the lead." };
  assert.equal(scoreBallot(key, [vote]).decisions[0].winner, "revised");
  assert.doesNotMatch(JSON.stringify(makeBallot(input).blind), /caption|Alto over piano/);
  assert.throws(() => makeBallot(source, "caption"), /Missing caption/);
});
