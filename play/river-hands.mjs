// The figures of the match in the sea for climb.html: how often made-up hands win, of 100 matches against the two rivals of an evening.
//   node play/river-hands.mjs                        the whole table, 500 matches a figure
//   node play/river-hands.mjs 200 7 clumsy holds     fewer matches, one evening, one hand, one plan
// The rivals here do not remember the player from match to match, as they do in the sea from evening 3 on (heart/river/remembers.mjs): this calls the rules directly.
// Every hand swims and steals alike. They differ in how late they see (steps of 1/120 s) and how far they miss the moment (sd, in seconds), not in what they choose.
// Plans: "lets go" opens the hand at every strike of a rival, also at a feint. "holds" never does.
import { begin, step, HZ, random } from "./heart/river/rules.mjs";
import { CAREER, createHand } from "./heart/river/hands.mjs";

const HANDS = { clumsy: { late: 40, sd: .15 }, middling: { late: 36, sd: .09 }, good: { late: 32, sd: .05 } }, PLANS = ["lets go", "holds"];
// The best moment is this long after a strike begins. A match lasts 108 s and has a great moment every 24 s.
const MOMENT = .48, SECONDS = 108, GREAT = 24, OPEN = { down: false, dx: 0, dy: 0, strike: false };

function player({ late, sd }, plan, seed) {
  const swims = createHand("greedy", seed, 0, { late }), r = random(seed + 5), miss = () => sd * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), was = [-1, -1, -1];
  let at = -1, open = 0;
  return s => {
    const does = swims(s); let start = -1;
    for (const i of [1, 2]) { const now = s.players[i].strike; if (now >= 0 && was[i] < 0) start = s.tick - now; was[i] = now; }
    if (plan === "holds") return does;
    if (open > 0) { open--; return OPEN; }
    if (s.heart.tower !== 0) { at = -1; return does; }
    if (start >= 0 && at < 0) at = Math.max(start + late, start + (MOMENT + miss()) * HZ);
    if (at < 0 || s.tick < at) return does;
    at = -1; open = Math.round((.14 + .08 * r()) * HZ); return OPEN;
  };
}
function wins(seed, evening, hand, plan) {
  const s = begin(seed * 7919 + 13, {}, 0), all = [player(HANDS[hand], plan, seed * 3 + 1), ...CAREER[evening - 1].map((name, i) => createHand(name, seed * 31 + (i + 1) * 77, i + 1))];
  const beat = Math.round((.5 + seed % 5 * .07) * HZ), great = GREAT * HZ, end = SECONDS * HZ;
  for (let t = 1; t <= end; t++) step(s, all.map(h => h(s)), { beat: t % beat === 0, opening: t % great === 0 || t === end ? .6 : null });
  return s.flowers[0] >= Math.max(s.flowers[1], s.flowers[2]);
}

const [n = 500, evening, hand, ...plan] = process.argv.slice(2), one = plan.join(" ");
for (const p of one ? [one] : PLANS) for (const e of evening ? [+evening] : [1, 3, 5, 7]) {
  const row = (hand ? [hand] : Object.keys(HANDS)).map(h => { let won = 0; for (let seed = 1; seed <= n; seed++) won += wins(910000 + seed, e, h, p); return h + " " + Math.round(100 * won / n); });
  console.log(`${p}, evening ${e}: ${row.join(", ")}`);
}
