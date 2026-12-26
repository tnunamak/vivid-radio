import { ink } from "./ink.mjs";
import { K, course, inMoon, wrap } from "./rules.mjs";
import { handOf, stroke } from "./hands.mjs";

export function picture(gl) {
  const g = ink(gl);
  function draw(s, w, h) {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(.07, .08, .10, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    g.begin(w, h);
    const p = s.bodies[0], zoom = Math.min(w / K.width, h / 30);
    const x = b => w / 2 + zoom * wrap(b.x - p.x);
    const y = b => h - 2.8 * zoom - zoom * b.y;
    const moon = { x: s.moon, y: K.moon };
    g.disc(x(moon), y(moon), K.radius * zoom, s.over ? 0xffefbd : 0x888b91, 1, 72);
    const water = y({ y: 0 });
    g.quad(0, water, w, water, w, h, 0, h, 0x33383e);
    g.line(0, water, w, water, 1.6, 0xaaaaaa);
    const f = s.bodies[s.focus], joined = s.grip || !s.awake;
    if (joined && f) g.line(x(p), y(p), x(f), y(f), 2, 0xc0c0c0);
    for (let i = s.bodies.length - 1; i >= 0; i--) {
      const b = s.bodies[i], u = x(b), v = y(b), r = zoom * .18;
      const offer = b === f || b.id === s.other;
      const tint = offer && { moon: 0xffdc80, rise: 0x92fff1, fall: 0xb9c8e8 }[course(s, b)];
      const c = inMoon(s, b) && !s.grip ? 0x171920 : b === p ? 0xffffff : b.hand ? 0xff817c : tint || 0x888c96;
      if (offer) g.disc(u, v, r * 7, tint, .5, 32, 0);
      g.disc(u, v - 1.35 * r, r, c);
      g.line(u, v - r / 2, u, v + 2 * r, r, c);
      for (const a of [-1, 1]) {
        g.line(u, v + 2 * r, u + a * r, v + 4 * r, .55 * r, c);
        const other = b === p ? f : p, close = joined && (b === p || b === f) && a === 1;
        g.line(u, v, close ? (x(other) + u) / 2 : u + a * r * 1.8, close ? (y(other) + v) / 2 : v - r, .55 * r, c);
      }
    }
    if (f) {
      const grip = s.grip, age = grip?.loaded >= 0 ? s.tick - grip.loaded : 0;
      const dx = wrap(p.x - f.x), dy = p.y - f.y, d = Math.hypot(dx, dy) || 1;
      let x0, y0;
      for (let tick = age; tick <= age + 40; tick += 2) {
        const q = stroke(handOf(f), tick, grip?.loaded >= 0 ? grip.nx : dx / d, grip?.loaded >= 0 ? grip.ny : dy / d);
        if (!q) break;
        const u = x(f) + q.x * 11, v = y(f) - 13 - q.y * 11;
        if (tick > age) g.line(x0, y0, u, v, 2, 0xffcf64);
        x0 = u; y0 = v;
      }
    }
    g.draw();
  }
  return { draw };
}
