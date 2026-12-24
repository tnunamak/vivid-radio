// The lab itself, without a page: which games there are, which one is open, how it is going
// and what was said about it. The phone, the command line and an agent all give it the same
// commands and read the same answers. Anything that only the page could do is a mistake.
import { openSession } from "./session.mjs";

export const COMMANDS = {
  games: "List every game with your best and how it felt.",
  open: "Open a game. { game }",
  start: "Start or restart it. { seed?, tune? }",
  touch: "Move the finger. { type: down | move | up | cancel, x, y }",
  pause: "Hold the match.", resume: "Carry on.",
  rate: "Say how it felt. { feel: hooked | fine | no }",
  mute: "Turn sound on or off.", next: "Open the next game.", home: "Go back to the list.",
  look: "See the match as it stands.",
};
export const FEELINGS = ["hooked", "fine", "no"];

export function createDesk(games, { keep = new Map(), tell = () => {}, begin = (game, options) => openSession(game, options), chance = Math.random } = {}) {
  const byId = Object.fromEntries(games.map(game => [game.id, game]));
  const recall = (name, other) => keep.get(name) ?? other;
  const desk = { screen: "home", game: null, match: null, last: null, muted: recall("muted", false) };
  const need = screens => { if (!screens.includes(desk.screen)) throw new Error("Not now: the lab is showing " + desk.screen + "."); };
  const session = () => desk.match?.session ?? desk.match;
  const card = game => ({ id: game.id, name: game.name, how: game.how, tip: game.tip, kin: game.kin, best: recall("best:" + game.id, 0), feel: recall("feel:" + game.id, null), plays: recall("plays:" + game.id, 0) });

  const does = {
    games: () => games.map(card),
    open({ game }) { if (!Object.hasOwn(byId, game)) throw new Error("No game called " + game + "."); desk.game = byId[game]; desk.match = null; desk.last = null; desk.screen = "title"; return card(desk.game); },
    start({ seed = 1 + Math.floor(chance() * 2 ** 30), tune } = {}) {
      need(["title", "play", "pause", "over"]);
      desk.match = begin(desk.game, { seed, tune }); desk.last = null; desk.screen = "play";
      keep.set("plays:" + desk.game.id, recall("plays:" + desk.game.id, 0) + 1);
      return does.look();
    },
    touch({ type, x, y }) { need(["play"]); session().send(type, x, y); },
    pause() { need(["play"]); if (session().input.down) session().send("cancel"); desk.screen = "pause"; },
    resume() { need(["pause"]); desk.screen = "play"; },
    rate({ feel }) {
      if (!desk.game || !FEELINGS.includes(feel)) throw new Error("Say " + FEELINGS.join(", ") + ".");
      keep.set("feel:" + desk.game.id, feel); tell("feel", { game: desk.game.id, feel, score: desk.last?.score, plays: recall("plays:" + desk.game.id, 0) });
      return card(desk.game);
    },
    mute() { desk.muted = !desk.muted; keep.set("muted", desk.muted); return { muted: desk.muted }; },
    next() { const i = games.indexOf(desk.game); return does.open({ game: games[(i + 1) % games.length].id }); },
    home() { desk.screen = "home"; desk.game = desk.match = null; },
    look: () => ({ screen: desk.screen, game: desk.game?.id ?? null, ...(session() ? { match: view(session()) } : {}), ...(desk.last ? { last: { score: desk.last.score, best: desk.last.best, beat: desk.last.beat, why: desk.last.why } } : {}) }),
  };
  desk.do = (name, more = {}) => { if (!Object.hasOwn(does, name)) throw new Error("Use one of: " + Object.keys(does).join(", ") + "."); return does[name](more); };
  // Called as time passes. A finished match is scored once, wherever it was played.
  desk.settle = () => {
    if (desk.screen !== "play" || !session().s.over) return false;
    const id = desk.game.id, record = session().record(), beat = recall("best:" + id, 0), best = Math.max(beat, record.score);
    if (best > beat) keep.set("best:" + id, best);
    desk.last = { ...record, beat, best }; desk.screen = "over";
    tell("play", { ...record, log: record.log.length < 60000 ? record.log : null });
    return true;
  };
  return desk;
}

// A match in words and numbers. A game may name what a person cannot see from the picture.
export function view(session) {
  const { s, game } = session, unseen = new Set(["rand", "cam", "k", ...(game.unseen ?? [])]);
  const short = v => typeof v === "number" ? Math.round(v * 100) / 100 : ArrayBuffer.isView(v) ? Array.from(v, short) : Array.isArray(v) ? v.map(short) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([name]) => !unseen.has(name)).map(([name, value]) => [name, short(value)])) : v;
  return { finger: { down: session.input.down, x: session.input.x, y: session.input.y }, ...short(s) };
}
