// Any words, written with whatever line a game is made of: its first picture (./opening.mjs) writes its name so. A letter is a few strokes on a grid: 1 is the height of an o, y goes up.
// Where a letter is round the line closes, and says so: { ring: true }.
const RAD = Math.PI / 180;
const arc = (cx, cy, r, from, to, ry = r) => { const n = Math.max(2, Math.ceil(Math.abs(to - from) / 9)); return Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * RAD; return [cx + r * Math.cos(a), cy + ry * Math.sin(a)]; }); };
const line = (...points) => points, open = (...parts) => ({ path: parts.flat() }), ring = (...parts) => ({ path: parts.flat(), ring: true });
const left = ring(arc(.5, .5, .5, 12, 348)), right = ring(arc(.5, .5, .5, 168, -168)); // The stem beside it closes these two.
const shut = (it, x) => ({ ...it, path: [[x, it.path[0][1]], ...it.path, [x, it.path.at(-1)[1]]] });
const arch = (x, w) => [...arc(x + w / 2, 1 - w / 2, w / 2, 170, 0), [x + w, 0]];
export const ABC = {
  a: [1, shut(left, 1), open(line([1, 1.04], [1, 0]))],
  b: [1, open(line([0, 1.6], [0, 0])), shut(right, 0)],
  c: [.86, open(arc(.5, .5, .5, 48, 312))],
  d: [1, shut(left, 1), open(line([1, 1.6], [1, 0]))],
  e: [1, { ...ring(line([.02, .5], [1, .5]), arc(.5, .5, .5, 4, 180)), }, open(arc(.5, .5, .5, 180, 318))],
  f: [.62, open(arc(.6, 1.28, .32, 75, 180), line([.28, 0])), open(line([0, 1], [.6, 1]))],
  g: [1, shut(left, 1), open(line([1, 1.04], [1, -.12]), arc(.5, -.14, .5, 0, -140, .44))],
  h: [.9, open(line([0, 1.6], [0, 0])), open(line([0, .55]), arch(0, .9))],
  i: [.12, open(line([.06, 1], [.06, 0])), { dot: [.06, 1.4] }],
  j: [.4, open(line([.34, 1], [.34, -.2]), arc(.04, -.22, .3, 0, -95)), { dot: [.34, 1.4] }],
  k: [.82, open(line([0, 1.6], [0, 0])), open(line([.74, 1], [.04, .42])), open(line([.26, .6], [.82, 0]))],
  l: [.36, open(line([.04, 1.6], [.04, .26]), arc(.3, .27, .26, 180, 280))],
  m: [1.44, open(line([0, 1], [0, 0])), open(line([0, .55]), arch(0, .72)), open(line([.72, .55]), arch(.72, .72))],
  n: [.88, open(line([0, 1], [0, 0])), open(line([0, .55]), arch(0, .88))],
  o: [1, ring(arc(.5, .5, .5, 90, -270))],
  p: [1, open(line([0, 1.04], [0, -.6])), shut(right, 0)],
  q: [1, shut(left, 1), open(line([1, 1.04], [1, -.6]))],
  r: [.56, open(line([0, 1], [0, 0])), open(line([0, .5]), arc(.44, .54, .44, 175, 68))],
  s: [.74, open(arc(.38, .745, .255, 40, 270, .255), arc(.36, .245, .265, 90, -145, .245))],
  t: [.62, open(line([.24, 1.42], [.24, .28]), arc(.52, .28, .28, 180, 285)), open(line([0, 1], [.58, 1]))],
  u: [.9, open(line([0, 1]), arc(.45, .45, .45, 180, 360), line([.9, 1])), open(line([.9, 1], [.9, 0]))],
  v: [.86, open(line([0, 1], [.43, 0], [.86, 1]))],
  w: [1.3, open(line([0, 1], [.33, 0], [.65, .9], [.97, 0], [1.3, 1]))],
  x: [.84, open(line([0, 1], [.84, 0])), open(line([.84, 1], [0, 0]))],
  y: [.88, open(line([0, 1], [.46, .04])), open(line([.88, 1], [.2, -.6]))],
  z: [.8, open(line([0, 1], [.8, 1], [0, 0], [.82, 0]))],
};
const GAP = .29, SPACE = .75, UP = 1.6;
const wide = word => [...word].reduce((sum, c, i) => sum + (c === " " ? SPACE - GAP : ABC[c]?.[0] ?? 0) + (i ? GAP : 0), 0);
const deep = word => /[gjpqy]/.test(word) ? .62 : 0, high = word => /[bdfhklt]/.test(word) ? UP : /[ij]/.test(word) ? 1.45 : 1.2;
// The words in the rows that let them be biggest.
export function rows(name) {
  const words = name.toLowerCase().replace(/[^a-z ]/g, "").split(/ +/).filter(Boolean); let best = null;
  for (let i = 1; i <= Math.max(1, words.length - 1); i++) { const all = [words.slice(0, i).join(" "), words.slice(i).join(" ")].filter(Boolean), w = Math.max(...all.map(wide)); if (!best || w < best.w) best = { all, w }; }
  return best.all;
}
// All strokes in their places, in the order in which they are written: { side, points: [{ x, y, d }], ring, dot }.
export function write(name, { left: l = 34, right: r = 366, top = 112, bottom = 292, most = 50 } = {}) {
  const all = rows(name), between = .3, tall = all.reduce((sum, w, i) => sum + high(w) + deep(w) + (i ? between : 0), 0), k = Math.min(most, (r - l) / Math.max(...all.map(wide)), (bottom - top) / tall), out = []; let y = (top + bottom - tall * k) / 2;
  all.forEach((word, side) => {
    const base = y + high(word) * k; let x = (l + r - wide(word) * k) / 2; y = base + (deep(word) + between) * k;
    for (const c of word) {
      if (c === " ") { x += SPACE * k; continue; }
      for (const s of ABC[c].slice(1)) {
        const put = ([u, v]) => ({ x: x + u * k, y: base - v * k }); if (s.dot) { out.push({ side, dot: put(s.dot) }); continue; }
        let d = 0; const points = [];
        for (const q of s.path.map(put)) { const p = points.at(-1), far = p ? Math.hypot(q.x - p.x, q.y - p.y) : 0; if (p && far < .01) continue; points.push({ ...q, d: d += far }); }
        out.push({ side, points, ring: !!s.ring, long: d });
      }
      x += (ABC[c][0] + GAP) * k;
    }
  });
  return { strokes: out, k };
}
