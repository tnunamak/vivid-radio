// The first swim. Each step asks for one act and moves on when the act happens,
// never when a text has been read. It runs on the real rules in a small sea.
import { createMatch, warmth } from "./rules.mjs?v=5";

const SAFE = { players: 4, radius: 1200, corals: 25, stones: 25, motes: 160, reef: "open", blooms: 0, bloomsEach: 0, pearls: [], start: 70,
  tides: [[1e9, 1, 1]], drain: 0, tired: 5 };

const NEAREST = "A throw goes for the nearest rival. ", POINT = "Point at a stone and hold the button.";
export const words = {
  mouse: { swim: "Point where you want to swim", hold: "Hold the button", grab: POINT, press: "Press", dash: "Right-click to dash", how: "A throw goes where you point. Swim with W A S D and the mouse only aims." },
  touch: { swim: "Slide your left thumb to swim", hold: "Hold the big button", press: "Press", dash: "Tap the dash button", aim: "Slide to aim", how: NEAREST + "Slide the thumb that holds to aim it yourself, or back to the middle to put it down." },
  both: { swim: "Swim with W A S D", hold: "Hold the mouse button", grab: POINT, press: "Press", dash: "Press Shift to dash", how: "A throw goes where the mouse points, whichever way you swim." },
  keys: { swim: "Swim with the arrow keys", hold: "Hold Space", press: "Press Space", dash: "Press Shift to dash", how: NEAREST + "Use a mouse with W A S D to aim it yourself." },
  pad: { swim: "Swim with the left stick", hold: "Hold A", press: "Press A", dash: "Press B to dash", aim: "Right stick aims", how: NEAREST + "Push the right stick to aim it yourself." },
};
// The same words for hands that have swapped sides.
export const wordsFor = (kind, lefty = false) => { const w = words[kind] || words.mouse; return kind === "touch" && lefty ? { ...w, swim: w.swim.replace("left", "right") } : w; };
const len = Math.hypot;

export function createLesson(seed = 5) {
  const match = createMatch({ seed, rules: SAFE }), me = match.jellies[0], R = match.R;
  // Begin in open water near the middle, far from the dark.
  let best = -1e9;
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, d = i * 5, x = Math.cos(a) * d, y = Math.sin(a) * d;
    const room = Math.min(...match.bodies.map(b => b === me ? 1e9 : len(b.x - x, b.y - y) - b.r));
    if (Math.min(room, 110) > best) { best = Math.min(room, 110); me.x = x; me.y = y; }
  }
  const partner = match.jellies[1];
  let step = 0, eaten = 0, swum = 0, done = false, struck = 0, returned = 0;
  me.takes = ["stone"]; // Coral and the rest wait for a later match.
  // Eight words at most, and always about what to do this moment.
  const holding = (w, then) => !me.line ? w.grab || w.hold + " near a stone." : !warmth(me.wound, R) ? "Keep holding. It heats up." : then;
  const steps = [
    { say: w => swum < .8 ? w.swim + "." : "Swim into the small lights.", met: () => eaten >= 3 },
    { say: w => holding(w, me.auto ? "Let go to throw it." : "Point at a jelly and let go."), met: () => struck > 0 },
    { say: w => me.line ? me.caught ? "Let go to send it back." : "Let go. Catch with empty hands." : w.press + " when the ring turns blue.", met: () => returned > 0 },
  ];
  const near = (from, kind, not) => match.bodies.filter(b => b.kind === kind && b !== not && !b.gone && !b.holder).sort((a, b) => len(a.x - from.x, a.y - from.y) - len(b.x - from.x, b.y - from.y))[0];
  // The others drift. One of them throws, slowly and plainly, when it is time to catch.
  let wait = 0;
  function throwing() {
    const x = me.x - partner.x, y = me.y - partner.y, d = len(x, y) || 1, input = { x: 0, y: 0, hold: false, burst: false };
    wait--;
    if (partner.line) {
      input.hold = true; input.x = x; input.y = y;
      if (warmth(partner.wound, R) >= 1 && partner.wound > .7 && d < 420) { input.hold = false; wait = 60; }
      return input;
    }
    const s = near(partner, "stone"), ds = s ? len(s.x - partner.x, s.y - partner.y) : 1e9;
    if (d > 400 || d < 230) { const go = d > 400 ? 1 : -1; input.x = x / d * 300 * go; input.y = y / d * 300 * go; }
    // A stone is always at hand, so nobody waits for the lesson.
    if (s && ds > 260 && wait < 60) { s.x = partner.x - x / d * 120; s.y = partner.y - y / d * 120; s.vx = s.vy = 0; }
    else if (s && wait <= 0) { input.x = s.x - partner.x; input.y = s.y - partner.y; input.hold = !partner.hold; }
    return input;
  }
  const others = match.jellies.map((j, i) => j === me ? null : { think() {
    if (step === 2 && j === partner) return throwing();
    const x = me.x - j.x, y = me.y - j.y, d = len(x, y) || 1, want = step === 1 ? 210 + i * 30 : 340 + i * 40, go = d > want + 40 ? 130 : 0;
    return { x: x / d * go, y: y / d * go, hold: false, burst: false };
  } });
  // There is no way out of the lesson. The water comes with you, and what falls behind
  // is met again ahead, well out of sight.
  function follow() {
    const { tide } = match, x = me.x - tide.x, y = me.y - tide.y, d = len(x, y), leash = 200; if (d <= leash) return;
    tide.x += x / d * (d - leash); tide.y += y / d * (d - leash);
    const round = b => { const bx = b.x - tide.x, by = b.y - tide.y, far = len(bx, by); if (far <= R.radius) return; const nx = tide.x - bx / far * (R.radius - 20), ny = tide.y - by / far * (R.radius - 20); if (b.kind === "coral") match.replant(b, nx, ny); else { b.x = nx; b.y = ny; } };
    for (const b of match.bodies) if (b.kind !== "jelly" && b.kind !== "pod" && !b.holder && !b.hot && !match.jellies.some(j => j.line === b)) round(b);
    match.motes.forEach(round);
  }
  return {
    match, others,
    // The only moves worth naming just now. Anything else on the screen would talk over it.
    get only() { return [[], ["grab", "throw"], ["catch"]][step] || []; },
    get step() { return step; }, get steps() { return steps.length; }, get done() { return done; },
    // The first thing to catch comes in slowly.
    get slow() { return step === 2 && !me.line && match.incoming(me, .55) ? .4 : 1; },
    text: (kind, lefty) => done ? "" : steps[step].say(wordsFor(kind, lefty)),
    // Called after every step of the match with what just happened.
    watch(events, dt) {
      if (done) return false;
      follow(); if (len(me.vx, me.vy) > 120) swum += dt;
      for (const e of events) {
        if (e.kind === "eat" && e.slot === 0) eaten++;
        if (e.kind === "release" && e.slot === 0 && e.caught && e.heat) returned++;
        // Brushing someone with a stone still in hand teaches nothing about letting go.
        if (e.kind === "hit" && e.by === 0 && !me.line) struck++;
      }
      // Nobody can fail here, and nobody goes dark.
      for (const j of match.jellies) if (j.light < 45) j.light = 45;
      if (!steps[step].met()) return false;
      step++; wait = 30; struck = returned = 0;
      done = step >= steps.length;
      return true;
    },
  };
}
