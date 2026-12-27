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
    // Everything somebody may see under this name, their private one first.
    all(name) { const { open, apart } = both(name); return (consent.good(stamp) ? [open] : [apart, open]).filter(it => it !== undefined); },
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
  // What the phone has of a name, and of the switch: null when it cannot be read.
  const there = name => { try { const at = it => (keep.look ?? keep.get).call(keep, it) ?? null, quiet = at("quiet"), phone = at("phone"); return { any: (quiet ?? phone) !== null, quiet, phone, own: Object.values(both(name)).some(it => it !== undefined) }; } catch { return null; } };
  // The stamp of now, and what the records may say: undefined where nobody knows.
  // asks: the page around lets each game say itself what its match began with (next/games.mjs).
  return Object.assign(shelf, { stamp: () => consent.stamp(), told, there, asks: true });
}

// The shelf for a game with a page of its own. The page around the game has it, since only that one knows
// of every switch.
export function shelfHere() { let around; try { around = parent !== self && parent.shelf; } catch { /* Somebody else's page. */ } return around || shelfOf(phone); }

// Whether a match with new rules is written down as what it is. A page around that was opened before a release goes on
// naming the matches as in its own time, and a game that is newer has to play so there. Without a page around nothing is written down.
export const asked = () => { try { return !parent.shelf || parent.shelf.asks === true; } catch { return true; } };

// What the phone refused is held until the page is closed, for the stamp it was won with. If somebody
// erases what this phone has kept, it goes too, also when another page has written since: the answer to
// the switch never goes by itself, and without one the number never changes. Whoever looks and finds
// something held tries to write it again, so it is only held while there is no room. The page around may
// be older than this one, and then it does not know about any of that.
export function holder(shelf, key) {
  let value, at, was = null; const gone = now => was.own && !now.own || was.any && !now.any || now.quiet === null && ((was.quiet ?? null) !== null || (was.phone ?? null) !== null && was.phone !== now.phone);
  const look = () => { const now = shelf?.there?.(key) ?? null; if (value !== undefined && now && was && gone(now)) value = undefined; was = now ?? was; };
  globalThis.addEventListener?.("storage", look); // Another page wrote or erased something.
  return {
    get(stamp) { look(); return at === stamp ? value : undefined; },
    // write: false only holds it.
    set(stamp, it, write = true) { value = write && shelf?.(stamp).set(key, it) ? undefined : it; at = stamp; was = shelf?.there?.(key) ?? null; },
  };
}

// For a game with a page of its own: the level of the match that is about to begin. Call anew() for
// each match and look() right before the first touch or tick, for recording may have been switched
// since. Both say the level, and look() says undefined unless it was switched. If it was, everything that the phone gave for this
// match has to be read again, also when the level is the same: how the last private match ended may lie in another number. reach() is for a
// match that has ended. falls: a level that also goes down, so the last one counts and not the highest.
export function ladder(name, { from = 1, most, falls = false }) {
  const shelf = shelfHere(), key = "level:" + name, hold = holder(shelf, key), whole = v => Math.max(from, Math.min(most, Math.trunc(v?.at ?? v) || from)); let stamp;
  const now = () => { const mine = hold.get(stamp), kept = whole(shelf(stamp).get(key, from)); if (mine === undefined) return kept; const at = falls ? whole(mine) : Math.max(whole(mine), kept); hold.set(stamp, falls ? { at } : at); return at; };
  const take = () => { stamp = shelf.stamp(); return now(); };
  return { anew: take, look: () => shelf.stamp() === stamp ? undefined : take(), reach(level) { const to = whole(level); if (falls) hold.set(stamp, { at: to }); else if (to > now()) hold.set(stamp, to); } };
}
