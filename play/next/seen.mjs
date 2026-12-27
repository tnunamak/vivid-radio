// Which game somebody meets next where only one is shown at a time, as in an opening in the sea of the radio. What is
// new here comes first, or the race of today, as on the games page. Then the others take turns, also from one visit to
// the next. It only reads what this phone has kept. Which game came last is kept by whoever shows them.
// heads: the pages that name all the files of this game at their start (named.mjs), for whoever wants to fetch them ahead.
import { keep } from "../kit/keep.mjs";
import { shelfOf } from "../kit/shelf.mjs";
import { consentOf } from "../kit/consent.mjs";
import { GAMES, SHOWN } from "./games.mjs";
import { standing } from "./standing.mjs";

// last: the game that was shown last, or null. first: is this the first one of the visit?
export function choose(all, last, first) {
  const at = all.findIndex(q => q.id === last), fresh = first && all.find(q => q.fresh); // An unknown one begins with the first.
  return fresh && fresh.id !== last ? fresh : all[(at + 1) % all.length];
}
export function next(last, first) {
  const { id, race } = choose(standing(shelfOf(keep)(consentOf(keep).stamp()), SHOWN), last, first);
  return { id, name: GAMES[id].name, picture: "/play/art/" + id + ".webp", page: "/play/?game=" + id + (race ? "&today" : ""), heads: ["/play/", "/play/next/" + GAMES[id].folder + "/index.html"] };
}
