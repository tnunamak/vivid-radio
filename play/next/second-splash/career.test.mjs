import assert from "node:assert/strict";
import test from "node:test";
import { both, after, careers, choices, closest, FEATS, lost, moment, moments, open, read, SEASON, ended, TIDES, watched, witness } from "./career.mjs";
import { TIDES as RULED } from "./ring.mjs";
import { mercy, start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";
import { saved } from "../../kit/progress.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { throws } from "./sight.mjs";

// A quick hand that goes for either school and takes what a rival holds.
function race(seed, level, watch) {
  const s = start(seed, { level }), w = watch && witness();
  let down = true;
  while (!s.over && s.tick < 14400) {
    const f = s.players[0], all = schools(s), g = all[seed % all.length], a = Math.atan2(g.x - f.x, g.y - f.y);
    const up = f.wet && f.hand && (s.tick - f.since >= 30 + (seed * 13 + f.launches * 7) % 40 || s.tick % 4 === 0 && level > 1 && throws(s).some(e => e.take));
    const events = step(s, up ? { down: false } : { down: true, x: 200 + (down ? 0 : 80 * Math.sin(a)), y: 400 + (down ? 0 : 80 * Math.cos(a)) });
    w?.tick(s, events);
    down = up;
  }
  return watch ? w.read : s;
}

const plain = { row: 1, far: 40, own: 0, theirs: 0, both: 0, knocks: 0, steals: 0, behind: 0, gap: 9, from: null, last: null, fed: 1, flights: [{}], over: true, won: true, margin: 2, seconds: 50, level: 1, field: 1, eaten: 5, rival: "Red" };

test("what is read of a race agrees with its score", () => {
  for (const level of [1, 2, 3]) for (let seed = 1; seed <= 4; seed++) {
    const r = race(seed, level, true), s = race(seed, level);
    assert.equal(r.won, s.winner === 0);
    assert.equal(r.eaten, s.score[0]);
    // A school in the mouth when the race ends has not counted yet.
    assert.ok(r.flights.length + r.steals >= s.score[0], JSON.stringify([seed, level, r.flights.length, r.steals, s.score]));
    assert.ok(r.far <= 80.1, "no leap is longer than the lagoon");
  }
});

// A race in which everything went right, but for what one race cannot be both.
const all = { ...plain, row: 5, far: 80, own: 2, theirs: 2, both: 1, knocks: 1, steals: 2, behind: 3, gap: 1, margin: 1, seconds: 11, level: 4, field: 5, fed: 5, last: 0 };
const wins = (c, n, r) => { for (let i = 0; i < n; i++) c = after(c, { ...r, margin: i % 2 ? 1 : 4, behind: i % 2 ? r.behind : 0 }).career; return c; };

test("the first win leaves a coat, every later tide one more, and each tide a wake", () => {
  const won = after(read(null), plain);
  assert.deepEqual([won.news.beaten, won.news.looks, won.career.look.coat], [0, ["coat"], 1]);
  const coats = [], wakes = [];
  let c = read(null);
  for (let i = 0; i < RULED; i++) { c = wins(c, SEASON, all); coats.push(c.owned.coat); wakes.push(c.owned.wake); }
  assert.deepEqual([coats, wakes], [[2, 3], [2, 3]]);
  assert.ok(ended(c)); assert.equal(c.season, 1 + RULED);
  // The night stays open, but it is won only once, and no goal of a tide without rules is asked.
  c = wins(c, 9, all); assert.deepEqual([c.season, c.beaten, c.owned.coat], [1 + RULED, 0, 3]);
  assert.deepEqual(c.feats.length, FEATS.filter(f => f.tide <= RULED).length, "no goal excludes the others for good");
  assert.equal(choices(c), 9);
  // Whoever only wins still gets every coat, but no wake.
  assert.deepEqual(wins(read(null), 25, { ...plain, level: 4, field: 5, behind: 1, margin: 2, fed: 0 }).owned.coat, 3);
});

test("four goals open in a tide, one that is too hard blocks nothing, and what is left stays open", () => {
  for (let tide = 1; tide <= TIDES.length; tide++) assert.equal(FEATS.filter(f => f.tide === tide).length, 4);
  assert.equal(new Set(FEATS.map(f => f.id)).size, 20);
  const now = open(read({ season: 2, beaten: 0, feats: ["row", "clear", "quick"], owned: { coat: 2, wake: 2 } }), 4).map(f => f.id);
  assert.deepEqual(now, ["own", "twice", "both", "crest"]);
  assert.deepEqual(open(read({ season: 2, feats: ["row", "clear", "quick", "own", "both"] }), 4).map(f => f.id), ["twice", "crest", "ahead"]);
  assert.equal(after(read({ season: 2, feats: ["own", "both"], owned: { coat: 2, wake: 1 } }), { ...plain, last: 0 }).career.owned.wake, 2);
});

test("whoever owned something before there were tides keeps it, and the old sums count only once", () => {
  const old = { season: 1, beaten: 4, feats: ["row", "own", "clear", "knock", "steal"], look: { coat: 4, wake: 2 } }, c = read(old);
  assert.deepEqual([c.owned, c.look], [{ coat: 5, wake: 3 }, { coat: 4, wake: 2 }]);
  // Saved and loaded, won with and joined with another page, it never gets smaller.
  const again = read(JSON.parse(JSON.stringify(c))), more = after(again, plain).career;
  assert.deepEqual(again.owned, c.owned);
  assert.ok(more.owned.coat >= 5 && more.owned.wake >= 3);
  for (const q of [both(c, read({ season: 1, owned: { coat: 1, wake: 1 } })), both(read({ season: 1, owned: { coat: 1, wake: 1 } }), c)]) assert.deepEqual(q.owned, c.owned);
  assert.deepEqual(read({ season: 9, beaten: 0, feats: FEATS.map(f => f.id) }).owned, { coat: 6, wake: 6 });
  // A new career counts by the tides from its first race.
  assert.deepEqual(read({ season: 1, beaten: 4, feats: ["row", "clear"], owned: { coat: 2, wake: 1 } }).owned, { coat: 2, wake: 1 });
  assert.deepEqual(read({ owned: { coat: 99, wake: -3 } }).owned, { coat: 1, wake: 1 });
});

test("a win with your own wave, a stolen one and a race in which all have eaten are told apart", () => {
  const w = witness(), s = { tick: 0, score: [4, 1, 1], players: [{ x: 0, y: 0 }, { x: 9, y: 9 }, { x: 9, y: 9 }], level: 2 };
  const go = (...events) => { s.tick += 50; w.tick(s, events.map(e => ({ who: 0, x: 0, y: 0, ...e }))); };
  go({ kind: "leap", kick: 20, from: 0 }); go({ kind: "take" });
  s.score[0] = 5; s.over = true; s.winner = 0; go();
  assert.deepEqual([w.read.last, w.read.fed, w.read.field], [0, 2, 2]);
  for (const id of ["crest", "fair"]) assert.ok(FEATS.find(f => f.id === id).done(w.read), id);
  go({ kind: "scatter", stolen: true });
  assert.ok(!FEATS.find(f => f.id === "crest").done(w.read), "the last school was stolen");
});

test("the same line never comes twice in a row, whatever happens", () => {
  let said = null;
  for (let i = 0; i < 200; i++) {
    const r = { ...plain, won: i % 3 > 0, steals: i % 4 ? 0 : 2, own: i % 5 ? 0 : 1, seconds: 31 + i * .37, flights: i % 7 ? [{}] : [], margin: 1 + i % 4 };
    const m = moment(r, said);
    assert.notEqual(m.line, said?.split("|")[1]);
    said = m.said;
  }
  assert.ok(!moments({ ...plain, far: 0 }).some(m => m.kind === "far"), "a catch in the water is no leap");
  // Nothing at all happened, twice.
  const dull = { ...plain, won: false, margin: 4, flights: [] };
  assert.equal(moments(dull).length, 1);
  assert.notEqual(moment(dull, moment(dull, null).said).line, moment(dull, null).line);
});

test("the line under a recording speaks of White, and never to the one who watches", () => {
  const much = { ...plain, steals: 3, robbed: [1, 3], both: 1, behind: 3, own: 2, knocks: 1, theirs: 1, row: 3, gap: 1 };
  const lines = [much, { ...much, steals: 1, own: 1, margin: 1 }, { ...much, steals: 0, won: false }].flatMap(r => moments(r).flatMap(m => m.lines));
  assert.ok(lines.filter(l => /you/i.test(l)).length >= 7, "no line speaks to the player any more");
  for (const line of lines) assert.doesNotMatch(watched(line), /\byou/i);
  assert.equal(watched("You robbed Red and Rose 3 times"), "White robbed Red and Rose 3 times");
  assert.equal(watched("Your own wave threw you 2 times"), "White's own wave threw White 2 times");
});

test("two schools in one leap is news twice, and a loss names what nearly worked", () => {
  let said, told, both = 0;
  for (let i = 0; i < 40; i++) {
    const m = moment({ ...plain, both: 1, theirs: i % 2, row: 3 + i % 2, seconds: 30 + i * .4 }, said, told);
    both += m.kind === "both"; ({ said, told } = m);
  }
  assert.equal(both, 2);
  assert.equal(moment({ ...plain, won: false, both: 1, near: 7.2 }, "").line.includes("8 metres"), false, "a rare catch still comes first");
  assert.match(moment({ ...plain, won: false, near: 7.2 }, "").line, /8 metres/);
});

test("the feat shown after a race is the one just won, or the closest", () => {
  const all = open(read(null), 1), r = { ...plain, row: 2, margin: 1 };
  assert.deepEqual((({ id, have, need, won }) => [id, have, need, won])(closest(all, r)), ["row", 2, 3, false]);
  assert.deepEqual((({ id, have, need, won }) => [id, have, need, won])(closest(all, r, ["clear"])), ["clear", 3, 3, true]);
  for (const f of FEATS) assert.ok(Number.isFinite(f.at({ ...plain, gap: Infinity })[0]), f.id);
});

test("seasons that were counted by day lead to the first night, and a night that was won stays won", () => {
  const old = read({ season: 6, beaten: 3, feats: ["row"], owned: { coat: 4, wake: 2 } });
  assert.deepEqual([old.season, old.beaten, old.owned.coat, old.feats], [2, 0, 4, ["row"]]); assert.ok(!ended(old));
  assert.deepEqual((({ season, beaten }) => [season, beaten])(read({ season: 2, beaten: 3 })), [2, 3]);
  const won = read(JSON.parse(JSON.stringify(wins(old, SEASON, all)))); assert.ok(ended(won));
  for (const c of [both(won, old), both(old, won)]) assert.ok(ended(read(JSON.parse(JSON.stringify(c)))));
});

test("whatever lies on the phone becomes a whole career, and an older phone starts from its level", () => {
  for (const bad of [null, 7, "x", [], { season: -1, beaten: 99, feats: ["row", "nope"], look: { coat: 44 }, said: {}, skills: 3 }]) {
    const c = read(bad, 1);
    assert.deepEqual(read(JSON.parse(JSON.stringify(c)), 1), c);
    assert.ok(c.season === 1 && c.beaten === 0 && c.look.coat === 0);
  }
  assert.equal(read({}, 3).beaten, 2);
});
test("two pages of the game never take from each other what was won", () => {
  const a = read({ season: 1, beaten: 4, feats: ["row"], skills: ["own"], look: { coat: 2 } }), b = read({ season: 2, beaten: 1, feats: ["clear", "row"], skills: ["knock"] });
  for (const c of [both(a, b), both(b, a)]) { assert.deepEqual([c.season, c.beaten], [2, 1]); assert.deepEqual([...c.feats].sort(), ["clear", "row"]); assert.deepEqual([...c.skills].sort(), ["knock", "own"]); }
  assert.equal(both(a, b).look.coat, 2, "this page's coat is worn here");
});

test("losses of the same race add up over visits, a win ends them, and other races keep their own", () => {
  const night = read({ season: 2, beaten: 0 }), defeat = { ...plain, won: false };
  let c = night; const rests = [];
  for (let i = 0; i < 7; i++) { c = read(JSON.parse(JSON.stringify(after(c, defeat).career))); rests.push(mercy(lost(c, 1))); }
  assert.deepEqual(rests, [0, 1, 1, 2, 2, 3, 3]);
  assert.equal(lost(c, 2), 0); assert.equal(lost(read({ ...c, season: 1 }), 1), 0);
  assert.equal(lost(after(c, { ...defeat, level: 2 }).career, 1), 7);
  const won = after(c, plain).career; assert.equal(lost(won, 1), 0);
  assert.equal(lost(both(won, c), 1), 0, "the other page's older sum came back");
  assert.equal(lost(read({ lost: { "1:1": -3, "1:2": "x" } }), 1), 0);
});

test("in the tide of the own wave only a throw that counts twice is a second splash", () => {
  for (const [second, own] of [[true, 1], [undefined, 0]]) {
    const w = witness(), s = { tide: 2, tick: 50, score: [0, 0], players: [{ x: 0, y: 0, second }, { x: 9, y: 9 }], level: 1 };
    w.tick(s, [{ kind: "leap", who: 0, x: 0, y: 0, kick: 20, from: 0 }]); s.tick += 40;
    w.tick(s, [{ kind: "scatter", who: 0, x: 30, y: 0 }]);
    assert.equal(w.read.own, own); assert.equal(w.read.last, own ? 0 : null);
  }
});

test("a page from before the nights, still open, takes none of them away, and its career is read whole", t => {
  const shelf = shelfOf(new Map()), at = () => shelf(shelf.stamp()).get("progress:secondsplash"), { parent, self } = globalThis;
  Object.assign(globalThis, { parent: { shelf }, self: globalThis }); t.after(() => { Object.assign(globalThis, { parent, self }); });
  // It knows neither tides nor what is owned, and only the feats of its own time.
  const known = FEATS.filter(f => f.tide === 1).map(f => f.id), before = it => ({ season: it.season ?? 1, beaten: it.beaten ?? 0, feats: (it.feats ?? []).filter(id => known.includes(id)), look: it.look ?? {} });
  const old = saved("secondsplash", 1, before, (a, b) => a.season > b.season ? a : b), now = careers("secondsplash");
  old.load(); old.save({ season: 2, beaten: 1, feats: ["row"], look: { coat: 1 } });
  let c = now.load(); assert.deepEqual([c.season, c.beaten, c.feats, c.look.coat], [2, 1, ["row"], 1]);
  for (let i = 0; i < 4; i++) c = now.save(after(now.latest(), { ...plain, level: 4, field: 5, last: i ? null : 0 }).career);
  assert.ok(ended(c) && c.feats.includes("crest"));
  old.save({ ...old.latest(), beaten: 3 }); old.load(); old.save(old.latest());
  const kept = read(at()); assert.ok(ended(kept), "the nights are gone"); assert.ok(kept.feats.includes("crest"), "the goal is gone"); assert.deepEqual(kept.owned, c.owned);
});

test("a race counts for the tide it was swum in, whatever another page has won meanwhile", () => {
  const night = read({ season: 2, beaten: 4, tides: 2, owned: { coat: 2, wake: 1 }, lost: { "2:4": 3 } }), day = { ...plain, behind: 1, level: 4, field: 5, last: 0, own: 2, both: 1, margin: 4 };
  const by = after(night, { ...day, tide: 1 }); assert.ok(!ended(by.career), "a race by day won the last night"); assert.equal(by.news.beaten, null);
  assert.deepEqual(by.news.feats, ["clear"]); assert.equal(lost(by.career, 4), 3);
  const at = after(night, { ...day, tide: 2 }); assert.ok(ended(at.career)); assert.equal(lost(at.career, 4), 0); assert.ok(at.news.feats.includes("crest"));
  const w = witness(), s = { tide: 2, tick: 9, score: [5, 0], players: [{ x: 0, y: 0 }, { x: 9, y: 9 }], level: 1, over: true, winner: 0 }; w.tick(s, []); assert.equal(w.read.tide, 2);
});

test("who robs each rival once is not told how many times", () => {
  const line = r => moments({ far: 0, flights: [], ...r }).find(m => m.kind === "steal").lines[1];
  assert.equal(line({ steals: 2, robbed: [1, 5] }), "You robbed Red and Blue"); assert.equal(line({ steals: 3, robbed: [1, 5] }), "You robbed Red and Blue 3 times");
  assert.equal(line({ steals: 2, robbed: [1] }), "You robbed Red twice"); assert.equal(line({ steals: 3, robbed: [1] }), "You robbed Red 3 times");
});
