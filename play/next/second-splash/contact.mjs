// A fish with its fins dug in can hold a landing. A fish running with
// the crest can take one. Catch the lip broadside and it rolls you off.
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { R, wrap } from "./water.mjs";
import { holds } from "./ring.mjs";

const CLEARANCE = 7.5, RUN = 26;

function roll(s, f, who, from, side, speed, kind) {
  f.sweep = { tick: s.tick, side, speed, from, kind };
  f.coast = side * Math.max(speed, side * f.coast);
  f.lean = .48 * f.lean + .49 * side;
  s.events.push({ kind, who, from, side, x: f.x, y: f.y });
}

// A firm inward stroke cuts under the breaking water. Paddle with it
// instead and the same sideways push turns into a running start.
export function recover(f, tick, pull, slip) {
  const { side, speed, tick: start } = f.sweep;
  const age = tick - start;
  if (age >= RUN || slip < .34 || pull * side > .42) {
    delete f.sweep;
    return;
  }
  const momentum = speed * (1 - .44 * (age / RUN) ** 2);
  f.coast = side * Math.max(momentum, side * f.coast);
}

export function breakOn(s, f, who, w, along, pull, slip) {
  if (f.sweep || !f.launches || !w.source || w.source.who === who) return;
  if (holds(s, f, who)) return;
  // The still press used to pin a landing also lets a breaker run past.
  if (f.hand && Math.hypot(f.hand.dx, f.hand.dy) < .15) return;
  if (f.lastWash === w.source.tick) return;
  if (w.rise < 12 || -along * w.slope < .064 || slip < .34 || along * pull > .42) return;
  // Right at the antipode the water lifts, with no preferred shoulder.
  if (R * (Math.PI - Math.abs(wrap(f.a - w.source.a))) < 4) return;
  f.lastWash = w.source.tick;
  roll(s, f, who, w.source.who, along, clamp(34 + 1.3 * w.rise, 0, 60), "wash");
}

// Resolve all arriving noses against one picture of the shore. Earlier
// arrivals have the place unless the challenger is riding a crest.
// Simultaneous equals part in opposite directions. No index wins a tie.
export function landings(s) {
  const claims = [];
  function repel(i, j, side, distance) {
    if (!claims[i] || distance < claims[i].distance) claims[i] = { j, side, distance };
  }
  for (let i = 0; i < s.players.length; i++) {
    const a = s.players[i], home = holds(s, a, i);
    if (!a.wet || a.sweep || !a.launches) continue;
    for (let j = i + 1; j < s.players.length; j++) {
      const b = s.players[j];
      if (!b.wet || b.sweep || !b.launches) continue;
      const gap = R * wrap(a.a - b.a), distance = Math.abs(gap);
      if (distance > CLEARANCE) continue;
      const sign = Math.sign(gap) || Math.sign(b.coast - a.coast) || 1;
      // Two paddling fish can pass. A landing or the leading edge of
      // a ride gets one shot at the place. A parked fish is not a dam.
      if (a.since !== s.tick && b.since !== s.tick) {
        if (a.riding === b.riding) continue;
        const before = wrap(Math.atan2(a.px, a.py) - Math.atan2(b.px, b.py));
        if (R * Math.abs(before) <= CLEARANCE) continue;
      }
      // Nobody takes his own ring from White. They bounce off it.
      const rank = home ? -1 : a.riding === b.riding ? a.since - b.since : a.riding ? -1 : 1;
      if (rank >= 0) repel(i, j, sign, distance);
      if (rank <= 0) repel(j, i, -sign, distance);
      if (home) s.events.push({ kind: "hold", who: j, side: -sign, x: b.x, y: b.y });
    }
  }
  claims.forEach(({ j, side, distance }, i) => {
    // A rider spends some of the run on the fish sent sliding ahead.
    const rider = s.players[j];
    const transfer = rider.riding && !claims[j] ? .36 * Math.max(0, rider.coast * side) : 0;
    rider.coast -= transfer * side;
    roll(s, s.players[i], i, j, side, Math.min(60, 46 - distance + transfer), "bump");
  });
}
