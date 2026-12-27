// What somebody has won over many matches, in small pieces. A game takes the ones it has a use for: one
// that only keeps a best result needs saved() and nothing else. The pieces do not know of each other. Apart from
// saved() they are plain functions of plain data, so a game puts them together as it likes.
import { shelfHere } from "./shelf.mjs";

export const whole = (v, a, b, other) => Number.isInteger(v) && v >= a && v <= b ? v : other;

// One thing a game remembers between visits. It lies on the phone's shelf (shelf.mjs), so what is won in private
// is only seen in private. read(it, ...more) turns whatever lies there into something the game can use:
// nothing, a damaged one or one of an older version, which says so in it.v. name: null keeps nothing.
// both(mine, theirs) puts two of them together so that nothing won is lost. It is needed when the phone
// did not take the last one, for another page of the game may have written since. Without it mine counts.
export function saved(name, version, read, both = mine => mine) {
  const shelf = name === null ? null : shelfHere(), key = "progress:" + name; let stamp, held = null, heldAt, later = false;
  const it = {
    // Called for each match, since recording may have been switched after the last one.
    load(...more) { stamp = shelf?.stamp(); return it.latest(...more); },
    // What there is now, for the match that was loaded. Another page may have won something meanwhile, so a
    // game asks again right before it adds to it and saves.
    latest(...more) {
      const found = shelf?.(stamp).get(key), kept = found && typeof found === "object" ? found : null; later = kept?.v > version;
      // held is what the phone did not take. It is there until the page is closed.
      const mine = held && heldAt === stamp ? read(held, ...more) : null, theirs = kept && !(mine && later) ? read(kept, ...more) : null;
      return mine && theirs ? both(mine, theirs) : mine ?? theirs ?? read({}, ...more);
    },
    // What a later version has written is read as far as it goes, and never written over.
    save(now) { held = { ...now, v: version }; heldAt = stamp; if (!later && shelf?.(stamp).set(key, held)) held = null; return now; },
  };
  return it;
}

// Wishes about how somebody plays: [{ id, name, from, done(match) }]. from is the lowest level it can happen
// on, and nobody wins it below that. A few are open at a time, those of this level first, and only an open one can be won.
export const feats = (all, few = 3) => ({
  read: ids => all.map(f => f.id).filter(id => Array.isArray(ids) && ids.includes(id)),
  open(won, level) { const left = all.filter(f => !won.includes(f.id)); return [...left.filter(f => f.from <= level), ...left.filter(f => f.from > level)].slice(0, few); },
  won(won, level, match) { return this.open(won, level).filter(f => f.from <= level && f.done(match)).map(f => f.id); },
});

// Rivals beaten one after the other, count of them to a season. A win takes the next one, if they were in the match.
export const season = count => ({
  read: (it, beaten = 0) => ({ season: whole(it?.season, 1, 9999, 1), beaten: whole(it?.beaten, 0, count - 1, whole(beaten, 0, count - 1, 0)) }),
  after({ season, beaten }, field) { return beaten >= field ? { season, beaten } : beaten + 1 === count ? { season: season + 1, beaten: 0 } : { season, beaten: beaten + 1 }; },
});

// What can be worn: { coat: progress => how many are open, ... }. Only ever paint: no rule of a match may read it.
export const looks = open => {
  const kinds = Object.keys(open);
  return {
    read: (it, c) => Object.fromEntries(kinds.map(k => [k, whole(it?.[k], 0, open[k](c) - 1, 0)])),
    gained: (was, now) => kinds.filter(k => open[k](now) > open[k](was)),
    newest: (look, now, gained) => ({ ...look, ...Object.fromEntries(gained.map(k => [k, open[k](now) - 1])) }),
    count: c => kinds.reduce((n, k) => n * open[k](c), 1),
    // Every look that is open, one after the other, and back to the first.
    next(look, c) { const to = { ...look }; for (const k of kinds) { to[k] = (to[k] + 1) % open[k](c); if (to[k]) break; } return to; },
  };
};
