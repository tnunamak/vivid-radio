// A beginner who does what each line of the lesson says and nothing cleverer.
// It reacts late and aims loosely. If it cannot finish, the words are not enough.
// node scripts/last-light/pupil.mjs   plays forty of them and says how long each step took
import { fileURLToPath } from "node:url";
import { random, warmth, STEP } from "../../public/last-light/rules.mjs";
import { createLesson } from "../../public/last-light/lesson.mjs";
const len = Math.hypot;
export function createPupil(lesson, seed = 1) {
  const { match } = lesson, me = match.jellies[0], rnd = random(seed), input = { x: 0, y: 0, hold: false, burst: false };
  const near = kind => match.bodies.filter(b => b.kind === kind && b !== me && !b.gone && !b.holder).sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y))[0];
  let wait = 0, press = 0, seen = null;
  const to = (b, off = .2) => { const x = b.x - me.x, y = b.y - me.y, a = (rnd() - .5) * 2 * off, c = Math.cos(a), s = Math.sin(a); input.x = x * c - y * s; input.y = x * s + y * c; };
  const lit = kind => match.target(me)?.kind === kind;
  return {
    think() {
      input.burst = false;
      // Sees the ring close, and presses a quarter to half a second after noticing it.
      if (lesson.step === 3) {
        const hot = me.line ? null : match.incoming(me, .85);
        if (hot && hot.body !== seen) { seen = hot.body; press = match.time + Math.max(.1, hot.in * (.55 + rnd() * .5)); input.hold = false; }
        if (press && match.time > press) { press = 0; input.hold = true; wait = 20; }
        if (!hot && !press && wait-- <= 0) { input.hold = false; seen = null; to(match.jellies[1]); input.x *= .1; input.y *= .1; }
        return input;
      }
      if (wait-- > 0) return input;
      wait = 10 + Math.floor(rnd() * 10); // looks again three to six times a second
      if (lesson.step === 0) { const m = [...match.motes].sort((a, b) => len(a.x - me.x, a.y - me.y) - len(b.x - me.x, b.y - me.y))[0]; to(m); }
      else if (lesson.step === 1) { if (me.line) { input.hold = true; } else { const b = near("stone"); to(b); input.hold = !input.hold && lit("stone"); } }
      else if (lesson.step === 2) {
        const foe = near("jelly");
        if (me.line?.kind === "stone") { to(foe, .14); if (warmth(me.wound, match.R) && len(foe.x - me.x, foe.y - me.y) < 420) input.hold = false; }
        else { const b = near("stone"); to(b); input.hold = !input.hold && lit("stone"); }
      } else if (lesson.step === 4) {
        if (me.line?.kind === "coral") { if (warmth(me.wound, match.R) && rnd() < .5) input.hold = false; }
        else if (me.line) input.hold = false; else { const b = near("coral"); to(b); input.hold = !input.hold && lit("coral"); }
      } else if (lesson.step === 6) { input.hold = false; const g = near("pod"); if (g) to(g); }
      else { input.hold = false; const foe = near("jelly"); to(foe, .1); if (len(foe.x - me.x, foe.y - me.y) < 190) input.burst = true; }
      return input;
    },
  };
}
export function lead(seed, most = 120) {
  const lesson = createLesson(5 + seed % 7), pupil = createPupil(lesson, seed), at = []; let step = 0;
  for (let t = 0; t < most / STEP && !lesson.done; t++) {
    const inputs = lesson.others.map(o => o?.think()); inputs[0] = pupil.think();
    lesson.watch([...lesson.match.step(inputs)], STEP);
    if (lesson.step !== step) { step = lesson.step; at.push(lesson.match.time); }
  }
  return { done: lesson.done, time: lesson.match.time, steps: at.map((t, i) => t - (at[i - 1] || 0)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = Array.from({ length: 40 }, (_, i) => lead(i + 1)), t = all.map(a => a.time).sort((a, b) => a - b);
  console.log("finished", all.filter(a => a.done).length, "of 40 · seconds", t[0].toFixed(0), t[20].toFixed(0), t[36].toFixed(0), t[39].toFixed(0));
  for (let s = 0; s < 6; s++) { const x = all.map(a => a.steps[s] ?? 99).sort((a, b) => a - b); console.log("step", s + 1, "half", x[20].toFixed(1), "nine in ten", x[36].toFixed(1), "worst", x[39].toFixed(1)); }
}
