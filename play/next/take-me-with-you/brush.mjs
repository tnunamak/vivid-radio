import { mix } from "../../kit/run.mjs";

export function tint(a, b, t) {
  const r = mix(a >> 16, b >> 16, t), g = mix(a >> 8 & 255, b >> 8 & 255, t), u = mix(a & 255, b & 255, t);
  return ((r + .5) << 16) | ((g + .5) << 8) | (u + .5);
}

// A stroke with a single swell and a tapered tip.
export function brush(g, p, q, r, width, belly, end, c, alpha = 1, steps = 8) {
  let x = p.x, y = p.y, w = width;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, a = (1 - t) ** 2, b = 2 * t * (1 - t), d = t * t;
    const u = a * p.x + b * q.x + d * r.x, v = a * p.y + b * q.y + d * r.y;
    const j = a * width + b * belly + d * end;
    g.line(x, y, u, v, w, c, alpha, j);
    x = u; y = v; w = j;
  }
}

export function glint(g, x, y, r, c, a = 1) {
  const h = r * .14, w = r * .7;
  g.tri(x - h, y, x, y - r, x + h, y, c, a);
  g.tri(x - h, y, x, y + r, x + h, y, c, a);
  g.tri(x, y - h, x - w, y, x, y + h, c, a);
  g.tri(x, y - h, x + w, y, x, y + h, c, a);
}

export function ring(g, x, y, radius, w, c, a, start = 0, end = Math.PI * 2, n = 24) {
  let u = x + Math.cos(start) * radius, v = y + Math.sin(start) * radius;
  for (let i = 1; i <= n; i++) {
    const t = mix(start, end, i / n), h = x + Math.cos(t) * radius, k = y + Math.sin(t) * radius;
    g.line(u, v, h, k, w, c, a);
    u = h; v = k;
  }
}
