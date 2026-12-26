import { clamp, mix } from "../../kit/run.mjs";

const sat = v => clamp(v, 0, 1);
const smooth = t => (3 - 2 * t) * t * t;

// Let a leader rise all the way into the window. A pursuer can run out
// behind the eye, so fold only the sides and the water below the player.
// Keep the wake in the same space as the rim that shed it.
export function rivalInView(a, b) {
  const dx = b.x - a.x, dy = b.h - a.h;
  const d = Math.hypot(dx, Math.min(0, dy)), far = Math.max(0, d - 2.2);
  if (far === 0) return b;
  const ratio = (2.2 + 2 * (1 - Math.exp(-far * .5))) / d;
  return { ...b, x: a.x + dx * ratio, h: dy > 0 ? b.h : a.h + dy * ratio, r: b.r * (.18 + .82 / (1 + far * .28)), far };
}

export function frame(s, w, tall, time, end, calm, pass) {
  const [a, rival] = s.rings, b = rivalInView(a, rival), rings = [a, b];
  const lead = b.h - a.h;
  const follow = lead < 2.2 ? lead : 2.2 + 1.15 * (1 - Math.exp((2.2 - lead) / 1.15));
  const x = mix(a.x, b.x, .43), h = a.h + follow * .44;
  const dx = Math.abs(a.x - b.x), dy = Math.abs(follow);
  const unit = Math.min(w, tall * .69), focus = 1.23;
  const start = calm ? 0 : 1 - smooth(sat(s.tick / 219));
  const left = Math.max(0, s.height - Math.max(a.h, rival.h));
  const climb = sat(1 - left / s.height), rise = smooth(climb);
  const near = smooth(sat(1 - left / 13)), touch = smooth(sat(1 - left / 4.2));
  const breaking = smooth(sat(end / .53));
  const slide = smooth(sat(1 - left / 6.1));
  // The first moment of a squeeze outruns the eye. Let the swimmer
  // shoot upwards on the glass as well as in the water.
  const surge = sat(a.kick / 6.5) * Math.exp(-5 * end);
  const jump = calm ? 0 : surge * (1 - .73 * touch);
  const angle = .5935 + start * .74 + (calm ? 0 : slide * .095 + breaking * .123);
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const up = .78 + .31 * start, across = .66 - .37 * start;
  const centre = .594 - .032 * near - .067 * touch - .063 * breaking - .065 * jump;
  const space = w / unit * (.492 + .061 * start);
  let eye = 3.64 - .72 * start + .35 * Math.max(0, dy - 1.6);
  for (const r of rings) {
    // Solve both horizontal frustum planes for the arc that projects
    // furthest out. Include the tilt of the hole on the nearer side.
    for (const sign of [1, -1]) {
      const q = sign * focus / space;
      const lip = r.r * Math.hypot(q * Math.cos(r.a) + up * Math.sin(r.a), across);
      eye = Math.max(eye, q * (r.x - x) - up * (r.h - h) + lip + .09);
    }
    // At a wide separation the trailing lip can reach the bottom of
    // the glass first, especially with the phone turned on its side.
    const k = unit * focus / ((.94 - centre) * tall);
    const vertical = up + k * cos;
    const reach = r.r * Math.hypot(vertical * Math.sin(r.a), across - k * sin);
    eye = Math.max(eye, reach - vertical * (r.h - h) + .13);
  }
  eye += .14 * Math.max(0, dx - 1.6) + .31 * jump;
  const seed = ((s.seed * 7919) % 6607) / 6607;
  const skyX = .087 * Math.sin(seed * 13 + .037 * h) - x * .036;
  const skyY = (.311 - .046 * climb - .009 * near - .049 * touch + .081 * breaking) * tall / unit;
  const window = .411 + .124 * climb + .14 * near + .12 * touch + .19 * breaking;
  return {
    w, tall, unit, focus, eye, x, h, rings, time, end, seed, pass, calm, sin, cos, up, across,
    height: s.height, centre,
    climb, rise, skyX, skyY, window, warm: .5 + .4 * Math.sin(seed * 6.28),
    break: breaking, near, touch, left, surge,
  };
}

export function project(f, x, h, z) {
  const dh = h - f.h, d = f.eye + dh * f.up - z * f.across;
  const k = f.unit * f.focus / d;
  let y = (f.cos * dh + f.sin * z) * k;
  const up = (f.centre - .23) * f.tall;
  if (y > up && d > 0) y = up + .18 * f.tall * (1 - Math.exp((up - y) / (.18 * f.tall)));
  return { x: f.w * .5 + (x - f.x) * k, y: f.tall * f.centre - y, k };
}

// The thumb is recorded in a 400-unit square centred on the phone. Search
// the projected ring only when a contact starts. A polar angle in screen
// space doesn't follow the low, tilted lip on a bank.
export function nearestLip(f, at) {
  const x = f.w * .5 + (at.x - 200) * f.unit / 400;
  const y = f.tall * .5 + (at.y - 380) * f.unit / 400;
  const r = f.rings[0], dx = r.r * Math.cos(r.a), dh = -r.r * Math.sin(r.a);
  function distance(q) {
    const p = project(f, r.x + dx * Math.cos(q), r.h + dh * Math.cos(q), r.r * Math.sin(q));
    return (p.x - x) ** 2 + (p.y - y) ** 2;
  }
  let width = Math.PI / 18, best = 0, low = Infinity;
  for (let i = 0; i < 36; i++) {
    const q = i * width, d = distance(q);
    if (d < low) { best = q; low = d; }
  }
  for (let i = 0; i < 6; i++) {
    width *= .5;
    const a = distance(best - width), b = distance(best + width);
    if (a < low || b < low) {
      best += a < b ? -width : width;
      low = Math.min(a, b);
    }
  }
  return best;
}
