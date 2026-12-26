// Flights without steering are straight. Their landings cannot move
// until a new wave enters the sea. A new school also changes who can
// get to the gold first. Notice those events even between two pictures.
import { shadow } from "./rules.mjs";

export function sight() {
  let white, red;
  function reset() { white = red = undefined; }
  function tick(s) {
    if (s.events.some(e => e.kind === "leap" || e.kind === "scatter")) reset();
    else if (s.players[0].hand || s.players[0].wet) white = undefined;
  }
  function read(s) {
    if (s.over) return { aim: null, claimed: false };
    const [you, rival] = s.players;
    if (!rival || rival.wet) red = null;
    else if (red === undefined || s.mode === "versus") red = shadow(s, 1).hit;
    // Only a held stroke draws the beads along the flight. Recast it
    // from the nose every picture, through pressure, turns and lifts.
    const changing = s.tick && (you.wet || you.hand || s.mode === "versus");
    const aim = changing ? shadow(s, 0, red) : white ??= shadow(s, 0, red);
    return { aim, claimed: !!red };
  }
  return { read, reset, tick };
}
