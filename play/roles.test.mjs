// One colour has one meaning in a game, and everybody who has a score has a name beside it, from ./kit/roles.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { openPage } from "./glass.mjs";
import { LESSON, PLAYED, rolesOf } from "./kit/roles.mjs";
import { GAMES } from "./next/games.mjs";
import { lens } from "./next/take-me-with-you/lens.mjs";
import { course, ocean } from "./next/take-me-with-you/rules.mjs";
import { tell } from "./next/take-me-with-you/signals.mjs";

// How different two colours look (OKLab). Two that are nearer than this are taken for one: the ring around a hand
// and the scarf of Jade in Take Me With You were .05 apart, and people asked what the green rings had to do with Jade.
// Whoever has eyes without one of the three kinds of cones sees fewer colours. These say which ones, in linear light (Machado and others, 2009).
const EYES = {
  "red-blind": [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  "green-blind": [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]],
  "blue-blind": [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602], [.004733, .691367, .3039]],
};
const NEAR = .065, linear = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
function lab(hex, eye) {
  const n = parseInt(hex.slice(1), 16), light = [n >> 16, n >> 8 & 255, n & 255].map(linear), [r, g, b] = eye ? EYES[eye].map(row => Math.max(0, Math.min(1, row.reduce((sum, v, i) => sum + v * light[i], 0)))) : light, l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
// In Take Me With You two signs mean what the lesson means by the same colour: here a move is asked for, and this one is right.
const SAME = ["rise order", "moon good"];
function doubles({ who, ...more }, around = LESSON, eye) {
  const all = Object.entries({ ...around, ...Object.fromEntries(who.map(it => [it.name, it.colour])), ...more }), found = [];
  all.forEach(([a, x], i) => all.slice(0, i).forEach(([b, y]) => { if (Math.hypot(...lab(x, eye).map((v, k) => v - lab(y, eye)[k])) < NEAR && !SAME.includes(a + " " + b)) found.push(a + " " + b); })); return found;
}
// Second Splash has a lesson of its own.
const around = id => id === "secondsplash" ? {} : LESSON;

for (const id of PLAYED) test(id + ": no colour stands for two things", () => assert.deepEqual(doubles(rolesOf(id), around(id)), []));

// Fewer colours cannot keep all of them apart, so each one also has a sign that needs no colour, and two that look
// alike must not have the same one. People have none but their name at the score, which is not on their body in the sea: so they
// stay apart for all eyes. The tests under this one look for the signs on the glass.
const SIGN = { order: "words", wrong: "words", good: "words with a burst", hand: "a hand", pass: "a ring of dashes", moon: "two rings and a big star", rise: "a ring and a star", fall: "a ring and a small star" };
const alike = (roles, eye, sign = SIGN) => doubles(roles, LESSON, eye).filter(pair => { const [a, b] = pair.split(" ").map(it => sign[it] ?? "a person"); return a === b; });
// Second Splash has two pairs of rivals and one with the player that some eyes take for one. Its next version is to part them. No more may come.
const KNOWN = { "red-blind": [], "green-blind": ["Blue Violet"], "blue-blind": ["Rose Red", "Jade You"] };
for (const eye of Object.keys(EYES)) test("for " + eye + " eyes no two things with the same colour have the same sign", () => {
  for (const id of PLAYED) assert.deepEqual(id === "secondsplash" ? doubles(rolesOf(id), {}, eye).filter(pair => !KNOWN[eye].includes(pair)) : alike(rolesOf(id), eye), [], id);
});
test("the check for other eyes notices an opening like the praise without its dashes, and two rivals who only differ in red and green", () => {
  assert.deepEqual(alike(rolesOf("byabreath"), "red-blind", { ...SIGN, pass: SIGN.good }), ["pass good"]);
  const pair = { who: [{ name: "You", colour: "#6dff9a" }, { name: "Red", colour: "#ffe27a" }] }; assert.deepEqual(alike(pair), []); assert.deepEqual(alike(pair, "red-blind"), ["Red You"]);
});
test("the opening is the only ring of dashes, and praise alone has a burst", async () => {
  let clock = 0; const page = await openPage(new URL("./next/by-a-breath/page.mjs?signs", import.meta.url).href, { newcomer: true, performance: { now: () => clock } });
  for (let i = 0; i < 40; i++) { clock += 1000 / 60; page.frame(); }
  const { made } = page, dashed = made.filter(it => it.facts["stroke-dasharray"]), { pass } = rolesOf("byabreath"); assert.deepEqual(dashed.map(it => [it.tagName, it.facts.stroke]), [["POLYGON", pass]]); assert.equal(made.filter(it => it.facts.stroke === pass).length, 1);
  assert.deepEqual(made.filter(it => it.tagName === "CIRCLE" && it.facts.stroke === LESSON.good).length, 1);
});
test("in Take Me With You the moon, a way up and a way down have each a sign of their own size, and only the moon a second ring", () => {
  const seen = {};
  for (const [way, y, vy, up] of [["fall", 17, -3, 5], ["rise", 11, 10, 5], ["moon", 11, 20, 5]]) {
    const s = ocean(50), [p, b] = s.bodies; s.awake = true; s.bodies.length = 2; Object.assign(p, { x: s.moon, y: 16, vx: 0, vy: up }); Object.assign(b, { x: s.moon + .8, y, vx: 0, vy }); s.focus = b.id; assert.equal(course(s, b), way);
    let lines = 0, star = 0; const hand = { x: 200, y: 400 }, g = { disc() {}, line() { lines++; }, tri(x0, y0, x1, y1) { star = Math.max(star, Math.abs(y1 - y0)); } }; tell(g, s, { ...lens(s, 400, 720) }, { b, hand, k: 30 }, 0); seen[way] = { lines, star };
  }
  assert.ok(seen.fall.star < .6 * seen.rise.star && seen.rise.star < .8 * seen.moon.star, JSON.stringify(seen)); assert.ok(seen.moon.lines > seen.rise.lines && seen.rise.lines === seen.fall.lines, JSON.stringify(seen));
});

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
  const tags = page.made.filter(it => it.className === "who" && it.style.display !== "none").map(it => ({ name: it.textContent.replace(/ [\d.]+ m( ahead)?$/, ""), colour: it.style.color }));
  if (id === "hitch") return assert.match(source(id), /score\.children\]\.forEach\(\(team, ?i\) ?=> ?names\.name\(team, ?i\)\)/);
  // Some practices have nobody else in them, and no score yet.
  if (!newcomer) assert.ok(tags.length > 1, "nobody has a name"); if (tags.length) assert.deepEqual(tags[0], who[0]);
  for (const tag of tags) assert.deepEqual(tag, who.find(it => it.name === tag.name));
});
test("in Unfell the name of whoever has the turn shines, and there is no fourth mark beside the three lamps", async () => {
  const page = await openPage(new URL("./next/unfell/page.mjs?turn", import.meta.url).href), { shoreLight } = await import("./next/unfell/light.mjs"), { invitation, arc } = await import("./next/unfell/invite.mjs"), seen = new Set();
  page.down(120); page.up(120);
  for (let i = 0; i < 900; i++) {
    if (i === 300) { const g = invitation(page.playing.s); page.down(g.x, g.y); for (let k = 1; k <= 40; k++) { page.move(g.x + g.dx * k / 40, g.y + arc(g.dy, k / 40)); page.frame(); } page.up(g.x + g.dx, g.y + g.dy); }
    page.frame(); const names = page.made.filter(it => it.className === "who"); if (!names.length) continue;
    const lit = shoreLight(page.playing.s); assert.deepEqual(names.map(it => [it.textContent, it.dataset.lit]), [["You", lit ? "no" : "yes"], ["Violet", lit ? "yes" : "no"]]); seen.add(lit);
  }
  assert.equal(seen.size, 2); assert.doesNotMatch(readFileSync(new URL("./next/unfell/knots.mjs", import.meta.url), "utf8"), /, 698/);
});
