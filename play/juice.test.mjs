import test from "node:test";
import assert from "node:assert/strict";
import { createJuice } from "./kit/juice.mjs";

test("the whole screen never flashes more than three times in any second, not even over a restart", () => {
  const k = createJuice({ play() {} }), lit = []; let was = 0;
  const g = { set globalAlpha(a) { this.a = a; }, fillRect() { this.seen = this.a; } };
  for (let n = 0; n < 600; n++) { k.step(1 / 60); if (n % 7 === 0) k.flash("#fff", .35); if (n === 200) k.clear(); g.seen = 0; k.over(g, 400, 760); if (g.seen > was + .01) lit.push(n / 60); was = g.seen; }
  assert.ok(lit.length > 20, "it still flashes"); for (const t of lit) assert.ok(lit.filter(q => q >= t && q < t + .99).length <= 3, "from " + t);
});
test("who asked for less motion sees no flash", () => { const k = createJuice({ play() {} }, { calm: true }); let painted = 0; k.flash("#fff"); k.over({ fillRect() { painted++; } }, 400, 760); assert.equal(painted, 0); });
