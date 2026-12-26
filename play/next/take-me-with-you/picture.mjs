import { random } from "../../kit/run.mjs";
import { ink } from "./ink.mjs";
import { night, paper } from "./night.mjs";
import { swells, tide } from "./tide.mjs";
import { spray } from "./spray.mjs";
import { water } from "./water.mjs";
import { wake, flight } from "./wake.mjs";
import { tucked, wrap } from "./rules.mjs";
import { beckon, crossing, gesture, tell } from "./signals.mjs";
import { lens } from "./lens.mjs";
import { choreography, measure } from "./motion.mjs";
import { aim, paintDiver, pose, thread } from "./divers.mjs";

export function picture(gl, calm = false) {
  const g = ink(gl), group = choreography();
  const texture = paper(gl), sky = night(gl, texture), wave = tide(gl, texture), stars = spray(gl);
  const sea = water(gl), flying = wake();
  let seed, pan, lastX, pulse;
  function reset(s) {
    group.reset(s);
    sea.reset(); flying.reset();
    pan = pulse = 0; lastX = s.bodies[0].x;
    seed = random(s.seed)();
  }
  function tick(s) {
    group.tick(s);
    sea.tick(s); flying.tick(s);
    pan += wrap(s.bodies[0].x - lastX);
    lastX = s.bodies[0].x;
    pulse *= .975;
    for (const e of s.events) {
      if (e.kind === "splash") pulse = Math.max(pulse, e.id ? .13 : .82);
      if (e.kind === "release") pulse = Math.max(pulse, group.camera.rush * .57);
    }
  }
  function draw(s, w, h, time, end, detail) {
    if (calm) time *= .18;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    const v = lens(s, w, h, end, calm ? null : group.camera);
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
    const people = group.dancers.map(m => pose(s, v, m, time)), a = people[0], b = people[s.focus];
    for (const d of people) aim(s, d, d === a ? b : a);
    g.alpha(1 - v.bow);
    for (let i = people.length - 1; i > 0; i--) {
      const d = people[i];
      if (i === s.focus || i === s.other || d.p.x < -116 || d.p.x > w + 116 || d.p.y < -116 || d.p.y > h + 116) continue;
      if (v.bow === 1) continue;
      paintDiver(g, d, time, !s.awake);
      if (!s.over && !d.dark && d.m.early > .3) beckon(g, a, d, time);
    }
    flying.air(g, s, v, end, calm ? 0 : group.camera.rush, pan);
    flight(g, s, v);
    crossing(g, s, v, a, b, time);
    g.alpha(1);
    for (const d of [people[s.other], b]) {
      if (!d) continue;
      paintDiver(g, d, time, !s.awake);
      if (s.awake && !s.over && !tucked(s.finger)) tell(g, s, d, time);
    }
    paintDiver(g, a, time, !s.awake);
    if (b && a.joined) thread(g, a, b, s.grip);
    flying.sparks(g, s, v, end);
    sea.edge(g, v, time);
    gesture(g, s, v, a, time, calm);
    g.draw();
  }
  return { draw, reset, tick };
}
