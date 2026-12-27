// Flights without steering are straight. Their landings cannot move
// until a new wave enters the sea. A new school also changes who can
// get to the gold first. Notice those events even between two pictures.
import { K, shadow, step } from "./rules.mjs";
import { both, breaks } from "./shoal.mjs";

const OPENING = 4, HORIZON = 90;

// Look only at the next three quarters of a second. A school lost to
// a bump or to an older ring must never light the edge. The other fish
// play out their delayed choices too, including any change of course.
export function throws(s) {
  const f = s.players[0];
  if (!f.curl || !f.wet || !f.hand || s.over || s.tick + 1 - f.since >= K.curl) return [];
  const future = structuredClone(s), wave = s.tick + 1;
  while (!future.over && future.tick < wave + HORIZON) {
    const events = step(future, future.tick === s.tick ? { down: false } : undefined);
    const hits = events.filter(e => e.kind === "spill" && !e.from && e.wave === wave);
    if (hits.length) return hits.map(e => ({
      who: e.who, take: !!e.meal && events.some(b => b.stolen && !b.who),
    }));
  }
  return [];
}

export function sight() {
  let white, targets, checked, marked, until;
  const flights = [];
  function reset() {
    white = checked = marked = undefined;
    until = -1;
    flights.length = 0;
  }
  reset();
  function tick(s) {
    if (s.events.some(e => e.kind === "leap" || e.kind === "help" || e.kind === "take" || e.kind === "scatter" || e.kind === "rob")) {
      white = undefined;
      flights.length = 0;
    } else if (s.players[0].hand || s.players[0].wet) white = undefined;
    // Rose can open her fins on the way down. Discard any old straight
    // crossing she just banked away from, even between two pictures.
    if (breaks(s)) for (let i = 1; i < s.players.length; i++) {
      const f = s.players[i];
      if (!f.wet && f.hand && (f.hand.dx || f.hand.dy)) white = flights[i] = undefined;
    }
  }
  function read(s) {
    if (s.over) return { aim: null, claimed: false, claims: [], targets: [] };
    const [you] = s.players;
    // The first rival to reach each school.
    const claims = [];
    for (let i = 1; i < s.players.length; i++) {
      if (s.players[i].wet) continue;
      if (flights[i] === undefined || s.mode === "versus") {
        const hit = shadow(s, i).hit;
        flights[i] = hit && { ...hit, who: i };
      }
      const hit = flights[i];
      if (!hit) continue;
      const j = claims.findIndex(c => !both(s) || c.n === hit.n), old = claims[j];
      if (!old) claims.push(hit);
      else if (hit.tick < old.tick || hit.tick === old.tick && hit.part < old.part) claims[j] = hit;
    }
    // Only a held stroke draws the beads along the flight. Recast it
    // from the nose every picture, through pressure, turns and lifts.
    const changing = s.tick && (you.wet || you.hand || s.mode === "versus");
    const aim = changing ? shadow(s, 0, claims) : white ??= shadow(s, 0, claims);
    // One breath per landing, even if a second wave cuts across it.
    // The edge itself always answers the current release.
    if (checked !== s.tick) {
      targets = throws(s);
      checked = s.tick;
      if (targets.length && marked !== you.launches) {
        marked = you.launches;
        until = s.tick + OPENING;
      }
    }
    return { aim, claimed: claims.length > 0, leader: claims[0]?.who, claims, targets };
  }
  function pulse(tick) {
    return Math.sin(Math.PI * Math.max(0, (until - tick) / OPENING));
  }
  return { read, reset, tick, pulse, get slow() { return until; } };
}
