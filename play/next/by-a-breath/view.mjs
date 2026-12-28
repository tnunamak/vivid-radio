// Presentation is deliberately not part of the recording. A missed frame
// can drop a glint but never a stroke or a crossing.
import { STEP, clamp } from "../../kit/run.mjs";
import { ahead } from "./sight.mjs";
import { frame, rivalInView } from "./camera.mjs";
import { backdrop } from "./gl.mjs";
import { daylight, waves } from "./daylight.mjs";
import { whales } from "./whales.mjs";
import { school } from "./shoal.mjs";
import { racetrack } from "./rings.mjs";
import { streams } from "./streams.mjs";
import { arrival, burst } from "./arrival.mjs";
import { kelp } from "./kelp.mjs";
import { jet } from "./throat.mjs";
import { contact } from "./contact.mjs";
import { grip } from "./grip.mjs";
import { weary } from "./water.mjs";
import { sounding } from "./depth.mjs";

export function motion() {
  const past = [[], []], spin = [0, 1.8], bursts = [];
  let tick = -18, forecast, passed = -120, who = -1;
  const hand = grip();
  function rim(s, i) {
    const { x, h, r, a } = i ? rivalInView(s.rings[0], s.rings[1]) : s.rings[0];
    return { x, h, r, a };
  }
  function watch(s) {
    for (let i = 0; i < 2; i++) {
      const r = s.rings[i];
      // A ring that nobody steers loses its spin, and one sees it roll out.
      spin[i] += STEP * (1 - .85 * weary(r, s.sea)) * (2.1 + 3.8 * Math.sqrt(Math.max(.1, r.dh)) / Math.sqrt(r.r));
      if (s.tick % 4 === 0) {
        past[i].unshift(rim(s, i));
        if (past[i].length > 25) past[i].pop();
      }
    }
    hand.watch(s);
    for (const e of s.events) {
      if (e.kind !== "through" && e.kind !== "wake") continue;
      if (e.kind === "through") { passed = s.tick; who = e.who; }
      bursts.push({ tick: s.tick, at: [rim(s, e.who)], side: e.who, power: e.kind === "wake" ? .49 : 1 });
    }
    while (bursts.length && s.tick - bursts[0].tick > 96) bursts.shift();
  }
  function look(s, w, tall, time, end, calm) {
    if (tick < 0 || s.tick >= tick + 6) { forecast = ahead(s); tick = s.tick; }
    const crossing = forecast.pass, age = (s.tick - passed) * STEP + end;
    const into = crossing && crossing.clear > -.12 ? crossing.who : -1;
    const strength = into < 0 ? 0 : clamp((1.32 - crossing.time) * 1.85, 0, 1) * clamp((crossing.clear + .12) * 2.7, 0, 1);
    const f = frame(s, w, tall, time, end, calm, Math.max(0, 1 - age * 1.95));
    hand.look(f, s);
    f.coming = into; f.promise = strength; f.who = who;
    f.forecast = forecast; f.past = past;
    f.spin = spin.map(h => h + (time - s.tick * STEP) * 2.9);
    f.weary = [0, 1].map(i => weary(s.rings[i], s.sea));
    f.bursts = bursts;
    for (const burst of bursts) burst.age = (s.tick - burst.tick) * STEP + end;
    return arrival(f, s);
  }
  return { watch, look };
}

export function ocean(gl) {
  waves(gl);
  const back = backdrop(gl), sky = daylight(gl), pod = whales(gl), shoal = school(gl);
  const rings = racetrack(gl), trace = streams(gl), finish = burst(gl), forest = kelp(gl);
  const line = jet(gl), dent = contact(gl), depth = sounding(gl);
  return (f, s) => {
    s = f.replay ?? s;
    back.begin(f.w, f.tall);
    sky(f, s);
    forest(f, s);
    pod(f, s);
    shoal(f, s);
    back.show(f);
    rings(f, s);
    dent(f);
    line(f);
    trace(f);
    finish(f);
    depth(f, s);
  };
}
