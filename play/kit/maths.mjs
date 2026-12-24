// The rules' own Math. Browsers, Node and phones round sin, atan2, exp and friends differently
// in the last digit, and a few thousand ticks later that digit is a different match. These are
// built only from + - * / and sqrt, which every machine rounds alike. The method is fdlibm's.
const own = globalThis.Math, { round, floor, abs, sqrt } = own;
const wave = r => { const z = r * r; return r + r * z * (-1.66666666666666324348e-01 + z * (8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))))); };
const swing = r => { const z = r * r; return 1 - z / 2 + z * z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))); };
const turn = (x, quarter) => {
  const n = round(x * .6366197723675814), r = x - n * 1.57079632673412561417 - n * 6.07710050630396597660e-11 - n * 2.02226624871116645580e-21, q = ((n + quarter) % 4 + 4) % 4;
  return q === 0 ? wave(r) : q === 1 ? swing(r) : q === 2 ? -wave(r) : -swing(r);
};
const sin = x => turn(x, 0), cos = x => turn(x, 1), tan = x => sin(x) / cos(x);
function atan(x) {
  const a = abs(x); let base = 0, t = a;
  if (a > 2.4375) { base = own.PI / 2; t = -1 / a; } else if (a > 1.1875) { base = .982793723247329067985710611014666; t = (a - 1.5) / (1 + 1.5 * a); } else if (a > .6875) { base = own.PI / 4; t = (a - 1) / (a + 1); } else if (a > .4375) { base = .463647609000806116214256231461214; t = (2 * a - 1) / (2 + a); }
  const z = t * t, w = z * z;
  const s = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02 + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02))))) + w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02 + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
  const v = base + (t - t * s); return x < 0 ? -v : v;
}
function atan2(y, x) {
  if (x === 0) return y > 0 ? own.PI / 2 : y < 0 ? -own.PI / 2 : 0;
  const a = atan(y / x); return x > 0 ? a : y < 0 ? a - own.PI : a + own.PI;
}
const bits = new DataView(new ArrayBuffer(8)), two = k => { bits.setUint32(0, k + 1023 << 20); bits.setUint32(4, 0); return bits.getFloat64(0); };
function exp(x) {
  if (x !== x || x > 709) return x > 709 ? Infinity : NaN; if (x < -708) return 0;
  const k = floor(x * 1.44269504088896338700 + .5), hi = x - k * 6.93147180369123816490e-01, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r;
  const c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05 + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08))));
  return (1 - (lo - r * c / (2 - c) - hi)) * two(k);
}
function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN; if (x === Infinity) return x;
  let k = 0; if (x < 2.3e-308) { x *= 2 ** 54; k = -54; }
  bits.setFloat64(0, x); const high = bits.getUint32(0); k += (high >>> 20) - 1023; bits.setUint32(0, high & 0xfffff | 0x3ff00000);
  let m = bits.getFloat64(0); if (m > own.SQRT2) { m /= 2; k++; }
  const f = m - 1, s = f / (2 + f), z = s * s, half = f * f / 2;
  const R = z * (6.666666666666735130e-01 + z * (3.999999999940941908e-01 + z * (2.857142874366239149e-01 + z * (2.222219843214978396e-01 + z * (1.818357216161805012e-01 + z * (1.531383769920937332e-01 + z * 1.479819860511658591e-01))))));
  return k * 6.93147180369123816490e-01 - (half - (s * (half + R) + k * 1.90821492927058770002e-10) - f);
}
function pow(x, y) {
  if (y === floor(y) && abs(y) < 1024) { let v = 1, by = x; for (let n = abs(y); n; n = floor(n / 2)) { if (n % 2) v *= by; by *= by; } return y < 0 ? 1 / v : v; }
  return x === 0 ? y > 0 ? 0 : Infinity : exp(y * log(x));
}
const hypot = (x, y = 0, z = 0) => sqrt(x * x + y * y + z * z), cbrt = x => x < 0 ? -pow(-x, 1 / 3) : pow(x, 1 / 3);

// Only what is exact everywhere is passed through, so a missing name fails at once. There is
// no random: chance comes from the match, or it could not be played again.
const { PI, SQRT2, SQRT1_2, E, LN2, min, max, ceil, sign, trunc, imul, fround } = own;
export const Math = Object.freeze({ PI, SQRT2, SQRT1_2, E, LN2, min, max, ceil, sign, trunc, imul, fround, round, floor, abs, sqrt, sin, cos, tan, atan, atan2, exp, log, pow, hypot, cbrt });
