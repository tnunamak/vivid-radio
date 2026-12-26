// Looks at the game on the page and tells the recorder what is going on, in the words the lab's
// own desk uses. It never touches the game. `page` is what a game page offers as `playing`.
import { H } from "../kit/run.mjs";
import { GAMES, look } from "./games.mjs";

function openSession(id, page) {
  const { s, log } = page, { own, tune } = GAMES[id], mine = []; let at = 0;
  return { seed: s.seed, height: H, tune: tune(page), get s() { return look(s); }, get log() { if (!own) return log; for (; at < log.length; at++) { const row = own(log[at]); if (row) mine.push(row); } return mine; } };
}

export function createDesk({ keep, recorder }) {
  let held = null, waiting = null;
  const plays = id => keep.get("plays:" + id) ?? 0;
  const desk = {
    game: null, match: null, turn: null, screen: "title",
    do: name => name === "games" ? Object.keys(GAMES).map(id => ({ id, plays: plays(id) })) : null,
    // Somebody came to this game, perhaps out of the middle of another, which `page` still shows.
    open(id, page) { desk.look(page, 0); held = waiting = desk.match = null; desk.game = { id }; desk.screen = "title"; recorder?.see(desk, "open", { game: id }); },
    // Recording was turned off or on. A game that goes by itself was then already under way.
    turned() { if (waiting?.s.tick) waiting = null; },
    // Every picture. A match begins with the first touch, and a new state on the page is a new match.
    look(page, ms) {
      see(ms); if (!page?.s) return;
      if (page.s !== held) { held = page.s; waiting = openSession(desk.game.id, page); if (desk.match) { desk.match = null; if (desk.screen === "play") { desk.screen = "title"; recorder?.see(desk, "start"); } } }
      if (waiting?.log.length) { desk.match = waiting; waiting = null; desk.screen = "play"; keep.set("plays:" + desk.game.id, plays(desk.game.id) + 1); recorder?.see(desk, "start"); }
    },
  };
  // The end is seen before anything newer, or a finished match would be told as one walked away from.
  function see(ms) { recorder?.frame(desk, ms); if (desk.match?.s.over) desk.screen = "over"; }
  return desk;
}
