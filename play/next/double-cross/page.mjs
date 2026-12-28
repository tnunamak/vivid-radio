import { W, H, STEP, clamp, tenth } from "../../kit/run.mjs";
import { edge } from "../../kit/edge.mjs";
import { pack } from "../../kit/tape.mjs";
import { createSound } from "../../kit/sound.mjs";
import { EVENINGS, SNAP as N, LEVELS, named, numbers, start, step, view } from "./rules.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { asked, ladder } from "../../kit/shelf.mjs";
import { saved, whole } from "../../kit/progress.mjs";
import { namesOf, rolesOf } from "../../kit/roles.mjs";
import { BEHIND, climb, station } from "./red.mjs";
import * as rank from "./rank.mjs";
import * as first from "./first.mjs";
import * as dusk from "./evening.mjs";
import { LAST, crown } from "./crown.mjs";
import { claims } from "./wake.mjs";
import { PLACE, ending, tale } from "./drawing.mjs";
import { FREE, glows, marks } from "./sight.mjs";
import { draw } from "./water.mjs";
import { createScene, free } from "./scene.mjs";
import { ended, finale } from "./last.mjs";
import { NAME } from "./name.mjs";
import { MADE, crossed, cut } from "./notes.mjs";
import { STANDS, opening } from "./title.mjs";

const RISES = [1, 3, 5, 6, 8, 10, 13]; // The rings of the last ending, each higher than the one before.
const WON = [5, 8, 10, 12]; // It sounds when the number is enough.
const HOLD = .22; // Seconds: a break stops the picture.
const SHOWS = 2; // Whoever goes on before Red's cut comes is asked to wait for it so many times and no more.
let canvas = document.querySelector("canvas"), scene = null, g = null;
const sound = createSound(), audio = document.querySelector("#audio"), again = document.querySelector("#again"), pool = document.querySelector("#water");
const query = new URLSearchParams(location.search);
let seed = query.has("seed") ? Number(query.get("seed")) | 0 : crypto.getRandomValues(new Uint32Array(1))[0];
// A win goes one level up, a clear one two, and two losses in a row one down. cut: this phone has seen how a line is cut, so Red may do it too.
// shown: how often it was to be shown that. scars: how many Reds were ever beaten or left out, and it never falls. told: somebody has said what a scar is.
// best: the biggest win over any Red, for the words say no less. Phones from before hold one for each Red, and the highest of those is it.
// left: a match was left while Red was far ahead, or this one would be. The next Red is easier, and nothing else comes of it.
// strong: how strong this hand is (./rank.mjs), which nobody sees yet. It has a name of its own, for a page from before there was a rank writes the other one without it.
const fixed = query.has("level") ? clamp(Math.trunc(+query.get("level")) || 1, 1, LEVELS) : null;
const wished = Object.hasOwn(EVENINGS, query.get("evening") ?? "") ? query.get("evening") : null; // An address may name an evening, and then every match is one.
const rungs = ladder("doublecross", { most: LEVELS, falls: true }), strong = saved(fixed ? null : "doublecross:rank", 1, rank.read, rank.both), memory = saved(fixed ? null : "doublecross", 1,
  it => ({ lost: whole(it?.lost, 0, 1, 0), left: whole(it?.left, 0, 1, 0), cut: whole(it?.cut, 0, 1, 0), shown: whole(it?.shown, 0, SHOWS, 0), scars: whole(it?.scars, 0, LEVELS, 0), told: whole(it?.told, 0, 1, 0), best: Math.max(0, ...[it?.best].flat().map(q => whole(q, 0, 99, 0))) }),
  (a, b) => ({ lost: a.lost, left: a.left, cut: Math.max(a.cut, b.cut), shown: Math.max(a.shown, b.shown), scars: Math.max(a.scars, b.scars), told: Math.max(a.told, b.told), best: Math.max(a.best, b.best) }));
const waters = saved(fixed || wished ? null : "doublecross:evening", 1, dusk.read, dusk.both); // What this hand has come to in the evenings, which have nothing to do with all of that.
const tells = asked(); // Whether the page around can say how strong Red was. If not, Red is as it was in the time of that page.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pull = edge(); // A thumb that has no more glass still wants to swim on.
let s, pointer, queue, log, started, effects, spines, tails, clock, owed, previous, lastTurn, hold = 0;
let finish = null, since = 0, landed = 0, wins = 0; // The moment of the last touch of a win, how long ago it was, how many of its fish are heard in the number, and the wins of this visit.
let hint = false; // The hand shows the move over the match that waits.
let audible = true, bad = 0, kept = null, real = null; // The match that waits while the first one teaches.
let lit = 0; // When the line that the first match gives to cut was laid. It catches fire before the eyes.
const tide = dusk.tide(calm); let opens = false, opened = Infinity; // Whether this end brings the violet, and from when on an end has the sign with both waters: never, before there was any violet.
let eased = 0, trailed = false; // Whether an earlier match was left like that, and whether this one would be now.
let news = false, rang = 0, hinted = false, said = false, shines = 0; // Whether it is still too early to have read what the violet brings, how many rings have sounded, whether this match has said what Red's fish are good for, and whether words before it name its water. And which water the sign shows as chosen.
const none = [], names = namesOf("doublecross"), [ice, fire] = rolesOf("doublecross").who.map(it => it.colour);
let watch = marks(), story = tale(); // What the drawing at the end is made of.
const look = { clock: 0, spines: null, tails: null, effects: null, whose: null, marks: [], end: null, started: false, calm };
// The name is written once, when the page is opened, and leaves at the first touch, which counts for the match or the lesson as if no name were there.
const title = opening(NAME); let shown = 0, left = null; // Seconds of it that were seen, and how many when it was touched.
document.title = NAME; canvas.setAttribute("aria-label", NAME + ". " + canvas.getAttribute("aria-label"));
const seen = () => look.title !== undefined; // A touch before the first picture cannot send away a name that nobody saw. If it began a match, that goes on without the name.
for (const type of ["pointerdown", "click"]) document.addEventListener(type, e => { if (seen() && (type !== "click" || e.target.closest("button"))) left ??= shown; }, true); // Also for a button, and before it is heard there.
const stands = () => !!look.title && left === null && (calm || shown >= STANDS); // It lies still, and nobody has touched it.

// These are the actual page strokes, in the same format as run().
export function recording() { return { seed, level: s.level, force: s.force, shy: s.shy, evening: s.evening, logs: [pack(log)], ticks: s.tick }; }
export function picture() { return { ...view(s), whose: look.whose }; }

// Whose every fish is. Where a cut takes them, the game itself says it.
const mine = () => numbers(s).loyal ? new Map(s.fish.filter(f => f.whose !== undefined).map(f => [f.id, f.whose])) : claims(s);
const place = (x, y) => { const box = canvas.getBoundingClientRect(); return [box.left + x * box.width / W, box.top + y * box.height / H]; };
const lesson = createLesson({
  name: "doublecross", canvas: () => canvas, calm, wake: "Beat Red!", ...first, say: s => first.say(kept?.s ?? s),
  place, alone: true, opens: () => calm || s.evening ? 0 : 1000 * (STANDS - shown), // One thing at a time: first the name, then the hand.
  clear: () => stands() ? { top: place(0, 600)[1].toFixed(1) + "px" } : null, // Below the name and the hand. Without the name the words have its place.
  match: () => real ?? s, begin: wait => restart(wait), renew: (uses, wait) => restart(wait, uses), done: () => restart(),
  // The hand swims with a copy of the sea. Over a match that waits its clock stands, so Red never wakes, and nobody scores.
  demo: {
    begin() { copy(structuredClone(s)); hint = !real; },
    step(rows) { clock += STEP; queue = rows.map(([k, x, y]) => ({ down: k !== "u", x, y })); tick(); if (hint) s.score = [0, 0]; return s; },
    end() { back(); hint = false; },
  },
  threat: { ...first.threat, begin: copy, run() { clock += STEP; tick(first.threat.step); if (s.events.some(first.threat.happens.bind(null, s))) learnt(); }, end: back },
  chime(kind, n) { if (kind === "yes") sound.play("chord", n > 1 ? [6, 9, 11, 13, 16] : [6, 9], .16, .07); if (kind === "no") sound.play("drop", 0, .1); },
});
// Whoever has seen a line break may lose one. A match that nobody has touched yet is told, too.
function learnt() { const now = memory.latest(); if (!now.cut) memory.save({ ...now, cut: 1 }); const it = kept?.s; if (it?.shy && !it.tick) it.shy = false; }
function settle() {
  const lead = s.score[0] - s.score[1], won = s.winner === 0, end = { winner: s.winner, score: s.score.slice(), calm }; if (s.evening) return settles(lead, end);
  const now = memory.latest(), { level, lost } = climb(s.level, now.lost, s.winner, lead);
  // Whoever came this far before scars were counted has beaten all Reds below. The last Red leaves one, too.
  const next = fixed ?? clamp(level, 1, LEVELS), had = Math.max(now.scars, s.level - 1), scars = !won || fixed ? had : Math.max(had, s.level === LEVELS ? LEVELS : next - 1);
  opens = news = won && !fixed && tells && scars === LEVELS && !waters.latest().open; look.end = opens ? crown({ ...end, had, touch: dusk.DOOR.pool }) : ending(story, { ...end, had, scars, best: now.best, tell: !now.told && !opens });
  memory.save({ ...now, lost, left: 0, best: Math.max(now.best, lead), scars, told: scars > had ? 1 : now.told }); if (s.force !== undefined) strong.save(rank.after(strong.latest(), s.force, s.winner === null ? .5 : 1 - s.winner)); if (!fixed) rungs.reach(next);
}
// An evening changes only what belongs to the evenings.
function settles(lead, end) {
  const now = waters.latest(), { level, lost } = climb(s.level, now.lost, s.winner, lead); look.end = ending(story, { ...end, had: LEVELS, scars: LEVELS, best: now.best, evening: s.evening });
  waters.save({ ...now, at: Math.max(dusk.FIRST, level), lost, left: 0, best: Math.max(now.best, lead) });
}
// Nobody says that they leave, and a phone may close the page without a word. So it is kept while Red is far ahead, and taken back when
// that is over or the match has its end. It counts for nothing else: only a match that was played to its end is lost.
function trails() {
  const far = s.score[1] - s.score[0] >= BEHIND; if (far === trailed) return; trailed = far;
  const its = s.evening ? waters : memory; its.save({ ...its.latest(), left: far ? 1 : eased });
}
// Another water comes from a place. Where a match has ended, its rule is said at once.
function turn(is, from) { tide.turn(is, from); if (s.over) look.says = { text: is ? dusk.SAYS.loyal : dusk.SAYS.plain }; }
// The violet runs out of the last ring, and the pool is there soon after it.
function found() { opens = false; waters.save({ ...waters.latest(), open: 1, on: 1 }); }
function violet() { found(); opened = dusk.DOOR.pool; tide.turn(true, LAST); look.says = { text: dusk.SAYS.news }; sound.play("chord", [1, 6, 9, 13], .22, .12); }
// The sign with both waters. Recording may have been switched since the match, so what is asked is what the next match may know.
function swaps() {
  if (pool.classList.contains("away")) return;
  let now = waters.load(); if (now.open) now = waters.save({ ...now, on: 1 - now.on }); else opened = Infinity;
  sound.ready(); sound.play("drop", now.on ? 2 : 7, .2); turn(!!now.on, PLACE.pool); if (s.over) return;
  restart(); lesson.why(dusk.SAYS[s.evening ?? "plain"], { x: W / 2, y: 194 }, undefined, { stays: () => !started }); said = true;
}
function copy(other) { kept = { s, queue, effects, spines, tails, started, clock, lastTurn }; s = other; queue = []; effects = effects.slice(); spines = spines.map(q => q.slice()); tails = tails.slice(); started = true; }
function back() { ({ s, queue, effects, spines, tails, started, clock, lastTurn } = kept); kept = null; watch = marks(); look.marks = []; look.whose = mine(); }
// The next match. After a whole one without any cut, Red's is shown before it, and it waits for another touch: yes.
// A match from before recording was switched does not count, or the next one would tell of it.
// Only a cut that has been seen counts, so whoever goes on before it comes is shown it another time. After that it is let be, and Red cuts nothing.
function another() {
  if (news) { // Too early for the news: it stands above the next match, with what was not even said yet.
    const words = (opens ? dusk.BEATEN + "\n" : "") + dusk.SAYS.news; if (opens) found(); restart(); if (!s.evening) return false;
    lesson.why(words, { x: W / 2, y: 194 }, undefined, { stays: () => !started }); return true;
  }
  const whole = s.over && !s.evening && rungs.look() === undefined; restart(); const now = memory.latest(); if (!whole || !s.shy || now.shown === SHOWS) return false;
  memory.save({ ...now, shown: now.shown + 1 }); lesson.meet(); return true;
}
const beside = e => ({ x: clamp(e.x, 110, W - 110), y: clamp(e.y - 56, N.top + 20, N.bottom - 40) }); // Where a word about it stands.
function restart(wait = null, uses = 0) {
  if (!wait) lesson.hush(); // First, for a copy that is still shown gives the page its old match back.
  if (s?.over && !real) seed = Math.random()*2**31 | 0; // Another match is another draw. A restart half way keeps its own, and so does the match that waits.
  const rung = fixed ?? rungs.anew(), { lost, left, cut } = memory.load(), now = waters.load(); strong.load();
  const evening = wished ?? (now.on && !fixed && tells ? "loyal" : null), own = evening && !fixed, level = own ? now.at : rung, force = !tells ? null : evening ? dusk.force(own ? now : { at: level }) : station(level, fixed ? 0 : lost | left);
  eased = own ? now.left : left; trailed = false;
  s = start(seed, { snap: true, level, force, shy: !fixed && !cut, evening }); real = finish = null; opens = news = hinted = said = false; rang = 0; opened = now.open && !fixed && !wished && tells ? dusk.POOL : Infinity; look.says = null;
  if (wait) { real = wait; s = first.practice(seed, {}, uses); lit = performance.now(); }
  pointer = null; pull.stop(); queue = []; log = []; started = false; story = tale(); look.end = null;
  effects = []; watch = marks(); look.marks = []; clock = owed = lastTurn = 0; look.whose = mine();
  spines = s.needles.map(n => Array(7).fill(n.angle));
  tails = [0, 0];
  sound.from(MADE);
  tide.turn(!!s.evening);
  if (evening && !real) lesson.why(dusk.SAYS.news, { x: W / 2, y: 194 }, undefined, { cause: evening, stays: () => !started }); // All that is said of its rule before the first touch.
  look.scars = s.evening ? LEVELS : Math.max(memory.latest().scars, s.level - 1); // As the end counts them, also for an easier Red after two losses.
}
// Without a graphics card, or when it is taken away in the middle of a
// match, the match goes on in the plain picture. A canvas can only ever be
// one of the two, so the plain one may need its own. The old one stays in
// the page, unseen, because it may be holding the finger.
function plain() {
  scene = null;
  g = canvas.getContext("2d", { alpha: false });
  if (!g) {
    const next = canvas.cloneNode();
    canvas.style.display = "none";
    canvas.after(next);
    canvas = next;
    g = canvas.getContext("2d", { alpha: false });
  }
  resize();
}
function resize() {
  const ratio = clamp(canvas.clientWidth * devicePixelRatio / W, 1, 3);
  if (scene) return scene.fit(ratio);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}

function send(e, letter) {
  const rect = canvas.getBoundingClientRect(), across = W / rect.width, down = H / rect.height; // The glass may be bigger than the picture, and it is the glass that ends.
  let x = e.clientX * across, y = e.clientY * down; if (e.pointerType === "touch") [, x, y] = pull.touch(letter, x, y, innerWidth * across, innerHeight * down);
  put(letter, x - rect.left * across, y - rect.top * down);
}
// What the match is told, and what the recording holds.
function put(letter, x, y) {
  x = tenth(x); y = tenth(y);
  if (!real) log.push([s.tick, letter, x, y]);
  lesson.touch(letter, x, y);
  queue.push({ down: letter === "d" || letter === "m", x, y });
}
document.addEventListener("pointerdown", e => {
  if (e.target.closest("button") || e.button !== 0 || pointer !== null || !lesson.hold()) return;
  if (s.over && !real) {
    const to = finish ? finish.touch(since) : null; if (to !== null) { since = to; return; } // The first touch leads to the result, and one that was still meant for the match to nothing.
    if (another()) return;
  }
  // Recording may have been switched since the match was made. Then all that the phone knows of this hand is another, and not only the level.
  else if (!started && !real && !fixed && rungs.look() !== undefined) restart();
  sound.ready();
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  started = true;
  send(e, "d");
});
document.addEventListener("pointermove", e => {
  if (e.pointerId === pointer && !s.over) send(e, "m");
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) document.addEventListener(type, e => {
  if (pointer !== e.pointerId) return;
  if (!s.over) {
    if (type === "pointerup") send(e, "u");
    else {
      const { x, y } = queue.at(-1) ?? s.needles[0].finger;
      put("c", x, y);
    }
  }
  pointer = null; pull.stop();
});
pool.onclick = swaps;
again.onclick = () => lesson.on ? lesson.first() : another();
audio.onclick = () => {
  audible = !audible;
  sound.on(audible);
  audio.setAttribute("aria-pressed", audible);
  audio.textContent = audible ? "Sound on" : "Sound off";
  if (audible) sound.play("drop", 7);
};

function tick(goes) {
  if (!kept) { const on = pull.step(); if (on) { const rect = canvas.getBoundingClientRect(); put("m", on[1] - rect.left * W / rect.width, on[2] - rect.top * H / rect.height); } }
  const had = look.whose; if (goes) goes(s); else step(s, [real || hint ? first.follow(s, queue) : queue]);
  queue = [];
  if (!kept) lesson.saw(s); if (real || hint) first.wait(s); if (!real && !kept) story.saw(s, had);
  for (const [i, n] of s.needles.entries()) {
    const spine = spines[i];
    tails[i] += STEP * 13 * n.speed / N.speed;
    // While Red looks at a place it turns its head there, before it swims.
    const eye = i && s.cpu?.plan === "look" && s.cpu.eye, aim = eye ? Math.atan2(eye.y - n.y, eye.x - n.x) - spine[0] : 0;
    spine[0] = eye ? spine[0] + Math.atan2(Math.sin(aim), Math.cos(aim)) * .09 : n.angle;
    for (let j = 1; j < spine.length; j++) {
      const turn = spine[j - 1] - spine[j];
      spine[j] += Math.atan2(Math.sin(turn), Math.cos(turn)) * .24;
    }
    if (!i && n.speed > 90 && clock - lastTurn > .24 && Math.cos(n.angle - spine.at(-1)) < .65) {
      sound.place(n.x / 200 - 1);
      sound.play("pluck", n.y < H / 2 ? 10 : 8, .075);
      sound.play("swish", .22);
      lastTurn = clock;
    }
  }
  if (s.tick % 3 === 0 || s.events.length) {
    look.whose = mine();
    // First the fish of a broken loop are seen to go free. Only then can they belong to somebody again.
    for (const e of effects) if (e.free && clock - e.at < FREE) for (const id of e.free) look.whose.delete(id);
  }
  look.marks = watch(s);
  if (s.evening && !hinted && !real && !kept) { const its = s.fish.filter(f => f.whose === 1); if (its.length > 1) { hinted = true; lesson.why(dusk.TAKE, { x: W / 2, y: clamp(its.reduce((sum, f) => sum + f.y, 0) / its.length - 75, 150, 600) }, undefined, { cause: "take" }); } }
  for (const e of s.events) {
    if (e.kind === "hold" && effects.some(old => old.kind === "hold" && old.by === e.by && clock - old.at < .45)) continue; // Who swims along a line crosses it all the time.
    sound.place(e.x / 200 - 1);
    if (e.catch?.length) effects = effects.filter(old => !old.catch || old.at === clock);
    const spot = e.catch?.length ? free(e, s.needles) : null;
    effects.push({ ...e, spot, at: clock, sounded: 0, finish: s.over && e.catch?.length });
    if (e.kind === "snap") { // The match stands still for a moment, with the body in the gap.
      const w = s.needles[e.by].wake, from = w.at(-1).d - 30, [a, b] = [e.dead.at(-2), e.dead.at(-1)], n = s.needles[e.by];
      Object.assign(effects.at(-1), { free: numbers(s).loyal ? [] : [...had].filter(([, side]) => side === e.side).map(([id]) => id), from, turn: Math.sign((b.x - a.x) * Math.sin(n.angle) - (b.y - a.y) * Math.cos(n.angle)) || 1 });
      hold = HOLD; sound.play(...cut(e.by)); sound.play("swish", .3);
      for (const id of effects.at(-1).free) look.whose.delete(id);
      if (!real && !kept && !s.events.some(q => q.kind === "prize")) { const spot = beside(e), colour = e.by ? fire : ice; if (!lesson.why(e.by ? "Red cut your line!" : "You cut Red's line!", spot, colour, { cause: "cut" + e.by })) lesson.why("Cut!", spot, colour); }
      if (!e.by && !kept) learnt();
    }
    if (e.kind === "hold") { sound.play(...crossed(e.by)); if (!e.by && !real && !kept && glows(s.needles[1].wake)) lesson.why("Cut where it glows!", beside(e), ice, { cause: "glows", times: 2 }); }
    if (e.kind === "rise") { sound.play("chord", [8, 10, 12], .1, .09); if (!real && !kept) lesson.why("Big school!", beside(e)); }
    if (e.kind === "loop") {
      const note = e.side ? 1 : 6;
      if (!e.catch.length) sound.play("pluck", -3, .12);
      else sound.play("string", note, .65);
    }
    if (e.kind === "prize") { sound.play("string", e.side ? 1 : 9, .7); if (!real && !kept && !s.over) lesson.why(e.side ? "Red took your fish!" : "You took Red's fish!", beside(e), e.side ? fire : ice, { cause: "took" + e.side }); }
    if (e.kind === "end" && !real && !kept) { settle(); if (s.winner === 0) finish = finale(s, effects, { first: !wins++, crown: opens, calm }); since = landed = 0; }
    if (e.kind === "end" && !finish?.at(0).number) sound.play("chord", e.winner === 0 ? WON : [7, 5, 3, 1], .1, .11);
  }
  if (!s.over && !real && !kept) trails();
}

let drawn = false;
function frame(now) {
  requestAnimationFrame(frame); // First, so that one bad picture is only one.
  const gap = (now - (previous ?? now)) / 1000, dt = Math.min(gap, 1 / 12);
  previous = now;
  if (scene) {
    let ready;
    try { ready = scene.ready(dt); } catch (e) { console.warn(e); ready = "late"; }
    // The match waits for its picture, but not for ever: some cards never say they are done.
    if (ready === "waiting") return;
    if (ready === "late") plain();
  }
  owed = lesson.shows(s) ? 0 : owed + dt;
  while (owed >= STEP) {
    if (finish && !kept) { since += STEP; clock += STEP * finish.runs(since); } else clock += STEP;
    if (hold > 0) hold -= STEP; else if (started && !s.over) tick();
    owed -= STEP;
  }
  look.last = finish && !kept ? finish.at(since) : null; look.clock = clock; look.effects = effects;
  const past = s.over && !kept ? ended(look) : 0; if (opens && past >= dusk.DOOR.opens) violet(); if (news && past >= dusk.DOOR.read) news = false;
  look.water = tide.runs(dt); if (look.says) look.says.show = look.water.words;
  look.pool = opened < Infinity && !real && !kept && (s.over ? past >= opened : !started); pool.classList.toggle("away", !look.pool); if (shines !== tide.is) pool.setAttribute("aria-pressed", !!(shines = tide.is));
  const stays = e => clock - e.at < 1.45 || s.over && (e.kind === "end" || e.finish);
  if (effects.length && !effects.every(stays)) effects = effects.filter(stays);
  const q = look.last?.number; if (q && q.landed > landed) { // One note for each, and the chord as soon as it is enough.
    const before = landed; landed = q.landed; sound.place(look.last.deed.x / 200 - 1); sound.play("drop", 6 + Math.min(landed, 7), .17);
    const due = Math.min(look.last.deed.catch.length, Math.max(1, N.goal - q.n + landed)); if (before < due && landed >= due) sound.play("chord", WON, .1, .11);
  }
  for (const e of effects) if (e.catch?.length && !(look.last?.number && e === look.last.deed) && e.sounded < Math.min(6, e.catch.length) && clock - e.at >= .12 + .065 * e.sounded) {
    sound.place(e.x / 200 - 1);
    sound.play("drop", (e.side ? 2 : 7) + e.sounded++, .15);
  }
  if (!seen() && started && !real) left = 0;
  shown += dt; look.title = s.evening ? null : title(shown, left === null ? null : shown - left, calm); /* An evening says its own rule there. */ document.body.classList.toggle("opens", !!look.title); document.body.classList.toggle("stands", stands());
  look.clock = clock; look.spines = spines; look.tails = tails;
  look.effects = effects; look.started = started && !hint || !!real; look.burns = s.cut ? clamp((performance.now() - lit - 450) / 700, 0, 1) : +!real; // Nothing burns before that is taught.
  look.practice = !!real; look.level = !look.started && (!kept || hint) && !lesson.waiting && !(said && s.evening); /* "Beat Red!" has that place. */ look.quiet = !!real || !!kept; // A score that falls back to nothing would look lost, and what the hand catches in its copy is nobody's.
  if (scene) {
    scene.pace(gap);
    try { scene.draw(s, look, dt); bad = 0; }
    catch (e) { if (++bad > 2) plain(); globalThis.reportError?.(e); } // One bad picture is only one.
  } else draw(g, s, look);
  // At the end "Again" stands on the water, and the numbers move to the result. "Restart" would sound like giving up.
  const ends = s.over && !kept && look.end?.(past); again.classList.toggle("away", !!ends); if (ends?.burns > rang) sound.play("string", RISES[rang++], .5);
  // Beside the numbers. Where the frame around the picture of the rival leaves those out, there is nothing to name either.
  const framed = lesson.frame; for (const i of [0, 1]) { const [x, y] = place(i ? W - 78 : 78, 34); if (real || ends && ends.board < 1 || framed && (y < framed.top || y > framed.bottom || x < framed.left || x > framed.right)) names.hide(i); else names.put(i, x, y, { within: framed }); }
  lesson.draw(s); drawn = true;
}

restart();
if (lesson.wanted) lesson.first(); else if (!s.evening && opened === Infinity) lesson.remind(); // Whoever has beaten all seven knows the move, and has the sign there.
try { scene = createScene(canvas, document.createElement("canvas")); } catch (e) { console.warn(e); }
if (scene) {
  canvas.addEventListener("webglcontextlost", () => { if (scene) plain(); });
  resize();
} else plain();
addEventListener("resize", resize);
requestAnimationFrame(frame);
sound.prepare("string");
// For the page around this one, which records the match: ../desk.mjs.
const own = () => real ?? kept?.s ?? s;
globalThis.playing = { get ready() { return drawn; }, get s() { return own(); }, tune: () => named(own()), get log() { return real ? none : log; }, get lesson() { return lesson.rows; }, sound, get muted() { return !audible; } };
