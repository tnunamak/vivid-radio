// The first swim. Each step asks for one act and moves on when the act happens,
// never when a text has been read. It runs on the real rules in a small sea.
import { createMatch, warmth } from "./rules.mjs?v=4";

const SAFE = { players: 4, radius: 1200, corals: 25, stones: 25, motes: 160, reef: "open", blooms: 0, bloomsEach: 0, pearls: [], start: 70,
  tides: [[1e9, 1, 1]], drain: 0, tired: 5 };

export const words = {
  mouse: { swim: "Point where you want to swim.", hold: "Hold the button", go: "let go", press: "Press", dash: "Click once to dash" },
  touch: { swim: "Put a thumb down and push.", hold: "Hold with your other thumb", go: "let go", press: "Press", dash: "Tap once to dash" },
  both: { swim: "Swim with W A S D. Point with the mouse.", hold: "Hold the button", go: "let go", press: "Press", dash: "Press Shift to dash" },
  keys: { swim: "Swim with the arrow keys.", hold: "Hold Space", go: "let go", press: "Press Space", dash: "Press Shift to dash" },
  pad: { swim: "Swim with the stick.", hold: "Hold A", go: "let go", press: "Press A", dash: "Press B to dash" },
};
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
  let step = 0, since = 0, eaten = 0, done = false, struck = 0, caught = 0, returned = 0, flown = 0, dazed = 0, hot = 0, given = 0;
  const steps = [
    { say: k => words[k].swim + " Eat the small lights.", met: () => eaten >= 4 },
    { say: k => words[k].hold + " to grab a stone. Watch it heat up.", met: () => hot >= 2, slow: "Swim close to a stone. When it lights up, grab it and keep holding." },
    { say: k => "Point at a jelly and " + words[k].go + ".", met: () => struck > 0, slow: "What glows hurts. The longer you hold, the harder it hits." },
    { say: k => words[k].press + " as the ring turns blue to catch it. Let go to send it back.", met: () => returned > 0, slow: "Wait for the ring to turn blue, then press. Let go to send it back." },
    { say: k => words[k].hold + " on a coral, then " + words[k].go + " to fly.", met: () => flown > 0, slow: "Swim close to a coral and hold. Let go when you are swinging the way you point." },
    { say: k => words[k].dash + " into a jelly. It drops what it holds.", met: () => dazed > 0, slow: "A dash costs a little light. It knocks a rival loose, or gets you out of the way." },
    { say: () => "Green rings are gifts. Read them, then swim into one.", met: () => given > 0, slow: "A gift changes how you play for the whole match. Take one of the three." },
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
    if (step === 3 && j === partner) return throwing();
    // Nobody takes your first gift from under you.
    if (step === 6) { const x = me.x - j.x, y = me.y - j.y, d = len(x, y) || 1, go = d < 620 ? -300 : 0; return { x: x / d * go, y: y / d * go, hold: false, burst: false }; }
    const x = me.x - j.x, y = me.y - j.y, d = len(x, y) || 1, want = step === 5 || step === 2 ? 210 + i * 30 : 340 + i * 40, go = d > want + 40 ? 130 : 0;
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
  // Ahead of you and a little below, where no words lie over them.
  function grow() { const side = me.vx < 0 ? -1 : 1; match.bloom(me.x + side * 170, me.y + 210); }
  return {
    match, others,
    // The only moves worth naming just now. Anything else on the screen would talk over it.
    get only() { return [[], ["grab", "throw"], ["grab", "throw"], ["catch"], ["fly"], ["dash", "wrestle"], []][step] || []; },
    get step() { return step; }, get steps() { return steps.length; }, get done() { return done; },
    // The first thing to catch comes in slowly.
    get slow() { return step === 3 && !me.line && match.incoming(me, .55) ? .4 : 1; },
    text: kind => done ? "" : since > 11 && steps[step].slow || steps[step].say(kind),
    // Called after every step of the match with what just happened.
    watch(events, dt) {
      if (done) return false;
      since += dt; follow();
      for (const e of events) {
        if (e.kind === "eat" && e.slot === 0) eaten++;
        if (e.kind === "catch" && e.slot === 0) caught++;
        if (e.kind === "release" && e.slot === 0 && e.caught && e.heat) returned++;
        if (e.kind === "hit" && e.by === 0) struck++;
        if (e.kind === "gift" && e.slot === 0) given++;
        if (e.kind === "daze" && e.by === 0) dazed++;
        if (e.kind === "release" && e.slot === 0 && e.on === "coral" && e.why === "chose" && e.heat) flown++;
      }
      hot = me.line && me.line.kind !== "coral" ? Math.max(hot, warmth(me.wound, R, me.k.most)) : 0;
      // Nobody can fail here, and nobody goes dark.
      for (const j of match.jellies) if (j.light < 45) j.light = 45;
      if (step === steps.length - 1 && !given) {
        // Swim off, and the gifts grow again in front of you.
        const pods = match.bodies.filter(b => b.kind === "pod" && !b.gone);
        if (!pods.some(b => len(b.x - me.x, b.y - me.y) < 720)) { for (const b of pods) b.gone = true; grow(); }
      }
      if (!steps[step].met()) return false;
      step++; since = 0; wait = 30; struck = caught = returned = flown = dazed = 0;
      done = step >= steps.length;
      // The last thing to learn grows where you are already heading.
      if (step === steps.length - 1) grow();
      return true;
    },
  };
}
