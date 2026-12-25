// The numbers we climb by, taken the same way for every game and every version of it.
//   node measure.mjs                 every game whose rules changed since it was last measured
//   node measure.mjs <game> ...      these games again
//   node measure.mjs --at <commit>   the games as they were at a release, by today's ruler
// They go into climb.json, which climb.html draws. An old game is played by today's players and
// against today's habits, so a line moves only when the game did.
// None of this says that a game is fun. It finds games that a mindless habit can beat.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ROOT } from "./files.mjs";
import { random } from "./kit/run.mjs";

export const KEPT = join(ROOT, "climb.json"), SECONDS = 180, FROM = 1300, RUNS = { beginner: 16, ordinary: 16, strong: 6, habit: 16 };
const SKILL = { beginner: .35, ordinary: .7, strong: 1 };
export const nameOf = source => createHash("sha256").update(source).digest("hex").slice(0, 12);
export const middle = list => { const l = [...list].sort((a, b) => a - b), n = l.length; return n ? n % 2 ? l[n >> 1] : (l[n / 2 - 1] + l[n / 2]) / 2 : 0; };
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1);

// Things a hand can do in any game without looking at it.
export const ANY = {
  "tap tap tap": (s, m) => ({ down: m.n % 30 < 6, x: 200, y: 480 }),
  "scrub": (s, m) => ({ down: m.n % 400 < 390, x: 200 + 150 * Math.sin(m.n / 9), y: 480 + 120 * Math.cos(m.n / 14) }),
  "flick about": (s, m) => { const k = m.n % 26; if (!k) { m.a = m.r.in(0, 7); m.x = m.r.in(120, 280); m.y = m.r.in(350, 600); } return { down: k < 14, x: m.x + Math.cos(m.a) * k * 11, y: m.y + Math.sin(m.a) * k * 11 }; },
  "hold still": () => ({ down: true, x: 200, y: 480 }),
};
const lean = (dx, dz) => { const d = Math.hypot(dx, dz) || 1, r = 64 * Math.min(1, d / 1.5); return { down: true, x: 200 + dx / d * r, y: 560 - dz / d * r }; };
// Two and a Sun is won or lost, so it counts matches won and not points.
const WON = { bowl: { value: s => +(s.mine > s.theirs), seconds: 260, runs: 48, habits: { "run at the sun": s => lean(s.sun.x - s.you.x, s.sun.z - s.you.z), "stay at home": s => lean(Math.max(-3, Math.min(3, s.sun.x)) - s.you.x, -11 - s.you.z) } } };
const runsOf = (id, kind) => WON[id]?.runs ?? RUNS[kind];

const loaded = new Map();
async function game(dir, id) {
  const key = dir + id; if (!loaded.has(key)) { const old = (await import(pathToFileURL(join(dir, "games", id + ".mjs")))).default, now = (await import("./games/" + id + ".mjs")).default, { play } = await import(pathToFileURL(join(dir, "kit/mind.mjs"))); loaded.set(key, { old, play, habits: { ...ANY, ...now.tricks, ...old.tricks, ...WON[id]?.habits } }); }
  return loaded.get(key);
}
async function run({ dir, id, who, seed }) {
  const { old, play, habits } = await game(dir, id), own = WON[id]; let best = 0, at = 0, quiet = 0;
  const { s } = play(old, { seed, seconds: own?.seconds ?? SECONDS, ...(who in SKILL ? { skill: SKILL[who] } : { hand: habits[who] }), each: ({ s }) => { const v = own ? s.mine + s.theirs : s.score; if (v > best) { best = v; at = s.t; } quiet = Math.max(quiet, s.t - at); } });
  return { value: own ? own.value(s) : s.score, seconds: s.t, quiet };
}

// How sure the share is: the same runs drawn again and again, and the middle eight in ten of what they say.
export function sure(top, base, centre) {
  const r = random(7), all = []; for (let i = 0; i < 400; i++) { const draw = l => centre(l.map(() => l[r.int(l.length)])), b = draw(base); all.push(b ? draw(top) / b : 9); }
  all.sort((a, b) => a - b); return [all[40], all[359]].map(v => Math.min(9, +v.toFixed(2)));
}
export function sum(id, runs) {
  const centre = WON[id] ? mean : middle, values = who => runs[who].map(r => r.value), of = who => centre(values(who)), base = of("ordinary"), out = { score: {}, seconds: {} };
  for (const who of Object.keys(SKILL)) { out.score[who] = +of(who).toFixed(2); out.seconds[who] = Math.round(middle(runs[who].map(r => r.seconds))); }
  out.quiet = +middle(runs.ordinary.map(r => r.quiet)).toFixed(1);
  const [name, share] = Object.keys(runs).filter(w => !(w in SKILL)).map(w => [w, base ? of(w) / base : of(w) ? 9 : 0]).sort((a, b) => b[1] - a[1])[0];
  return { ...out, habit: { name, share: +share.toFixed(2), sure: sure(values(name), values("ordinary"), centre) }, runs: runs.ordinary.length };
}

async function measure(dir, ids) {
  const jobs = [], got = {}; for (const id of ids) { let habits; try { ({ habits } = await game(dir, id)); } catch (e) { console.error(id + ": today's kit cannot play this version. " + e.message.split("\n")[0]); continue; } got[id] = {}; for (const who of [...Object.keys(SKILL), ...Object.keys(habits)]) { got[id][who] = []; for (let i = 0; i < runsOf(id, who in SKILL ? who : "habit"); i++) jobs.push({ dir, id, who, seed: FROM + i }); } }
  // The long thinkers first, so no processor is left alone with one at the end.
  jobs.sort((a, b) => (b.who === "strong") - (a.who === "strong")); const broken = new Set();
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, availableParallelism() >> 1)) }, () => new Promise((done, fail) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: "measure" }), next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); done(); } }; w.on("message", ({ job, result, error }) => { if (error) { if (job.who in SKILL) broken.add(job.id); } else got[job.id][job.who].push(result); next(); }); w.on("error", fail); next(); })));
  return Object.fromEntries(Object.entries(got).filter(([id]) => !broken.has(id) || console.error(id + ": this version could not be played")).map(([id, runs]) => [id, sum(id, Object.fromEntries(Object.entries(runs).filter(([, l]) => l.length)))]));
}

const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { encoding: "utf8", maxBuffer: 1e8 });
export const read = () => JSON.parse(readFileSync(KEPT, "utf8"));
export const current = id => nameOf(readFileSync(join(ROOT, "games", id + ".mjs")));
export const measured = (data, id) => data.measured.filter(m => m.game === id).sort((a, b) => a.live < b.live ? -1 : 1);

if (!isMainThread && workerData === "measure") parentPort.on("message", async job => { try { parentPort.postMessage({ job, result: await run(job) }); } catch (e) { parentPort.postMessage({ job, error: e.message }); } });
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const { ORIGINALS, EARLIER, CLASSICS } = await import("./games/index.mjs"), args = process.argv.slice(2), n = args.indexOf("--at"), commit = n < 0 ? null : args.splice(n, 2)[1], t = args.indexOf("--live"), said = t < 0 ? null : args.splice(t, 2)[1], all = [...ORIGINALS, ...EARLIER, ...CLASSICS], data = existsSync(KEPT) ? read() : { measured: [], tries: [] };
  let dir = ROOT, name = current, live = said ?? new Date().toISOString().slice(0, 16) + "Z", from = null, ids = all;
  if (commit) {
    from = git("rev-parse", "--short", commit).trim(); live = said ?? new Date(git("log", "-1", "--format=%cI", commit).trim()).toISOString().slice(0, 16) + "Z";
    const box = join(homedir(), ".tmp"); mkdirSync(box, { recursive: true }); dir = mkdtempSync(join(box, "climb-")); cpSync(join(ROOT, "kit"), join(dir, "kit"), { recursive: true }); mkdirSync(join(dir, "games")); const source = {};
    ids = all.filter(id => { try { source[id] = execFileSync("git", ["-C", ROOT, "show", from + ":play/games/" + id + ".mjs"], { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1e8 }); } catch { return false; } writeFileSync(join(dir, "games", id + ".mjs"), source[id]); return true; }); name = id => nameOf(source[id]);
  }
  ids = ids.filter(id => args.length ? args.includes(id) : (commit ? !data.measured.some(m => m.game === id && m.rules === name(id)) : measured(data, id).at(-1)?.rules !== name(id)));
  try { for (const [id, m] of Object.entries(await measure(dir, ids))) { const rules = name(id), last = measured(data, id).at(-1), had = commit ? data.measured.find(q => q.game === id && q.rules === rules) : last?.rules === rules ? last : null; // A version that came back is a new step.
    data.measured = [...data.measured.filter(q => q !== had), { game: id, rules, live: had?.live ?? live, ...m }]; console.log(id.padEnd(8), "habit " + m.habit.share + " (" + m.habit.sure.join(" to ") + ") " + m.habit.name + " | score " + Object.values(m.score).join(" / ") + " | seconds " + Object.values(m.seconds).join(" / ") + " | quiet " + m.quiet); } }
  finally { if (dir !== ROOT) rmSync(dir, { recursive: true, force: true }); }
  data.measured.sort((a, b) => a.game < b.game ? -1 : a.game > b.game ? 1 : a.live < b.live ? -1 : 1);
  writeFileSync(KEPT, "{\"measured\":[\n" + data.measured.map(m => JSON.stringify(m)).join(",\n") + "\n],\n\"tries\":[\n" + data.tries.map(m => JSON.stringify(m)).join(",\n") + "\n],\n\"climbs\":[\n" + (data.climbs ?? []).map(m => JSON.stringify(m)).join(",\n") + "\n]}\n");
}
