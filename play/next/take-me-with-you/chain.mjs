// The chain of hands. Whoever goes into the moon with the player, in a race that was never won before, takes hold
// of it, and it never gets shorter: a lost race costs a race and no hand. It hangs from the moon of that race, and
// the last hand of a moon reaches the sea. Then the next moon has its light. No rule of a race knows of it.
import { clamp, mix } from "../../kit/run.mjs";
import { whole } from "../../kit/progress.mjs";
import { glint, ring, tint } from "./brush.mjs";
import { ASKS } from "./fork.mjs";
import { hanging, paintDiver } from "./divers.mjs";

export const RACES = 18;
// The first race of each moon is the one that brings one more rival (./rules.mjs).
export const MOONS = [{ from: 1, hands: 4 }, { from: 5, hands: 6 }, { from: 11, hands: 8 }];
export const moonOf = race => MOONS.findLast(m => race >= m.from) ?? MOONS[0];
// So many hands hang from this moon.
export const held = (moon, won) => clamp(won - moon.from + 1, 0, moon.hands);

// What the phone keeps: the dress of each hand, in the order of the races, and what has been tried (./trial.mjs). Whoever came further before there was a
// chain has those hands too, in some dress.
const TRIED = [...ASKS.map(q => q.id), "alone"]; // alone: has been in the moon without a hand (./alone.mjs).
const some = i => 1 + i * 7 % 10, dress = (v, i) => { const q = whole(v, -6, 10, 0); return q === 0 || q === -1 ? some(i) : q; };
export function read(it, level = 1) {
  const hands = Array.isArray(it?.hands) ? it.hands.slice(0, RACES).map(dress) : []; while (hands.length < Math.min(RACES, level) - 1) hands.push(some(hands.length));
  return { hands, won: hands.length, tried: TRIED.filter(id => Array.isArray(it?.tried) && it.tried.includes(id)) };
}
export const both = (a, b) => ({ ...a.hands.length >= b.hands.length ? a : b, tried: TRIED.filter(id => a.tried.includes(id) || b.tried.includes(id)) });
export const joined = (now, silk) => { const hands = [...now.hands, dress(silk, now.hands.length)].slice(0, RACES); return { ...now, hands, won: hands.length }; };

// Where a moon stands when a race is over, small enough that its whole chain fits between it and the sea. foot: what
// the words under the sea and the buttons need of the height.
export function seat(w, h, moon, foot = 0) {
  const i = MOONS.indexOf(moon), sea = Math.min(h * .78, h - foot), r = 54 - 6 * i, link = Math.min(46, (sea - 104) / 8), top = sea - 4 - link * moon.hands;
  return { x: w * .64, y: top - r * .9, r, link, top, sea };
}

// hands: those of before. joins: the dress of a new one, who comes flying `from` somewhere. comes, kicks, lights:
// how far that is, the swing of the chain after it, and the light of the next moon, 0 to 1 each. small: it hangs in the
// sky before a race, over the sea and without the next moon, and who is missing is only a dot.
export function chain(g, { x, r, y, link, top, sea }, { moon, hands, joins = null, from, comes = 1, kicks = 1, lights = 1, shown = 1, small = false }, time, calm) {
  const had = held(moon, hands.length), full = had + (joins !== null), still = calm ? 0 : 1;
  const swing = still * 9 * Math.sin(kicks * 11) * (1 - kicks), at = j => ({ x: x + (j / moon.hands) ** 1.3 * (still * 7 * Math.sin(time * 1.1 - j * .5) + swing), y: top + j * link });
  const next = !small && MOONS[MOONS.indexOf(moon) + 1];
  if (next) { // It is there from the first race on, and has its light when the chain below it is whole.
    const lit = full === moon.hands ? joins === null ? 1 : lights : 0, u = { x: x * .31, y: Math.max(40, y * .34), r: 19 }, own = held(next, hands.length + (joins !== null));
    g.disc(u.x, u.y, 58, 0xffd98a, .34 * lit * shown, 28, 0); g.disc(u.x, u.y, u.r + 1.6, RIM, .5 * shown, 30); g.disc(u.x, u.y, u.r, tint(0x7f7fab, 0xffde82, lit), shown, 30);
    if (lit > 0 && lit < 1) ring(g, u.x, u.y, u.r + 34 * lit, 2.6, 0xfffdf0, (1 - lit) * shown, 0, Math.PI * 2, 32);
    for (let i = 0; i < next.hands; i++) g.disc(u.x, u.y + u.r + 8 + i * 7.5, 2, i < own ? 0xffd45a : 0xc9c9ec, (i < own ? 1 : .5) * shown, 8);
  }
  const k = link * .74, body = (i, silk, upper, lower, chest, shade) => paintDiver(g, hanging({ id: i + 2, silk, k, p: chest, hand: upper, second: lower, side: i % 2 ? 1 : -1, time: calm ? 0 : time, shade }), calm ? 0 : time, false);
  const place = i => { const a = at(i), b = at(i + 1); return { x: (a.x + b.x) / 2 + (i % 2 ? 1 : -1) * link * .3, y: (a.y + b.y) / 2 }; };
  // Whoever is still missing, down to the sea: the shape of somebody, in the colour of the evening. The next one is gold, and reaches up.
  g.alpha(shown);
  for (let i = moon.hands - 1; i >= full; i--) {
    const next = i === full, a = at(i); if (small && !next) { const b = place(i); g.disc(b.x, b.y, 3.6, RIM, .5, 10); g.disc(b.x, b.y, 2.2, 0xc9c9ec, .8, 10); continue; }
    const up = { x: a.x, y: a.y + (next ? 5 + still * 2 * Math.sin(time * 5) : 1) };
    body(i, 0, up, i + 1 < moon.hands ? at(i + 1) : null, place(i), next ? 0xe2b04c : 0x6a76ae);
    if (next) for (const [w, c, l] of [[4.4, RIM, .6], [2, 0xffd45a, 1]]) ring(g, a.x, a.y, 7, w, c, l * shown, 0, Math.PI * 2, 20);
  }
  const own = hands.slice(moon.from - 1, moon.from - 1 + had);
  for (let i = 0; i < own.length; i++) body(i, own[i], at(i), i + 1 < own.length || joins !== null && comes === 1 ? at(i + 1) : null, place(i));
  if (joins !== null && comes > 0) {
    const to = place(had), t = calm ? 1 : comes * comes * (3 - 2 * comes), c = { x: Math.max(from.x, to.x) + 84, y: mix(from.y, to.y, .45) }, on = f => ({ x: (1 - f) ** 2 * from.x + 2 * f * (1 - f) * c.x + f * f * to.x, y: (1 - f) ** 2 * from.y + 2 * f * (1 - f) * c.y + f * f * to.y }), p = on(t), grab = at(had);
    if (!calm && kicks < .5) for (let i = 1; i < 16; i++) { const q = on(i / 16); g.disc(q.x, q.y, 3.1, RIM, .6 * (1 - 2 * kicks), 9); g.disc(q.x, q.y, 2.1, i / 16 < t ? 0xffd45a : WHITE, 1 - 2 * kicks, 9); }
    const near = clamp((t - .72) / .28, 0, 1), hand = { x: mix(p.x + (had % 2 ? -1 : 1) * k * .3, grab.x, near), y: mix(p.y - k * .7, grab.y, near) };
    g.alpha(shown * Math.min(1, comes * 6)); body(had, joins, hand, null, p); g.alpha(shown);
    if (comes === 1) { glint(g, grab.x, grab.y, 6 + 24 * (1 - kicks), 0xfffdf0); if (kicks < 1) for (const [wide, tone, a] of [[6, RIM, .5], [3, 0xffd45a, 1]]) ring(g, grab.x, grab.y, 8 + 34 * Math.sqrt(kicks), wide, tone, a * (1 - kicks), 0, Math.PI * 2, 32); }
  }
  // The last hand is in the sea, and rings go out from it.
  if (!small && full === moon.hands && (joins === null || comes === 1)) { const b = at(moon.hands); for (let i = 0; i < 3; i++) { const u = calm ? .3 + i * .25 : (time * .4 + i / 3) % 1; for (const side of [-1, 1]) g.line(b.x + side * (8 + 58 * u), sea + 3 + 5 * u, b.x + side * (26 + 82 * u), sea + 3 + 5 * u, 2.2, 0xffe7a3, .85 * (1 - u) * shown, .4); } glint(g, b.x, b.y, 11, 0xfffdf0); }
  g.alpha(1);
}
const RIM = 0x131738, WHITE = 0xf3ecff;
