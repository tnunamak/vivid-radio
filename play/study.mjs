// Plays one recorded match again and writes down what can be known about it. Everything here
// was in the match. What it may have felt like is said in story.mjs, and said as a guess.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { bar, FRAMES } from "./kit/tape.mjs";
import { follow } from "./river-told.mjs";
import { rulesFor } from "./rules.mjs";

// In these the hearts are tries, spent on purpose. Elsewhere one is lost to a mistake.
const TRIES = new Set(["lead", "root"]);
const HZ = 120, WORD = { d: "down", u: "up", m: "move", c: "cancel", w: "wake" }, round = (v, n = 10) => Math.round(v * n) / n;
export const at = tick => round(tick / HZ);

export async function study(run, { deep = true } = {}) {
  const tape = run.tape, called = await import("./games/" + run.game + ".mjs").then(m => m.default.name, () => run.game); if (!tape.log) return { sure: "lost", name: called, why: "Its finger was not kept." };
  const rules = await rulesFor(tape, { name: run.rules, at: run.when ?? Infinity }); if (!rules) return { sure: "lost", name: called, why: "Its rules could not be found." };
  if (rules.game.next) return byScore(run, rules);
  const { game } = rules, { mark, openSession } = await import(pathToFileURL(join(rules.dir, "kit/session.mjs")).href);
  const from = run.tick ?? 0, q = openSession(game, tape), { log } = tape, out = { sure: rules.sure, whole: tape.whole !== false, commit: rules.commit, dir: rules.dir, name: game.name, how: game.how, tip: game.tip, calm: !!game.calm, waits: !!game.ladder, seconds: at(tape.ticks), losses: [], choices: [], gaps: [], idle: [], taps: 0, marks: [], heard: {} };
  let i = 0, up = null, asked = null, hearts = q.s.hearts, score = q.s.score, low = null, plain = 0, top = 0, began = null; const downs = [], saves = [];
  const feed = () => { const now = []; for (; i < log.length && log[i][0] <= q.s.tick; i++) { const [t, letter, x, y] = log[i]; now.push(letter); if (letter === "d") { downs.push({ i, t, kept: tape.ticks - t < HZ * 900 ? q.save() : null }); } q.send(WORD[letter], x, y); } return now; };
  while (q.s.tick < tape.ticks) {
    if (q.s.tick % 60 === 0) { saves.push([q.s.tick, q.save()]); if (saves.length > 40) saves.shift(); }
    const did = feed(), { tick } = q.s, was = q.s.ask;
    if (did.includes("d")) { if (began == null && tick >= from) out.touched = at(began = tick); if (up != null && tick - up > HZ * 3 && !q.s.over) out.gaps.push({ at: at(up), long: at(tick - up), asked: !!asked }); up = null; }
    else if (did.includes("u") || did.includes("c")) up = tick;
    const heard = q.tick(); for (const e of heard) out.heard[e.kind] = (out.heard[e.kind] ?? 0) + 1;
    if (q.s.ask && !was) asked = { tick, title: q.s.ask.title, of: [...q.s.ask.cards, ...q.s.ask.extra].map(c => ({ id: c.id, name: c.name })) };
    const picked = heard.find(e => e.kind === "chosen"); if (picked && asked) { out.choices.push({ at: at(asked.tick), took: at(tick - asked.tick), title: asked.title, chose: asked.of.find(c => c.id === picked.id)?.name ?? picked.id, over: asked.of.filter(c => c.id !== picked.id).map(c => c.name) }); asked = null; }
    if (q.s.hearts < hearts) out.losses.push({ at: at(tick), left: q.s.hearts, spent: TRIES.has(run.game) || q.s.score > score, by: heard.map(e => e.kind).filter(k => !["end", "note"].includes(k)).at(-1) ?? null });
    if (q.s.hearts > hearts) out.healed = (out.healed ?? 0) + 1; hearts = q.s.hearts;
    if (q.s.score > score && !q.s.over) { if (out.scored == null && tick >= from) out.scored = at(tick); const gain = q.s.score - score; if (gain > top) { top = gain; out.best = { at: at(tick), gain: Math.round(gain) }; } plain = tick; } score = q.s.score;
    // The page turns the bar red below a quarter, in games that are not calm.
    if (!game.calm && q.s.meter != null && q.s.meter < .25) low ??= tick; else if (!q.s.over) low = null;
    if (q.s.over && out.over == null) out.over = tick;
  }
  const { s } = q; Object.assign(out, { score: Math.round(s.score), why: s.why || null, won: !!s.won, hearts: s.hearts, most: s.most, stage: s.stage ?? (s.depth != null ? s.depth + 1 : undefined), goal: s.goal, got: s.got, note: s.note || "", red: low == null ? 0 : at((out.over ?? s.tick) - low), dry: at((out.over ?? s.tick) - plain), ask: !!s.ask, sinceLoss: out.losses.length ? round(at(out.over ?? s.tick) - out.losses.at(-1).at) : null });
  if (up != null && !s.over && s.tick - up > HZ * 3) out.gaps.push({ at: at(up), long: at(s.tick - up), last: true, asked: !!asked });
  out.taps = downs.length; out.gaps.sort((a, b) => b.long - a.long);
  // Which touches changed nothing at all? Each is taken away and the same moment played again.
  const session = openSession(game, tape);
  const after = (kept, first, last, with_, until) => { session.load(kept); for (let k = first; session.s.tick < until && !session.s.over;) { for (; k < log.length && log[k][0] <= session.s.tick; k++) if (with_ || k >= last) session.send(WORD[log[k][1]], log[k][2], log[k][3]); session.tick(); } return mark(session.s); };
  for (let n = 0; deep && n < downs.length && n < 300; n++) {
    const { i: first, t, kept } = downs[n], last = downs[n + 1]?.i ?? log.length, lift = log.slice(first, last).findLast(e => e[1] === "u" || e[1] === "c"); if (!kept || !lift || lift[0] - t > HZ * 4) continue;
    const until = Math.min(downs[n + 1]?.t ?? Infinity, lift[0] + 40, tape.ticks); if (until - lift[0] < 4) continue;
    if (after(kept, first, last, true, until) === after(kept, first, last, false, until)) out.idle.push({ at: at(t), x: log[first][2], y: log[first][3] });
  }
  // How late could the end still have been put off? A simulated player takes over ever earlier.
  if (deep && out.over != null && !s.won && s.score !== undefined) try {
    const mind = await import(pathToFileURL(join(rules.dir, "kit/mind.mjs")).href), { finger, random, advance } = await import(pathToFileURL(join(rules.dir, "kit/run.mjs")).href), level = mind.levelFor(.7), until = out.over + HZ * 3, limit = performance.now() + 2500;
    if (game.moves) for (const early of [.5, 1, 2, 4, 8]) {
      const spot = saves.findLast(([tick]) => tick <= out.over - early * HZ); if (!spot || performance.now() > limit) break;
      session.load(spot[1]); const { s, input } = session, r = random(7); let next = null; input.queue.length = 0;
      while (s.tick < until && !s.over && !s.ask) { if (s.stop <= 0) { let want = next?.(); if (!want) { next = mind.follow(mind.think(game, s, input, r, level).plan[0], input, { shake: level.shake, r }); want = next(); } finger(input, want); } advance(game, s, input); s.fx.length = 0; }
      out.tried = at(out.over - spot[0]); if (!s.over) { out.avoidable = out.tried; break; }
    }
  } catch { /* A game whose old rules have no such player says nothing about this. */ }
  return out;
}

// One of the newer games, told plainly: the score by time, and the touches.
function byScore(run, { game, replay, sure, commit, dir }) {
  const { tape } = run, { log } = tape, out = { sure, whole: tape.whole !== false, commit, dir, next: true, name: game.name, says: game.says?.(tape.tune ?? {}) || "", seconds: at(tape.ticks), points: [], losses: [], choices: [], gaps: [], idle: [], heard: {}, taps: 0, held: 0 };
  let mine = 0, theirs = 0; const river = run.game === "river" ? follow() : null, { s } = replay(game, tape, s => { river?.see(s.state); if (s.score === mine && s.rival === theirs) return; if (s.score > mine) out.scored ??= at(s.tick); mine = s.score; theirs = s.rival; out.points.push({ at: at(s.tick), mine, theirs }); });
  let since = null; for (const [t, letter] of log) { if (letter === "d") { out.taps++; out.touched ??= at(t); since = t; } else if ((letter === "u" || letter === "c") && since != null) { out.held += t - since; since = null; } }
  return Object.assign(out, { held: at(out.held + (since == null ? 0 : Math.max(0, tape.ticks - since))), score: s.score, rival: s.rival, why: s.why || null, won: s.won, over: s.over ? at(s.tick) : undefined, ...(river && { river: river.end() }) });
}

// How well the phone kept up, from the bars the page counted.
export function smooth(run) {
  const h = run.frames, all = h.reduce((a, b) => a + b, 0), slow = h.slice(bar(FRAMES, 40)).reduce((a, b) => a + b, 0), late = run.late, touches = late.reduce((a, b) => a + b, 0);
  return { frames: all, slow, stalls: run.long.filter(([, ms]) => ms > 100).map(([tick, ms]) => ({ at: at(tick), ms })), touches, late: late.slice(5).reduce((a, b) => a + b, 0), soft: run.soft };
}
