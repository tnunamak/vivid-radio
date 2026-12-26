// The same song that spaces out the milk rings sets the distance between
// whales. Their part of the crossing ends before the last exchanges.
import { random, clamp, TAU } from "../../kit/run.mjs";

export function migration(s) {
  const r = random(s.seed ^ 133173), pod = [];
  const count = r.pick([1, 2, 2, 3]);
  const bar = (s.sea?.beat ?? 72) / 30;
  const last = Math.min(s.height - 8, s.height * r.in(.68, .92));
  const path = r.in(-.21, .21);
  const birth = s.sea?.births.find(a => a.h + 6 > last - 12);
  const side = (birth?.x ?? r.pick([-1, 1])) < 0 ? 1 : -1;
  for (let i = 0; i < count; i++) {
    const calf = i > 0, above = i === 1 ? 1 : -1;
    const top = last - i * bar * 1.78;
    const width = r.in(17.2, 22.5);
    const size = calf ? r.in(.32, .52) : r.in(.91, 1.4);
    const yaw = r.in(-.21, .63), roll = r.in(-.43, .36);
    const rise = r.in(-.11, .14);
    const offset = calf ? r.in(.09, .18) * above : 0;
    const rate = r.in(1.32, 1.68) * (calf ? 1.33 : 1);
    const phase = r.in(0, TAU), near = r.in(.04, .16) + (i === 2 ? .22 : 0);
    pod.push({ top, width, size, yaw, roll, side, rise, path, offset, rate, phase, near, calf });
  }
  return pod;
}

export function crossing(animal, w, f) {
  const at = (f.h - w.top) / w.width + 1;
  if (at < 0 || at > 1) return;
  const t = f.time, q = w.phase + at * 2.42, s = w.side;
  const length = w.size * (.82 + .18 * Math.sin(Math.PI * at));
  const x = s * (at * 2.27 - 1.15) - .039 * f.x;
  const y = f.skyY + w.offset + w.rise + .21 * Math.sin(w.path + at * 3.82) - .15;
  const yaw = (s === 1 ? 0 : Math.PI) + s * (w.yaw + .43 * Math.cos(q * .86) - .41 * at);
  const bank = w.roll + .26 * Math.sin(t * .54 + w.phase);
  const heading = s * (w.path + .52 * Math.cos(w.path + at * 3.47));
  const opacity = clamp(Math.min(at * 6.82, (1 - at) * 5.1), 0, 1);
  const phase = w.rate * t + w.phase;
  animal(x, y, length, bank, yaw, heading, phase, w.near, opacity, w.calf ? .22 : .89);
}
