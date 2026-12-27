import { W, H, STEP, clamp, tenth } from "../../kit/run.mjs";
import { pack } from "../../kit/tape.mjs";
import { createSound } from "../../kit/sound.mjs";
import { N, start, step, view } from "./rules.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { namesOf, rolesOf } from "../../kit/roles.mjs";
import * as first from "./first.mjs";
import { claims, offer, steady } from "./wake.mjs";
import { draw } from "./water.mjs";
import { createScene, free } from "./scene.mjs";

// To try the other way to play: ?snap. A line breaks only when it costs its owner this much of it.
const SNAP = { long: 320, fresh: 80, still: .8 }, HOLD = .22;
let canvas = document.querySelector("canvas"), scene = null, g = null;
const sound = createSound(), audio = document.querySelector("#audio");
const query = new URLSearchParams(location.search);
let seed = query.has("seed") ? Number(query.get("seed")) | 0 : crypto.getRandomValues(new Uint32Array(1))[0];
const options = { spendBoth: query.has("both") ? query.get("both") === "1" : N.spendBoth, ...query.has("snap") && { snap: SNAP } };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let s, pointer, queue, log, started, effects, spines, tails, hints, clock, owed, previous, lastTurn, hold = 0;
let audible = true, bad = 0, kept = null, real = null; // The match that waits while the first one teaches.
let fresh = false; // Whoever has just learnt the move needs no hint in the picture, which looks as if the game played by itself.
const none = [], names = namesOf("doublecross"), [ice, fire] = rolesOf("doublecross").who.map(it => it.colour);
let calmly = steady();
const look = { clock: 0, spines: null, tails: null, effects: null, hints: null, whose: null, started: false, calm, near: -1 };

// These are the actual page strokes, in the same format as run().
export function recording() { return { seed, options, logs: [pack(log)], ticks: s.tick }; }
export function picture() { return view(s); }

const place = (x, y) => { const box = canvas.getBoundingClientRect(); return [box.left + x * box.width / W, box.top + y * box.height / H]; };
const lesson = createLesson({
  name: "doublecross", canvas: () => canvas, calm, wake: "Beat Red!", ...first, say: s => first.say(kept?.s ?? s),
  place,
  match: () => real ?? s, begin: wait => restart(wait), done() { restart(); fresh = true; },
  // The hand swims with a copy of the sea.
  demo: {
    begin() { copy(structuredClone(s)); },
    step(rows) { clock += STEP; queue = rows.map(([k, x, y]) => ({ down: k !== "u", x, y })); tick(); return s; },
    end: back,
  },
  threat: { ...first.threat, begin: copy, run() { clock += STEP; tick(); }, end: back },
  chime(kind, n) { if (kind === "yes") sound.play("chord", n > 1 ? [6, 9, 11, 13, 16] : [6, 9], .16, .07); if (kind === "no") sound.play("drop", 0, .1); },
});
function copy(other) { kept = { s, queue, effects, hints, spines, tails, started, clock, lastTurn }; s = other; queue = []; effects = effects.slice(); spines = spines.map(q => q.slice()); tails = tails.slice(); started = true; }
function back() { ({ s, queue, effects, hints, spines, tails, started, clock, lastTurn } = kept); kept = null; calmly = steady(); look.whose = calmly(claims(s, hints), s.tick); }
function restart(wait = null) {
  if (s?.over && !real) seed = Math.random()*2**31 | 0; // Another match is another draw. A restart half way keeps its own, and so does the match that waits.
  s = start(seed, options); real = null; fresh = false;
  if (wait) { real = wait; s = first.practice(seed, options); } else lesson.hush();
  pointer = null; queue = []; log = []; started = false;
  effects = []; hints = []; calmly = steady(); look.whose = calmly(claims(s), s.tick); clock = owed = lastTurn = 0;
  spines = s.needles.map(n => Array(7).fill(n.angle));
  tails = [0, 0];
  sound.from({ material: "string" });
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
  const rect = canvas.getBoundingClientRect();
  const x = tenth((e.clientX - rect.left) * W / rect.width);
  const y = tenth((e.clientY - rect.top) * H / rect.height);
  if (!real) log.push([s.tick, letter, x, y]);
  lesson.touch(letter, x, y);
  queue.push({ down: letter === "d" || letter === "m", x, y });
}
document.addEventListener("pointerdown", e => {
  if (e.target.closest("button") || e.button !== 0 || pointer !== null || !lesson.hold()) return;
  if (s.over && !real) restart();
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
      if (!real) log.push([s.tick, "c", x, y]);
      lesson.touch("c", x, y);
      queue.push({ down: false, x, y });
    }
  }
  pointer = null;
});
document.querySelector("#again").onclick = () => lesson.on ? lesson.first() : restart();
audio.onclick = () => {
  audible = !audible;
  sound.on(audible);
  audio.setAttribute("aria-pressed", audible);
  audio.textContent = audible ? "Sound on" : "Sound off";
  if (audible) sound.play("drop", 7);
};

function tick() {
  step(s, [real ? first.follow(s, queue) : queue]);
  queue = [];
  if (!kept) lesson.saw(s); if (real) first.wait(s);
  for (const [i, n] of s.needles.entries()) {
    const spine = spines[i];
    tails[i] += STEP * 13 * n.speed / N.speed;
    spine[0] = n.angle;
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
  if (!s.pearl) hints = [];
  else if (!hints.length || s.tick % 3 === 0) hints = [offer(s, 0, N), offer(s, 1, N)];
  if (s.tick % 3 === 0 || s.events.length) look.whose = calmly(claims(s, hints), s.tick);
  for (const e of s.events) {
    sound.place(e.x / 200 - 1);
    if (e.catch?.length) effects = effects.filter(old => !old.catch || old.at === clock);
    if (e.kind === "pin") effects = effects.filter(old => !old.catch || clock - old.at < .55);
    const spot = e.catch?.length ? free(e, s.needles) : null;
    effects.push({ ...e, spot, at: clock, sounded: 0, finish: s.over && e.catch?.length });
    // A loop explains itself: its fish had that colour before. A theft gets its word under the number.
    if (e.pearl && spot && !real && !kept) lesson.why(e.side ? "Red stole them!" : "You stole them!", { x: spot.x, y: spot.y + 38 }, e.side ? fire : ice, { cause: "stole" + e.side });
    if (e.kind === "snap") { // The match stands still for a moment, with the body in the gap.
      const w = s.needles[e.by].wake, from = w.at(-1).d - 30, [a, b] = [e.dead.at(-2), e.dead.at(-1)], n = s.needles[e.by];
      Object.assign(effects.at(-1), { from, turn: Math.sign((b.x - a.x) * Math.sin(n.angle) - (b.y - a.y) * Math.cos(n.angle)) || 1 });
      hold = HOLD; sound.play("pluck", -5, .3); sound.play("swish", .3);
    }
    if (e.kind === "pin") sound.play("chord", [5, 9, 12], .09, .04);
    if (e.kind === "drop") sound.play("drop", 1, .07);
    if (e.kind === "loop") {
      const note = e.side ? 1 : 6;
      if (!e.catch.length) sound.play("pluck", -3, .12);
      else {
        sound.play("string", note, e.pearl ? 1 : .65);
        if (e.pearl) sound.play("chord", [note, note + 3, note + 5], .1);
      }
    }
    if (e.kind === "end") sound.play("chord", e.winner === 0 ? [5, 8, 10, 12] : [7, 5, 3, 1], .1, .11);
  }
}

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
    clock += STEP;
    if (hold > 0) hold -= STEP; else if (started && !s.over) tick();
    owed -= STEP;
  }
  const stays = e => clock - e.at < 1.45 || s.over && (e.kind === "end" || e.finish);
  if (effects.length && !effects.every(stays)) effects = effects.filter(stays);
  for (const e of effects) if (e.catch?.length && e.sounded < Math.min(6, e.catch.length) && clock - e.at >= .12 + .065 * e.sounded) {
    sound.place(e.x / 200 - 1);
    sound.play("drop", (e.side ? 2 : 7) + e.sounded++, .15);
  }
  look.clock = clock; look.spines = spines; look.tails = tails;
  look.effects = effects; look.hints = hints; look.started = started || !!real; look.taught = !!real || fresh; look.practice = !!real; look.quiet = !!real || !!kept; // A score that falls back to nothing would look lost, and what the hand catches in its copy is nobody's.
  if (scene) {
    scene.pace(gap);
    try { scene.draw(s, look, dt); bad = 0; }
    catch (e) { if (++bad > 2) plain(); globalThis.reportError?.(e); } // One bad picture is only one.
  } else draw(g, s, look);
  if (real) names.hide(); else for (const i of [0, 1]) names.put(i, ...place(i ? W - 78 : 78, 34)); // Beside the numbers.
  lesson.draw(s);
}

restart();
if (lesson.wanted) lesson.first();
try { scene = createScene(canvas, document.createElement("canvas")); } catch (e) { console.warn(e); }
if (scene) {
  canvas.addEventListener("webglcontextlost", () => { if (scene) plain(); });
  resize();
} else plain();
addEventListener("resize", resize);
requestAnimationFrame(frame);
sound.prepare("string");
// For the page around this one, which records the match: ../desk.mjs.
globalThis.playing = { get s() { return real ?? kept?.s ?? s; }, get log() { return real ? none : log; }, get lesson() { return lesson.rows; }, sound, get muted() { return !audible; } };
