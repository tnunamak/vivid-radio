import assert from "node:assert/strict";
import test from "node:test";
import { both, after, choices, closest, FEATS, lost, moment, moments, open, read, SEASON, witness } from "./career.mjs";
import { mercy, start, step } from "./rules.mjs";
import { schools } from "./shoal.mjs";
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

const plain = { row: 1, far: 40, own: 0, theirs: 0, both: 0, knocks: 0, steals: 0, behind: 0, gap: 9, from: null, flights: [{}], over: true, won: true, margin: 2, seconds: 50, level: 1, field: 1, eaten: 5, rival: "Red" };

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

test("each beaten rival leaves a coat, and feats bring wakes", () => {
  const won = after(read(null), plain);
  assert.deepEqual([won.news.beaten, won.news.looks, won.career.look.coat], [0, ["coat"], 1]);
  let c = read(null);
  const all = { ...plain, row: 5, far: 80, own: 2, theirs: 1, both: 1, knocks: 1, steals: 2, behind: 3, gap: 1, margin: 1, seconds: 11, level: 4, field: 5 };
  for (let i = 0; i < 12; i++) c = after(c, i % 2 ? all : { ...all, margin: 4, behind: 0 }).career;
  assert.equal(c.feats.length, FEATS.length, "no feat excludes the others for good");
  assert.equal(c.season, 1 + Math.floor(12 / SEASON));
  assert.equal(choices(c), (SEASON + 1) * 4);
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
  const first = read({ season: 1, beaten: 1 }), defeat = { ...plain, won: false, level: 2 };
  let c = first; const rests = [];
  for (let i = 0; i < 7; i++) { c = read(JSON.parse(JSON.stringify(after(c, defeat).career))); rests.push(mercy(lost(c, 2))); }
  assert.deepEqual(rests, [0, 1, 1, 2, 2, 3, 3]);
  assert.equal(lost(c, 3), 0); assert.equal(lost(read({ ...c, season: 2 }), 2), 0);
  assert.equal(lost(after(c, { ...defeat, level: 3 }).career, 2), 7);
  const won = after(c, { ...plain, level: 2 }).career; assert.equal(lost(won, 2), 0);
  assert.equal(lost(both(won, c), 2), 0, "the other page's older sum came back");
  assert.equal(lost(read({ lost: { "1:1": -3, "1:2": "x" } }), 2), 0);
});
