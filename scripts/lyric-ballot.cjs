// Make and score blind, offline lyric comparisons. Choice labels stay in key.json.
const fs = require("node:fs");
const path = require("node:path");
const { randomInt, randomUUID } = require("node:crypto");

function cleanLyrics(value) {
  return String(value || "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function validateInputs(input) {
  if (!Array.isArray(input) || input.length < 1) throw Error("Inputs must be a non-empty array.");
  const seen = new Set();
  for (const [index, row] of input.entries()) {
    if (!row || typeof row.id !== "string" || !row.id.trim() || seen.has(row.id))
      throw Error(`Input ${index + 1} needs a unique, non-empty id.`);
    seen.add(row.id);
    if (!Array.isArray(row.choices) || row.choices.length < 2)
      throw Error(`Input ${row.id} needs at least two choices.`);
    if (
      row.choices.some(
        (choice) =>
          !choice ||
          !choice.writer ||
          typeof choice.title !== "string" ||
          typeof choice.lyrics !== "string" ||
          !cleanLyrics(choice.lyrics),
      )
    )
      throw Error(`Every choice in ${row.id} needs writer, title, and lyrics.`);
  }
  return input;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function makeBallot(input, field = "lyrics") {
  if (field !== "lyrics" && field !== "caption") throw Error("Unknown ballot field.");
  validateInputs(input);
  const key = [];
  const blind = shuffle(input).map((row) => {
    const id = randomUUID();
    const choices = shuffle(
      row.choices.map((choice) => ({
        id: randomUUID(),
        text: field === "lyrics" ? cleanLyrics(choice.lyrics) : choice.caption,
        writer: String(choice.writer),
        title: String(choice.title),
      })),
    );
    if (choices.some(({ text }) => typeof text !== "string" || !text.trim()))
      throw Error("Missing " + field + " for " + row.id);
    key.push({
      id,
      sourceId: row.id,
      choices: choices.map(({ id: choiceId, writer, title }) => ({ id: choiceId, writer, title })),
    });
    return {
      id,
      request: String(row.request || ""),
      choices: choices.map(({ id: choiceId, text }) => ({ id: choiceId, [field]: text })),
    };
  });
  return { blind, key };
}

function scoreBallot(key, ballot) {
  if (!Array.isArray(ballot)) throw Error("Ballot must be an array.");
  const sessions = new Map(key.map((row) => [row.id, row]));
  const rows = new Map();
  for (const vote of ballot) {
    if (!vote || !sessions.has(vote.id) || rows.has(vote.id))
      throw Error("Ballot has a missing, unknown, or repeated item id.");
    const session = sessions.get(vote.id);
    if (vote.winner !== "none" && !session.choices.some((choice) => choice.id === vote.winner))
      throw Error(`Winner for item ${vote.id} is not one of its choices.`);
    if (typeof vote.reason !== "string" || !vote.reason.trim())
      throw Error("Explain the decision before revealing the key.");
    rows.set(vote.id, { winner: vote.winner, reason: String(vote.reason || "") });
  }
  if (rows.size !== sessions.size) throw Error("Ballot must contain exactly one choice for every item.");
  const wins = {};
  let none = 0;
  const decisions = [];
  for (const session of key) {
    const vote = rows.get(session.id);
    if (vote.winner === "none") none++;
    else {
      const winner = session.choices.find((choice) => choice.id === vote.winner);
      wins[winner.writer] = (wins[winner.writer] || 0) + 1;
    }
    decisions.push({
      sourceId: session.sourceId,
      winner:
        vote.winner === "none"
          ? "none"
          : session.choices.find((choice) => choice.id === vote.winner).writer,
      title:
        vote.winner === "none"
          ? undefined
          : session.choices.find((choice) => choice.id === vote.winner).title,
      reason: vote.reason,
    });
  }
  return { items: key.length, wins, none, decisions };
}

function usage() {
  console.error(
    "Usage: node scripts/lyric-ballot.cjs make INPUT.json OUTDIR [--captions] | score OUTDIR BALLOT.json",
  );
  process.exitCode = 2;
}

function main(args) {
  const captions = args.length === 4 && args[0] === "make" && args[3] === "--captions";
  const [command, first, second, extra] = captions ? args.slice(0, 3) : args;
  if (!command || !first || !second || extra) return usage();
  if (command === "make") {
    const outdir = path.resolve(second);
    if (fs.existsSync(path.join(outdir, "blind.json")) || fs.existsSync(path.join(outdir, "key.json")))
      throw Error(`Refusing to overwrite an existing ballot in ${outdir}.`);
    const { blind, key } = makeBallot(
      JSON.parse(fs.readFileSync(first, "utf8")),
      captions ? "caption" : "lyrics",
    );
    fs.mkdirSync(outdir, { recursive: true });
    fs.writeFileSync(path.join(outdir, "blind.json"), JSON.stringify(blind, null, 2) + "\n", {
      mode: 0o644,
    });
    fs.writeFileSync(path.join(outdir, "key.json"), JSON.stringify(key, null, 2) + "\n", {
      mode: 0o600,
    });
    console.log(
      `Made ${blind.length} blind comparisons in ${outdir}. Keep key.json private until scoring.`,
    );
    return;
  }
  if (command === "score") {
    const outdir = path.resolve(first);
    const key = JSON.parse(fs.readFileSync(path.join(outdir, "key.json"), "utf8"));
    const ballot = JSON.parse(fs.readFileSync(second, "utf8"));
    console.log(JSON.stringify(scoreBallot(key, ballot), null, 2));
    return;
  }
  usage();
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { cleanLyrics, makeBallot, scoreBallot, validateInputs };
