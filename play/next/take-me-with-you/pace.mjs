// Trade the finest flecks and distant reflections for a steady hand. Sample
// only while the page is playing. Nothing about the match depends on this.
const detail = [
  { ratio: 1.5, spray: 1, reflection: true, far: true },
  { ratio: 1.25, spray: .72, reflection: true, far: true },
  { ratio: 1, spray: .47, reflection: false, far: true },
  { ratio: .84, spray: .3, reflection: false, far: false },
];

export function elapsed(ticks) {
  const hundredths = Math.round(ticks * 100 / 120);
  const digits = n => String(n).padStart(2, "0");
  return Math.floor(hundredths / 6000) + ":" + digits(Math.floor(hundredths / 100) % 60) + "." + digits(hundredths % 100);
}

export function pace() {
  let tier = 0, count = 0, elapsed = 0, long = 0, cooling = 0;
  function pause() { count = elapsed = long = cooling = 0; }
  function frame(ms) {
    if (tier === detail.length - 1 || ms <= 0) return false;
    if (ms > 250) { pause(); return false; }
    if (cooling > 0) { cooling -= ms; return false; }
    count++;
    elapsed += ms;
    if (ms > 18.75) long++;
    // Step in quickly under real strain. One skipped frame after a resize
    // or while sound starts should never cost a whole level of detail.
    if (count < 30 && (count < 9 || long < 7)) return false;
    const slow = long >= count * .2 && elapsed > count * 18.5;
    pause();
    if (!slow) return false;
    tier++; cooling = 350;
    return true;
  }
  function size(w, h, dpr) {
    const ratio = Math.min(dpr || 1, detail[tier].ratio, Math.sqrt(920000 / (w * h)));
    return [Math.round(w * ratio), Math.round(h * ratio)];
  }
  return { frame, pause, size, get tier() { return tier; }, get detail() { return detail[tier]; } };
}
