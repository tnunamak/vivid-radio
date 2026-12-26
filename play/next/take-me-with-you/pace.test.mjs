import test from "node:test";
import assert from "node:assert/strict";
import { elapsed, pace } from "./pace.mjs";

test("the time in the light is the length of the replay, including every fall", () => {
  assert.equal(elapsed(405), "0:03.38");
  assert.equal(elapsed(7199), "0:59.99");
  assert.equal(elapsed(7200), "1:00.00");
  assert.equal(elapsed(648000), "90:00.00");
});

test("small work for the first picture, less when late, never more while playing", () => {
  const clock = pace(), size = () => clock.size(448, 819, 2.25), full = clock.detail;
  assert.deepEqual(size(), [672, 1229]);
  assert.deepEqual(clock.size(320, 580, 1), [320, 580]);
  for (const ms of [8.33, 16.67]) for (let i = 0; i < 600; i++) {
    assert.equal(clock.frame(i % 50 ? ms : 58), false);
  }
  assert.equal(clock.tier, 0);
  for (let i = 0; i < 9; i++) clock.frame(33);
  assert.equal(clock.tier, 1);
  assert.ok(clock.detail.spray < full.spray);
  assert.ok(size()[0] < 672);
  for (let i = 0; i < 150; i++) clock.frame(16.67);
  assert.equal(clock.tier, 1);
  for (let i = 0; i < 150; i++) clock.frame(i % 3 ? 16.67 : 33);
  assert.ok(!clock.detail.reflection && !clock.detail.far);
  const last = clock.tier;
  clock.pause();
  for (let i = 0; i < 180; i++) clock.frame(8.33);
  assert.equal(clock.tier, last);
});

test("one stall costs nothing, but a phone below four frames a second sheds detail", () => {
  const clock = pace();
  clock.frame(2500);
  for (let i = 0; i < 180; i++) clock.frame(16.67);
  assert.equal(clock.tier, 0);
  for (let i = 0; i < 9; i++) clock.frame(400);
  assert.equal(clock.tier, 1);
  for (let i = 0; i < 24; i++) clock.frame(400);
  assert.equal(clock.tier, 3);
});

test("slow frames on different visits do not add up across a pause", () => {
  const clock = pace();
  for (let i = 0; i < 30; i++) {
    for (let t = 0; t < 5; t++) clock.frame(31);
    clock.pause();
  }
  assert.equal(clock.tier, 0);
});

test("a steady fifty pictures a second is slow even without a single severe stall", () => {
  const clock = pace();
  for (let i = 0; i < 31; i++) clock.frame(20);
  assert.equal(clock.tier, 1);
});
