// What happened in a match in the sea, from its states one step after the other. The rules that played it may be
// old ones, so only plain numbers are read here, and one that is missing says nothing.
import { DONE, HOLD, SAVE, CATCH, ASK, STRIKE, READY, BREAK, FALL } from "./heart/river/first.mjs";
import { at } from "./study.mjs";

const WHO = ["the player", "Blue", "Gold"], STEP = { [HOLD]: "holding on", [SAVE]: "letting go in time", [CATCH]: "getting the heart back", [ASK]: "the swipe", [STRIKE]: "the swipe", [READY]: "the swipe", [BREAK]: "swiping back", [FALL]: "swiping back", [DONE]: "its end" };
const rings = n => n + (n === 1 ? " ring" : " rings"), three = ([a, b, c]) => "the player " + a + ", Blue " + b + ", Gold " + c;
/** see(state) after every step; end() says what is known of the whole match. */
export function follow() {
  const events = [], n = { caught: 0, struck: 0, stole: 0, missed: 0, broke: 0, late: 0, saved: 0, robbed: 0, tight: 0, slack: 0 }, held = [0, 0, 0, 0];
  let old = null, among = 0, last = null;
  const tell = (s, kind, text) => events.push({ at: at(s.tick), kind, text });
  return {
    see(s) {
      // Every match begins with the heart in somebody's hands, mostly the player's: nobody caught that one.
      const { heart: { tower }, players: [me], spark } = s, was = old ?? { tower, cuts: 0, saves: 0, openings: 0, strike: -1, holds: false, flowers: [0, 0, 0] }; last = s; if (!old && tower === 0) tell(s, "began", "Began with the heart");
      held[tower < 0 ? 3 : tower]++;
      if (was.strike < 0 && me.strike >= 0) { n.struck++; if (was.tower > 0 && s.memory?.rules >= 3) n[was.holds ? "tight" : "slack"]++; } // since rules 3 a rival who remembers shows by the thread whether it will hold on
      else if (was.strike >= 0 && me.strike < 0) { if (me.tumble) n.missed++; else if (me.tired) n.broke++; else if (!(s.cuts > was.cuts && spark?.i === 0)) n.late++; } // late: the heart came loose before the swipe could leap
      if (s.cuts > was.cuts && spark) {
        const to = spark.i, from = spark.from ?? was.tower, lost = spark.n ? " with " + rings(spark.n) : " with nothing on it";
        if (to === 0) { n.stole++; tell(s, "stole", "Took the heart from " + WHO[from] + lost); }
        else if (from === 0) { n.robbed++; tell(s, "robbed", WHO[to] + " took the heart from the player" + lost); }
        else among++;
      } else {
        if (s.saves > was.saves && was.tower === 0) { n.saved++; tell(s, "saved", "Let go in time, and the strike went past"); }
        if (tower === 0 && was.tower !== 0) { n.caught++; if (n.caught === 1) tell(s, "caught", "Caught a loose heart for the first time"); }
      }
      if (s.openings > was.openings) tell(s, "opening", "An opening made these rings safe: " + three(s.flowers.map((v, i) => v - was.flowers[i])) + ". The score was then: " + three(s.score));
      old = { tower, cuts: s.cuts, saves: s.saves, openings: s.openings, strike: me.strike, holds: tower > 0 && !!s.memory?.holds?.(tower), flowers: [...s.flowers] };
    },
    end() {
      if (!last) return null; const s = last, over = s.over && s.left !== 1;
      return { events, ...n, among, held: held.map(at), score: [...s.score], stood: three(s.score), winner: over ? s.winner : null,
        won: over ? s.winner === 0 ? "The player won" : WHO[s.winner] + " won" : null, lesson: s.teach ? { number: s.teach, done: s.lesson.at === DONE, at: STEP[s.lesson.at] ?? "a step unknown here" } : null };
    },
  };
}
/** The whole match in a few sentences, for the end of its story. What never happened is left out. */
export function sums(q) {
  const times = k => k === 1 ? "once" : k === 2 ? "twice" : k + " times", list = [], all = (...parts) => parts.filter(([k]) => k).map(([k, what]) => what + " " + times(k)).join(", "), [mine, blue, gold, loose] = q.held;
  list.push((mine ? "Had the heart for " + mine + " s" : "Never had the heart") + "; Blue had it for " + blue + " s, Gold for " + gold + " s, and it was loose for " + loose + " s.");
  list.push(q.struck ? "Swiped to strike " + times(q.struck) + ": " + (all([q.stole, "took the heart"], [q.missed, "missed"], [q.broke, "broke it off"], [q.late, "the heart came loose before it leapt"]) || "the match ended before it landed") + "." + (q.tight + q.slack ? q.tight && q.slack ? " The rival's thread was tight at " + q.tight + " of them and slack at " + q.slack + "." : " The rival's thread was " + (q.tight ? "tight" : "slack") + " every time." : "") : "Never swiped to strike.");
  const heart = all([q.robbed, "lost the heart to a strike"], [q.saved, "let go in time"], [q.caught, "caught it loose"]); if (heart) list.push(heart[0].toUpperCase() + heart.slice(1) + ".");
  if (q.among) list.push("The rivals took it from each other " + times(q.among) + ".");
  if (q.lesson) list.push(q.lesson.done ? "Went through lesson " + q.lesson.number + " to its end." : "Did not finish lesson " + q.lesson.number + ". The step still open was " + q.lesson.at + ".");
  return list;
}
/** What such a match may have been like, each with its reason. left: whether the player went before the end. */
export function guessed(q, seconds, left) {
  const list = [], landed = q.stole + q.missed, safe = q.score[0];
  if (landed >= 6 && q.missed >= 2 * q.stole) list.push(["Had not found out when a strike lands.", q.missed + " of " + landed + " strikes that leapt missed."]);
  if (!q.struck && seconds > 15) list.push(["Did not know that one can strike, or did not dare to.", "There was no swipe in " + Math.round(seconds) + " s."]);
  if (left && !safe && seconds > 15) list.push(["Left because nothing had come of it.", "No ring was safe by the time they left."]);
  return list;
}
