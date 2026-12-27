// The big score: White against the rival who leads, and never ahead of the gold that flies to it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { figures, leader } from "./figures.mjs";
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
  const all = groups(3), it = figures(all, true); for (const i of [0, 1, 2]) it.fill(i, []);
  it.show([1, 1, 2], () => 0); assert.deepEqual(all.map(o => o.classList.contains("lead")), [false, false, true]);
  it.show([4, 1, 2], () => 0); assert.deepEqual(all.map(o => o.classList.contains("near")), [true, false, false]);
  it.show([0, 0, 0], () => 0); assert.deepEqual(all.map(o => o.classList.contains("lead")), [false, true, false], "a new race starts with the old leader");
});

test("the number changes when the gold arrives, one for each piece", () => {
  const [mine] = [groups(1)].flat(), it = figures([mine], false), marks = [0, 1, 2].map(() => Object.assign(document.createElement("i"), { getBoundingClientRect: () => ({ left: 90, top: 50, width: 7, height: 5 }) }));
  it.fill(0, marks); const flying = flights(document.createElement("div"), (_, j) => marks[j], false), read = [];
  flying.send(0, { x: 200, y: 500 }, 1, 3, 0, "#fff");
  for (let t = 0; t < 3 * AIR; t++) { flying.draw(t, 390); it.show([3], flying.due); const now = mine.own.at(-1).innerHTML; if (now !== read.at(-1)?.now) read.push({ now, t }); }
  assert.equal(read.length, 3, "not one after the other"); assert.equal(read[1].t, AIR); assert.ok(read[2].t > AIR);
});

const race = () => { const s = start(5, { level: 2, tide: 2 }); step(s); return s; };
test("the numbers let gold through that lies under them, and only then", () => {
  const all = groups(3), it = figures(all, true), s = race(), at = g => ({ x: 150 + 3 * g.x, y: 280 + 5 * g.y });
  all.forEach((o, i) => { o.getBoundingClientRect = () => ({ left: 100 + 40 * i, top: 5, width: 40, height: 60 }); it.fill(i, []); }); it.show([0, 0, 0], () => 0);
  assert.equal(it.low, 65, "right after a catch the score has no height, and a sign lies on it"); it.fill(1, []); assert.equal(it.low, 65);
  const p = at(shoal(s)), move = (x, y) => g => ({ x: at(g).x - p.x + x, y: at(g).y - p.y + y });
  assert.ok(it.over(s, move(140, 40), 300, 560)); assert.ok(!it.over({ ...s, grounds: [s.grounds[0], s.grounds[0]] }, move(140, 300), 300, 560));
  assert.deepEqual(all.map(o => o.classList.contains("none")), [true, true, true]); it.fill(2, [Object.assign(document.createElement("i"), { className: "full" })]);
  assert.ok(!all[2].classList.contains("none"));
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
  const x = parseFloat(praise.style.left), y = parseFloat(praise.style.top); assert.ok(look()); assert.ok(!look({ x, y }), "it stays under the finger"); assert.ok(!look(), "it comes back");
  s.tick += Math.ceil(PRAISE * 120); assert.ok(!look());
});

test("a word stands over the finger, and goes elsewhere when the fish is there", () => {
  const say = document.querySelector("#say"), s = race(), screen = p => ({ x: 150 + 3 * p.x, y: 280 + 5 * p.y }), tell = teller({ screen }, true), at = finger => { tell.draw({ s, waiting: 0, word: "Let go!", pass: true, finger }); return parseFloat(say.style.top); };
  s.grounds = s.grounds.map(g => ({ ...g, a: Math.PI / 2 })); Object.assign(s.players[0], { x: 0, y: 40 }); assert.equal(at({ x: 150, y: 330 }), 252);
  Object.assign(s.players[0], { x: 0, y: -20 }); const y = at({ x: 150, y: 260 }); assert.ok(Math.abs(y - 180) > 50 && Math.abs(y - 260) > 50, `it lies at ${y}`);
});

test("one catch from the end a heart beats, lower for a rival, and a rival's four is heard", () => {
  const s = race(), hear = (score, tick, events = []) => { const all = []; Object.assign(s, { score, tick, events }); strikes(s, false, (name, gain, rate) => all.push({ name, rate })); return all; };
  assert.deepEqual(hear([3, 3, 3], BEAT), []); const mine = hear([4, 0, 0], BEAT), his = hear([4, 4, 0], BEAT); assert.equal(mine.length, 2); assert.ok(his[0].rate < mine[0].rate);
  assert.deepEqual(hear([4, 0, 0], BEAT + 1), []); const e = [{ kind: "scatter", who: 1, x: 0, y: 0 }];
  assert.equal(hear([0, 4, 0], BEAT + 1, e).length, hear([0, 3, 0], BEAT + 1, e).length + 1);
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

test("what moves over the sea moves by place, size and opacity alone", async () => {
  const { readFile, readdir } = await import("node:fs/promises"), here = new URL(".", import.meta.url), page = await readFile(new URL("index.html", here), "utf8");
  const free = new Set(["scale", "translate", "rotate", "transform", "opacity"]), frames = [...page.matchAll(/@keyframes (\w+)\{((?:[^{}]*\{[^{}]*\})*)\}/g)];
  assert.ok(frames.length > 4);
  for (const [, name, body] of frames) for (const [, rules] of body.matchAll(/\{([^{}]*)\}/g))
    for (const rule of rules.split(";").filter(Boolean)) assert.ok(free.has(rule.split(":")[0].trim()), name + " moves " + rule);
  // The score and the flying gold change all the time, so nothing filters them either.
  for (const [, who, rules] of page.matchAll(/^((?:output|#white|\.lead|\.near|#flights)[^{}]*)\{([^{}]*)\}/gm)) assert.doesNotMatch(rules, /filter/, who);
  for (const file of (await readdir(here)).filter(f => /^(?!.*test).*\.mjs$/.test(f)))
    assert.doesNotMatch(await readFile(new URL(file, here), "utf8"), /style\.(filter|boxShadow|textShadow)|style\.backdropFilter/, file);
});
