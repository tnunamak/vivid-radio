// Each tide has its own water. The race and its recording know the tide, and no fin gets lost in it.
import test from "node:test";
import assert from "node:assert/strict";
import { openPage } from "../../glass.mjs";
import { tideOf, TIDES } from "./career.mjs";
import { colours, names } from "./crew.mjs";

const page = await openPage(new URL("page.mjs", import.meta.url).href), { WATERS, mood, water } = await import("./tides.mjs"), { WAKES } = await import("./looks.mjs");

test("the tide follows the seasons and stays at the last one", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 40].map(season => tideOf({ season })), [1, 2, 3, 4, 5, 5, 5]);
  assert.equal(WATERS.length, TIDES.length, "a tide without a water");
});

test("a recording plays in the water of its own race, and an old one in the first", () => {
  const { playing } = page, game = globalThis.secondSplash, now = game.record();
  assert.equal(playing.s.tide, 1); assert.equal(now.tide, 1);
  game.replay({ ...now, tide: 3 }); assert.equal(playing.s.tide, 3); assert.equal(game.record().tide, 3);
  const { tide, ...old } = now; game.replay(old); assert.equal(playing.s.tide, 1);
});

test("the first water is the painted one, and its evening ends in a night without a moon", () => {
  const { uniforms: u, set, leave } = mood(), here = { set, leave };
  here.set(water(1)); assert.equal(u.turn.value, 0); assert.equal(u.glow.value, 0);
  assert.equal(water(undefined), water(1)); assert.equal(water(99), water(5));
  here.leave(water(1), water(2), 0); assert.equal(u.turn.value, 0, "the evening begins with a jump");
  here.leave(water(1), water(2), 1); assert.equal(u.turn.value, water(2).turn); assert.equal(u.glow.value, 0);
  here.set(water(2)); assert.equal(u.glow.value, 1);
});

// CIE 1976. By day the nearest pair in play is about 50 apart.
const lab = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92);
  const [x, y, z] = [(.4124 * r + .3576 * g + .1805 * b) / .95047, .2126 * r + .7152 * g + .0722 * b, (.0193 * r + .1192 * g + .9505 * b) / 1.08883].map(t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
test("every fin stands off from the open water and the depth of every tide", () => {
  for (const [i, w] of WATERS.entries()) if (w.turn) for (const place of ["deep", "open"]) for (const [j, c] of [...colours, "#ffb512"].entries()) {
    const a = lab(w[place]), far = Math.hypot(...lab(c).map((v, k) => v - a[k]));
    assert.ok(far > 45, `${names[j] ?? "The gold"} is only ${far.toFixed()} from the ${place} of the ${TIDES[i]}`);
  }
});
test("each tide has a wake to win, and nobody takes one for a rival's or for the gold", () => {
  assert.equal(WAKES.length, 1 + TIDES.length);
  for (const [i, w] of WAKES.entries()) for (const c of [...colours.slice(1), "#ffb512", ...WAKES.slice(0, i)]) {
    const a = lab(w), far = Math.hypot(...lab(c).map((v, k) => v - a[k]));
    assert.ok(far > 34, `the wake ${w} is only ${far.toFixed()} from ${c}`);
  }
});
