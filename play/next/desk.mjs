// Looks at the game on the page and tells the recorder what is going on, in the words the lab's
// own desk uses. It never touches the game. `page` is what a game page offers as `playing`.
import { consentOf } from "../kit/consent.mjs";
import { H } from "../kit/run.mjs";
import { shelfOf } from "../kit/shelf.mjs";
import { GAMES, look } from "./games.mjs";

function openSession(id, page) {
  const { s, log } = page, { own, tune } = GAMES[id], mine = []; let at = 0;
  return { seed: s.seed, height: GAMES[id].height ?? H, tune: tune(page), get s() { return look(s); }, get log() { if (!own) return log; for (; at < log.length; at++) { const row = own(log[at]); if (row) mine.push(row); } return mine; } };
}

// The desk is there before the recorder, which joins it when it has loaded.
export function createDesk({ keep, recorder = null, clock = () => performance.now() }) {
  const consent = consentOf(keep), shelf = shelfOf(keep);
  let early = [], untold = false, lessons = 0, taught = null, practice, held = null, waiting = null, begun = false, permit = null, opening = null, stamp = consent.stamp();
  const desk = {
    game: null, match: null, permit: null, turn: null, screen: "title",
    do: name => name === "games" ? Object.keys(GAMES).map(id => ({ id, told: { plays: shelf.told("plays:" + id) } })) : null,
    // Somebody came to this game, perhaps out of the middle of another, which `page` still shows.
    open(id, page, seen) { desk.look(page); held = waiting = desk.match = null; desk.game = { id }; desk.screen = "title"; tell("open", { game: id, ...(seen != null && { seen }) }); opening = (recorder || early) && consent.good(stamp) ? { at: clock(), stamp } : null; },
    // Somebody looks at the list of games, perhaps after the one that `page` still shows.
    home(page) { desk.look(page); held = waiting = desk.match = desk.game = null; desk.screen = "home"; opening = null; tell("home"); },
    // The page went out of sight or came back. A game that has not drawn yet was not waited for, so its time says nothing.
    unseen() { opening = null; },
    // The page stops the game for a while, or lets it go on.
    rest(on, page) { desk.look(page); opening = null; tell(on ? "pause" : "resume"); },
    // A game shows the way to another one, and somebody takes it.
    trail(name, id) { tell(name, { game: id }); },
    // Every picture, every touch and every switch. ms is how long since the picture before.
    // A match begins with the first touch, and a new state on the page is a new match.
    look(page, ms) {
      ends(ms); const before = stamp; stamp = consent.stamp(); if (!page || !desk.game) return;
      // How long somebody waited for the first picture of the game. It is only measured while recording is on, and only for a game that says when it has drawn.
      if (opening && page.ready) { const { at, stamp: of } = opening; opening = null; if (consent.good(of)) tell("drawn", { game: desk.game.id, ms: Math.round(clock() - at) }); }
      if (page.lesson !== taught) { taught = page.lesson; lessons = 0; practice = undefined; }
      while (lessons < (taught?.length ?? 0)) learns(taught[lessons++], before);
      if (!page.s) return; // Its match is still loading, and its first match may have begun: that has the stamp of now, not of the first picture.
      if (page.s !== held) {
        begin(before); ends(); // The one before may have been touched since anybody looked.
        held = page.s; waiting = openSession(desk.game.id, page); begun = false;
        if (desk.match) { desk.match = null; if (desk.screen === "play") { desk.screen = "title"; if (consent.good(desk.permit)) tell("start"); } }
      }
      // A switch may still change who the match will be against, up to the first touch.
      if (waiting) waiting.tune = GAMES[desk.game.id].tune(page); begin(before);
    },
    // Hears first what it missed while it was loading, as far as that may still be told.
    join(it) { const missed = early ?? []; early = null; untold = false; recorder = it; if (it) for (const { was, name, more } of missed) if (consent.good(was.stamp)) { it.see(was, name, more); it.frame(was); } },
    // The recorder may come or not, as at the start: until then nothing is told, and what is seen is kept for it.
    wait() { recorder = null; early = []; untold = false; },
    // What comes now is told to nobody, nor what was kept, and no later match gives it away by its count.
    part() { recorder = early = null; untold = true; },
  };
  // A match has the stamp of the last look at which nothing had happened in it. If recording was
  // switched since, that stamp is old, and nobody has to know which of the two came first.
  function begin(before) {
    if (!waiting) return; const { log, s } = waiting;
    if (!begun) { permit = before; begun = log.length > 0 || s.tick > 0; } // Puff goes by itself.
    if (!log.length) return;
    desk.match = waiting; desk.permit = permit; waiting = null; desk.screen = "play"; const count = "plays:" + desk.game.id, learnt = shelf(permit, untold); learnt.set(count, learnt.get(count, 0) + 1, { past: true }); if (consent.good(permit)) tell("start");
  }
  // What the first match, which is not recorded, has shown. It has the stamp from when it began, as a match has, so
  // one that began in private is never told of, however the switch is moved. What a later match shows is told
  // like that match, and one that nobody has touched yet like the time since the last look.
  function learns(row, before) {
    if (row.what === "begin") practice = before;
    if (consent.good(practice !== undefined ? practice : begun ? permit : before)) tell("lesson", row);
    if (row.what === "skip" || row.what === "done") practice = undefined;
  }
  // The end is seen before anything newer, or a finished match would be told as one walked away from.
  function ends(ms) { recorder?.frame(desk, ms); if (desk.match?.s.over) desk.screen = "over"; }
  function tell(name, more) { if (recorder) recorder.see(desk, name, more); else early?.push({ was: { ...desk, stamp: consent.stamp() }, name, more }); }
  return desk;
}
