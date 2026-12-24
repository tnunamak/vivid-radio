// Soft round bodies that fall, push and settle. Positions first, then speed from where they moved.
import { Math } from "./maths.mjs";
export function settle(list, dt, { left = 0, right = 400, floor = 760, gravity = 1500, passes = 6, bounce = .12, drag = .4, touch } = {}) {
  for (const c of list) { c.px = c.x; c.py = c.y; if (c.fixed) continue; c.vy += gravity * dt; const d = Math.exp(-drag * dt); c.vx *= d; c.vy *= d; c.x += c.vx * dt; c.y += c.vy * dt; }
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r; if (Math.abs(dx) >= R || Math.abs(dy) >= R) continue;
      const d = Math.hypot(dx, dy) || .01; if (d >= R) continue;
      if (touch && !p) touch(a, b, R - d);
      const ma = a.fixed ? 0 : 1 / (a.r * a.r), mb = b.fixed ? 0 : 1 / (b.r * b.r), m = ma + mb; if (!m) continue;
      const push = (R - d) * .82 / m, nx = dx / d, ny = dy / d; a.x -= nx * push * ma; a.y -= ny * push * ma; b.x += nx * push * mb; b.y += ny * push * mb;
    }
    for (const c of list) if (!c.fixed) { if (c.x < left + c.r) c.x = left + c.r; if (c.x > right - c.r) c.x = right - c.r; if (c.y > floor - c.r) c.y = floor - c.r; }
  }
  for (const c of list) if (!c.fixed) {
    const vx = (c.x - c.px) / dt, vy = (c.y - c.py) / dt, hit = Math.hypot(vx - c.vx, vy - c.vy);
    c.vx = vx * .995; c.vy = c.vy > 60 && vy < c.vy * .3 ? -c.vy * bounce : Math.min(vy, 1400); c.va = (c.va || 0) * .9 + c.vx / c.r * .1; c.a = (c.a || 0) + c.va * dt; c.hit = hit;
    // Deep stacks may squeeze a body out fast. A cap keeps the pile calm.
    if (c.vy < -260) c.vy = -260; if (Math.abs(c.vx) > 420) c.vx = Math.sign(c.vx) * 420;
  }
}
