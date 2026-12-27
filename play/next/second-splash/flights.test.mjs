// What a catch brought flies to its mark: once, clear of the race, and again in every recording.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { shoal } from "./shoal.mjs";
import { busy, clear } from "./spot.mjs";
import { start, step } from "./rules.mjs";
import { AIR, ANSWER, answer, doubled, flights, rider, way } from "./flights.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
function scene(calm = false) {
  const layer = document.createElement("div"), flying = [], marks = [0, 1].map(who => Array.from({ length: 5 }, (_, j) => Object.assign(document.createElement("i"), { getBoundingClientRect: () => ({ left: 90 + 18 * j + 100 * who, top: 22, width: 16, height: 12 }) })));
  layer.append = it => { flying.push(it); it.remove = () => flying.splice(flying.indexOf(it), 1); };
  return { flying, marks, it: flights(layer, (who, j) => marks[who][j], calm) };
}
const seen = all => all.filter(q => !q.hidden);

test("a catch sends one piece to its mark, which waits for it, answers and rests", () => {
  const { flying, marks, it } = scene(), [mine] = marks;
  it.send(0, { x: 300, y: 600 }, 1, 2, 100, "#fff"); it.draw(100, 390);
  assert.equal(seen(flying).length, 1); assert.ok(mine[1].classList.contains("coming"), "the mark is there before its gold");
  it.draw(100 + AIR + 12, 390); assert.equal(seen(flying).length, 0); assert.ok(!mine[1].classList.contains("coming")); assert.ok(mine[1].style.scale > 1.5);
  it.draw(100 + AIR + ANSWER, 390); assert.deepEqual([it.many, flying.length, mine[1].style.scale], [0, 0, ""]);
});

test("a catch that counts twice sends two pieces, a rival's is one in his colour", () => {
  const { flying, it } = scene();
  it.send(0, { x: 90, y: 600 }, 0, 2, 0, "#fff"); for (let t = 0; t <= 40; t++) it.draw(t, 390);
  assert.equal(seen(flying).length, 2);
  it.send(1, { x: 90, y: 300 }, 0, 1, 40, "#f12"); it.draw(41, 390); const [his] = flying.filter(q => q.classList.contains("theirs"));
  assert.equal(his.style.color, "#f12"); assert.equal(flying.length, 3);
  for (let t = 41; t < 60 + AIR + ANSWER; t++) it.draw(t, 390); assert.equal(flying.length, 0, "something stays on the glass");
});

test("it keeps to the side, never flies on over the next one, and stands still for who wants no motion", () => {
  for (const x of [20, 120, 194, 196, 300, 380]) for (const y of [90, 300, 600, 820]) for (let k = 0; k <= 1; k += .02) {
    const p = way({ x, y }, { x: 130, y: 28 }, 390, k); assert.ok(p.x > 0 && p.x < 390 && p.y > 0 && p.y < 844);
    // Between its first moment and the score it leaves the middle, where the fish and the finger are.
    if (k > .55 && p.y > .3 * 844) assert.ok(Math.abs(p.x - 195) > 60, `${[x, y, k]} at ${p.x}`);
  }
  const { flying, it } = scene(); for (let n = 0; n < 4; n++) { it.send(0, { x: 200, y: 500 }, n, n + 1, 20 * n, "#fff"); it.draw(20 * n + 1, 390); assert.equal(seen(flying).length, 1); }
  it.reset(); assert.equal(flying.length, 0);
  const still = scene(true); still.it.send(0, { x: 200, y: 500 }, 0, 2, 0, "#fff"); still.it.draw(1, 390); assert.equal(seen(still.flying).length, 0); assert.ok(!still.marks[0][0].style.scale);
  assert.ok(answer(-1) === 0 && answer(ANSWER) === 0);
});

test("×2 rides on White from the throw until the catch counts, never on him, the gold or the finger", () => {
  const w = 300, h = 560, screen = p => ({ x: w / 2 + 3.1 * p.x, y: h / 2 + 5 * p.y }), it = { style: {} }, draw = rider(it);
  const s = start(5, { level: 2, tide: 2 }), [f] = s.players; step(s);
  assert.ok(!doubled(s)); draw(s, screen, null, w, h); assert.ok(it.hidden);
  Object.assign(f, { wet: false, second: true, vx: 0, vy: 40 });
  let shown = 0, over = 0;
  for (let a = 0; a < 6.28; a += .05) for (const k of [.2, .6, .95]) for (const finger of [null, { x: 150, y: 330 }]) {
    const g = shoal(s), r = Math.hypot(g.x, g.y); f.x = k * r * Math.sin(a); f.y = k * r * Math.cos(a); f.vx = 40 * Math.sin(a + 1); f.vy = 40 * Math.cos(a + 1);
    draw(s, screen, finger, w, h, 70); assert.ok(!it.hidden); shown++;
    const [x, y] = it.style.transform.match(/-?[\d.]+/g).map(Number);
    assert.ok(x > 0 && x < w && y >= 84 && y < h, "it lies on the score"); if (!clear({ x, y }, 19, 13, busy(s, screen, finger, w, h))) over++;
  }
  assert.ok(over < .03 * shown, `${over} of ${shown} lie over something`);
  // He falls from the top of the glass, so what is behind him would be the score.
  Object.assign(f, { x: 0, y: -36, vx: 0, vy: 40 }); draw(s, screen, null, w, h, 70);
  assert.ok(Number(it.style.transform.match(/-?[\d.]+/g)[1]) >= 90, "it lies on the score");
  // On the shore it has a side of its own. In the air it is behind his tail again.
  f.wet = true; Object.assign(f, { x: 30, y: 0 }); s.meals = [{ who: 0, tick: s.tick, n: 0, second: true }];
  draw(s, screen, { x: 170, y: 280 }, w, h, 70); f.wet = false; s.meals = []; Object.assign(f, { x: 0, y: 0, vx: 0, vy: -40 }); draw(s, screen, null, w, h, 70);
  const [tx, ty] = it.style.transform.match(/-?[\d.]+/g).map(Number); assert.ok(Math.abs(tx - 150) < 5 && ty > 310, `it hangs at ${[tx, ty]}`);
  // On the shore it stays only with a catch that has still to count.
  f.wet = true; assert.ok(!doubled(s)); s.meals = [{ who: 0, tick: s.tick, n: 0, second: true }]; assert.ok(doubled(s));
  s.meals = [{ who: 1, tick: s.tick, n: 0, second: true }]; assert.ok(!doubled(s));
});
