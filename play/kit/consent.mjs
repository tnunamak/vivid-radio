// May this leave the phone? Asked of the moment a thing was made, never only of now.
//
// Each time recording is turned off or on, the phone takes a new stamp. Whatever can be sent
// keeps the stamp of the moment it began: a match, a rating, a choice, a visit. Nothing made
// while recording is off gets one. A thing may go only while its stamp is still the phone's, so
// one switch closes everything before it, on every page and in every later visit, for good.
const known = new WeakMap(), hex = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, "0")).join("");

// Everybody who asks about one phone gets the same answer. keep remembers small answers for it.
export function consentOf(keep) {
  if (!known.has(keep)) known.set(keep, open(keep));
  return known.get(keep);
}
function open(keep) {
  // Only for a phone that keeps nothing: what was chosen here holds as long as the page lives.
  let shut = false, extra = "";
  const stamp = () => (keep.get("era") ?? "") + extra;
  // A phone that was told to be quiet before there were stamps. What it holds may be from then.
  if (keep.get("era") === undefined && (keep.get("quiet") === true || keep.get("hushed"))) keep.set("era", hex());
  const consent = {
    get on() { return !shut && keep.get("quiet") !== true; },
    // Was it ever off? Then a best score or a count of plays may tell of that time.
    get ever() { return stamp() !== ""; },
    // The stamp for something made now, or null, which is never good.
    stamp: () => consent.on ? stamp() : null,
    // What was stored without a stamp is from a phone that had never been switched.
    good: (mark = "") => consent.on && mark === stamp(),
    turn(on) {
      if (on === consent.on) return; const mark = hex();
      // The stamp goes first, so that no other page ever sees the new answer with the old stamp.
      keep.set("era", mark); if (keep.get("era") !== mark) extra = mark;
      keep.set("quiet", !on); shut = !on && keep.get("quiet") !== true;
      if (!on) for (const name of ["phone", "visits", "unsent"]) keep.set(name, null);
    },
  };
  return consent;
}
