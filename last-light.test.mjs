import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMatch, REEFS, loss, pace, warmth, RULES, STEP } from "./public/last-light/rules.mjs";
import { createRival, fillRivals, STYLES } from "./public/last-light/rivals.mjs";
import { GIFTS, ICONS, PAIRS, bend, makes, pairsOf } from "./public/last-light/gifts.mjs";
import { CAST, HABIT, invite } from "./public/last-light/cast.mjs";
import { FEATS, GLOWS, createFeats } from "./public/last-light/feats.mjs";
import { createLesson } from "./public/last-light/lesson.mjs";
import { createRecord, cause, advice, ordinal, nextGoal, today, story } from "./public/last-light/record.mjs";
import { lead } from "./scripts/last-light/pupil.mjs";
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
  assert.ok(hits / lived < 9, hits / lived + " hits a minute");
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
test("a tap does one thing: it catches or it dashes, never both", () => {
  const tap = near => {
    const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(m.jellies[1], 900, 0); const seen = [];
    if (near) thrownAt(m, s, 1, 170, 0, -700, 0);
    for (let i = 0; i < 12; i++) for (const e of m.step([{ x: 300, y: 0, hold: i < 5, burst: i === 5, tap: i === 5 }])) if (["catch", "burst", "hit"].includes(e.kind)) seen.push(e.kind);
    return { seen, a, s };
  };
  const caught = tap(true); assert.deepEqual(caught.seen, ["catch"]); assert.equal(caught.a.light, 60); assert.ok(caught.s.hot && caught.s.vx > 500, "and it is already on its way back");
  const free = tap(false); assert.deepEqual(free.seen, ["burst"]); assert.equal(free.a.emptyUntil, 0, "a dash is not a missed catch");
});
test("a tap beside a stone still dashes, and leaves the stone alone", () => {
  for (const same of [true, false]) {
    const { m, stones: [s] } = water(2, 1), [a] = m.jellies; at(a, 0, 0); at(s, 120, 0); at(m.jellies[1], 900, 0); const seen = [];
    for (let i = 0; i < 6; i++) for (const e of m.step([same ? { x: 120, y: 0, hold: i < 1, burst: i === 0, tap: i === 0 } : { x: 120, y: 0, hold: i < 4, burst: i === 4, tap: i === 4 }])) seen.push(e.kind);
    assert.equal(seen.filter(k => k === "burst").length, 1); assert.equal(a.line, null); assert.ok(a.vx > 250, "and it goes where it points");
  }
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
  for (const kind of ["mouse", "touch", "keys", "pad"]) assert.ok(l.text(kind).length > 10);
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

test("one thumb points from wherever it lands, the other holds, lets go and taps", async t => {
  const on = {}, was = { matchMedia: globalThis.matchMedia, addEventListener: globalThis.addEventListener };
  globalThis.matchMedia = () => ({ matches: true }); globalThis.addEventListener = () => {};
  t.after(() => Object.assign(globalThis, was));
  const { createHands } = await import("./public/last-light/hands.mjs");
  const el = { addEventListener: (n, f) => { on[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const hands = createHands(el, { place: () => [0, 0], button: () => [300, 700, 80], pads: () => [] });
  const touch = (kind, pointerId, x, y, timeStamp) => on["pointer" + kind]({ target: el, preventDefault() {}, pointerType: "touch", pointerId, clientX: x, clientY: y, timeStamp });
  const read = () => { const { x, y, hold, burst } = hands.read(); return [Math.round(x), Math.round(y), hold, burst]; };
  touch("down", 1, 80, 600, 0); assert.deepEqual(read().slice(2), [false, false], "landing does nothing yet");
  touch("move", 1, 138, 600, 100); assert.deepEqual(read(), [420, 0, false, false]);
  touch("move", 1, 80, 660, 200); assert.ok(read()[1] > 380, "and turns at once");
  touch("down", 2, 250, 300, 300); assert.equal(read()[2], true, "any second touch is the hand");
  touch("up", 2, 250, 300, 700); assert.deepEqual(read().slice(2), [false, false], "a long hold is no dash");
  touch("down", 3, 250, 300, 800); read(); touch("up", 3, 250, 300, 900); assert.deepEqual(read().slice(2), [false, true], "a tap is");
  touch("up", 1, 80, 660, 1000); assert.ok(len(...read().slice(0, 2)) <= 1.5, "lifting the thumb coasts, still facing that way");
  touch("down", 4, 310, 690, 1200); assert.equal(read()[2], true, "alone, the button is the hand"); touch("cancel", 4, 310, 690, 1300); assert.equal(read()[2], false);
  touch("down", 5, 60, 600, 1500); touch("up", 5, 60, 600, 1600); assert.equal(read()[3], true, "a lone tap dashes too");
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
