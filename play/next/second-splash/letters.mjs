// The name of the game, drawn for it. Every stroke is a fin: thin where
// it leaves the body, full in the middle, cut to a point. The first word
// stands on the waterline and the second hangs under it, like the splash
// and the one that answers it from the far shore.
// Nothing here needs the 3D library, so the name is up before the sea.

// Points on the middle of a stroke with its width there. Boxes are one
// unit high. Curves run through every point.
// A closed stroke, with no place where it begins.
const ring = (x, wide) => Object.assign(Array.from({ length: 16 }, (_, i) => {
  const a = i / 16 * Math.PI * 2 + .7;
  return [x + wide * Math.sin(a), .5 + .42 * Math.cos(a), .195 + .03 * Math.cos(2 * a + 1.2)];
}), { closed: true });
const S = [[[.60, .77, .03], [.50, .91, .13], [.30, .94, .17], [.12, .78, .19], [.18, .59, .21], [.42, .46, .23], [.54, .27, .21], [.40, .08, .17], [.19, .05, .14], [.0, .22, .03]]];
const LETTERS = {
  S: { w: .60, strokes: S },
  E: { w: .56, strokes: [
    [[.17, 1.0, .10], [.10, .75, .20], [.09, .5, .21], [.10, .25, .20], [.17, .0, .10]],
    [[.08, .90, .16], [.32, .91, .17], [.60, .99, .02]],
    [[.08, .50, .14], [.28, .51, .15], [.51, .56, .02]],
    [[.08, .10, .16], [.34, .08, .18], [.63, .15, .02]],
  ] },
  C: { w: .58, strokes: [[[.61, .78, .03], [.49, .92, .14], [.30, .93, .18], [.12, .74, .21], [.08, .46, .22], [.16, .19, .20], [.34, .06, .17], [.51, .10, .12], [.63, .26, .02]]] },
  O: { w: .66, strokes: [ring(.33, .25)], drop: [.33, .5] },
  N: { w: .66, strokes: [
    [[.09, -.04, .08], [.11, .3, .19], [.11, .7, .19], [.08, 1.0, .12]],
    [[.10, .93, .13], [.22, .70, .21], [.42, .34, .21], [.55, .08, .13]],
    [[.56, .0, .12], [.55, .35, .18], [.55, .7, .18], [.60, 1.06, .03]],
  ] },
  D: { w: .64, strokes: [
    [[.11, .0, .13], [.10, .3, .20], [.10, .7, .20], [.11, 1.0, .13]],
    [[.09, .92, .12], [.27, .92, .16], [.50, .74, .20], [.55, .48, .21], [.47, .22, .20], [.26, .07, .16], [.09, .08, .12]],
  ] },
  P: { w: .58, strokes: [
    [[.13, -.05, .04], [.10, .25, .19], [.10, .65, .21], [.11, 1.0, .13]],
    [[.04, .93, .11], [.28, .94, .16], [.49, .82, .19], [.49, .61, .19], [.31, .46, .15], [.08, .46, .06]],
  ] },
  L: { w: .52, strokes: [
    [[.13, 1.03, .06], [.10, .7, .20], [.09, .35, .21], [.11, .07, .16]],
    [[.05, .09, .13], [.27, .07, .18], [.44, .12, .13], [.60, .27, .02]],
  ] },
  A: { w: .68, strokes: [
    [[.36, 1.04, .09], [.27, .72, .19], [.16, .36, .20], [.02, -.02, .07]],
    [[.33, 1.04, .10], [.42, .72, .20], [.52, .36, .21], [.67, -.02, .08]],
    [[.15, .29, .09], [.30, .25, .13], [.44, .31, .12], [.54, .30, .07]],
  ] },
  H: { w: .66, strokes: [
    [[.13, 1.02, .07], [.10, .7, .20], [.10, .3, .20], [.12, .0, .11]],
    [[.08, .50, .10], [.26, .46, .15], [.42, .53, .15], [.58, .50, .10]],
    [[.60, 1.08, .02], [.55, .75, .18], [.55, .35, .20], [.62, -.02, .06]],
  ] },
};
// Only for the answer to a good stroke.
LETTERS.Y = { w: .60, strokes: [
  [[.02, 1.04, .05], [.13, .82, .18], [.24, .62, .20], [.33, .45, .17]],
  [[.62, 1.08, .02], [.52, .84, .17], [.41, .60, .20], [.32, .40, .21], [.27, .18, .19], [.20, -.05, .05]],
] };
// The score at the end of a race stands in the same letters.
Object.assign(LETTERS, {
  0: { w: .60, strokes: [Object.assign(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [.30 + .205 * Math.sin(a), .5 + .43 * Math.cos(a), .15]; }), { closed: true })] },
  1: { w: .40, strokes: [[[.02, .76, .13], [.12, .86, .15], [.25, .97, .15]], [[.24, 1.0, .19], [.24, .7, .19], [.24, .3, .19], [.24, .0, .19]]] },
  2: { w: .60, strokes: [[[.04, .70, .04], [.15, .90, .15], [.35, .92, .18], [.49, .75, .20], [.41, .50, .20], [.23, .27, .19], [.10, .08, .15]], [[.08, .09, .15], [.32, .07, .18], [.63, .15, .02]]] },
  3: { w: .58, strokes: [[[.04, .82, .04], [.22, .94, .15], [.43, .83, .18], [.42, .63, .17], [.22, .53, .11]], [[.22, .54, .11], [.44, .46, .17], [.50, .25, .20], [.32, .06, .18], [.0, .15, .03]]] },
  4: { w: .62, strokes: [[[.40, 1.04, .08], [.25, .72, .17], [.09, .37, .15]], [[.05, .34, .13], [.30, .31, .17], [.62, .37, .04]], [[.44, .66, .10], [.42, .35, .20], [.43, -.05, .07]]] },
  5: { w: .60, strokes: [[[.14, .97, .13], [.12, .76, .18], [.12, .56, .13]], [[.13, .90, .15], [.34, .92, .16], [.60, 1.0, .02]], [[.11, .55, .12], [.34, .60, .17], [.53, .40, .21], [.45, .14, .20], [.24, .05, .15], [.0, .14, .03]]] },
  6: { w: .60, strokes: [[[.52, .98, .03], [.29, .86, .17], [.12, .56, .21], [.13, .24, .20], [.32, .06, .18], [.50, .22, .19], [.43, .45, .17], [.25, .48, .12], [.13, .34, .06]]] },
  "-": { w: .36, strokes: [[[.0, .46, .04], [.17, .49, .19], [.35, .55, .03]]] },
});
export const WORDS = ["SECOND", "SPLASH"];
const GAP = .075;

function along(points, t) {
  const { closed, length } = points, n = closed ? length : length - 1;
  const i = closed ? Math.floor(t * n) : Math.min(n - 1, Math.floor(t * n)), u = t * n - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map(j => points[closed ? (i + j + length) % length : Math.min(n, Math.max(0, i + j))]);
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u
    + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
}

// The water between the words, and the eye-shaped edge round them both.
const line = x => .034 * Math.sin(x * 4.4 + .5);
const crown = x => .50 + .16 * (1 - x * x);
// From the box of a word to the shape of the whole: x from -1 to 1.
function bend(word, x, y) {
  const mid = line(x);
  return word ? [x, mid - .045 - (1 - y) * crown(x) * 1.06] : [x, mid + .045 + y * crown(x)];
}

// Both edges of every stroke. grow makes the darker body behind it.
export function strokes(grow = 0, steps = 11, words = WORDS) {
  const out = [];
  words.forEach((name, word) => {
    const total = [...name].reduce((sum, c) => sum + LETTERS[c].w + GAP, -GAP);
    let at = 0;
    [...name].forEach((c, letter) => {
      const { w, strokes } = LETTERS[c], tall = 1.35;
      const place = (x, y) => bend(word, 2 * (at + x) / total - 1, y);
      strokes.forEach((points, stroke) => {
        const { closed } = points, left = [], right = [];
        const n = (points.length - 1) * (points.length > 6 ? Math.ceil(steps * .55) : steps);
        // A closed one runs a little over its own beginning.
        for (let i = 0; i <= n + (closed ? 2 : 0); i++) {
          const t = i / n, [x, y, width] = along(points, t);
          const [x0, y0] = along(points, closed ? t : Math.max(0, t - .002)), [x1, y1] = along(points, closed ? t + .002 : Math.min(1, t + .002));
          // Letters are narrower than their boxes are high.
          const dx = x1 - x0, dy = (y1 - y0) * tall, far = Math.hypot(dx, dy) || 1;
          const half = Math.max(.004, width) / 2 + grow;
          const cap = closed ? 0 : grow * (i === 0 ? -1 : i === n ? 1 : 0);
          const px = x + cap * dx / far, py = y + cap * dy / far / tall;
          left.push(place(px - dy / far * half, py + dx / far * half / tall));
          right.push(place(px + dy / far * half, py - dx / far * half / tall));
        }
        out.push({ word, letter, stroke, left, right });
      });
      at += w + GAP;
    });
  });
  return out;
}

// The drop inside the O, the gold in the middle of the ring.
export function drop() {
  const total = [..."SECOND"].reduce((sum, c) => sum + LETTERS[c].w + GAP, -GAP);
  const at = [..."SEC"].reduce((sum, c) => sum + LETTERS[c].w + GAP, 0);
  const [x, y] = bend(0, 2 * (at + LETTERS.O.drop[0]) / total - 1, LETTERS.O.drop[1]);
  return { x, y, r: .034 };
}

// Where the name lies on the glass, in points: its middle and half its
// width. It leaves the gold above it and the fish below it alone.
export function room(w, h) {
  const half = Math.min(.445 * w, .30 * h, 380);
  return { x: w / 2, y: h * .425, half };
}

const path = ({ left, right }) => "M" + [...left, ...right.toReversed()]
  .map(([x, y]) => (x * 100).toFixed(1) + " " + (-y * 100).toFixed(1)).join("L") + "Z";
// The dark body behind them, with one smooth edge round all of it.
const body = (all, wide) => `<path fill="#04182c" stroke="#04182c" stroke-width="${wide}" stroke-linejoin="round" d="${all.map(path).join("")}"/>`;
export function svg(attributes = "") {
  const { x, y, r } = drop(), word = q => strokes().filter(s => s.word === q).map(path).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-108 -74 216 148" ${attributes}>
<defs><linearGradient id="n0" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-66" y2="0"><stop offset=".1" stop-color="#fffdf0"/><stop offset=".55" stop-color="#e2ffff"/><stop offset="1" stop-color="#6fd6ea"/></linearGradient>
<linearGradient id="n1" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="4" y2="72"><stop offset="0" stop-color="#fff6c4"/><stop offset=".45" stop-color="#ffd45a"/><stop offset="1" stop-color="#ff9a2e"/></linearGradient></defs>
${body(strokes(), 8.4)}<path fill="url(#n0)" d="${word(0)}"/><path fill="url(#n1)" d="${word(1)}"/>
<circle cx="${(x * 100).toFixed(1)}" cy="${(-y * 100).toFixed(1)}" r="${r * 100}" fill="#ffc63a"/></svg>`;
}

// One figure of the score during a race, cut out of the same line as on the end card: mine to its left, or theirs.
export function figure(n, mine) {
  const all = strokes(0, 9, [mine ? n + "-0" : "0-" + n]).filter(s => s.letter === (mine ? 0 : 2)), points = all.flatMap(s => [...s.left, ...s.right]);
  const [x, y] = [0, 1].map(axis => { const row = points.map(p => p[axis] * 100); return [Math.min(...row), Math.max(...row)]; });
  const box = [x[0] - 6, -y[1] - 6, x[1] - x[0] + 12, y[1] - y[0] + 12];
  return `<svg viewBox="${box.map(v => v.toFixed(1)).join(" ")}" aria-hidden="true">${body(all, 10)}<path fill="currentColor" d="${all.map(path).join("")}"/></svg>`;
}
// Mine first, and theirs in the dye of the rival.
export function tally(mine, theirs, dye) {
  const text = mine + "-" + theirs, all = strokes(0, 9, [text]);
  const part = (fill, from, to) => `<path fill="${fill}" d="${all.filter(s => s.letter >= from && s.letter <= to).map(path).join("")}"/>`;
  return `<svg viewBox="-112 -78 224 90" aria-hidden="true">${body(all, 10)}${part("#fffdf0", 0, 0)}${part("#a9dbe6", 1, 1)}${part(dye, 2, 9)}</svg>`;
}
