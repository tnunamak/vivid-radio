// The sky, the two banks and the water act on the same moving point.
// A hand always adds its own acceleration, even inside a turning bell.
import { Math } from "../../kit/maths.mjs";
import { W, STEP, clamp } from "../../kit/run.mjs";

export const END = 480, SEA = 624, BEACH = 26, DEEP = 69, G = 480;
const R = 8;
const rise = swell => 0.23 + 0.97 * ((swell + 1) / 2) ** 2;

export function star({ x, y, vx, vy }) {
  return { x, y, vx, vy, struck: 0, flow: null, skips: 0, under: false };
}

export const wet = y => clamp((y - SEA + 135) / 135, 0, 1);

// Wheels hold the star near their rim and carry it round. Lanterns
// draw it into a throat and direct the jet along their sloping arms.
// Both currents weaken over the last tenth of a second of contact.
export function current(s, t) {
  const f = s.flow;
  if (!f || f.until <= t) return;
  const b = f.bell, a = (s.x - b.x) / b.rx, c = (s.y - b.y) / b.ry;
  const edge = Math.hypot(a, c);
  const power = Math.min(1, (f.until - t) / 13);
  if (b.kind === "wheel" && edge > .21 && edge < 1.62) {
    const inv = 1 / Math.hypot(a / b.rx, c / b.ry);
    const nx = a / b.rx * inv, ny = c / b.ry * inv;
    const along = s.vy * nx - s.vx * ny, apart = s.vx * nx + s.vy * ny;
    const curve = (edge - 1) * 3511 + apart * 8.3 + along * along / (.58 * b.rx + .42 * b.ry);
    const hold = clamp(curve, -1700, 2610);
    const drive = (f.speed - along) * 3.3;
    s.vx += STEP * power * (-hold * nx - drive * ny);
    s.vy += STEP * power * (-hold * ny + drive * nx - G * .78);
  } else if (b.kind === "jet" && c < 1.75 && edge < 2) {
    const cross = clamp(.67 + c, 0, 1);
    const down = 344 + 97 * Math.abs(b.slope);
    const pull = (b.x - s.x) * 19 - s.vx * 3.9;
    const pour = (down * b.slope - s.vx) * 7;
    s.vx += STEP * power * clamp(pull * (1 - cross) + pour * cross, -1460, 1460);
    s.vy += STEP * power * ((down - s.vy) * 4.4 - .46 * G);
  }
}

// A bell gives way after it rings. Going back through it is safe.
function contact(s, bells, t, hits) {
  for (let k = 0; k < bells.length; k++) {
    if (s.struck & (1 << k)) continue;
    const b = bells[k], dx = s.x - b.x, dy = s.y - b.y;
    if (Math.abs(dx) >= b.rx || Math.abs(dy) >= b.ry) continue;
    const a = dx / b.rx, c = dy / b.ry;
    if (a * a + c * c >= 1) continue;
    const len = Math.hypot(a / b.rx, c / b.ry) || 1;
    const nx = a / b.rx / len, ny = c / b.ry / len;
    const speed = -(nx * s.vx + ny * s.vy);
    if (speed <= 0) continue;
    s.flow = null;
    if (b.kind === "wheel") {
      const along = s.vy * nx - s.vx * ny;
      const swept = b.spin * clamp(189 + .33 * speed + .39 * Math.abs(along), 205, 440);
      const impulse = (swept - along) * .79;
      s.vx += speed * 1.03 * nx - impulse * ny;
      s.vy += speed * 1.03 * ny + impulse * nx;
      s.flow = { bell: b, until: t + 52, speed: swept };
    } else if (b.kind === "jet") {
      s.vx *= .91;
      s.vy += speed * .14;
      s.flow = { bell: b, until: t + 65 };
    } else {
      const impulse = speed * 1.7;
      s.vx += impulse * nx; s.vy += impulse * ny;
    }
    s.struck |= 1 << k;
    hits.push({ kind: "bell", k, t: t + 1, x: s.x, y: s.y, speed, nx, ny });
  }
}

function tide(s, t, hits, drift, swell) {
  // A throw towards the sky must still end on the shore at four seconds.
  // Only close the distance in the last three quarters of a second.
  const left = END - t;
  if (left <= 92) s.y += (SEA - s.y) * (92 - left) / (91 * left);
  if (s.under && s.y <= SEA) {
    s.under = false; s.y = SEA;
    if (left > 12 && s.vy < -42) {
      hits.push({ kind: "breach", t: t + 1, x: s.x, y: SEA, speed: -s.vy, vx: s.vx });
      s.vy *= .88;
      s.vx += drift * .43;
    }
  } else if (!s.under && s.y >= SEA) {
    s.y = SEA;
    if (s.vy > 42 && s.skips < 3 && left > 14) {
      // A steep fall pierces the surface. A flat throw skips off it.
      const dive = !s.skips && s.vy - 1.21 * Math.abs(s.vx) > 283 + 174 * swell;
      hits.push({ kind: dive ? "dive" : "skip", t: t + 1, x: s.x, y: SEA, speed: s.vy, vx: s.vx });
      if (dive) {
        s.under = true;
        s.vy = rise(swell) * clamp(84 + s.vy * .91, 184, 421);
        s.vx += .33 * drift;
      } else {
        const leap = 160 + .59 * s.vy + .34 * Math.abs(s.vx) + 82 * swell;
        s.vy = -clamp(leap, 126, 514) * (s.skips ? .6 : 1);
        s.vx += drift * (s.skips ? .36 : .86);
      }
      s.skips++;
    } else s.vy = 0;
  }
  if (s.y > SEA + DEEP) { s.y = SEA + DEEP; s.vy = -Math.abs(s.vy) * .5; }
  if (left === 1) s.y = SEA;
}

export function fly(s, world, t, hits) {
  // On both shores the tide is either running out or coming in.
  const drift = world.wind * Math.sin((s.x - W / 2) * .018);
  s.vx += STEP * drift * wet(s.y) * (s.under ? 1.43 : .59);
  s.vx *= s.under ? .994 : .995;
  s.vy += STEP * (s.under ? rise(world.swell) * (-1490 * rise(world.swell) - 1.28 * s.vy) : G - 1.02 * s.vy);
  s.x += STEP * s.vx;
  s.y += STEP * s.vy;
  if (s.x < BEACH || s.x > W - BEACH) {
    s.x = clamp(s.x, BEACH, W - BEACH);
    if (Math.abs(s.vx) > 16) hits.push({ kind: "bank", t: t + 1, x: s.x, y: s.y, speed: Math.abs(s.vx) });
    s.vx *= -.63;
  }
  if (s.y < R) { s.y = R; s.vy = Math.abs(s.vy) * .48; }
  contact(s, world.bells, t, hits);
  tide(s, t, hits, drift, world.swell);
}
