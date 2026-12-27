// For the tests of the page: a race is won by bringing the last gold home. No
// page loads this.
import { goal, shoal } from "./shoal.mjs";

// Now who has all but one, and lies at home with the last in the mouth as soon
// as that fish is in the water. more: what the others have.
export function win(page, who, more = {}, frames = 900) {
  const { s } = page.playing, f = s.players[who];
  // No race ends as it begins.
  for (let i = 0; i < 60 && s.tick < 2; i++) page.frame();
  Object.assign(s.score, more); s.score[who] = goal(s) - 1;
  for (let i = 0; i < frames && !s.over; i++) {
    s.held = [{ who, tick: s.tick, n: shoal(s).n, robbed: true }];
    if (f.wet) f.a = s.home.at[who];
    page.frame();
  }
  return s;
}
