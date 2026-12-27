// What will happen in a copy of a match, under its own rules, found bit by bit so that no picture takes long.
//
//   copy(shown, turn)  a fresh copy. Two are played: a scout, and one that stays `lead` ticks behind it to be shown (shown is true for that one).
//   step(it)           plays one tick of a copy.
//   happens(it)        yes: this is the moment.
//
// Every call plays `part` ticks. It gives undefined for as long as the moment was not found, then the copy as it
// was `lead` ticks before, and null when it does not come: not in `most` ticks, and not in any of `turns` copies.
export function foresee({ copy, step, happens, lead, part = 30, most = 2400, turns = 1 }) {
  let turn = 0, ticks = 0, scout = null, shown = null, found;
  return () => {
    if (found !== undefined) return found; scout ??= copy(false, turn); shown ??= copy(true, turn);
    for (let i = 0; i < part; i++) {
      step(scout); if (++ticks > lead) step(shown); if (happens(scout)) return found = shown;
      if (ticks >= most) { scout = shown = null; ticks = 0; if (++turn >= turns) found = null; return found; }
    }
  };
}
