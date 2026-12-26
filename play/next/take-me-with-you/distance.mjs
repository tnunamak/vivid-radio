import { clamp, mix } from "../../kit/run.mjs";
import { aim, paintDiver, pose, thread } from "./divers.mjs";
import { choreography } from "./motion.mjs";
import { race } from "./moon.mjs";
import { smooth } from "./lens.mjs";
import { K, wrap } from "./rules.mjs";

// The second fountain is behind the breaking wave. Keep its foot on the
// side opposite the moon and converge on it with the near pair. The two chests
// share one scale over the whole reach of their arms.
export function distance(q, v, bow) {
  const p = q.bodies[0], { w, h, moon } = v;
  const rise = p.y / K.moon, join = smooth(12, K.moon, p.y);
  const far = Math.min(24, .032 * h), k = mix(far, v.scale, bow);
  const lane = w / 2 - v.side * Math.min(126, w * .304) + .74 * far * Math.sin(p.x * 2 * Math.PI / K.width);
  const home = clamp(moon.x + wrap(p.x - q.moon) * far * .54, 38, w - 38);
  const x = mix(lane, home, join);
  const horizon = Math.max(h * (.356 + v.sky * .25), moon.y + .13 * h);
  const y = clamp(mix(horizon, moon.y, rise), 29, h - 91);
  function project(u, a) {
    const dx = wrap(u - p.x), dy = p.y - a;
    const z = 1 / (1 + Math.max(0, Math.hypot(dx, dy) - K.arm) * .19);
    return { x: x + k * dx * z, y: y + k * dy * z, k: k * z };
  }
  return { project, moon, bow, scale: v.scale, rival: true };
}

export function farPair() {
  const group = choreography();
  function reset(s) { group.reset(s.rival.sea); }
  function tick(s) { group.tick(s.rival.sea); }
  function draw(g, s, v, t, red) {
    const { sea: q, companion } = s.rival;
    const win = s.winner === 1, bow = win ? v.bow : 0;
    const view = distance(q, v, bow), dancers = group.dancers;
    const a = pose(q, view, dancers[0], t);
    const id = q.grip?.id ?? q.focus ?? companion;
    const b = dancers[id] && pose(q, view, dancers[id], t);
    aim(q, a, b);
    if (b) aim(q, b, a);
    race(g, s, v, red, a.p, t);
    const alpha = win ? 1 : 1 - smooth(0, .6, v.bow);
    // The last partner falls away until the next reaches across. No
    // invitations or touch marks in the far column.
    if (b) {
      const apart = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) / a.k;
      g.alpha(alpha * (a.joined ? .98 : 1 - .88 * smooth(2.2, 4.35, apart)));
      paintDiver(g, b, t, !q.awake);
    }
    g.alpha(alpha);
    paintDiver(g, a, t, !q.awake);
    if (b && a.joined) thread(g, a, b, q.grip);
    g.alpha(1);
  }
  return { reset, tick, draw };
}
