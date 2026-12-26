// A short trail of displaced water shows the line we'd take if both banks
// held. No seed, opponent decision or finger history enters the picture.
import { STEP } from "../../kit/run.mjs";
import { breathe, flow } from "./water.mjs";
import { undertow } from "./sea.mjs";

const STRIDE = 8, DT = STEP * STRIDE, COUNT = 21;
const point = a => ({ x: a.x, h: a.h, r: a.r, a: a.a });

export function ahead(s) {
  const [you, red] = s.rings, top = Math.max(you.h, red.h), bottom = Math.min(you.h, red.h);
  const rings = s.rings.filter((a, i) => i < 2 || (bottom - 2.4 < a.h && a.h < top + 4.6)).map(a => ({ ...a }));
  const [a, b] = rings;
  const line = [[point(a)], [point(b)]];
  let pass = null, wake = null, surface = null;
  for (let j = 0; j < COUNT; j++) {
    const x0 = a.x, x1 = b.x, h0 = a.h, h1 = b.h;
    for (let i = 0; i < STRIDE; i++) { breathe(a, s.sea); breathe(b, s.sea); }
    flow(rings, DT);
    if (s.sea) { undertow(a, DT); undertow(b, DT); }
    line[0].push(point(a)); line[1].push(point(b));
    if (!pass && (h0 > h1) !== (a.h > b.h)) {
      const who = +(a.h < b.h);
      const t = (h1 - h0) / (a.h - b.h + h1 - h0);
      const x = x0 + (a.x - x0) * t, y = x1 + (b.x - x1) * t;
      const h = h0 + (a.h - h0) * t;
      const clear = rings[1 - who].r - rings[who].r - Math.abs(x - y);
      if (h < s.height) pass = { who, x: who ? y : x, gap: y - x, h, time: (j + t) * DT, clear };
    }
    if (!wake) for (let i = 2; i < rings.length; i++) {
      const w = rings[i];
      if (h0 < w.h - w.dh * DT && a.h >= w.h) {
        const clear = w.r - a.r - Math.abs(w.x - a.x);
        if (clear > 0) wake = { id: w.id, time: (j + 1) * DT, clear };
      }
    }
    if (a.h >= s.height || b.h >= s.height) {
      surface = { who: +(a.h < b.h), time: (j + 1) * DT };
      break;
    }
  }
  return { line, pass, wake, surface };
}
