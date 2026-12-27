// What a catch brought flies to its mark: once, clear of the race, and again in every recording.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { AIR, ANSWER, answer, flights, STAY, way } from "./flights.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
function scene(calm = false) {
  const layer = document.createElement("div"), flying = [], marks = [0, 1].map(who => Array.from({ length: 5 }, (_, j) => Object.assign(document.createElement("i"), { getBoundingClientRect: () => ({ left: 90 + 18 * j + 100 * who, top: 22, width: 16, height: 12 }) })));
  layer.append = it => { flying.push(it); it.remove = () => flying.splice(flying.indexOf(it), 1); };
  return { flying, marks, it: flights(layer, (who, j) => marks[who][j], calm) };
}
const seen = all => all.filter(q => !q.hidden && !q.classList.contains("twice"));

test("a catch sends one piece to its mark, which waits for it, answers and rests", () => {
  const { flying, marks, it } = scene(), [mine] = marks;
  it.send(0, { x: 300, y: 600 }, 1, 2, 100, "#fff"); it.draw(100, 390);
  assert.equal(seen(flying).length, 1); assert.ok(mine[1].classList.contains("coming"), "the mark is there before its gold");
  it.draw(100 + AIR + 12, 390); assert.equal(seen(flying).length, 0); assert.ok(!mine[1].classList.contains("coming")); assert.ok(mine[1].style.scale > 1.5);
  it.draw(100 + AIR + ANSWER, 390); assert.deepEqual([it.many, flying.length, mine[1].style.scale], [0, 0, ""]);
});

test("a catch that counts twice sends two pieces and says so, a rival's is one in his colour and says nothing", () => {
  const { flying, it } = scene();
  it.send(0, { x: 90, y: 600 }, 0, 2, 0, "#fff"); for (let t = 0; t <= 40; t++) it.draw(t, 390);
  assert.equal(seen(flying).length, 2); assert.deepEqual(flying.filter(q => q.classList.contains("twice")).map(q => q.innerHTML), ["×2"]);
  it.send(1, { x: 90, y: 300 }, 0, 1, 40, "#f12"); it.draw(41, 390); const [his] = flying.filter(q => q.classList.contains("theirs"));
  assert.equal(his.style.color, "#f12"); assert.equal(flying.length, 4);
  for (let t = 41; t < 60 + AIR + STAY; t++) it.draw(t, 390); assert.equal(flying.length, 0, "something stays on the glass");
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
