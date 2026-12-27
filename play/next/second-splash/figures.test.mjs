// The big score: White against the rival who leads, and never ahead of the gold that flies to it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { CLOSE, figures, leader } from "./figures.mjs";
import { AIR, flights } from "./flights.mjs";
import { ease, PRAISE } from "./lesson.mjs";
import { start, step } from "./rules.mjs";
import { skill } from "./lesson.mjs";
import { teacher } from "./teacher.mjs";
import { migration, schools, shoal } from "./shoal.mjs";
import { teller } from "./tell.mjs";
import { BEAT, strikes } from "./voices.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
const { fry } = await import("./fry.mjs");
const groups = n => Array.from({ length: n }, () => Object.assign(document.createElement("output"), { replaceChildren(...all) { this.own = all; } }));

test("the number belongs to the rival who leads, and drawing level does not take it", () => {
  assert.equal(leader([0, 0, 0]), 1); assert.equal(leader([4, 1, 2, 0]), 2, "White is not his own rival");
  assert.equal(leader([0, 2, 2], 1), 1); assert.equal(leader([0, 2, 2], 2), 2); assert.equal(leader([0, 2, 3], 1), 2);
  const all = groups(3), it = figures(all, true);
  it.show([1, 1, 2], () => 0); assert.deepEqual(all.map(o => o.classList.contains("lead")), [false, false, true]);
  it.show([4, 1, 2], () => 0); assert.deepEqual(all.map(o => o.classList.contains("near")), [true, false, false]);
  it.show([0, 0, 0], () => 0); assert.deepEqual(all.map(o => o.classList.contains("lead")), [false, true, false], "a new race starts with the old leader");
});

test("the number changes when the gold arrives, one for each piece", () => {
  const [mine] = groups(1), it = figures([mine], false), flying = flights(document.createElement("div"), () => ({ left: 90, top: 50, width: 7, height: 5 }), false), read = [];
  flying.send(0, () => ({ x: 200, y: 500 }), 3, 0);
  for (let t = 0; t < 3 * AIR; t++) { flying.draw(t, 390); it.show([3], flying.due); const now = mine.own.at(-1).innerHTML; if (now !== read.at(-1)?.now) read.push({ now, t }); }
  assert.equal(read.length, 4, "not one after the other"); assert.equal(read[1].t, AIR); assert.ok(read[2].t > AIR);
});

test("only White, the rival who leads and whoever is close to winning have a number", () => {
  const all = groups(4), it = figures(all, true), box = who => ({ left: 40 * who, top: 5, width: 40, height: 40 });
  all.forEach((o, i) => { o.getBoundingClientRect = () => box(i); o.own[0].getBoundingClientRect = () => ({ of: i }); });
  const none = () => all.map(o => o.classList.contains("none"));
  it.show([0, 2, CLOSE - 1, 1], () => 0); assert.deepEqual(none(), [false, false, true, true]);
  it.show([0, 4, CLOSE, 1], () => 0); assert.deepEqual(none(), [false, false, false, true]);
  // A small catch has no number to fly to. Whoever takes the lead with it changes the big one.
  assert.equal(it.target(3, [0, 4, 3, 2]), null); assert.equal(it.target(2, [0, 4, 4, 1]).of, 2); assert.equal(it.target(2, [0, 4, 5, 1]).of, 1); assert.equal(it.target(0, [1, 4, 3, 1]).of, 0);
});

const race = () => { const s = start(5, { level: 2, tide: 2 }); step(s); return s; };
test("the numbers let gold through that lies under them, also after the phone was turned", () => {
  const turned = [], was = globalThis.addEventListener; globalThis.addEventListener = (type, f) => type === "resize" && turned.push(f);
  const all = groups(3), it = figures(all, true), s = race(), at = g => ({ x: 150 + 3 * g.x, y: 280 + 5 * g.y }); globalThis.addEventListener = was; let left = 100;
  all.forEach((o, i) => { o.getBoundingClientRect = () => ({ left: left + 40 * i, top: 5, width: 40, height: 60 }); }); it.show([0, 0, 0], () => 0); it.reset();
  assert.equal(it.low, 65, "right after a catch the score has no height, and a sign lies on it");
  const p = at(shoal(s)), move = (x, y) => g => ({ x: at(g).x - p.x + x, y: at(g).y - p.y + y });
  assert.ok(it.over(s, move(140, 40), 300, 560)); assert.ok(!it.over({ ...s, grounds: [s.grounds[0], s.grounds[0]] }, move(140, 300), 300, 560));
  left = 400; assert.ok(it.over(s, move(140, 40), 300, 560)); turned.forEach(f => f()); assert.ok(!it.over(s, move(140, 40), 300, 560), "it still looks where the numbers were before");
});

test("gold that cannot be eaten yet does not stand there as if it could", () => {
  const s = start(5, { level: 4, tide: 2 }), school = fry(), [fish] = school.group.children; let swimming = 0;
  const near = g => { let n = 0; for (let j = 0; j < fish.count; j++) if (Math.hypot(fish.instanceMatrix.array[16 * j + 12] - g.x, fish.instanceMatrix.array[16 * j + 13] + g.y) < 9) n++; return n; };
  school.draw(s, 0, null, 844); assert.equal(schools(s).length, 2); for (const g of schools(s)) assert.ok(near(g) >= 5, "gold to eat is missing");
  s.players[0].ate = 0; s.grounds = s.grounds.map((g, i) => i ? { ...g, run: { a: g.a + 2, tick: s.tick, side: -1, loose: true } } : g);
  for (let t = 0; t < 200; t++) { const g = shoal(s, 1), m = migration(s, g); if (!m || m.part > .5) break; school.draw(s, 0, null, 844); assert.equal(near(g), 0, `at ${m.part}`); swimming++; s.tick++; }
  assert.ok(swimming > 10);
});

test("praise is gone within .8 s at full speed, and never lies over White, the gold or the finger", () => {
  assert.equal(ease({ kind: "right", tick: 0 }, 1), 1); assert.ok(ease({ kind: "wrong", tick: 0 }, 1) < .6); assert.ok(PRAISE <= .8);
  const praise = document.querySelector("#praise"), layer = document.querySelector("#show"); layer.clientWidth = 300; layer.clientHeight = 560;
  const s = race(), screen = p => ({ x: 150 + 3 * p.x, y: 280 + 5 * p.y }), tell = teller({ screen }, true), verdict = { kind: "right", big: true, say: "Second splash!", x: 0, y: 0, tick: s.tick };
  const look = finger => { tell.draw({ s, waiting: 0, verdict, word: "", finger }); return !praise.hidden; };
  Object.assign(s.players[0], { x: 0, y: 20 }); assert.ok(look()); assert.equal(praise.textContent, "Second splash!");
  const [x, y] = praise.style.transform.match(/-?[\d.]+/g).map(Number); assert.ok(look()); assert.ok(!look({ x, y }), "it stays under the finger"); assert.ok(!look(), "it comes back");
  s.tick += Math.ceil(PRAISE * 120); assert.ok(!look());
});

test("a word stands over the finger, and goes elsewhere when the fish is there", () => {
  const say = document.querySelector("#say"), s = race(), screen = p => ({ x: 150 + 3 * p.x, y: 280 + 5 * p.y }), tell = teller({ screen }, true), at = finger => { tell.draw({ s, waiting: 0, word: "Let go!", pass: true, finger }); return Number(say.style.transform.match(/-?[\d.]+/g)[1]); };
  s.grounds = s.grounds.map(g => ({ ...g, a: Math.PI / 2 })); Object.assign(s.players[0], { x: 0, y: 40 }); assert.equal(at({ x: 150, y: 330 }), 252);
  Object.assign(s.players[0], { x: 0, y: -20 }); const y = at({ x: 150, y: 260 }); assert.ok(Math.abs(y - 180) > 50 && Math.abs(y - 260) > 50, `it lies at ${y}`);
});

test("what to do with the gold stands whole on the glass, also beside a fish at its edge", () => {
  const say = document.querySelector("#say"), layer = document.querySelector("#show"), s = start(5, { level: 4, tide: 1, home: true });
  for (const w of [360, 390, 430]) for (const x of [4, w - 4]) {
    layer.clientWidth = w; layer.clientHeight = 2 * w; const tell = teller({ screen: p => p === s.players[1] ? { x, y: .4 * w } : { x: w / 2, y: 1.9 * w } }, true);
    tell.draw({ s, waiting: 0, word: "", task: { did: "ram", who: 1 } }); assert.equal(say.textContent, "Ram Red!");
    // Measured: a letter is up to .66 of its size wide, and the plate has 13 at each end.
    const at = Number(say.style.transform.match(/-?[\d.]+/)[0]), half = 13 + 8 * .33 * Math.max(22, .062 * w); assert.ok(at - half >= 0 && at + half <= w, `cut off at ${at} of ${w}`);
  }
  layer.clientWidth = 300; layer.clientHeight = 560;
});

test("what the sea says of the score stays in its place, whole, and out of White's way", () => {
  const shout = document.querySelector("#call"), layer = document.querySelector("#show"), s = start(5, { level: 4, home: true }), screen = p => ({ x: 195 + 3 * p.x, y: 422 + 5 * p.y });
  layer.clientWidth = 390; layer.clientHeight = 844; s.grounds = s.grounds.map(g => ({ ...g, a: Math.PI / 2 }));
  const place = () => shout.style.transform.match(/-?[\d.]+/g).slice(0, 2).map(Number);
  // He flies over the middle, where it would stand if he were not there.
  const said = f => { Object.assign(s.players[0], { x: 0, y: 60, vx: 0, vy: 0, wet: true }, f); const tell = teller({ screen }, true), call = { kind: "last", who: 4, text: "Jade needs one!", tick: s.tick }, draw = () => { tell.draw({ s, waiting: 0, word: "", call }); return place(); }; const at = draw(); s.tick += 60; assert.deepEqual(draw(), at, "it moves about"); return at; };
  const [x, y] = said({}); assert.ok(x - 15 * .33 * .082 * 390 > 0 && x + 15 * .33 * .082 * 390 < 390, `cut off at ${x}`);
  const over = { x: (x - 195) / 3, y: (y - 422) / 5 }, [, now] = said({ ...over, y: over.y - 30, vx: 0, vy: 60, wet: false }); assert.ok(Math.abs(now - y) > 50, "he flies into the words");
  layer.clientWidth = 300; layer.clientHeight = 560;
});

test("one catch from the end a heart beats, lower for a rival, and a rival's four is heard", () => {
  const s = race(), hear = (score, tick, events = []) => { const all = []; Object.assign(s, { score, tick, events }); strikes(s, false, (name, gain, rate) => all.push({ name, rate })); return all; };
  assert.deepEqual(hear([3, 3, 3], BEAT), []); const mine = hear([4, 0, 0], BEAT), his = hear([4, 4, 0], BEAT); assert.equal(mine.length, 2); assert.ok(his[0].rate < mine[0].rate);
  assert.deepEqual(hear([4, 0, 0], BEAT + 1), []); const e = [{ kind: "scatter", who: 1, x: 0, y: 0 }];
  assert.equal(hear([0, 4, 0], BEAT + 1, e).length, hear([0, 3, 0], BEAT + 1, e).length + 1);
  // From two to four in one tick is one string, not two.
  const low = all => { const deep = Math.min(...all.map(q => q.rate)); return all.filter(q => q.rate === deep).length; };
  assert.equal(low(hear([0, 4, 0], BEAT + 1, [e[0], { ...e[0] }])), 1);
});

test("the next gold in a race for one school is a shadow, not a second one to eat", () => {
  const s = race(), school = fry(), [fish] = school.group.children; assert.equal(schools(s).length, 1);
  for (const leader of [null, 1]) { school.draw(s, 0, null, 844, leader); const light = Array.from({ length: fish.count }, (_, j) => fish.instanceColor.array[3 * j]); assert.ok(Math.min(...light.slice(0, 5)) > 1); assert.ok(Math.max(...light.slice(5)) < .15); }
});

test("who comes to the night with a won season is told of his own wave, once, and of nothing else", () => {
  const s = start(5, { level: 1, tide: 2 }); step(s); const teach = teacher(null, true);
  teach.reset(s, { level: 1, fresh: 2 }); assert.ok(teach.on && teach.shows, "a newcomer is taught");
  teach.reset(s, { level: 1, fresh: 2, knows: true }); assert.ok(!teach.on && !teach.shows && !teach.hand);
  const f = s.players[0]; f.hand = { dx: 0, dy: 0 }; Object.assign(f, { from: 0, kick: 20 }); assert.equal(skill(s, []), null);
  f.ring = { a: f.a, tick: s.tick }; f.lit = true; assert.equal(skill(s, []), f); assert.equal(skill(s, ["ring"]), null);
  const bite = { kind: "scatter", who: 0, x: 0, y: 0, n: 0, second: true }, leap = { kind: "leap", who: 0, x: f.x, y: f.y, from: 0, kick: 20 };
  const said = () => { teach.tick(s, [leap]); return teach.tick(s, [bite]); };
  assert.equal(said().say, "Second splash!"); assert.ok(teach.skills.includes("ring")); assert.equal(said(), null);
});
