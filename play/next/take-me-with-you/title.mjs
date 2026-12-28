// The name of the game, written by a flight. It rises from the two hands that have just met, writes every letter
// on its way and ends in the moon, and then all of its dots are gold: the same dots that say in a race when to let
// go (leap in ./signals.mjs). It stands in nobody's way: the race waits beneath it, ../../kit/opening.mjs hands
// every touch on, and after a moment the name goes by itself.
import { clamp, mix } from "../../kit/run.mjs";
import { write } from "../../kit/letters.mjs";
import { glint, ring, tint } from "./brush.mjs";
import { smooth } from "./lens.mjs";

// In seconds: when the last dot is in the moon, when the name goes by itself, and how long it takes to be gone.
export const FULL = { writes: 1.45, stands: 2.2 }, SHORT = { writes: .7, stands: 1.35 };
export const LEAVES = .45;
const VEIL = 40, EVERY = 7.6, WHITE = 0xf3ecff, GOLD = 0xffd45a, RIM = 0x131738, SKY = 0x0b1236;
const along = (a, b, c, n) => Array.from({ length: n }, (_, i) => { const t = i / n, u = 1 - t; return { x: u * u * a.x + 2 * u * t * b.x + t * t * c.x, y: u * u * a.y + 2 * u * t * b.y + t * t * c.y }; });

export function title(name) {
  let made = null, key = "";
  // Every dot in the order in which the flight leaves it. size: those of a letter are bigger than those of the way there.
  function dots(w, h, from, moon) {
    const now = [w, h, moon.x, moon.y].map(Math.round).join(); if (made && key === now) return made; key = now;
    const across = Math.min(w, 520), { strokes, k } = write(name, { left: (w - across) / 2 + 22, right: (w + across) / 2 - 22, top: 46, bottom: Math.min(300, h * .4), most: 58 }), out = [];
    const put = (all, size) => { for (const q of all) out.push({ ...q, size }); };
    for (const q of strokes) {
      if (q.dot) { put([q.dot], 1.35); continue; }
      const n = Math.max(1, Math.round(q.long / EVERY)); let i = 0;
      put(Array.from({ length: n + (q.ring ? 0 : 1) }, (_, j) => { const d = q.long * j / n; while (i < q.points.length - 2 && q.points[i + 1].d < d) i++; const a = q.points[i], b = q.points[i + 1], f = clamp((d - a.d) / (b.d - a.d || 1), 0, 1); return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) }; }), 1);
    }
    const first = out[0], last = out.at(-1), far = Math.hypot(moon.x - last.x, moon.y - last.y), way = along(last, { x: mix(last.x, moon.x, .5), y: Math.max(last.y, moon.y) + far * .35 }, moon, Math.max(3, Math.round(far / 13))).slice(1);
    const rise = along(from, { x: 10, y: mix(from.y, first.y, .4) }, first, Math.round(Math.hypot(from.x - first.x, from.y - first.y) / 15));
    made = [...rise.map(q => ({ ...q, size: .55 })), ...out, ...way.map(q => ({ ...q, size: .62 }))]; made.unit = k / 44; return made;
  }
  // age: since the page opened. gone: since the first touch, or since it goes by itself, or null.
  // Says whether anything of it is there.
  return function (g, v, from, age, gone, { writes }, calm) {
    const p = gone === null ? 0 : clamp(gone / LEAVES, 0, 1); if (p === 1) return false;
    const all = dots(v.w, v.h, from, v.moon), here = 1 - p, pen = calm ? all.length : clamp((age - .05) / (writes - .05), 0, 1) * all.length, lit = calm ? 1 : clamp((age - writes) / .22, 0, 1), dim = smooth(0, .2, calm ? 1 : age) * here;
    // The sky behind it is a little darker, and the two at the bottom keep all their light.
    const low = Math.min(360, v.h * .5); for (let i = 0; i < VEIL; i++) { const a = i / VEIL, b = (i + 1) / VEIL; g.quad(0, low * a, v.w, low * a, v.w, low * b, 0, low * b, SKY, .62 * dim * (1 - smooth(.6, 1, a))); }
    if (dim) g.disc(v.moon.x, v.moon.y, v.moon.r + 1, SKY, .42 * dim * (1 - lit), 48); // Where a letter passes the moon it has to win, until the moon is what lights up.
    const size = 2.75 * all.unit, blown = calm ? 0 : p;
    // It turns to spray: every dot flies off by itself, up at first, and then the sea has it back.
    const at = (q, i) => ({ x: q.x + blown * (Math.sin(i * 12.9) * 34 + 16), y: q.y - blown * (20 + 26 * Math.abs(Math.sin(i * 7.7))) + blown * blown * 74 });
    for (const [more, a] of [[1.7, .62], [0, 1]]) for (let i = 0; i < Math.min(all.length, pen); i++) {
      const q = at(all[i], i), fresh = calm ? 0 : clamp(1 - (pen - i) / 9, 0, 1), gold = clamp(lit * 1.6 - .6 * (1 - i / all.length), 0, 1);
      g.disc(q.x, q.y, (size * all[i].size + more * all.unit) * (1 + .5 * fresh * !lit) * (1 - .45 * blown), more ? RIM : tint(WHITE, GOLD, gold), a * here, 10);
    }
    if (pen < all.length) { const q = all[Math.floor(pen)]; glint(g, q.x, q.y, 19, 0xfffdf0); }
    else if (!p && !calm && lit < 1) for (const [w, c, a] of [[6, RIM, .5], [3, 0xfffdf0, 1]]) ring(g, v.moon.x, v.moon.y, v.moon.r + 4 + 26 * lit, w, c, a * (1 - lit), 0, Math.PI * 2, 48);
    return true;
  };
}
