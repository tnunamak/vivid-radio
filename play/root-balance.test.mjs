import test from "node:test";
import assert from "node:assert/strict";
import root, { FORKS } from "./games/root.mjs";
import { play } from "./kit/mind.mjs";

// The same hand every time. It eases off at wasps, tugs at stones and presses KEEP as soon as
// it is gold. Only the way it chooses a side differs. Twenty whole runs each.
const NAMES = { heavy: "always the heavier, press KEEP at gold", left: "always left", now: "see only the fork in front", blind: "weigh the sides without looking at the line" }, seen = {};
const fields = fork => seen[fork] ??= Array.from({ length: 20 }, (_, n) => play(root, { seed: n * 97 + 5, seconds: 900, skill: .7, hand: root.hand({ fork }) }).s).reduce((sum, s) => sum + (s.won ? 9 : s.stage - 1), 0) / 20;
for (const fork of Object.keys(FORKS)) if (fork !== "answer" && fork !== "next") test("Whole Root: " + (NAMES[fork] ?? "always " + fork) + " fills at least a tenth fewer fields than choosing by the line", t => {
  t.diagnostic(fields(fork).toFixed(2) + " fields against " + fields("answer").toFixed(2)); assert.ok(fields(fork) < fields("answer") * .9);
});
test("Whole Root: a good player wins between a quarter and two fifths of runs", t => {
  const won = Array.from({ length: 100 }, (_, n) => play(root, { seed: 70001 + n * 97, seconds: 900, skill: .7, hand: root.hand({ fork: "answer" }) }).s).filter(s => s.won).length; t.diagnostic(won + " of 100"); assert.ok(won >= 25 && won <= 40, won + " of 100");
});
