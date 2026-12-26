import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../glass.mjs";

const over = s => s.over || s.phase === "over";
for (const name of ["by-a-breath", "unfell", "hitch"]) {
  test(name + ": a hand still playing at the end leaves the result on the screen", async () => {
    const page = await openPage(new URL(`./${name}/page.mjs?last`, import.meta.url).href);
    const tap = () => { page.down(200); page.up(200); };
    tap();
    // An idle player finishes too, mostly by losing. Unfell waits for a pull.
    for (let i = 0; i < 9000 && !over(page.playing.s); i++) {
      page.frame();
      if (page.playing.s.phase === "ready") { page.down(211); page.up(189); }
    }
    const { s } = page.playing;
    assert.ok(over(s));
    tap();
    for (let i = 0; i < 40; i++) page.frame();
    tap();
    assert.equal(page.playing.s, s, "the result is still there");
    for (let i = 0; i < 40; i++) page.frame();
    tap();
    assert.notEqual(page.playing.s, s, "the next touch starts again");
    assert.ok(!over(page.playing.s));
  });
}
