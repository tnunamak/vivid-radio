// A stroke grabs one material point even while the eye is turning. Work
// in the plane of equal camera depth through it, so that a fingertip can
// pull the water in any direction without snapping across the opening.
import { clamp, STEP } from "../../kit/run.mjs";
import { nearestLip, project } from "./camera.mjs";

const inset = .041;

function onLip(f, angle) {
  const a = f.rings[0], r = a.r * Math.cos(angle);
  return project(f, a.x + r * Math.cos(a.a), a.h - r * Math.sin(a.a), a.r * Math.sin(angle));
}

function point(f, hand) {
  return { x: f.w / 2 + (hand.x - 200) * f.unit / 400, y: f.tall / 2 + (hand.y - 380) * f.unit / 400 };
}

function land(f, at) {
  const q = nearestLip(f, at), p = onLip(f, q), target = point(f, at);
  const a = f.rings[0], middle = project(f, a.x, a.h, 0);
  // Aim at the last bit of water we can still see. A grip on the
  // bezel should make the same deep pocket as one on the lip.
  const margin = f.unit * inset;
  let x = clamp(target.x, margin, f.w - margin) - p.x;
  let y = clamp(target.y, margin, f.tall - margin) - p.y;
  // When we land directly on the water, push a thumb-sized pocket
  // through it. It would otherwise stay motionless under the thumb.
  const d = Math.hypot(x, y);
  if (d < Math.max(.24 * p.k * a.r, .105 * f.unit)) {
    x = middle.x - p.x;
    y = middle.y - p.y;
  }
  const scale = 1 / Math.max(1, Math.hypot(x, y));
  return { q, x: x * scale, y: y * scale };
}

export function grip() {
  let first, last, contact, touched = -800, moved = -800, held = -800;
  function watch(s) {
    const h = s.hand;
    if (!h) return;
    if (h.tick === s.tick - 1) {
      touched = s.tick;
      first = { x: h.x, y: h.y };
      contact = null;
    }
    if (!last || last.x !== h.x || last.y !== h.y) {
      last = { x: h.x, y: h.y };
      moved = s.tick;
    }
    held = s.tick;
  }
  function look(f, s) {
    const t = (s.tick - touched) * STEP + f.end;
    f.touchAge = t;
    f.touchAngle = contact?.q ?? 0;
    f.grab = null;
    if (!first || (s.tick - held > 105 && t > .87) || f.end > .15) return;
    contact ??= land(f, first);
    f.touchAngle = contact.q;
    const a = f.rings[0], p = onLip(f, contact.q);
    const thumb = point(f, last), begin = point(f, first);
    const released = Math.max(0, (s.tick - held) * STEP - Math.max(0, .085 - t)) + f.end;
    const decay = Math.exp(-7.9 * released);
    const moving = Math.exp(-5 * (s.tick - moved) * STEP);
    const strike = (.58 + .72 * (1 - Math.exp(-34 * t))) * Math.exp(-4.52 * t);
    const spring = Math.cos(15 * released) * decay;
    // Reduce the dent while the rims actually cross. The opening that
    // matters at contact is the physical one, even under a hard press.
    const gap = Math.abs(a.h - f.rings[1].h);
    const room = .18 + .82 * clamp((gap - .06) / .78, 0, 1);
    const r = a.r * room * (f.calm ? .64 : 1);
    const push = r * (.55 * strike + .053) * spring;
    const carry = r * (.17 + .18 * moving) * spring;
    const dx = (thumb.x - begin.x) / f.unit, dy = (thumb.y - begin.y) / f.unit;
    const drag = carry / Math.max(.20, Math.hypot(dx, dy));
    let x = contact.x * push + dx * drag, y = contact.y * push + dy * drag;
    const limit = Math.min(1, r * .57 / Math.max(.001, Math.hypot(x, y)));
    x *= limit; y *= limit;
    // An outward pluck at the edge runs out of room. Cup the water
    // against the edge instead of drawing the tip behind the bezel.
    const margin = f.unit * inset;
    x = clamp(x, Math.min(0, (margin - p.x) / p.k), Math.max(0, (f.w - margin - p.x) / p.k));
    y = clamp(y, Math.min(0, (margin - p.y) / p.k), Math.max(0, (f.tall - margin - p.y) / p.k));
    const lift = -y / (f.cos * f.across + f.sin * f.up);
    f.grab = {
      x, h: lift * f.across, z: lift * f.up, target: thumb,
      at: { x: p.x + x * p.k, y: p.y + y * p.k },
      strength: decay * (.29 + .71 * Math.max(moving, strike)),
    };
  }
  return { watch, look };
}

// The surface, its rolling beads and the packets of spray all follow
// the same bend. Use the shortest arc across the seam in the mesh.
export const bend = `
uniform vec4 tug; // displacement of the grabbed point, strength
float arc(float d) { return (fract(d/TAU+.5)-.5)*TAU; }
vec3 dent(float d) { return tug.xyz * exp(-3.52*d*d); }
`;
