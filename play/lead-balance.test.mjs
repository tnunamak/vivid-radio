// One trick once won nineteen runs in twenty of Rubber or Lead: tap whenever it says HOLD!, and
// hold for the pour as soon as the pot covers the jar, wherever the ball is. Aiming must be worth more.
import assert from "node:assert/strict";
import test from "node:test";
import lead, { SOCKETS } from "./games/lead.mjs";
import { play } from "./kit/mind.mjs";

// A person's hand: it acts a quarter of a second after it sees, never quite on time. It puts its pieces where the careful player would, so only the aiming differs.
const { pick, place } = lead.players.planner, late = m => Math.round((.25 + (m.r() + m.r() - 1) * .08) * 120), rest = { x: 200, y: 690 };
const trick = (s, m) => {
  if (s.placing) {
    const key = s.jar + "." + (s.placing.from ?? ""); if (m.key !== key) Object.assign(m, { key, spot: SOCKETS[place(s, m.r)], k: 0 });
    const k = m.k++ % 40; return { down: k >= 20 && k < 30, x: m.spot[0], y: m.spot[1] };
  }
  m.key = null; if (s.done > 0 || s.wait || s.over) { Object.assign(m, { queue: [], tap: null, held: false, said: undefined }); return { down: false, ...rest }; }
  m.queue ??= []; const pour = s.pot > 0 && (s.pot >= Math.min(s.goal, s.goal - s.got) || !s.strikes), tap = !pour && s.doom && !s.heavy, at = m.n + late(m);
  if (tap) m.tap ??= { from: at, to: at + 14 }; else if (pour !== m.said) { m.said = pour; m.queue.push([at, pour]); }
  while (m.queue.length && m.queue[0][0] <= m.n) m.held = m.queue.shift()[1];
  const tapping = m.tap && m.n >= m.tap.from && m.n < m.tap.to; if (m.tap && m.n >= m.tap.to) m.tap = null;
  return { down: !!(m.held || tapping), ...rest };
};
const RUNS = 80, seed = n => 120001 + n * 97, mean = list => list.reduce((a, b) => a + b, 0) / list.length;
test("Rubber or Lead: the trick that never aims earns seven tenths of careful play or less, and wins less", t => {
  const careful = [], lazy = [];
  for (let n = 0; n < RUNS; n++) { careful.push(play(lead, { seed: seed(n), seconds: 1500, skill: .7, hand: lead.bot, pick: lead.players.planner.pick }).s); lazy.push(play(lead, { seed: seed(n), seconds: 1500, hand: trick, pick: lead.players.planner.pick }).s); }
  const won = list => list.filter(s => s.won).length, share = mean(lazy.map(s => s.score)) / mean(careful.map(s => s.score)); t.diagnostic("careful wins " + won(careful) + ", the trick " + won(lazy) + ", of " + RUNS + "; the trick earns " + Math.round(share * 100) + "%");
  assert.deepEqual([careful, lazy].map(list => list.filter(s => !s.over).length), [0, 0], "a run did not end"); assert.ok(share < .7); assert.ok(won(lazy) < won(careful)); assert.ok(won(careful) >= RUNS * .15 && won(careful) <= RUNS * .45);
});
