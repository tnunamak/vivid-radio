import test from "node:test";
import assert from "node:assert/strict";
import root, { FORKS } from "./games/root.mjs";
import { play } from "./kit/mind.mjs";

// The same hand every time. It eases off at wasps, tugs at stones and presses KEEP as soon as
// it is gold. Only the way it chooses a side differs. Twenty whole runs each, but one.
const NAMES = { heavy: "always the heavier, press KEEP at gold", left: "always left", now: "see only the fork in front", blind: "weigh the sides without looking at the line" }, seen = {};
// "friend" always takes the side with its favourite kind of friend. It is the closest rule, and over
// twenty runs luck alone moved it from 3% ahead to 21% behind, so it gets two hundred.
const runs = fork => fork === "friend" ? 200 : 20;
const fields = (fork, many) => { const all = seen[fork] ??= []; while (all.length < many) { const { s } = play(root, { seed: all.length * 97 + 5, seconds: 900, skill: .7, hand: root.hand({ fork }) }); all.push(s.won ? 9 : s.stage - 1); } return all.slice(0, many).reduce((sum, n) => sum + n, 0) / many; };
for (const fork of Object.keys(FORKS)) if (fork !== "answer" && fork !== "next") test("Whole Root: " + (NAMES[fork] ?? "always " + fork) + " fills at least a tenth fewer fields than choosing by the line", t => {
  const n = runs(fork), lazy = fields(fork, n), good = fields("answer", n); t.diagnostic(n + " runs: " + lazy.toFixed(2) + " fields against " + good.toFixed(2)); assert.ok(lazy < good * .9);
});
test("Whole Root: a good player wins between a quarter and two fifths of runs", t => {
  const won = Array.from({ length: 100 }, (_, n) => play(root, { seed: 70001 + n * 97, seconds: 900, skill: .7, hand: root.hand({ fork: "answer" }) }).s).filter(s => s.won).length; t.diagnostic(won + " of 100"); assert.ok(won >= 25 && won <= 40, won + " of 100");
});
