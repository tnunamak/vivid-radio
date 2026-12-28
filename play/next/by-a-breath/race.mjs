// The page, recording playback and simulated hands all consume the same
// queue. A down and an up between pictures still yield one tick of contact.
import { tenth } from "../../kit/run.mjs";
import { GAMES } from "../games.mjs";
import { start, step } from "./rules.mjs";
import { motion } from "./view.mjs";
import { finish } from "./finish.mjs";

// model is for the first race, which teaches: ./first.mjs.
export function race(seed, model) {
  model ??= GAMES.byabreath.begin({ start, step }, seed, { still: 1 });
  const s = model.s, due = [], log = [], scene = motion(), last = finish();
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
    last.watch(s);
  }
  function look(state, w, h, time, end, calm) {
    return state.over ? last.look(state, w, h, time, end, calm, scene.look)
      : scene.look(state, w, h, time, end, calm);
  }
  return { s, log, send, tick, look };
}
