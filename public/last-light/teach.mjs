// What to say beside your jelly, at the moment it is true. Each move is named
// until you have made it a few times, and then never again. Nobody has to have
// read anything, and nobody who knows how to play is told.
import { release, warmth } from "./rules.mjs?v=5";
export const ENOUGH = 4;
// The move that was just made, if it was one worth learning.
export function learned(e, slot) {
  if (e.slot !== slot) return null;
  if (e.kind === "catch") return "catch";
  if (e.kind === "grab" && e.on === "stone") return "grab";
  if (e.kind === "release" && e.why === "chose" && e.heat) return e.on === "coral" ? "fly" : e.on === "jelly" ? "wrestle" : "throw";
  if (e.kind === "burst") return "dash";
  return null;
}
// `only` keeps to the moves you have met so far.
export function cue(match, me, done = {}, words = {}, only = null) {
  if (me.out) return null;
  const { R } = match, fresh = id => (!only || only.includes(id)) && !(done[id] >= ENOUGH), b = me.line;
  if (me.holder) return { id: "dash", text: "Dash to slip free", now: true };
  if (!b) {
    const hot = me.dazedUntil <= match.time && match.incoming(me, .85), again = me.emptyUntil > match.time;
    // Pressed a blink early, it will still be caught. All there is to do is not let go.
    if (hot && me.eager && hot.flight === me.eagerFor) return fresh("catch") ? { id: "catch", text: "Keep holding", now: true } : null;
    if (hot) return fresh("catch") ? !again && hot.in <= R.catch * me.k.catch ? { id: "catch", text: "Press now", now: true } : { id: "catch", text: "Wait" } : null;
    // A dash that lands is how a rival is caught hold of, and nobody finds that alone.
    if ((fresh("dash") || fresh("wrestle")) && !(done.wrestle >= 2) && me.light > 20 && match.time - me.burstAt > R.burstRest) {
      const [ax, ay] = me.aim, far = Math.hypot(ax, ay) || 1;
      for (const f of match.jellies) { const x = f.x - me.x, y = f.y - me.y, d = Math.hypot(x, y); if (f !== me && !f.out && d < 190 && (x * ax + y * ay) / d / far > .86 && f.steadyUntil <= match.time && f.dazedUntil <= match.time && f.guardUntil <= match.time) return { id: "dash", text: "Dash into it", now: true }; }
    }
    // The first thing everyone does with a button is tap it.
    if (match.time - me.tappedAt < 1.6 && fresh("throw")) return { id: "throw", text: "Hold it longer", now: true };
    const t = match.target(me); if (!t) return null;
    if (t.kind === "jelly") return fresh("wrestle") ? { id: "wrestle", text: "Stunned. Hold to grab it", now: true } : null;
    if (t.kind === "stone") return fresh("grab") ? { id: "grab", text: "Hold to grab" } : null;
    if (t.kind === "coral") return fresh("fly") && !fresh("throw") ? { id: "fly", text: "Hold to swing" } : null;
    return null;
  }
  // Whoever holds something cannot catch, and nobody guesses that.
  if (b.kind === "stone" && fresh("catch")) { const hot = match.incoming(me, .85); if (hot && hot.in > .3) return { id: "free", text: "Let go to free your hands", now: true }; }
  if (b.kind === "coral") return !fresh("fly") ? null : warmth(me.wound, R, me.k.most) && release(me, R).how === "clean" ? { id: "fly", text: "Let go to fly", now: true } : { id: "fly", text: "Point where to fly" };
  if (b.kind !== "stone" && b.kind !== "jelly") return null;
  const id = b.kind === "stone" ? "throw" : "wrestle", warm = warmth(me.wound, R, me.k.most);
  // Once throwing is easy, there is more in the same thumb.
  if (!fresh(id)) return warm && me.auto && words.aim && fresh("aim") ? { id: "aim", text: words.aim } : null;
  if (!warm) return { id, text: "Keep holding" };
  return release(me, R, match.jellies).mark ? { id, text: "Let go", now: true } : { id, text: me.auto ? "Swim nearer to a rival" : "Point at a rival" };
}
// Words are slower than stones. For the first few catches of a life the sea waits a little.
// It offers this often, caught or not, so nobody can live in slow motion.
export const SLOW = .4, WAITS = 14;
export function patience(match, me, done = {}) {
  if (me.out || (done.catch || 0) >= ENOUGH || (me.line && me.line.kind !== "stone") || (done.wait || 0) >= WAITS || me.dazedUntil > match.time) return 1;
  return match.incoming(me, .62) ? SLOW : 1;
}
// Counts each throw it slowed for, once, however many are in the water together.
export function createPatience() {
  const seen = new Set();
  return (match, me, done, spend) => {
    const k = patience(match, me, done), id = k < 1 && match.incoming(me, .62).flight;
    if (id && !seen.has(id)) { seen.add(id); spend(); }
    return k;
  };
}
// Everything there is to know, in the order you meet it. One line each.
export const RULEBOOK = words => [
  ["Swim", words.swim + "."], ["Light", "Eat the small lights. Light is your life, and the brighter you are the bigger you get."],
  ["Throw", words.hold + " to whirl a stone, and let go to throw it. Longer is hotter, and hotter hurts more."],
  ["Aim", words.how],
  ["Catch", words.press + " when the ring turns blue, with empty hands. Let go to send it back faster."],
  ["Dash", words.dash + ". It costs a little light, dodges a throw and stuns who you hit. Hold a stunned rival to throw them."],
  ["Gifts", "Take one of three. You can keep three, and some two make a third thing."],
  ["Fly", words.hold + " beside a coral, then let go to fling yourself. You are the stone."],
  ["The dark", "It closes in and drinks your light. Stay inside the ring and follow the arrows."],
];
