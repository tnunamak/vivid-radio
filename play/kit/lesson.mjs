// The first match teaches the game. It is the same sea and the same rules, with nobody in it who can
// win yet. There is one short command, and a hand (./hand.mjs) that shows the move at the place
// where it is made. A soft ring first says which one is you. Then the hand touches, drags and lets go, and
// the game really does what it shows: that happens in a copy of the match (`demo`), which is gone at the
// first touch. The hand fades at a touch. It comes back when somebody hesitates, or after a try that
// did not work, and then it starts from there. Every right move is praised, at the place where the commands are, so that
// the words cover nothing of what it did. After the first there is one more to make without help. Then a band crosses
// the glass, "Now it counts!", the rival wakes, and the match that is recorded begins.
//
// The first match is a state of its own, made by the page, so the rules, the rivals and the recordings
// know nothing of it. What happened in it is told as short rows (`rows`), for the desk to pass on:
//
//   { game, what, why, uses, ms }   ms is the time since the first match began, uses the right moves so far.
//                                   A row from a later match has neither, for they would tell of the first one.
//   what   begin, hand (it was shown), touch, wrong or step or right (why says the words), skip, done,
//          idea (a later match said one). Restart begins again, with a begin of its own.
//   alone  with right: nobody had to show the hand since the right move before it.
//
// So a visit tells when somebody first touched the glass, when the first right move came, how many
// tries went wrong before it, and whether the second one needed the hand.
//
// A game says only what is true of it: the words, the way of the hand, what is right and what was
// missing. All behaviour is here, once.
//
// name     the game, as the recorder knows it.
// canvas   () => the picture, which melts from the first match into the next.
// wake     the words when the rival wakes, "Beat the red swordfish!"
//          Under them stands "Touch to start!", for as long as the match waits for the first touch. The page asks waiting.
// say      s => the command for this moment.
// path     s => [{ x, y, down, ms }], where the hand goes now: down is a finger on the glass. Or null.
//          It starts with the touch and has one lift.
// you      s => { x, y, z } or null: the thing that the player moves, or takes hold of. With shape, a line of
//          such places, the ring has that form. The first ring of a first match says "You", unless named is false: there it is not the player.
// alone    yes: one thing at a time. In a first match the word "You" stands on the thing that moves, without a ring, before the hand comes, and is
//          gone before that moves. The line that did it lights up. No ring goes with the thing that moves, and none goes out from a right
//          move. It is for a game that is itself made of lines and rings.
// tag      (s, wide, high) => { x, y }: where the middle of the word "You" stands when it is so big, all in the game's own measure, or null for no word. Without it, it stands over the place.
// opens    () => ms from the first picture until the goal or the hand may come, for a page that still writes its name.
// lit      s => a line of places or null: what the words speak of. It glows for as long as they stand, and in the copy of the goal.
// goes     s => the same for the thing that the move sends off, when that is not "you". While the copy plays,
//          a pale ring stays with it and draws its way (a thing with a shape is the ring itself). The rules make that way, so it is always a true one.
//          null: it is not there now, and its line stays. false: all is done, and the line fades.
// goal     { say, ms, begin, step, end }  what the game is about, in a frame as a picture is, shown once before the first hand, also in a copy: begin() puts
//          it on, step() goes on with it under the rules, and end() puts the match itself back. A touch ends it. begin() that says false has not finished: it is asked again in the next picture. say: its words, and top: how far
//          down the glass they are.
// threat   how the rival scores and what that costs, shown once in the same frame after the band, while the match waits. A touch ends it.
//          { copy, step, happens, lead, most, turns }  finds the moment under the rules: ./foresee.mjs, whose copy() gets the match before the rest, asked from the moment the band is there
//          { after, begin, run, end }  begin(it) puts the copy on that was found, run(it) plays a tick of it, until `after` ticks behind the moment, and end() puts the match back
//          { early }  yes: copy() needs only what the match has before the first one is played, so the moment is looked for from then on. That is for a long search on a slow phone.
//          The page asks strained() before it judges how fast the phone is: the picture before gave some of its time to that search.
//          { say, goes, top }  as in the match and the goal, but asked with the copy: the words, and the thing of the rival's that a ring in its colour follows
// clear    s => { y, r } on the page: a disc that the words never lie on, as the goal itself. Or { top }: how far down they are now, as for the goal.
// steady   yes: say() has the words for each moment, so they stay for the whole first match and not only while the hand is needed.
// rival    s => such a place: whom the player races. It is marked as the rival wakes, with the name and the colour of ./roles.mjs.
// gate     s => such a place with a shape, or null: where the move has to go through. It has a colour that nothing else
//          in the game has, and it is there for as long as the words ask for the move. With stays: true it is also there in
//          the match, without any words, and with a colour of its own (colour) it marks what somebody else goes through.
// night    yes: a start over is a night that falls and ends, for a game whose picture would seem to jump back.
// onward   { say, did, times }  what to do next in the match right after the first one: say(s) are the words,
//          until did(s) was true so many times. stuck: they come only to somebody who does nothing for a while, and after so many
//          times still to somebody who does nothing for long. ever: s => the words that it says all through that match, also after those times.
// demo     { begin, step, end }. begin() puts a copy of the match on, step(rows) gives it one step with these
//          rows of the hand and gives back its state, for judge() has a word on the hand's own try too: that is how somebody sees when it counts. Then the turn
//          is the player's, and the words say so. And end() puts the match itself back as it was. after: ms that it goes on when the
//          way of the hand is over, until everybody has seen what came of it.
// judge    (s, how) => null, or one of
//            { yes, x, y, shape }  it worked. yes says what did it, shape is the line that did. all: and that was everything
//            { step }              half of it worked, and say() has the other half now
//            { no, x, y, way }     it did not, and no names what was missing, in a few words. way: -1 or 1, the gate lay to that side, and an arrow there says so
//          next: with yes, the next try asks for another move, so the hand shows that at once.
//          again: ms, with yes or no, asks renew() for a fresh start after that time.
//          x, y and shape may be getters, where the thing moves on while its answer is shown.
//          how.up is how many ticks the finger has been off the glass, how.far is how far it went,
//          how.still how many ticks it has rested, how.pull how many it has pulled, how.ticks how long it is
//          there. After half of the move has worked, half is true and all of them count anew.
// rests    (s, how) => yes, when the sea should wait for a finger that rests on the glass and has not pulled yet.
//          Nobody's first move goes wrong because they took their time. The page asks waits().
// place    (x, y, z) => [x, y] on the page, for what is in the picture. glass does so for the hand.
// match    () => the state of the match that somebody came for: the one that waits while the first one is on.
// begin    wait => {} the page puts the first match on. wait is that match, and it stays what `playing` shows.
// renew    (uses, wait) => {} the page puts a fresh start of the first match on.
// done     wait => {} the page puts the real one on, from wait and from nothing of the first match: the same
//          seed, level and number of players. lesson.test.mjs asks this of every page that has a lesson.
// ideas    [{ id, text, when, did }], what later matches teach, in order. when(s) is the moment one is
//          good for something, and then its few words are said. did(s) sees somebody do it unasked, and
//          then nobody has to say it. A match teaches one new idea at most, and
//          the one right after the first match none.
// needs    how many right moves wake the rival.
import { foresee, share } from "./foresee.mjs";
import { keep } from "./keep.mjs";
import { shelfOf } from "./shelf.mjs";
import { createHand, place as lay, turnFor, WIDE } from "./hand.mjs";
import { LESSON, PLAYED, rolesOf } from "./roles.mjs";

const SVG = "http://www.w3.org/2000/svg", HESITATE = 3000, LOST = 7000, YES = 1500, WAKE = 1500, FADE = 300;
const TICK = 1000 / 120, EARLY = .5, OVERDUE = 21, REST = 30, RESTS = 8, SIGN = [950, 600], NAMED = 320, ALONE = NAMED + 800, TOUCH = 300, LIFT = 320, AFTER = 1500, SETTLE = 120, COUNTS = 1500, PATIENCE = 500, TURN = 1400, NOTED = 1700, MARKED = 1500, DUSK = 350, DAWN = 500, GONE = 700;
// The frame around the picture of the goal and of the rival, in parts of the glass, and its line.
const FRAME = { top: .09, side: .06, bottom: .15, line: 5 }, INSET = `${FRAME.top * 100}% ${FRAME.side * 100}% ${FRAME.bottom * 100}%`;
const LOOK = `
.lesson{position:fixed;inset:0;z-index:6;pointer-events:none;overflow:hidden;margin:0;padding:0;font:800 34px/1.1 system-ui,sans-serif;letter-spacing:0;text-align:center;color:#fff}
.lesson>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke-linecap:round;stroke-linejoin:round}
.lesson b,.lesson i{position:absolute;left:0;top:0;width:max-content;font-style:normal;font-weight:800;white-space:pre;color:#fff;paint-order:stroke;-webkit-text-stroke:7px #06131f;text-shadow:0 2px 10px #06131fb0}
.lesson b{left:50%;top:var(--say,17%);transform:translateX(-50%);font-size:min(38px,10vw)}
.lesson b.no{color:${LESSON.wrong}}
.lesson i{font-size:26px;-webkit-text-stroke-width:6px}
.lesson i.mark{font-size:32px}
.lesson i.pale{font-size:20px;-webkit-text-stroke-width:5px}
.lesson b.yes{color:${LESSON.good}}
.lesson .night{position:absolute;inset:0;background:#06131f}
.lesson b.big{font-size:min(44px,11.5vw)}
.lesson i.go{left:50%;font-size:min(28px,7.4vw);color:#fff3a6}
.lesson strong{position:absolute;left:0;right:0;top:36%;padding:20px 0;background:#06131fe0;border:solid #fff3a6;border-width:3px 0;color:#fff3a6;font:800 min(46px,11.5vw)/1.1 system-ui,sans-serif;letter-spacing:0;white-space:nowrap}
.lesson .frame{position:absolute;inset:${INSET};border:${FRAME.line}px solid #e9fbff;border-radius:24px;box-shadow:0 0 0 200vmax #06131fe6}
.lesson .frame::before{content:attr(data-is);position:absolute;left:50%;top:0;transform:translate(-50%,-58%);padding:5px 14px;border-radius:99px;background:#e9fbff;color:#06131f;font-size:16px;white-space:nowrap}
.lesson [hidden]{display:none}
.melting{position:fixed;z-index:4;pointer-events:none;transition:opacity .6s linear}
#how{min-width:44px;font-weight:700}
#how:not([data-sign]){display:flex;flex:none;align-items:center;justify-content:center;gap:4px;width:max-content;min-height:44px;padding:0 6px;border-radius:0;white-space:nowrap;color:#fff;opacity:1;font:800 20px/1 system-ui,sans-serif;letter-spacing:0;paint-order:stroke;-webkit-text-stroke:5px #06131f;text-shadow:0 2px 10px #06131fb0}
#how:not([data-sign]) svg{flex:none;width:21px;height:18px;overflow:visible;fill:none;filter:none;stroke-linecap:round;stroke-linejoin:round}`;
const ONWARD = [["#06131f", 7.5], ["#fff", 3]].map(([colour, wide]) => `<path d="M3 3 9 9 3 15M11 3 17 9 11 15" stroke="${colour}" stroke-width="${wide}"/>`).join(""); // Two arrows: on to the match. Drawn as the hand is, white with a dark rim.
const make = tag => document.createElement(tag);
const draw = (tag, facts) => { const it = document.createElementNS(SVG, tag); set(it, facts); return it; };
const set = (it, facts) => { for (const [k, v] of Object.entries(facts)) it.setAttribute(k, v); };
const show = (it, on) => { it.style.display = on ? "" : "none"; };
const joined = points => points.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
const YOURS = 1400; // Whoever touches while the hand's own try is still seen to work is told that this one is theirs.
const ROUND = Array.from({ length: 48 }, (_, i) => [40 * Math.cos(i * Math.PI / 24), 40 * Math.sin(i * Math.PI / 24)]);
// Every phone has its own letters. Words that are too wide for the glass get smaller.
const fit = (it, within = innerWidth - 12) => Math.min(1, within / (it.offsetWidth || 1));
// The middle of a word that belongs to a place, but whole on the glass and above the corner of the sign.
const at = (x, y, half) => `translate(${Math.max(half, Math.min(innerWidth - half, x)).toFixed(1)}px,${Math.max(90, Math.min(innerHeight - 80, y)).toFixed(1)}px) translate(-50%,-50%)`;
// A name stands over its ring, or under it where the words from top to low leave no room.
const beside = (y, top, low) => { const over = Math.max(90, y - 60); return over > top - 16 && over < low + 16 ? Math.max(y + 60, low + 22) : over; };
// Does a word with its middle at x and y, half as wide and high as given, lie on none of these boxes?
const free = (x, y, half, rise, boxes) => boxes.every(b => x + half <= b.left || x - half >= b.right || y + rise <= b.top || y - rise >= b.bottom);
// The first free place for the name "You": over its thing, under it, beside it, then beyond the words. Whole on the glass, and on none of the three
// boxes, which are the thing, the words and Skip. Null: there is none, and no name is better than one that covers those.
// It keeps the place it had, was, while that is free, so that it does not jump to and fro over a thing that moves. Gives back which place, too.
export function room(half, rise, was, thing, words, skip) {
  const x = (thing.left + thing.right) / 2, y = (thing.top + thing.bottom) / 2, off = rise + 4, boxes = [thing, words, skip].filter(Boolean);
  const places = [[x, thing.top - off], [x, thing.bottom + off], [thing.right + half, y], [thing.left - half, y], ...words ? [[x, words.top - off], [x, words.bottom + off]] : []]
    .map(([x, y]) => [Math.max(half, Math.min(innerWidth - half, x)), y]), fits = ([x, y]) => y >= 90 && y <= innerHeight - 80 && free(x, y, half, rise, boxes);
  const which = places[was] && fits(places[was]) ? was : places.findIndex(fits); return which < 0 ? null : [...places[which], which];
}
const soft = u => u * u * (3 - 2 * u);

// Where the hand is at this time of its way, and whether it touches the glass.
export function along(path, ms) {
  let i = 1; while (i < path.length && ms >= path[i].ms) ms -= path[i++].ms;
  if (i >= path.length) return null;
  const a = path[i - 1], b = path[i], u = b.ms ? ms / b.ms : 1, v = b.even ? u : soft(u);
  return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v, down: !!a.down, at: i };
}

// The rows that a finger gives which goes this way: [["d", x, y]], and so on. Ask once in every step.
export function follower(way) {
  let ms = 0, last = null;
  return () => {
    const p = along(way, ms); ms += TICK;
    if (p?.down) { const row = [last ? "m" : "d", p.x, p.y]; last = p; return [row]; }
    const row = last && ["u", last.x, last.y]; last = null; return row ? [row] : [];
  };
}

// What a finger does. One that rests trembles by a point or two, and that is no pull yet.
export const press = (x = 0, y = 0) => ({ up: 0, far: 0, still: 0, ticks: 0, pull: 0, half: false, x, y, from: { x, y } });
export const rests = (from, x, y) => Math.hypot(x - from.x, y - from.y) < RESTS;
export function moves(how, x, y) {
  const far = Math.hypot(x - how.x, y - how.y); how.x = x; how.y = y; if (far > 1) how.still = 0;
  if (how.pull) how.far += far; else if (!rests(how.from, x, y)) { how.pull = 1; how.far = Math.hypot(x - how.from.x, y - how.from.y); }
  return far;
}
export function ages(how) { how.ticks++; how.still++; if (how.up) how.up++; else if (how.pull) how.pull++; }
export const halfway = how => ({ ...press(how.x, how.y), up: how.up, half: true });

export function createLesson({ name, canvas, wake, say, path, judge, you, named = true, alone = false, tag, opens = () => 0, lit, demo, place, goes = you, goal, threat, clear, gate, night = false, steady = false, rival, onward, glass = place, match = () => null, begin, done, renew = () => {}, rests: slow = () => false, chime = () => {}, calm = false, ideas = [], needs = 2, clock = () => performance.now() }) {
  let around; try { around = parent !== self && parent.shelf; } catch { /* Somebody else's page. */ }
  const shelf = around || shelfOf(keep), key = "learnt:" + name, rows = [], button = document.querySelector("#how"), notes = [];
  let on = false, uses = 0, began = 0, told = 0, acted = 0, how = null, fresh = true, hand = null, words = null, answer = null, leaving = 0, later = 0, asked = false, helped = false, ui = null, seen = null, gone = null, open = null, run = null, shown = null, waits = false, pressed = false, trail = [], next = null, dream = null, parked = null, sought = null, spent = false, strain = false, rest = 0, slips = 0, idle = 0, counts = 0, seer = null, woke = -Infinity, bare = 0, yours = 0;
  const roles = PLAYED.includes(name) ? rolesOf(name) : { who: [] };
  // What this match teaches is kept, and told, as what it was when the match began: in private or not.
  let stamp = shelf.stamp(), untouched = true, wait = null;
  // Whoever played the game before it had a first match knows it. A phone counts a match from its first touch.
  const learnt = () => { const mine = shelf(shelf.stamp()); return !!mine.get(key, 0) || shelf.learnt?.get(key) === shelf.stamp() || mine.get("plays:" + name, 0) > 0; };
  // The elements are made when they are first needed, so that whoever knows the game never waits for them.
  function glassware() {
    if (ui) return ui; const style = make("style"); style.textContent = LOOK;
    const root = make("div"), svg = draw("svg", { "aria-hidden": "true" }), command = make("b"), band = make("strong"), go = make("i"), self = make("i"), veil = make("span"), frame = make("span"); veil.className = "night"; frame.className = "frame"; root.className = "lesson"; command.setAttribute("role", "status"); band.setAttribute("role", "status"); band.textContent = "Now it counts!"; go.className = "go"; go.textContent = "Touch to start!"; self.textContent = "You";
    const shape = [draw("polyline", { stroke: "#06131f", "stroke-width": 11, "stroke-opacity": .5 }), draw("polyline", { stroke: "#fff3a6", "stroke-width": 5 })], burst = draw("circle", { stroke: "#fff3a6" });
    const way = [draw("path", { stroke: "#06131f", "stroke-width": 9, "stroke-opacity": .45 }), draw("path", { stroke: "#e9fbff", "stroke-width": 4 })], red = roles.who[1]?.colour ?? "#fff", other = [draw("polygon", { stroke: "#06131f", "stroke-width": 10, "stroke-opacity": .5 }), draw("polygon", { stroke: red, "stroke-width": 5 })], through = [draw("polygon", { stroke: "#06131f", "stroke-width": 11, "stroke-opacity": .5 }), draw("polygon", { stroke: roles.pass ?? "#fff", "stroke-width": 6, "stroke-dasharray": "22 9" })], aim = [draw("polyline", { stroke: "#06131f", "stroke-width": 15, "stroke-opacity": .6 }), draw("polyline", { stroke: LESSON.wrong, "stroke-width": 8 })], sign = [draw("polygon", { stroke: "#06131f", "stroke-opacity": .4 }), draw("polygon", { stroke: "#fff", fill: "#fff", "fill-opacity": .16 })], hand = make("div"), pose = createHand(hand, alone);
    const foe = make("i"); foe.textContent = roles.who[1]?.name + ", your rival"; foe.style.color = red; svg.append(...through, ...shape, burst, ...way, ...other, ...sign, ...aim); root.append(frame, veil, svg, hand, command, go, self, foe, band); document.head.append(style); document.body.append(root);
    return ui = { root, svg, command, band, go, self, shape, burst, way, other, through, aim, foe, sign, hand, pose, veil, frame, red };
  }
  const row = (what, why, more) => { if (rows.length < 60) rows.push({ game: name, what, ...(why && { why: String(why).slice(0, 60) }), ...more, ...(on && { uses, ms: Math.round(clock() - began) }) }); };
  // Skip stands over the first match. Afterwards the sign is one of those that the page around shows over the stopped game (./still.mjs).
  function name_it() { if (!button) return; button.textContent = on ? "Skip" : "?"; if (on) { const sign = draw("svg", { viewBox: "0 0 21 18", "aria-hidden": "true" }); sign.innerHTML = ONWARD; button.append(sign); } button.title = on ? "" : "Show me the move"; button.setAttribute("aria-label", on ? "Skip practice, start the match" : button.title); if (on) button.removeAttribute("data-sign"); else button.setAttribute("data-sign", "more"); }
  function help(now, live = false, copy = on) { drop(); hand = { from: now, turns: 0, live, copy: copy && !live && !!demo }; }
  // A hand that could be seen fades. One that had not come yet has nothing to fade.
  function leaves() { if (run && run.ms >= run.sign) gone = { at: clock() }; }
  // The copy goes, and the match itself is back.
  function stop() { const had = run, dreamt = dream; run = dream = seer = parked = null; trail = []; if (had?.demo) demo.end(); if (answer?.copy) answer = null; if (dreamt?.on) dreamt.it.end(); }
  function drop() { hand = null; stop(); }
  const looks = from => foresee({ ...threat, copy: (...now) => threat.copy(from(), ...now) });
  // The copies for that search are made at once, while the page is still loading, for they are its longest piece.
  function first() { drop(); stamp = shelf.stamp(); pressed = helped = false; if (!on) { wait = match(); sought = threat?.early ? looks(() => wait) : null; sought?.(0); spent = false; rest = slips = 0; } on = waits = true; uses = counts = 0; next = null; how = answer = words = null; leaving = later = 0; asked = false; began = acted = told = clock(); yours = 0; fresh = true; begin(wait); row("begin"); help(began); dream = goal ? { it: goal, is: "The goal", say: () => goal.say, goes: s => goes?.(s), ms: 0, ticks: 0, long: goal.ms } : null; name_it(); }
  // The last picture lies over the first one of what comes next, and fades.
  function melt() {
    try { const from = canvas(), box = from.getBoundingClientRect(), copy = make("canvas"); copy.width = from.width; copy.height = from.height; copy.getContext("2d").drawImage(from, 0, 0); copy.className = "melting"; Object.assign(copy.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" }); document.body.append(copy); requestAnimationFrame(() => requestAnimationFrame(() => { copy.style.opacity = 0; const fade = copy.getAnimations?.()[0]?.finished, gone = () => copy.remove(); if (fade) fade.then(gone, gone); else gone(); })); } catch { /* Then it is a cut. */ }
  }
  // From one picture to another that did not come from it.
  const cut = () => { if (night) woke = clock(); else melt(); };
  // How long all of the hand's turn takes. Once its try has worked, only until that was read.
  const whole = run => run.tried ? run.tried + YES : run.sign + TOUCH + run.long + (run.demo ? demo.after ?? AFTER : 400);
  // The hand's own try is judged as everybody's is.
  function tries(rows, s) {
    if (!s || run.tried) return; for (const [letter, x, y] of rows) if (letter === "d") run.how = press(x, y); else { moves(run.how, x, y); if (letter === "u") run.how.up = 1; }
    if (!run.how) return; ages(run.how); const v = judge(s, run.how); if (v?.step) run.how = halfway(run.how); if (v?.yes) { run.tried = run.ms; answer = { v, at: clock(), copy: true }; }
  }
  const quiet = which => { for (let i = notes.length - 1; i >= 0; i--) if (notes[i].mark && which(notes[i])) notes.splice(i, 1)[0].el?.remove(); };
  function leave(why) {
    row(why); drop(); pressed = false; on = false; words = answer = null; leaving = later = 0; name_it();
    // A phone that takes nothing knows it until the page around is closed.
    if (!shelf(stamp).set(key, 1)) (shelf.learnt ??= new Map()).set(key, stamp);
    cut(); done(wait); counts = idle = clock(); meet();
    next = onward ? { left: onward.times } : null; if (why === "done") open = []; // The match right after has enough with the move itself.
  }
  // How the rival scores is looked for, and shown while the match waits for the first touch.
  function meet() { ask(); if (threat) { const look = sought ?? looks(match), until = clock() + COUNTS + PATIENCE; seer = ms => look(share(ms)) ?? (clock() > until ? null : undefined); } sought = null; }
  // The match waits for the first touch, and says so.
  function ask() { words = { text: wake, until: Infinity }; }
  if (button) button.onclick = e => { e.stopPropagation?.(); if (on) leaving = -1; else { asked = true; help(clock()); if (words?.until === Infinity && !path(match())?.length) words = null; } }; // A move that this moment has no place for: the match goes on until it has one.
  name_it();

  // A step of the first match.
  function learns(s) {
    if (leaving || later) return; if (how) ages(how);
    const v = judge(s, how ?? press()); if (!v) return; const now = clock(); if (v.again) later = now + v.again;
    if (v.yes) { uses = v.all ? needs : uses + 1; row("right", v.yes, { alone: !helped }); helped = false; answer = { v, at: now, big: uses >= needs }; words = null; drop(); how = null; acted = told = now + (uses === 1 ? YES : 0); fresh = !!v.next; chime("yes", uses); if (v.all || uses >= needs) leaving = now + WAKE; }
    else if (v.step) { row("step", v.step); how = how && halfway(how); acted = told = now; if (!uses) { fresh = true; help(now + 250, true); } chime("step"); }
    else { row("wrong", v.no); words = { text: v.no, until: now + 2600, no: true, way: v.way, x: v.x, y: v.y }; how = null; if (later) drop(); else help(now + 350); told = now; chime("no"); }
  }
  // A step of a real match.
  function watches(s) {
    if (next && onward.did(s)) { next.left--; idle = clock(); if (next.left <= 0 && !onward.stuck && !onward.ever) next = null; }
    if (words?.holds && !words.holds(s)) words = null; // What it was about is over.
    const mine = shelf(stamp), at = idea => "idea:" + name + ":" + idea.id; open ??= ideas.filter(idea => !mine.get(at(idea), 0));
    const did = open.filter(idea => idea.did?.(s)); for (const idea of did) { mine.set(at(idea), 1); open.splice(open.indexOf(idea), 1); }
    const now = open.said ? null : open.find(idea => idea.when(s)); if (!now) return;
    mine.set(at(now), 1); open.splice(open.indexOf(now), 1); open.said = true; words = { text: now.text, until: clock() + 2600, holds: now.holds }; row("idea", now.text);
  }

  return {
    // While a framed picture is shown: the glass inside its line. A name of the game that is cut off by it says nothing.
    get frame() { return dream && { left: innerWidth * FRAME.side + FRAME.line, right: innerWidth * (1 - FRAME.side) - FRAME.line, top: innerHeight * FRAME.top + FRAME.line, bottom: innerHeight * (1 - FRAME.bottom) - FRAME.line }; },
    get on() { return on; }, rows, first, at: p => place(p.x, p.y, p.z),
    // Somebody who knows the game opens it again: the same hand shows the move in a copy, as often as "?" does, and is gone at the first touch.
    // Nobody asked for it, so nothing is told of it.
    remind() { asked = waits = true; help(clock(), false, true); hand.seen = true; },
    // Has this phone still to learn the game?
    get wanted() { return !learnt(); },
    // Does it tell somebody what to do? Then no other sign of the game should.
    get guides() { return on || !!hand || next?.left > 0; },
    // A match that begins with a touch: the page holds its clock while waiting is true, and says ask() where no first match went before.
    get waiting() { return !on && words?.until === Infinity; }, ask,
    // The same with the sight of the rival, for somebody who had no first match and has not met that yet. The page calls it before a match.
    meet,
    // Before the page takes a new finger, for the copy must not get it. No: there is no picture yet, so take none.
    hold() { if (on && waits) return false; if (on && (run?.tried || hand?.copy && hand.turns)) yours = clock() + YOURS; leaves(); stop(); return true; },
    // Once in every picture, before the page steps its match. Yes: the hand is showing the move in a copy, so
    // let the match itself wait.
    shows(s) {
      const now = clock(), ms = Math.min(100, now - (shown ?? now)); shown = now;
      if (waits) { waits = false; began = acted = told = now; const late = opens(); if (hand) hand.from = now + Math.max(SETTLE, late); if (dream && late > 0) { parked = { dream, at: now + late }; dream = null; } } // Where things are in the picture is known only once it was drawn.
      // While the hand is shown or nothing moves, and nobody tries, a little of each picture goes to the search for the rival's moment, tick by tick. Smooth
      // pictures come first: after a late one it rests, and after the second that it may have made late itself it is over until the band.
      strain = spent; spent = false; if (ms > OVERDUE) { rest = REST; if (strain) slips++; } else if (rest) rest--;
      if (sought && !rest && slips < 2 && on && !waits && !pressed && !dream && !leaving && !later && (hand || !how)) { spent = true; if (sought(EARLY, 1) !== undefined) slips = 2; } // Found: nothing more is spent.
      if (seer) { // Looked for under the band, and shown when that is gone. A phone too slow to find it soon after goes without, for the glass has no words meanwhile.
        const it = seer(ms); if (it === undefined || counts) return false; seer = null;
        if (it) { dream = { it: { top: threat.top, begin: () => threat.begin(it), step: () => threat.run(it), end: threat.end }, is: "Your rival", foe: true, say: () => threat.say(it), goes: () => threat.goes?.(it), ms: 0, ticks: 0, long: (threat.lead + threat.after) * TICK }; }
      }
      if (parked) { if (now < parked.at) return true; dream = parked.dream; parked = null; }
      if (dream) { // What it is all about comes first.
        if (!dream.on) { if (dream.it.begin() === false) return true; dream.on = true; } dream.ms += ms;
        if (dream.ms < dream.long) { for (; dream.ticks < dream.ms / TICK; dream.ticks++) dream.it.step(); }
        return true; // draw() ends it: a picture can be kept only once it was drawn.
      }
      if (hand?.turns && now < hand.from) return hand.copy; // Between two turns the match waits too.
      if (!hand || now < hand.from || leaving || later || pressed && !hand.live) { stop(); return false; }
      if (run) run.ms += ms;
      else {
        const way = path(s); if (!way?.length) return false;
        let lift = 0, i = 1; while (i < way.length && way[i].down) lift += way[i++].ms;
        run = { way, ms: 0, sign: hand.live || !you ? 0 : alone ? on && !hand.turns && named ? ALONE : 0 : SIGN[+!!hand.turns], lift, long: way.reduce((sum, p, i) => sum + (i ? p.ms : 0), 0), demo: hand.copy, ticks: 0, next: follower(way) };
        if (run.demo) demo.begin();
      }
      if (!hand.seen && run.ms > run.sign) { hand.seen = helped = true; row("hand"); } // It may have been called and never have come.
      if (run.demo) for (const due = (run.ms - run.sign - TOUCH) / TICK; run && run.ticks < due; run.ticks++) { const rows = run.next(); tries(rows, demo.step([...rows])); } // A page empties what it is given.
      return !!run.demo;
    },
    // Did the picture before this one give time to the early search? Then how long it took says nothing about the phone.
    strained() { return strain; },
    // Before the page steps its first match. Yes: a finger rests, so let the match wait.
    waits(s) { return on && !leaving && !later && !!how && !how.up && !how.pull && !!slow(s, how); },
    // What a finger did, in the game's own coordinates of the glass.
    touch(letter, x, y) {
      const now = clock(); counts = 0; idle = now; if (words?.until === Infinity) words = null;
      if (letter === "d") { if (!on && untouched) { untouched = false; const now = shelf.stamp(); if (now !== stamp) { stamp = now; if (open?.length) open = null; } } pressed = true; leaves(); drop(); asked = false; how = press(x, y); acted = now; if (on && !leaving) row("touch"); }
      if (letter === "u" || letter === "c") pressed = false; // Also when the try was judged under the finger.
      if (!how) return; const far = moves(how, x, y); if (far > 1) acted = now; if (hand?.live && (hand.moved = (hand.moved ?? 0) + far) > 16) drop();
      if (letter === "u" || letter === "c") { how.up = 1; acted = now; }
    },
    // After every step of what the page plays, the first match or a real one, but not of a copy. One call
    // for both: Unfell once forgot the one for the real match, and said its hint all match long.
    saw(s) { if (on) learns(s); else watches(s); },
    // Why somebody scored or lost, at the place where it happened: { x, y, z }, or a thing that has them. A cause is said only the first
    // times that this phone sees it, for afterwards the picture says it. No: it was not said. While stays() is true it does not fade. One word stands on the glass at a time: the last one, and no hint beside it.
    why(text, spot, colour = "#fff", { cause, times = 3, last = false, stays } = {}) {
      if (last) quiet(() => true); // What decides the race has the glass to itself, said or not.
      if (cause) { const mine = shelf(stamp), at = "why:" + name + ":" + cause, said = mine.get(at, 0); if (said >= times) return false; mine.set(at, said + 1); }
      for (let i = notes.length - 1; i >= 0; i--) if (!notes[i].mark) notes.splice(i, 1)[0].el?.remove(); notes.push({ text, spot, colour, stays, at: clock() }); return true;
    },
    // What it was worth, at a place that the game keeps free, and every time: a number is no word. The next one takes its place, and words down there cover it. pale: it was not the player's own doing.
    worth(text, spot, colour = "#fff", { pale = false, to } = {}) { quiet(n => n.pale === pale); notes.push({ text, spot, colour, pale, to, mark: true, at: clock() }); },
    // The page starts a match of its own choice.
    quit() { if (!on) return; drop(); sought = null; row("skip"); on = false; words = answer = null; leaving = later = 0; name_it(); },
    // A new match, also one of the first match itself, which keeps what it was when it began.
    hush() { open = null; if (!on) stamp = shelf.stamp(); untouched = true; for (const n of notes.splice(0)) n.el?.remove(); if (!on) { words = next = null; counts = 0; drop(); } },
    // After every picture, in the same frame.
    draw(s) {
      if (!on && !hand && !words && !next && !notes.length && !answer && !gate?.(s)?.stays) { if (seen) { seen = null; glassware().root.style.display = "none"; } return; }
      const now = clock(), g = glassware(); if (!seen) { seen = true; g.root.style.display = ""; }
      if (leaving && (leaving < 0 || now > leaving)) { leave(leaving < 0 ? "skip" : "done"); }
      if (dream?.on && dream.ms >= dream.long) { if (dream.foe) bare = now + GONE; cut(); stop(); acted = told = now; if (hand) hand.from = now + SETTLE; return; }
      if (on && !leaving && later && now > later) { later = 0; cut(); drop(); pressed = false; renew(uses, wait); how = null; acted = told = now; if (fresh) help(now + 100); return; }
      if (on && !leaving && !later && !hand) if (now - acted > HESITATE) help(now); else if (now - told > LOST) { fresh = true; told = now; if (!how) help(now); } // A try that is still going on is left alone. When nothing comes of it, that is hesitating.
      const noted = !on && notes.some(n => !n.mark && now - n.at < NOTED); if (noted && words) words.until = Math.max(words.until, now + 1200); // A hint waits until the note was read.
      if (words && now > words.until) words = null;
      if (next && !onward.say(s)) idle = now;
      if (counts && now > counts + COUNTS) counts = 0;
      const still = counts || seer || parked || now < bare; // While a page writes its name it has all the glass. Between the band and the sight of the rival nothing flashes up, and that is gone, frame, picture and words, before the match has words of its own.
      const text = still || noted && !dream && !(asked && hand) ? null : dream ? dream.say() : answer ? answer.v.yes : words?.text ?? (on && now < yours && !leaving && !later ? "Your turn!" : null) ?? (on && hand?.copy && hand.turns && !run && now < hand.from ? "Your turn!" : on && !leaving && (fresh || hand || steady) || asked && hand ? say(s) : next ? next.left <= 0 && onward.ever ? onward.ever(s) : (!onward.stuck || now - idle > (next.left > 0 ? HESITATE : LOST) ? onward.say(s) : null) : on && uses && !how && !leaving && !later ? "Once more!" : null);
      show(g.frame, !!dream); if (dream && g.frame.dataset.is !== dream.is) g.frame.dataset.is = dream.is; g.svg.style.clipPath = dream ? `inset(${INSET} round 24px)` : ""; // What is played there is a picture, and nobody's try. Nothing of it leaves the frame.
      const kind = text && answer ? answer.big ? "yes big" : "yes" : words?.no ? "no" : "", within = dream ? g.frame.offsetWidth - 34 : innerWidth - 12, look = [text, kind, within].join(); show(g.command, !!text);
      if (text && g.look !== look) { g.look = look; g.command.textContent = text; g.command.className = kind; g.size = fit(g.command, within); }
      show(g.band, !!counts); if (counts) { const u = (now - counts) / COUNTS, slide = calm ? 0 : soft(Math.min(1, u * 6)) - 1 + soft(Math.max(0, u * 6 - 5)); g.band.style.transform = `translateX(${(slide * 100).toFixed(1)}%)`; }
      // Under the disc while that is high up, and over it once it has come down.
      const disc = text && !dream && clear?.(s); const low = dream ? dream.it.top : disc?.top; let line = null; g.command.style.color = dream?.foe ? g.red : ""; if (disc?.r) { const high = g.command.offsetHeight || 40, under = disc.y + disc.r + 10, over = disc.y - disc.r - 10 - high; line = over < 6 || under < innerHeight * .35 ? under : over; }

      // On a small glass the words of the goal stay above the button.
      const top = line != null ? "0px" : low && button ? `min(${low}, ${(button.getBoundingClientRect().top - g.command.offsetHeight - 8).toFixed(1)}px)` : low ?? "";
      if (g.command.style.top !== top) g.command.style.top = top; // What follows the disc does so by its transform alone, which costs no layout.
      if (text) g.command.style.transform = `translate(-50%, ${(line ?? 0).toFixed(1)}px) scale(${g.size})`;
      const begins = () => line ?? g.command.offsetTop, finish = () => begins() + g.command.offsetHeight;

      // This is you, then the touch, the way, and the lift. A new turn starts from what the picture is then.
      if (run && run.ms > whole(run)) { const copy = run.demo; if (copy) cut(); stop(); hand.from = now + (copy ? TURN : SETTLE); if (++hand.turns > 1 && asked) { hand = null; asked = false; } } // The next turn is placed by a picture of the match itself, not by the last one of the copy.
      const t = run ? run.ms - run.sign : -1, me = run && run.sign && t < TOUCH + 250 ? you(s) : null;
      for (const it of g.sign) show(it, !!me && !alone); const mine = !!me && on && named && !hand.turns; show(g.self, mine);
      if (me) {
        const [x, y] = place(me.x, me.y, me.z), u = Math.min(1, run.ms / run.sign), r = calm ? 1 : 1 + (me.shape ? .4 : 1.15) * (1 - soft(Math.min(1, u * 1.6))) + (me.shape ? .02 : .07) * Math.sin(run.ms / 90), fade = Math.max(0, Math.min(1, (run.ms - (alone ? NAMED : 0)) / 160)) * Math.max(0, Math.min(1, (TOUCH + 250 - t) / 250));
        const words = mine && text && { left: innerWidth / 2 - g.command.offsetWidth * g.size / 2 - 2, right: innerWidth / 2 + g.command.offsetWidth * g.size / 2 + 2, top: begins(), bottom: finish() }, skip = mine && button?.getBoundingClientRect();
        if (mine && tag) { // As big as the picture allows, for on a small glass a word of one size would be nearer to other things.
          const [left, top] = place(0, 0), unit = (place(100, 0)[0] - left) / 100, size = Math.max(.6, Math.min(.85, unit * .9)), spot = tag(s, g.self.offsetWidth * size / unit, g.self.offsetHeight * .72 * size / unit), [x, y] = spot ? place(spot.x, spot.y) : [0, 0]; show(g.self, !!spot && free(x, y, g.self.offsetWidth * size / 2, g.self.offsetHeight * .72 * size / 2, [words, skip].filter(Boolean))); // Its letters fill so much of its line.
          g.self.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${size.toFixed(3)})`; g.self.style.opacity = fade;
        } else if (mine) {
          const all = me.shape ? me.shape.map(p => place(p.x, p.y, p.z)) : ROUND.map(([a, b]) => [x + a, y + b]), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
          const spot = room(g.self.offsetWidth / 2 + 6, g.self.offsetHeight / 2, run.stood, { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }, words, skip);
          show(g.self, !!spot); if (spot) { run.stood = spot[2]; g.self.style.transform = `translate(${spot[0].toFixed(1)}px,${spot[1].toFixed(1)}px) translate(-50%,-50%)`; g.self.style.opacity = fade; }
        }
        const points = joined(me.shape ? me.shape.map(p => place(p.x, p.y, p.z)).map(p => [x + (p[0] - x) * r, y + (p[1] - y) * r]) : ROUND.map(([a, b]) => [x + a * r, y + b * r]));
        g.sign.forEach((it, i) => set(it, { points, "stroke-width": i ? 4 : 9, opacity: fade }));
      }
      // What the move does: the thing goes on, and its ring and its line go with it, until the copy melts away.
      const it = dream?.on ? dream.goes(s) : run?.demo && t >= TOUCH ? goes?.(s) : null, ends = run ? whole(run) : 0; if (run && it === false) run.over ??= run.ms;
      const bright = dream?.on ? Math.max(0, Math.min(1, dream.ms / 250, (dream.long - dream.ms) / 300)) : run ? Math.max(0, Math.min(1, (t - TOUCH) / 250, (ends - run.ms) / 300, 1 - (run.ms - (run.over ?? run.ms)) / 300)) : 0;
      if (it) { const far = trail.length && place(it.x, it.y, it.z).map((v, i) => v - place(trail.at(-1).x, trail.at(-1).y, trail.at(-1).z)[i]); if (far && Math.hypot(...far) > innerWidth / 4) trail = []; // Something new, such as the next star.
        const last = trail.at(-1); if (!last || Math.hypot(it.x - last.x, it.y - last.y) > .01) trail.push({ x: it.x, y: it.y, z: it.z }); if (trail.length > 600) trail.splice(1, 1); }
      const drawn = trail.length > 1 && bright > 0 && (!alone || !!dream); for (const q of g.way) show(q, drawn);
      if (drawn) {
        const went = trail.map(p => place(p.x, p.y, p.z)), [x, y] = went.at(-1), round = it?.shape ? it.shape.map(p => place(p.x, p.y, p.z)) : ROUND.map(([a, b]) => [x + a * .7, y + b * .7]);
        const d = (it?.shape ? "" : "M" + joined(went)) + "M" + joined(round) + "Z"; // A thing with a form of its own goes without a line.
         for (const q of g.way) set(q, { d, opacity: bright }); set(g.way[1], { stroke: dream?.foe ? g.red : "#e9fbff" });
      }
      const waiting = !on && !still && !dream && words?.until === Infinity; show(g.go, waiting); // Under the words.
      if (waiting) { g.go.style.transform = `translate(-50%, ${(finish() + 8).toFixed(1)}px) scale(${fit(g.go)})`; g.go.style.opacity = calm ? 1 : .65 + .35 * Math.cos(now / 260); }
      const foe = waiting ? rival?.(s) : null; for (const q of g.other) show(q, !!foe); show(g.foe, !!foe);
      if (foe) { const [x, y] = place(foe.x, foe.y, foe.z), points = joined(foe.shape ? foe.shape.map(p => place(p.x, p.y, p.z)) : ROUND.map(([a, b]) => [x + a, y + b])), half = g.foe.offsetWidth / 2 + 6; for (const q of g.other) set(q, { points });
        g.foe.style.transform = at(x, waiting ? beside(y, begins(), finish() + 8 + g.go.offsetHeight) : y - 60, half);
      }
      // Where the move goes through. An arrow points into it when the last try went past it.
      const asks = text && !answer && !dream && words?.until !== Infinity, mark = gate && !on && !still && !waiting && !dream || asks ? gate?.(s) : null, hole = mark && (asks && !mark.colour || mark.stays) ? mark : null, points = hole && joined(hole.shape.map(p => place(p.x, p.y, p.z))); for (const q of g.through) { show(q, !!hole); if (hole) set(q, { points, opacity: calm ? 1 : .8 + .2 * Math.cos(now / 200) }); } if (hole && g.through.colour !== hole.colour) { g.through.colour = hole.colour; g.through.at(-1).style.stroke = hole.colour ?? ""; }
      const side = asks && later ? words?.way : 0; // Also where the opening is none any more, for the player is above it.
      for (const q of g.aim) show(q, !!side); if (side) { const [x, y] = place(words.x, words.y, words.z), points = joined([[x - 95 * side, y], [x, y], [x - 22 * side, y - 20], [x, y], [x - 22 * side, y + 20]]); for (const q of g.aim) set(q, { points }); }
      // The night falls before the picture starts over, and it is over soon after.
      const last = !night ? Infinity : Math.min(leaving > 0 ? leaving - now : Infinity, later && !leaving ? later - now : Infinity, run?.demo ? whole(run) - run.ms : Infinity, dream?.on ? dream.long - dream.ms : Infinity), dark = Math.max(1 - last / DUSK, 1 - (now - woke) / DAWN);
      show(g.veil, dark > 0); if (dark > 0) g.veil.style.opacity = soft(Math.min(1, dark));
      const left = !run && gone ? 1 - (now - gone.at) / FADE : 0; if (left <= 0) gone = null;
      show(g.hand, t >= 0 || left > 0);
      if (t < 0) g.hand.style.opacity = Math.max(0, left);
      else {
        const { way, lift } = run, ms = Math.max(0, t - TOUCH), k = WIDE / g.hand.offsetWidth, [ax, ay] = glass(way[0].x, way[0].y), at = along(way, Math.min(ms, lift - .01)) ?? way[0], point = p => { const [x, y] = glass(p.x, p.y); return [(x - ax) * k, (y - ay) * k]; };
        const line = way.slice(0, at.at ?? 1).map(point); line.push(point(at)); const [x, y] = line.at(-1);
        run.turn ??= turnFor(way.filter((p, i) => p.down || way[i - 1]?.down).map(p => glass(p.x, p.y)), 1 / k, innerHeight); // It never lies under the sign that stops the game.
        // The head points where the last stretch of the line went.
        let from = line.length - 2; while (from > 0 && Math.hypot(x - line[from][0], y - line[from][1]) < 12) from--;
        const dx = x - line[from][0], dy = y - line[from][1], far = Math.hypot(dx, dy) || 1;
        lay(g.hand, ax, ay); g.hand.style.opacity = Math.min(1, t / 120, Math.max(0, (lift + LIFT + 500 - ms) / 200));
        g.pose({ x, y, way: line, ahead: { x: dx / far, y: dy / far }, turn: run.turn, touch: 1 - (1 - Math.min(1, t / TOUCH)) ** 2, pulse: Math.min(1, ms / 500), up: Math.max(0, Math.min(1, (ms - lift) / LIFT)) });
      }

      // The answer: the line that did it lights up, a ring goes out from it, and the words say what it was.
      const age = answer ? (now - answer.at) / YES : 1; if (age >= 1) answer = null; const glow = text && !words ? lit?.(s) : null; for (const it of g.shape) show(it, !!(answer ? answer.v.shape : glow)); show(g.burst, !!answer && !alone);
      if (glow) { const points = joined(glow.map(p => place(p.x, p.y, p.z))); for (const it of g.shape) set(it, { points, opacity: calm ? .9 : .75 + .25 * Math.cos(now / 200) }); }
      if (answer) {
        const { v } = answer, [x, y] = place(v.x, v.y, v.z), fade = Math.min(1, (1 - age) * 3);
        set(g.burst, { cx: x, cy: y, r: calm ? 60 : 20 + (answer.big ? 210 : 90) * Math.sqrt(age), "stroke-width": Math.max(.1, (answer.big ? 12 : 6) * (1 - age)), "stroke-opacity": fade });
        const { shape } = v; if (shape) { const points = joined(shape.map(p => place(p.x, p.y, p.z))); for (const it of g.shape) set(it, { points, opacity: fade }); }
      }
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i]; if (n.stays?.()) n.at = Math.max(n.at, now - NOTED / 2); const old = (now - n.at) / (n.mark ? MARKED : NOTED); if (old >= 1 || n.mark && low && text) { n.el?.remove(); notes.splice(i, 1); continue; }
        if (!n.el) { n.el = make("i"); n.el.className = n.mark ? n.pale ? "pale" : "mark" : ""; n.el.textContent = n.text; n.el.style.color = n.colour; g.root.append(n.el); n.half = n.el.offsetWidth / 2 + 6; }
        const [x, y] = place(n.spot.x, n.spot.y, n.spot.z); n.el.style.opacity = Math.min(n.pale ? .75 : 1, (1 - old) * 4); const fly = n.to && !calm ? Math.max(0, old - .5) * 2 : 0, goal = fly ? n.to() : [0, 0], part = fly * fly * (3 - 2 * fly);
        n.el.style.transform = at(x + (goal[0] - x) * part, y - (calm ? 0 : 24 * Math.min(old, n.to ? .5 : 1)) * (1 - part) + (goal[1] - y) * part, n.half) + (fly ? ` scale(${(1 - .5 * part).toFixed(3)})` : "");
      }
    },
  };
}
