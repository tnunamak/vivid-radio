// A phone may take the picture away twice in a row. The first repair must not
// say that the second one is done.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";

test("a repair that ends after the next loss does not show the race", async () => {
  await openPage(new URL("page.mjs", import.meta.url).href);
  const canvas = document.querySelector("canvas"), ready = () => document.body.classList.contains("ready");
  const tell = type => canvas.told[type].map(f => f({ preventDefault() {} }));
  assert.ok(ready());
  tell("webglcontextlost"); assert.ok(!ready());
  const first = tell("webglcontextrestored"); tell("webglcontextlost"); await Promise.all(first);
  assert.ok(!ready(), "the first repair spoke for the second loss");
  await Promise.all(tell("webglcontextrestored")); assert.ok(ready());
});
