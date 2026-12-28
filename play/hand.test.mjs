// The hand of a first lesson never lies under the sign that stops a game (kit/hand.mjs). Every match has its own
// sea, so the hand goes another way each time. Here its way is laid over the glass for many of them, without a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CORNER, handBoxes, turnFor, WIDE } from "./kit/hand.mjs";
import { openPage } from "./glass.mjs";
import { GAMES } from "./next/games.mjs";

const of = (folder, file) => import("./next/" + folder + "/" + file + ".mjs"), SEEDS = Array.from({ length: +process.env.SEEDS || 200 }, (_, i) => 1 + i * 7919);
// Each screen with the line about recordings above the game, and without.
const GLASS = [[390, 664], [320, 568], [844, 390]].flatMap(([w, h]) => [[w, h - 44], [w, h]]);
// Where the page of a game lays the hand: its way on a glass that is so wide and so high, as the points of the glass. The sea has gone on for a while before.
const WAYS = {
  async doublecross() {
    const f = await of("double-cross", "first");
    return seed => { const way = f.path(f.practice(seed, {}, seed % 2)); return (w, h) => { const k = Math.min(w, h * 400 / 760) / 400; return way.map(p => [p, w / 2 + (p.x - 200) * k, h / 2 + (p.y - 380) * k]); }; };
  },
  async takeme() {
    const f = await of("take-me-with-you", "first"), r = await of("take-me-with-you", "rules"), { lens } = await of("take-me-with-you", "lens");
    return seed => { const s = f.practice(seed); for (let i = 0; i < seed % 5 * 60; i++) { f.asleep(s); r.step(s, []); } return (w, h) => { const k = Math.min(w / 400, h / 600), v = lens(s, w / k, h / k); return f.path(s, b => { const p = v.project(b.x, b.y); return { x: 200 + p.x - w / k / 2, y: p.y, h: h / k }; }).map(p => [p, w / 2 + (p.x - 200) * k, p.y * k]); }; };
  },
  async byabreath() {
    const f = await of("by-a-breath", "first"), { race } = await of("by-a-breath", "race"), { project } = await of("by-a-breath", "camera");
    return seed => (w, h) => {
      const game = race(seed, f.practice(seed)), k = Math.min(w, h * .69) / 400; let seen; for (let i = 0; i <= 10 + seed % 5 * 10; i++) seen = game.look(game.s, w, h, i / 60, 0, false);
      return f.path(game.s, r => { const p = project(seen, r.x, r.h, 0); return { x: 200 + (p.x - w / 2) / k, y: 380 + (p.y - h / 2) / k }; }).map(p => [p, w / 2 + (p.x - 200) * k, h / 2 + (p.y - 380) * k]);
    };
  },
  async hitch() {
    const f = await of("hitch", "first"), { movement, move } = await of("hitch", "motion"), r = await GAMES.hitch.load();
    return seed => { const { s } = GAMES.hitch.begin(r, seed, { level: 1 }); return (w, h) => { const k = Math.min(w / 400, h / 590), m = movement(w, h); move(m, s, 0); const u = m.width / m.size; return f.path(seed, { x: (m.width / 2 + (s.sun.x - m.x) * u) / k, y: (m.height / 2 + (s.sun.y - m.y) * u) / k }).map(p => [p, p.x * k, p.y * k]); }; };
  },
  async unfell() {
    const f = await of("unfell", "first"), r = await of("unfell", "rules"), { view } = await of("unfell", "gl");
    return seed => { const s = f.practice(seed); for (let i = 0; i < 4000 && s.phase !== "ready"; i++) { r.step(s, []); f.hurry(s); } const way = f.path(s); return (w, h) => { const high = w / h >= 6 / 5 ? h - 24 : Math.min(h - 24, (h - 88) * 760 / 698), { across } = view(w, high); return way.map(p => [p, w * (.5 + (p.x - 200) / across), p.y * high / 760]); }; };
  },
};
const wide = (w, h) => Math.max(104, Math.min(150, .31 * Math.min(w, h))) / WIDE;
const lies = (boxes, h) => boxes.some(([left, , , low]) => left < CORNER.right && low > h - CORNER.high);

for (const id of Object.keys(WAYS)) test(id + ": the hand keeps out of the corner of the sign in every sea", async t => {
  const way = await WAYS[id](), before = new Set(), under = [], turns = {};
  for (const seed of SEEDS) { const on = way(seed); for (const [w, h] of GLASS) {
    const all = on(w, h), points = all.filter(([p], i) => p.down || all[i - 1]?.[0].down).map(([, x, y]) => [x, y]), k = wide(w, h), turn = turnFor(points, k, h); assert.ok(points.length > 1 && points.flat().every(Number.isFinite), "no way");
    // The ring under the finger keeps out of it, too.
    if (lies(handBoxes(points, k, 0), h)) before.add(seed); if (lies([...handBoxes(points, k, turn), ...points.map(([x, y]) => [x - 15 * k, 0, 0, y + 15 * k])], h)) under.push([seed, w, h, turn]); turns[w + "x" + h + " " + turn] = (turns[w + "x" + h + " " + turn] ?? 0) + 1;
  } }
  t.diagnostic(id + ": unturned, the hand lay there in " + before.size + " of " + SEEDS.length + " seas, such as " + [...before].slice(0, 3) + "; " + JSON.stringify(turns));
  assert.deepEqual(under, []);
});

// A sea is only a sample. The hand can be shown anywhere again after a try, so there must be a turn for every place of the finger.
test("wherever the finger is outside the corner, there is a turn that keeps the hand out of it, and no turn where none is needed", () => {
  let turned = 0; for (const [w, h] of GLASS) for (let x = 4; x < w; x += 8) for (let y = 4; y < h; y += 8) {
    if (x < CORNER.right + 26 && y > h - CORNER.high - 26) continue; // The finger tip itself, which is so thick, is in the corner there.
    const k = wide(w, h), turn = turnFor([[x, y]], k, h); if (turn) turned++;
    assert.ok(!lies(handBoxes([[x, y]], k, turn), h), [w, h, x, y, turn] + ""); assert.equal(turn !== 0, lies(handBoxes([[x, y]], k, 0), h));
  }
  assert.ok(turned > 100, "nothing was tried");
});
test("the corner that the hand knows is the one where the sign is", () => {
  const css = readFileSync(new URL("./index.html", import.meta.url), "utf8").match(/#mark \{[^}]*\}/)[0], n = name => +css.match(new RegExp("[ {;]" + name + ":(\\d+)px"))[1];
  assert.ok(n("left") + n("width") <= CORNER.right && n("bottom") + n("height") <= CORNER.high);
});
// The ways above are worth something only if the page lays its hand there too.
for (const id of ["takeme", "byabreath", "hitch"]) test(id + ": the page lays its hand where this test does, and turned as far", async () => {
  // Every page asks for the calm look before it builds its lesson, so all that the lesson makes is seen from there on.
  let clock = 0, watched = false; const [w, h] = [320, 524], sea = 1322474, made = [], watch = () => { if (watched) return; watched = true; const { createElement } = document; document.createElement = tag => { const it = createElement(tag); made.push(it); return it; }; };
  const page = await openPage(new URL("./next/" + GAMES[id].folder + "/page.mjs?hand", import.meta.url).href, { newcomer: true, search: "?quiet&seed=" + sea, innerWidth: w, innerHeight: h, performance: { now: () => clock }, matchMedia: () => { watch(); return { matches: false, addEventListener() {}, removeEventListener() {} }; }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } });
  let hand; for (let i = 0; i < 420 && !hand; i++) { clock += 1000 / 60; page.frame(); hand = made.find(it => it.style.translate && it.innerHTML?.includes("hand-palm")); }
  const all = (await WAYS[id]())(sea)(w, h), [, x, y] = all[0], turn = turnFor(all.filter(([p], i) => p.down || all[i - 1]?.[0].down).map(([, x, y]) => [x, y]), hand.offsetWidth / WIDE, h); if (id === "hitch") assert.ok(turn, "nothing was turned");
  assert.ok(hand.querySelector(".hand-palm").style.transform.includes("rotate(" + (turn - 15) + "deg)"), hand.querySelector(".hand-palm").style.transform);
  assert.ok(Math.hypot(...hand.style.translate.split(" ").map((at, i) => parseFloat(at) - [x, y][i])) < 25, [hand.style.translate, x, y] + "");
});
