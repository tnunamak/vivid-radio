// The first match teaches the game. It is the same sea and the same rules, with nobody in it who can
// win yet. There is one command of at most three words, and a hand that shows the move at the place
// where it is made. The hand fades at a touch. It comes back when somebody hesitates, or after a try that
// did not work, and then it starts from there. The first right move shows in the picture alone what it
// did. The second, made without help, gets the big praise. Then the rival wakes, and the match that is
// recorded begins.
//
// The first match is a state of its own, made by the page, so the rules, the rivals and the recordings
// know nothing of it. What happened in it is told as short rows (`rows`), for the desk to pass on:
//
//   { game, what, why, uses, ms }   ms is the time since the first match began, uses the right moves so far.
//   what   begin, hand (it was shown), touch, wrong or step or right (why says the words), skip, done,
//          idea (a later match said one).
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
// wake     the words when the rival wakes, "Now beat orange!"
// say      s => the command for this moment.
// path     s => [{ x, y, down, ms }], where the hand goes now: down is a finger on the glass. Or null.
// judge    (s, how) => null, or one of
//            { yes, x, y, shape }  it worked. yes says what did it, shape is the line that did. all: and that was everything
//            { step }              half of it worked, and say() has the other half now
//            { no, x, y }          it did not, and no names what was missing, in three words
//          again: ms, with yes or no, asks renew() for a fresh start after that time.
//          x, y and shape may be getters, where the thing moves on while its answer is shown.
//          how.up is how many ticks the finger has been off the glass, how.far is how far it went,
//          how.still how many ticks it has rested.
// place    (x, y, z) => [x, y] on the page, for what is in the picture. glass does so for the hand.
// begin    () => {} the page puts the first match on. done() puts the real one on.
// renew    uses => {} the page puts a fresh start of the first match on.
// ideas    [{ id, text, when, did }], what later matches teach, in order. when(s) is the moment one is
//          good for something, and then its few words are said. did(s) sees somebody do it unasked, and
//          then nobody has to say it. A match teaches one new idea at most, and
//          the one right after the first match none.
// needs    how many right moves wake the rival.
import { keep } from "./keep.mjs";
import { shelfOf } from "./shelf.mjs";

const SVG = "http://www.w3.org/2000/svg", HESITATE = 3000, LOST = 7000, YES = 1500, WAKE = 1500, FADE = 300;
const LOOK = `
.lesson{position:fixed;inset:0;z-index:6;pointer-events:none;overflow:hidden;margin:0;padding:0;font:800 34px/1.1 system-ui,sans-serif;letter-spacing:0;text-align:center;color:#fff}
.lesson svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke-linecap:round;stroke-linejoin:round}
.lesson b,.lesson i{position:absolute;left:0;top:0;width:max-content;max-width:94vw;font-style:normal;font-weight:800;white-space:nowrap;color:#fff;paint-order:stroke;-webkit-text-stroke:7px #06131f;text-shadow:0 2px 10px #06131fb0}
.lesson b{left:50%;top:var(--say,17%);transform:translateX(-50%);font-size:min(38px,10vw)}
.lesson b.no{color:#ffd9a8}
.lesson i{font-size:26px;-webkit-text-stroke-width:6px}
.lesson i.yes{font-size:min(44px,11.5vw);color:#fff3a6}
.lesson [hidden]{display:none}
.melting{position:fixed;z-index:4;pointer-events:none;transition:opacity .6s linear}
#how{min-width:44px;font-weight:700}`;
const make = tag => document.createElement(tag);
const draw = (tag, facts) => { const it = document.createElementNS(SVG, tag); set(it, facts); return it; };
const set = (it, facts) => { for (const [k, v] of Object.entries(facts)) it.setAttribute(k, v); };
const show = (it, on) => { it.style.display = on ? "" : "none"; };
const line = points => points.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
const soft = u => u * u * (3 - 2 * u);

// Where the hand is at this time of its way, and whether it touches the glass.
export function along(path, ms) {
  let i = 1; while (i < path.length && ms >= path[i].ms) ms -= path[i++].ms;
  if (i >= path.length) return null;
  const a = path[i - 1], b = path[i], u = b.ms ? ms / b.ms : 1, v = b.even ? u : soft(u);
  return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v, down: !!a.down, at: i };
}

export function createLesson({ name, canvas, wake, say, path, judge, place, glass = place, begin, done, renew = () => {}, chime = () => {}, calm = false, ideas = [], needs = 2, clock = () => performance.now() }) {
  let around; try { around = parent !== self && parent.shelf; } catch { /* Somebody else's page. */ }
  const shelf = around || shelfOf(keep), key = "learnt:" + name, rows = [], button = document.querySelector("#how"), notes = [];
  let on = false, uses = 0, began = 0, told = 0, acted = 0, how = null, fresh = true, hand = null, words = null, answer = null, leaving = 0, later = 0, asked = false, helped = false, ui = null, seen = null, spot = null, gone = null, open = null;
  const learnt = () => !!shelf(shelf.stamp()).get(key, 0);
  // The elements are made when they are first needed, so that whoever knows the game never waits for them.
  function glassware() {
    if (ui) return ui; const style = make("style"); style.textContent = LOOK;
    const root = make("div"), svg = draw("svg", { "aria-hidden": "true" }), command = make("b"), yes = make("i"); root.className = "lesson"; command.setAttribute("role", "status"); yes.className = "yes";
    const shape = [draw("polyline", { stroke: "#06131f", "stroke-width": 11, "stroke-opacity": .5 }), draw("polyline", { stroke: "#fff3a6", "stroke-width": 5 })], burst = draw("circle", { stroke: "#fff3a6" });
    const way = [draw("polyline", { stroke: "#06131f", "stroke-width": 11, "stroke-opacity": .55 }), draw("polyline", { stroke: "#fff", "stroke-width": 5, "stroke-dasharray": "1 11" })], done = draw("polyline", { stroke: "#fff", "stroke-width": 5 });
    const press = draw("circle", { r: 23, fill: "#fff", "fill-opacity": .3, stroke: "#fff", "stroke-width": 3 });
    // A pointing hand with its fingertip at 0, 0.
    const finger = draw("path", { fill: "#fff", stroke: "#06131f", "stroke-width": 2.6, d: "M-6 2C-6-6 6-6 6 2V25C7 20 16 20 17 26C19 23 26 24 27 30C30 28 36 30 36 36V52C36 66 28 74 15 74H8C-1 74-6 69-10 62L-22 42C-25 36-17 31-12 36L-6 43Z" });
    svg.append(...shape, burst, ...way, done, press, finger); root.append(svg, command, yes); document.head.append(style); document.body.append(root);
    return ui = { root, command, yes, shape, burst, way, done, press, finger };
  }
  const row = (what, why, more) => { if (rows.length < 60) rows.push({ game: name, what, ...(why && { why: String(why).slice(0, 60) }), ...more, uses, ms: Math.round(clock() - began) }); };
  function name_it() { if (button) { button.textContent = on ? "Skip" : "?"; button.setAttribute("aria-label", on ? "Skip to the match" : "Show me the move"); } }
  function help(now) { hand = { from: now, path: null }; helped = true; row("hand"); }
  function first() { on = true; uses = 0; how = answer = words = null; leaving = later = 0; asked = false; began = acted = told = clock(); fresh = true; begin(); row("begin"); help(began); name_it(); }
  // The last picture lies over the first one of what comes next, and fades.
  function melt() {
    try { const from = canvas(), box = from.getBoundingClientRect(), copy = make("canvas"); copy.width = from.width; copy.height = from.height; copy.getContext("2d").drawImage(from, 0, 0); copy.className = "melting"; Object.assign(copy.style, { left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px" }); document.body.append(copy); requestAnimationFrame(() => requestAnimationFrame(() => { copy.style.opacity = 0; })); setTimeout(() => copy.remove(), 800); } catch { /* Then it is a cut. */ }
  }
  function leave(why) {
    row(why); on = false; hand = words = answer = null; leaving = later = 0; shelf(shelf.stamp()).set(key, 1); name_it();
    melt(); done(); words = { text: wake, until: Infinity };
    if (why === "done") open = []; // The match right after has enough with the move itself.
  }
  if (button) button.onclick = e => { e.stopPropagation?.(); if (on) leaving = -1; else { asked = true; help(clock()); } };
  name_it();

  return {
    get on() { return on; }, rows, first,
    // Has this phone still to learn the game?
    get wanted() { return !learnt(); },
    // What a finger did, in the game's own coordinates of the glass.
    touch(letter, x, y) {
      const now = clock(); if (words?.until === Infinity) words = null;
      if (letter === "d") { gone = hand && spot && { ...spot, at: now }; hand = null; asked = false; how = { up: 0, far: 0, still: 0, x, y }; acted = now; if (on && !leaving) row("touch"); }
      if (!how) return; const far = Math.hypot(x - how.x, y - how.y); how.far += far; how.x = x; how.y = y; if (far > 1) { acted = now; how.still = 0; } if (hand && (hand.moved = (hand.moved ?? 0) + far) > 16) hand = null;
      if (letter === "u" || letter === "c") { how.up = 1; acted = now; }
    },
    // After every step of the first match.
    saw(s) {
      if (!on || leaving || later) return; if (how) { how.still++; if (how.up) how.up++; }
      const v = judge(s, how ?? { up: 0, far: 0, still: 0 }); if (!v) return; const now = clock(); if (v.again) later = now + v.again;
      if (v.yes) { uses = v.all ? needs : uses + 1; row("right", v.yes, { alone: !helped }); helped = false; answer = { v, at: now, big: uses >= needs }; words = null; hand = null; how = null; acted = told = now + (uses === 1 ? YES : 0); fresh = false; chime("yes", uses); if (v.all || uses >= needs) leaving = now + WAKE; }
      else if (v.step) { row("step", v.step); how = { ...how, far: 0, still: 0 }; acted = told = now; if (!uses) { fresh = true; help(now + 250); } chime("step"); }
      else { row("wrong", v.no); words = { text: v.no, until: now + 2600, no: true }; how = null; if (later) hand = null; else help(now + 350); told = now; chime("no"); }
    },
    // After every step of a real match.
    watch(s) {
      if (on) return; const mine = shelf(shelf.stamp()), at = idea => "idea:" + name + ":" + idea.id; open ??= ideas.filter(idea => !mine.get(at(idea), 0));
      const did = open.filter(idea => idea.did?.(s)); for (const idea of did) { mine.set(at(idea), 1); open.splice(open.indexOf(idea), 1); }
      const now = open.said ? null : open.find(idea => idea.when(s)); if (!now) return;
      mine.set(at(now), 1); open.splice(open.indexOf(now), 1); open.said = true; words = { text: now.text, until: clock() + 2600 }; row("idea", now.text);
    },
    // Why somebody scored, at the place where it happened: { x, y, z }, or a thing that has them.
    why(text, spot, colour = "#fff") { notes.push({ text, spot, colour, at: clock() }); if (notes.length > 4) notes.shift().el?.remove(); },
    // The page starts a match of its own choice.
    quit() { if (!on) return; row("skip"); on = false; hand = words = answer = null; leaving = later = 0; name_it(); },
    // A new match.
    hush() { open = null; for (const n of notes.splice(0)) n.el?.remove(); if (!on) { words = null; hand = null; } },
    // After every picture, in the same frame.
    draw(s) {
      if (!on && !hand && !words && !notes.length && !answer) { if (seen) { seen = null; glassware().root.style.display = "none"; } return; }
      const now = clock(), g = glassware(); if (!seen) { seen = true; g.root.style.display = ""; }
      if (leaving && (leaving < 0 || now > leaving)) { leave(leaving < 0 ? "skip" : "done"); }
      if (on && !leaving && later && now > later) { later = 0; melt(); renew(uses); how = null; acted = told = now; if (fresh) help(now + 100); return; }
      if (on && !leaving && !later && !hand) if (now - acted > HESITATE) help(now); else if (now - told > LOST) { fresh = true; told = now; if (!how || how.up) help(now); }
      if (words && now > words.until) words = null;
      const text = words?.text ?? (on && !leaving && (fresh || hand) || asked && hand ? say(s) : null);
      show(g.command, !!text); if (text && g.command.textContent !== text) g.command.textContent = text; g.command.className = words?.no ? "no" : "";

      // The hand goes its way, waits, and starts again from what the picture is then.
      let at = null; const t = hand ? now - hand.from : -1;
      if (hand && t >= 0) {
        if (!hand.path || t > hand.long) { if (hand.path && asked && ++hand.turns > 1) { hand = null; asked = false; } else { hand.path = path(s); hand.from = now; hand.turns ??= 0; hand.long = (hand.path ?? []).reduce((sum, p, i) => sum + (i ? p.ms : 0), 0) + 650; } }
        if (hand?.path) { const ms = now - hand.from, full = hand.long - 651; at = along(hand.path, Math.min(full, calm ? (ms % 1400 < 500 ? 0 : full) : ms)) ?? { ...hand.path.at(-1) }; }
      }
      const pressed = at && hand.path.filter(p => p.down || p.end).map(p => glass(p.x, p.y)), far = pressed?.length > 1;
      for (const w of g.way) { show(w, far); if (far) set(w, { points: line(pressed) }); }
      // A touch lets the hand fade where it was.
      const left = !at && gone ? 1 - (now - gone.at) / FADE : 0; if (left <= 0) gone = null; g.finger.style.opacity = at ? 1 : Math.max(0, left); spot = at && { x: at.x, y: at.y }; if (left > 0) { const [x, y] = glass(gone.x, gone.y); set(g.finger, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }); }
      show(g.finger, !!at || left > 0); show(g.press, !!at?.down); show(g.done, far);
      if (at) { const [x, y] = glass(at.x, at.y), past = hand.path.slice(0, at.at).filter(p => p.down).map(p => glass(p.x, p.y)); if (past.length) past.push([x, y]); if (far) set(g.done, { points: line(past) }); set(g.finger, { transform: `translate(${x.toFixed(1)} ${(at.down ? y : y - 15).toFixed(1)})` }); set(g.press, { cx: x, cy: y }); }

      // The answer: the line that did it lights up, a ring goes out from it, and the words say what it was.
      const age = answer ? (now - answer.at) / YES : 1; if (age >= 1) answer = null; show(g.yes, !!answer?.big); for (const it of g.shape) show(it, !!answer?.v.shape); show(g.burst, !!answer);
      if (answer) {
        const { v } = answer, [x, y] = place(v.x, v.y, v.z), fade = Math.min(1, (1 - age) * 3), grow = calm ? 1 : 1 + .7 * Math.exp(-age * 16);
        if (answer.big) { g.yes.textContent = v.yes; g.yes.style.opacity = fade; const w = innerWidth, wide = g.yes.offsetWidth / 2 + 8;
        g.yes.style.transform = `translate(${Math.max(wide, Math.min(w - wide, x)).toFixed(1)}px,${Math.max(80, Math.min(innerHeight - 90, y - 70)).toFixed(1)}px) translate(-50%,-50%) scale(${Math.min(grow, Math.max(1, (w - 12) / g.yes.offsetWidth)).toFixed(3)})`; }
        set(g.burst, { cx: x, cy: y, r: calm ? 60 : 20 + (answer.big ? 210 : 90) * Math.sqrt(age), "stroke-width": Math.max(.1, (answer.big ? 12 : 6) * (1 - age)), "stroke-opacity": fade });
        const { shape } = v; if (shape) { const points = line(shape.map(p => place(p.x, p.y, p.z))); for (const it of g.shape) set(it, { points, opacity: fade }); }
      }
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i], old = (now - n.at) / 1700; if (old >= 1) { n.el?.remove(); notes.splice(i, 1); continue; }
        if (!n.el) { n.el = make("i"); n.el.textContent = n.text; n.el.style.color = n.colour; g.root.append(n.el); n.half = n.el.offsetWidth / 2 + 6; }
        const [x, y] = place(n.spot.x, n.spot.y, n.spot.z); n.el.style.opacity = Math.min(1, (1 - old) * 4); n.el.style.transform = `translate(${Math.max(n.half, Math.min(innerWidth - n.half, x)).toFixed(1)}px,${Math.max(90, Math.min(innerHeight - 80, y - (calm ? 0 : 24 * old))).toFixed(1)}px) translate(-50%,-50%)`;
      }
    },
  };
}
