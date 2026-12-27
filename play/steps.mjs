// How the newer games improve, step by step, for climb.html. All of it is in steps.json:
//   hands   what simulated hands of different skill get out of each game
//   sheets  the marks of the design handbook. A new scoring is a new sheet with its date, and the old one stays
//   steps   one line for each change, also for those that were refused
// The newest live line of a game carries a seal of its folder. When the folder changes, the line
// no longer fits and climb.test.mjs fails until the change has a line of its own:
//   node play/steps.mjs                                 which games lack a line
//   node play/steps.mjs hitch "What changed." [--before "…"] [--after "…"] [--why "…"]
//   node play/steps.mjs hitch                           seal the newest line again, while it is not released
// Everybody can read the file. Keep out of it who played, who said what, and where files lie.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./files.mjs";
import { GAMES, SHOWN } from "./next/games.mjs";

const KEPT = join(ROOT, "steps.json");
export const read = () => JSON.parse(readFileSync(KEPT, "utf8"));
// One record on a line, so that two branches that each add one can be joined.
export function text({ weights, hands, sheets, steps }) {
  const list = rows => "[\n" + rows.map(r => JSON.stringify(r)).join(",\n") + "\n]";
  return `{\n"weights": ${JSON.stringify(weights)},\n"hands": {\n${Object.entries(hands).map(([g, h]) => JSON.stringify(g) + ": " + JSON.stringify(h)).join(",\n")}\n},\n"sheets": ${list(sheets)},\n"steps": ${list(steps)}\n}\n`;
}
export function sealOf(game) {
  const dir = join(ROOT, "next", GAMES[game].folder), sum = createHash("sha256");
  for (const f of readdirSync(dir).filter(f => !f.endsWith(".test.mjs")).sort()) sum.update(f + "\0").update(readFileSync(join(dir, f))).update("\0");
  return sum.digest("hex").slice(0, 12);
}
export const newest = (data, game) => data.steps.filter(s => s.game === game && s.end === "live").sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).at(-1);
// What is missing, one sentence for each game. Empty when every game on the games page is told up to date.
export const lacking = (data, games = SHOWN.map(([id]) => id), seal = sealOf) => games.flatMap(game => {
  const missing = ["hands", "sheets"].filter(k => k === "hands" ? !data.hands[game] : !data.sheets.some(s => s.game === game)), line = newest(data, game);
  if (missing.length || !line) return [`${game} is on the games page and has no ${[...missing, ...(line ? [] : ["steps"])].join(", no ")} in steps.json`];
  return line.seal === seal(game) ? [] : [`play/next/${GAMES[game].folder} changed, and climb.html has no line that says how. Run this, with one plain sentence for players, and commit play/steps.json:\n  node play/steps.mjs ${game} "What changed."\nIf the newest line of the game says it already:\n  node play/steps.mjs ${game}`];
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [game, ...rest] = process.argv.slice(2), data = read();
  if (!game) { console.log(lacking(data).join("\n") || "Every game is told up to date."); process.exit(); }
  if (!GAMES[game]) throw Error("no such game: " + game);
  const more = {}; let what;
  while (rest.length) { const word = rest.shift(), key = /^--(before|after|why)$/.exec(word)?.[1]; if (key) more[key] = rest.shift(); else what = word; }
  if (what) data.steps.push({ at: new Date().toISOString().slice(0, 16) + "Z", game, end: "live", what, ...more });
  const line = newest(data, game);
  if (!what) {
    let out = []; try { out = JSON.parse(execFileSync("git", ["show", "origin/main:play/steps.json"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).steps; } catch { /* Nothing is released yet. */ }
    if (line.seal !== sealOf(game) && out.some(s => s.game === game && s.at === line.at && s.end === "live")) throw Error("the newest line is released already, so say what changed since: node play/steps.mjs " + game + ' "What changed."');
  }
  line.seal = sealOf(game); writeFileSync(KEPT, text(data)); console.log(game + ": " + line.what);
}
