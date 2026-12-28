// Which exact rules was a match played by? Every page carries a short name for all the files
// that decide a match. The name is made from the contents, the way git names them, so an old
// match finds its rules again in git's history, however much the games have changed since.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { RIVER, ROOT } from "./files.mjs";
import { unpack } from "./kit/tape.mjs";

const PARTS = ["games", "kit", "versions", "next", "heart/river"], RULE = new RegExp(/^((games|kit|versions)|next(\/[a-z-]+)?)\/[a-z-]+\.mjs$/.source + "|" + RIVER.source), KEEP = join(homedir(), ".local/share/game-lab/rules");
const named = files => createHash("sha256").update(Object.keys(files).sort().map(name => name + " " + files[name]).join("\n")).digest("hex").slice(0, 16);
export function stamp(root = ROOT) {
  const files = {};
  for (const part of PARTS) if (existsSync(join(root, part))) for (const f of readdirSync(join(root, part), { recursive: true })) { const name = part + "/" + f.replaceAll("\\", "/"); if (RULE.test(name)) { const body = readFileSync(join(root, name)); files[name] = createHash("sha1").update("blob " + body.length + "\0").update(body).digest("hex"); } }
  return named(files);
}
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 1e8, stdio: ["ignore", "pipe", "ignore"] }).trim();
const filesAt = commit => Object.fromEntries(git("ls-tree", "-r", commit, ...PARTS).split("\n").filter(Boolean).map(line => { const [, , sha, name] = line.split(/\s+/); return [name.replace(/^play\//, ""), sha]; }).filter(([name]) => RULE.test(name)));

// Every commit that changed the rules, newest first, what was released before what was not.
let past = null; const seen = new Map();
function commits() {
  if (past) return past;
  const list = ref => { try { return git("log", "--format=%H %cI", ...ref, "--", ...PARTS).split("\n").filter(Boolean).map(line => line.split(" ")); } catch { return []; } }, had = new Set();
  return past = [...list(["HEAD"]), ...list(["origin/main"]), ...list(["--all"])].filter(([c]) => !had.has(c) && had.add(c)).map(([commit, at]) => ({ commit, at: Date.parse(at) }));
}
const look = commit => { if (!seen.has(commit)) { const files = filesAt(commit); seen.set(commit, { files, name: named(files) }); } return seen.get(commit); };

// The folder holding some past rules. They are taken out of git once and then kept.
function folder({ commit }) {
  const { name, files } = look(commit), dir = join(KEEP, name); if (existsSync(dir)) return dir;
  const making = dir + "." + process.pid; mkdirSync(making, { recursive: true });
  try { const tar = execFileSync("git", ["-C", ROOT, "archive", commit, ...PARTS.filter(part => Object.keys(files).some(f => f.startsWith(part + "/")))], { maxBuffer: 1e8 }); execFileSync("tar", ["-x", "-C", making], { input: tar }); renameSync(making, dir); } catch (e) { rmSync(making, { recursive: true, force: true }); if (!existsSync(dir)) throw e; }
  return dir;
}
export function find(name) {
  if (!/^[0-9a-f]{16}$/.test(name ?? "")) return null; if (name === stamp()) return ROOT; const kept = join(KEEP, name); if (existsSync(kept)) return kept;
  try { const it = commits().find(q => look(q.commit).name === name); return it ? folder(it) : null; } catch { return null; }
}
const from = (dir, name) => import(pathToFileURL(join(dir, name)).href);
async function open(dir, tape) {
  // The newer games have rules of their own and say themselves how to play one again.
  if (existsSync(join(dir, "next/games.mjs"))) { const { GAMES, rulesOf } = await from(dir, "next/games.mjs"), river = "heart/river/match.mjs";
    // The match in the sea is no game of the page of games, so it stands in no list there.
    if (tape.game === "river" && existsSync(join(dir, river))) GAMES.river ??= (await from(dir, river)).recorded;
    if (Object.hasOwn(GAMES, tape.game)) return { dir, ...await rulesOf(tape.game) }; }
  const [{ replay, openSession }, { default: game }] = await Promise.all([from(dir, "kit/session.mjs"), from(dir, tape.version?.includes("-") ? "versions/" + tape.version + ".mjs" : "games/" + (tape.version ?? tape.game) + ".mjs")]);
  return { dir, game, replay, openSession };
}
// Does it end on the mark it ended on when it was played? The only proof that counts.
export const holds = (rules, tape) => { try { return rules.replay(rules.game, { ...tape, log: unpack(tape.log), ticks: tape.check?.ticks ?? tape.ticks }).record().mark === (tape.check?.mark ?? tape.mark); } catch { return false; } };

// The rules for one match, and how sure we are of them.
//   exact    it was played again and ended on the same mark
//   named    these are the rules it names, and nothing was left to check it against
//   differs  the right rules could not be found, so what it shows may not be what happened
export async function rulesFor(tape, { name = null, at = Infinity, deep = 80 } = {}) {
  const own = find(name), proof = tape.check ?? tape.mark;
  if (own) { const rules = await open(own, tape); if (!proof) return { ...rules, sure: "named" }; if (holds(rules, tape)) return { ...rules, sure: "exact" }; }
  const today = await open(ROOT, tape).catch(() => null); if (today && proof && holds(today, tape)) return { ...today, sure: "exact" };
  // An old row names no rules, so the ones in force before it are tried until one fits.
  if (proof) { const tried = new Set(); for (const it of (() => { try { return commits(); } catch { return []; } })()) { if (it.at > at || tried.size >= deep) continue; const { files } = look(it.commit), key = named(Object.fromEntries(Object.entries(files).filter(([f]) => f.startsWith("kit/") || today?.game.next && f.startsWith("next/") || tape.game === "river" && f.startsWith("heart/") || f.endsWith("/" + (tape.version ?? tape.game) + ".mjs")))); if (tried.has(key)) continue; tried.add(key); const rules = await (async () => open(folder(it), tape))().catch(() => null); if (rules && holds(rules, tape)) return { ...rules, sure: "exact", commit: it.commit }; } }
  const best = own ? await open(own, tape) : today; return best && { ...best, sure: "differs" };
}
