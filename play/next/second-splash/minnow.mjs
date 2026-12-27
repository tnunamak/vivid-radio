// One gold fish, as flat faces: a colour and its corners. Its nose points
// along x. The school, the catch in a mouth and the piece that flies to the
// score are all drawn from it, so that everybody sees one and the same fish.
const nose = [1, 0, 0], spine = [.27, .41, 0], root = [-.27, .30, 0];
const chin = [.50, -.27, 0], belly = [-.1, -.34, 0], fin = [-.64, 0, 0];
const gill = [.32, .033, .18], side = [-.22, 0, .14];
export const FACES = [
  [0xe37805, spine, [-.19, .62, -.1], root],
  [0xad4205, nose, [.24, .5, -.02], root],
  [0xffdb25, nose, spine, gill],
  [0xffbd09, gill, spine, root],
  [0xff9e01, gill, root, side],
  [0xf17703, side, root, fin],
  [0xffe860, nose, gill, chin],
  [0xfff8ab, chin, gill, side],
  [0xffcd1c, side, belly, chin],
  [0xfff38e, side, belly, fin],
  [0xff8a04, gill, [-.44, -.27, .21], side],
  [0xf67f04, fin, [-1.28, .61, .06], [-1.01, -.04, .08]],
  [0xffc918, fin, [-1.01, -.04, .08], [-1.25, -.54, .06]],
  [0x1d111b, [.79, .11, .17], [.44, .21, .19], [.54, -.095, .19]],
];
export const LONG = 2.28;

const hex = c => "#" + c.toString(16).padStart(6, "0");
const points = corners => corners.map(([x, y]) => (10 * x).toFixed(1) + "," + (-10 * y).toFixed(1)).join(" ");
export const svg = `<svg viewBox="-14 -8 26 16" aria-hidden="true"><g stroke="#04182c" stroke-width="3" stroke-linejoin="round">${FACES.map(([, ...c]) => `<polygon points="${points(c)}"/>`).join("")}</g>${FACES.map(([tone, ...c]) => `<polygon fill="${hex(tone)}" points="${points(c)}"/>`).join("")}</svg>`;
