import assert from "node:assert/strict";
import test from "node:test";
import { pace } from "./pace.mjs";

test("one pause or a sleeping tab does not blur the next frame", () => {
  const frames = pace();
  assert.equal(frames.detail.density, 1.5);
  for (let i = 0; i < 240; i++) {
    assert.equal(frames.measure(i === 80 ? 62 : i === 150 ? 30000 : 1000 / 60), false);
  }
  assert.deepEqual(frames.read(), { tier: 0, late: 1, frames: 239 });
});

test("sustained misses reduce the two render sizes and spray together and stay down", () => {
  const frames = pace();
  for (let tier = 0; tier < 3; tier++) {
    const full = frames.detail;
    for (let i = 0; i < 24; i++) assert.equal(frames.measure(i % 4 ? 16 : 33), i === 23);
    for (const key of ["density", "distant", "spray"]) assert.ok(frames.detail[key] < full[key]);
    const reduced = frames.detail;
    for (let i = 0; i < 120; i++) frames.measure(1000 / 90);
    assert.equal(frames.detail, reduced);
  }
  for (let i = 0; i < 100; i++) assert.equal(frames.measure(40), false);
  assert.equal(frames.read().tier, 3);
});
