// What surrounds a race: the name that a flight writes, the chain of hands, and what a lost race was missing.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { openPage } from "../../glass.mjs";
import { consentOf } from "../../kit/consent.mjs";
import { shelfOf } from "../../kit/shelf.mjs";
import { GAMES } from "../games.mjs";
import { MOONS, RACES, both, held, joined, moonOf, read, seat } from "./chain.mjs";
import { altitude } from "./meeting.mjs";
import { missed } from "./missed.mjs";
import { WORDS } from "./missing.mjs";
import { NAME } from "./name.mjs";
import { ripe } from "./signals.mjs";
import { FULL, LEAVES, SHORT } from "./title.mjs";

let pages = 0;
async function open(keep = new Map(), more = {}) {
  let clock = 1000; const page = await openPage(new URL("./page.mjs?chain" + ++pages, import.meta.url).href, { parent: { shelf: shelfOf(keep) }, performance: { now: () => clock }, ...more });
  return { page, keep, run(ms) { for (let i = Math.max(1, Math.round(ms * .06)); i--;) { clock += 1000 / 60; page.frame(); } } };
}
const named = () => document.body.classList.contains("opens"), said = id => document.querySelector(id).textContent;
// The pair of the player, or of the first rival, stands before the moon, and the next tick is the end of the race.
function arrive(page, winner) {
  const { s } = page.playing, actor = winner ? s.crew[0] : s;
  if (!winner && !s.grip) assert.fail("nobody is in the hand");
  Object.assign(s.bodies[actor.id ?? 0], { x: s.moon, y: altitude(s), vx: 0, vy: 0 }); Object.assign(s.bodies[actor.grip.id], { x: s.moon + 1, y: altitude(s), vx: 0, vy: 0 });
  page.frame(); assert.equal(s.winner, winner); page.up(155);
}
const race = ({ page, run }, winner) => { page.down(155); page.frame(); arrive(page, winner); run(6000); };

test("a touch at any moment of the name is the first catch, in that very picture, and the name is gone right after", async () => {
  for (const more of [{}, { newcomer: true }, { matchMedia: () => ({ matches: true, addEventListener() {} }) }]) for (const at of [0, 20, 120, 400, 800, 1200]) {
    if (more.newcomer && at < 20) continue; // The first lesson needs one picture to know where things are.
    const { page, run } = await open(new Map(), more), { s } = page.playing; if (at) run(at); assert.equal(s.tick, 0); if (at) assert.ok(named(), "no name at " + at);
    page.down(155); if (more.newcomer) { run(17); assert.ok(page.playing.lesson.some(q => q.what === "touch"), "the lesson did not get it"); }
    else { assert.deepEqual(page.playing.log[0].slice(0, 2), [0, "d"]); run(17); assert.ok(s.tick > 0 && s.catches === 1, "the touch at " + at + " caught nobody"); }
    run(1000 * LEAVES + 50); assert.ok(!named(), "the name stays after a touch at " + at);
  }
});

test("the name goes by itself, sooner for whoever was here before, and does not come before the next race", async () => {
  assert.ok(SHORT.stands + LEAVES >= 1 && SHORT.stands + LEAVES <= 2, "the short form takes 1 to 2 seconds"); assert.ok(FULL.stands + LEAVES <= 3);
  for (const [more, form] of [[{}, SHORT], [{ newcomer: true }, FULL]]) {
    const { page, run } = await open(new Map(), more); run(1000 * form.stands - 60); assert.ok(named(), "gone too early"); run(1000 * LEAVES + 140); assert.ok(!named(), "it stays");
    if (!more.newcomer) { assert.equal(page.playing.s.tick, 0); page.down(155); run(200); page.up(155); page.again(); run(200); assert.ok(!named(), "it came again"); }
  }
});

test("whoever is new here sees the name first, and what the game is about only when it has gone", async () => {
  const { page, run } = await open(new Map(), { newcomer: true }), frame = () => { const it = page.made.find(q => q.className === "frame"); return !!it && it.style.display !== "none"; }; let at = null, off = null;
  for (let ms = 0; ms < 5000 && at === null; ms += 17) { run(17); if (!named()) off ??= ms; if (frame()) at = ms; if (frame()) assert.ok(!named(), "both at once, at " + ms); }
  assert.ok(off !== null && at !== null && at - off < 300, "the name left at " + off + " and the goal came at " + at);
});

test("the name is the same on the page, in its title and in the list of games", async () => {
  assert.equal(GAMES.takeme.name, NAME); assert.equal(/<title>(.*?)<\/title>/.exec(await readFile(new URL("./index.html", import.meta.url), "utf8"))[1], NAME); await open(); assert.equal(document.title, NAME);
});

test("each race won for the first time adds one hand, and a lost race or one won again takes and adds none", async () => {
  const at = await open(), chain = () => at.keep.get("progress:takeme")?.hands.length ?? 0;
  race(at, 0); assert.equal(chain(), 1); assert.equal(said("#margin"), "New hand in your chain! 3 to the next moon"); assert.equal(said("#onward"), "Touch for race 2");
  race(at, 0); assert.equal(chain(), 2);
  race(at, 1); assert.equal(chain(), 2); assert.equal(at.keep.get("level:takeme").at, 2); assert.equal(said("#margin"), "Your chain keeps its 2 hands"); assert.match(said("#winner"), /^Gold won .* m short$/);
  race(at, 0); assert.equal(chain(), 2, "race 2 was won before"); race(at, 0); assert.equal(chain(), 3);
  race(at, 0); assert.equal(chain(), 4); assert.equal(said("#margin"), "Your chain reaches the sea!"); assert.equal(said("#onward"), "Touch for race 5: Jade joins in");
});

test("a phone from before the chain has a hand for every race it had won, also when it loses first", async () => {
  const at = await open(new Map([["level:takeme", { at: 6 }]])); race(at, 1);
  assert.equal(at.keep.get("level:takeme").at, 5); assert.equal(at.keep.get("progress:takeme").hands.length, 5); assert.equal(at.keep.get("progress:takeme").won, 5);
  race(at, 1); assert.equal(at.keep.get("progress:takeme").hands.length, 5);
  const last = await open(new Map([["level:takeme", { at: 18 }]])); race(last, 0); assert.equal(last.keep.get("progress:takeme").won, RACES); assert.equal(said("#onward"), "All 18 races won! Touch to race again"); race(last, 0); assert.equal(last.keep.get("progress:takeme").won, RACES);
  const far = await open(new Map([["level:takeme", { at: 12 }]])); race(far, 0); assert.equal(said("#margin"), "New hand in your chain! 6 still missing"); // There is no moon behind the last one.
});

test("a hand won in private hangs only in the private chain", async () => {
  const keep = new Map([["level:takeme", { at: 3 }], ["apart:level:takeme", { at: 7 }]]), consent = consentOf(keep); consent.turn(false);
  const at = await open(keep); race(at, 0); assert.equal(keep.get("apart:progress:takeme").won, 7); assert.equal(keep.get("progress:takeme"), undefined);
});

test("whatever lies on the phone becomes a chain, and of two the longer one counts", () => {
  for (const it of [undefined, null, {}, { hands: "x" }, { hands: [null, 99, "a", {}, -1, 0] }, { hands: Array(40).fill(3) }]) for (const level of [1, 5, 18]) {
    const now = read(it, level); assert.ok(now.hands.length <= RACES && now.hands.length >= level - 1); assert.equal(now.won, now.hands.length); assert.ok(now.hands.every(q => Number.isInteger(q) && q && q !== -1 && q >= -6 && q <= 10), now.hands + "");
  }
  const a = read({ hands: [2, 3] }), b = read({ hands: [4] }); assert.deepEqual(both(a, b), a); assert.deepEqual(both(b, a), a); assert.deepEqual(both(a, read({ hands: [4], tried: ["hold", "x"] })), { ...a, tried: ["hold"] }, "what was tried in another page counts too"); assert.deepEqual(joined(b, 7).hands, [4, 7]); assert.equal(joined(read({}, 19), 5).won, RACES);
});

test("the three moons share the 18 races, each begins with one more rival, and every chain fits between its moon and the sea", async () => {
  const { start } = await GAMES.takeme.load(); assert.equal(MOONS.reduce((sum, m) => sum + m.hands, 0), RACES);
  for (let race = 1; race <= RACES; race++) { const moon = moonOf(race), i = MOONS.indexOf(moon); assert.ok(race >= moon.from && race < moon.from + moon.hands); assert.equal(start(1, { level: race }).crew.length, i + 1, "race " + race); assert.equal(held(moon, race), race - moon.from + 1); }
  // Phones in points, also one that lies on its side: under the sea there is room for three lines and the buttons.
  for (const [w, h] of [[390, 742], [390, 664], [360, 580], [320, 480], [844, 390], [667, 320]]) for (const moon of MOONS) { const unit = Math.min(w / 400, h / 600), wide = w / unit, high = h / unit, q = seat(wide, high, moon, 160 / unit); assert.ok((high - q.sea) * unit >= 160 - 1e-6 && q.y - q.r > 14 && q.top > q.y && q.link >= 24 && Math.abs(q.top + q.link * moon.hands - q.sea) < 5, JSON.stringify([w, h, q])); }
});

// A hand made up here: it presses, pulls down, and lets go so many ticks after the dots are gold, or before.
// picks says which hand it takes while it flies.
function careless(rules, seed, { off = 0, picks = () => true, ripe: seen = false }) {
  const { course, crest, start, step } = rules, s = start(seed, { level: 8 }), m = missed(); let y = 0, held = 0, gold = null;
  while (!s.over && s.tick < 60 * 120) {
    const due = [];
    if (!y) { if (s.focus != null && (s.tick < 5 || picks(course(s, s.bodies[s.focus])))) { due.push(["d", 200, y = 400]); held = 0; gold = null; } }
    else if (!s.grip) { if (++held > 150) { due.push(["u", 200, y]); y = 0; } }
    else if (seen && s.grip.pull && ripe(s, crest(s) ?? { early: 1 })) { due.push(["u", 200, y]); y = 0; }
    else if (y < 505) due.push(["m", 200, y += 7]);
    else { const c = crest(s); if (gold === null && c && !seen && c.early <= Math.max(0, -off)) gold = s.tick; if (gold !== null && s.tick >= gold + Math.max(0, off)) { due.push(["u", 200, y]); y = 0; } }
    step(s, due); m.see(s);
  }
  return m;
}
test("what a lost race says is missing is what the hand did wrong", async () => {
  const rules = await GAMES.takeme.load(), worst = how => [3, 7, 12, 21, 34, 50].map(seed => careless(rules, seed, how).worst?.cause ?? "none"), most = (all, cause) => assert.ok(all.filter(q => q === cause).length >= 4, cause + " was " + all), rises = c => c !== "fall";
  most(worst({ off: -40, picks: rises }), "early"); most(worst({ off: 22, picks: rises }), "late"); most(worst({ picks: c => c === "fall" }), "falling");
  const it = missed(); it.lost.early = 1.9; assert.equal(it.worst, null, "less than a body's height is no cause"); it.lost.early = 2; assert.equal(it.worst.cause, "early");
  for (const cause of Object.keys(it.lost)) { const [what, how] = WORDS[cause]; assert.ok(what.length < 24 && how.length < 40); }
});
test("whoever lets go while the dots are gold is never told that it was too early or too late", async () => {
  const rules = await GAMES.takeme.load(); for (const seed of [3, 7, 12, 21]) for (const picks of [() => true, c => c === "fall"]) { const { lost } = careless(rules, seed, { picks, ripe: true }); assert.ok(lost.early < 2 && lost.late < 2, "sea " + seed + ": " + JSON.stringify(lost)); }
});
test("after a lost race the cause stands there in words, over the picture of it, and is gone with the next touch", async () => {
  const { page, run } = await open(new Map([["level:takeme", { at: 8 }], ["progress:takeme", { v: 1, tried: ["letby"] }]])), box = page.find("#missing"), { s } = page.playing; let held = 0, y = 0;
  for (let i = 0; i < 60 * 14; i++) { // It takes any hand, pulls and lets go at once, long before the dots are gold.
    if (!y) page.down(195, y = 400); else if (!s.grip && ++held > 60) { page.up(195, y); y = held = 0; } else if (s.grip && y < 500) page.move(195, y += 20); else if (s.grip) { page.up(195, y); y = held = 0; } run(17);
  }
  assert.ok(!s.over); for (let i = 0; i < 600 && !s.crew[0].grip; i++) run(17); arrive(page, 1); run(800); assert.ok(box.hidden, "it came before the end was seen"); run(3000); assert.ok(!box.hidden);
  assert.deepEqual([said("#missing b"), said("#missing span")], WORDS.early); page.down(155); run(17); assert.ok(box.hidden && document.querySelector("#arrival").hidden, "it stays in the next race"); assert.ok(page.playing.s !== s && page.playing.s.level === 7);
});
