// The first swim. Each step asks for one act and moves on when the act happens,
// never when a text has been read. It runs on the real rules in a small sea.
import { createMatch } from "./rules.mjs?v=1";

const SAFE = { players: 5, radius: 900, corals: 22, stones: 20, motes: 150, pods: 0, podsEach: 0, pearls: [],
  tides: [[1e9, 1, 1]], drain: 0 };

const words = {
  mouse: { swim: "Point where you want to swim.", grab: "Hold the button to grab the lit coral.", dash: "Click once to dash." },
  touch: { swim: "Touch the water. You swim there.", grab: "Touch the lit coral and hold on.", dash: "Tap once to dash." },
  keys: { swim: "Swim with the arrow keys.", grab: "Hold Space to grab the lit coral.", dash: "Press Shift to dash." },
  pad: { swim: "Swim with the stick.", grab: "Hold A to grab the lit coral.", dash: "Press B to dash." },
};

export function createLesson(seed = 5) {
  const match = createMatch({ seed, rules: SAFE }), me = match.jellies[0];
  // Begin in open water near the middle, far from the dark.
  let best = -1e9;
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, d = i * 5, x = Math.cos(a) * d, y = Math.sin(a) * d;
    const room = Math.min(...match.bodies.map(b => b === me ? 1e9 : Math.hypot(b.x - x, b.y - y) - b.r));
    if (Math.min(room, 110) > best) { best = Math.min(room, 110); me.x = x; me.y = y; }
  }
  // The others only drift. They are dim, so one good throw is enough.
  for (const j of match.jellies.slice(1)) j.light = 20;
  let step = 0, since = 0, eaten = 0, held = 0, swung = 0, dashes = 0, done = false, struck = false;
  const steps = [
    { say: k => words[k].swim + " Eat the small lights.", met: () => eaten >= 7 },
    { say: k => words[k].grab, met: () => held > .3, slow: "Swim close to a coral first. It lights up when you can reach it." },
    { say: () => "Keep holding, and point to one side of it. You swing round.", met: () => swung > .8, slow: "Hold on, and keep pointing ahead of yourself as you go round." },
    { say: () => "Now let go and fly.", met: e => e.some(e => e.kind === "release" && e.slot === 0 && e.on === "coral" && Math.hypot(me.vx, me.vy) > 210),
      slow: "Grab a coral, let the swing build speed, then let go." },
    { say: k => words[k].dash + " It costs a little light.", met: () => dashes >= 2 },
    { say: () => "Grab a stone, swing it, and let go at another jelly.", met: () => struck, slow: "Speed is what hurts. A stone glows orange when it is fast enough." },
  ];
  // Curious and slow, the others come to look once there is something to throw.
  const others = match.jellies.map(j => j === me ? null : { think() {
    const x = me.x - j.x, y = me.y - j.y, d = Math.hypot(x, y) || 1, go = step === steps.length - 1 && d > 250 ? 45 : 0;
    return { x: x / d * go, y: y / d * go, hold: false, burst: false };
  } });
  return {
    match, others,
    get step() { return step; }, get steps() { return steps.length; }, get done() { return done; },
    text: kind => done ? "" : since > 14 && steps[step].slow || steps[step].say(kind),
    // Called after every step of the match with what just happened.
    watch(events, dt) {
      if (done) return false;
      since += dt;
      for (const e of events) {
        if (e.kind === "eat" && e.slot === 0) eaten++;
        if (e.kind === "burst" && e.slot === 0) dashes++;
        if (e.kind === "hit" && e.by === 0) struck = true;
      }
      held = me.line?.kind === "coral" ? held + dt : 0;
      if (me.line?.kind === "coral" && Math.hypot(me.vx, me.vy) > 190) swung += dt;
      // Nobody can fail here.
      if (me.light < 45) me.light = 45;
      if (!steps[step].met(events)) return false;
      step++; since = 0;
      if (step === 4) dashes = 0;
      done = step >= steps.length;
      return true;
    },
  };
}
