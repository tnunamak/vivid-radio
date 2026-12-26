// The page, recording playback and simulated hands all consume the same
// queue. A down and an up between pictures still yield one tick of contact.
import { tenth } from "../../kit/run.mjs";
import { GAMES } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { motion } from "./view.mjs";

export function race(seed) {
  const model = GAMES.byabreath.begin({ start, step }, seed);
  const s = model.s, due = [], log = [], scene = motion();
  function send(letter, x, y) {
    if (s.over || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const row = [letter, tenth(x), tenth(y)];
    log.push([s.tick, ...row]);
    due.push(row);
  }
  function tick() {
    if (s.over || !log.length) return;
    model.step(due);
    scene.watch(s);
  }
  return { s, log, send, tick, look: scene.look };
}
