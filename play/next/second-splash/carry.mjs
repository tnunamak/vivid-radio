// The rule "home". Everybody has a place of his own on the shore. Gold is a
// point once its fish has brought it there, by a splash or by gliding in. On
// the way whoever touches that fish has it, in the air and on the shore. Waves
// throw and push, and never take gold. A recording says `home: true`. One
// without it plays as on the day it was made, where gold counts by itself.
import { Math } from "../../kit/maths.mjs";
import { point, R, wrap } from "./water.mjs";

// win: how many make a winner. door: metres to either side of his place where a
// fish is at home. reach: metres, how close a touch is. safe: ticks for which
// gold that was just robbed stays where it is, and who lost it cannot rob.
// among: ticks for which a rival is safe from the other rivals with the gold that
// he has just got. Without it five of them swap it in a heap that nobody can read.
// eye and sure: how far rivals miss gold and home, as a share of their usual
// error. haste: how long they rest. strut: ticks for which one two ahead of
// White shows off on the shore. At first a near miss is a touch and home is
// wide. In the last race only a hit counts, or gold changes hands by chance.
const APART = 38, ASIDE = 1.2, AMONG = 180;
const RACES = [
  { win: 3, door: 18, reach: 5, safe: 48, eye: 2, haste: 2.6, sure: 2.6 },
  { win: 4, door: 12, reach: 3.5, safe: 48, eye: 2, haste: 2.2, sure: 2, strut: 320 },
  { win: 5, door: 12, reach: 3.5, safe: 48, eye: 2.5, haste: 3.5, sure: 4 },
  { win: 5, door: 12, reach: 2.5, safe: 48, eye: 4, haste: 6, sure: 10 },
];
// At night the rivals aim better, find home sooner and rest for a shorter time.
const NIGHTS = [
  {},
  { eye: 1, haste: 1.3, sure: 1.5 },
  { eye: 1, haste: 1.4, sure: 2 },
  { eye: 1.1, haste: 1.7, sure: 3 },
];
// White's is at the bottom of the picture, and all lie equally far apart. The
// last race turns them all by the same angle. Its homes are as wide as in the first
// race then, for everybody, because a home that moves is harder to hit.
const TURNED = { door: 18 };
const AT = { 2: [0, Math.PI], 3: [0, 2.35, -2.35], 4: [0, 1.6, -1.6, Math.PI], 6: [0, 1.05, -1.05, 2.1, -2.1, Math.PI] };
export const homes = (level, players, tide = 1, turn = 0) => ({ at: turn ? AT[players].map(a => wrap(a + turn)) : AT[players], among: AMONG, ...RACES[level - 1], ...(tide > 1 && NIGHTS[level - 1]), ...(turn && TURNED) });

export const carries = (s, i) => !!s.held?.some(h => h.who === i);
export const indoors = (s, a, i) => R * Math.abs(wrap(a - s.home.at[i])) <= s.home.door;

// Where White can want to go, so that his finger is read by it: home with his
// gold, or else to gold or a fish that has some. n is below 0 where it is no
// gold. Eyes and hand are `late` ticks behind, so what he wanted until just now counts too.
export function wants(s, golds, late) {
  const mine = s.held.find(h => !h.who), home = { n: -1, ...point(s.home.at[0]) };
  const catches = [...golds, ...s.held.filter(h => h.who).map(({ who }) => ({ n: -1 - who, x: s.players[who].x, y: s.players[who].y }))];
  if (mine) return s.tick - mine.tick <= late ? [home, ...catches] : [home];
  return s.tick - s.had <= late ? [...catches, home] : catches;
}

// Who touches a fish with gold has it. asleep: White lies there without a finger.
export function rob(s, asleep) {
  for (const h of s.held) {
    const f = s.players[h.who];
    if (h.robbed && s.tick - h.tick < s.home.safe) continue;
    const calm = h.who && s.tick - h.tick < s.home.among;
    let robber = null, least = s.home.reach;
    s.players.forEach((o, j) => {
      if (j === h.who || calm && j || carries(s, j) || s.lost?.[j] > s.tick || !j && asleep) return;
      const far = Math.hypot(o.x - f.x, o.y - f.y);
      if (far < least) { least = far; robber = j; }
    });
    if (robber === null) continue;
    (s.lost ??= [])[h.who] = s.tick + s.home.safe;
    s.held = s.held.map(q => q === h ? { ...h, who: robber, tick: s.tick, robbed: true, second: false } : q);
    s.events.push({ kind: "rob", who: robber, from: h.who, n: h.n, x: f.x, y: f.y, wet: f.wet });
    part(s.players[robber], f);
  }
}

// The robber keeps his way. The robbed one is knocked off his, to the other
// side, or nobody could see which of the two has the gold now.
function part(o, f) {
  let x = f.x - o.x, y = f.y - o.y; const far = Math.hypot(x, y);
  if (far < .3) { x = -(o.vy || 1); y = o.vx || 0; }
  if (f.wet) {
    const side = Math.sign(x * Math.cos(f.a) - y * Math.sin(f.a)) || 1;
    f.coast = side * Math.max(APART * ASIDE, side * f.coast);
    return;
  }
  // Across the way of a robber in the air, rather than along it.
  const speed = Math.hypot(f.vx, f.vy), wx = o.wet ? 0 : o.vx, wy = o.wet ? 0 : o.vy, w = Math.hypot(wx, wy) || 1;
  const side = Math.sign(wx * y - wy * x) || 1, ax = o.wet ? x / (far || 1) : -wy / w * side, ay = o.wet ? y / (far || 1) : wx / w * side;
  const nx = f.vx / speed + ASIDE * ax, ny = f.vy / speed + ASIDE * ay, n = Math.hypot(nx, ny) || 1;
  f.vx = speed * nx / n; f.vy = speed * ny / n;
}

// The gold that is home now, and no longer carried.
export function bring(s) {
  const there = s.held.filter(({ who }) => s.players[who].wet && indoors(s, s.players[who].a, who));
  s.held = s.held.filter(h => !there.includes(h));
  return there;
}
