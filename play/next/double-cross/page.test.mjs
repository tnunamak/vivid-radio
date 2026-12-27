import assert from "node:assert/strict";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { along } from "../../kit/lesson.mjs";

// This phone has met a cut before, so its matches follow each other without a word about it.
const knows = ["lab:progress:doublecross", { cut: 1, v: 1 }].map(q => typeof q === "string" ? q : JSON.stringify(q));
const phone = (...rows) => { const kept = new Map(rows); return { kept, getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) }; };
async function open(name, disk, more = {}) {
  let clock = 0; const page = await openPage(new URL("./page.mjs?" + name, import.meta.url).href, { performance: { now: () => clock }, localStorage: disk, ...more });
  const run = ms => { for (const end = clock + ms; clock < end;) { clock += 1000 / 60; page.frame(); } };
  // A short touch begins a match, and this score ends it at the next step.
  const end = (you, red) => { page.down(195, 450); page.up(195, 450); run(100); const { s } = page.playing, { level } = s; assert.ok(s.tick && !s.over, "no match"); s.score = [you, red]; run(400); assert.ok(s.over); return level; };
  run(500); return { page, run, end };
}

test("a win goes one level up, two losses in a row go one down, a draw goes nowhere, and the phone remembers it", async () => {
  const disk = phone(knows), it = await open("levels", disk), W = [21, 3], L = [3, 21], D = [21, 21];
  const levels = [W, W, L, D, L, L, W, L, W].map(q => it.end(...q)); assert.deepEqual(levels, [1, 2, 3, 3, 3, 2, 2, 3, 3]);
  assert.equal((await open("levels-later", disk)).end(...L), 4); // A loss before a win does not count any more.
  const top = await open("levels-top", phone(knows, ["lab:level:doublecross", "7"])); assert.deepEqual([W, L, L, L].map(q => top.end(...q)), [7, 7, 7, 6]);
  const low = await open("levels-low", phone(knows)); assert.deepEqual([L, L, L].map(q => low.end(...q)), [1, 1, 1]);
});

test("an address that names a level always plays that one and keeps nothing", async () => {
  const disk = phone(["lab:level:doublecross", "3"]), it = await open("fixed", disk, { search: "?seed=5&quiet&level=5" }), before = [...disk.kept];
  assert.deepEqual([[21, 0], [0, 21], [0, 21]].map(q => it.end(...q)), [5, 5, 5]); assert.deepEqual([...disk.kept], before);
});

test("Red breaks no line of somebody who has never broken one, and the first break is remembered", async () => {
  const disk = phone(), { page, run } = await open("shy", disk); assert.equal(page.playing.s.shy, true);
  page.down(195, 450); run(50); const { s } = page.playing, [me, red] = s.needles;
  // Red has a long line across the way of this swimmer.
  const y = me.y - 60, end = me.x + 110; red.wake = Array.from({ length: 91 }, (_, i) => ({ x: end - 360 + i * 4, y, d: i * 4 })); Object.assign(red, { x: end, y, tx: end, ty: y });
  for (let i = 0; i < 40 && !s.broke; i++) { page.move(me.x, me.y - 90); run(17); }
  assert.ok(s.broke, "nothing broke"); page.up(me.x, me.y); run(400); page.again(); assert.equal(page.playing.s.shy, false);
  assert.equal((await open("shy-later", disk)).page.playing.s.shy, false);
});

test("the first visit: a ring, then a cut whose fish stay free, and after that Red may cut too", async () => {
  const disk = phone(), { page, run } = await open("teach", disk, { newcomer: true }), { picture } = await import("./page.mjs?teach"), { path } = await import("./first.mjs"), told = page.playing.lesson, right = () => told.filter(r => r.what === "right").length;
  const does = cut => { // What the hand has shown, by a finger. The practice sea is told by its lines: the match itself waits outside.
    run(3200); page.down(200); page.up(200); // The first touch puts the hand away.
    const s = { ...picture(), cut }, way = path(s); let last = way[0], t = 0; page.down(last.x, last.y); for (let q; (q = along(way, t))?.down; t += 16) { page.move(q.x, q.y); last = q; run(16); } page.up(last.x, last.y); run(100);
  };
  does(false); assert.equal(right(), 1, told.map(r => r.what).join()); run(1700); assert.ok([...picture().whose.values()].filter(side => side === 1).length > 2, "Red has fish to lose"); assert.equal(page.playing.s.shy, true);
  does(true); assert.equal(right(), 2, told.map(r => r.what).join()); for (let i = 0; i < 12; i++) { run(100); if (told.at(-1).what === "right") assert.equal(picture().whose.size, 0, "a fish that went free is somebody's again"); }
  run(3000); assert.equal(told.filter(r => r.what === "done").length, 1); assert.equal(page.playing.s.shy, false); assert.ok([...disk.kept].some(([k, v]) => k.endsWith("progress:doublecross") && JSON.parse(v).cut === 1));
});

test("whoever plays a whole match without any cut sees Red's before the second one, and that match waits for a touch", async () => {
  const disk = phone(), { page, run, end } = await open("second", disk), told = page.playing.lesson; end(3, 21);
  page.down(195, 450); page.up(195, 450); const { s } = page.playing; assert.ok(!s.over && !s.shy); const words = new Set();
  for (let i = 0; i < 60; i++) { run(100); for (const q of page.made) if (q.style.display !== "none" && /Red/.test(q.textContent)) words.add(q.textContent); }
  assert.ok(words.has("Red cuts too!") && words.has("Red cut your line!"), [...words].join()); assert.equal(s.tick, 0, "the match ran under it"); assert.equal(told.length, 0);
  page.down(195, 450); run(100); assert.ok(page.playing.s === s && s.tick > 0); page.up(195, 450); s.score = [3, 21]; run(400);
  page.down(195, 450); run(100); assert.ok(page.playing.s !== s && page.playing.s.tick > 0, "the third match waited too"); page.up(195, 450);
  // The button for another match shows it as well, and half way through a match it does not.
  const other = await open("second-button", phone()); other.end(3, 21); other.page.again(); assert.equal(other.page.playing.s.shy, false);
  const half = await open("second-half", phone()); half.page.down(195, 450); half.run(100); half.page.up(195, 450); half.page.again(); assert.equal(half.page.playing.s.shy, true);
});
