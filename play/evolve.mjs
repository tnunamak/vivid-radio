// Climbs one game: many small changes are proposed, each is played by simulated players, the ones that hold up are compared with the
// game as it is by the handbook's rubric (design.mjs), and the best has to win a second time, before other judges and on other matches.
//   node evolve.mjs <game> [--tries 12] [--rounds 1] [--aim newcomer|practice|careful] [--cause "what ends their matches"] [--model sonnet] [--ideas opus] [--handbook file.txt] [--keep folder]
// Each winner is also held against the game the climb began with. Judges lean to the version with more in it: in the first climb three
// changes in a row "won" by 37, 27 and 33, and against the first game they stood at 31, 34 and 36. A step has to add to that second number.
// It writes nothing into the game. The winner lies in the folder, with a list of everything that was tried and why it fell.
import { spawn } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ROOT } from "./files.mjs";
import { FAULTS, RUBRIC, judge, planted, rulesOf, score, trust } from "./design.mjs";
import { advance, clone, createInput, finger } from "./kit/run.mjs";
import { ANY, middle } from "./measure.mjs";
import { HANDS as CLUMSY, NEWCOMERS } from "./newcomer.mjs";

const FILE = fileURLToPath(import.meta.url), PRACTICE = 2100, HELD = 9100, SECONDS = 600, HANDS = 10;
// What a change may never do, whatever the judges say. `was` is the game as it is, on the same matches.
// `lead` is there only where a game has a ruler of its own (RULER, below): how much further a strong player comes than a beginner.
export const GATES = [
  ["a habit without looking earns more", (now, was) => now.habit.share <= Math.max(was.lead == null ? .5 : .4, was.habit.share + .03)],
  ["a beginner is out much sooner", (now, was) => now.seconds.beginner >= Math.min(20, was.seconds.beginner * .8)],
  ["somebody new gets less", (now, was) => (now.score.newcomer ?? 0) >= (was.score.newcomer ?? 0) * .9],
  ["practice pays less", (now, was) => was.lead == null ? now.pays >= Math.max(1.1, Math.min(4, was.pays * .95)) : (now.lead ?? Infinity) >= .6], // four times a beginner is plenty: past that the number only jumps
  ["it goes quiet for longer", (now, was) => now.quiet <= Math.max(6, was.quiet * 1.25)],
];
/** Is a step worth its rule? Both heights are against the game the climb began with. */
export const climbs = (now, was) => now >= was + 8;
export const fell = (now, was) => GATES.filter(([, ok]) => !ok(now, was)).map(([why]) => why);

// A strong player looks before letting go: it tries places in a copy of the match and takes the one that leaves it best off. It knows
// no trick of any version, so a new rule pays it only if the rule is worth something. A game with moves() has such a player already.
export const SIGHT = { merge: { looks: 10, then: 6, ahead: 1.5, shake: 5, worth: s => s.score - s.list.length * 2 - Math.max(0, ...s.list.map(c => s.H - 240 - c.y + c.r)) * .25 - (s.over ? 500 : 0) } };
export const foresee = (game, { looks, then = 0, ahead, shake, worth }) => (s, m) => {
  if (m.hold > 0) { m.hold--; return { down: true, x: m.x, y: 300 }; }
  if (m.hold === 0) { m.hold = -1; m.rest = 60 + Math.round(m.r() * 40); return { down: false }; }
  if (--m.rest > 0 || s.wait) return { down: false };
  const drop = (from, x) => { const c = clone(from), i = createInput(); for (let t = 0; t < ahead * 120 && !c.over; t++) { finger(i, { down: t < 3, x, y: 300 }); advance(game, c, i); c.fx.length = 0; } return { c, x, v: worth(c) }; };
  const all = (from, n) => Array.from({ length: n }, (_, q) => drop(from, 30 + (q + m.r()) / n * 340)).sort((a, b) => b.v - a.v);
  // It sees the next ball as well, and drops this one where the two together leave it best off.
  let best = all(s, looks); if (then) best = best.slice(0, 3).map(q => ({ x: q.x, v: q.c.over ? q.v : all(q.c, then)[0].v })).sort((a, b) => b.v - a.v); best = best[0];
  m.x = Math.max(5, Math.min(395, best.x + m.r.in(-shake, shake))); m.hold = 14; return { down: true, x: m.x, y: 300 };
};
// Where points grow with every step deeper, a score says how lucky the last pull was, not how good the hand is: in Whole Root a beginner
// had 12 million and a strong player 65. There the ruler is how far they came: fields filled, of nine, and the part of the next one.
// With 12 matches luck alone turned down a third of unchanged games, so it takes 200. An idea may not move the ruler itself: `fixed` must stay as it is.
export const RULER = { root: { of: "fields filled, out of nine", runs: 200, fixed: [/export const GOALS = .*/, /\bSTAGES = \d+/, /\bprice: \[[^\]]*\]/], far: s => s.won ? 9 : s.stage - 1 + (s.goal ? Math.min(1, s.got / s.goal) : 0) } };
const SKILL = { beginner: .35, ordinary: .7, strong: 1 };
async function match({ file, id, who, seed }) {
  const game = (await import(pathToFileURL(file))).default, { play } = await import(pathToFileURL(join(file, "../../kit/mind.mjs"))); let best = 0, at = 0, quiet = 0;
  const how = who === "strong" && SIGHT[id] ? { hand: foresee(game, SIGHT[id]) } : who === "newcomer" ? { hand: NEWCOMERS[id](CLUMSY.newcomer), pick: (s, ask, r) => r.int(ask.cards.length) } : who in SKILL ? { skill: SKILL[who] } : { hand: { ...ANY, ...game.tricks }[who] };
  const { s } = play(game, { seed, seconds: SECONDS, ...how, each: ({ s }) => { if (s.score > best) { best = s.score; at = s.t; } quiet = Math.max(quiet, s.t - at); } });
  const score = RULER[id] ? RULER[id].far(s) : s.score; if (!Number.isFinite(s.score) || !Number.isFinite(score)) throw new Error("The score is not a number"); return { score, seconds: s.t, quiet, tick: s.tick };
}
// Many matches at once, each to its own end: cut short, a careful player and a hasty one look the same. One that never comes back is stopped.
async function matches(jobs, wait = 400000) {
  const out = [], left = jobs.map((j, i) => [j, i]); let broken = null;
  await Promise.all(Array.from({ length: Math.min(HANDS, jobs.length) }, async () => { const w = new Worker(FILE, { workerData: "evolve" }); let end; w.on("message", x => end(x)); w.on("error", e => end({ error: e.message })); for (let q; !broken && (q = left.shift());) { const [job, i] = q, got = await new Promise(done => { const t = setTimeout(() => done({ error: "It took too long to play" }), wait); end = x => { clearTimeout(t); done(x); }; w.postMessage(job); }); if (got.error) broken = got.error.slice(0, 160); else out[i] = got; } await w.terminate(); }));
  if (broken) throw new Error(broken); return out;
}
// The middle of a dozen matches still jumps; the mean of their logarithms uses every match and no single lucky one carries it.
const typicalOf = id => RULER[id] ? list => list.reduce((t, r) => t + r.score, 0) / list.length : list => Math.exp(list.reduce((t, r) => t + Math.log(1 + r.score), 0) / list.length) - 1;
export async function played(file, id, from, was = null) {
  const RUNS = RULER[id]?.runs ?? 12, typical = typicalOf(id), points = RULER[id] ? n => +n.toFixed(2) : Math.round;
  try {
    const game = (await import(pathToFileURL(file))).default, habits = Object.keys({ ...ANY, ...game.tricks }), many = (who, n = RUNS) => Array.from({ length: n }, (_, i) => ({ file, id, who, seed: from + i * 13 })), split = (list, whos) => Object.fromEntries(whos.map((w, i) => [w, list.slice(i * RUNS, (i + 1) * RUNS)]));
    const twice = await matches([many("ordinary", 1)[0], many("ordinary", 1)[0]]); if (twice[0].score !== twice[1].score || twice[0].tick !== twice[1].tick) throw new Error("The same match came out differently"); // or no run could be replayed
    const fresh = NEWCOMERS[id] ? ["newcomer"] : [], whos = [...fresh, "beginner", "ordinary", ...habits], got = split(await matches(whos.flatMap(w => many(w))), whos), base = typical(got.ordinary) || 1, [name, share] = habits.map(k => [k, typical(got[k]) / base]).sort((a, b) => b[1] - a[1])[0];
    const facts = { score: { ...(fresh.length && { newcomer: points(typical(got.newcomer)) }), beginner: points(typical(got.beginner)), ordinary: points(base) }, seconds: { beginner: Math.round(middle(got.beginner.map(r => r.seconds))), ordinary: Math.round(middle(got.ordinary.map(r => r.seconds))) }, quiet: +middle(got.ordinary.map(r => r.quiet)).toFixed(1), habit: { name, share: +share.toFixed(2) } };
    if (was && fell({ ...facts, pays: Infinity }, was).length) return facts; // the strong player is slow, and this one is out already
    got.strong = await matches(many("strong")); facts.score.strong = points(typical(got.strong)); facts.seconds.strong = Math.round(middle(got.strong.map(r => r.seconds))); facts.pays = +(typical(got.strong) / (typical(got.beginner) || 1)).toFixed(2); if (RULER[id]) facts.lead = +(typical(got.strong) - typical(got.beginner)).toFixed(2); return facts;
  } catch (e) { return { broken: String(e.message).slice(0, 160) }; }
}
const several = async (list, at, work) => { const out = [], left = list.map((x, i) => [x, i]); await Promise.all(Array.from({ length: at }, async () => { for (let q; q = left.shift();) out[q[1]] = await work(q[0]); })); return out; };

const LENSES = [
  ["the decision that comes back every few seconds", "Sections 3, 5, 6 and 7: give the recurring choice two situations in which different answers are best, by a rule that is already half there."],
  ["what practice opens", "Sections 8, 9 and 11: let the same simple action have a better use that takes hands or timing, clearly shown and never demanded."],
  ["the first minute of somebody new", "Sections 8, 13 and 27: somebody who has read only the one line does the obvious thing, late and a little off. Let the obvious thing work a little and show the next better thing, without help that a thumb which never looks could live on."],
  ["tension and its release", "Sections 10, 18, 26 and 31: let danger build where the player can see it, and let a brave, skilful act turn it round."],
];
// --aim newcomer: every lens looks at the first minute, and an idea must lift somebody new by half.
export const FIRST = [
  LENSES[2],
  ["the first ten seconds", "Sections 8, 13 and 27: the obvious first act, done late and a little off, should do something good and visible at once, and that sight should teach the next act."],
  ["what ends a first match", "Sections 13, 18 and 31: find what ends the match of somebody new before they have understood it, and let that pressure come later or answer to what they do. Take a rule away if you can."],
  ["the line that says how", "Sections 8 and 27: the one line and the game must promise the same thing. Find where doing exactly what it says pays nothing, and change the game, or the line, or both."],
];
// --aim practice: every lens looks for a skill, and an idea must make a strong player earn a fifth more over a beginner.
export const SKILLS = [
  LENSES[1],
  ["the plan that pays", "Sections 3, 5 and 11: let what is set up now pay several moves later, so that somebody who thinks ahead earns much more than somebody who takes what lies there. Draw the plan's reward before it comes."],
  ["the risk worth taking", "Sections 6, 10 and 26: offer a harder way that pays far more and costs something real when it fails, so that a good player takes it and a careless one loses by it."],
  ["what careless play lives on", "Sections 5, 9 and 18: find what the game gives to somebody who does not think, and take it away or let it cost something, without making a beginner's match shorter."],
];
// --aim careful: the best way to play without looking must lose a quarter of what it earns beside an ordinary player.
export const CARELESS = [
  SKILLS[3],
  ["the habit itself", "Sections 5, 6 and 9: the facts below name the best habit that never looks, and tricks in the code shows it. Say to yourself why it earns so much, then change the one rule it lives on, so that looking is worth more. An ordinary player and somebody new must not lose."],
  LENSES[0],
  ["the wrong moment", "Sections 3, 5 and 18: let there be moments, clearly shown, in which the usual act is a mistake, and a better answer that is as easy to do. A thumb that repeats itself walks into them."],
];
export const lifts = (now, was, aim = "newcomer") => aim === "practice" ? was.lead == null ? now.pays >= was.pays * 1.2 : now.lead >= was.lead + .5 : aim === "careful" ? now.habit.share <= was.habit.share * .75 : now.score.newcomer >= was.score.newcomer * 1.5;
const missed = (now, aim) => aim === "practice" ? now.lead == null ? "practice pays only " + now.pays + " times" : "a strong player is only " + now.lead + " ahead" : aim === "careful" ? "a habit without looking still earns " + now.habit.share + " of an ordinary player" : "somebody new gets " + now.score.newcomer + ", not half as much again";
export const brief = (source, facts, lens, tried, book, cause = "", unit = "") => `You improve a small phone game for one thumb. Its complete code is below, after the handbook it is judged by.

Look through this lens: ${lens[0]}. ${lens[1]}

What simulated players show about the game as it is: ${JSON.stringify(facts)}. (habit.share: what the best habit that never looks earns, compared with an ordinary player. pays: a strong player's score over a beginner's. score.newcomer: somebody clumsy who does only what the one line of instructions says. A newcomer who earns less than the habit is a fault.${unit ? " Every score here is counted in " + unit + ", not in points, and lead says how many more a strong player fills than a beginner. Leave the goals, their price and the number of fields as they are." : ""})
${cause ? "Seen in their matches: " + cause + " Your ideas should answer this cause, and still ask something of a good player: judges turn down plain help.\n" : ""}${tried.length ? "Already tried, and why each fell:\n" + tried.map(t => "- " + t).join("\n") + "\n" : ""}
Propose 3 different changes. Each is ONE idea that a player would notice within a minute and could tell a friend in one sentence. It keeps what the game is, adds no menu, currency, level or number to read, and adds no rule that changes no decision. Prefer to change or remove a rule over adding one. If something new can happen, draw it, so that it is seen before it matters, and give it an answer in sound and picture through s.emit with an event that fx already knows, or one you add to fx. If the one line of instructions no longer fits, change it. If the simulated player in bot() would play the changed game foolishly, teach it the new thing too, in the way an ordinary person would do it: with its present error and hesitation kept.
Rules of the code: the same seed and finger must give the same match, so chance comes only from s.r (s.r(), s.r.int(n), s.r.in(a, b), s.r.pick(list)), time only from dt and s.t, and everything that lasts is kept on s as plain data. Leave id and edition alone.

Answer with JSON only: [{"name": "two to four words", "idea": "one sentence for a player", "why": "which decision or skill it creates, and the lazy way to play it that you ruled out", "edit": [["exact text now in the code, long enough to occur once", "text to put there"], ...]}, ...]. Copy the exact text character by character, and keep every edit small.

=== HANDBOOK ===
${book}
=== CODE ===
${source}`;
export function ruled(id, was, now) { for (const part of RULER[id]?.fixed ?? []) if (was.match(part)?.[0] !== now.match(part)?.[0]) throw new Error("It moved the ruler: " + part.source.slice(0, 40)); return now; }
function change(source, edits) { for (const [old, now] of edits) { const n = source.split(old).length - 1; if (n !== 1) throw new Error((n ? n + " places have" : "Nothing has") + " the text: " + old.slice(0, 60)); source = source.replace(old, () => now); } return source; }
const think = (text, model) => new Promise((done, fail) => { const p = spawn("claude", ["-p", "--model", model, "--tools", "", "--no-session-persistence", "--setting-sources", "", "--system-prompt", "You are a game designer who writes exact, small code changes. You answer with JSON only."], { cwd: tmpdir() }); let out = "", err = ""; p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d); p.on("close", code => { try { if (code) throw new Error(err || out); done(JSON.parse(out.match(/\[[\s\S]*\]/)[0])); } catch (e) { fail(new Error(String(e.message).slice(0, 200))); } }); p.stdin.end(text); });

if (!isMainThread && workerData === "evolve") parentPort.on("message", async job => { try { parentPort.postMessage(await match(job)); } catch (e) { parentPort.postMessage({ error: e.message }); } });
else if (isMainThread && process.argv[1] === FILE && process.argv[2] === "--sim") { const [, , , id, from, ...files] = process.argv; let was = null; for (const f of files) { const now = await played(f, id, +from); console.log(f.split("/").at(-1).padEnd(18), JSON.stringify(now), was && !now.broken ? fell(now, was).join("; ") : ""); was ??= now; } }
else if (isMainThread && process.argv[1] === FILE) {
  const args = process.argv.slice(2), take = (name, other) => { const i = args.indexOf("--" + name); return i < 0 ? other : args.splice(i, 2)[1]; }, aim = take("aim"), cause = take("cause", ""), lenses = { newcomer: FIRST, practice: SKILLS, careful: CARELESS }[aim] ?? LENSES, rounds = +take("rounds", 1), per = Math.max(1, Math.round(+take("tries", 12) / LENSES.length)), model = take("model", "claude-sonnet-5-6"), ideas = take("ideas", "claude-opus-5-6"), book = readFileSync(take("handbook"), "utf8"), box = take("keep", join(homedir(), ".tmp", "evolve-" + Date.now())), [id] = args;
  if (aim && lenses === LENSES) throw new Error("No such aim: " + aim);
  mkdirSync(join(box, "games"), { recursive: true }); cpSync(join(ROOT, "kit"), join(box, "kit"), { recursive: true }); const said = [], put = (name, text) => { const f = join(box, "games", name + ".mjs"); writeFileSync(f, text); return f; }, log = t => { said.push(t); appendFileSync(join(box, "tries.jsonl"), JSON.stringify(t) + "\n"); console.log((t.end + "             ").slice(0, 9) + t.name.padEnd(26) + (t.total == null ? "" : String(t.total).padStart(4) + "  ") + (t.why ?? "")); };
  const first = readFileSync(join(ROOT, "games", id + ".mjs"), "utf8"); let source = first, n = 0, height = 0;
  // Judges who miss planted faults in this game are not asked about it.
  const proof = FAULTS[id] && trust(await several(Object.entries(FAULTS[id]), 4, async ([name, f]) => ({ name, hurts: f.hurts, ...score((await judge(source, planted(source, f), { model })).map(q => q.lean)) }))), trusted = proof ? Object.keys(RUBRIC).filter(k => proof[k].trusted) : Object.keys(RUBRIC); console.log("judged by: " + trusted.join(", ") + (proof ? "" : " (not proved for this game)"));
  for (let round = 1; round <= rounds; round++) {
    const was = await played(put("now-" + round, source), id, PRACTICE); console.log("\nround " + round + ", as it is: " + JSON.stringify(was)); if (was.broken) break;
    const asked = (await several(lenses, 4, async lens => { const twice = async text => { try { return await think(text, ideas); } catch { return think(text, ideas); } }; try { return (await twice(brief(source, was, lens, said.filter(t => t.end !== "kept").map(t => t.name + " (" + t.idea + "): " + (t.why ?? t.end)), book, cause, RULER[id]?.of))).slice(0, per); } catch (e) { console.log("no ideas: " + e.message); return []; } })).flat();
    const alive = (await several(asked, 1, async t => { t.id = ++n; t.round = round; try { t.source = ruled(id, source, change(source, t.edit)); } catch (e) { log({ ...t, edit: undefined, end: "broken", why: e.message }); return null; } t.file = put(id + "-" + t.id, t.source); t.facts = await played(t.file, id, PRACTICE, was); const why = t.facts.broken ? [t.facts.broken] : fell({ pays: Infinity, ...t.facts }, was); if (aim && !t.facts.broken && !(aim === "practice" && why.length) && !lifts(t.facts, was, aim)) why.push(missed(t.facts, aim)); if (why.length) { log({ round, id: t.id, name: t.name, idea: t.idea, facts: t.facts, end: "fell", why: why.join("; ") }); return null; } return t; })).filter(Boolean);
    await several(alive, 3, async t => { const all = await judge(source, t.source, { judges: 4, model }), r = score(all.map(q => q.lean), trusted); Object.assign(t, { total: r.total, by: r.by, tricks: all.map(q => q.said.trick[q.turned ? "A" : "B"]) }); log({ round, id: t.id, name: t.name, idea: t.idea, facts: t.facts, total: r.total, by: r.by, tricks: t.tricks, end: r.total >= 12 && r.by.again > .1 ? "liked" : "worse" }); });
    // The game as it is, on the matches nobody has seen: once for all the ideas of this round. Without it nothing can be compared.
    let base = null; const held = async () => { for (let n = 0; n < 2 && !base; n++) { const f = await played(join(box, "games", "now-" + round + ".mjs"), id, HELD); if (f.broken) console.log("the game itself did not play: " + f.broken); else base = f; } if (!base) throw new Error("The game itself could not be played on fresh matches"); return base; };
    let won = null; for (const t of alive.filter(t => t.total >= 12 && t.by.again > .1).sort((a, b) => b.total - a.total).slice(0, 3)) { // again, before stronger judges and on matches nobody has seen
      const [again, facts] = [score((await judge(source, t.source, { judges: 4, model: ideas })).map(q => q.lean), trusted), await played(t.file, id, HELD)]; await held(); const why = facts.broken ? [facts.broken] : fell(facts, base); if (aim && !facts.broken && !lifts(facts, base, aim)) why.push("on fresh matches " + missed(facts, aim)); if (again.total < 8 || again.by.again <= .1) why.push("fresh judges gave it only " + again.total);
      const total = round === 1 || why.length ? again.total : score((await judge(first, t.source, { judges: 4, model: ideas })).map(q => q.lean), trusted).total; if (!why.length && !climbs(total, height)) why.push("against the first game it stands at " + total + ", and " + height + " was reached without it");
      log({ round, id: t.id, name: t.name, idea: t.idea, facts, total: again.total, height: total, by: again.by, end: why.length ? "lost" : "kept", why: why.join("; ") || t.idea }); if (!why.length) { won = t; height = total; break; }
    }
    if (!won) { console.log("nothing was better"); continue; } source = won.source;
  }
  console.log("\nthe best: " + put(id + "-best", source));
}
