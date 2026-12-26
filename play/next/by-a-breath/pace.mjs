// Missed pictures matter more than an isolated hitch. Reduce the number
// of pixels and small swimmers before a struggling phone gets far behind.
// Nothing here changes the water or the timing of a stroke.
const scales = [1, .86, .70, .57];
const shoals = [1, .78, .55, .38];
export function pace() {
  let level = 0, late = 0, severe = 0, seen = 0;
  const clear = () => { late = severe = seen = 0; };
  function measure(seconds) {
    if (level === scales.length - 1 || seconds <= 0) return false;
    if (seconds >= .023) late++;
    if (seconds >= .043) severe++;
    seen++;
    if (late >= 9 || severe >= 4) {
      level++;
      clear();
      return true;
    }
    if (seen === 54) clear();
    return false;
  }
  function density(w, h, ratio) {
    const cap = Math.min(1.5, Math.sqrt(900000 / Math.max(1, w * h)));
    return Math.min(ratio || 1, cap) * scales[level];
  }
  return { measure, density, clear, get detail() { return shoals[level]; } };
}
