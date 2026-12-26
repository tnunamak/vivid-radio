import test from "node:test";
import assert from "node:assert/strict";
import { pace } from "./pace.mjs";

test("a high-density phone starts below a million pixels and adapts only under strain", () => {
  const phone = pace(), density = () => phone.density(448, 819, 2.25);
  assert.equal(density(), 1.5);
  assert.ok(phone.density(540, 1120, 4) ** 2 * 540 * 1120 <= 900001);
  assert.equal(Math.round(phone.density(1440, 900, 1) ** 2 * 1440 * 900), 900000);
  for (let i = 0; i < 200; i++) assert.equal(phone.measure(i % 36 ? .0167 : .04), false);
  const seen = [density()];
  for (let i = 0; i < 90; i++) if (phone.measure(.0334)) seen.push(density());
  assert.equal(seen.length, 4);
  assert.ok(seen[1] < seen[0] && seen[2] < seen[1] && seen[3] < seen[2]);
  assert.ok(density() > .79 && phone.detail < .5);
  for (let i = 0; i < 500; i++) assert.equal(phone.measure(.0083), false);
  phone.clear();
  assert.equal(density(), seen[3]);
});
