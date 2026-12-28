import { STEP } from "../../kit/run.mjs";
import { race } from "./race.mjs";
import { REACH } from "./rules.mjs";
import { ocean } from "./view.mjs";
import { readyToPaint } from "./gl.mjs";
import { song } from "./song.mjs";
import { pace } from "./pace.mjs";
import { project } from "./camera.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { namesOf, rolesOf } from "../../kit/roles.mjs";
import { marks } from "./depth.mjs";
import * as first from "./first.mjs";
import { weary } from "./water.mjs";

const ask = new URLSearchParams(location.search);
const calm = ask.has("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.querySelector("canvas"), problem = document.querySelector("#problem");
const result = document.querySelector("output"), speaker = document.querySelector("#sound");
const sound = song(), budget = pace();
let muted = ask.has("quiet");
speaker.setAttribute("aria-pressed", String(!muted));
const drawSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
const opening = ask.has("seed") && Number.isInteger(+ask.get("seed")) ? Number(ask.get("seed")) | 0 : drawSeed();
let game = race(opening), kept = null, tries = 0, real = null, seen = null, // real is the race that waits while the first one teaches.
   owner = null, time = 0, elapsed = 0, ending = 0, previous = null;
let draw, gl, preparing, waited = 0, late = false, scale = 1, lost = false, resizing = false, still = false;
let asleep = document.hidden;
const arrows = new Set(), none = [], names = namesOf("byabreath"), [mine, theirs] = rolesOf("byabreath").who;
const place = (x, h, z = 0) => { if (!seen) return [innerWidth / 2, innerHeight / 2]; const p = project(seen, x, h, z); return [p.x * innerWidth / seen.w, p.y * innerHeight / seen.tall]; };
const glass = (x, y) => [innerWidth / 2 + (x - 200) * scale, innerHeight / 2 + (y - 380) * scale];
const lesson = createLesson({
  name: "byabreath", canvas: () => canvas, calm, wake: "First to the top!", say: first.say, judge: first.judge, you: first.you, rival: first.rival, onward: first.onward, gate: s => first.gate(s, seen?.forecast), place, glass,
  path: s => first.path(s, r => { const [x, y] = place(r.x, r.h); return { x: 200 + (x - innerWidth / 2) / scale, y: 380 + (y - innerHeight / 2) / scale }; }),
  // The hand steers a race of its own from the same start.
  demo: {
    after: 2300,
    begin() { copy(race(real.s.seed, first.practice(real.s.seed, tries))); },
    step(rows) { for (const row of rows) game.send(...row); game.tick(); if (!muted) sound.tick(game.s); time += STEP; return game.s; },
    end: back,
  },
  // Its race begins with a touch, as every one does.
  threat: { ...first.threat, copy({ seed }) { const it = race(seed); it.send("c", 200, 400); return it; }, begin: copy, run(it) { it.tick(); if (!muted) sound.tick(it.s); time += STEP; }, end: back },
  match: () => (real ?? game).s, begin() { teach(real ?? game, 0); }, renew(uses) { teach(real, uses); }, done({ seed }) { reset(seed); },
});
function copy(other) { kept = { game, elapsed, time }; game = other; }
function back() { ({ game, elapsed, time } = kept); kept = null; }
function teach(wait, uses) { const { seed } = wait.s; tries = uses; reset(seed); real = wait; game = race(seed, first.practice(seed, uses)); }
function send(letter, x, y) { game.send(letter, x, y); lesson.touch(letter, x, y); }
// Why the lead changed, what that was worth, and what to do when red comes. Words stand over the ring and the number in it, but Red's is under his, whose opening is where to go next.
let measure = first.worth(), warned = false, tired = false;
const over = r => ({ get x() { return r.x; }, get y() { return r.h; }, get z() { return r.r * 1.5; } }), within = r => ({ get x() { return r.x; }, get y() { return r.h; } }), under = r => ({ get x() { return r.x; }, get y() { return r.h; }, get z() { return -r.r * 1.6; } });
function tell(s) {
  for (const e of s.events) if (e.kind === "through" || e.kind === "beside")
    lesson.why((e.who ? "Red" : "You") + (e.kind === "through" ? " went through " + (e.who ? "you" : "Red") : " slipped past"), over(s.rings[e.who]), (e.who ? theirs : mine).colour, { cause: e.kind + e.who });
  const won = measure(s); if (won) lesson.worth(won.text, (won.who ? under : within)(s.rings[won.who]), (won.who ? theirs : mine).colour, { pale: !!won.who, to: () => { const m = marks(seen, s); return [m.x * innerWidth / seen.w, m.mid * innerHeight / seen.tall]; } });
  const comes = first.comes(s, seen?.forecast); if (comes && !warned) lesson.why(first.ANSWER, over(s.rings[0]), mine.colour, { cause: "comes" }); warned = comes;
  // Red swims away because nobody steers the ring. The words stay until somebody does.
  const slow = weary(s.rings[0], s.sea), left = slow > .5 && s.rings[1].h - s.rings[0].h > 1.5; if (left && !tired) lesson.why(first.WAKE, over(s.rings[0]), mine.colour, { cause: "tired", stays: () => !game.s.over && weary(game.s.rings[0], game.s.sea) > .15 }); tired = left || tired && slow > .15;
}

function size() {
  resizing = false;
  scale = Math.min(innerWidth, innerHeight * .69) / 400;
  const density = budget.density(innerWidth, innerHeight, devicePixelRatio);
  canvas.width = Math.max(1, Math.round(innerWidth * density));
  canvas.height = Math.max(1, Math.round(innerHeight * density));
}
function build() {
  try {
    gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
    if (!gl) throw new Error("WebGL 2 is unavailable");
    draw = ocean(gl);
    preparing = readyToPaint(gl);
    waited = 0;
    late = false;
    problem.textContent = "Preparing the sea…";
    problem.hidden = true;
    canvas.classList.remove("ready");
    still = false;
    lost = false;
    previous = null;
    size();
  } catch (error) {
    lost = true;
    problem.hidden = false;
    problem.textContent = "This sea needs WebGL 2. Try a browser with graphics acceleration turned on.";
    console.error(error);
  }
}
function cancel() {
  if (owner === null) return;
  const last = game.log.at(-1);
  if (last) send("c", last[2], last[3]);
  owner = null;
  arrows.clear();
}
function reset(seed) {
  cancel();
  sound.clear();
  game = race(seed); real = null; lesson.hush(); measure = first.worth(); warned = tired = false;
  time = elapsed = ending = 0;
  previous = null;
  budget.clear();
  result.className = "";
  still = false;
}
function ready() { if (!muted) sound.ready(); }
function soundSwitch() {
  muted = !muted;
  speaker.setAttribute("aria-pressed", String(!muted));
  sound.on(!muted);
  ready();
}
speaker.onclick = soundSwitch;
function again() { if (lesson.on) lesson.first(); else reset(game.s.seed); }
document.querySelector("#again").onclick = () => { ready(); again(); };
function point(letter, event) {
  send(letter, (event.clientX - innerWidth / 2) / scale + 200, (event.clientY - innerHeight / 2) / scale + 380);
}
function begin(id) {
  if (lost || asleep || !lesson.hold()) return false;
  ready();
  // A hand still steering at the finish must not wipe the result away.
  // Once the picture rests there is no more to see.
  if (game.s.over && ending < 1.2 && !still) return false;
  if (game.s.over) reset(drawSeed());
  if (owner !== null || game.s.over) return false;
  owner = id;
  return true;
}
canvas.addEventListener("pointerdown", e => {
  if (e.button !== 0 || !begin(e.pointerId)) return;
  canvas.setPointerCapture(e.pointerId);
  point("d", e);
});
canvas.addEventListener("pointermove", e => { if (owner === e.pointerId) point("m", e); });
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerup", e => {
  if (owner !== e.pointerId) return;
  point("u", e);
  owner = null;
  ready();
});
for (const name of ["lostpointercapture", "pointercancel"]) {
  canvas.addEventListener(name, e => { if (owner === e.pointerId) cancel(); });
}
function keys() {
  const dx = +arrows.has("ArrowRight") - +arrows.has("ArrowLeft");
  const dy = +arrows.has("ArrowDown") - +arrows.has("ArrowUp");
  send("m", 200 + REACH * dx, 425 + REACH * dy);
}
addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === "KeyR") { again(); return; }
  if (e.code === "KeyM") { soundSwitch(); return; }
  if (e.target instanceof HTMLButtonElement && e.code === "Space") return;
  if (e.code !== "Space" && !e.code.startsWith("Arrow")) return;
  e.preventDefault();
  if (owner !== "keyboard") {
    if (!begin("keyboard")) return;
    send("d", 200, 425);
  }
  arrows.add(e.code);
  keys();
});
addEventListener("keyup", e => {
  if (owner !== "keyboard" || !arrows.delete(e.code)) return;
  if (arrows.size) keys();
  else { send("u", 200, 425); owner = null; }
});
// Setting either canvas dimension discards the picture. Wait until we can
// paint the next one, even if several resize events arrive during a turn.
addEventListener("resize", () => { resizing = true; });
function rest(hidden) {
  previous = null;
  asleep = hidden;
  if (hidden) cancel();
  sound.on(!hidden && !muted);
  if (!hidden && game.log.length) ready();
}
addEventListener("blur", cancel);
addEventListener("pagehide", () => rest(true));
addEventListener("pageshow", () => rest(document.hidden));
document.addEventListener("visibilitychange", () => rest(document.hidden));
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); lost = true; cancel(); sound.on(false); });
canvas.addEventListener("webglcontextrestored", () => { build(); sound.on(!muted); });

// Whose drop is whose, and by how many metres the first one leads.
function label(f, s) {
  if (f.practice || s.over || f.replay) return names.hide();
  const m = marks(f, s), k = innerHeight / f.tall, lead = m.gap < 0 ? 1 : 0, by = Math.abs(m.gap).toFixed(1) + " m ahead", apart = Math.max(0, 16 - Math.abs(m.silver - m.red) * k) / 2;
  for (const i of [0, 1]) names.put(i, (m.x - (i === lead ? 72 : 30) * m.unit) * innerWidth / f.w, (i ? m.red : m.silver) * k + (i === lead ? -apart : apart), { within: lesson.frame, ...(i === lead && { more: by }) });
}
function announce(s) {
  const metres = s.finish.margin;
  const by = metres < .01 ? "less than a centimetre" : metres < 1
    ? Math.round(metres * 100) + " cm" : metres.toFixed(2) + " m";
  result.querySelector("strong").textContent = ["You won", "Red won"][s.winner] ?? "Together";
  document.querySelector("#margin").textContent = (s.winner < 0 ? "" : "By " + by + "  ·  ") + s.finish.time.toFixed(2) + " s";
  result.className = "shown";
}
function frame(now) {
  requestAnimationFrame(frame);
  if (lost || asleep || (still && !resizing)) return;
  if (resizing) size();
  let dt = previous === null ? 0 : Math.max(0, Math.min((now - previous) / 1000, .1));
  previous = now;
  if (preparing) {
    try {
      const now = preparing(dt, late); // Nothing moves yet, so a late card may take its time.
      late ||= now === "late";
      problem.hidden = (waited += dt) < 1; // A word only for who has to wait.
      if (now !== "ready") return;
      preparing = null;
      problem.hidden = true;
      dt = 0; // Do not charge the race for any unshown time.
    } catch (error) {
      preparing = null;
      lost = true;
      problem.hidden = false;
      problem.textContent = "The sea could not prepare its picture. Try reloading or another browser.";
      console.warn(error);
      return;
    }
  }
  if (lesson.shows(game.s)) dt = 0;
  else if (!game.s.over && game.log.length) {
    elapsed += dt;
    while (elapsed + 1e-10 >= STEP && !game.s.over) {
      elapsed -= STEP;
      game.tick();
      if (!real) tell(game.s); lesson.saw(game.s);
      if (!muted) sound.tick(game.s);
    }
  } else if (game.s.over) {
    ending += dt;
    if (ending > .68 && !result.className) announce(game.s);
  }
  time += dt * (calm && !game.log.length ? .18 : 1);
  const f = game.look(game.s, canvas.width, canvas.height, time, ending, calm);
  f.detail = budget.detail; f.practice = !!real; // The line with the two drops tells of a race.
  draw(f, game.s); seen = f; label(f, game.s);
  if (!f.replay) lesson.draw(game.s);
  if (f.replay && result.className === "shown") result.className = "shown replay";
  still = f.still;
  if (!canvas.className) canvas.className = "ready";
  if (!muted) sound.follow(game.s, f);
  // Under sustained load keep drawing at the display rate. Only the sea's
  // resolution changes. The water and finger still take 120 steps a second.
  if (game.s.tick > 20 && !game.s.over && budget.measure(dt)) resizing = true;
}

build();
if (!lost && lesson.wanted) lesson.first();
if (!muted) sound.prepare();
frame(performance.now());
globalThis.playing = lost ? null : {
  get s() { return (real ?? kept?.game ?? game).s; },
  get log() { return real ? none : (kept?.game ?? game).log; },
  get lesson() { return lesson.rows; },
  get muted() { return muted; },
  get ready() { return lost || !!canvas.className; },
  sound,
};
