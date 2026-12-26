// Keep a few seconds of the actual water. Replaying pictures never steps
// the opponent, touches the recorder or changes the official finish.
import { STEP } from "../../kit/run.mjs";
import { motion } from "./view.mjs";

const capacity = 5 * 120;
const splash = 2.55;
const slow = .46;

export function finish() {
  const pictures = new Array(capacity);
  let change = 0, scene, seen = 0;
  function watch(s) {
    if (s.height - Math.max(s.rings[0].h, s.rings[1].h) > 22) return;
    const { tick, seed, height, sea, rings, winner, over, finish, events, lead } = s;
    // The beat and births never change. The rings move on the next step.
    pictures[tick % capacity] = {
      tick, seed, height, sea, over, winner, finish, lead,
      rings: rings.map(r => ({ ...r })), events: events.slice(),
    };
    if (events.some(e => e.kind === "through" || e.kind === "beside")) change = tick;
  }
  function look(s, w, h, time, end, calm, live) {
    if (end < splash || calm) {
      const age = Math.min(end * .35, calm ? .19 : .9);
      const f = live(s, w, h, time - end + age, age, calm);
      f.still = calm && end >= .7;
      return f;
    }
    // If the decisive exchange is still in sight, start before the
    // approach. Otherwise watch the final two seconds of the chase.
    const back = s.tick - change;
    const span = back < 384 ? Math.max(173, back + 104) : 240;
    const start = Math.max(1, s.tick - span);
    const now = Math.min(s.tick, start + Math.floor((end - splash) * slow / STEP));
    if (!scene || seen > now) {
      scene = motion();
      seen = start - 1;
    }
    while (seen < now) {
      seen++;
      const picture = pictures[seen % capacity];
      if (picture?.tick === seen) scene.watch(picture);
    }
    const at = pictures[now % capacity];
    if (at?.tick !== now) return live(s, w, h, time, .08, false);
    const pause = Math.max(0, (end - splash) * slow - (s.tick - start) * STEP);
    const age = Math.min(.084, pause);
    const f = scene.look(at, w, h, time - end + (now - s.tick) * STEP + age, age, false);
    f.replay = at;
    f.still = pause >= .084;
    return f;
  }
  return { watch, look };
}
