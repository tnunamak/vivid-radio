// What somebody who played went through, for whoever was not there to see it.
//   node theatre.mjs visits                       every visit, newest last
//   node theatre.mjs tell <visit>                 the story of one, in order
//   node theatre.mjs film <visit> <match> [second]   pictures of a match, or of one moment
//   node theatre.mjs state <visit> <match> [second]  the whole state of the game at a moment
//   node theatre.mjs compare <game>               everybody who played one game
//   node theatre.mjs watch                        the same matches in a browser, with the finger
// <visit> is "last" or the start of its name. Matches count from 1.
//   --from <folder or file>   what to read: a folder with trace.jsonl and play.jsonl in it, or
//                             one such file. Without it, the site is asked, which takes the key.
//   --json                    the same answer for a program      --quick   skip the slow questions
import { appendFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lazy, playable, rowsOf as lines, tapeOf, visits } from "./kit/tape.mjs";
import { rulesFor } from "./rules.mjs";
import { span, story, words } from "./story.mjs";
import { at, smooth, study } from "./study.mjs";

const SITE = process.env.JAM_SITE || "https://jellyfishjam.vivid.fish", KEY = process.env.JAM_KEY_FILE || join(homedir(), ".config/jellyfish-jam/play-read-token"), CACHE = join(homedir(), ".local/share/game-lab/site"), SITTING = 30 * 60e3, FULL = 100 * 2 ** 20;

// Only what is new since last time is asked for.
async function fetched(kind) {
  const key = (await readFile(KEY, "utf8").catch(() => { throw new Error("No key at " + KEY + ". Use --from to read a folder."); })).trim(), file = join(CACHE, new URL(SITE).host + "-" + kind + ".jsonl"); await mkdir(CACHE, { recursive: true });
  const had = await stat(file).then(s => s.size, () => 0), res = await fetch(SITE + "/play/api/" + kind, { headers: { authorization: "Bearer " + key, ...(had && { range: "bytes=" + had + "-" }) } });
  if (res.status === 206) await appendFile(file, Buffer.from(await res.arrayBuffer())); else if (res.status === 200) await writeFile(file, Buffer.from(await res.arrayBuffer())); else if (res.status !== 416 && res.status !== 404) throw new Error("The site answered " + res.status + " for " + kind + ".");
  const text = await readFile(file, "utf8").catch(() => ""); if (text.length > FULL * .7) console.error("The site keeps " + (FULL >> 20) + " MB of " + kind + " and has " + (text.length / 2 ** 20 | 0) + ". When it is full, new ones are lost."); return text;
}
export async function rows(from) {
  if (!from) { const [trace, play] = [await fetched("trace"), await fetched("play")]; return { trace: lines(trace), play: lines(play) }; }
  if ((await stat(from)).isDirectory()) { const read = name => readFile(join(from, name), "utf8").catch(() => ""); return { trace: lines(await read("trace.jsonl")), play: lines(await read("play.jsonl")) }; }
  const all = lines(await readFile(from, "utf8")); return { trace: all.filter(q => q.events), play: all.filter(q => q.game) };
}
// Visits as they were recorded, and old rows gathered into sittings.
export function gather({ trace, play }) {
  const known = visits(trace), ids = new Set(known.map(v => v.visit));
  for (const v of known) { v.opened = v.events[0]?.opened; for (const run of v.runs) { const tape = tapeOf(run); Object.assign(run, { tape, rules: v.rules, when: v.began + run.t }); } }
  const old = play.filter(p => playable(p) && !ids.has(p.visit)).map(p => ({ ...p, stop: Date.parse(p.at) })).sort((a, b) => a.stop - b.stop), sittings = []; let last = null;
  for (const p of old) { const from = p.stop - p.ticks / .12; if (!last || from - last.last > SITTING || p.visit !== last.name) { last = { name: p.visit, visit: "old-" + new Date(from).toISOString().slice(5, 16).replace(/\D/g, ""), phone: null, old: true, began: from, events: [], runs: [], missing: [], last: from }; sittings.push(last); } last.runs.push(p); last.last = p.stop; }
  for (const v of sittings) { v.last -= v.began; v.runs = v.runs.map(p => { const stop = p.stop - v.began, t = Math.max(0, stop - p.ticks / .12); return { game: p.game, version: p.version, seed: p.seed, level: p.level ?? 0, edition: p.edition, t, ticks: p.ticks, when: p.stop, fps: p.fps, jolts: p.jolts ?? 0, times: [[t, 0]], frames: [], late: [], long: [], pauses: [], tape: lazy({ game: p.game, version: p.version, seed: p.seed, height: p.height, tune: p.tune, level: p.level, ticks: p.ticks, mark: p.mark }, p.log ? [p.log] : null), end: { t: stop, tick: p.ticks, score: p.score, why: p.why, won: p.won, how: p.quit ? "left" : "over", quit: !!p.quit } }; }); }
  return [...sittings, ...known].sort((a, b) => a.began - b.began);
}
const pick = (all, id) => { const found = id === "last" ? all.slice(-1) : all.filter(v => v.visit.startsWith(id ?? "?")); if (found.length !== 1) throw new Error(found.length ? "More than one visit begins with " + id + "." : "No visit called " + id + ". Ask for visits first."); return found[0]; };
const match = (visit, n) => { const run = visit.runs[n - 1]; if (!run) throw new Error("This visit has " + visit.runs.length + " matches."); if (!run.tape.log) throw new Error("The finger of this match was not kept, so it cannot be played again."); return run; };
const studied = async (visit, deep) => { const out = []; for (const run of visit.runs) out.push(await study(run, { deep }).catch(() => ({ sure: "lost", name: run.game, why: "It could not be played again." }))); return out; };

export async function compare(all, game, { deep = false } = {}) {
  const people = new Map(), runs = []; for (const v of all) for (const [i, run] of v.runs.entries()) if (run.game === game && !run.version) { const who = v.phone ?? "unknown phone", next = v.runs[i + 1]; const q = await study(run, { deep }).catch(() => null); if (!q) continue; if (!people.has(who)) people.set(who, []); const it = { who, visit: v.visit, match: i + 1, seconds: run.ticks / 120, score: run.end?.score ?? q.score, how: run.end ? run.end.quit ? "quit" : "ended" : "cut off", why: run.end?.why || q.why, again: !!next && next.game === game && next.t - (run.end?.t ?? 0) < 30e3, q, smooth: run.frames.length ? smooth(run) : null }; people.get(who).push(it); runs.push(it); }
  const middle = list => { const l = list.filter(v => v != null).sort((a, b) => a - b); return l.length ? Math.round(l[l.length >> 1] * 10) / 10 : null; }, tally = list => Object.entries(list.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]), ended = runs.filter(r => r.how === "ended"), first = [...people.values()].map(l => l[0]);
  return { game, people: [...people.keys()].filter(w => w !== "unknown phone").length, unknown: people.has("unknown phone"), runs: runs.length, ended: ended.length, quit: runs.filter(r => r.how !== "ended").length, minutes: Math.round(runs.reduce((a, r) => a + r.seconds, 0) / 6) / 10, again: ended.filter(r => r.again).length, score: { middle: middle(runs.map(r => r.score)), best: Math.max(0, ...runs.map(r => r.score ?? 0)) }, lasts: middle(ended.map(r => r.seconds)), quitAt: middle(runs.filter(r => r.how !== "ended").map(r => r.seconds)), firstTouch: middle(first.map(r => r.q.touched)), firstPoints: middle(first.map(r => r.q.scored)), ends: tally(ended.map(r => r.why)), losses: tally(runs.flatMap(r => (r.q.losses ?? []).map(l => l.by))), chose: tally(runs.flatMap(r => (r.q.choices ?? []).map(c => c.chose))), rough: runs.filter(r => r.smooth && (r.smooth.stalls.length || r.smooth.slow > r.smooth.frames * .02)).length, unread: runs.filter(r => r.q.sure === "lost").length, each: runs.map(({ q, smooth: _, ...r }) => ({ ...r, touched: q.touched, scored: q.scored })) };
}
const compared = c => [c.game + ": " + c.runs + " runs by " + (c.people ? c.people + (c.people === 1 ? " phone" : " phones") : "") + (c.unknown ? (c.people ? " and " : "") + "phones from before they had numbers" : "") + ", " + c.minutes + " min", "  ended " + c.ended + ", left early " + c.quit + (c.quitAt != null ? ", usually after " + span(c.quitAt) : "") + ", followed by another run within 30 s " + c.again + " of " + c.ended, "  score: usually " + c.score.middle + ", best " + c.score.best + (c.lasts != null ? "; a finished run usually lasts " + span(c.lasts) : ""), "  first run: first touch " + (c.firstTouch ?? "?") + " s, first points " + (c.firstPoints ?? "?") + " s (usual)", ...[["how it ends", c.ends], ["how hearts go", c.losses], ["what they choose", c.chose]].filter(([, l]) => l.length).map(([name, l]) => "  " + name + ": " + l.slice(0, 6).map(([k, n]) => k + " ×" + n).join(", ")), "  ran roughly in " + c.rough + " runs" + (c.unread ? "; " + c.unread + " have no finger record, so less is known of them" : ""), ...(c.people < 5 ? ["  Fewer than five phones: treat this as stories and not as numbers."] : [])].join("\n");

export async function state(visit, n, second) {
  const run = match(visit, n), rules = await rulesFor(run.tape, { name: run.rules, at: run.when }), { view } = await import(pathToFileURL(join(rules.dir, "kit/desk.mjs")).href), tick = Math.min(run.tape.ticks, second == null ? run.tape.ticks : Math.round(second * 120));
  return { match: n, game: run.game, second: at(tick), of: at(run.tape.ticks), sure: rules.sure, state: view(rules.replay(rules.game, { ...run.tape, ticks: tick, log: run.tape.log.filter(([t]) => t <= tick) })) };
}

// Fifteen pictures on one sheet, with the finger. A moment is shown a tenth of a second at a time.
export async function film(visit, n, second, { out = process.env.SHOTS || join(homedir(), ".tmp/lab-shots") } = {}) {
  const run = match(visit, n), rules = await rulesFor(run.tape, { name: run.rules, at: run.when }), q = second == null ? await study(run, { deep: false }) : null, end = run.tape.ticks, limit = t => Math.max(1, Math.min(end, Math.round(t)));
  // Without a moment: how it began, what went wrong or best, and how it ended.
  const ticks = second != null ? Array.from({ length: 15 }, (_, i) => limit(second * 120 + (i - 7) * 12)) : [...new Set([1, limit((q.touched ?? 0) * 120 + 12), ...[q.scored, q.best?.at, ...q.losses.map(l => l.at), ...q.choices.map(c => c.at + .6)].filter(t => t != null).slice(0, 7).map(t => limit(t * 120)), ...[3, 2, 1, .5, 0].map(t => limit((q.over ?? end) - t * 120))])].sort((a, b) => a - b);
  for (let i = 1; second == null && ticks.length < 15; i++) { const t = limit(end * i / 16); if (!ticks.includes(t)) ticks.push(t); if (i > 15) break; } ticks.sort((a, b) => a - b);
  const { chromium } = createRequire(import.meta.url)("playwright-core"), { createLab } = await import("./serve.mjs"), { stamp } = await import("./rules.mjs"), lab = createLab({ data: out }); await mkdir(out, { recursive: true }); await new Promise(r => lab.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage(); page.on("pageerror", e => console.error(e.message)); await page.goto("http://127.0.0.1:" + lab.address().port + "/app.css");
    const shot = { base: "/at/" + stamp(rules.dir) + "/", tape: run.tape, ticks, file: run.version?.includes("-") ? "versions/" + run.version : "games/" + (run.version ?? run.game) };
    const url = await page.evaluate(async ({ base, tape, ticks, file }) => {
      const [{ default: game }, { createMatch }, { createLens }] = await Promise.all([import(base + file + ".mjs"), import(base + "kit/match.mjs"), import(base + "kit/lens.mjs")]), wide = 300, high = 570, k = wide / 400, make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h }), sheet = make(wide * 5, (high + 24) * Math.ceil(ticks.length / 5)), picture = make(wide, high), glass = make(1, 1), g = picture.getContext("2d"), lens = createLens(glass), match = createMatch(game, { recording: tape }), c = sheet.getContext("2d"); c.fillStyle = "#0c0f1f"; c.fillRect(0, 0, sheet.width, sheet.height);
      ticks.forEach((tick, i) => {
        while (match.s.tick < tick && !match.finished) match.run(1 / 120); g.setTransform(k, 0, 0, k, 0, 0); match.draw(g); lens?.show(picture, { bloom: game.bloom ?? .22, split: 0 });
        const x = i % 5 * wide, y = Math.floor(i / 5) * (high + 24), { input } = match.session; c.drawImage(lens ? glass : picture, x, y + 24); c.fillStyle = "#fff"; c.font = "700 15px sans-serif"; c.fillText((match.s.tick / 120).toFixed(1) + " s   " + Math.round(match.s.score) + (match.s.hearts != null ? "   " + match.s.hearts + " left" : ""), x + 8, y + 17);
        if (input.down) { c.beginPath(); c.arc(x + input.x * k, y + 24 + input.y * k, 17, 0, 7); c.fillStyle = "#ffffff44"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#fff"; c.stroke(); }
      }); return sheet.toDataURL("image/png");
    }, shot), file = join(out, visit.visit + "-" + n + (second != null ? "-" + second + "s" : "") + ".png"); await writeFile(file, Buffer.from(url.split(",")[1], "base64")); return { file, sure: rules.sure, seconds: ticks.map(at) };
  } finally { await browser.close(); lab.close(); }
}

export async function ask(args) {
  const options = {}, plain = []; for (let i = 0; i < args.length; i++) if (args[i] === "--from") options.from = args[++i]; else if (args[i].startsWith("--")) options[args[i].slice(2)] = true; else plain.push(args[i]);
  const [what, id, n, second] = plain, usage = "Say visits, tell <visit>, film <visit> <match> [second], state <visit> <match> [second], compare <game> or watch."; if (!["visits", "tell", "film", "state", "compare", "watch"].includes(what)) throw new Error(usage);
  const kept = await rows(options.from), all = gather(kept);
  if (what === "watch") { const { createLab } = await import("./serve.mjs"), lab = createLab({ data: join(homedir(), ".tmp/lab-watch"), read: async kind => (kept[kind] ?? []).map(q => JSON.stringify(q)).join("\n") }); await new Promise((done, fail) => lab.once("error", fail).listen(+process.env.PORT || 4471, "127.0.0.1", done)); return "Open http://127.0.0.1:" + lab.address().port + "/#watch and press Ctrl+C when you have seen enough."; }
  const show = (value, text) => options.json ? JSON.stringify(value, null, 1) : text(value), when = second == null ? undefined : +second; if (when !== undefined && !(when >= 0)) throw new Error("A moment is a number of seconds into the match.");
  if (what === "visits") return show(all.map(v => ({ visit: v.visit, phone: v.phone, began: new Date(v.began).toISOString(), seconds: Math.round(v.last / 1000), matches: v.runs.map(r => ({ game: r.game, seconds: Math.round(r.ticks / 120), score: r.end?.score ?? null, how: r.end?.how ?? "cut off" })), missing: v.missing.length })), list => list.map(v => v.visit.padEnd(16) + "  " + v.began.replace("T", " ").slice(0, 16) + "  " + (v.phone?.slice(0, 6) ?? "  ?   ") + "  " + span(v.seconds).padStart(8) + "  " + (v.matches.map(m => m.game + " " + m.seconds + "s" + (m.how === "over" ? "" : "*")).join(", ") || "played nothing") + (v.missing ? "  (pieces missing)" : "")).join("\n") + "\n* left before it ended");
  if (what === "tell") { const visit = pick(all, id); return show(story(visit, await studied(visit, !options.quick)), words); }
  if (what === "state") return JSON.stringify(await state(pick(all, id), +n || 1, when), null, 1);
  if (what === "film") return show(await film(pick(all, id), +n || 1, when), q => q.file + (q.sure === "differs" ? "\nIts exact rules were not found, so it may not be what they saw." : ""));
  if (!all.some(v => v.runs.some(r => r.game === id))) throw new Error("Nobody has played " + id + "."); return show(await compare(all, id), compared);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { try { console.log(await ask(process.argv.slice(2))); process.exitCode = 0; } catch (e) { console.error(e.message); process.exitCode = 1; } }
