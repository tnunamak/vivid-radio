// The wake as it is drawn. The rules hold straight pieces of any length.
// Take a point every GAP along the way, always at the same places in the
// water, and round the corners. A crossing decides the match, so nothing
// may leave the true line by more than a hair.
const GAP = 2, ROUND = .9, REACH = 4;
export const MOST = 300;

export const strand = () => ({ n: 0, first: 0, last: 0,
  x: new Float32Array(MOST), y: new Float32Array(MOST), d: new Float32Array(MOST),
  nx: new Float32Array(MOST), ny: new Float32Array(MOST) });

const rawX = new Float32Array(MOST), rawY = new Float32Array(MOST);

export function trace(wake, out) {
  out.n = 0;
  const end = wake.length - 1;
  if (end < 1) return out;
  // A piece of a net may be handed over from its young end.
  const turned = wake[0].d > wake[end].d;
  const first = wake[turned ? end : 0].d, last = wake[turned ? 0 : end].d;
  out.first = first; out.last = last;
  if (!(last - first > .01)) return out;
  let n = 0, j = 1;
  for (let k = Math.floor(first / GAP), d = first; n < MOST; d = ++k * GAP) {
    if (d >= last || n === MOST - 1) d = last;
    while (j < end && wake[turned ? end - j : j].d < d) j++;
    const a = wake[turned ? end - j + 1 : j - 1], b = wake[turned ? end - j : j], f = b.d > a.d ? (d - a.d) / (b.d - a.d) : 1;
    rawX[n] = a.x + (b.x - a.x) * f;
    rawY[n] = a.y + (b.y - a.y) * f;
    out.d[n++] = d;
    if (d === last) break;
  }
  for (let i = 0; i < n; i++) {
    const r = Math.min(REACH, i, n - 1 - i);
    let x = 0, y = 0, all = 0;
    for (let k = -r; k <= r; k++) {
      const w = r + 1 - Math.abs(k);
      x += rawX[i + k] * w; y += rawY[i + k] * w; all += w;
    }
    x = x / all - rawX[i]; y = y / all - rawY[i];
    const off = Math.hypot(x, y), keep = off > ROUND ? ROUND / off : 1;
    out.x[i] = rawX[i] + x * keep;
    out.y[i] = rawY[i] + y * keep;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
    const x = out.x[b] - out.x[a], y = out.y[b] - out.y[a], far = Math.hypot(x, y);
    // Where it turns right back on itself, keep going as before.
    out.nx[i] = far > .2 || !i ? -y / (far || 1) : out.nx[i - 1];
    out.ny[i] = far > .2 || !i ? x / (far || 1) : out.ny[i - 1];
  }
  out.n = n;
  return out;
}
