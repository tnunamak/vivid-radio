// The lab itself, without a page: which games there are, which one is open, how it is going
// and what was said about it. The phone, the command line and an agent all give it the same
// commands and read the same answers. Anything that only the page could do is a mistake.
import { consentOf } from "./consent.mjs";
import { shelfOf } from "./shelf.mjs";
import { mark, openSession, replay } from "./session.mjs";

export const COMMANDS = {
  games: "List every game with your best and how it felt.",
  open: "Open a game. { game } While choosing between versions: { side: first | second }",
  start: "Start or restart it. { seed?, tune?, level? }",
  carry: "Carry on with the run you put down.",
  touch: "Move the finger. { type: down | move | up | cancel, x, y }",
  pause: "Hold the match.", resume: "Carry on.",
  rate: "Say how it felt. { feel: hooked | fine | no }",
  prefer: "Say which of the last two games you would play again now. { game } Or which version: { side: first | second | neither }",
  choose: "Compare two versions of a game, without being told which is which. During a match: that was enough of this one.",
  mute: "Turn sound on or off.", next: "Open the next game.", home: "Go back to the list.",
  look: "See the match as it stands.",
};
export const FEELINGS = ["hooked", "fine", "no"], SIDES = ["first", "second"];

export function createDesk(games, { pairs = [], keep = new Map(), tell = () => {}, begin = (game, options) => options.from ? replay(game, options.from) : openSession(game, options), chance = Math.random } = {}) {
  const byId = Object.fromEntries(games.map(game => [game.id, game]));
  const recall = (name, other) => keep.get(name) ?? other, consent = consentOf(keep);
  // permit is the stamp of the match (consent.mjs), and asked is whether the last choice may be told.
  // seen is for a run that may not be told although nothing in it is known to be private: the stamp of
  // when it was carried on. While that is good, what somebody wins is theirs to see like any other.
  const desk = { screen: "home", game: null, match: null, permit: null, seen: null, asked: false, last: null, turn: null, muted: recall("muted", false) };
  const need = screens => { if (!screens.includes(desk.screen)) throw new Error("Not now: the lab is showing " + desk.screen + "."); };
  const session = () => desk.match?.session ?? desk.match;
  // A game whose scoring changed says so with edition: 2, then 3. Its best, level and run start
  // again under that number, so old scores never stand beside new ones. The old stay stored.
  const edition = game => game.edition ?? 1, scored = game => game.id + (edition(game) > 1 ? ":" + edition(game) : "");
  const shelf = shelfOf(keep), seen = () => shelf(consent.stamp());
  // A long run that was put down. The only way one is written or let go is putAway. A private one lies
  // under a name of its own, without a stamp, which makes it private for good, even on a phone that
  // later forgets that recording was off. Nothing is let go before the next is safely there. Where a
  // second does not fit it takes the place of the first, as hidden text, which a page of the version
  // before cannot read. Where that does not fit either the first stays, as it was before anything private.
  // A run under the open name is not known to hold anything private (seen). The version before wrote no
  // stamps, and a full phone may not have saved that recording was off, so a run without one is never sent.
  const putBy = name => {
    const text = keep.hidden?.("run:" + name); if (text !== undefined) return JSON.parse(text);
    const run = recall("run:" + name, null); return run ? { ...run, seen: true } : recall("apart:" + name, null);
  };
  const putAway = (name, record) => {
    if (record && !consent.good(record.stamp)) { const { stamp, ...run } = record, bare = consent.good(desk.seen) ? { ...run, seen: true } : run; const put = () => keep.set("apart:" + name, bare) ? keep.set("run:" + name, null) : keep.hide("run:" + name, JSON.stringify(bare)); if (!put() && keep.yield?.()) put(); return; }
    if ((keep.set("run:" + name, record) || keep.yield?.() && keep.set("run:" + name, record)) && recall("apart:" + name, null)) keep.set("apart:" + name, null);
  };
  // told is what the records may say of it. The rest is what may be seen here now.
  const card = game => { const at = scored(game), mine = seen(); return { id: game.id, name: game.name, how: game.how, tip: game.tip, kin: game.kin, best: mine.get("best:" + at, 0), feel: recall("feel:" + game.id, null), plays: mine.get("plays:" + game.id, 0), told: { best: shelf.told("best:" + at), plays: shelf.told("plays:" + game.id) }, ...(game.ladder && { level: mine.get("level:" + at, 0), ladder: game.ladder, waiting: !!putBy(at) }) }; };

  // Two versions of one game are first and second until somebody has chosen. Which is which is
  // settled by chance when the pair is first shown, and only the records ever name them.
  // desk.turn is the version being played. While there is one, everything is kept under its own
  // name, so the real game's best, run and level cannot be touched.
  const sheets = {};
  const sheet = pair => { if (!sheets[pair.id]) { const names = Object.keys(pair.rules); sheets[pair.id] = recall("choose:" + pair.id, null) ?? { first: names[chance() < .5 ? 0 : 1], played: [], answer: null }; note(pair); } return sheets[pair.id]; };
  const note = (pair, change) => keep.set("choose:" + pair.id, Object.assign(sheets[pair.id], change));
  const asking = () => pairs.find(pair => !sheet(pair).answer);
  const named = (pair, side) => { const { first } = sheet(pair); return side === "first" ? first : Object.keys(pair.rules).find(name => name !== first); };
  const own = () => desk.turn ? desk.turn.pair.id + ":" + named(desk.turn.pair, desk.turn.side) : desk.game?.id;
  const mine = () => desk.turn ? own() : desk.game && scored(desk.game);
  // What was tried in private stands apart for the same reason as a private run.
  const tried = pair => [...sheet(pair).played, ...(sheet(pair).apart ?? [])];
  const had = () => {
    const { pair, side } = desk.turn, { played, apart = [], stamps } = sheet(pair);
    if (!consent.good(desk.permit)) { if (!apart.includes(side)) note(pair, { played: played.filter(q => q !== side), apart: [...apart, side], stamps: { ...stamps, [side]: undefined } }); }
    else if (!tried(pair).includes(side)) note(pair, { played: [...played, side], stamps: { ...stamps, [side]: desk.permit } });
  };
  const choosing = () => {
    const pair = asking(), it = desk.turn && desk.game; if (!pair) return { left: 0 };
    return { left: pairs.filter(q => !sheet(q).answer).length, of: pairs.length, name: byId[pair.game].name, played: tried(pair), ...(it && { side: desk.turn.side, how: it.how, tip: it.tip, waiting: !!putBy(mine()) }) };
  };

  // A long run is written down whenever it is put down, so closing the page does not lose it.
  // Both versions of a pair wait alike, or the one that did not would give itself away.
  // The finger that was on the glass will not be there when it is picked up.
  const written = () => ({ ...session().record(), stamp: desk.permit });
  const waits = () => !!(desk.turn || desk.game?.ladder);
  const putDown = () => { const q = session(); if (!q || q.s.over) return; q.send("cancel"); if (waits() && q.s.woke) putAway(mine(), written()); };
  const report = ({ stamp, seen, ...record }) => { if (consent.good(stamp)) tell("play", { ...record, ...(desk.turn ? { version: named(desk.turn.pair, desk.turn.side) } : { edition: edition(desk.game) }), log: record.log?.length < 150000 ? record.log : null }); };
  // Walking away is worth as much as a score to whoever is trying to make the game better.
  // Its finger is kept too: a run somebody left is the one most worth watching.
  const dropped = (record, more) => { if (record) report({ ...record, quit: true, ...more }); };
  const unfinished = () => { const q = session(); return q?.s.woke && !q.s.over ? written() : null; };
  // However somebody leaves, a long run waits for them and a short one is over. A long one says
  // `down`, because the same seed may be reported again, further on, by whoever carries it on.
  // A match that ended as they left still counts.
  const leave = () => { desk.settle(); const left = unfinished(); if (waits()) putDown(); dropped(left && waits() ? written() : left, waits() && { down: true }); };
  const forget = () => { if (waits()) putAway(mine(), null); };
  const show = (game, turn) => { desk.game = game; desk.turn = turn; desk.match = null; desk.last = null; desk.screen = "title"; };

  // The two games to choose between, once two have been played that were never put together.
  // Not kept, because an answer about "right now" means nothing days later.
  let recent = [];
  const pair = () => { const two = recent.map(q => q.id); return two.length === 2 && !recall("asked", []).includes(two.slice().sort().join(" ")) ? two : null; };

  const does = {
    games: () => games.map(card),
    open({ game, side }) {
      if (side !== undefined) {
        const pair = asking(); if (!pair || desk.screen !== "choose" && !desk.turn) throw new Error("There are no two versions on show."); if (!SIDES.includes(side)) throw new Error("Say " + SIDES.join(" or ") + ".");
        leave(); show(pair.rules[named(pair, side)], { pair, side }); return choosing();
      }
      if (!Object.hasOwn(byId, game)) throw new Error("No game called " + game + "."); leave(); show(byId[game], null); return card(desk.game);
    },
    // Coming here out of a match means it was enough to judge by. Leaving any other way does not.
    choose() {
      const q = desk.turn && unfinished(); if (q) { had(); dropped(q); forget(); } else leave();
      desk.game = desk.match = desk.last = desk.turn = null; desk.screen = "choose"; return choosing();
    },
    // A game may choose how to play this time from how the last match went. It is written down with the match.
    start({ seed = 1 + Math.floor(chance() * 2 ** 30), tune = desk.game?.fit?.(seen().get("form:" + mine())), level } = {}) {
      need(["title", "play", "pause", "over"]);
      const top = seen().get("level:" + mine(), 0); level ??= Math.min(top, desk.last?.climbed ? desk.last.level + 1 : session()?.level ?? top); // The last one may have been private, and higher.
      if (level > top) throw new Error("Finish the level before it first.");
      dropped(unfinished() ?? (desk.screen === "title" && waits() ? putBy(mine()) : null));
      desk.match = begin(desk.game, { seed, tune, level: desk.game.ladder ? level : 0 }); desk.permit = consent.stamp(); desk.seen = null; forget(); desk.last = null; desk.screen = "play";
      const count = "plays:" + own(), learnt = shelf(desk.permit); learnt.set(count, learnt.get(count, 0) + 1, { past: true });
      return does.look();
    },
    // The same finger is played back at once. If the rules have changed since, the run is gone.
    carry() {
      need(["title"]); const kept = putBy(mine()); if (!kept) throw new Error("There is no run to carry on."); const { stamp = null, seen = false, ...from } = kept; desk.permit = stamp; desk.seen = seen ? consent.stamp() : null;
      let match = null; try { match = begin(desk.game, { ...from, from }); if (mark((match.session ?? match).s) !== from.mark) match = null; } catch { /* Rules that cannot play it have changed. */ }
      if (!match) { forget(); throw new Error("That run was played by older rules."); }
      desk.match = match; desk.last = null; desk.screen = "play"; return does.look();
    },
    touch({ type, x, y }) { need(["play"]); session().send(type, x, y); },
    pause() { need(["play"]); if (desk.settle()) return; putDown(); desk.screen = "pause"; },
    resume() { need(["pause"]); desk.screen = "play"; },
    rate({ feel }) {
      if (desk.turn) throw new Error("Choose between the two instead."); if (!desk.game || !FEELINGS.includes(feel)) throw new Error("Say " + FEELINGS.join(", ") + ".");
      keep.set("feel:" + desk.game.id, feel); tell("feel", { game: desk.game.id, edition: edition(desk.game), feel, score: consent.good(desk.permit) ? desk.last?.score : undefined, plays: consent.ever ? undefined : shelf.told("plays:" + desk.game.id) });
      return card(desk.game);
    },
    // Choosing between two is easier and truer than giving either a mark. It names both, so it is
    // told only when both were played under the stamp the phone still has.
    prefer({ game, side }) {
      desk.asked = false;
      if (side !== undefined) {
        const pair = asking(); if (desk.screen !== "choose" || !pair || tried(pair).length < 2) throw new Error("Play both first."); if (![...SIDES, "neither"].includes(side)) throw new Error("Say " + SIDES.join(", ") + " or neither.");
        desk.asked = SIDES.every(q => consent.good(sheet(pair).stamps?.[q])); const [first, second] = SIDES.map(q => named(pair, q)), chosen = side === "neither" ? null : named(pair, side);
        note(pair, { answer: side }); for (const name of [first, second]) putAway(pair.id + ":" + name, null);
        if (desk.asked) tell("feel", { game: pair.game, feel: "version", chosen, other: chosen && (chosen === first ? second : first), first, second }); return choosing();
      }
      const two = pair(); if (!two?.includes(game)) throw new Error("Choose one of the two you played last.");
      desk.asked = recent.every(q => consent.good(q.stamp)); keep.set("asked", [...recall("asked", []).slice(-99), two.slice().sort().join(" ")]); recent = [];
      if (desk.asked) tell("feel", { game, feel: "again", over: two.find(id => id !== game) });
    },
    mute() { desk.muted = !desk.muted; keep.set("muted", desk.muted); return { muted: desk.muted }; },
    next() { if (!desk.game || desk.turn) throw new Error("Open a game from the list first."); const i = games.indexOf(desk.game); return does.open({ game: games[(i + 1) % games.length].id }); },
    home() { leave(); desk.screen = "home"; desk.game = desk.match = desk.turn = null; },
    look: () => ({ screen: desk.screen, game: desk.game?.id ?? null, ...(desk.turn || desk.screen === "choose" ? { choose: choosing() } : pair() && { pair: pair() }), ...(session() ? { match: view(session()) } : {}), ...(desk.last ? { last: { score: desk.last.score, best: desk.last.best, beat: desk.last.beat, why: desk.last.why, won: desk.last.won } } : {}) }),
  };
  desk.do = (name, more = {}) => { if (!Object.hasOwn(does, name)) throw new Error("Use one of: " + Object.keys(does).join(", ") + "."); return does[name](more); };
  // Called as time passes. A finished match is scored once, wherever it was played.
  desk.settle = () => {
    if (desk.screen !== "play" || !session().s.over) return false;
    const id = own(), at = mine(), record = session().record(), learnt = consent.good(desk.permit) ? shelf(desk.permit) : shelf(desk.seen, true), beat = learnt.get("best:" + at, 0);
    if (record.score > beat) learnt.set("best:" + at, record.score, { past: true }); if (desk.game.form) learnt.set("form:" + at, desk.game.form(learnt.get("form:" + at), session().s)); forget();
    if (desk.turn) had(); else recent = [...recent.filter(q => q.id !== id), { id, stamp: desk.permit }].slice(-2);
    const climbed = !desk.turn && record.won && record.level === learnt.get("level:" + at, 0) && record.level < desk.game.ladder.length; if (climbed) learnt.set("level:" + at, record.level + 1);
    desk.last = { ...record, beat, best: Math.max(beat, record.score), climbed: !!climbed }; desk.screen = "over";
    report({ ...record, stamp: desk.permit });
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
