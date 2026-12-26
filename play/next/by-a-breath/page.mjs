import { STEP } from "../../kit/run.mjs";
import { race } from "./race.mjs";
import { REACH } from "./rules.mjs";
import { ocean } from "./view.mjs";
import { readyToPaint } from "./gl.mjs";
import { song } from "./song.mjs";
import { pace } from "./pace.mjs";

const ask = new URLSearchParams(location.search);
const calm = ask.has("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = document.querySelector("canvas"), problem = document.querySelector("#problem");
const result = document.querySelector("output"), speaker = document.querySelector("#sound");
const sound = song(), budget = pace();
let muted = ask.has("quiet");
speaker.setAttribute("aria-pressed", String(!muted));
const drawSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
const first = ask.has("seed") && Number.isInteger(+ask.get("seed")) ? Number(ask.get("seed")) | 0 : drawSeed();
let game = race(first), owner = null, time = 0, elapsed = 0, ending = 0, previous = null;
let draw, gl, preparing, waited = 0, late = false, scale = 1, lost = false, resizing = false, still = false;
let asleep = document.hidden;
const arrows = new Set();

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
  if (last) game.send("c", last[2], last[3]);
  owner = null;
  arrows.clear();
}
function reset(seed) {
  cancel();
  sound.clear();
  game = race(seed);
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
document.querySelector("#again").onclick = () => { ready(); reset(game.s.seed); };
function point(letter, event) {
  game.send(letter, (event.clientX - innerWidth / 2) / scale + 200, (event.clientY - innerHeight / 2) / scale + 380);
}
function begin(id) {
  if (lost || asleep) return false;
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
  game.send("m", 200 + REACH * dx, 425 + REACH * dy);
}
addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === "KeyR") { reset(game.s.seed); return; }
  if (e.code === "KeyM") { soundSwitch(); return; }
  if (e.target instanceof HTMLButtonElement && e.code === "Space") return;
  if (e.code !== "Space" && !e.code.startsWith("Arrow")) return;
  e.preventDefault();
  if (owner !== "keyboard") {
    if (!begin("keyboard")) return;
    game.send("d", 200, 425);
  }
  arrows.add(e.code);
  keys();
});
addEventListener("keyup", e => {
  if (owner !== "keyboard" || !arrows.delete(e.code)) return;
  if (arrows.size) keys();
  else { game.send("u", 200, 425); owner = null; }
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
  if (!game.s.over && game.log.length) {
    elapsed += dt;
    while (elapsed + 1e-10 >= STEP && !game.s.over) {
      elapsed -= STEP;
      game.tick();
      if (!muted) sound.tick(game.s);
    }
  } else if (game.s.over) {
    ending += dt;
    if (ending > .68 && !result.className) announce(game.s);
  }
  time += dt * (calm && !game.log.length ? .18 : 1);
  const f = game.look(game.s, canvas.width, canvas.height, time, ending, calm);
  f.detail = budget.detail;
  draw(f, game.s);
  if (f.replay && result.className === "shown") result.className = "shown replay";
  still = f.still;
  if (!canvas.className) canvas.className = "ready";
  if (!muted) sound.follow(game.s, f);
  // Under sustained load keep drawing at the display rate. Only the sea's
  // resolution changes. The water and finger still take 120 steps a second.
  if (game.s.tick > 20 && !game.s.over && budget.measure(dt)) resizing = true;
}

build();
if (!muted) sound.prepare();
frame(performance.now());
globalThis.playing = lost ? undefined : {
  get s() { return game.s; },
  get log() { return game.log; },
  get muted() { return muted; },
  sound,
};
