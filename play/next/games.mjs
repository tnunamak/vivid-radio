// The newer games. Each lives in a folder with its own page and its own rules. This says what
// a recording must hold for each, and how one is played again from its seed and one finger.
import { mark } from "../kit/session.mjs";
import { NAME as DOUBLECROSS } from "./double-cross/name.mjs";

// load   the files that decide a match.
// tune   what else decided it, as numbers: the recorder keeps only those.
// begin  the same match from its start. step takes what the finger did in this tick from
//        `due`, rows of [letter, x, y], exactly as the game's own page does.
// own    the person's part of a log that holds both sides.
// says   what is worth telling about the setting.
// A game on this list offers ready beside its state: whether it has drawn itself. Until then its picture lies over it.
// One that cannot start on this phone says why on its page, and playing is null.
// picture  the file in its folder that shows a recorded match: createMatch, as in ../kit/match.mjs. height, if it is not that of the others.
// The games page shows these, in this order, with a picture (art/<name>.webp) and one line. The
// others can still be opened by whoever has their address. All that the page knows of a game is here:
// brief  two to four words, for whoever has not played it yet. A screen reader hears the whole line.
// at     which part of the picture stays, where the card is lower than the picture.
// sign   what somebody has done, in marks: how many there are (most), and the numbers on the phone that say how
//        many are lit. Each is [its name, the field in it, how much to add, and how much for each of another
//        field], and the greatest counts. Without a sign the card says how often it was played.
// daily  where the race of each day lies, for a game that has one. It waits for whoever has a mark there, and
//        its card then opens the game with ?today.
export const SHOWN = [
  ["secondsplash", "Catch gold and carry it home. Rivals ram you for it.", { brief: "Catch gold. Get home.", at: "50% 40%", daily: "progress:secondsplash:today",
    sign: { mark: "dot", most: 10, what: "rivals beaten", colours: ["#ff6a4d", "#b78cff", "#ff8fc0", "#5fd39a", "#6fa8ff"], from: [["progress:secondsplash", "beaten", -5, [5, "season"]]] } }],
  ["takeme", "Grab a hand, pull, let go. Reach the moon as two.", { brief: "Pull. Let go. Fly.", at: "50% 0%", daily: "progress:takeme:today",
    sign: { mark: "dot", most: 19, what: "people in your chain", colours: ["#ffe9a8"], from: [["progress:takeme", "won", 1], ["level:takeme", "at"]] } }],
  ["doublecross", "Loop the fish. Cut Red's line before it closes.", { brief: "Cut your rival's line.", at: "50% 62%",
    sign: { mark: "ring", most: 7, what: "Reds beaten", colours: ["#8fe6ff"], from: [["progress:doublecross", "scars"], ["level:doublecross", "at", -1]] } }],
  ["byabreath", "Steer your ring through red. Surface first.", { brief: "Steer through. Surface first.", at: "50% 60%" }],
  ["hitch", "Swim through its loop to knot the serpent.", { brief: "Knot the serpent.", at: "50% 30%" }],
  ["unfell", "Pull the star's trail so it lands on your side.", { brief: "Steer the falling star.", at: "50% 45%",
    sign: { mark: "star", most: 5, what: "tides reached", colours: ["#ffe08a"], from: [["level:unfell", "at"]] } }],
];
const down = letter => letter === "d" || letter === "m", WORD = { d: "down", m: "move", u: "up", c: "cancel" };
// Takes every move, and at most one press or lift in a tick. In a tick without a touch
// the rules hear the last one again, or nothing with fresh, whichever the page does.
const singly = (s, step, { fresh = false } = {}) => { let finger; return { s, step(due) { if (fresh) finger = undefined; while (due.length) { const [letter, x, y] = due.shift(); finger = { down: down(letter), cancel: letter === "c", x, y }; if (letter !== "m") break; } step(s, finger); } }; };
const practice = ({ solo }) => solo ? "in the empty pool" : "";
export const GAMES = {
  doublecross: {
    name: DOUBLECROSS, folder: "double-cross", load: () => import("./double-cross/rules.mjs"), // Before a line could break (snap) there were no levels, and two crossings tied a net. Those tapes keep their rules. Since snap 2 its page says itself what a match began with (named, in its rules).
    tune: ({ s }) => s.snap ? { snap: 1, level: s.level, shy: +s.shy } : { both: +s.spendBoth },
    says: ({ snap, level } = {}) => snap ? "against Red at level " + level : "with tied trails",
    begin({ start, step, EVENINGS = {} }, seed, { both = 0, snap = 0, level = 1, force = null, shy = 0, evening = 0 }) { const s = start(seed, { spendBoth: !!both, snap: !!snap, level, force, shy: !!shy, evening: Object.keys(EVENINGS)[evening - 1] ?? null }); return { s, step: due => step(s, [due.splice(0).map(([letter, x, y]) => ({ down: down(letter), x, y }))]) }; },
  },
  takeme: {
    name: "Take Me With You", folder: "take-me-with-you", load: () => import("./take-me-with-you/rules.mjs"),
    tune: ({ s, day }) => s.crew ? { level: s.level, shared: s.shared ?? (s.saves ? 2 : 1), ...(day && { day }) } : s.level ? { level: s.level, gold: s.rival.sea.seed } : {},
    says: ({ level, shared, day } = {}) => day ? "at the moon of " + String(day).replace(/(....)(..)(..)/, "$1-$2-$3") : shared ? "in race " + level : level ? "against Gold " + level : "with house hands",
    begin({ start, step }, seed, { level = 0, gold, shared = 0 } = {}) { const s = start(seed, { level, gold, shared }); return { s, step: due => step(s, due.splice(0)) }; },
  },
  secondsplash: {
    name: "Second Splash", folder: "second-splash", load: () => import("./second-splash/rules.mjs"),
    // Since gold is carried home its page says itself what a race began with (named, in its rules), and the date if it was
    // today's water. The date decides nothing: the seed is already the one of that day.
    tune: ({ s, day }) => ({ solo: +(s.mode === "solo"), level: s.level, league: s.league ?? 0, ...(s.home && { home: 1 }), ...(s.tide && { tide: s.tide }), ...(s.mercy && { mercy: s.mercy }), ...s.habit, ...(day && { day }) }),
    says: ({ solo, level, league, day }) => solo ? "alone" : day ? "in the water of " + String(day).replace(/(....)(..)(..)/, "$1-$2-$3") : league && level > 1 ? "against " + (level === 4 ? 5 : level) + " fish" : "against Red at level " + level,
    // Earlier tapes had a single opponent at every level.
    begin: ({ start, step }, seed, { solo = 0, level = 1, league = 0, home, tide, mercy, points, back, eye }) => singly(start(seed, { mode: solo ? "solo" : "rival", level, league, home, tide, mercy, habit: { points, back, eye } }), step, { fresh: true }),
  },
  unfell: {
    name: "Unfell", folder: "unfell", load: () => import("./unfell/rules.mjs"),
    tune: ({ s }) => ({ level: s.level, pair: +s.pair, quickRallies: s.quickRallies ? 1 : 0, ...s.stays && { stays: 1 } }),
    says: ({ level, pair }) => pair ? "with two hands" : "against tide " + level,
    begin({ start, step }, seed, tune) { const s = start(seed, { quickRallies: false, stays: false, ...tune }); return { s, step: due => step(s, due) }; },
  },
  byabreath: {
    name: "By a Breath", folder: "by-a-breath", load: () => import("./by-a-breath/rules.mjs"), tune: ({ s }) => s.sea?.still ? { still: 1 } : {},
    begin: ({ start, step }, seed, { still = 0 } = {}) => singly(start(seed, { still }), step),
  },
  hitch: {
    name: "Hitch", folder: "hitch", load: () => import("./hitch/rules.mjs"), tune: ({ s }) => ({ level: s.newcomer ? 1 : 2 }),
    begin: ({ start, step }, seed, { level = 1 } = {}) => singly(start(seed, { newcomer: level === 1 }), step),
  },
  whiptail: {
    name: "Whiptail", folder: "whiptail", load: () => import("./whiptail/rules.mjs"), tune: ({ s }) => ({ solo: +(s.mode === "solo"), interrupt: +s.interrupt, parry: +s.parry, reel: s.reel }), says: practice,
    begin: ({ start, step }, seed, { solo = 0, interrupt = 0, parry = 1, reel }) => singly(start(seed, { mode: solo ? "solo" : "rival", interrupt: !!interrupt, parry: !!parry, reel }), step),
  },
  onepearl: {
    name: "One Pearl", folder: "one-pearl", load: () => import("./one-pearl/rules.mjs"), tune: ({ s }) => ({ solo: +(s.mode === "solo") }), says: practice,
    begin: ({ start, step }, seed, { solo = 0 }) => singly(start(seed, { mode: solo ? "solo" : "rival" }), step),
  },
  puff: {
    name: "Puff", folder: "puff", load: async () => ({ ...await import("./puff/rules.mjs"), ...await import("./puff/house.mjs") }), tune: ({ level }) => ({ house: level }), says: ({ house }) => "against House " + house,
    own: ([tick, side, letter, x, y]) => side === 0 ? [tick, letter, x, y] : null,
    // The rival plays from the seed and its level, so its finger need not be kept.
    begin({ start, step, createHouse }, seed, { house = 1 }) { const s = start(seed), rival = createHouse({ side: 1, seed, level: house }); return { s, step: due => step(s, [due.splice(0).map(([letter, x, y]) => ({ type: WORD[letter], x, y })), rival(s)]) }; },
  },
};

// What a match began with, for its recording. A game whose page says so itself (playing.tune) knows best, for this list may be older or newer
// than the page. What is written above is for the others, and for pages from before they did.
for (const it of Object.values(GAMES)) { const { tune } = it; it.tune = page => page.tune?.() ?? tune(page); }

// Every game in one shape: what the recorder and the theatre ask of a match.
// left, if it is 1: somebody went away in the middle of it. It has stopped, but nobody saw it end.
export function look(s) {
  const over = (s.phase ? s.phase === "over" : s.over) && s.left !== 1, [score] = s.score, won = over && s.winner === 0;
  const rival = s.league ? Math.max(...s.score.slice(1)) : s.score[1];
  const lost = s.winner === 1 || (s.league && s.winner > 0);
  return { tick: s.tick, score, rival, over, won, why: over ? (won ? "You won " : lost ? "The rival won " : "A draw, ") + score + " to " + rival : "", state: s };
}

// The rules of one game in the shape ../rules.mjs opens. each(look) follows every tick.
export async function rulesOf(id) {
  const it = GAMES[id], parts = await it.load();
  return { game: { id, name: it.name, next: true, says: it.says, ...(it.picture && { picture: "next/" + it.folder + "/" + it.picture }) }, replay(_, { seed, tune, log, ticks }, each) {
    const { s, step } = it.begin(parts, seed, tune ?? {}), due = []; let at = 0;
    while (s.tick < ticks) { const { tick } = s; for (; at < log.length && log[at][0] <= tick; at++) due.push(log[at].slice(1)); step(due); if (s.tick === tick) break; each?.(look(s)); }
    return { get s() { return look(s); }, record: () => ({ mark: mark(look(s)) }) };
  } };
}
