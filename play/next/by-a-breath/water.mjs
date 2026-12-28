// A vertical slice through a pair of 3D vortex rings. x runs across the glass,
// h rises towards the surface. a is the bank of the normal from vertical.
// Both circles extend out of the slice. The finger can tip one, never push it.
import { Math } from "../../kit/maths.mjs";
import { STEP, TAU, clamp } from "../../kit/run.mjs";

const N = 12, CORE = .08, SOFT = .24, CLOCK = .54;
const USED = .8; // seconds in which the water gets used to where the thumb lies
export const BANK = 35 * TAU / 360;
const rim = Array.from({ length: N / 2 }, (_, i) => {
  const t = (i + .5) * TAU / N;
  return { c: Math.cos(t), s: Math.sin(t) };
});

export function ring(x, h, r = 1, g = 7, a = 0) {
  return { x, h, r, g, a, rest: r, bank: a / BANK, pull: 0, open: 0, rate: 0, twist: 0,
    near: 0, pressure: 0, slack: 0, kick: 0, dx: 0, dh: 0, dr: 0, da: 0 };
}

export const rise = (r, g = 7) => CLOCK * g * (Math.log(8 * r / CORE) - .25) / (2 * TAU * r);

// Pull down to flare a hole or slide up to curl a squeezed rim under.
// The current has to do the squeezing first. The curl spills away in
// about a second, so the same upward stroke can be too early or too late.
// Only the change displaces the lip. Holding the finger still cannot
// keep a speed, reset the radius or set the result of a pass.
export function breathe(a, sea = false) {
  const up = Math.max(0, -a.pull);
  const curl = Math.max(0, up - a.twist);
  a.twist += STEP * (up - a.twist) * (up > a.twist ? .94 : 1.49);
  const squeeze = clamp((1.02 - a.r + .74 * a.open) * 3.35, 0, 1);
  const target = .29 * Math.max(0, a.pull) - .36 * curl * squeeze;
  a.rate += STEP * (121 * (target - a.open) - 12.32 * a.rate);
  const change = a.rate * STEP;
  a.open += change;
  const stretched = clamp((Math.abs(a.r - 1) - .35) / .15, 0, 1);
  a.r = clamp(a.r + change * a.r + STEP * .24 * (1 + a.open - a.r) * stretched, .4, 1.9);

  // A tight curl spins up the water already closing around us. Pressure
  // comes from the last induced current, never from the finger or from
  // the spring itself. In open water a pump has nothing to work on.
  const closing = clamp((-a.dr - .03) * 2.55, 0, 1) * clamp((a.near - .42) * 4, 0, 1);
  a.pressure = Math.max(0, a.pressure - STEP * .72, closing);
  const trapped = clamp((.96 - a.r) * 2.4, 0, 1) * clamp(3.2 * a.pressure, 0, 1);
  const winding = clamp(7 / ((1 + a.open) * (1 + a.open)) - 7, 0, 6.5);
  a.kick = winding * up * trapped * 1.15;

  // Leave a rim flat long enough in the open sea and its spin disperses.
  // One bank or a flex of the lip restores it, equally for both racers.
  // Only the change does: a tilt or a pull that is merely held feeds the
  // spin for about a second. A rim held curled keeps half of its spin.
  // It has to cost enough that a ring which nobody steers falls behind:
  // at 1.55, as it was, such a ring won one race in five.
  let effort = clamp(4.2 * Math.abs(a.a) + 2.7 * Math.abs(a.open) + 1.07 * Math.abs(a.rate), 0, 1), most = 1;
  if (sea?.still) {
    a.usedBank = (a.usedBank ?? 0) + STEP * (a.bank - (a.usedBank ?? 0)) / USED;
    a.usedPull = (a.usedPull ?? 0) + STEP * (a.pull - (a.usedPull ?? 0)) / USED;
    effort = clamp(3 * (Math.abs(a.bank - a.usedBank) + Math.abs(a.pull - a.usedPull)), 0, 1);
    most = 1 - .5 * clamp(2 * up, 0, 1);
  }
  a.slack = clamp(a.slack + STEP * ((1 - effort) * .48 - effort * 4.4), 0, most);
  // An open lip costs circulation even after the radius has settled.
  // Holding it wide lets the other ring catch us from open water.
  a.g = 7 - (sea?.still ? 3 : 1.55) * weary(a, sea) + a.kick - 5 * Math.max(0, a.open);
}

// How much of its spin a ring has lost because nobody steers it, from 0 to 1. The picture shows it too.
export function weary(a, sea) {
  const rest = clamp((a.slack - .21) / .79, 0, 1);
  return sea ? rest * rest * (3 - 2 * rest) * clamp((a.h - 4) / 4, 0, 1) : 0;
}

// Project the current of each filament onto the other's centre, radius and
// tilt. For each rim point sum dl × separation / (distance² + core²)^(3/2).
// Reflection in the slice gives the other half of each rim for free. The two
// separations differ only in z, so also share them for the reverse current.
function pair(a, b) {
  const x = a.x - b.x, h = a.h - b.h, d2 = x * x + h * h;
  if (d2 >= 25) return;
  const d = Math.sqrt(d2), side = x - (a.sin + b.sin) * h * .5;
  const f = clamp((5 - d) / .8, 0, 1);
  // Oblique encounters lose coherent flow to turbulence. Taper smoothly
  // at the edge of the wake, so skimming it can give half a pass.
  const wake = 1 / (1 + side * side * side * side * 1.72);
  const coupling = f * f * (3 - 2 * f) * wake * CLOCK / (N * N);
  const near = clamp((1.9 - d) / .7, 0, 1) * wake;
  a.near = Math.max(a.near, near);
  b.near = Math.max(b.near, near);

  // Rings represented by circles cannot buckle or break. Keep coincident
  // cores apart in (x, h, radius), or they collapse into a vibrating pair.
  const dr = a.r - b.r, gap = Math.sqrt(d2 + dr * dr);
  if (gap < .7) {
    const k = 4 * CLOCK * (.7 - gap) / Math.max(.04, gap);
    a.dx += k * x; b.dx -= k * x;
    a.dh += k * h; b.dh -= k * h;
    a.dr += k * dr; b.dr -= k * dr;
  }

  let ax = 0, ah = 0, ar = 0, at = 0, bx = 0, bh = 0, br = 0, bt = 0;
  for (const i of rim) {
    const px = x + a.cos * a.r * i.c, py = h - a.sin * a.r * i.c, iz = a.r * i.s;
    for (const j of rim) {
      const rx = px - b.cos * b.r * j.c, ry = py + b.sin * b.r * j.c, jz = b.r * j.s;
      const sq = rx * rx + ry * ry + SOFT * SOFT;
      const u = sq + (iz - jz) * (iz - jz), v = sq + (iz + jz) * (iz + jz);
      const same = 1 / (u * Math.sqrt(u)), across = 1 / (v * Math.sqrt(v));
      const sum = same + across, diff = same - across;
      const xz = j.s * (jz * sum - iz * diff), yz = i.s * (iz * sum - jz * diff);
      const cross = i.s * j.s * diff;
      const vx = b.sin * xz + j.c * ry * sum, vy = b.cos * xz - j.c * rx * sum;
      const wx = a.sin * yz - i.c * ry * sum, wy = a.cos * yz + i.c * rx * sum;
      ax += vx; ah += vy;
      ar += (vx * a.cos - vy * a.sin) * i.c + cross * (b.cos * ry + b.sin * rx);
      at += (vx * a.sin + vy * a.cos) * i.c;
      bx += wx; bh += wy;
      br += (wx * b.cos - wy * b.sin) * j.c - cross * (a.cos * ry + a.sin * rx);
      bt += (wx * b.sin + wy * b.cos) * j.c;
    }
  }
  const ka = coupling * b.g * b.r, kb = coupling * a.g * a.r;
  a.dx += ax * ka; a.dh += ah * ka; a.dr += ar * ka; a.da -= 2 * at * ka / a.r;
  b.dx += bx * kb; b.dh += bh * kb; b.dr += br * kb; b.da -= 2 * bt * kb / b.r;
}

function currents(rings) {
  for (const a of rings) {
    const speed = rise(a.r, a.g);
    a.sin = Math.sin(a.a); a.cos = Math.cos(a.a);
    a.dx = speed * a.sin; a.dh = speed * a.cos;
    a.dr = 0; a.near = 0;
    a.da = (a.bank * BANK - a.a) / .105;
  }
  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < i; j++) pair(rings[i], rings[j]);
  }
  for (const a of rings) a.dr += (a.rest - a.r) * .34 * CLOCK * (1 - a.near);
}

// The two sets are scratch space. Only the state on the given rings survives a step.
function sample(to, a, velocity, dt) {
  to.x = a.x + dt * velocity.dx;
  to.h = a.h + dt * velocity.dh;
  to.r = clamp(a.r + dt * velocity.dr, .4, 2);
  to.a = clamp(a.a + dt * velocity.da, -1, 1);
  to.g = a.g; to.bank = a.bank; to.rest = a.rest;
}
const first = [], mid = [];
export function flow(rings, dt = STEP) {
  first.length = mid.length = rings.length;
  for (let i = 0; i < rings.length; i++) sample(first[i] ??= ring(0, 0), rings[i], rings[i], 0);
  currents(first);
  for (let i = 0; i < rings.length; i++) sample(mid[i] ??= ring(0, 0), first[i], first[i], dt / 2);
  currents(mid);
  for (let i = 0; i < rings.length; i++) {
    const a = rings[i], v = mid[i];
    sample(a, a, v, dt);
    a.dx = v.dx; a.dh = v.dh; a.dr = v.dr; a.da = v.da; a.near = v.near;
  }
}
