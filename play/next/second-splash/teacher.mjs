import { ready, steering } from "./pace.mjs";
import { STEP } from "../../kit/run.mjs";
import { coach, ease, HOLD, judge, showing, skill, task, TWICE } from "./lesson.mjs";
import { calls } from "./calls.mjs";
import { owns } from "./ring.mjs";
import { teller } from "./tell.mjs";

// Everything the page knows of teaching. The page tells it of each race,
// each touch and each step, and asks where the hand is and how fast the
// clock goes. Another way to teach only has to answer the same questions.

// Schools caught with a lift the player aimed. One can be luck. With two
// the lift is known, until a lost first or second race says otherwise.
const KNOWN = 2;
export function teacher(view, calm) {
  const tell = view && teller(view, calm), judged = judge(), help = coach(), call = calls();
  let skills = [], asked = null, robbed = -Infinity;
  let slung = false, theirs = false, lifts = 0, thumb = -1, offered = null, sent = null, verdict = null, on = true, live = true, begun = false;
  return {
    // fresh: this phone's level has just been read, and says who is here.
    // Somebody who comes back to a bigger field has lifted often enough.
    // knows: he has won a whole season, and gets only what is new in this one.
    // level: his own place in the season, also while he swims beside it.
    // taught: false for a tape that is not the first one of a visit.
    reset(s, { fresh, knows = false, level = s.level, taught = true, skills: had = [] }) {
      skills = had.slice();
      if (fresh !== null) { lifts = level > fresh ? KNOWN : 0; help.meet(); }
      begun = theirs = false; thumb = -1; asked = null; robbed = -Infinity; offered = null; sent = verdict = null; live = taught; on = taught && s.league > 2 && !knows;
      judged.reset(); help.reset(); call.reset(); tell?.clear();
    },
    get on() { return on && lifts < KNOWN; },
    forget() { lifts = 0; },
    // Nothing more is said about this race.
    hush() { tell?.clear(); },
    get skills() { return skills; },
    // Right before a step, with what the finger does in it.
    touch(s, finger) {
      const [you] = s.players;
      if (finger) {
        begun = true;
        // The next stroke has begun, so nothing about the last one stays.
        if (finger.down && verdict?.kind === "wrong") verdict = null;
        const up = !finger.down && !finger.cancel;
        sent = up ? steering(you) ? "aimed" : "tap" : null;
        slung = up && !!you.hand?.way?.back;
        // The full cup can beat a slow thumb by a moment. That is still a lift.
        if (up && !you.wet && s.tick - you.since < 30 && steering(you)) thumb = you.launches;
      }
    },
    // Right after a step. Gives a new answer to a stroke, or nothing. Two
    // ideas that come later are answered once, when they first work.
    tick(s, events) {
      const teach = this.on, [you] = s.players;
      let said = judged.tick(s, events, sent);
      // In the air a lift is over, unless it waits for the landing.
      if (events.some(e => !e.who && e.kind === "leap") || !you.wet && !you.early) sent = null;
      // The free opening, a bounce and a leap that went by itself don't count.
      if (said?.kind === "right" && said.launch > 1 && (said.hand === "aimed" || said.launch === thumb)) lifts++;
      // A catch by a fish that nobody sent is luck, unless its own wave threw it.
      if (said?.kind === "right" && !said.hand && !said.own && !said.did) said = null;
      // A tap that ate is answered too, but the stroke is still to be learnt.
      const right = said?.kind === "right", tapped = right && said.hand === "tap" && !said.own;
      if (events.some(e => e.kind === "rob" && (!e.who || !e.from))) robbed = s.tick;
      const learnt = said?.did && !skills.includes(said.did);
      const again = !learnt && said?.did && !skills.includes(said.did + TWICE), done = learnt || again;
      if (done) skills.push(learnt ? said.did : said.did + TWICE);
      call.tick(s);
      help.tick(s, teach && !tapped ? said : null, judged.sent, judged.sent === "held" ? !!you.hand?.way?.back : slung);
      const own = owns(s) ? "ring" : "own";
      // A point is said at home, see calls.mjs.
      if (done) Object.assign(said, said.did === "home" ? { say: "" } : { big: true, say: "You took it!" });
      else if (right && (owns(s) ? said.second : said.own) && !skills.includes(own) && !(teach && help.yes < 3)) {
        skills.push(own);
        Object.assign(said, { big: true, say: "Second splash!" });
      } else if (teach && right) Object.assign(said, { first: !tapped && help.yes === 1, big: !tapped && help.yes === 2, say: "" });
      else if (!teach) {
        const loose = events.find(e => e.kind === "spill" && e.meal && !e.from);
        said = loose && !s.home && !skills.includes("knock") ? { kind: "right", big: true, x: loose.x, y: loose.y, say: events.some(e => e.stolen && !e.who) ? "Stolen!" : "Knocked loose!" } : null;
        if (said) skills.push("knock");
      }
      // "Pull to gold" is the wrong way for a slingshot.
      if (said?.why === "pull" && help.slings) said.why = "aim";
      if (said) verdict = said.kind === "wrong" && you.hand ? null : { ...said, tick: s.tick };
      // Where the first point of a rival goes, once.
      const point = !said && teach && !theirs && events.find(e => e.kind === "scatter" && e.who > 0);
      if (point && !(verdict && (s.tick - verdict.tick) * STEP < HOLD)) {
        theirs = true;
        verdict = { kind: "theirs", who: point.who, x: point.x, y: point.y, tick: s.tick };
      }
      return said;
    },
    // Whether the hand comes round before the first touch. A slingshot has his own way.
    get shows() { return live && this.on && !help.slings; },
    // How far through its stroke the shown hand is, or 0. Before the first
    // touch and on still water the whole stroke comes round.
    stroke(s, waiting) {
      const f = s.players[0];
      if (!live || f.hand || help.slings) return 0;
      if (!begun) return this.shows ? showing(waiting).stroke : 0;
      // Soon for somebody who needs it, after a long pause for anybody.
      return ready(s, this.on && help.hand);
    },
    // Whether the hand may show the press to a fish in the air.
    get hand() { return this.on && help.hand; },
    // The race slows down for a moment while an answer is read.
    pace: tick => ease(verdict, tick),
    // aim.pass: letting go now reaches the gold. goal: show what it is all about.
    // finger: where it is on the glass, if it is down.
    draw(s, waiting, aim, goal, finger) {
      let next = this.on ? null : skill(s, skills, view.targets);
      // The night says it on one shore. After that the light under him is enough.
      if (next && owns(s) && next === s.players[0] && (offered ??= next.launches) !== next.launches) next = null;
      // Shown for as long as a fish carries it, and said long enough to be read.
      const now = task(s, skills, robbed, asked);
      if (now?.who !== asked?.who || now?.did !== asked?.did) asked = now && { ...now, tick: s.tick };
      const pass = !!next || !!aim?.pass;
      tell.draw({ s, waiting, verdict, word: next ? "Let go!" : this.on ? help.word(s, pass) : "", pass, mark: next === s.players[0] && owns(s) ? null : next, task: asked, call: call.read(s), newcomer: this.on && goal, finger, land: aim?.a });
    },
  };
}
