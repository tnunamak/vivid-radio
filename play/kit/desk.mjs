// The lab itself, without a page: which games there are, which one is open, how it is going
// and what was said about it. The phone, the command line and an agent all give it the same
// commands and read the same answers. Anything that only the page could do is a mistake.
import { mark, openSession, replay } from "./session.mjs";

export const COMMANDS = {
  games: "List every game with your best and how it felt.",
  open: "Open a game. { game }",
  start: "Start or restart it. { seed?, tune?, level? }",
  carry: "Carry on with the run you put down.",
  touch: "Move the finger. { type: down | move | up | cancel, x, y }",
  pause: "Hold the match.", resume: "Carry on.",
  rate: "Say how it felt. { feel: hooked | fine | no }",
  prefer: "Say which of the last two games you would play again now. { game }",
  mute: "Turn sound on or off.", next: "Open the next game.", home: "Go back to the list.",
  look: "See the match as it stands.",
};
export const FEELINGS = ["hooked", "fine", "no"];

export function createDesk(games, { keep = new Map(), tell = () => {}, begin = (game, options) => options.from ? replay(game, options.from) : openSession(game, options), chance = Math.random } = {}) {
  const byId = Object.fromEntries(games.map(game => [game.id, game]));
  const recall = (name, other) => keep.get(name) ?? other;
  const desk = { screen: "home", game: null, match: null, last: null, muted: recall("muted", false) };
  const need = screens => { if (!screens.includes(desk.screen)) throw new Error("Not now: the lab is showing " + desk.screen + "."); };
  const session = () => desk.match?.session ?? desk.match;
  const card = game => ({ id: game.id, name: game.name, how: game.how, tip: game.tip, kin: game.kin, best: recall("best:" + game.id, 0), feel: recall("feel:" + game.id, null), plays: recall("plays:" + game.id, 0), ...(game.ladder && { level: recall("level:" + game.id, 0), ladder: game.ladder, waiting: !!recall("run:" + game.id, null) }) });
  // A long run is written down whenever it is put down, so closing the page does not lose it.
  // The finger that was on the glass will not be there when it is picked up.
  const putDown = () => { const q = session(); if (!q || q.s.over) return; q.send("cancel"); if (desk.game.ladder && q.s.woke) keep.set("run:" + desk.game.id, q.record()); };
  // Walking away is worth as much as a score to whoever is trying to make the game better.
  const dropped = record => { if (record) tell("play", { ...record, quit: true, log: null }); };
  const unfinished = () => { const q = session(); return q?.s.woke && !q.s.over ? q.record() : null; };
  // However somebody leaves, a long run waits for them and a short one is over.
  const leave = () => { if (desk.game?.ladder) putDown(); else dropped(unfinished()); };
  const forget = () => { if (desk.game.ladder) keep.set("run:" + desk.game.id, null); };

  // The two games to choose between, once two have been played that were never put together.
  // Not kept, because an answer about "right now" means nothing days later.
  let recent = [];
  const pair = () => { const two = recent; return two.length === 2 && !recall("asked", []).includes(two.slice().sort().join(" ")) ? two : null; };

  const does = {
    games: () => games.map(card),
    open({ game }) { if (!Object.hasOwn(byId, game)) throw new Error("No game called " + game + "."); leave(); desk.game = byId[game]; desk.match = null; desk.last = null; desk.screen = "title"; return card(desk.game); },
    start({ seed = 1 + Math.floor(chance() * 2 ** 30), tune, level = desk.last?.climbed ? desk.last.level + 1 : session()?.level ?? recall("level:" + desk.game?.id, 0) } = {}) {
      need(["title", "play", "pause", "over"]);
      if (level > recall("level:" + desk.game.id, 0)) throw new Error("Finish the level before it first.");
      dropped(unfinished() ?? (desk.screen === "title" && desk.game.ladder ? recall("run:" + desk.game.id, null) : null));
      desk.match = begin(desk.game, { seed, tune, level: desk.game.ladder ? level : 0 }); forget(); desk.last = null; desk.screen = "play";
      keep.set("plays:" + desk.game.id, recall("plays:" + desk.game.id, 0) + 1);
      return does.look();
    },
    // The same finger is played back at once. If the rules have changed since, the run is gone.
    carry() {
      need(["title"]); const from = recall("run:" + desk.game.id, null); if (!from) throw new Error("There is no run to carry on.");
      let match = null; try { match = begin(desk.game, { ...from, from }); if (mark((match.session ?? match).s) !== from.mark) match = null; } catch { /* Rules that cannot play it have changed. */ }
      if (!match) { forget(); throw new Error("That run was played by older rules."); }
      desk.match = match; desk.last = null; desk.screen = "play"; return does.look();
    },
    touch({ type, x, y }) { need(["play"]); session().send(type, x, y); },
    pause() { need(["play"]); putDown(); desk.screen = "pause"; },
    resume() { need(["pause"]); desk.screen = "play"; },
    rate({ feel }) {
      if (!desk.game || !FEELINGS.includes(feel)) throw new Error("Say " + FEELINGS.join(", ") + ".");
      keep.set("feel:" + desk.game.id, feel); tell("feel", { game: desk.game.id, feel, score: desk.last?.score, plays: recall("plays:" + desk.game.id, 0) });
      return card(desk.game);
    },
    // Choosing between two is easier and truer than giving either a mark.
    prefer({ game }) {
      const two = pair(); if (!two?.includes(game)) throw new Error("Choose one of the two you played last.");
      keep.set("asked", [...recall("asked", []).slice(-99), two.slice().sort().join(" ")]); recent = [];
      tell("feel", { game, feel: "again", over: two.find(id => id !== game) });
    },
    mute() { desk.muted = !desk.muted; keep.set("muted", desk.muted); return { muted: desk.muted }; },
    next() { const i = games.indexOf(desk.game); return does.open({ game: games[(i + 1) % games.length].id }); },
    home() { leave(); desk.screen = "home"; desk.game = desk.match = null; },
    look: () => ({ screen: desk.screen, game: desk.game?.id ?? null, ...(pair() && { pair: pair() }), ...(session() ? { match: view(session()) } : {}), ...(desk.last ? { last: { score: desk.last.score, best: desk.last.best, beat: desk.last.beat, why: desk.last.why, won: desk.last.won } } : {}) }),
  };
  desk.do = (name, more = {}) => { if (!Object.hasOwn(does, name)) throw new Error("Use one of: " + Object.keys(does).join(", ") + "."); return does[name](more); };
  // Called as time passes. A finished match is scored once, wherever it was played.
  desk.settle = () => {
    if (desk.screen !== "play" || !session().s.over) return false;
    const id = desk.game.id, record = session().record(), beat = recall("best:" + id, 0), best = Math.max(beat, record.score);
    if (best > beat) keep.set("best:" + id, best); forget();
    recent = [...recent.filter(q => q !== id), id].slice(-2);
    const climbed = record.won && record.level === recall("level:" + id, 0) && record.level < desk.game.ladder.length; if (climbed) keep.set("level:" + id, record.level + 1);
    desk.last = { ...record, beat, best, climbed: !!climbed }; desk.screen = "over";
    tell("play", { ...record, log: record.log.length < 40000 ? record.log : null });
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
