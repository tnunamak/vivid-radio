// What this phone learns of somebody from their matches: best scores, counts of plays, how high they
// have climbed, how strong the next rival should be. It is told with later matches, and it decides
// what they are like. So all of it is there twice. What was done in private may change only what is
// seen in private, and a match reads and writes the set that its own stamp belongs to.
//
// Whoever is private sees the open set too, and of two numbers the greater, for they only grow. What
// they do is kept under "apart:". Whoever is not sees nothing of it, and finds it again when recording is off.
//
// A nearly full phone may have no room for a second name. Then both numbers share the first one, as
// hidden text, "open,private". Where that does not fit either, a number that only tells of the past gives
// up its open half, "private": nobody knows then what may be told, so nothing is, until an open match beats it.
//
// To see a number is not to tell it. A best score or a count is told only while "told" holds the same
// number for it, and only a match that may be told writes that, after the number itself is safe. So whatever else is in the open set is seen
// and not told: what a page of the version before wrote, which did not always know that recording was
// off, or what a run has won that waited while it was off. An open match that beats such a score is
// told again. A count is not, for nobody knows what is in it.
import { consentOf } from "./consent.mjs";
import { keep as phone } from "./keep.mjs";

export function shelfOf(keep) {
  const consent = consentOf(keep);
  function both(name) {
    const text = keep.hidden?.(name), apart = keep.get("apart:" + name) ?? undefined; if (text === undefined) return { open: keep.get(name) ?? undefined, apart };
    const half = text.split(",").map(Number), lost = half.length < 2, open = lost ? undefined : half[0]; return { open, apart: Math.max(half.at(-1), apart ?? 0), shared: true, lost };
  }
  const told = name => { const { open, lost } = both(name); return !lost && open === undefined ? 0 : open === keep.get("told")?.[name] ? open : undefined; };
  const take = write => write() || keep.yield?.() && write();
  const shelf = (stamp, silent = false) => ({
    get(name, other) {
      const { open, apart } = both(name); if (consent.good(stamp)) return open ?? other;
      return typeof apart === "number" && typeof open === "number" ? Math.max(apart, open) : apart ?? open ?? other;
    },
    // Says whether the phone took it.
    // past: it only tells of the past, so on a full phone the newer one is worth more than the open one.
    set(name, value, { past = false } = {}) {
      const { open, apart, shared, lost } = both(name);
      if (!consent.good(stamp)) return !!take(() => keep.set("apart:" + name, value) || typeof value === "number" && (!lost && open !== undefined && keep.hide?.(name, open + "," + value) || past && keep.hide?.(name, String(value))));
      if (lost && !(value > apart)) return false;
      const tells = past && !silent && (told(name) !== undefined || name.startsWith("best:") && value > (open ?? 0));
      const safe = take(() => !shared || keep.set("apart:" + name, apart) ? keep.set(name, value) : keep.hide(name, value + "," + apart));
      if (safe && tells) keep.set("told", { ...keep.get("told"), [name]: value });
      return !!safe;
    },
  });
  // The stamp of now, and what the records may say: undefined where nobody knows.
  return Object.assign(shelf, { stamp: () => consent.stamp(), told });
}

// The shelf for a game with a page of its own. The page around the game has it, since only that one knows
// of every switch.
export function shelfHere() { let around; try { around = parent !== self && parent.shelf; } catch { /* Somebody else's page. */ } return around || shelfOf(phone); }

// For a game with a page of its own: the level of the match that is about to begin. Call anew() for
// each match and look() right before the first touch or tick, for recording may have been switched
// since. Both say the level, and look() says undefined while it is still the same. reach() is for a
// match that has ended. falls: a level that also goes down, so the last one counts and not the highest.
export function ladder(name, { from = 1, most, falls = false }) {
  const shelf = shelfHere(), key = "level:" + name, whole = v => Math.max(from, Math.min(most, Math.trunc(v?.at ?? v) || from)); let stamp;
  const take = () => whole(shelf(stamp = shelf.stamp()).get(key, from));
  return { anew: take, look: () => shelf.stamp() === stamp ? undefined : take(), reach(level) { const mine = shelf(stamp), to = whole(level); if (falls) mine.set(key, { at: to }); else if (to > whole(mine.get(key, from))) mine.set(key, to); } };
}
