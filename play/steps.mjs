// How the newer games improve, step by step, for climb.html. All of it is in steps.json:
//   checks  for each part that pictures cannot show, the check that could. Its mark is null, which means: not known
//   hands   what simulated hands of different skill get out of each game. Those of the match in the sea: node play/river-hands.mjs
//   sheets  the marks of the design handbook. A new scoring is a new sheet with its date, and the old one stays.
//           one: a single reader who had worked on the game gave them, not two who had not
//   steps   one line for each change, also for those that were refused
// The newest line of a game that is live, or waits for its release, carries a seal of its folder. When
// the folder changes, the line no longer fits and climb.test.mjs fails until the change has a line of its own:
//   node play/steps.mjs                                 which games lack a line
//   node play/steps.mjs hitch "What changed." [--before "…"] [--after "…"] [--why "…"]
//   node play/steps.mjs hitch                           seal the newest line again, while it is not released
//   node play/steps.mjs live hitch                      part of the release: its waiting lines are live from now
//   … live hitch --at 2026-12-27T17:05-06:00 --only "Opens"   for lines that went out before this page: when, and which
// A new line waits, and the page shows no time for it. If a release fails, the last command is run again with
// the next one: it moves every line that origin/main does not call live.
// Everybody can read the file. Keep out of it who played, who said what, and where files lie.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./files.mjs";
import { GAMES as NEXT, SHOWN } from "./next/games.mjs";

// The match in the sea is told here too, but it is not on the games page, so nothing fails when it has no line for a change.
const GAMES = { ...NEXT, river: { folder: "../heart/river" } };

const KEPT = join(ROOT, "steps.json");
export const read = () => JSON.parse(readFileSync(KEPT, "utf8"));
// One record on a line, so that two branches that each add one can be joined.
export function text({ weights, checks, hands, sheets, steps }) {
  const list = rows => "[\n" + rows.map(r => JSON.stringify(r)).join(",\n") + "\n]";
  return `{\n"weights": ${JSON.stringify(weights)},\n"checks": ${JSON.stringify(checks)},\n"hands": {\n${Object.entries(hands).map(([g, h]) => JSON.stringify(g) + ": " + JSON.stringify(h)).join(",\n")}\n},\n"sheets": ${list(sheets)},\n"steps": ${list(steps)}\n}\n`;
}
export function sealOf(game) {
  const dir = join(ROOT, "next", GAMES[game].folder), sum = createHash("sha256");
  for (const f of readdirSync(dir).filter(f => !f.endsWith(".test.mjs")).sort()) sum.update(f + "\0").update(readFileSync(join(dir, f))).update("\0");
  return sum.digest("hex").slice(0, 12);
}
// Of two lines, the one that came first. What waits comes after everything that is live, whenever it was written.
export const earlier = (a, b) => (a.end === "waiting") - (b.end === "waiting") || Date.parse(a.at) - Date.parse(b.at);
export const newest = (data, game) => data.steps.filter(s => s.game === game && (s.end === "live" || s.end === "waiting")).sort(earlier).at(-1);
// What is missing, one sentence for each game. Empty when every game on the games page is told up to date.
export const lacking = (data, games = SHOWN.map(([id]) => id), seal = sealOf) => games.flatMap(game => {
  const missing = ["hands", "sheets"].filter(k => k === "hands" ? !data.hands[game] : !data.sheets.some(s => s.game === game)), line = newest(data, game);
  if (missing.length || !line) return [`${game} is on the games page and has no ${[...missing, ...(line ? [] : ["steps"])].join(", no ")} in steps.json`];
  // A line may wait here before its change has come. Until then the game is as its newest live line says.
  const told = [...data.steps.filter(s => s.game === game && s.end === "waiting"), newest({ steps: data.steps.filter(s => s.end === "live") }, game)];
  return told.some(s => s?.seal && s.seal === seal(game)) ? [] : [`play/next/${GAMES[game].folder} changed, and climb.html has no line that says how. Run this, with one plain sentence for players, and commit play/steps.json:\n  node play/steps.mjs ${game} "What changed."\nIf the newest line of the game says it already:\n  node play/steps.mjs ${game}`];
});

// The lines of a game that go out now. out: the steps that are released already. Those keep their time.
export function release(data, game, at, out = [], seal = sealOf(game), only = "") {
  if (!(Date.parse(at) <= Date.now())) throw Error("not a time that has been: " + at);
  const line = newest(data, game), going = data.steps.filter(s => s.game === game && (s.end === "waiting" || s.end === "live") && s.what.includes(only) && !out.some(o => o.end === "live" && o.game === game && o.what === s.what));
  if (line?.seal !== seal) throw Error(lacking(data, [game], () => seal).join("\n") || `the change that the newest line of ${game} tells is not here yet: ${line.what}`);
  if (!going.length) throw Error("no line of " + game + " waits");
  for (const s of going) Object.assign(s, { at, end: "live" });
  return going;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [first, ...rest] = process.argv.slice(2), data = read(), now = new Date().toISOString().slice(0, 16) + "Z", game = first === "live" ? rest.shift() : first;
  if (!first) { console.log(lacking(data).join("\n") || "Every game is told up to date."); process.exit(); }
  if (!GAMES[game]) throw Error("no such game: " + game);
  // What is live on main. While main has no steps.json yet: whatever is not younger than main itself.
  const released = () => {
    execFileSync("git", ["fetch", "-q", "origin", "main"], { cwd: ROOT });
    if (!execFileSync("git", ["ls-tree", "--name-only", "--full-tree", "origin/main", "play/steps.json"], { cwd: ROOT, encoding: "utf8" })) {
      const main = Date.parse(execFileSync("git", ["log", "-1", "--format=%cI", "origin/main"], { cwd: ROOT, encoding: "utf8" }).trim());
      return data.steps.filter(s => s.end === "live" && Date.parse(s.at) <= main);
    }
    return JSON.parse(execFileSync("git", ["show", "origin/main:play/steps.json"], { cwd: ROOT, encoding: "utf8" })).steps;
  };
  if (first === "live") {
    const said = word => rest.includes(word) ? rest[rest.indexOf(word) + 1] ?? "?" : undefined;
    for (const s of release(data, game, said("--at") ?? now, released(), undefined, said("--only"))) console.log(game + ", live " + s.at + ": " + s.what);
    writeFileSync(KEPT, text(data)); process.exit();
  }
  const more = {}; let what;
  while (rest.length) { const word = rest.shift(), key = /^--(before|after|why)$/.exec(word)?.[1]; if (key) more[key] = rest.shift(); else what = word; }
  if (what) data.steps.push({ at: now, game, end: "waiting", what, ...more });
  const line = newest(data, game);
  if (!what && line.seal !== sealOf(game) && released().some(s => s.game === game && s.what === line.what && s.end === "live")) throw Error("the newest line is released already, so say what changed since: node play/steps.mjs " + game + ' "What changed."');
  line.seal = sealOf(game); writeFileSync(KEPT, text(data)); console.log(game + ", " + line.end + ": " + line.what);
}
