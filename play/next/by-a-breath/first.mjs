// What the first race of By a Breath has to teach: bank towards the green opening in red's ring, go
// through, and you are ahead. ../../kit/lesson.mjs shows it.
import { clamp } from "../../kit/run.mjs";
import { rolesOf } from "../../kit/roles.mjs";
import { REACH, start, step } from "./rules.mjs";
import { weary } from "./water.mjs";

const IDLE = { bank: 0, pull: 0 }, TAU = Math.PI * 2;
export const ASIDE = .95, GAP = 1.5;

// The same water without its loose rings, and red ahead to one side, who only rises. Nobody goes
// through red from there without steering. The other side comes next.
export function practice(seed, uses = 0) {
  const side = (seed ^ uses) & 1 ? 1 : -1, s = start(seed, { offset: side * ASIDE, gap: GAP, height: 60, pair: true });
  let finger; return { s, step(due) { while (due.length) { const [letter, x, y] = due.shift(); finger = { down: letter === "d" || letter === "m", cancel: letter === "c", x, y }; if (letter !== "m") break; } step(s, finger, IDLE); } };
}

export const say = () => "Steer through green!";

// at gives the place of a ring on the glass. The thumb goes to red's side, stays there while the ring
// swims over, and lets go. Then the ring glides on through red.
export function path(s, at) {
  const [a, b] = s.rings, p = at(a), way = (Math.sign(b.x - a.x) || 1) * REACH * .75, x = clamp(p.x, 90, 310), y = clamp(p.y + 40, 150, 640);
  return [{ x, y, down: true, ms: 0 }, { x, y, down: true, ms: 300 }, { x: x + way, y, down: true, ms: 450 }, { x: x + way, y, down: true, ms: 700 }, { x: x + way, y, down: false, ms: 0 }];
}

// The race goes on as the lesson did, for as long as red is ahead, until the player was through once.
export const onward = { times: 1, say: s => s.over || s.rings[1].h <= s.rings[0].h ? "" : say(), did: s => s.events.some(e => e.kind === "through" && !e.who) };

export const you = s => ({ x: s.rings[0].x, y: s.rings[0].h, get shape() { return hoop(s.rings[0]); } });

export const rival = s => ({ x: s.rings[1].x, y: s.rings[1].h, get shape() { return hoop(s.rings[1]); } });

// The opening in red's ring, which is what the move goes through. Red itself is the rival, here and in the race.
// In the race it stays marked for as long as red is ahead. Whoever leads sees where red is about to come through.
export const gate = (s, soon) => {
  const [a, b] = s.rings, stays = !!s.sea; if (b.h > a.h) return { x: b.x, y: b.h, stays, get shape() { return hoop(b, .7); } };
  return stays && comes(s, soon) ? { x: a.x, y: a.h, stays, colour: RED, get shape() { return hoop(a, .7); } } : null;
};
const RED = rolesOf("byabreath").who[1].colour, SOON = 1.32;
// Whether red is about to dive through the player, by the forecast of ./sight.mjs.
export const comes = (s, soon) => !s.over && s.rings[0].h > s.rings[1].h && soon?.pass?.who === 1 && soon.pass.clear > -.12 && soon.pass.time < SOON;
// He gets through whichever way one swims. But who pulls down meanwhile is wide and slow, and soon through him again: that wins twice
// as many races as doing nothing (race.test.mjs).
export const ANSWER = "Pull down!";
// A ring that nobody steers loses its spin. A thumb that is held up does steer, for its owner, but only the way up does something:
// who lets go and pulls up again each second wins half as many races again as who holds.
export const WAKE = "Steer to speed up!", AGAIN = "Let go and pull up again!";
export const slow = (s, tired = weary(s.rings[0], s.sea)) => s.rings[1].h - s.rings[0].h < 1.5 ? "" : tired > .5 ? WAKE : tired > .2 && s.rings[0].pull < -.4 ? AGAIN : "";

// What a pass was worth, by the race itself: how far the two moved against each other from half a second before it until half a
// second after. feed it after every step.
export function worth() {
  const AROUND = 60, gaps = []; let open = [];
  return s => {
    gaps[s.tick] = s.rings[0].h - s.rings[1].h; for (const e of s.events) if (e.kind === "through") open.push({ who: e.who, at: s.tick });
    const done = open.find(q => s.tick >= q.at + AROUND); if (!done || s.over) return null; open = open.filter(q => q !== done);
    const won = (gaps[s.tick] - (gaps[Math.max(0, done.at - AROUND)] ?? gaps.find(g => g != null))) * (done.who ? -1 : 1); return won >= .1 ? { who: done.who, won, text: "+" + won.toFixed(1) + " m" } : null;
  };
}

const hoop = (r, part = 1) => Array.from({ length: 33 }, (_, i) => { const q = i / 32 * TAU; const w = r.r * part; return { x: r.x + w * Math.cos(r.a) * Math.cos(q), y: r.h - w * Math.sin(r.a) * Math.cos(q), z: w * Math.sin(q) }; });

// How Red gets ahead: from the start on, against somebody who only rises. it is the race of ./race.mjs.
export const threat = {
  step: it => it.tick(), happens: ({ s }) => s.events.some(e => e.kind === "through" && e.who), lead: 200, after: 120,
  say: ({ s }) => s.rings[1].h > s.rings[0].h && s.passes > 1 ? "Now Red leads!" : "Red dives through you!", goes: ({ s }) => rival(s),
};

// Two seconds after the finger lifted, a ring that was steered at red is nearly there. One that was not never
// comes, and says so at once, before the hand is back.
const LONG = 240, OFF = .8;
export function judge(s, how) {
  const [a, b] = s.rings, e = s.events.find(e => !e.who && (e.kind === "through" || e.kind === "beside"));
  if (e?.kind === "through") return { yes: "Right through!", get x() { return b.x; }, get y() { return b.h; }, get shape() { return hoop(b); }, again: 1700 };
  if (e || Math.abs(a.x - b.x) > (how.up > LONG ? OFF : 2.6) || s.tick > 1500) return { no: b.x < a.x ? "Further left!" : "Further right!", way: b.x < a.x ? -1 : 1, x: b.x, y: b.h, again: 1100 };
  return null;
}
