// One colour has one meaning in a game, and everybody who has a score has a name beside it, from ./kit/roles.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { openPage } from "./glass.mjs";
import { LESSON, PLAYED, rolesOf } from "./kit/roles.mjs";
import { GAMES } from "./next/games.mjs";

// How different two colours look (OKLab). Two that are nearer than this are taken for one: the ring around a hand
// and the scarf of Jade in Take Me With You were .05 apart, and people asked what the green rings had to do with Jade.
const NEAR = .065, linear = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
function lab(hex) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(linear), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
// In Take Me With You two signs mean what the lesson means by the same colour: here a move is asked for, and this one is right.
const SAME = ["rise order", "moon good"];
function doubles({ who, ...more }, around = LESSON) {
  const all = Object.entries({ ...around, ...Object.fromEntries(who.map(it => [it.name, it.colour])), ...more }), found = [];
  all.forEach(([a, x], i) => all.slice(0, i).forEach(([b, y]) => { if (Math.hypot(...lab(x).map((v, k) => v - lab(y)[k])) < NEAR && !SAME.includes(a + " " + b)) found.push(a + " " + b); })); return found;
}
// Second Splash has a lesson of its own.
const around = id => id === "secondsplash" ? {} : LESSON;

for (const id of PLAYED) test(id + ": no colour stands for two things", () => assert.deepEqual(doubles(rolesOf(id), around(id)), []));

test("the check on the colours notices a hand in the colour of a rival, a goal in that of the rival, and praise in that of the player", () => {
  assert.deepEqual(doubles({ ...rolesOf("takeme"), rise: "#80ffe3" }), ["rise Jade"]);
  assert.deepEqual(doubles({ ...rolesOf("byabreath"), pass: "#ff9a7d" }), ["pass Red"]);
  assert.deepEqual(doubles({ who: [{ name: "You", colour: "#ffe27a" }] }), ["You good", "You hand"]);
});

const NEW = PLAYED.filter(id => id !== "secondsplash"), source = id => { const at = new URL("./next/" + GAMES[id].folder + "/", import.meta.url); return readdirSync(at).filter(name => name.endsWith(".mjs") && !name.includes(".test.")).map(name => readFileSync(new URL(name, at), "utf8")).join("\n"); };
// A note of the page that brings a colour of its own, such as lesson.why("Red +1", here, "#f00").
const own = text => [...text.matchAll(/lesson\.why\([^\n]*?["'`]#[0-9a-f]{3,8}/gi)].map(it => it[0]);
test("no page writes a colour of its own beside what somebody did", () => {
  for (const id of NEW) assert.deepEqual(own(source(id)), [], id);
  assert.equal(own('lesson.why("Red +1", e, e.side ? "#ffb27a" : "#fff");').length, 1);
});

// Second Splash shows its score in a way of its own, and takes only names and colours from the list.
// An element that shows a score has its name from the start, and a painted score gets one with the picture.
for (const id of NEW) for (const newcomer of [false, true]) test(id + ": in the " + (newcomer ? "practice" : "match") + " your score has your name and every rival's has theirs", async () => {
  let clock = 0; const { who } = rolesOf(id), page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?named" + newcomer, import.meta.url).href, { newcomer, performance: { now: () => clock } });
  for (let i = 0; i < 40; i++) { clock += 1000 / 60; page.frame(); }
  const tags = page.made.filter(it => it.className === "who" && it.style.display !== "none").map(it => ({ name: it.textContent.replace(/ \d+ m$/, ""), colour: it.style.color }));
  if (id === "hitch") return assert.match(source(id), /score\.children\]\.forEach\(\(team, ?i\) ?=> ?names\.name\(team, ?i\)\)/);
  // Some practices have nobody else in them, and no score yet.
  if (!newcomer) assert.ok(tags.length > 1, "nobody has a name"); if (tags.length) assert.deepEqual(tags[0], who[0]);
  for (const tag of tags) assert.deepEqual(tag, who.find(it => it.name === tag.name));
});
