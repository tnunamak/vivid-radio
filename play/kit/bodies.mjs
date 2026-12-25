// What the flat games are made of. Each thing is worked out once from how such a thing rings and
// kept as a recording, so a blow has a body. A small phone speaker has nothing below about 300 Hz,
// so what tells one thing from another sits between 400 Hz and 3 kHz. The low part is weight for headphones.
import { noise } from "./room.mjs";
export const RATE = 44100;
// parts: how high each part rings against the lowest, how loud, and how many seconds it lasts.
// touch: the knock of being struck, as how loud, how high and how long. body: how high a blow on it sounds.
const string = Array.from({ length: 8 }, (_, n) => { const k = n + 1; return [k * Math.sqrt(1 + .0005 * k * k), Math.abs(Math.sin(Math.PI * k * .23)) / k ** .8 * 1.5, 1.1 / k ** .55]; });
export const MATERIALS = {
  wood: { parts: [[1, 1, .46], [3.98, .42, .13], [9.1, .13, .05]], touch: [.5, 1900, .009], body: 470 },
  glass: { parts: [[1, 1, 1.05], [2.76, .34, .46], [5.1, .15, .22], [7.9, .05, .1]], touch: [.14, 3600, .004], body: 640 },
  clay: { parts: [[1, 1, .3], [2.02, .42, .15], [2.93, .36, .1], [4.3, .15, .06]], touch: [.55, 1300, .012], body: 410 },
  metal: { parts: [[1, 1, 1.25], [1.004, .5, 1.1], [2, .3, .9], [2.99, .3, .6], [4.2, .16, .32], [5.4, .1, .2]], touch: [.18, 3000, .005], body: 540 },
  string: { parts: string, touch: [.14, 2300, .006], body: 440 },
  water: { parts: [[1, 1, .24], [2, .14, .1], [3.1, .06, .05]], touch: [.07, 2400, .006], body: 430, bend: t => 1 - .34 * Math.exp(-t * 42) },
  skin: { parts: [[1, 1, .26], [1.5, .55, .2], [1.99, .42, .16], [2.44, .24, .12], [2.9, .16, .1]], touch: [.42, 1500, .01], body: 390, bend: t => 1 + .07 * Math.exp(-t * 24) },
};
// Turning a point round a circle costs a few sums a sample, so a phone can make all this in one go.
function ringing(out, f, loud, last, bend, from = 0) {
  if (f > RATE * .42) return; const n = Math.min(out.length, from + Math.ceil(last * 1.4 * RATE)), fade = Math.exp(-5 / last / RATE); let x = 0, y = loud;
  for (let i = from; i < n; i += 32) { const w = 2 * Math.PI * f * (bend ? bend((i - from) / RATE) : 1) / RATE, c = Math.cos(w) * fade, s = Math.sin(w) * fade; for (let j = i; j < i + 32 && j < n; j++) { out[j] += x; const was = x; x = x * c + y * s; y = y * c - was * s; } }
}
// Noise heard through a gap that may move: where(t) says how high, loud(t) how loud.
function rushing(out, r, where, loud, seconds, tight = .9) {
  let low = 0, mid = 0; const n = Math.min(out.length, Math.ceil(seconds * RATE)); let k = 0, g = 0, was = loud(0);
  for (let i = 0; i < n; i++) { if (i % 32 === 0) { k = 2 * Math.sin(Math.PI * Math.min(9000, where(i / RATE)) / RATE); const next = loud((i + 32) / RATE); g = (next - was) / 32; was = next; } const high = r() - low - tight * mid; mid += k * high; low += k * mid; out[i] += mid * (was - g * (32 - i % 32)) * tight; }
}
// Made as loud as each other on a phone, by the loudest moment above 300 Hz. A note is judged
// over a longer moment than a blow, so one that dies at once is not lost beside one that rings.
export function even(out, soft = .0006, moment = .03) {
  const n = out.length, span = Math.round(RATE * moment), a = Math.exp(-2 * Math.PI * 300 / RATE), up = Math.max(1, Math.round(soft * RATE)), down = Math.min(900, n >> 2); let was = 0, high = 0, sum = 0, top = 0;
  for (let i = 0; i < up; i++) out[i] *= i / up; for (let i = 0; i < down; i++) out[n - 1 - i] *= i / down;
  const heard = new Float32Array(n); for (let i = 0; i < n; i++) { high = a * (high + out[i] - was); was = out[i]; heard[i] = high * high; sum += heard[i] - (i >= span ? heard[i - span] : 0); top = Math.max(top, sum); }
  const g = top ? .25 / Math.sqrt(top / span) : 0; for (let i = 0; i < n; i++) out[i] *= g; return out;
}
const blank = seconds => new Float32Array(Math.round(seconds * RATE)), knock = (out, r, [loud, high, last], more = 1) => rushing(out, r, () => high, t => loud * more * 2.2 * Math.exp(-t / last), last * 7);
// No two blows land on one spot, so every variant sounds the parts a little differently.
const spots = (parts, r) => parts.map(([ratio, loud, last], i) => [ratio, loud * (i ? 1 + .45 * r() : 1), last]);
// The notes are kept an octave apart, and the nearest one is played a little faster or slower.
export const OCTAVES = [131, 262, 523, 1047, 2093];
export function sung(of, octave, turn = 0) {
  const { parts, touch, bend } = MATERIALS[of], f = OCTAVES[octave], r = noise(11 + octave * 5 + turn * 53), slow = (523 / f) ** .3, last = Math.max(...parts.map(p => p[2])) * slow, out = blank(Math.min(1.9, last * 1.25));
  for (const [ratio, loud, long] of spots(parts, r)) ringing(out, f * ratio, loud * (f < 200 && ratio < 1.1 ? .65 : 1) / (1 + (f * ratio / 5200) ** 2), long * slow, bend);
  // A low note loses its lowest part on a phone, and the ear puts it back from the ones above.
  if (f < 300) for (const [k, loud] of [[2, .5], [3, .42], [4, .24]]) ringing(out, f * k, loud * (f < 200 ? 1.5 : .8), last * .6 / k ** .4, bend);
  knock(out, r, touch, .8); return even(out, .0006, .1);
}
const other = turn => 1 + [0, .035, -.03, .06][turn % 4];
export const BLOWS = {
  thud(of, turn) { const m = MATERIALS[of], r = noise(101 + turn * 31), out = blank(.42), f = m.body * other(turn); ringing(out, 62, .72, .3, t => 1 + 1.5 * Math.exp(-t * 34)); for (const [ratio, loud, last] of spots(m.parts, r)) ringing(out, f * ratio, loud * .8 / ratio ** .3, Math.min(.2, last * .55), m.bend ?? (t => 1 + .1 * Math.exp(-t * 60))); knock(out, r, [m.touch[0] + .25, m.touch[1] * .75, .013]); return even(out, .0008); },
  snap(of, turn) { const m = MATERIALS[of], r = noise(211 + turn * 37), out = blank(.2), f = m.body * 2.1 * other(turn); ringing(out, 150, .5, .09, t => 1 + .8 * Math.exp(-t * 60)); for (const [ratio, loud, last] of spots(m.parts, r)) if (f * ratio < 6500) ringing(out, f * ratio, loud * .55 / ratio ** .4, Math.min(.11, last * .3)); knock(out, r, [.75, 2300 * other(turn + 1), .008]); return even(out); },
  tick(of, turn) { const m = MATERIALS[of], r = noise(307 + turn * 41), out = blank(.07), f = m.body * 3.4 * other(turn); for (const [ratio, loud] of spots(m.parts, r)) if (f * ratio < 5000) ringing(out, f * ratio, loud * .6, .035); knock(out, r, [.3, 2100, .004]); return even(out); },
};
export const COMMON = {
  swish(turn) { const r = noise(401 + turn * 43), out = blank(.36), top = 1900 * other(turn); rushing(out, r, t => 520 + top * Math.sin(Math.PI * Math.min(1, t / .33)) ** 1.4, t => Math.sin(Math.PI * Math.min(1, (t / .34) ** .55)) ** 1.5, .34, .8); return even(out, .003); },
  // Two low things that do not agree, sinking.
  bad(turn) { const r = noise(503 + turn * 47), out = blank(.75), sink = t => .74 + .26 * Math.exp(-t * 5), f = 440 * other(turn * 2); for (const [ratio, loud, last] of [[.25, .8, .5], [.5, .7, .55], [1, .8, .5], [1.06, .7, .46], [1.5, .4, .34], [2.03, .4, .3], [3.1, .16, .16]]) ringing(out, f * ratio, loud, last, sink); knock(out, r, [.8, 620, .03]); return even(out, .002); },
  gulp(turn) { const r = noise(601 + turn * 59), out = blank(.4), f = 330 * other(turn); for (const [k, loud] of [[1, .8], [2, .5], [3, .22]]) { ringing(out, f * k, loud * .7, .16, t => .75 + 1.15 * Math.min(1, t / .09)); ringing(out, f * k, loud, .24, t => .5 + 1.1 * Math.exp(-t * 16), Math.round(.095 * RATE)); } ringing(out, 80, .8, .3, null, Math.round(.1 * RATE)); knock(out, r, [.2, 900, .02]); return even(out, .003); },
  kick() { const out = blank(.24); ringing(out, 50, 1, .22, t => 1 + 1.8 * Math.exp(-t * 38)); ringing(out, 330, .12, .05); knock(out, noise(701), [.12, 900, .006]); return even(out, .001); },
  bass() { const out = blank(.95); for (const [k, loud] of [[1, 1], [2, .6], [3, .42], [4, .3], [5, .2], [6, .13], [8, .07]]) ringing(out, 65.4 * k, loud, .85 / k ** .35); return even(out, .006); },
  brush() { const out = blank(.12); rushing(out, noise(809), t => 2300 - 6000 * t, t => Math.exp(-t * 40), .12); return even(out, .002); },
  hat() { const out = blank(.05); rushing(out, noise(907), () => 7600, t => Math.exp(-t * 110), .05); return even(out, .001); },
};
// A small room: a few near walls, then a short dark tail. It has to be made at the phone's own rate.
export function chamber(side, rate = RATE, seconds = .5) {
  const n = Math.round(seconds * rate), out = new Float32Array(n), r = noise(61 + side); let low = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; low += (r() - low) * (.12 + .5 * Math.exp(-t * 9)); out[i] = low * Math.exp(-t * 11) * Math.min(1, t / .012) * .5; }
  for (const [at, g] of [[.0071, .42], [.0113, -.34], [.0179, .27], [.0261, -.19]]) out[Math.round((at + side * .0009) * rate)] += g; return out;
}
