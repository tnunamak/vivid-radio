import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMatch, REEFS, loss, pace, release, warmth, RULES, STEP } from "./public/last-light/rules.mjs";
import { createRival, fillRivals, STYLES } from "./public/last-light/rivals.mjs";
import { GIFTS, ICONS, PAIRS, bend, makes, pairsOf } from "./public/last-light/gifts.mjs";
import { CAST, HABIT, invite } from "./public/last-light/cast.mjs";
import { FEATS, GLOWS, createFeats } from "./public/last-light/feats.mjs";
import { createLesson, words as WORDS, wordsFor } from "./public/last-light/lesson.mjs";
import { cue, learned, patience, createPatience, SLOW, WAITS, ENOUGH, RULEBOOK } from "./public/last-light/teach.mjs";
import { createRecord, cause, advice, ordinal, nextGoal, today, story } from "./public/last-light/record.mjs";
import { PATH, LAST, next, knows } from "./public/last-light/path.mjs";
import { lead } from "./scripts/last-light/pupil.mjs";
import { game } from "./scripts/last-light/thumbs.mjs";
import { play, run } from "./scripts/last-light/arena.mjs";

const matches = await run(12);
const len = Math.hypot;
// Open water with only what a test puts there.
function water(n, stones = 0, rules = {}) {
  const m = createMatch({ seed: 3, players: n, rules: { reef: "open", motes: 0, blooms: 0, stones, corals: n, pearls: [], tides: [[1e9, 1, 1]], ...rules } });
  m.jellies.forEach((j, i) => { j.x = -900 + i * 300; j.y = 900; });
  m.bodies.filter(b => b.kind === "stone").forEach((s, i) => { s.x = -900 + i * 200; s.y = -900; });
  return { m, stones: m.bodies.filter(b => b.kind === "stone"), coral: m.bodies.find(b => b.kind === "coral") };
}
const at = (b, x, y, vx = 0, vy = 0) => Object.assign(b, { x, y, vx, vy });
const hold = (x, y) => ({ x, y, hold: true, burst: false }), open = (x, y) => ({ x, y, hold: false, burst: false });
// Runs until something happens, or gives up.
function until(m, inputs, kind, most = 240) { for (let i = 0; i < most; i++) { const e = m.step(typeof inputs === "function" ? inputs(i) : inputs).find(e => e.kind === kind); if (e) return e; } return null; }
const thrownAt = (m, s, by, x, y, vx, vy) => { at(s, x, y, vx, vy); s.hot = true; s.by = by; s.thrownAt = m.time; s.struck = null; };

test("every match ends with one light, inside the time a listener was told", () => {
  for (const m of matches) {
    assert.ok(m.winner >= 0);
    assert.ok(m.time > 100 && m.time < 190, "lasted " + m.time);
    assert.deepEqual([...m.places].sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
  }
});
test("the same seed and the same hands give the same match", () => {
  const again = play(matches[0].seed, matches[0].cast);
  assert.deepEqual([again.winner, again.time, again.places], [matches[0].winner, matches[0].time, matches[0].places]);
  assert.notDeepEqual(matches[0].places, matches[1].places);
});
test("a match is made of many acts, and no one of them decides it", () => {
  const all = {}, ends = {}; for (const m of matches) { for (const [k, v] of Object.entries(m.hits)) all[k] = (all[k] || 0) + v; for (const [k, v] of Object.entries(m.how)) ends[k] = (ends[k] || 0) + v; }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  for (const k of ["stone", "jelly"]) assert.ok(all[k] / sum(all) > .15 && all[k] / sum(all) < .6, k + " " + all[k] / sum(all));
  assert.ok(Math.max(...Object.values(ends)) / sum(ends) < .6, JSON.stringify(ends));
  for (const m of matches) { for (const on of ["coral", "stone", "jelly", "pod"]) assert.ok(m.grabs[on] > 5, on); assert.ok(m.kinds.catch > 15 && m.kinds.daze > 5); }
});
test("nobody waits long for something to happen, and nobody is hit without a breath", () => {
  const gaps = matches.flatMap(m => m.gaps).sort((a, b) => a - b), first = matches.flatMap(m => m.first.filter(x => x != null)).sort((a, b) => a - b);
  assert.ok(gaps[Math.floor(gaps.length * .9)] < 9, "nine in ten gaps under " + gaps[Math.floor(gaps.length * .9)]);
  assert.ok(first[first.length >> 1] > 4 && first[first.length >> 1] < 16, "first fight at " + first[first.length >> 1]);
  const hits = matches.reduce((s, m) => s + m.kinds.hit, 0), lived = matches.reduce((s, m) => s + m.lived.reduce((a, b) => a + b, 0), 0) / 60;
  const grazes = matches.reduce((s, m) => s + (m.kinds.graze || 0), 0); assert.ok(hits / lived < 9, hits / lived + " hits a minute"); assert.ok(grazes / lived < 3, grazes / lived + " grazes a minute");
});

test("a match is won by a hit, not by waiting for the dark", () => {
  const last = matches.map(m => m.ends.at(-1)); assert.ok(last.filter(h => h !== "dark").length >= matches.length * .6, last.join());
  const dark = matches.reduce((s, m) => s + (m.how.dark || 0), 0) / matches.length; assert.ok(dark < 4, dark + " lost to the dark in a match");
});
test("every sea has its own shape, with room to swim and the same start for all", () => {
  const spread = {};
  for (const { id } of REEFS) for (const seed of [1, 2, 3]) {
    const m = createMatch({ seed, rules: { reef: id } }), corals = m.bodies.filter(b => b.kind === "coral"); assert.equal(m.reef, id);
    assert.ok(corals.length > 80 && corals.length < 160, id + " " + corals.length);
    for (const j of m.jellies) { assert.ok(corals.every(c => len(c.x - j.x, c.y - j.y) > c.r + j.r + 20), id + " starts inside a coral"); assert.ok(m.bodies.some(b => b.kind === "pod" && len(b.x - j.x, b.y - j.y) < 420)); }
    // How far apart neighbours sit tells one shape from another.
    (spread[id] ||= []).push(corals.map(c => Math.min(...corals.filter(o => o !== c).map(o => len(o.x - c.x, o.y - c.y)))).sort((a, b) => a - b)[corals.length >> 1]);
  }
  const seen = new Set(Array.from({ length: 60 }, (_, i) => createMatch({ seed: 1000 + i * 77 }).reef)); assert.equal(seen.size, REEFS.length, "every shape turns up");
});
test("each press has one meaning: the hand catches and the dash dashes, however quick", () => {
  const quick = (near, input) => {
    const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(m.jellies[1], 900, 0); const seen = [];
    if (near) thrownAt(m, s, 1, 170, 0, -700, 0);
    for (let i = 0; i < 12; i++) for (const e of m.step([{ x: 300, y: 0, hold: input === "hold" && i < 3, burst: input === "burst" && i === 0 }])) if (["catch", "burst", "hit"].includes(e.kind)) seen.push(e.kind);
    return { seen, a, s };
  };
  const caught = quick(true, "hold"); assert.deepEqual(caught.seen, ["catch"]); assert.equal(caught.a.light, 60); assert.ok(caught.s.hot && caught.s.vx > 500, "and it is already on its way back");
  assert.deepEqual(quick(false, "hold").seen, [], "a press at nothing costs nothing"); assert.deepEqual(quick(false, "burst").seen, ["burst"]);
});
test("once one light is left, nothing can put it out", () => {
  const { m, stones: [s] } = water(3, 1), [a, b, c] = m.jellies; at(a, 0, 0); at(b, 120, 0); at(c, 5000, 0); a.light = 6; b.light = 3; c.light = .01;
  // The thrower goes dark first. Its stone meets the last two with lightning in it.
  const still = [open(0, 0), open(0, 0), open(0, 0)]; assert.ok(until(m, still, "out")); assert.equal(m.alive, 2);
  thrownAt(m, s, 2, -70, 0, 900, 0); s.arcs = 420; s.jumps = 2; s.kin = {};
  const seen = []; for (let i = 0; i < 60; i++) for (const e of m.step(still)) seen.push(e.kind);
  assert.deepEqual(seen.filter(k => k === "out" || k === "win"), ["out", "win"]); assert.equal(m.winner.out, false); assert.equal(m.alive, 1);
});
test("your own throw never feeds you", () => {
  for (const by of [0, 1]) { const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(m.jellies[1], 900, 0); a.gifts = ["mirror", "return"]; a.k = bend(a.gifts); a.light = 40; thrownAt(m, s, by, 150, 0, -700, 0); s.back = by ? 0 : 1; assert.ok(until(m, [hold(300, 0)], "catch", 30)); assert.equal(a.light > 40, by === 1); }
});
test("two gifts can make a third thing, and the bloom says which", () => {
  for (const [id, p] of Object.entries(PAIRS)) {
    assert.equal(p.of.length, 2); assert.ok(p.of.every(g => GIFTS[g]), id); assert.deepEqual(pairsOf(p.of), [id]); assert.equal(makes(p.of[0], [p.of[1]]), id); assert.equal(makes(p.of[1], [p.of[0]]), id);
    const alone = Object.assign({}, bend([p.of[0]]), bend([p.of[1]])), both = bend(p.of); assert.ok(Object.keys(p.k).every(k => both[k] === p.k[k] && alone[k] !== both[k]), id + " adds something neither gift has");
    assert.ok(p.name.length < 12 && p.does.length < 52);
  }
  for (const g of Object.keys(GIFTS)) assert.ok(Object.values(PAIRS).some(p => p.of.includes(g)), g + " pairs with something");
});
test("a damaged record is mended, not trusted", () => {
  const r = createRecord({ getItem: () => JSON.stringify({ level: .4, best: "3", matches: -2, day: {}, versus: { Wick: "x", Koi: [1, 2] }, pairs: ["storm", "nope", { toString: null, valueOf: null }], tips: { dark: null }, glow: 1.5, sound: "loud" }), setItem() {} });
  const now = r.read(); assert.deepEqual([now.best, now.matches, now.glow, now.sound, now.pairs, now.versus], [0, 0, 0, "full", ["storm"], { Koi: [1, 2] }]); assert.equal(r.daily({ id: "x" }, { place: 4, outs: 0 }).tries, 1); assert.equal(r.tip("dark"), true);
});
test("today’s sea is one sea for everyone, and best counts", () => {
  const a = today(new Date(2026, 11, 23, 1)), b = today(new Date(2026, 11, 23, 23)), c = today(new Date(2026, 11, 24)); assert.deepEqual(a, b); assert.notEqual(a.seed, c.seed);
  const r = createRecord(null), first = r.daily(a, { place: 9, outs: 1 }), worse = r.daily(a, { place: 12, outs: 5 }), better = r.daily(a, { place: 9, outs: 2 });
  assert.deepEqual([first.tries, worse.tries, better.tries], [1, 2, 3]); assert.deepEqual([worse.best, better.best], [false, true]); assert.equal(r.daily(c, { place: 20, outs: 0 }).tries, 1);
  assert.match(story(a, { place: 1, of: 24, outs: 3, rally: 2 }, { tries: 2 }), /December 23[^]*The last one lit · 3 put out · rally of 2 · try 2/);
});

test("holding heats things up in stages, and the longer the harder", () => {
  assert.deepEqual([0, .5, 1, 2].map(t => warmth(t, RULES)), [0, 1, 2, 3]);
  let last = 0; for (let t = 0; t < 2.5; t += .05) { const s = pace(t, RULES.stone, RULES); assert.ok(s >= last); last = s; }
  assert.ok(loss(RULES.stone[3], RULES) > loss(RULES.stone[1], RULES) * 1.5);
  assert.equal(warmth(9, RULES, bend(["quick"]).most), 2, "quick hands never reach white");
});
test("letting go sends it where you point, and only what glows hurts", () => {
  for (const [wait, hurts] of [[8, false], [75, true]]) {
    const { m, stones: [s] } = water(2, 1), [a, b] = m.jellies; at(a, 0, 0); at(s, 70, 0); at(b, 0, 330);
    const e = until(m, i => [i < wait ? hold(i < 5 ? 70 : 0, i < 5 ? 0 : 330) : open(0, 330)], "hit", 200);
    assert.equal(!!e, hurts, "held " + wait + " steps"); if (e) { assert.equal(e.by, 0); assert.ok(a.light > 60, "whoever lands it drinks a share"); }
  }
});
test("letting go as the whirl points the way is clean and faster", () => {
  const speeds = {};
  for (let wait = 70; wait < 130; wait += 2) {
    const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(s, 70, 0);
    const e = until(m, i => [i < wait ? hold(i < 5 ? 70 : 0, i < 5 ? 0 : -330) : open(0, -330)], "release"); speeds[e.how] = Math.max(speeds[e.how] || 0, e.speed);
  }
  assert.ok(speeds.clean > speeds.fair && speeds.fair > speeds.clumsy, JSON.stringify(speeds));
});
test("a press just before impact catches it, unhurt, and sends it back faster", () => {
  const fly = (press, holding = false) => {
    const { m, stones: [s, t] } = water(2, 2), [a, b] = m.jellies; at(a, 0, 0); at(b, 700, 0); at(t, -60, 0);
    if (holding) for (let i = 0; i < 10; i++) m.step([hold(-60, 0)]);
    thrownAt(m, s, 1, 420, 0, -700, 0); const seen = [];
    for (let i = 0; i < 70; i++) { const eta = (len(s.x - a.x, s.y - a.y) - s.r - a.r) / 700; for (const e of m.step([eta < press || a.line ? hold(300, 0) : open(300, 0)])) if (e.kind === "catch" || e.kind === "hit") seen.push(e); }
    return { seen: seen.map(e => e.kind), a, s, m, e: seen[0] };
  };
  const good = fly(.2); assert.deepEqual(good.seen, ["catch"]); assert.equal(good.a.light, 60); assert.ok(good.e.speed > 560);
  assert.equal(fly(.08).e.sharp, true); assert.deepEqual(fly(-1).seen, ["hit"], "no press, no catch");
  assert.deepEqual(fly(.2, true).seen.slice(0, 1), ["hit"], "full hands cannot catch");
  // Sent back, it can be caught again, and each time it gains.
  const { m, a, s } = good; let e; for (let i = 0; i < 20; i++) m.step([hold(700, 0)]); assert.equal(s.holder, a);
  const b = m.jellies[1]; at(b, 420, 0); e = until(m, () => [open(420, 0), m.incoming(b, .2) || b.line ? hold(-1, 0) : open(-1, 0)], "catch"); assert.equal(e.slot, 1); assert.equal(e.rally, 2);
});
test("a press with nothing there leaves you open for a moment", () => {
  const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(m.jellies[1], 900, 0);
  assert.ok(m.step([hold(300, 0)]).some(e => e.kind === "miss")); m.step([open(300, 0)]);
  thrownAt(m, s, 1, 150, 0, -700, 0); assert.ok(until(m, i => [i % 2 ? hold(300, 0) : open(300, 0)], "hit", 40));
});
test("a dash takes no light. It knocks a rival loose, and then you can take hold of them", () => {
  const { m, stones: [s] } = water(2, 1), [a, b] = m.jellies; at(a, 0, 0); at(b, 130, 0); at(s, 430, 0);
  m.step([hold(130, 0), hold(300, 0)]); assert.equal(a.line, null, "a rival who is awake cannot be held"); assert.equal(b.line, s);
  const e = until(m, i => [{ ...open(130, 0), burst: i === 0 }, hold(300, 0)], "daze", 30);
  assert.equal(e.slot, 1); assert.equal(e.lost, "stone"); assert.equal(b.light, 60); assert.equal(b.line, null);
  m.step([open(b.x - a.x, b.y - a.y)]); m.step([hold(b.x - a.x, b.y - a.y)]); assert.equal(a.line, b);
  // Held, a dash slips the line, and nobody can be held twice in a row.
  assert.ok(until(m, i => [hold(100, 0), { ...open(100, 0), burst: i > 24 }], "burst", 60).slipped); assert.equal(a.line, null);
  m.step([open(b.x - a.x, b.y - a.y)]); m.step([hold(b.x - a.x, b.y - a.y)]); assert.notEqual(a.line, b);
});
test("a rival thrown into coral is hurt. Flying into it yourself only bounces", () => {
  const { m, coral } = water(2), [a, b] = m.jellies; 
  for (const by of [0, 1]) { at(b, coral.x - 200, coral.y, 800, 0); Object.assign(b, { hot: true, by, thrownAt: m.time, struck: null, guardUntil: 0, light: 60 }); const e = until(m, [], "hit", 40); assert.equal(!!e, by === 0); if (e) assert.equal(e.by, 0); at(a, 900, 900); }
});
test("swinging on a coral keeps the speed you bring, and carries you round it", () => {
  const { m, coral } = water(2), [a] = m.jellies; at(a, coral.x - 140, coral.y, 0, 500);
  m.step([hold(140, 0)]); const angle = () => Math.atan2(a.y - coral.y, a.x - coral.x); let turned = 0, last = angle();
  for (let i = 0; i < 60; i++) { m.step([hold(140, 0)]); const n = angle(); turned += Math.atan2(Math.sin(n - last), Math.cos(n - last)); last = n; const d = len(a.x - coral.x, a.y - coral.y); assert.ok(d > coral.r + 20 && d < 260, "at " + d); assert.ok(len(a.vx, a.vy) > 400); }
  assert.ok(Math.abs(turned) > 3, "went round " + turned);
});
test("nothing can be held for ever", () => {
  const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(s, 70, 0);
  assert.ok(until(m, [hold(70, 0)], "tired", 60 * 5)); assert.equal(a.line, null); assert.ok(m.time < RULES.tired + .2);
});
test("take one gift of three and the others close", () => {
  const m = createMatch({ seed: 9, players: 2, rules: { motes: 0, pearls: [], tides: [[1e9, 1, 1]] } }), [a] = m.jellies, pods = m.bodies.filter(b => b.kind === "pod" && b.bloom === 0);
  assert.equal(new Set(pods.map(p => p.gift)).size, 3); for (let i = 0; i < 40; i++) m.step([]);
  at(a, pods[1].x, pods[1].y); m.step([]); assert.deepEqual(a.gifts, [pods[1].gift]); assert.ok(pods.every(p => p.gone));
});
test("each gift changes how you play, and says so", () => {
  for (const [id, g] of Object.entries(GIFTS)) { assert.ok(g.name && g.does && g.when && ICONS[id], id); assert.notDeepEqual(bend([id]), bend([]), id); }
  assert.ok(new Set(Object.values(GIFTS).map(g => g.when)).size >= 7);
});
test("the dark puts out a jelly that stays in it, and says so", () => {
  const m = createMatch({ seed: 5, players: 3 });
  let out; for (let i = 0; i < 60 * 40 && !out; i++) { m.jellies[0].x = 6000; out = m.step([]).find(e => e.kind === "out"); }
  assert.equal(out.how, "dark"); assert.equal(out.place, 3);
});
test("skill decides more than chance, and a beginner still gets to play", () => {
  let good = 0, poor = 0, n = 0, lived = 0;
  for (const m of matches) m.cast.forEach((c, i) => { if (c.skill > .75) good += m.places[i]; if (c.skill < .25) { poor += m.places[i]; n++; } });
  for (let s = 0; s < 4; s++) {
    const m = createMatch({ seed: 80 + s }), rivals = fillRivals(m, { seed: s, human: 0, level: .12, spread: .2 }), me = createRival(m, 0, { style: "grazer", skill: .05, seed: s });
    while (!m.jellies[0].out && !m.winner) m.step(rivals.map((r, i) => i ? r.think() : me.think()));
    lived += m.jellies[0].outAt ?? m.time;
  }
  assert.ok(good + n * 2 < poor, "good " + good / n + ", poor " + poor / n);
  assert.ok(lived / 4 > 35, "a first match lasted " + lived / 4 + " s");
});
test("a crowd never goes for one player at once", () => {
  const m = createMatch({ seed: 12 }), rivals = fillRivals(m, { seed: 4, human: 0, level: .6 }); let most = 0;
  for (let i = 0; i < 60 * 40; i++) { m.jellies[0].light = 100; m.step(rivals.map(r => r?.think())); if (m.alive > 3) most = Math.max(most, rivals.filter((r, s) => s && !m.jellies[s].out && r.foe?.slot === 0).length); }
  assert.ok(most <= 3, most + " at once");
});

test("beginners who only do what the lesson says finish it, soon", () => {
  const all = Array.from({ length: 12 }, (_, i) => lead(i + 1)), t = all.map(a => a.time).sort((a, b) => a - b);
  assert.ok(all.every(a => a.done), "all finish"); assert.ok(t[9] < 40, t[9] + " s");
});
test("nobody can lose the lesson, and it speaks to every hand", () => {
  const l = createLesson();
  for (let i = 0; i < 1200; i++) l.watch([...l.match.step(l.others.map(o => o?.think()))], STEP);
  assert.equal(l.match.jellies[0].out, false);
  for (const kind of Object.keys(WORDS)) assert.ok(l.text(kind).length > 10);
});
test("the cast keeps its habits, and brings back whoever beat you", () => {
  assert.equal(new Set(CAST.map(c => c.name)).size, CAST.length); assert.ok(CAST.length > RULES.players);
  for (const c of CAST) assert.ok(STYLES[c.style] && HABIT[c.style], c.name);
  let i = 0; const { guests, rivals } = invite(() => (i = (i * 16807 + 11) % 2147483647) / 2147483647, { players: 24, human: 6, level: .4, spread: .2, grudge: "Wick" });
  assert.equal(guests[6], undefined); assert.equal(guests.filter(Boolean).length, 23); assert.equal(new Set(guests.filter(Boolean).map(g => g.name)).size, 23);
  assert.equal(rivals.length, 4); assert.equal(guests[rivals[0]].name, "Wick");
});
test("a feat is noticed once, when it happens", () => {
  const jellies = [{ slot: 0, outs: 0 }, { slot: 1 }, { slot: 2 }], m = { jellies, alive: 24 }, f = createFeats(m, 0, { rivals: [1, 2], grudge: 1 });
  assert.deepEqual(f.watch([{ kind: "catch", slot: 0, from: 1, rally: 1, sharp: true }]).map(f => f.id), ["catch", "sharp"]);
  assert.deepEqual(f.watch([{ kind: "release", slot: 0, why: "chose", heat: 3, how: "clean", caught: true, on: "stone" }, { kind: "hit", slot: 1, by: 0, with: "stone" }]).map(f => f.id), ["back", "white"]);
  assert.deepEqual(f.watch([{ kind: "catch", slot: 0, from: 1, rally: 1, sharp: true }]), []);
  jellies[1].out = jellies[2].out = true; assert.deepEqual(f.watch([{ kind: "out", slot: 1, by: 0, how: "stone" }]).map(f => f.id), ["even", "four"]);
  assert.equal(createFeats(m, 0, { had: ["catch"] }).watch([{ kind: "catch", slot: 0, from: 1, rally: 1 }]).length, 0);
  assert.equal(GLOWS.at(-1).at, FEATS.length);
});
test("rivals follow how you do, and a broken record never stops play", () => {
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, r = createRecord(storage), first = r.level();
  r.add({ place: 1, of: 24, outs: 2, put: ["Moss"] }); assert.ok(r.level() > first);
  assert.equal(createRecord(storage).read().wins, 1);
  const high = r.level(), c = r.add({ place: 24, of: 24, outs: 0, by: "Moss" }); assert.ok(r.level() < high); assert.deepEqual(c.versus, [1, 1]); assert.equal(createRecord(storage).read().grudge, "Moss");
  r.feat("catch"); assert.equal(r.feat("sharp").name, GLOWS[1].name); assert.equal(r.glows().length, 2);
  // The record from before the whirl still opens, and so does a broken one.
  kept.set("jj.last-light", '{"level":0.4,"best":3,"matches":9,"wins":0,"outs":4,"swum":true}'); assert.equal(createRecord(storage).read().best, 3);
  kept.set("jj.last-light", '{"feats":{"0":1},"versus":null,"glow":99}'); assert.equal(createRecord(storage).glow().name, "Gold");
  kept.set("jj.last-light", "{bad"); assert.equal(createRecord(storage).read().matches, 0);
  const shut = createRecord({ getItem() { throw Error("no"); }, setItem() { throw Error("no"); } }); shut.add({ place: 3, of: 24, outs: 0 }); assert.equal(shut.read().best, 3);
});
test("every ending has a reason and a next goal", () => {
  for (const how of ["dark", "stone", "coral", "jelly", "arc", "burn"]) for (const who of ["", "Wick"]) for (const catches of [0, 2]) { assert.ok(cause({ how, who })); assert.ok(advice({ how, seconds: 60, outs: 0, catches })); }
  assert.deepEqual([1, 2, 3, 11, 12, 21, 24].map(ordinal), ["1st", "2nd", "3rd", "11th", "12th", "21st", "24th"]);
  assert.equal(nextGoal({ best: 9, wins: 0, feats: [] }, { place: 14 }), "Next: reach the last 8.");
  assert.equal(nextGoal({ best: 2, wins: 0, feats: [] }, { place: 5 }), "Next: be the last light.");
  assert.equal(nextGoal({ best: 1, wins: 2, feats: ["catch"] }, { place: 5 }), "Next: catch at the very last moment.");
});
test("the game never reaches for the song", () => {
  for (const f of ["game", "life", "sea", "hands", "sound", "rules", "rivals"]) assert.doesNotMatch(readFileSync("public/last-light/" + f + ".mjs", "utf8"), /<audio|getElementById|querySelector\("audio|jamReplay|\.pause\(\)/, f);
});

// Hands on glass 390 wide, and the sea they play in.
async function glass(t, { coarse = true, lefty = false, dash = null, width = 390 } = {}) {
  const on = {}, win = {}, was = { matchMedia: globalThis.matchMedia, addEventListener: globalThis.addEventListener, document: globalThis.document }, pads = []; globalThis.matchMedia = () => ({ matches: coarse }); globalThis.addEventListener = (n, f) => { win[n] = f; }; globalThis.document = { activeElement: null }; t.after(() => Object.assign(globalThis, was));
  const { createHands, createPresses } = await import("./public/last-light/hands.mjs"), el = { clientWidth: width, addEventListener: (n, f) => { on[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const hands = createHands(el, { place: () => [0, 0], pads: () => pads, dashAt: () => dash, lefty: () => lefty }), presses = createPresses();
  const touch = (n, pointerId, x, y, timeStamp) => on["pointer" + n]({ target: el, preventDefault() {}, pointerType: "touch", pointerId, clientX: x, clientY: y, timeStamp });
  // A real mouse says "down" for its first button, "up" for its last, and "move" for any change between them.
  let held = 0; const mouse = (buttons, x, y, timeStamp) => { const n = buttons && !held ? "down" : held && !buttons ? "up" : "move", first = 31 - Math.clz32((buttons ^ held) & -(buttons ^ held)); held = buttons; on["pointer" + n]({ target: el, preventDefault() {}, pointerType: "mouse", pointerId: 9, button: first < 0 ? -1 : [0, 2, 1][first], buttons, movementX: 30, movementY: 0, clientX: x, clientY: y, timeStamp }); if (n === "up") on.lostpointercapture({ pointerType: "mouse", pointerId: 9, timeStamp }); };
  // One frame of the screen, with as many steps of the sea as fell inside it.
  const frame = (m, steps = 1) => { const raw = hands.read(), all = []; presses.take(raw); for (let i = 0; i < steps; i++) all.push(...m.step([presses.next(raw)])); return all.filter(e => e.slot === 0); };
  return { on, win, el, hands, presses, pads, touch, mouse, frame };
}
test("one side of the glass swims and the other is the hand, always, whichever lands first", async t => {
  const { hands, touch } = await glass(t, { dash: [300, 560, 45] }), read = () => { const { x, y, hold, burst } = hands.read(); return [Math.round(x), Math.round(y), hold, burst]; };
  touch("down", 1, 80, 600, 0); assert.deepEqual(read().slice(2), [false, false], "landing does nothing yet"); assert.ok(len(...read().slice(0, 2)) <= 1.01);
  touch("move", 1, 138, 600, 100); assert.deepEqual(read(), [420, 0, false, false]); touch("move", 1, 80, 660, 200); assert.ok(read()[1] > 380, "and turns at once");
  touch("down", 2, 250, 700, 300); assert.deepEqual(read().slice(2), [true, false]); touch("up", 2, 250, 700, 340); assert.deepEqual(read().slice(2), [false, false], "a quick press never dashes");
  touch("down", 3, 310, 570, 400); assert.deepEqual(read().slice(2), [false, true], "the dash answers as it is touched"); assert.equal(read()[3], false, "once"); touch("up", 3, 310, 570, 450);
  touch("up", 1, 80, 660, 1000); assert.ok(len(...read().slice(0, 2)) <= 1.01, "lifting the thumb coasts, still facing that way"); touch("down", 4, 60, 600, 1100); touch("up", 4, 60, 600, 1150); assert.deepEqual(read().slice(2), [false, false], "setting a thumb down again never dashes");
  touch("down", 5, 300, 690, 9000); assert.equal(read()[2], true, "the hand works alone"); touch("cancel", 5, 300, 690, 9100); assert.equal(read()[2], false);
  const other = await glass(t, { lefty: true }); other.touch("down", 1, 300, 600, 0); other.touch("move", 1, 350, 600, 50); let i = other.hands.read(); assert.deepEqual([i.x > 300, i.hold], [true, false], "sides swap for a left hand"); other.touch("down", 2, 80, 600, 90); assert.equal(other.hands.read().hold, true);
});
test("the hand throws by itself, a slide aims it, and a slide back puts it down", async t => {
  // One rival near on the left, one further off on the right. The thumb swims down all the while.
  const play = async slides => {
    const g = await glass(t), { m, stones: [s] } = water(3, 1), [a, near, far] = m.jellies; at(a, 0, 0); at(near, -260, 0); at(far, 420, 0); at(s, 70, 0);
    g.touch("down", 1, 80, 500, 0); g.touch("move", 1, 80, 560, 10); g.touch("down", 2, 300, 600, 20); let now = 20; const out = [];
    for (let i = 0; i < 40; i++) { now += 16; out.push(...g.frame(m)); at(near, -260 + a.x, a.y); at(far, 420 + a.x, a.y); }
    let p = [300, 600]; for (const [x, y, wait = 120] of slides) { for (let k = 1; k <= 4; k++) { now += 8; g.touch("move", 2, p[0] + (x - p[0]) * k / 4, p[1] + (y - p[1]) * k / 4, now); } p = [x, y]; now += wait; out.push(...g.frame(m)); }
    g.touch("up", 2, ...p, now + 4); for (let i = 0; i < 3; i++) out.push(...g.frame(m, i ? 1 : 0)); // the frame it leaves on holds no step
    return { vx: s.vx, hot: s.hot, swam: a.vy, out: out.filter(e => e.kind === "release") };
  };
  const auto = await play([]); assert.ok(auto.hot && auto.vx < -300, "nobody aimed, so it goes for the nearest"); assert.equal(auto.out[0].auto, true); assert.ok(auto.swam > 80, "while you swim another way");
  const slid = await play([[350, 600]]); assert.ok(slid.hot && slid.vx > 300, "slid right, it goes right"); assert.ok(slid.swam > 80);
  const rolled = await play([[350, 600], [350, 611, 4]]); assert.ok(rolled.vx > 300, "a thumb rolls as it lifts"); const curled = await play([[326, 600], [311, 600, 4]]); assert.ok(curled.hot && curled.vx > 300, "even back towards the middle"); const brushed = await play([[312, 600]]); assert.ok(brushed.vx < -300, "a small slide is no aim"); const slipped = await play([[324, 600, 0]]); assert.ok(slipped.hot);
  const flicked = await play([[345, 600, 0]]); assert.ok(flicked.vx > 300, "a flick is");
  const back = await play([[350, 600], [303, 600]]); assert.equal(back.hot, false, "slid back, it is put down"); assert.equal(back.out[0].why, "down");
});
test("thumbs take the closest stone whichever way it lies, and coral only when swum at", () => {
  const { m, stones: [s], coral } = water(2, 1), [a] = m.jellies, thumb = more => ({ x: 300, y: 0, hold: false, burst: false, auto: true, near: true, ...more }); at(a, 0, 0); at(s, -150, 40); m.replant(coral, 1500, 0); m.step([thumb()]);
  assert.equal(m.target(a), s, "behind you is close enough"); at(s, -900, 0); m.replant(coral, -160, 0); assert.equal(m.target(a), null); m.step([thumb({ x: -300 })]); assert.equal(m.target(a), coral);
  m.R.takes = ["stone"]; assert.equal(m.target(a), null, "and not before you have met it");
});
test("aiming for yourself lands what the sea cannot", () => {
  const lands = auto => { let n = 0; for (let k = 0; k < 16; k++) {
    const { m, stones: [s] } = water(2, 1), [a, b] = m.jellies, side = k % 2 ? 1 : -1; at(a, 0, 0); at(s, 70, 0); at(b, 280, -side * 300); m.bodies.filter(c => c.kind === "coral").forEach((c, i) => m.replant(c, -1500, i * 300));
    for (let i = 0, hit = false; i < 200 && !hit; i++) { const to = Math.atan2(b.y - a.y, b.x - a.x) + ((k * 7 % 11) / 10 - .5) * .3; hit = m.step([{ x: Math.cos(to) * 420, y: Math.sin(to) * 420, sx: 0, sy: 0, hold: i < 50 + k * 3, burst: false, auto, near: true }, open(0, side * 400)]).some(e => e.kind === "hit" && e.by === 0); n += hit; }
  } return n; };
  const sea = lands(true), hand = lands(false); assert.ok(hand >= 6 && hand > sea * 2, "a crossing rival: by hand " + hand + ", by itself " + sea + " of 16");
});
test("the way in adds one thing a match, and a beginner gets better at each", () => {
  const known = []; let at_ = 1; for (const p of PATH) { assert.equal(next(at_), p); assert.ok(!knows(at_ - 1, p.id) && knows(at_, p.id)); known.push(p.id); at_++; } assert.equal(at_, LAST); assert.equal(next(LAST), null); assert.equal(next(0), null); assert.deepEqual(known, ["throw", "dash", "gifts", "fly"]);
  for (const at of [0, 1]) { const g = Array.from({ length: 6 }, (_, i) => game(900 + i, at, { slow: 4, catches: .15 })); assert.ok(g.every(x => x.time < 160 && x.thrown > 4), "short, and full of throws"); assert.ok(g.reduce((a, x) => a + x.place, 0) / 6 < g[0].of * .6, "a slow beginner does well in match " + (at + 1)); }
  // Nobody does what you have not met: not a rival, and not a stray Shift.
  for (const [n, p] of PATH.entries()) { const seen = new Set(); for (const seed of [5, 6, 7]) { const m = createMatch({ seed, players: p.players, rules: p.rules }), rivals = fillRivals(m, { seed, human: 0, level: .6 }); while (!m.winner && m.time < (p.players ? 50 : 14)) for (const e of m.step(rivals.map((r, i) => r?.think() || { ...open(1, 0), burst: true, hold: m.time % .7 < .35 }))) { if (e.kind === "burst") seen.add("dash"); if (e.kind === "grab") seen.add(e.on); if (e.kind === "gift") seen.add("gifts"); } }
    assert.equal(seen.has("dash"), knows(n + 1, "dash"), p.id); assert.equal(seen.has("coral"), knows(n + 1, "fly"), p.id); assert.ok(knows(n + 1, "dash") || !seen.has("jelly"), p.id); assert.ok(knows(n + 1, "gifts") || !seen.has("gifts"), p.id); assert.ok(seen.has("stone")); }
});
test("what the game asks for fits in eight words, for every hand", () => {
  const short = x => assert.ok(x.replace(/W A S D/, "WASD").split(/\s+/).length <= 8, x);
  for (const p of PATH) if (p.tell) short(p.tell);
  for (const m of readFileSync("public/last-light/game.mjs", "utf8").matchAll(/coach\("\w+", "([^"]+)"\)/g)) short(m[1]);
  for (const m of readFileSync("public/last-light/teach.mjs", "utf8").split("// Everything there is to know")[0].matchAll(/text: "([^"]+)"/g)) short(m[1]);
  for (const kind of Object.keys(WORDS)) for (const auto of [true, false]) { const l = createLesson(), me = l.match.jellies[0], stone = l.match.bodies.find(b => b.kind === "stone"), say = () => short(l.text(kind)); me.auto = auto; say(); at(me, me.x, me.y, 300, 0); for (let i = 0; i < 60; i++) l.watch([], STEP); say(); l.watch([...Array(3)].map(() => ({ kind: "eat", slot: 0 })), STEP); say(); me.line = stone; say(); me.wound = 1; say(); l.watch([{ kind: "hit", by: 0, slot: 1 }], STEP); assert.equal(l.step, 1, "a stone still in hand was not thrown"); me.line = null; l.watch([{ kind: "hit", by: 0, slot: 1 }], STEP); me.line = stone; say(); me.caught = 1; say(); me.line = null; say(); assert.equal(l.step, 2); }
  assert.match(wordsFor("touch", true).swim, /right/); assert.match(wordsFor("touch").swim, /left/);
});
test("one neighbour opens on you, and the others wait for it", () => {
  let met = 0; const soon = [];
  for (let s = 0; s < 12; s++) {
    const m = createMatch({ seed: 300 + s }), rivals = fillRivals(m, { seed: s, human: 0, level: .4 }), first = rivals.first; let at = null, other = 0;
    assert.ok(first === 1 || first === m.R.players - 1, "the opener starts beside you");
    while (m.time < 9 && at === null) {
      const before = m.jellies[first].line;
      m.step(rivals.map(r => r?.think()));
      if (before?.kind === "stone" && !m.jellies[first].line && before.hot && before.by === first) at = m.time;
      for (const b of m.bodies) if (b.kind === "jelly" && b.holder && b.slot === 0 && b.holder.slot !== first) other++;
    }
    if (at !== null) { met++; soon.push(at); } assert.equal(other, 0, "nobody else grabs you before the opening throw");
  }
  assert.ok(met >= 10, "an opening throw comes in most seas, " + met + " of 12"); soon.sort((a, b) => a - b); assert.ok(soon[soon.length >> 1] < 7, "and it comes soon");
});

// Every promise on a gift is played out, not read from the table it is written in.
// Splinter once put out its own pieces for a whole release while its numbers looked right.
const PLAYED = (() => {
  const sea = (gifts, players = 3, stones = 1) => { const w = water(players, stones, { young: 1 }), a = w.m.jellies[0]; w.m.bodies.filter(b => b.kind === "coral").forEach((c, i) => at(c, -2400, -2000 + i * 300)); w.m.jellies.forEach((j, i) => at(j, i ? 5000 + i * 900 : 0, 0)); a.gifts = [...gifts]; a.k = bend(gifts); return w; };
  // Whirl a stone and throw it along (x, y). Watch what follows.
  const toss = (gifts, { foes = [[330, 0]], x = foes[0]?.[0] ?? 600, y = foes[0]?.[1] ?? 0, held = 75, after = 90, then = () => null, players = 3 } = {}) => {
    const { m, stones: [s] } = sea(gifts, Math.max(players, foes.length + 1)), [a] = m.jellies, seen = []; at(s, 70, 0); a.assist = 0;
    foes.forEach(([fx, fy], i) => at(m.jellies[i + 1], fx, fy)); let burns = 0, near = 1e9;
    let gone = 0; const to = () => [x - a.x, y - a.y];
    for (let i = 0; i < 400 && (!gone || i < gone + after); i++) {
      if (!gone) at(a, 0, 0);
      if (!gone && i >= held && release(a, m.R).how === "clean") gone = i;
      const e = m.step([gone ? then(m, i - gone, a, s) || (i === gone ? open(...to()) : open(0, 0)) : hold(...(i < 5 ? [70, 0] : to()))]); seen.push(...e.map(v => ({ ...v, at: i })));
      burns = Math.max(burns, m.burns.length); if (gone && i > gone + 30) near = Math.min(near, Math.hypot(s.x - a.x, s.y - a.y));
    }
    return { m, a, s, seen, burns, near, hits: seen.filter(e => e.kind === "hit" && e.by === 0 && !e.graze) };
  };
  // A rival's stone comes straight at you.
  const meet = (gifts, act, { light = 60, steps = 60, speed = 800 } = {}) => {
    const { m, stones: [s] } = sea(gifts, 3), [a] = m.jellies, seen = []; a.light = light; at(s, 330, 0); s.vx = -speed; s.hot = true; s.by = 1; s.heat = 1;
    for (let i = 0; i < steps; i++) seen.push(...m.step([act(m, i, a, s)]).map(v => ({ ...v, at: i }))); return { m, a, s, seen, hits: seen.filter(e => e.kind === "hit" && e.slot === 0) };
  };
  const still = () => open(0, 0), dash = (x, y = 0) => ({ x, y, hold: false, burst: true });
  return { sea, toss, meet, still, dash };
})();
const KEPT = {
  longarm: ({ sea }, g) => { const { m, stones: [s] } = sea(g); at(s, 440, 0); m.step([hold(440, 0)]); return !!m.jellies[0].line; },
  quick: ({ sea }, g) => { const { m, stones: [s] } = sea(g); at(s, 70, 0); for (let i = 0; i < 32; i++) m.step([hold(70, 0)]); return warmth(m.jellies[0].wound, m.R, m.jellies[0].k.most) === 2; },
  splinter: ({ toss }, g) => new Set(toss(g, { foes: [[520, 0], [520, 95], [520, -95]] }).hits.map(h => h.slot)).size >= 2,
  seeker: ({ toss }, g) => toss(g, { foes: [[420, 130]], y: 0 }).hits.length > 0,
  return: ({ toss }, g) => toss(g, { foes: [], after: 130 }).near < 60,
  arc: ({ toss }, g) => new Set(toss(g, { foes: [[330, 0], [420, 260]] }).hits.map(h => h.slot)).size === 2,
  thirst: ({ toss }, g) => { const r = toss(g), h = r.hits[0]; return !!h && r.seen.find(e => e.kind === "steal").light > h.lost * .55; },
  comet: ({ toss }, g) => toss(g, { foes: [] }).burns > 3,
  mirror: ({ meet }, g) => { const r = meet(g, (m, i, a) => (m.incoming(a, .5) ? hold(300, 0) : open(300, 0)), { steps: 60 }); return r.seen.some(e => e.kind === "catch") && r.a.light > 65; },
  ripple: ({ meet, dash }, g) => { const r = meet(g, (m, i) => i === 8 ? dash(0, 300) : open(0, 0), { steps: 30 }); return r.s.by === 0 && r.s.vx > 0; },
  ghost: ({ meet, dash, sea }, g) => { const r = meet(g, (m, i, a) => { const h = m.incoming(a, .16); return h ? dash(300) : open(0, 0); }, { steps: 45 }); const { m } = sea(g), [a, b] = m.jellies; at(b, 80, 0); let stunned = false; for (let i = 0; i < 20; i++) { m.step([i ? open(300, 0) : dash(300)]); stunned ||= b.dazedUntil > m.time; } return !r.hits.length && stunned && a.x > b.x; },
  moon: ({ meet, still }, g) => { const r = meet(g, still); return !r.hits.length && r.seen.some(e => e.kind === "moon"); },
  feather: ({ sea, dash }, g) => { const { m } = sea(g), [a] = m.jellies; m.step([dash(300)]); for (let i = 0; i < 60; i++) m.step([open(300, 0)]); return a.light >= 60; },
  lantern: ({ sea }, g) => { const { m } = sea(g), [a] = m.jellies, was = a.light; m.motes.push({ x: 105, y: 0, vx: 0, vy: 0, light: 5, at: 0, id: 1 }); for (let i = 0; i < 90; i++) m.step([open(0, 0)]); return a.light > was; },
  ember: ({ meet, still }, g) => { const r = meet(g, still, { light: 1 }); return !r.a.out && r.seen.some(e => e.kind === "ember"); },
  storm: ({ toss }, g) => { const r = toss(g, { foes: [[560, 100], [640, 330]], y: 0 }); return r.seen.some(e => e.kind === "arc"); },
  swarm: ({ toss }, g) => new Set(toss(g, { foes: [[480, 0], [540, 190], [540, -190]] }).hits.map(h => h.slot)).size === 3,
  firework: ({ toss }, g) => { const r = toss(g, { foes: [], after: 24 }), ys = r.m.burns.map(b => b.y); return Math.max(...ys) - Math.min(...ys) > 60; },
  juggler: ({ toss }, g) => { const r = toss(g, { foes: [], held: 24, after: 130, then: (m, i, a) => i > 20 && m.incoming(a, .3) ? hold(600, 0) : null }); return r.seen.some(e => e.kind === "catch" && e.speed >= 930); },
  echo: ({ toss }, g) => { const r = toss(g, { foes: [], after: 130, then: (m, i, a) => i > 20 && (m.incoming(a, .3)?.in ?? 0) > .2 ? hold(600, 0) : null }); return r.seen.some(e => e.kind === "catch" && e.sharp); },
  hunter: ({ sea }, g) => { const { m, stones: [s] } = sea(g), [a, b, c] = m.jellies; at(b, 450, 0); at(c, 700, 160); a.assist = 0; at(s, 330, 0); Object.assign(s, { vx: -800, hot: true, by: 1, heat: 1 }); let got = false; const hit = new Set(); for (let i = 0; i < 150; i++) for (const v of m.step([!got && m.incoming(a, .3) ? hold(600, 0) : open(600, 0)])) { if (v.kind === "catch") got = true; if (v.kind === "hit" && v.by === 0) hit.add(v.slot); } return hit.size === 2; },
  chain: ({ toss }, g) => new Set(toss(g, { foes: [[330, 0], [420, 260], [420, 600]] }).hits.map(h => h.slot)).size === 3,
  meteor: ({ sea }, g) => { const { m } = sea(g), [a] = m.jellies, c = m.bodies.find(b => b.kind === "coral") || null; if (!c) return null; at(c, 120, 0); for (let i = 0; i < 90; i++) m.step([i < 70 ? hold(120, 0) : open(0, -600)]); return m.burns.length > 3; },
  whip: ({ sea }, g) => { const { m, stones: [s] } = sea(g); at(s, 90, 0); m.step([hold(90, 0)]); m.step([hold(90, 0)]); return warmth(m.jellies[0].wound, m.R, 3) >= 1; },
  harpoon: ({ sea }, g) => { const { m } = sea(g), [a, b] = m.jellies; at(b, 120, 0); b.dazedUntil = 9; m.step([hold(120, 0)]); for (let i = 0; i < 60 * 2.4; i++) m.step([hold(120, 0)]); return a.line === b; },
  bulwark: ({ meet, still }, g) => meet(g, still).a.light > 60,
  eclipse: ({ meet, still }, g) => meet(g, still).seen.some(e => e.kind === "ripple"),
  vampire: ({ sea, dash }, g) => { const { m } = sea(g), [a, b] = m.jellies; at(b, 80, 0); const was = a.light; for (let i = 0; i < 20; i++) m.step([i ? open(300, 0) : dash(300)]); return b.light < 60 && a.light > was - 4; },
  harvest: ({ toss }, g) => { const r = toss(g, { after: 200, then: (m, i) => i ? open(-300, 0) : null }); return r.a.light > 60 + r.hits[0]?.lost * .8; },
  slip: ({ sea, dash }, g) => { const { m } = sea(g); let n = 0; for (let i = 0; i < 24; i++) n += m.step([i % 2 ? open(300, 0) : dash(300)]).filter(e => e.kind === "burst").length; return n >= 2; },
  phoenix: ({ meet, still }, g) => meet(g, still, { light: 1 }).a.light >= 40,
};
test("every gift and every pair does what its words say, and play without it does not", () => {
  const wrong = [];
  for (const id of [...Object.keys(GIFTS), ...Object.keys(PAIRS)]) {
    const gifts = PAIRS[id]?.of || [id], fewer = PAIRS[id] ? PAIRS[id].of.map(g => [g]) : [[]];
    if (!KEPT[id](PLAYED, gifts)) wrong.push(id + " does not do it"); for (const f of fewer) if (KEPT[id](PLAYED, f)) wrong.push(id + " needs nothing but " + (f[0] || "bare hands"));
  }
  assert.deepEqual(wrong, []);
});

test("holding on takes the first thing in reach, once, and a blink too soon still catches", () => {
  const { m, stones: [s, t] } = water(2, 2), [a] = m.jellies; at(a, 0, 0); at(s, 700, 0); at(t, 700, 60);
  let grabs = 0, i = 0; for (; i < 400 && !a.line; i++) grabs += m.step([hold(700, 0)]).filter(e => e.kind === "grab").length;
  assert.ok(a.line, "swam up to it with the button already down"); for (let k = 0; k < 60 * 6; k++) grabs += m.step([hold(700, 0)]).filter(e => e.kind === "grab").length;
  assert.equal(grabs, 1, "and the hand must open before it closes again");
  for (const [soon, wins] of [[.42, true], [.6, false]]) {
    const w = water(2, 1), [b] = w.m.jellies, r = w.stones[0]; at(b, 0, 0); thrownAt(w.m, r, 1, 520, 0, -800, 0); let pressed = false, got = null;
    for (let k = 0; k < 90; k++) { const h = w.m.incoming(b, 1); pressed ||= !!h && h.in < soon; for (const e of w.m.step([pressed ? hold(0, 0) : open(0, 0)])) if (e.slot === 0 && (e.kind === "catch" || e.kind === "hit")) got ||= e; }
    assert.equal(got?.kind === "catch", wins, "pressed " + soon + " s before"); if (wins) assert.equal(got.sharp, false, "but it is never a perfect one");
  }
});
test("keys and a mouse, or two sticks, swim one way and throw another", async t => {
  const on = {}, win = {}, was = { matchMedia: globalThis.matchMedia, addEventListener: globalThis.addEventListener, document: globalThis.document };
  globalThis.matchMedia = () => ({ matches: false }); globalThis.addEventListener = (n, f) => { win[n] = f; }; globalThis.document = { activeElement: null }; t.after(() => Object.assign(globalThis, was));
  const { createHands } = await import("./public/last-light/hands.mjs"), el = { clientWidth: 1000, addEventListener: (n, f) => { on[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }) }; let pads = [];
  const hands = createHands(el, { place: () => [500, 400], pads: () => pads }), move = (x, y, timeStamp) => on.pointermove({ pointerType: "mouse", clientX: x, clientY: y, movementX: 1, movementY: 0, timeStamp }), key = (code, timeStamp, n = "keydown") => win[n]({ code, timeStamp, preventDefault() {} });
  // Browsers say a mouse has not moved when they first say where it is. It is there all the same.
  on.pointermove({ pointerType: "mouse", clientX: 900, clientY: 400, movementX: 0, movementY: 0, timeStamp: 1 }); assert.equal(hands.read().x, 400);
  move(800, 400, 0); let i = hands.read(); assert.deepEqual([i.x, i.y, i.sx], [300, 0, undefined], "a mouse alone swims where it points");
  key("KeyA", 100); i = hands.read(); assert.deepEqual([hands.kind, i.x, i.sx, i.sy], ["both", 300, -420, 0]);
  for (let k = 0; k < 20; k++) { move(800 + k, 400, 120 + k); assert.equal(hands.read().sx, -420, "a moving mouse never takes the keys away"); }
  key("KeyA", 200, "keyup"); i = hands.read(); assert.deepEqual([i.sx, i.sy], [0, 0], "let go of the keys and you coast");
  move(200, 400, 9000); i = hands.read(); assert.deepEqual([hands.kind, i.sx], ["mouse", undefined], "leave the keys and the mouse swims again");
  pads = [{ connected: true, axes: [-1, 0, 0, 1], buttons: [] }]; i = hands.read(); assert.deepEqual([i.x, i.y, i.sx, i.sy], [0, 420, -420, 0]);
  const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(s, 60, 0); let e;
  for (let k = 0; k < 120 && !e; k++) e = m.step([{ x: k < 5 ? 60 : 0, y: k < 5 ? 0 : -400, sx: -400, sy: 0, hold: k < 70, burst: false }]).find(v => v.kind === "release");
  assert.ok(a.vx < -80 && s.vy < -300, "it swam left and threw up");
});
test("each move is named when it can be made, and no longer once it is known", () => {
  const { m, stones: [s] } = water(3, 1), [a, b] = m.jellies; at(a, 0, 0); at(b, 0, -330); at(s, 70, 0); const said = [], did = {};
  const go = input => { const c = cue(m, a, did); if (c && c.text !== said.at(-1)) said.push(c.text); for (const e of m.step([input])) { const id = learned(e, 0); if (id) did[id] = (did[id] || 0) + 1; } return c; };
  a.aim = [70, 0]; for (let i = 0; i < 200 && !did.throw; i++) { const c = go(hold(i < 40 ? 200 : 0, i < 40 ? 0 : -330)); if (c?.now && c.id === "throw") go(open(0, -330)); }
  assert.deepEqual(said.slice(0, 4), ["Hold to grab", "Keep holding", "Point at a rival", "Let go"]); assert.equal(did.throw, 1);
  at(a, 0, 0); at(b, 900, 900); a.dazedUntil = 0; thrownAt(m, s, 1, 700, 0, -800, 0); said.length = 0; for (let i = 0; i < 60 && !did.catch; i++) { const c = go(open(0, 0)); if (c?.now) go(hold(0, 0)); }
  assert.deepEqual(said, ["Wait", "Press now"]); assert.equal(did.catch, 1, "doing what it says works");
  const known = Object.fromEntries(["grab", "throw", "catch", "fly", "wrestle", "dash"].map(k => [k, ENOUGH])); thrownAt(m, s, 1, 200, 0, -800, 0); a.line = null; assert.equal(cue(m, a, known), null);
  for (const w of Object.values(WORDS)) { const book = RULEBOOK(w); assert.equal(book.length, 9); for (const [, text] of book) assert.ok(text.length < 150 && !text.includes("undefined"), text); }
});
test("no press is ever lost, however quick, on any hand and at any frame rate", async t => {
  const g = await glass(t), { win, touch, frame, presses, hands } = g, key = (n, code, timeStamp) => win[n]({ code, preventDefault() {}, timeStamp });
  // A key down and up between two frames still takes hold.
  { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(r, 70, 0); key("keydown", "ArrowRight", 1); key("keyup", "ArrowRight", 2); frame(m); key("keydown", "Space", 3); key("keyup", "Space", 9); const e = [...frame(m), ...frame(m)].map(e => e.kind); assert.deepEqual(e, ["grab", "release"]); }
  // Let go and pressed again before the sea has moved, or inside one frame: the throw leaves, with its aim, and the next press waits its turn.
  for (const apart of [true, false]) { const { m, stones: [r, q] } = water(3, 2), [a, near, far] = m.jellies; presses.clear(); hands.drop(); at(a, 0, 0); at(near, -260, 0); at(far, 420, 0); at(r, 70, 0); at(q, 0, 160); touch("down", 2, 300, 600, 100); for (let i = 0; i < 50; i++) { frame(m); at(q, a.x, a.y + 160); } assert.equal(a.line, r);
    touch("move", 2, 350, 600, 1000); frame(m); touch("up", 2, 350, 600, 1200); if (apart) frame(m, 0); touch("down", 3, 300, 600, 1240); const e = [...frame(m, 0), ...frame(m, 1), ...frame(m, 1), ...frame(m, 1)].filter(e => ["grab", "release"].includes(e.kind)); assert.deepEqual(e.map(x => x.kind), ["release", "grab"]); assert.ok(r.hot && r.vx > 300, "aimed right"); assert.equal(a.line, q); touch("up", 3, 300, 600, 1900); }
  // Let go with a mouse, or keys, and moved on before the sea has: the throw goes where you pointed when you let go.
  for (const how of ["mouse", "keys"]) { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); hands.drop(); at(a, 0, 0); at(m.jellies[1], 0, 900); at(r, 70, 0);
    if (how === "mouse") { g.mouse(0, 300, 0, 5e5); g.mouse(1, 300, 0, 5e5); } else { key("keydown", "ArrowRight", 6e5); key("keydown", "Space", 6e5); } for (let i = 0; i < 40; i++) frame(m); assert.equal(a.line, r, how);
    if (how === "mouse") { g.mouse(0, 300, 0, 5e5 + 900); frame(m, 0); g.mouse(0, -300, 0, 5e5 + 905); } else { key("keyup", "Space", 6e5 + 900); key("keyup", "ArrowRight", 6e5 + 901); key("keydown", "ArrowLeft", 6e5 + 902); }
    frame(m); assert.ok(r.hot && r.vx > 300, how); key("keyup", "ArrowLeft", 7e5); }
  // Two buttons of one mouse: dash with the right while the left holds, then let go in either order. The throw still leaves.
  for (const order of [[1, 3, 1, 0], [1, 3, 2, 0], [2, 3, 1, 0]]) { const { m, stones: [r] } = water(2, 1), [a] = m.jellies, seen = []; let clock = 1e6; presses.clear(); hands.drop(); at(a, 0, 0); at(m.jellies[1], 0, 900); at(r, 70, 0); g.mouse(0, 300, 0, clock);
    for (const b of order) { g.mouse(b, 300, 0, clock += 900); at(a, 0, 0); if (!a.line && !r.hot) at(r, 70, 0); for (let i = 0; i < 45; i++) seen.push(...frame(m).filter(e => ["grab", "burst", "release"].includes(e.kind)).map(e => e.why || e.kind)); }
    assert.deepEqual([...seen].sort(), ["burst", "chose", "grab"], order + ": " + seen); }
  // A pad in the hand while a key is touched keeps its hold. Pulled out, it lets go, throws nothing, and the next press works.
  { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); hands.drop(); at(a, 0, 0); at(r, 70, 0); g.pads.push({ connected: true, axes: [0, 0], buttons: [{ pressed: true }] }); for (let i = 0; i < 40; i++) frame(m); assert.equal(a.line, r);
    key("keydown", "ArrowRight", 8e5); frame(m); assert.equal(a.line, r); g.pads.length = 0; frame(m); assert.ok(!a.line && !r.hot); key("keyup", "ArrowRight", 8e5 + 9); at(a, 0, 0); at(r, 70, 0); Object.assign(r, { vx: 0, vy: 0 }); for (let i = 0; i < 30; i++) frame(m); at(r, a.x + 60, a.y); key("keydown", "Space", 9e5); assert.ok(frame(m).some(e => e.kind === "grab")); key("keyup", "Space", 9e5 + 9); frame(m); }
  // Held over a pause: still held. A touch taken away before the sea saw it puts it down, and never throws it.
  for (const taken of [true, false]) { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); hands.drop(); at(a, 0, 0); at(r, 70, 0); touch("down", 2, 300, 600, 1e6); for (let i = 0; i < 40; i++) frame(m); assert.equal(a.line, r); presses.take(hands.read()); hands.drop(); presses.rest(true); hands.read(); for (let i = 0; i < 5; i++) frame(m); assert.equal(a.line, r);
    touch("down", 4, 300, 600, 1e6 + 5000); if (taken) touch("cancel", 4, 300, 600, 1e6 + 5005); frame(m); assert.equal(a.line === r, !taken); assert.ok(!r.hot); if (!taken) { touch("up", 4, 300, 600, 1e6 + 5900); frame(m); assert.ok(r.hot); } }
  // A thumb back at the middle still faces somewhere, so a dash has somewhere to go.
  { const { m } = water(2), [a] = m.jellies; presses.clear(); hands.drop(); at(a, 0, 0); touch("down", 1, 80, 600, 0); touch("move", 1, 130, 600, 10); frame(m); touch("move", 1, 80, 600, 20); frame(m); const raw = hands.read(); assert.ok(raw.x > .9); presses.take({ ...raw, burst: true }); assert.ok(m.step([presses.next(raw)]).some(e => e.kind === "burst")); assert.ok(a.vx > 300); }
});
test("a beginner who taps instead of holding is told so", () => {
  const { m, stones: [s] } = water(2, 1), [a] = m.jellies, thumb = hold => ({ x: 0, y: 0, hold, burst: false, auto: true, near: true }); at(a, 0, 0); at(s, 90, 0);
  m.step([thumb(true)]); m.step([thumb(true)]); assert.ok(a.line); m.step([thumb(false)]); assert.ok(!s.hot); assert.equal(cue(m, a).text, "Hold it longer"); assert.notEqual(cue(m, a, { throw: ENOUGH })?.text, "Hold it longer");
  for (let i = 0; i < 100; i++) m.step([thumb(false)]); assert.equal(cue(m, a)?.text, "Hold to grab");
});
test("a small ring never closes on coral, and a crowded sea never stops the match", () => {
  for (let s = 0; s < 60; s++) {
    const m = createMatch({ seed: s, rules: { reef: ["giants", "isles", "rings"][s % 3], tides: RULES.tides.map(([, , r]) => [.05, .05, r]), blooms: 0, motes: 0 } });
    for (let i = 0; i < 50 && !m.winner; i++) { for (const j of m.jellies) j.light = 150; m.step([]); const { to } = m.tide; if (m.tide.stage >= 3 && to.r > 0) assert.ok(m.bodies.every(b => b.kind !== "coral" || len(b.x - to.x, b.y - to.y) > b.r - 20), "seed " + s); }
  }
});
test("when the song lifts everything heats faster, for everyone, and the match alone never does it", () => {
  const heat = lift => { const { m, stones: [s, t] } = water(2, 2), [a, b] = m.jellies; at(a, 0, 0); at(s, 70, 0); at(b, 900, 0); at(t, 970, 0); if (lift) m.swell(); let said = 0; for (let i = 0; i < 60; i++) said += m.step([hold(70, 0), hold(70, 0)]).filter(e => e.kind === "swell").length; return [a.wound, b.wound, said]; };
  const plain = heat(false), swelled = heat(true); assert.ok(swelled[0] > plain[0] * 1.5 && Math.abs(swelled[0] - swelled[1]) < 1e-9); assert.deepEqual([plain[2], swelled[2]], [0, 1]);
  const { m } = water(2); let n = 0; for (let i = 0; i < 60 * 13; i++) { m.swell(); n += m.step([]).filter(e => e.kind === "swell").length; } assert.equal(n, 2, "never twice within twelve seconds");
});
test("a rival reads what you keep doing, once, and says which", () => {
  const thrown = heat => ({ kind: "release", slot: 0, on: "stone", why: "chose", heat, caught: false }), caught = { kind: "catch", slot: 0, from: 3 };
  for (const [events, habit] of [[[thrown(2), thrown(3), thrown(2)], "long"], [[caught, caught, caught, caught], "catch"], [[thrown(1), thrown(1), thrown(2), caught], null]]) {
    const m = createMatch({ seed: 4 }), rivals = fillRivals(m, { seed: 4, human: 0, level: .5 }); assert.equal(rivals.read(events, [1, 2]), null, "not in the first seconds");
    while (m.time < 25) { for (const j of m.jellies) j.light = 90; m.step([]); } at(m.jellies[1], m.jellies[0].x + 300, m.jellies[0].y);
    const read = rivals.read([], [1, 2]); assert.equal(read?.habit ?? null, habit); if (habit) { assert.equal(read.slot, 1); assert.equal(rivals.read(events, [1, 2]), null); }
  }
});
test("a hand that waits takes only what it was waiting for", () => {
  // A throw about to land comes before a stone lying in reach.
  const { m, stones: [s, t] } = water(2, 2), [a] = m.jellies; at(a, 0, 0); at(t, 0, 120); thrownAt(m, s, 1, 420, 0, -800, 0); let got = null, pressed = false;
  for (let i = 0; i < 60 && !got; i++) { pressed ||= (m.incoming(a, 1)?.in ?? 9) < .42; got = m.step([{ ...(pressed ? hold : open)(0, 120), sx: 0, sy: 0 }]).find(e => e.slot === 0 && ["catch", "grab", "hit"].includes(e.kind)); } assert.equal(got?.kind, "catch");
  // The chance passes, and the same stone thrown later is a new question.
  const w = water(2, 1), [b] = w.m.jellies, r = w.stones[0]; at(b, 0, 0); thrownAt(w.m, r, 1, 420, 0, -800, 0); w.m.step([open(0, 0)]); w.m.step([hold(0, 0)]); assert.ok(b.eager); r.hot = false; at(r, 2000, 0);
  for (let i = 0; i < 60; i++) w.m.step([hold(0, 0)]); thrownAt(w.m, r, 1, 340, 0, -800, 0); let end = null; for (let i = 0; i < 60 && !end; i++) end = w.m.step([hold(0, 0)]).find(e => e.slot === 0 && ["catch", "hit"].includes(e.kind)); assert.equal(end?.kind, "hit");
  // Gifts, pearls and coral you were not making for always need a press of their own.
  for (const full of [[], ["moon", "comet", "arc"]]) { const g = water(2, 0, { blooms: 0 }), [c] = g.m.jellies; at(c, 0, 0); c.gifts = [...full]; g.m.bloom(700, 0); for (const p of g.m.bodies.filter(b => b.kind === "pod")) p.y += 130; g.m.step([hold(300, 0)]); let grabs = 0; for (let i = 0; i < 240; i++) grabs += g.m.step([hold(300, 0)]).filter(e => e.kind === "grab").length; assert.equal(grabs, 0); assert.deepEqual(c.gifts.slice(0, full.length), full); }
  const k = water(2), [d] = k.m.jellies; at(d, 0, 0); at(k.coral, 560, 0); k.m.step([hold(560, 0)]); assert.ok(!d.line); for (let i = 0; i < 200 && !d.line; i++) k.m.step([hold(560, 0)]); assert.equal(d.line, k.coral, "the coral you point at is one you were making for");
});
test("a thrown stone keeps the strength it left with, and a thumb that steers throws nothing", () => {
  const { m, stones: [s] } = water(2, 1, { young: 1 }), [a, b] = m.jellies; at(a, 0, 0); at(b, 0, 330); s.hurl = 1.2; thrownAt(m, s, 0, 0, 200, 0, 800); a.k = bend(["comet", "longarm", "seeker"]); const strong = until(m, [open(0, 0)], "hit").lost;
  const w = water(2, 1, { young: 1 }); at(w.m.jellies[0], 0, 0); at(w.m.jellies[1], 0, 330); thrownAt(w.m, w.stones[0], 0, 0, 200, 0, 800); assert.ok(Math.abs(strong / until(w.m, [open(0, 0)], "hit").lost - 1.2) < .02);
  const g = water(2, 1), [c] = g.m.jellies, r = g.stones[0]; at(c, 0, 0); at(r, 70, 0); for (let i = 0; i < 40; i++) g.m.step([hold(70, 0)]); assert.ok(c.line); g.m.step([{ ...open(300, 0), cancel: true }]); assert.ok(!c.line && !r.hot);
});
test("no device takes over from fingers already at work, and none is missed when it leaves", async t => {
  const on = {}, win = {}, was = { matchMedia: globalThis.matchMedia, addEventListener: globalThis.addEventListener, document: globalThis.document }; globalThis.matchMedia = () => ({ matches: true }); globalThis.addEventListener = (n, f) => { win[n] = f; }; globalThis.document = { activeElement: null }; t.after(() => Object.assign(globalThis, was));
  const { createHands } = await import("./public/last-light/hands.mjs"), el = { clientWidth: 390, addEventListener: (n, f) => { on[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }) }; let pads = [];
  const hands = createHands(el, { place: () => [0, 0], pads: () => pads }), touch = (n, pointerId, x, y, timeStamp) => on["pointer" + n]({ target: el, preventDefault() {}, pointerType: "touch", pointerId, clientX: x, clientY: y, timeStamp }), mouse = (d, timeStamp) => on.pointermove({ pointerType: "mouse", clientX: 5, clientY: 5, movementX: d, movementY: 0, timeStamp });
  touch("down", 1, 80, 600, 0); touch("move", 1, 140, 600, 20); mouse(30, 30); pads = [{ connected: true, axes: [-.4], buttons: [] }]; let i = hands.read(); assert.deepEqual([hands.kind, i.x], ["touch", 420]); touch("up", 1, 140, 600, 400);
  hands.read(); assert.equal(hands.kind, "touch", "drift is not a hand"); pads = [{ connected: true, axes: [-1, 0], buttons: [] }]; assert.equal(hands.read().x, -420); pads = []; i = hands.read(); assert.ok(len(i.x, i.y) <= 1.01, "a pad that leaves lets go"); assert.notEqual(hands.kind, "pad");
});
test("slow motion is lent, not given", () => {
  const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); thrownAt(m, s, 1, 300, 0, -800, 0); assert.equal(patience(m, a, {}), SLOW); for (const done of [{ catch: ENOUGH }, { wait: WAITS }]) assert.equal(patience(m, a, done), 1);
});
test("a press between two steps happens once, and what is taken away is never thrown", async t => {
  const g = await glass(t), { hands, presses, touch, frame, on, el, win } = g; let clock = 0;
  // Down and up again before the sea has moved: it still catches, and still throws.
  { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(m.jellies[1], 300, 0); thrownAt(m, r, 1, 200, 0, -800, 0); touch("down", 2, 300, 400, 10); touch("up", 2, 300, 400, 14); const e = [...frame(m, 0), ...frame(m, 0), ...frame(m, 1), ...frame(m, 2)].map(e => e.kind); assert.deepEqual(e.filter(k => ["catch", "release"].includes(k)), ["catch", "release"]); assert.ok(r.hot && r.vx > 0); }
  const lost = { touch() { touch("cancel", 2, 300, 400, clock + 900); }, pad() { g.pads.length = 0; } };
  for (const how of ["touch", "pad"]) { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); at(a, 0, 0); clock += 9000; if (how === "pad") g.pads.push({ connected: true, axes: [0, 0], buttons: [{ pressed: true }] }); else touch("down", 2, 300, 400, clock); hands.read(); at(r, 70, 0); for (let i = 0; i < 40; i++) m.step([hold(70, 0)]); assert.ok(a.line); lost[how](); frame(m, 1); assert.ok(!a.line && !r.hot, how); assert.ok(!presses.cancelled); }
  // The same, with a pause before the next step.
  { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); at(a, 0, 0); at(r, 70, 0); clock += 9000; touch("down", 2, 300, 400, clock); hands.read(); for (let i = 0; i < 40; i++) m.step([hold(70, 0)]); touch("cancel", 2, 300, 400, clock + 50); frame(m, 0); presses.rest(); assert.ok(presses.cancelled); hands.drop(); frame(m, 1); assert.ok(!a.line && !r.hot); presses.clear(); assert.ok(!presses.cancelled); }
  // Taken away before the sea ever saw it, a press never happened.
  for (const type of ["touch", "mouse"]) for (const flying of [false, true]) { const { m, stones: [r] } = water(2, 1), [a] = m.jellies; presses.clear(); at(a, 0, 0); if (flying) thrownAt(m, r, 1, 200, 0, -800, 0); else at(r, 70, 0); clock += 9000; if (type === "touch") touch("down", 2, 300, 400, clock); else on.pointerdown({ target: el, preventDefault() {}, pointerType: "mouse", pointerId: 9, button: 0, buttons: 1, clientX: 70, clientY: 0, timeStamp: clock }); on.pointercancel({ pointerType: type, pointerId: type === "touch" ? 2 : 9, timeStamp: clock + 10 }); const e = [...frame(m, 2), ...frame(m, 1)]; assert.ok(!e.some(x => ["grab", "catch", "release"].includes(x.kind)), type + flying); }
  // Let go in the usual way, the browser also reports the capture as lost. That is still a throw.
  { clock += 9000; touch("down", 2, 300, 400, clock); hands.read(); touch("up", 2, 300, 400, clock + 900); on.lostpointercapture({ pointerType: "touch", pointerId: 2, timeStamp: clock + 901 }); assert.deepEqual(hands.read().edges.map(e => [e.hold, !!e.cancel]), [[false, false]]); }
  // A mouse has two buttons, and each does one thing.
  { const mouse = (n, button) => on["pointer" + n]({ target: el, preventDefault() {}, pointerType: "mouse", pointerId: 9, button, buttons: n === "up" ? 0 : button === 2 ? 2 : 1, clientX: 70, clientY: 0, timeStamp: clock += 40 }); mouse("down", 0); mouse("up", 0); let i = hands.read(); assert.deepEqual([i.edges.map(e => e.hold), i.burst], [[true, false], false]); mouse("down", 2); mouse("up", 2); i = hands.read(); assert.deepEqual([i.edges.length, i.burst], [0, true]); }
  // A key that holds is a hand at work too.
  win.keydown({ code: "Space", preventDefault() {}, timeStamp: clock }); g.pads.push({ connected: true, axes: [1, 0], buttons: [] }); hands.read(); assert.notEqual(hands.kind, "pad"); win.keyup({ code: "Space", timeStamp: clock });
});
test("slow motion counts throws, not stones, and an early press is told to hold on", () => {
  const { m, stones: [s, t] } = water(2, 2), [a] = m.jellies, wait = createPatience(); let n = 0; const look = () => wait(m, a, {}, () => n++); at(a, 0, 0);
  thrownAt(m, s, 1, 300, 0, -800, 0); look(); look(); assert.equal(n, 1); thrownAt(m, t, 1, 0, 260, 0, -800); look(); at(t, 0, 2000); look(); at(t, 0, 260, 0, -800); look(); assert.equal(n, 2);
  m.step([open(0, 0)]); thrownAt(m, s, 1, 250, 0, -800, 0); t.hot = false; look(); assert.equal(n, 3, "the same stone thrown again is another throw");
  const w = water(2, 1), [b] = w.m.jellies; at(b, 0, 0); thrownAt(w.m, w.stones[0], 1, 420, 0, -800, 0); w.m.step([open(0, 0)]); w.m.step([hold(0, 0)]); const said = new Set(); for (let i = 0; i < 40 && !b.line; i++) { said.add(cue(w.m, b).text); w.m.step([hold(0, 0)]); } assert.deepEqual([...said], ["Keep holding"]); assert.ok(b.line);
  const o = water(2, 1), [c] = o.m.jellies; at(c, 0, 0); thrownAt(o.m, o.stones[0], 1, 420, 0, -800, 0); o.m.step([open(0, 0)]); o.m.step([hold(0, 0)]); assert.ok(c.eager); o.m.step([open(0, 0)]); assert.ok(!c.eager); assert.equal(cue(o.m, c).text, "Wait");
});
test("nobody can swim out of the lesson", () => {
  for (const [x, y] of [[420, 0], [-300, 300], [0, -420]]) { const l = createLesson(), { match: m } = l, me = m.jellies[0]; for (let i = 0; i < 60 * 12; i++) { l.watch(m.step([{ ...open(x, y), burst: i % 60 === 0 }, ...l.others.slice(1).map(o => o.think())]), STEP); if (i % 30 === 0) { assert.ok(len(me.x - m.tide.x, me.y - m.tide.y) < m.tide.r - 900, "the dark stays out of sight"); assert.ok(m.bodies.some(b => b.kind === "stone" && len(b.x - me.x, b.y - me.y) < 700), "and there is always a stone"); } } }
});
test("coral set down elsewhere is solid there, and leaves nothing behind", () => {
  const met = (x, move) => { const { m, coral } = water(2), [a] = m.jellies; at(a, 0, 0); m.replant(coral, 300, 0); if (move) m.replant(coral, -900, 500); at(a, x, 0, 400, 0); for (let i = 0; i < 60; i++) m.step([open(400, 0)]); return a.x; };
  assert.ok(met(100, false) < 300, "it stops you"); assert.ok(met(100, true) > 340, "and the water it left is open");
  // In the lesson, wherever you have swum, the coral you see is the coral you touch.
  const l = createLesson(), { match: m } = l, me = m.jellies[0]; for (let i = 0; i < 60 * 9; i++) l.watch(m.step([open(420, 0), ...l.others.slice(1).map(o => o.think())]), STEP);
  let tried = 0; for (const c of m.bodies.filter(b => b.kind === "coral")) { for (const b of m.bodies) if (b.kind !== "coral") b.x = b === me ? b.x : c.x + 9000; at(me, c.x - c.r - me.r - 30, c.y, 500, 0); for (let i = 0; i < 20; i++) m.step([{ ...open(400, 0), sy: 0 }]); assert.ok(len(me.x - c.x, me.y - c.y) > c.r + me.r - 12, "solid"); tried++; } assert.ok(tried > 20);
});
