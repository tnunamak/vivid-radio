// Only spending changes. The ribbon, catch radius and 120 Hz clock
// stay in the same coordinates at every resolution.
const SCALE = [1, .83, .7, .58];
export function budget(width, height, dpr, level) {
  const native = Math.min(dpr || 1, 1.5, Math.sqrt(1050000 / (width * height)));
  const ratio = native * SCALE[level];
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
}

// Long runs of slow frames need a fast response. Give scattered misses
// a longer window. Never raise the cost again in the middle of a match.
export function meter() {
  let level = 0, previous, total = 0, late = 0, streak = 0, settle = 0;
  function pause() {
    previous = null;
    total = late = streak = 0;
  }
  return {
    get level() { return level; },
    pause,
    sample(now) {
      const dt = previous == null ? 0 : now - previous;
      previous = now;
      // Nearly a second is another app or a sleeping tab. Anything shorter is this phone drawing, and
      // the slower it is the sooner it needs help.
      if (level === SCALE.length - 1 || dt <= 0 || dt > 900) return false;
      if (settle) { settle = Math.max(0, settle - Math.ceil(dt / 60)); return false; }
      total++;
      if (dt > 22) { late++; streak++; }
      else streak = 0;
      if (streak >= 5 || (total >= 36 && late >= 4)) {
        level++;
        settle = 15;
        pause();
        return true;
      }
      if (total >= 36) total = late = 0;
      return false;
    },
  };
}
