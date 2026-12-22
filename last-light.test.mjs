import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMatch, impact, loss, thrown, RULES, STEP } from "./public/last-light/rules.mjs";
import { createRival, fillRivals } from "./public/last-light/rivals.mjs";
import { GIFTS, ICONS, bend } from "./public/last-light/gifts.mjs";
import { createLesson } from "./public/last-light/lesson.mjs";
import { createRecord, NAMES, cause, advice, ordinal, nextGoal } from "./public/last-light/record.mjs";
import { createPupil } from "./scripts/last-light/pupil.mjs";
import { play, run } from "./scripts/last-light/arena.mjs";

const matches = await run(6);

test("every match ends with one light, inside the time a listener was told", () => {
  for (const m of matches) {
    assert.ok(m.winner >= 0);
    assert.ok(m.time > 90 && m.time < 200, "lasted " + m.time);
    assert.deepEqual([...m.places].sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
  }
});
test("the same seed and the same hands give the same match", () => {
  const again = play(matches[0].seed, matches[0].cast);
  assert.deepEqual([again.winner, again.time, again.places], [matches[0].winner, matches[0].time, matches[0].places]);
  assert.notDeepEqual(matches[0].places, matches[1].places);
});
test("a match is made of many acts, not one", () => {
  const sum = (m, k) => Object.values(m[k]).reduce((a, b) => a + b, 0);
  for (const m of matches) {
    for (const on of ["coral", "stone", "jelly", "pod"]) assert.ok(m.grabs[on] > 5, on);
    assert.ok(m.hits.jelly && m.hits.stone);
    assert.ok(sum(m, "how") === 23);
  }
});
test("light is never made from nothing by a hit", () => {
  const m = createMatch({ seed: 3, players: 2, rules: { motes: 0, pods: 0, stones: 0, corals: 2 } }), [a, b] = m.jellies;
  Object.assign(a, { x: 0, y: 0, vx: 700, vy: 0 }); Object.assign(b, { x: 60, y: 0, vx: 0, vy: 0 });
  m.bodies.filter(o => o.kind === "coral").forEach((c, i) => { c.x = 2000 + i * 200; });
  const all = () => a.light + b.light + m.motes.reduce((s, o) => s + o.light, 0), before = all();
  let hit = null;
  for (let i = 0; i < 20 && !hit; i++) hit = m.step([null, null]).find(e => e.kind === "hit");
  assert.equal(hit.slot, 1); assert.equal(hit.by, 0);
  assert.ok(a.light > 60, "whoever lands it drinks a share");
  assert.ok(all() <= before + 1e-6);
});
test("swimming alone never hurts, and your own speed never hurts you", () => {
  assert.equal(loss(RULES.bite - 1, RULES), 0);
  const fast = { vx: 600, vy: 0, m: 1 }, still = { vx: 0, vy: 0, m: 1 }, met = impact(fast, still, 1, 0);
  assert.equal(met.a, 0); assert.ok(met.b >= 600);
});
test("a throw goes where you point, within a limit, and keeps its speed", () => {
  const j = { x: 0, y: 0 }, b = { x: 50, y: 0, vx: 0, vy: 500 };
  const [vx, vy] = thrown(j, b, [450, 200], RULES);
  assert.ok(Math.abs(Math.atan2(vy, vx) - Math.atan2(200, 400)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(vx, vy) - 500) < 1e-9);
  const back = thrown(j, b, [50, -400], RULES);
  assert.ok(Math.abs(Math.abs(Math.atan2(back[1], back[0]) - Math.PI / 2) - RULES.steer) < 1e-9, "never straight back");
  assert.ok(Math.hypot(...thrown(j, { ...b, vx: 0, vy: 0 }, [400, 0], RULES)) * RULES.stone < RULES.bite, "an unswung stone is harmless");
});
test("two lines on one stone cannot last", () => {
  const m = createMatch({ seed: 3, players: 2, rules: { motes: 0, pods: 0, stones: 1, corals: 2 } }), [a, b] = m.jellies, stone = m.bodies.find(o => o.kind === "stone");
  m.bodies.filter(o => o.kind === "coral").forEach((c, i) => { c.x = 2000 + i * 200; });
  Object.assign(a, { x: -150, y: 0 }); Object.assign(b, { x: 150, y: 0 }); Object.assign(stone, { x: 0, y: 0 });
  let both = 0;
  for (let i = 0; i < 180; i++) { m.step([{ x: 100, y: 0, hold: true }, { x: -100, y: 0, hold: true }]); both += a.line === stone && b.line === stone; }
  assert.ok(both > 10 && both * STEP < RULES.tug + .1, both * STEP + " s");
});
test("the dark puts out a jelly that stays in it, and says so", () => {
  const m = createMatch({ seed: 5, players: 3 });
  let out; for (let i = 0; i < 60 * 40 && !out; i++) { m.jellies[0].x = 6000; out = m.step([]).find(e => e.kind === "out"); }
  assert.equal(out.how, "dark"); assert.equal(out.place, 3);
});
test("skill decides more than chance, and a beginner still gets to play", () => {
  let good = 0, poor = 0, n = 0, lived = 0;
  for (const m of matches) m.cast.forEach((c, i) => {
    if (c.skill > .75) good += m.places[i]; if (c.skill < .25) { poor += m.places[i]; n++; }
  });
  for (let s = 0; s < 4; s++) {
    const m = createMatch({ seed: 80 + s }), rivals = fillRivals(m, { seed: s, human: 0, level: .15, spread: .22 }), me = createRival(m, 0, { style: "grazer", skill: .1, seed: s });
    while (!m.jellies[0].out && !m.winner) m.step(rivals.map((r, i) => i ? r.think() : me.think()));
    lived += m.jellies[0].outAt ?? m.time;
  }
  assert.ok(good < poor, "good " + good / n + ", poor " + poor / n);
  assert.ok(lived / 4 > 35, "a first match lasted " + lived / 4 + " s");
});
test("beginners who only do what the lesson says finish it", () => {
  let done = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const l = createLesson(seed), p = createPupil(l, seed);
    for (let t = 0; t < 60 && !l.done; t += STEP) l.watch([...l.match.step(l.others.map((o, i) => i ? o.think() : p.think()))], STEP);
    done += l.done;
  }
  assert.ok(done >= 7, done + " of 8 finished");
});
test("nobody can lose the lesson, and it speaks to every hand", () => {
  const l = createLesson();
  for (let i = 0; i < 1200; i++) l.watch([...l.match.step([])], STEP);
  assert.equal(l.match.jellies[0].out, false);
  for (const kind of ["mouse", "touch", "keys", "pad"]) assert.ok(l.text(kind).length > 10);
});
test("each gift changes how you move and names its price", () => {
  for (const [id, g] of Object.entries(GIFTS)) {
    assert.ok(g.name && g.does && g.cost && ICONS[id], id);
    assert.notDeepEqual(bend([id]), bend([]), id);
  }
});
test("rivals follow how you do, and a broken record never stops play", () => {
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, r = createRecord(storage), at = r.level();
  r.add({ place: 1, of: 24, outs: 2 }); assert.ok(r.level() > at);
  assert.equal(createRecord(storage).read().wins, 1);
  const high = r.level(); r.add({ place: 24, of: 24, outs: 0 }); assert.ok(r.level() < high);
  kept.set("jj.last-light", "{bad"); assert.equal(createRecord(storage).read().matches, 0);
  const shut = createRecord({ getItem() { throw Error("no"); }, setItem() { throw Error("no"); } }); shut.add({ place: 3, of: 24, outs: 0 }); assert.equal(shut.read().best, 3);
});
test("every ending has a reason and a next goal", () => {
  assert.ok(NAMES.length >= RULES.players && new Set(NAMES).size === NAMES.length);
  for (const how of ["dark", "stone", "coral", "jelly"]) for (const by of [-1, 2]) { assert.ok(cause({ how, by })); assert.ok(advice({ how, by, seconds: 60, outs: 0 })); }
  assert.deepEqual([1, 2, 3, 11, 12, 21, 24].map(ordinal), ["1st", "2nd", "3rd", "11th", "12th", "21st", "24th"]);
  assert.equal(nextGoal({ best: 9, wins: 0 }, { place: 14 }), "Next: reach the last 8.");
  assert.equal(nextGoal({ best: 2, wins: 0 }, { place: 5 }), "Next: be the last light.");
});
test("the game never reaches for the song", () => {
  for (const f of ["game", "life", "sea", "hands", "sound", "rules", "rivals"]) assert.doesNotMatch(readFileSync("public/last-light/" + f + ".mjs", "utf8"), /<audio|getElementById|querySelector\("audio|jamReplay|\.pause\(\)/, f);
});

test("a new finger steers when the first has left, and only then", async t => {
  const on = {}, was = { matchMedia: globalThis.matchMedia, addEventListener: globalThis.addEventListener };
  globalThis.matchMedia = () => ({ matches: true }); globalThis.addEventListener = () => {};
  t.after(() => Object.assign(globalThis, was));
  const { createHands } = await import("./public/last-light/hands.mjs");
  const el = { addEventListener: (n, f) => { on[n] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const hands = createHands(el, { place: () => [0, 0], near: () => true });
  const touch = (kind, pointerId, x, timeStamp) => on["pointer" + kind]({ target: el, preventDefault() {}, pointerType: "touch", pointerId, clientX: x, clientY: 0, timeStamp });
  const read = () => { const { x, hold, burst } = hands.read(); return [x, hold, burst]; };
  touch("down", 1, 50, 0); assert.deepEqual(read(), [50, true, false]);
  touch("down", 2, 90, 300); assert.deepEqual(read(), [50, true, true]);
  touch("up", 1, 50, 600); assert.deepEqual(read(), [50, false, false]);
  touch("down", 3, 70, 900); assert.deepEqual(read(), [70, true, false]);
  touch("cancel", 3, 70, 950); assert.equal(read()[1], false);
  touch("down", 4, 30, 1200); assert.deepEqual(read(), [30, true, false]);
});
