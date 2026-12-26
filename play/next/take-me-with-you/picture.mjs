import { clamp } from "../../kit/run.mjs";
import { ink } from "./ink.mjs";
import { course, tucked, wrap } from "./rules.mjs";
import { handOf, stroke } from "./hands.mjs";
import { glint, ring } from "./brush.mjs";
import { lens } from "./lens.mjs";
import { choreography } from "./motion.mjs";
import { aim, paintDiver, pose, thread } from "./divers.mjs";

const lights = { moon: 0xffcd4c, rise: 0x80ffe3, fall: 0xb7c5fb };

function tell(g, s, d, time) {
  const b = d.b, hand = d.hand, grip = s.grip, p = s.bodies[0];
  const loaded = grip?.loaded >= 0, age = loaded ? s.tick - grip.loaded : 0;
  const x = wrap(p.x - b.x), y = p.y - b.y, length = Math.hypot(x, y) || 1;
  const nx = loaded ? grip.nx : x / length, ny = loaded ? grip.ny : y / length;
  const tape = handOf(b), size = clamp(d.k * .24, 7, 15);
  const cue = lights[course(s, b)], pulse = (1 + Math.sin(time * 7)) / 2;
  if (!grip) {
    g.disc(hand.x, hand.y, 25 + 7 * pulse, cue, .6, 22, 0);
    ring(g, hand.x, hand.y, 9 + pulse * 2.5, 1.3, cue, .89);
    glint(g, hand.x, hand.y, 5.2, 0xfffce3);
  }
  let px, py;
  const start = stroke(tape, age, nx, ny);
  if (!start) return;
  for (let i = 0; i <= 40; i += 2) {
    const q = stroke(tape, age + i, nx, ny);
    if (!q) break;
    const u = hand.x + (q.x - start.x) * size, v = hand.y - 10 - (q.y - start.y) * size;
    if (i) g.line(px, py, u, v, 1.45, 0xffd57c, 1 - i * .01, 1.15);
    if (i % 10 === 0) g.disc(u, v, 1.4, 0xffeda5, .96, 7);
    px = u; py = v;
  }
  if (px != null) glint(g, px, py, 3.4, 0xffffda);
}

function stage(g, v) {
  const { w, h, moon, water } = v;
  const top = 0x090c2d, base = 0x315f9c;
  g.vertex(0, 0, top, 1); g.vertex(w, 0, top, 1); g.vertex(w, h, base, 1);
  g.vertex(w, h, base, 1); g.vertex(0, h, base, 1); g.vertex(0, 0, top, 1);
  g.disc(moon.x, moon.y, moon.r * 1.8, 0xffc46b, .3, 80, 0);
  g.disc(moon.x, moon.y, moon.r, 0xffeb96, 1, 112);
  if (water < h) {
    g.quad(0, water, w, water, w, h, 0, h, 0x152054);
    g.line(0, water, w, water, 1.5, 0x71c2f3);
  }
}

export function picture(gl) {
  const g = ink(gl), group = choreography();
  function draw(s, w, h, time, end) {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    const v = lens(s, w, h, end);
    g.begin(w, h);
    stage(g, v);
    const people = group.dancers.map(m => pose(s, v, m, time)), a = people[0], b = people[s.focus];
    for (const d of people) aim(s, d, d === a ? b : a);
    for (let i = people.length - 1; i > 0; i--) {
      const d = people[i];
      if (i === s.focus || i === s.other || d.p.x < -116 || d.p.x > w + 116) continue;
      if (s.over && v.bow > .5) continue;
      paintDiver(g, d, time, !s.awake);
    }
    for (const d of [people[s.other], b]) {
      if (!d) continue;
      paintDiver(g, d, time, !s.awake);
      if (s.awake && !s.over && !tucked(s.finger)) tell(g, s, d, time);
    }
    paintDiver(g, a, time, !s.awake);
    if (b && a.joined) thread(g, a, b, s.grip);
    g.draw();
  }
  return { draw, reset: group.reset, tick: group.tick };
}
