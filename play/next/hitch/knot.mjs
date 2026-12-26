// Read the diagram of the moving tube from the camera. The solver never
// sees these crossings. A pile of loops, however tight, scores nothing.
import { Math } from "../../kit/maths.mjs";
import { mix } from "../../kit/run.mjs";

export function diagram(p) {
  const crossings = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i+1], ux = b.x-a.x, uy = b.y-a.y;
    const x0 = Math.min(a.x,b.x), x1 = Math.max(a.x,b.x), y0 = Math.min(a.y,b.y), y1 = Math.max(a.y,b.y);
    for (let j = i+4; j < p.length-1; j++) {
      const c = p[j], d = p[j+1];
      if ((c.x < x0 && d.x < x0) || (c.x > x1 && d.x > x1) || (c.y < y0 && d.y < y0) || (c.y > y1 && d.y > y1)) continue;
      const vx = d.x-c.x, vy = d.y-c.y, k = ux*vy-uy*vx;
      if (!k) continue;
      const s = ((c.x-a.x)*vy - (c.y-a.y)*vx) / k;
      const t = ((c.x-a.x)*uy - (c.y-a.y)*ux) / k;
      if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
      const dz = mix(a.z,b.z,s) - mix(c.z,d.z,t);
      crossings.push({ i:i+s, j:j+t, x:mix(a.x,b.x,s), y:mix(a.y,b.y,s), gap:Math.abs(dz)-mix(a.r,b.r,s)-mix(c.r,d.r,t), over:Math.sign(dz), hand:Math.sign(dz*k) });
    }
  }
  return crossings.sort((a,b) => a.i-b.i);
}

export function overhand(crossings) {
  // Following the spine, meet A B C A B C, alternating above and below.
  for (const a of crossings) for (const b of crossings) {
    if (a.i >= b.i || a.j >= b.j || a.over === b.over || a.hand !== b.hand) continue;
    for (const c of crossings) {
      if (b.i < c.i && c.i < a.j && b.j < c.j && c.over === a.over && a.hand === c.hand) {
        return { a,b,c, span:c.j-a.i, gap:Math.max(a.gap,b.gap,c.gap) };
      }
    }
  }
  return null;
}
