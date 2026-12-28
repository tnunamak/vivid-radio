import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { asked, ladder } from "../../kit/shelf.mjs";
import { colours, lineup, names } from "./coats.mjs";
import { oceanSound } from "./sound.mjs";
import { prepare } from "./voices.mjs";
import { flights } from "./flights.mjs";
import { rides } from "./hoard.mjs";
import { reel } from "./reel.mjs";
import { RIVALS, launch, learned, mercy, named, start, step } from "./rules.mjs";
import { carries } from "./carry.mjs";
import { point } from "./water.mjs";
import { rest, shoal } from "./shoal.mjs";
import { TIDES as RULED } from "./ring.mjs";
import { createView } from "./view.mjs";
import { onGlass, onPicture, onWater } from "./lens.mjs";
import { clearance, CLEAR, PULL } from "./hint.mjs";
import { firstPress, tempo } from "./pace.mjs";
import { createHand, place } from "../../kit/hand.mjs";
import { teacher } from "./teacher.mjs";
import { after as settle, tideOf, ended, careers, change, choices, closest, lost, moment, open, watched, witness } from "./career.mjs";
import { again, banner, button, carried, door, ENDED, feat, feats, gifts, next, season, target } from "./card.mjs";
import { clock, diary, FIELD, plain, said as compared, seedOf, shade, today } from "./daily.mjs";
import { tally } from "./letters.mjs";
import { figures } from "./figures.mjs";
import { closing, head } from "./closing.mjs";
import { visitor } from "./visitor.mjs";

const canvas = document.querySelector("canvas");
const press = document.querySelector("#press");
const pose = createHand(press);
const params = new URLSearchParams(location.search);
const calm = params.has("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = createView(canvas, params, calm);
const teach = teacher(view, calm);
const sound = oceanSound(), speaker = document.querySelector("#speaker");
let visible = !document.hidden, graphics = true, active = visible;
let muted = params.has("quiet");
try { muted ||= localStorage.getItem("second-splash:mute") === "1"; } catch { /* Private window. */ }
function volume() {
  speaker.setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
  speaker.classList.toggle("off", muted);
  sound.on(!muted && active);
}
volume();
speaker.onclick = () => {
  muted = !muted;
  volume();
  if (!muted) sound.ready();
  try { localStorage.setItem("second-splash:mute", muted ? "1" : "0"); } catch { /* This visit only. */ }
};
const end = document.querySelector("#end"), outputs = [...document.querySelectorAll("output")];
const draw = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
const mode = params.has("solo") ? "solo" : "rival";
// Whether gold is carried home. In a page around that was opened before there were homes it is not, for that one would
// write the race down without them, and then it is another race.
const homes = asked();
const fixed = params.has("level") || mode === "solo";
// An empty shelf means a first race. Even a loss leaves a level of at least one.
const climbed = () => ladder("secondsplash", { from: 0, most: RIVALS.length, falls: true }), levels = fixed ? null : climbed();
const preset = clamp(parseInt(params.get("level")) || 1, 1, RIVALS.length);
let upcoming = draw();
// used: how many entries of the finger the race has taken. shown: the winning leap, while it is seen once more.
let s, log, used, shown = null, reshown = false, rode = 0, pointer, anchor, then, debt, tape, finished, seen, readyAt, idle;
// How the finger of this visit aims, as far as the last race has learned it.
let habit;
// Seconds for which the race stands still when gold is robbed from White or by
// him: long until he has SEEN it so often in his life, then only a wink. blink:
// what is left of it. robs: how many he has seen. A recording begins with none.
const SEEN = 3, LONG = .5, SHORT = .15;
let blink = 0, robs = 0;
// The name stands over the first race of a visit, and the first tape.
let opening = true, taped = null;
// What has been won between races. A set level is practice and keeps none.
const kept = careers(fixed ? null : "secondsplash"), race = witness();
const find = q => document.querySelector(q), home = find("#home"), coat = find("#coat"), daily = find("#daily");
let career, coming = preset, tide = 1;
// Today's water. day: its date, while it is the one being swum.
const pages = diary(fixed ? null : "secondsplash:today", homes);
let day = !fixed && params.has("today") ? today() : null, best = null, ghost = null;
// Somebody has just gone to today's water or back, and sees where he is.
let entered = false;
// The last tide has just been won, and the next touch goes to today's water.
let onward = false;
// Somebody who has never played came by a link to today's water. He first swims the race that
// everybody begins with, and the next touch goes to today's water.
let awaited = false;
// Whether he has won anything yet.
const won = c => c.beaten || c.feats.length || c.season > 1;
// Whether the race on the glass is one of today's water, and for which date
// the words around it were written.
let dated = false, written = today(), result = null;
// The race of the season he has come to, also while he swims somewhere else.
let standing = preset;
const timed = it => it && { ...it, time: clock(it.ticks) };
const strip = () => day ? banner(timed(best), timed(pages.old(day))) : season(career, s.players.length - 1);
const close = closing(view, calm), leap = reel(calm);
// Who comes by from another game, and the sign to follow it there.
const trail = (() => { try { return parent !== self && parent.trail || null; } catch { return null; } })();
const passer = visitor(fixed ? null : "secondsplash:visitor", fixed ? null : trail, calm), sign = find("#follow");
// Followed: since when the picture sinks after it, on the clock of the pictures.
let sinking = false, dived = null, spotted = null, called = 0, leans = 0, touched = false;
// The serpent itself is the sign: its head can be touched, and the word is at its mouth.
function spot(at) {
  if (spotted && spotted.x === at.x && spotted.y === at.y && spotted.metre === at.metre) return;
  spotted = at; for (const [side, far] of Object.entries(head(at))) sign.style[side] = far + "px";
}
sign.addEventListener("pointerdown", () => { touched = true; });
for (const type of ["pointerup", "pointercancel", "pointerleave"]) sign.addEventListener(type, () => { touched = false; });
sign.onclick = () => {
  if (sinking) return;
  sinking = true;
  if (!calm) { document.body.classList.add("sinking"); sound.on(false); }
  // The other game loads under the picture while it sinks.
  passer.follow(Date.now());
};
// In the frame of the list its signs, pause and "All games", stand in the lowest row.
document.body.classList.toggle("framed", (globalThis.parent ?? globalThis) !== globalThis);
let thumb = null; // Where the finger is on the glass.
function held() {
  if (!tape) return pointer === null ? null : thumb;
  const [, key, x, y] = log.at(-1) ?? [];
  return key === "d" || key === "m" ? onGlass(x, y, canvas.clientWidth, canvas.clientHeight) : null;
}

const flying = flights(find("#flights"), who => numbers.target(who, s.score), calm);
const numbers = figures(outputs, calm), header = find("header");
// The gold on its way, and the numbers, which wait for it.
function count(tick) {
  flying.draw(tick, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // Where gold is brought home, the places there are the number.
  if (s.mode === "solo" || s.home) return;
  numbers.show(s.score, flying.due);
  header.classList.toggle("through", numbers.over(s, view.screen, w, h));
}

function score(catches = []) {
  document.body.classList.toggle("crowd", s.players.length > 2);
  outputs.forEach((out, i) => {
    const held = carried(s, i);
    out.hidden = s.mode === "solo" || i >= s.players.length;
    if (out.hidden) return;
    if (i) out.style.color = colours[i];
    out.setAttribute("aria-label", names[i] + " " + s.score[i] + (held ? ", holding a catch" : ""));
  });
  numbers.reset();
  // The gold of a catch goes from the mouth to the number. A stolen one first rides home to the thief.
  // A catch on a throw of the own wave counts twice.
  if (!s.over && !s.home) for (const e of catches) if (e.who !== null) flying.send(e.who, () => view.mouth(e.who), e.second ? 2 : 1, s.tick, e.stolen && !calm ? rides(s, s.events.find(q => q.kind === "spill" && q.meal && q.n === e.n && q.from === e.who)) : 0);
  end.hidden = !s.over;
  if (s.over) {
    flying.reset();
    const other = s.winner === 0 ? Math.max(...s.score.slice(1)) : s.score[0];
    const best = s.winner || Math.max(1, s.score.indexOf(other, 1));
    // Over the numbers, who has won.
    find("#won").textContent = s.winner ? names[s.winner] + " wins" : tape ? "White wins" : "You win";
    find("#won").style.color = s.winner ? colours[s.winner] : "";
    find("#score").innerHTML = tally(s.score[0], s.score[best], colours[best]);
    find("#score").setAttribute("aria-label", names[s.winner] + " won " + s.score[s.winner] + "–" + other);
    // A win brings a bigger field. A close loss keeps the same race.
    if (!tape) {
      // Today's water is a race beside the season and moves nothing in it.
      if (!day) {
        coming = clamp(s.level + (s.winner === 0 ? 1 : s.score[0] < 3 ? -1 : 0), 1, RIVALS.length);
        levels?.reach(coming);
        if (s.winner !== 0 && s.level < 3) teach.forget();
      }
    }
    finished = performance.now();
  }
}

// The race is over: say the best thing that happened in it, and what it won.
function card() {
  if (day && !tape) return daycard();
  // Another page of the game may have won something during this race.
  const r = race.read, was = tape ? career : kept.latest(standing), { career: now, news } = settle(was, r), best = moment(r, was.said, was.told);
  end.querySelector("strong").textContent = tape ? watched(best.line) : best.line;
  find("#feat").innerHTML = tape ? "" : feat(closest(open(was, s.level), r, news.feats));
  const last = !tape && ended(now) && !ended(was);
  onward = last || !tape && awaited;
  document.body.classList.toggle("onward", onward);
  if (last) end.querySelector("strong").textContent = ENDED;
  // Who has nobody left to meet sees the hardest of this race again.
  const guest = tape || onward ? null : ended(now) ? names.indexOf(r.rival) : now.beaten + 1;
  find("#who").innerHTML = tape ? "" : onward ? target(timed(pages.load(today()))) : ended(now) ? again(r, guest) : next(now, RIVALS[coming - 1]);
  if (guest) find("#port").style.setProperty("--dye", colours[guest]);
  find("#gift").textContent = tape ? "" : gifts(news.looks, now.look);
  close.begin(s, guest, !tape && news.looks.length > 0);
  if (tape) return;
  // After the last night the sun comes up over the first water.
  if (!fixed && (last || tideOf(now) > tide)) view?.leave(last ? 1 : tideOf(now));
  career = kept.save({ ...now, said: best.said, told: best.told, skills: [...now.skills, ...teach.skills] });
  if (news.looks.length) view?.wear(career.look, true);
  wardrobe(true);
}
function daycard() {
  result = pages.after(day, s, log.slice());
  career = kept.latest(standing);
  best = result.best ? result.now : result.was;
  verdict();
  find("#feat").innerHTML = "";
  find("#gift").textContent = "";
  close.begin(s, null, false);
  wardrobe(true);
}
// What the race was, and what there is to beat in the next one. After
// midnight that is another lagoon.
function verdict() {
  const still = day === today();
  end.querySelector("strong").textContent = compared(result, still) ?? moment(race.read, "").line;
  find("#who").innerHTML = target(timed(still ? best : pages.load(today())));
}
// Midnight has passed over a page on which nobody is racing.
function dawn() {
  if (tape || !s.over && log.length || written === today()) return;
  written = today();
  if (day && !s.over) {
    // The new water comes in behind the open season.
    const { open: reading } = close;
    reset(following());
    return reading && sheet(true);
  }
  if (day) verdict();
  else if (onward) find("#who").innerHTML = target(timed(pages.load(today())));
  wardrobe(!coat.hidden);
}
// The whole season and all the open feats, behind the badge with the fins.
function sheet(shown) {
  close.open = shown;
  home.classList.toggle("whole", shown);
  home.hidden = !shown && !((opening || entered) && !s.tick);
  // From today's water he sees his own place in the season.
  const place = day ? standing : s.over ? coming : s.level;
  home.innerHTML = !shown ? strip() : season(career, day || s.over ? RIVALS[place - 1] : s.players.length - 1) + feats(open(career, place));
}
// Coats are changed between races, on the fish itself.
function wardrobe(shown) {
  coat.hidden = !shown || !!tape;
  if (!coat.hidden) coat.innerHTML = button(career);
  // Who has not won anything yet has a first race to learn, and no second place to go.
  daily.hidden = coat.hidden || fixed || !day && !won(career);
  if (daily.hidden) return;
  daily.innerHTML = door(!!day, !!pages.load(today()));
  daily.setAttribute("aria-label", day ? "Back to the season" : "Today's water: the same lagoon for everybody");
}
coat.onclick = () => {
  if (!close.open) return sheet(true);
  if (choices(career) < 2) return sheet(false);
  career = kept.save(change(kept.latest(standing)));
  view.wear(career.look);
  wardrobe(true);
};

daily.onclick = () => {
  day = day ? null : today();
  entered = true;
  reset(day ? seedOf(day) : upcoming);
};
// The race after this one. Another day has another lagoon.
const following = () => {
  if (onward) { day = today(); entered = true; }
  return day ? seedOf(day = today()) : upcoming;
};

// Has the recording switch moved since the last race? The first race of
// a visit counts too. Asking ladder twice would hide the answer.
const switched = () => levels ? levels.look() !== undefined : !s;

const taken = recording => ({ league: 0, ...recording });
function reset(seed, recording = null, fresh = !recording && switched()) {
  sound.reset();
  const saved = recording ? null : levels?.anew();
  if (s && !tape && !dated) habit = learned(s);
  // Nothing goes along from one side of the recording switch to the other.
  if (fresh) habit = undefined;
  standing = recording?.level || saved || preset;
  const level = day ? FIELD : standing;
  // The career says which tide it is, and the tide belongs to the race and its recording.
  career = kept.load(standing);
  tide = recording ? recording.tide ?? 1 : day ? 1 : fixed ? clamp(parseInt(params.get("tide")) || 1, 1, RULED) : tideOf(career);
  // Who loses the same race again and again meets rivals that rest longer.
  // Today's water is the same for everybody.
  s = start(seed, recording ? taken(recording) : day ? { mode, level, home: homes } : { mode, level, home: homes, habit, tide, mercy: mercy(lost(career, level)) });
  lineup(!!s.home);
  dated = !!day && !recording;
  if (dated) awaited = false;
  written = today();
  best = dated ? pages.load(day) : null;
  ghost = best && shade(best);
  document.body.classList.toggle("today", dated);
  document.body.classList.toggle("homes", !!s.home);
  blink = 0; robs = recording ? 0 : career.robs;
  used = 0; shown = null; reshown = false; rode = 0; leap.reset(); log = []; pointer = null; then = undefined; debt = 0; tape = recording;
  readyAt = performance.now(); idle = seen = 0;
  if (upcoming === seed) {
    upcoming = draw();
    if (upcoming === seed) upcoming ^= 1;
  }
  if (recording) taped ??= recording.log;
  race.reset(); close.reset(); flying.reset();
  onward = false; document.body.classList.remove("onward");
  // A tape is swum in the plain coat, on whatever phone it is shown.
  view?.wear(recording ? {} : career.look);
  home.hidden = !!recording || !(opening || entered) || !(won(career) || day);
  passer.reset(!!recording);
  home.classList.remove("whole");
  if (!home.hidden) home.innerHTML = strip();
  wardrobe(!home.hidden);
  // Each side of the switch has its own level, and so its own lesson.
  const named = recording ? recording.log === taped : opening;
  teach.reset(s, { level: standing, fresh: recording ? 1 : fresh ? 2 : null, knows: tide > 1 || !recording && career.season > 1, taught: !recording || named, skills: recording ? [] : career.skills });
  // The shown hand needs its way free, so the words are few and stand above it.
  home.classList.toggle("brief", teach.shows);
  view?.reset(s, recording || mode === "solo" ? null : day ? seed : upcoming, named, tide);
  view?.beside(ghost);
  score();
}
// Who has won every tide comes back to today's water. The nights are behind its other door.
if (!fixed && ended(kept.load(preset))) day ??= today();
// It is asked beside levels, which still has to say that the first race of a visit is one.
if (day && !climbed().anew() && !won(kept.load(preset)) && !pages.load(day) && !pages.old(day)) { day = null; awaited = true; }
reset(day ? seedOf(day) : Number(params.get("seed") ?? draw()) | 0);
document.querySelector("#restart").onclick = () => reset(day && !tape ? following() : s.seed);
function enqueue(key, x, y) {
  if (s.over) return;
  log.push([s.tick, key, x, y]);
}
function send(key, e) {
  if (key === "d") {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    anchor = { x: e.clientX, y: e.clientY, at: onPicture(e.clientX, e.clientY, w, h), gain: 400 / Math.min(w, h), aspect: w / h };
  }
  const bank = onWater(e.clientX - anchor.x, e.clientY - anchor.y, anchor.aspect);
  enqueue(key, tenth(anchor.at.x + bank.x * anchor.gain), tenth(anchor.at.y + bank.y * anchor.gain));
}
canvas.onpointerdown = e => {
  if (!active || sinking || pointer !== null || e.button !== 0) return;
  // The first touch passes the leap that is seen once more, and does nothing else.
  if (shown) { shown.end(); return finish(); }
  // A hand still steering at the last catch must not wipe the result away.
  if (s.over && !tape && seen < .8) return;
  // A touch passes what has just been won. Any other begins the race, also over the open season.
  if (s.over && !tape && close.pass()) return;
  if (s.over || tape) reset(s.over ? following() : s.seed);
  // Midnight has passed over a race that nobody had begun. This looks at the
  // switch as well.
  else if (!log.length && day && day !== today()) reset(following());
  // The switch on the surrounding page may have changed while we waited.
  else if (!log.length && switched()) reset(s.seed, null, true);
  sound.ready(); pointer = e.pointerId; press.hidden = true;
  canvas.setPointerCapture(pointer);
  thumb = { x: e.clientX, y: e.clientY };
  send("d", e);
};
canvas.onpointermove = e => { if (e.pointerId === pointer) { thumb = { x: e.clientX, y: e.clientY }; send("m", e); } };
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (e.pointerId !== pointer) return;
  if (e.type === "pointerup") sound.ready();
  send(e.type === "pointerup" ? "u" : "c", e);
  pointer = null;
};
canvas.oncontextmenu = e => e.preventDefault();
function attention(shown) {
  visible = shown;
  active = visible && graphics;
  then = undefined;
  sound.on(!muted && active);
  if (!active && pointer !== null) { enqueue("c", 0, 0); pointer = null; }
}
document.onvisibilitychange = () => attention(!document.hidden);
window.addEventListener("pagehide", e => {
  attention(false);
  if (!e.persisted) sound.close();
});
window.addEventListener("pageshow", () => attention(!document.hidden));
window.addEventListener("focus", () => { if (active && !muted && log.length) sound.ready(); });
// Each picture is prepared for itself. One that was lost while it was being
// prepared must not say that the next one is ready.
let picture = 0;
async function show() {
  const mine = ++picture;
  await view.prepare(s);
  if (mine !== picture) return;
  graphics = true;
  attention(visible);
  readyAt = performance.now();
  view.draw(s, s.tick * STEP);
  document.body.classList.add("ready");
}
canvas.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  picture++;
  graphics = false;
  view.lost();
  document.body.classList.remove("ready");
  attention(visible);
});
canvas.addEventListener("webglcontextrestored", show);

// What the finger does in the next step of a race, from the entry n on.
function take(entries, n, tick) {
  let finger, pressed = false;
  while (entries[n]?.[0] <= tick) {
    const [, key, x, y] = entries[n++];
    pressed = key === "d";
    finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
    if (key !== "m") break;
  }
  return { finger, pressed, used: n };
}
function tick() {
  const { finger, pressed, used: now } = take(tape ? tape.log : log, used, s.tick);
  if (tape) log.push(...tape.log.slice(used, now).map(it => it.slice()));
  used = now;
  teach.touch(s, finger);
  const events = step(s, finger);
  ghost?.tick();
  const catches = events.filter(e => e.kind === "scatter");
  if (catches.length || events.some(e => e.kind === "take" || e.kind === "rob" || e.meal)) score(catches);
  if (!tape) {
    sound.hit(s, pressed);
    if (!muted && !calm && events.some(e => !e.who && e.kind === "leap" && e.kick > 16)) {
      navigator.vibrate?.(14);
    }
  }
  if (!tape && events.some(e => e.kind === "leap" && !e.who)) opening = false;
  race.tick(s, events);
  leap.keep(s, used);
  if (s.over) card();
  const said = teach.tick(s, events);
  // What has been learnt is kept at once, also when nobody swims this race to its end.
  if (!tape && teach.skills.some(k => !career.skills.includes(k))) career = kept.save({ ...kept.latest(standing), skills: [...career.skills, ...teach.skills] });
  if (said && !tape && !s.over) sound.answer(s, said.kind === "right");
  if (s.tick === 1) { entered = false; sheet(false); wardrobe(false); }
  passer.tick(s);
  view.tick(s);
  // The race stands still for a robbery that White has part in, never for one between two others.
  for (const e of events) if (e.kind === "rob" && (!e.who || !e.from) && !s.over) {
    blink = robs < SEEN ? LONG : SHORT;
    if (robs++ < SEEN && !tape) career = kept.save({ ...kept.latest(standing), robs });
  }
}

function showPress(waiting) {
  const f = s.players[0], turn = teach.stroke(s, waiting);
  let t = turn || teach.hand && firstPress(s);
  // Never two hands on the glass.
  if (!t || t >= 1 || pointer !== null) { press.hidden = true; return; }
  if (calm) t = turn ? .69 : .41;
  const goal = carries(s, 0) ? point(s.home.at[0]) : shoal(s), a = view.screen(f), b = view.screen(goal);
  const dx = b.x - a.x, dy = b.y - a.y, far = Math.max(1, Math.hypot(dx, dy));
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // A fish that waits looks at the gold.
  const line = { x: dx / far, y: dy / far };
  const way = !f.wet ? f : rest(s) ? { vx: goal.x - f.x, vy: goal.y - f.y } : launch(f);
  const ahead = 4.5 / (Math.hypot(way.vx, way.vy) || 1);
  const face = view.screen({ x: f.x + way.vx * ahead, y: f.y + way.vy * ahead });
  let at;
  if (turn) {
    // The touch begins on the fish itself, and goes to the gold.
    at = { x: a.x - line.x * 8, y: a.y - line.y * 8 };
  } else if (f.launches === 1) at = { x: .49 * w, y: (f.vy > 0 ? .34 : .61) * h };
  else {
    // A free fish flies a straight chord. Put the hand perpendicular
    // to that chord, on the side with more room, for the whole flight.
    const side = f.x * f.vy - f.y * f.vx > .01 ? -1 : 1;
    const offset = side / Math.hypot(f.vx, f.vy);
    at = { x: (.45 + .3 * f.vy * offset) * w, y: (.43 - .24 * f.vx * offset) * h };
  }
  const down = clamp((t - .11) / .23, 0, 1), touch = 1 - (1 - down) ** 2;
  const pulse = clamp((t - .29) / .61, 0, 1);
  const up = turn ? clamp((t - .76) / .16, 0, 1) : 0;
  // On a return flight the gold is waiting, so the pull is shown there too.
  const travel = turn || f.launches > 1 ? clamp((t - .27) / .43, 0, 1) : 0;
  const gain = PULL * travel * (2 - travel);
  const x = line.x * gain, y = line.y * gain;
  // A fish can still slide or turn under the hand. Then the hand goes.
  press.hidden = !turn && clearance({ x: at.x + x, y: at.y + y }, { x: 0, y: 0 }, [face]) < CLEAR;
  place(press, at.x, at.y);
  press.style.opacity = Math.min(1, t * 9, (1 - t) * 14);
  pose({ x, y, ahead: line, touch, pulse, up });
}

// The race stands as it has ended, and the end of it begins.
function finish() {
  rode = shown.after; finished = performance.now() - rode * 1000; reshown = true;
  shown = null; view.settle();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (!active) return;
  if (!s.over && (tape ? s.tick < tape.ticks : log.length)) {
    const ms = now - (then ?? now);
    if (!tape) view.measure(ms);
    if (blink > 0) { const dt = Math.min(blink, .1, ms / 1000); blink -= dt; view.hold(dt); debt = 0; }
    else debt += Math.min(.1, ms / 1000) * (calm ? 1 : tempo(s, view.slow) * teach.pace(s.tick));
    // A lift during a slow opening still leaves the hand immediately.
    if (!tape && pointer === null && log.length > used && s.tick < view.slow) debt = Math.max(debt, STEP);
    while (debt >= STEP && !s.over && (!tape || s.tick < tape.ticks)) {
      tick();
      debt -= STEP;
      if (blink > 0) { debt = 0; break; }
    }
    if (s.over) shown = leap.show(s, (copy, n) => { const it = take(log, n, copy.tick); step(copy, it.finger); return it.used; }, view);
    // The last race is over, and what its words said is past.
    if (shown) { press.hidden = true; teach.hush(); }
  }
  else if (shown) { if (!shown.run(Math.min(.1, (now - (then ?? now)) / 1000))) finish(); }
  // Only pictures that were shown count, so a stall cannot use the time up.
  else if (s.over) seen += Math.min(.1, (now - (then ?? now)) / 1000);
  const since = Math.min(.1, (now - (then ?? now)) / 1000);
  if (pointer === null) dawn();
  then = now;
  if (!document.body.classList.contains("ready")) return;
  if (shown) {
    view.visit(null);
    const { s: again, fraction, after, close: near } = shown;
    view.draw(again, (again.tick + fraction) * STEP + after, after, 0, fraction, null, near);
    return;
  }
  // The whole sea follows the same clock as the race. Ease the small
  // movement of the resting fins into it, without jumping on touch.
  if (!s.tick && !tape) idle = .31 * Math.sin((now - readyAt) * .00174);
  // After the end of a recording only the pictures count, as nobody knows when it was opened.
  const elapsed = !s.over ? 0 : tape ? rode + seen : Math.max(0, now - finished) / 1000;
  const after = !calm && !reshown && s.splash?.tick === s.tick ? elapsed - Math.min(.29, .73 * elapsed) : elapsed;
  // After the leap was seen once more, nobody waits for its gold to arrive.
  const podium = s.over ? close.frame(seen + (reshown ? .35 : 0), passer.read(s)?.up ?? 0) : null;
  if (podium) passer.after(since, () => view.awaited && podium.settled && !close.open);
  if (sinking && !calm) dived = (dived ?? 0) + since;
  // A finger that was already on its way to the next race gets there.
  called = passer.asks ? called + since : 0;
  if (passer.asks && podium) spot(podium.guest);
  // It is no sign without the serpent.
  sign.classList.toggle("here", passer.asks && !close.open && view.awaited); sign.classList.toggle("open", called > .4); sign.classList.toggle("said", called > 1);
  leans += clamp((touched || sinking) - leans, -since * 4, since * 7);
  const come = podium && close.open ? null : passer.read(s);
  view.visit(come && { ...come, near: calm ? 0 : leans }, dived);
  // While it rises the numbers step back.
  document.body.classList.toggle("met", !!podium && !!come?.up);
  const time = s.tick * STEP + after + idle * Math.max(0, 1 - s.tick / 96);
  const waiting = !s.tick && !tape ? Math.max(0, (now - readyAt) / 1000) : 0;
  const aim = view.draw(s, time, after, waiting, calm ? 0 : debt / STEP, podium);
  count(s.tick + (calm ? 0 : debt / STEP));
  if (podium?.news) sound.answer(s, true);
  showPress(waiting);
  // A line that has gone gold means a lift now would reach the school.
  teach.draw(s, waiting, aim, s.level === 1 && home.hidden, held());
  if (!tape) sound.fly(s, aim);
}

// Start the race clock before offering the log to the enclosing page.
// Even a press and release during shader compilation get their own ticks.
if (view) {
  prepare();
  requestAnimationFrame(frame);
}
globalThis.playing = view && {
  get s() { return s; }, get log() { return log; }, sound,
  // What this race began with, for its recording: ../games.mjs.
  tune: () => ({ ...named(s), ...(playing.day && { day: playing.day }) }),
  // The date, only while the race on the page is one of today's water.
  get day() { return tape ? tape.day : day ? plain(day) : undefined; },
  get ready() { return document.body.classList.contains("ready"); },
  get muted() { return muted; }, performance: view.performance,
};
if (!view) {
  document.body.className = "unavailable";
  document.body.textContent = "Second Splash needs WebGL 2 to draw the sea.";
} else await show();

// The page, the recorder and a local replay all use the same finger.
globalThis.secondSplash = view && {
  record: () => ({ seed: s.seed, mode: s.mode, level: s.level, tide: s.tide, mercy: s.mercy, league: s.league ?? 0, ...(s.home && { home: true }), habit: s.habit, ...(playing.day && { day: playing.day }), ticks: s.tick, log: log.slice() }),
  // A race that these rules do not know would be another race here.
  replay(recording) {
    try { start(recording.seed, taken(recording)); } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      home.hidden = false; home.className = "season"; home.innerHTML = '<p class="against">This recording needs a newer version of the game</p>';
      return;
    }
    reset(recording.seed, { ...recording });
  },
  run(ticks) { while (!s.over && s.tick < ticks) tick(); view.draw(s, s.tick * STEP); count(s.tick); },
  seek(ticks) {
    if (!tape || !Number.isInteger(ticks) || ticks < 0 || ticks > 120 * 1200) return;
    if (ticks < s.tick) reset(tape.seed, tape);
    tape.ticks = ticks;
    while (!s.over && s.tick < ticks) tick();
    view.draw(s, s.tick * STEP);
    count(s.tick);
  },
};
