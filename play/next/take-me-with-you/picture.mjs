import { calls, half } from "./alone.mjs";
import { SILVER } from "./daily.mjs";
import { random } from "../../kit/run.mjs";
import { ink } from "./ink.mjs";
import { night, paper } from "./night.mjs";
import { swells, tide } from "./tide.mjs";
import { spray } from "./spray.mjs";
import { water } from "./water.mjs";
import { wake } from "./wake.mjs";
import { choosing, tucked, wrap } from "./rules.mjs";
import { crossing, gesture, leap, parting, tell } from "./signals.mjs";
import { lens, smooth } from "./lens.mjs";
import { choreography, measure } from "./motion.mjs";
import { aim, paintDiver, pose, thread } from "./divers.mjs";
import { engraving } from "./moon.mjs";
import { farPair } from "./distance.mjs";
import { arrange, exchange, rivals } from "./pairs.mjs";

export function foreground(g, s, v, people, time, first = false, left = false) {
  const a = people[0], b = people[s.focus], other = people[s.other];
  const show = s.awake && !s.over && !tucked(s.finger);
  if (other && !first) paintDiver(g, other, time, !s.awake);
  if (b && !left) paintDiver(g, b, time, !s.awake);
  if (show && s.grip && b) tell(g, s, v, b, time);
  paintDiver(g, a, time, !s.awake);
  if (b && a.joined && !left) thread(g, a, b, s.grip);
  // An open hand can pass right behind the player before the catch.
  if (show && !s.grip) {
    if (other && !first && choosing(s)) tell(g, s, v, other, time);
    if (b) tell(g, s, v, b, time);
  }
}

export function picture(gl, calm = false) {
  const g = ink(gl), group = choreography(), rival = farPair();
  const texture = paper(gl), sky = night(gl, texture), wave = tide(gl, texture), stars = spray(gl);
  const sea = water(gl), flying = wake();
  let seed, pan, lastX, pulse, seen, golden = null;
  function reset(s) {
    group.reset(s);
    if (!s.crew) rival.reset(s);
    sea.reset(); flying.reset();
    pan = pulse = 0; golden = null; lastX = s.bodies[0].x;
    seed = random(s.seed)();
  }
  function tick(s, touches) {
    group.tick(s, touches);
    if (!s.crew) rival.tick(s);
    sea.tick(s); flying.tick(s);
    pan += wrap(s.bodies[0].x - lastX);
    lastX = s.bodies[0].x;
    pulse *= .975;
    for (const e of s.events) {
      if (e.kind === "splash") pulse = Math.max(pulse, e.id ? .13 : .82);
      if (e.kind === "release") pulse = Math.max(pulse, group.camera.rush * .57);
    }
  }
  // first: somebody learns the move, so whoever has no part in it stands back. own: the game's own sign for the finger.
  // quiet: before a race the crowd stands back, 0 to 1, so that the chain is seen. silver: it is the moon of today. alone: how dark the half of the partner is (./alone.mjs).
  // rest: where the moon goes at the end (lens). left: the partner has gone on, to the chain. over: paints the last of it, (g, v, people).
  function draw(s, w, h, time, end, detail, first = false, own = true, { rest, left, over, silver = false, alone = 0, quiet = 0 } = {}) {
    const back = first ? .3 : 1;
    if (calm) time *= .18;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    const v = lens(s, w, h, end, calm ? null : group.camera, rest);
    seen = v;
    v.beat = s.awake && !calm ? (s.tick + end * 120) / measure : time * 120 / measure;
    const { near, far } = swells(v, time, seed * 6.28, pulse, pan);
    sea.upload();
    sky(v, time, seed, pulse, pan);
    const count = n => Math.ceil(detail.spray * n);
    stars.draw(v, time, seed, pulse, pan, 0, near, count(3300));
    for (const bank of [far, near]) {
      wave(v, bank);
      if (!detail.far && bank === far) continue;
      if (detail.reflection || bank === near) {
        stars.draw(v, time, seed, pulse, pan, 2, bank, count(bank === near ? 2600 : 900));
      }
      stars.draw(v, time, seed, pulse, pan, 1, bank, count(bank === near ? stars.count : 2500));
      stars.draw(v, time, seed, pulse, pan, 3, bank, bank === near ? 126 : 73);
    }
    g.begin(w, h);
    const beaten = s.winner === 1, front = beaten ? { ...v, bow: 0 } : v;
    const people = s.crew ? arrange(s, v, group.dancers, time) : group.dancers.map(m => pose(s, front, m, time));
    const a = people[0], b = people[s.focus];
    if (!s.crew) for (const d of people) aim(s, d, d === a ? b : a, d === a ? people[s.other] : null);
    const crowd = 1 - smooth(0, .52, v.bow);
    if (silver) g.disc(v.moon.x, v.moon.y, v.moon.r + 1, SILVER, .8, 48);
    if (alone) half(g, v.moon, alone);
    const print = engraving(g, s, v, a.m, time);
    const high = s.crew ? Math.max(...s.crew.map(r => s.bodies[r.id].y)) : s.rival.sea.bodies[0].y;
    const hush = Math.max(print, // Nobody without a part in it lies on the two places.
      smooth(14, 20, high), .74);
    for (let i = people.length - 1; i > 0; i--) {
      const d = people[i];
      if (i === s.focus || i === s.other || d.p.x < -116 || d.p.x > w + 116 || d.p.y < -116 || d.p.y > h + 116) continue;
      if (!s.over && s.contest?.goal && i === s.contest.id) continue;
      if (!crowd || d.b.badge || d.b.link != null) continue;
      const space = q => Math.hypot(q.p.x - d.p.x, q.p.y - d.p.y) / (q.k + d.k);
      const next = i === a.m.next, clear = smooth(.17, .94, Math.min(space(a), b ? space(b) : 2));
      const eclipse = smooth(.96, 1.43, Math.hypot(d.p.x - v.moon.x, d.p.y - v.moon.y) / v.moon.r);
      g.alpha(next ? 1 : back * (1 - .75 * quiet) * crowd * (1 - hush * (1 - eclipse)) * (.13 + clear * (.48 + .08 * d.m.early)));
      paintDiver(g, d, time, !s.awake);
    }
    if (!beaten) {
      if (s.crew) rivals(g, s, v, people, time, back);
      else rival.draw(g, s, v, time, a.p);
    }
    g.alpha(1 - v.bow);
    flying.air(g, s, v, end, calm ? 0 : group.camera.rush, pan, calm);
    golden = leap(g, s, v, golden, calm);
    crossing(g, s, v, a, b, time, people[s.other], people[a.m.next]);
    if (alone && people[a.m.next]) calls(g, v.moon, people[a.m.next].p, alone, time);
    g.alpha(beaten ? crowd : 1);
    foreground(g, s, v, people, time, first, left);
    if (s.crew) exchange(g, s, v, people);
    parting(g, s, v, people);
    flying.sparks(g, s, v, end);
    if (beaten) {
      if (s.crew) rivals(g, s, v, people, time);
      else rival.draw(g, s, v, time, a.p);
    }
    g.alpha(1);
    sea.edge(g, v, time);
    if (own) gesture(g, s, v, a, time, calm);
    over?.(g, v, people);
    g.draw();
  }
  // Where something in the sea is in the picture that was drawn last.
  return { draw, reset, tick, get next() { return group.dancers[0]?.next; }, get moon() { return seen?.moon ?? { x: 0, y: 0, r: 0 }; }, at: (x, y) => seen?.project(x, y) ?? { x: 0, y: 0 } };
}
