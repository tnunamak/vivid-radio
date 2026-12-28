// May this leave the phone? Asked of the moment a thing was made, never only of now.
//
// The phone has a number, forgotten whenever recording is turned off and drawn anew when it is
// turned on. That number is the stamp of its time. Whatever can be sent keeps the stamp of the
// moment it began: a match, a rating, a choice, a visit. It may go only while the phone still has
// that number, so one switch closes everything before it, on every page and in later visits.
// The page of the version before does the same to the number, so its switch counts here too.
//
// Whatever is unclear is private: no stamp, a phone that cannot be read, a word nobody knows.
const known = new WeakMap(), NUMBER = /^[0-9a-f]{16}$/, hex = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("");

// Everybody on one page who asks about the phone gets the same answer. keep remembers small
// answers for it. look, if keep has it, is get that throws when the phone cannot be read.
export function consentOf(keep) {
  if (!known.has(keep)) known.set(keep, open(keep));
  return known.get(keep);
}
// What a page says of it. Worked out anew at each look, for the phone may have changed since the last.
// personal: what is heard here was made for this listener, so a play to it could point to them (own, below).
export const words = ({ on, kept, own, since }, personal = false) => on && personal && !own ? ["Your plays are not recorded here.", "Record them"] : [on ? "Plays are recorded without names, to make the games better." : (since ? "From now on, no plays are recorded." : "Plays are not being recorded.") + (kept ? "" : " The phone could not save your choice, so look again when you next open this page."), on ? "Turn off" : "Turn on"];
function open(keep) {
  // closed holds the numbers this page has seen end. They stay closed when the phone could not
  // write that down. mine is a number the phone did not take: it holds until the phone changes.
  const closed = new Set(), read = name => (keep.look ?? keep.get).call(keep, name) ?? null; let last = null, mine = null, sure = true, yes = null;
  function phone() {
    try {
      const quiet = read("quiet"), number = read("phone"), may = quiet === null || quiet === false;
      return { says: JSON.stringify([quiet, number]), may, ever: quiet !== null, stamp: may && typeof number === "string" && NUMBER.test(number) ? number : null };
    } catch { return { says: "", may: false, ever: true, stamp: null }; }
  }
  // The stamp for something made now, or null while recording is off.
  function now() {
    const { says, stamp } = phone(); if (mine?.says !== says) mine = null;
    const found = mine?.stamp ?? (closed.has(stamp) ? null : stamp); if (last && last !== found) closed.add(last);
    return last = found;
  }
  const draw = () => { const number = hex(); keep.set("phone", number); return number; }, hold = number => { const { says, stamp } = phone(); if (stamp !== number) mine = { says, stamp: number }; };
  { const { may, stamp } = phone(); if (may && !stamp) hold(draw()); }
  return {
    get on() { return now() !== null; }, stamp: now,
    // Did somebody say that plays may be recorded on their own station too? That yes is written down as the number
    // of its time, so it ends with that number: whoever turns recording off has taken it back, on every page.
    get own() { const stamp = now(); try { return stamp !== null && (yes === stamp || read("own") === stamp); } catch { return false; } },
    allow() { const stamp = now(); if (stamp !== null) keep.set("own", yes = stamp); },
    good: stamp => typeof stamp === "string" && stamp === now(),
    // Was it turned off since this page was opened?
    get since() { now(); return closed.size > 0; },
    // Was it ever off? Then a best score or a count of plays may tell of that time.
    get ever() { return closed.size > 0 || phone().ever; },
    // Will "off" still be so when this page is loaded again? Not if the phone did not write it down, and
    // nobody knows if it could not be read when somebody chose it.
    get kept() { const { says, may } = phone(); return says ? !may : sure; },
    turn(on) {
      if (on === (now() !== null)) { if (!on && !phone().says) sure = false; return; } mine = null; // Off already, for it cannot be read. That may not last.
      // Both ways round, no other page finds the answer "on" beside the number of before.
      if (on) { const number = draw(); keep.set("quiet", false); hold(number); return; }
      keep.set("quiet", true); keep.set("phone", null); if (phone().may) keep.set("quiet", true); // Without the number a full phone has room for the word.
      for (const name of ["visits", "said", "unsent", "own", "river-belief"]) keep.set(name, null);
      if (last) closed.add(last); const { says, may, stamp } = phone(); if (stamp) closed.add(stamp); sure = !!says && !may;
    },
  };
}
