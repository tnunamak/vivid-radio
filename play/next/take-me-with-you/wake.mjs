import { clamp, mix, random, STEP } from "../../kit/run.mjs";
import { K, wrap } from "./rules.mjs";
import { brush, glint, ring } from "./brush.mjs";
import { smooth } from "./lens.mjs";
import { throwPower } from "./motion.mjs";
import { scatter, shower } from "./shower.mjs";
import { teamColour } from "./moon.mjs";

const aspect = (s, id) => !id ? 0xff6848 : s.bodies[id]?.hand ? 0xff8195 : 0xffedb1;

// The next departure is already known during a fall. Let the player sail
// to that spot before the water turns them around. A new catch can still
// change which jump comes back. An earlier echo gets the stage to itself.
export function returning(s) {
  if (s.over || s.bodies.at(-1).hand) return null;
  if (s.rising) return s.rising;
  const p = s.bodies[0];
  if (!s.flight || p.vy >= 0 || s.grip) return null;
  const ahead = 234 * K.step;
  return p.y + ahead * (p.vy - K.gravity * ahead / 2) <= 0 ? s.flight : null;
}

// Keep a silk tip in the direction of a departure beyond the picture.
// The star itself belongs only at the true point of release.
export function place(v, b) {
  const q = v.project(b.x, b.y);
  const x = clamp(q.x, 28, v.w - 28), y = clamp(q.y, 32, v.h - 84);
  return { x, y, inside: q.x === x && q.y === y, dx: q.x - x, dy: q.y - y };
}

function reprise(g, s, v, b) {
  const { x, y, inside, dx, dy } = place(v, b);
  const beat = (s.tick % 78) / 78, rise = b.at ? smooth(130, 0, b.at - s.tick) : 0;
  const pink = 0xff7f93, white = 0xffdac1;
  if (!inside) {
    const f = 1 / Math.hypot(dx, dy), u = dx * f, w = dy * f;
    const tip = { x: x + u * 4, y: y + w * 4 };
    for (const side of [-1, 1]) {
      const z = 9.5 * side;
      const p = { x: x - u * 18 - z * w, y: y - w * 18 + z * u };
      const bend = 5 * Math.sin(beat * Math.PI * 2);
      brush(g, p, { x: x - u * 3 - w * bend, y: y - w * 3 + u * bend }, tip,
        .7, 3.6, 1.3, side > 0 ? white : pink, .9);
    }
    return;
  }
  g.disc(x, y, 26 + rise * 14, pink, .45 + rise * .21, 16, 0);
  // A short strand shows the actual first third of this leap. Break it at
  // the seam instead of stretching the silk across the entire picture.
  let prev = { x, y };
  for (let i = 1; i <= 15; i++) {
    const n = i / 15, t = n * 40 * K.step;
    const q = v.project(b.x + b.vx * t, b.y + (b.vy - K.gravity * t / 2) * t);
    if (Math.abs(q.x - prev.x) > v.scale || q.y < 16) break;
    const light = 1 - smooth(.02, .2, Math.abs(n - beat));
    const a = (.66 + .3 * light) * (1 - n * n);
    g.line(prev.x, prev.y, q.x, q.y, 3 - 2 * n + light, i % 4 ? pink : white, a);
    if (light > .9) glint(g, q.x, q.y, 4, white, a);
    prev = q;
  }
  for (const side of [-1, 1]) {
    const theta = rise * 4 + side * Math.PI / 2;
    ring(g, x, y, 4 + 15 * (1 - rise), 1.25, white, rise * .88, theta, theta + 2.2);
  }
  glint(g, x, y, 6.3 + rise * 3, white, .95);
}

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
  let thrown;
  const r = random(76077);
  const rain = Array.from({ length: 138 }, () => ({
    x: r(), y: r(), z: r.in(.4, 1.4), speed: r.in(1, 8), colour: r() < .25 ? 0xffdc8c : 0xbadfff,
  }));
  function reset() { tracks.length = splashes.length = touches.length = 0; thrown = null; }
  function tick(s) {
    const p = s.bodies[0];
    for (const e of s.events) {
      if (e.kind === "throw" && e.push >= 3) thrown = { id: e.id, at: s.tick };
    }
    if (thrown && (s.tick - thrown.at > 105 || s.bodies[thrown.id].link != null)) thrown = null;
    tracks.length = s.bodies.length;
    for (const b of s.bodies) {
      if (b.id && b.id !== s.grip?.id && b.id !== s.focus && b.id !== s.other && b.id !== thrown?.id) continue;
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
        const colour = thrown?.id === e.id ? teamColour(other.badge) : null;
        splashes.push({ x: e.x, tick: s.tick, force, jets, me, colour });
        if (colour) thrown = null;
      } else if (other && e.by == null && e.kind !== "throw") {
        const middle = e.kind === "echo" ? 1 : .5;
        const x = p.x + wrap(other.x - p.x) * middle, y = mix(p.y, other.y, middle);
        const force = e.kind === "release" ? throwPower(e) : 0;
        const stars = e.who === "you" ? shower(p, other, force, s.seed ^ Math.imul(91, s.tick)) : null;
        touches.push({ tick: s.tick, kind: e.kind, x, y, force, stars });
      }
    }
    while (splashes.length && s.tick - splashes[0].tick > 140) splashes.shift();
    while (touches.length && s.tick - touches[0].tick > 86) touches.shift();
  }
  function air(g, s, v, end, rush, pan, calm) {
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
    if (!calm) for (const q of touches) if (q.stars) scatter(g, v, q, now - q.tick);
    for (let id = 0; id < tracks.length; id++) {
      const b = s.bodies[id], track = tracks[id];
      if (!track?.length || now - track.at(-1).tick > 2) continue;
      const speed = smooth(3, 13, Math.hypot(b.vx, b.vy));
      const falling = id === thrown?.id, focus = !id || id === s.grip?.id || falling;
      trail(g, v, track, now, falling ? teamColour(b.badge) : aspect(s, id), speed, focus ? 1 : .35);
    }
    for (const q of splashes) {
      const t = (now - q.tick) * STEP;
      if (t > 1.1) continue;
      const a = 1 - smooth(.12, 1.1, t);
      for (const jet of q.jets) {
        const y = t * (jet.v - 9.7 * t);
        if (y < 0) continue;
        const p = v.project(q.x + jet.u * t, y), streak = clamp(.032 - t * .035, 0, .04);
        const x = p.x - jet.u * p.k * streak, z = p.y + (jet.v - t * 19.4) * p.k * streak;
        g.line(x, z, p.x, p.y, .3, q.colour ?? 0xd8faff, a * .91, jet.r);
        g.disc(p.x, p.y, jet.r * .77, q.me ? 0xffffe7 : 0x94eafc, a, 5);
      }
      const p = v.project(q.x, 0);
      g.disc(p.x, p.y, q.force * p.k * (.7 + t), 0x8edefe, .65 * a * a, 20, 0);
      for (const side of [-1, 1]) {
        const width = p.k * side * q.force * (1.17 + t);
        const depth = .65 * a * q.force * p.k;
        brush(g, p, { x: p.x + .52 * width, y: p.y - depth },
          { x: p.x + width, y: p.y + 1 }, 2.1, 5.9 * a, .5, 0xa8f1fb, a * .73, 7);
      }
    }
    const saved = returning(s);
    if (saved) reprise(g, s, v, saved);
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
