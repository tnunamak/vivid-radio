// What will happen in a copy of a match, under its own rules, found bit by bit so that no picture takes long.
//
//   copy(shown, turn)  a fresh copy. Two are played: a scout, and one that stays `lead` ticks behind it to be shown (shown is true for that one).
//   step(it)           plays one tick of a copy.
//   happens(it)        yes: this is the moment.
//
// Every call plays for `room` milliseconds, so a phone that shows few pictures a second plays more in each of them.
// few: how many ticks are one piece. One is always played, so where nothing may be late the pieces have to be small.
// It gives undefined for as long as the moment was not found, then the copy as it
// was `lead` ticks before, and null when it does not come: not in `most` ticks, and not in any of `turns` copies.
export function foresee({ copy, step, happens, lead, most = 2400, turns = 1 }) {
  let turn = 0, ticks = 0, scout = null, shown = null, found;
  function play(few) {
    if (!scout) { scout = copy(false, turn); shown = copy(true, turn); return; }
    for (let i = 0; i < few; i++) {
      step(scout); if (++ticks > lead) step(shown); if (happens(scout)) return found = shown;
      if (ticks >= most) { scout = shown = null; ticks = 0; if (++turn >= turns) found = null; return; }
    }
  }
  return (room = 8, few = FEW) => { if (found === undefined) spend(room, () => { play(few); return found !== undefined; }); return found; };
}
// Does small pieces of a work until it is done (then work() says true) or the time is spent. One piece is always done.
const FEW = 8;
export function spend(room, work) { for (const end = performance.now() + room; !work();) if (performance.now() >= end) return false; return true; }
// How much of a picture that took so many milliseconds may go to such a work.
export const share = ms => Math.min(30, Math.max(5, ms * .3));
