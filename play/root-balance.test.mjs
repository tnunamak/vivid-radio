import test from "node:test";
import assert from "node:assert/strict";
import root, { FORKS } from "./games/root.mjs";
import { play } from "./kit/mind.mjs";

// The same hand every time. It eases off at wasps, tugs at stones and presses KEEP as soon as
// it is gold. Only the way it chooses a side differs. Twenty whole runs each.
const NAMES = { heavy: "always the heavier, press KEEP at gold", left: "always left", blind: "weigh the sides without looking at the line" }, seen = {};
const fields = fork => seen[fork] ??= Array.from({ length: 20 }, (_, n) => play(root, { seed: n * 97 + 5, seconds: 900, skill: .7, hand: root.hand({ fork }) }).s).reduce((sum, s) => sum + (s.won ? 9 : s.stage - 1), 0) / 20;
for (const fork of Object.keys(FORKS)) if (fork !== "answer" && fork !== "now") test("Whole Root: " + (NAMES[fork] ?? "always " + fork) + " fills at least a tenth fewer fields than choosing by the line", t => {
  t.diagnostic(fields(fork).toFixed(2) + " fields against " + fields("answer").toFixed(2)); assert.ok(fields(fork) < fields("answer") * .9);
});
test("Whole Root: saving a friend for a deeper pull beats spending them as soon as they fit", t => { t.diagnostic(fields("now").toFixed(2) + " fields against " + fields("answer").toFixed(2)); assert.ok(fields("now") < fields("answer")); });
