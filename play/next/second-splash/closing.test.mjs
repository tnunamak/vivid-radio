// The end of a race asks the page where things lie only when they can have moved.
import test from "node:test";
import assert from "node:assert/strict";
import { closing } from "./closing.mjs";

function stage() {
  const count = { asked: 0, set: 0 }, told = [], node = name => {
    const it = { offsetParent: null, get offsetLeft() { return 10; }, get offsetTop() { return 20; }, get offsetWidth() { count.asked++; return 100; }, get offsetHeight() { return 50; }, getBoundingClientRect() { count.asked++; return { left: 10, top: 20, width: 100, height: 50 }; } };
    let kind = ""; Object.defineProperty(it, "className", { get: () => kind, set: v => { count.set++; kind = v; } }); return it;
  };
  const nodes = {}, classList = { add: () => count.set++, remove: () => count.set++, toggle: () => count.set++ };
  globalThis.document = { querySelector: q => nodes[q] ??= node(q), body: { classList } };
  globalThis.addEventListener = (type, f) => type === "resize" && told.push(f);
  return { count, nodes, resize: () => told.forEach(f => f()) };
}
test("a still end screen measures and sets nothing, and a step or a resize measures again", () => {
  const { count, nodes, resize } = stage(), close = closing(null, false);
  close.begin({ winner: 0 }, null, false); close.frame(.1);
  let last = close.frame(3); const was = { ...count };
  for (let i = 1; i < 120; i++) last = close.frame(3 + i / 60);
  assert.deepEqual(count, was, "a picture in which nothing moves asked or changed the page");
  assert.equal(nodes["#end"].className, "scored settled"); assert.deepEqual([last.hero.x, last.hero.y], [60, 45]);
  resize(); close.frame(5.1); assert.ok(count.asked > was.asked, "a resize was missed"); assert.equal(count.set, was.set);
  const turned = count.asked; close.open = true; close.frame(5.2); assert.equal(nodes["#end"].className, "scored settled aside"); assert.ok(count.asked > turned, "a step was missed");
});
