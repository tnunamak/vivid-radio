// Hands that never look at the screen. A game one of these can win is broken, whatever a
// good player scores in it, because sooner or later a person's thumb finds the same trick.
import { Math } from "./maths.mjs";
import { TAU } from "./run.mjs";
const sway = p => { p %= 1; return p < .5 ? p * 2 : 2 - p * 2; };
const mash = (on, off) => (s, m) => ({ down: m.n % (on + off) < on, x: 200, y: 500 });
const scrub = (every, up) => (s, m) => ({ down: true, x: 20 + 360 * sway(m.n / every), y: s.H - up });
const spin = (r, every) => (s, m) => { const k = m.n % (every + 10), a = k / every * TAU * 1.04, row = Math.floor(m.n / (every + 10)) % 3; return { down: k < every + 2, x: 200 + r * Math.cos(a), y: s.H * (.35 + .17 * row) + r * Math.sin(a) }; };
const pull = (every, dx, dy) => (s, m) => { const k = m.n % every, side = Math.floor(m.n / every) % 2 ? 1 : -1, q = Math.min(k, 12); return { down: k < 14, x: 200 + side * q * dx, y: 480 + q * dy }; };
const wild = (every, reach) => (s, m) => { const k = m.n % every; if (!k) { m.x = m.r.in(50, 350); m.y = m.r.in(170, s.H - 90); m.a = m.r() * TAU; } const q = Math.min(k, 11) * reach; return { down: k < 13, x: m.x + Math.cos(m.a) * q, y: m.y + Math.sin(m.a) * q }; };
const zig = (every, wide) => (s, m) => ({ down: true, x: 200 + wide * (sway(m.n / every) - .5) * 2, y: 500 });
export const TRICKS = {
  "do nothing": () => null, "hold on": () => ({ down: true, x: 200, y: 500 }), "tap fast": mash(6, 6), "tap steadily": mash(10, 4), "tap slowly": mash(18, 14), "hold and let go": mash(50, 30),
  "scrub fast": scrub(36, 220), "scrub": scrub(48, 260), "scrub slowly": scrub(90, 320), "small circles": spin(70, 60), "circles": spin(120, 100), "huge circles": spin(165, 100), "huge fast circles": spin(165, 70),
  "flick side to side": pull(40, 7, 12), "flick side to side slowly": pull(80, 7, 12), "flick up": pull(14, 0, -14), "pull down": pull(40, 0, 12), "random swipes": wild(20, 14), "slow random swipes": wild(50, 9), "zigzag": zig(24, 60), "wide zigzag": zig(40, 160),
};
