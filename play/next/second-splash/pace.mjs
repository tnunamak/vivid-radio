// Stay within a phone's frame budget. One unusually long frame can
// be a resize or a notification. Drop detail only if misses persist.
const levels = [
  { density: 1.5, distant: .76, spray: 1 },
  { density: 1.25, distant: .68, spray: .75 },
  { density: 1, distant: .59, spray: .5 },
  { density: .84, distant: .53, spray: .35 },
];

export function pace() {
  let tier = 0, frames = 0, misses = 0, total = 0, late = 0;
  return {
    get detail() { return levels[tier]; },
    read: () => ({ tier, frames: total, late }),
    measure(ms) {
      if (!(ms > 0 && ms < 500)) return false;
      total++;
      if (ms > 22) { late++; misses++; }
      if (++frames < 24) return false;
      const step = misses >= 5 && tier < levels.length - 1;
      frames = misses = 0;
      if (step) tier++;
      return step;
    },
  };
}
