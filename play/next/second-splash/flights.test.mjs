// What a catch brought flies to its number: once, clear of the race, and again in every recording.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { AIR, flights, way } from "./flights.mjs";
import { JUMP } from "./hoard.mjs";

await openPage(new URL("page.mjs", import.meta.url).href);
function scene(calm = false) {
  const layer = document.createElement("div"), flying = [], box = who => ({ left: 90 + 100 * who, top: 8, width: 40, height: 44 });
  layer.append = it => { flying.push(it); it.remove = () => flying.splice(flying.indexOf(it), 1); };
  return { flying, it: flights(layer, who => who === 2 ? null : box(who), calm) };
}
const seen = all => all.filter(q => !q.hidden), from = (x, y) => () => ({ x, y });

test("a catch sends one gold fish to its number, which waits for it", () => {
  const { flying, it } = scene();
  it.send(0, from(300, 600), 1, 100); assert.equal(it.due(0), 1); it.draw(100, 390);
  assert.equal(seen(flying).length, 1); it.draw(100 + AIR - 1, 390); assert.equal(it.due(0), 1);
  it.draw(100 + AIR, 390); assert.deepEqual([it.due(0), it.many, flying.length], [0, 0, 0]);
});

test("a catch that counts twice sends two, a rival's is the same fish, and small catches send none", () => {
  const { flying, it } = scene();
  it.send(0, from(90, 600), 2, 0); for (let t = 0; t <= 40; t++) it.draw(t, 390);
  assert.equal(seen(flying).length, 2);
  it.send(1, from(90, 300), 1, 40); it.draw(41, 390); const [his] = flying.filter(q => q.classList.contains("theirs"));
  assert.equal(his.innerHTML, flying.find(q => q !== his).innerHTML); it.send(2, from(90, 300), 1, 40); assert.equal(it.due(2), 0);
  for (let t = 41; t < 60 + AIR + 40; t++) it.draw(t, 390); assert.equal(flying.length, 0, "something stays on the glass");
});

test("stolen gold sets out from the thief once it has jumped over to him", () => {
  const { flying, it } = scene(); let mouth = { x: 300, y: 600 };
  it.send(0, () => mouth, 1, 0, JUMP); it.draw(JUMP - 1, 390); assert.equal(seen(flying).length, 0); assert.equal(it.due(0), 1, "the number does not wait for the jump");
  mouth = { x: 60, y: 400 }; it.draw(JUMP, 390); const [x, y] = flying[0].style.transform.match(/-?[\d.]+/g).map(Number);
  assert.deepEqual([x, y], [60, 400], "it leaves from where the thief was");
});

test("it keeps to the side, and stands still for who wants no motion", () => {
  for (const x of [20, 120, 194, 196, 300, 380]) for (const y of [90, 300, 600, 820]) for (let k = 0; k <= 1; k += .02) {
    const p = way({ x, y }, { x: 130, y: 28 }, 390, k); assert.ok(p.x > 0 && p.x < 390 && p.y > 0 && p.y < 844);
    // Between its first moment and the score it leaves the middle, where the fish and the finger are.
    if (k > .55 && p.y > .3 * 844) assert.ok(Math.abs(p.x - 195) > 60, `${[x, y, k]} at ${p.x}`);
  }
  const still = scene(true); still.it.send(0, from(200, 500), 2, 0); still.it.draw(1, 390); assert.deepEqual([still.flying.length, still.it.due(0)], [0, 0]);
  const { flying, it } = scene(); it.send(0, from(200, 500), 2, 0); it.draw(1, 390); it.reset(); assert.deepEqual([flying.length, it.many], [0, 0]);
});
