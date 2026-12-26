import { clamp, mix, random, STEP } from "../../kit/run.mjs";
import { K, wrap } from "./rules.mjs";
import { brush, glint, ring } from "./brush.mjs";
import { smooth } from "./lens.mjs";
import { throwPower } from "./motion.mjs";

const aspect = (s, id) => !id ? 0xff6848 : s.bodies[id]?.hand ? 0xff8195 : 0xffedb1;

// Only the last few tenths of a turn can leave wet ink behind a sleeve.
function trail(g, v, history, now, colour, speed, opacity) {
  let prev, width, u;
  for (let k = history.length - 1; k >= 0; k--) {
    const q = history[k], age = now - q.tick;
    if (age > 33) break;
    const p = v.project(q.x, q.y);
    const a = 1 - age / 33, w = (.023 + .149 * a * a) * v.scale;
    if (prev && Math.abs(prev.x - p.x) < v.scale) {
      g.line(prev.x, prev.y, p.x, p.y, width, colour, a * speed * opacity * .45, w);
      g.line(prev.x, prev.y, p.x, p.y, width * .27, 0xffeebb, a * a * opacity * speed * .7, w * .22);
      if (u > .4 && k % 4 === 0) g.disc(p.x, p.y, Math.max(.55, w * .18), 0xffebaa, a * opacity, 5);
    }
    prev = p; width = w; u = a;
  }
}

export function wake() {
  const tracks = [], splashes = [], touches = [];
  const r = random(76077);
  const rain = Array.from({ length: 138 }, () => ({
    x: r(), y: r(), z: r.in(.4, 1.4), speed: r.in(1, 8), colour: r() < .25 ? 0xffdc8c : 0xbadfff,
  }));
  function reset() { tracks.length = splashes.length = touches.length = 0; }
  function tick(s) {
    const p = s.bodies[0];
    tracks.length = s.bodies.length;
    for (const b of s.bodies) {
      if (b.id && b.id !== s.grip?.id && b.id !== s.focus && b.id !== s.other) continue;
      const track = tracks[b.id] ?? (tracks[b.id] = []);
      if (track.length && s.tick - track.at(-1).tick > 3) track.length = 0;
      track.push({ tick: s.tick, x: b.x, y: b.y });
      if (track.length > 36) track.shift();
    }
    for (const e of s.events) {
      const other = s.bodies[e.id];
      if (e.kind === "splash") {
        const r = random(s.seed ^ Math.imul(s.tick, 733) ^ e.id), me = !e.id;
        const jets = [], force = clamp(e.impact / 13, .45, 1.62);
        for (let i = 0, n = me ? 56 : 17; i < n; i++) {
          const side = r.in(-1, 1), height = (1.12 - Math.abs(side) * .71) * force;
          jets.push({ u: side * r.in(2.2, 6), v: r.in(3.75, 9.4) * height, r: r.in(.38, me ? 2.4 : 1.6) });
        }
        splashes.push({ x: e.x, tick: s.tick, force, jets, me });
      } else if (other) {
        const middle = e.kind === "echo" ? 1 : .5;
        const x = p.x + wrap(other.x - p.x) * middle, y = mix(p.y, other.y, middle);
        touches.push({ tick: s.tick, kind: e.kind, x, y, force: e.kind === "release" ? throwPower(e) : 0 });
      }
    }
    while (splashes.length && s.tick - splashes[0].tick > 140) splashes.shift();
    while (touches.length && s.tick - touches[0].tick > 86) touches.shift();
  }
  function air(g, s, v, end, rush, pan) {
    const now = s.tick + end / STEP;
    // Drops have their own speed and world position. Catch up with the
    // falling spray and it hangs still. Fly through it and it streams back.
    const [hero] = s.bodies;
    if (rush > .03) for (const drop of rain) {
      const speed = drop.speed + .75 * hero.vy;
      const u = drop.x - pan * .072 * drop.z;
      const z = drop.y + (now * STEP * drop.speed + v.eyeY) * .065 * drop.z;
      const x = (u - Math.floor(u)) * v.w, y = (z - Math.floor(z)) * v.h;
      const fade = smooth(36, 136, Math.hypot(x - v.x, y - v.y)) * smooth(.0, .17, y / v.h);
      const a = fade * rush * drop.z;
      if (a < .03 || Math.hypot(x - v.moon.x, y - v.moon.y) < v.moon.r) continue;
      const streak = 1.57 * rush * drop.z;
      g.line(x + hero.vx * streak * .75, y - speed * streak, x, y, .14, drop.colour, .62 * a, 1.21);
    }
    for (let id = 0; id < tracks.length; id++) {
      const b = s.bodies[id], track = tracks[id];
      if (!track?.length || now - track.at(-1).tick > 2) continue;
      const speed = smooth(3, 13, Math.hypot(b.vx, b.vy));
      const focus = !id || id === s.grip?.id;
      trail(g, v, track, now, aspect(s, id), speed, focus ? 1 : .35);
    }
    for (const q of splashes) {
      const t = (now - q.tick) * STEP;
      if (t > 1.1) continue;
      const a = 1 - smooth(.12, 1.1, t);
      for (const jet of q.jets) {
        const y = t * (jet.v - 9.7 * t);
        if (y < 0) continue;
        const p = v.project(q.x + jet.u * t, y), streak = clamp(.032 - t * .035, 0, .04);
        const x = p.x - jet.u * v.scale * streak, z = p.y + (jet.v - t * 19.4) * v.scale * streak;
        g.line(x, z, p.x, p.y, .3, 0xd8faff, a * .91, jet.r);
        g.disc(p.x, p.y, jet.r * .77, q.me ? 0xffffe7 : 0x94eafc, a, 5);
      }
      const p = v.project(q.x, 0);
      g.disc(p.x, p.y, q.force * v.scale * (.7 + t), 0x8edefe, .65 * a * a, 20, 0);
      for (const side of [-1, 1]) {
        const width = v.scale * side * q.force * (1.17 + t);
        const depth = .65 * a * q.force * v.scale;
        brush(g, p, { x: p.x + .52 * width, y: p.y - depth },
          { x: p.x + width, y: p.y + 1 }, 2.1, 5.9 * a, .5, 0xa8f1fb, a * .73, 7);
      }
    }
    if (s.rising) {
      const b = s.rising, p = v.project(b.x, b.y), t = clamp(1 - (b.at - s.tick) / 124, 0, 1);
      g.disc(p.x, p.y, 31, 0xff6c77, t * .41, 20, 0);
      for (const side of [-1, 1]) {
        const theta = t * 5 + side * Math.PI / 2;
        ring(g, p.x, p.y, 5 + 16 * (1 - t), 1.15, 0xffb7a5, t * .8, theta, theta + 2.2);
      }
      glint(g, p.x, p.y, 2 + t * 5, 0xffb798, t);
    }
  }
  function sparks(g, s, v, end) {
    for (const e of touches) {
      const t = (s.tick - e.tick) * STEP + end, echo = e.kind === "echo";
      const a = 1 - smooth(.008, echo ? .53 : .289, t);
      if (!a || e.kind === "moon") continue;
      const q = v.project(e.x, e.y), pull = e.kind === "taut", release = e.kind === "release";
      const warm = echo ? 0xff777c : 0xffd772, size = release ? .43 + 1.73 * e.force : pull ? .6 : 1;
      const reach = v.scale * (.026 + (1 - a) * .75) * size;
      g.disc(q.x, q.y, reach * 1.81 + 15, warm, a * .58, 20, 0);
      for (let i = 0; i < 8; i++) {
        const theta = i * .7854 + .4 + e.tick * 1.7, z = reach * (i % 3 === 0 ? .68 : 1);
        const x = z * Math.cos(theta), y = z * Math.sin(theta);
        g.line(q.x + x * .54, q.y + y * .54, q.x + x, q.y + y, 1.7, 0xffe391, a, .37);
      }
      glint(g, q.x, q.y, (a * 12 + 1) * size, 0xfffbd2, a);
    }
  }
  return { reset, tick, air, sparks };
}

// A few drops of future rain show the actual tangent when the hand opens.
// There is no extra launch impulse at the end of the line.
export function flight(g, s, v) {
  if (s.over || !s.grip || !s.grip.pull) return;
  const b = s.bodies[0];
  let prev;
  for (let n = 0; n <= 18; n++) {
    const t = n * .027, y = b.y + b.vy * t - K.gravity * t * t / 2;
    if (y < 0) return;
    const a = .55 * (1 - n / 24), q = v.project(b.x + b.vx * t, y);
    if (prev && Math.abs(q.x - prev.x) < v.scale) {
      g.line(prev.x, prev.y, q.x, q.y, 1.1, 0xffbb68, a);
      if (n % 3 === 0) g.disc(q.x, q.y, 1.6, 0xffec9f, .18 + a, 8);
    }
    prev = q;
  }
}
