// Flights without steering are straight. Their landings cannot move
// until a new wave enters the sea. A new school also changes who can
// get to the gold first. Notice those events even between two pictures.
import { shadow } from "./rules.mjs";

export function sight() {
  let white;
  const flights = [];
  function reset() { white = undefined; flights.length = 0; }
  function tick(s) {
    if (s.events.some(e => e.kind === "leap" || e.kind === "scatter")) reset();
    else if (s.players[0].hand || s.players[0].wet) white = undefined;
  }
  function read(s) {
    if (s.over) return { aim: null, claimed: false };
    const [you] = s.players;
    let first = null;
    for (let i = 1; i < s.players.length; i++) {
      if (s.players[i].wet) continue;
      if (flights[i] === undefined || s.mode === "versus") {
        const hit = shadow(s, i).hit;
        flights[i] = hit && { ...hit, who: i };
      }
      const hit = flights[i];
      if (hit && (!first || hit.tick < first.tick || hit.tick === first.tick && hit.part < first.part)) first = hit;
    }
    // Only a held stroke draws the beads along the flight. Recast it
    // from the nose every picture, through pressure, turns and lifts.
    const changing = s.tick && (you.wet || you.hand || s.mode === "versus");
    const aim = changing ? shadow(s, 0, first) : white ??= shadow(s, 0, first);
    return { aim, claimed: !!first, leader: first?.who };
  }
  return { read, reset, tick };
}
