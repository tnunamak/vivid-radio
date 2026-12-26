import { STEP, tenth } from "../../kit/run.mjs";
import { ladder } from "../../kit/shelf.mjs";
import { prepare } from "../../kit/sound.mjs";
import { elapsed, pace } from "./pace.mjs";
import { throwPower } from "./motion.mjs";
import { returning } from "./wake.mjs";
import { instrument } from "./instrument.mjs";
import { start, step } from "./rules.mjs";
import { picture } from "./picture.mjs";

const query = new URLSearchParams(location.search), canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: true });
globalThis.playing = gl ? play() : unavailable();
if (!gl) delete globalThis.playing;

function unavailable() {
  const line = document.createElement("p");
  line.textContent = "Take Me With You needs WebGL 2. This browser couldn’t start it.";
  document.body.replaceChildren(line);
}

// A browser can deliver the whole touch to a button in a frame and
// withhold the following click. Take the lift once, even if both arrive.
function button(el, action) {
  let lift = -Infinity;
  el.onpointerup = e => {
    if (e.pointerType !== "touch" || !e.isPrimary) return;
    lift = e.timeStamp;
    const b = el.getBoundingClientRect();
    if (e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) action();
  };
  el.onclick = e => {
    if (e.detail && e.pointerType !== "mouse" && e.timeStamp - lift < 650) return;
    action();
  };
}

function play() {
  const chance = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  const calm = query.has("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let scene = picture(gl, calm), s, log, queued, pointer, width, height, unit;
  let last = null, owed = 0, ended = 0, time = 0, muted = query.has("quiet");
  const sound = instrument(), speaker = document.querySelector("#sound"), rate = pace();
  const rungs = ladder("takeme", { most: 18, falls: true });
  const echo = document.querySelector("#echo"), arrival = document.querySelector("#arrival");
  const company = document.querySelector("#company"), race = document.querySelector("#race");
  const winner = document.querySelector("#winner"), margin = document.querySelector("#margin");
  const firstLight = document.querySelector("#first-light");
  const names = ["You", "Gold", "Jade", "Iris"];
  let glass = false, paused = false;
  function volume() {
    sound.on(!muted && !paused && !document.hidden);
    speaker.setAttribute("aria-pressed", String(!muted));
  }
  function begin(seed, level = rungs.anew()) {
    s = start(seed, { level });
    scene.reset(s);
    pointer = null; queued = []; log = []; last = null; owed = ended = 0;
    arrival.hidden = company.hidden = race.hidden = echo.hidden = true;
    race.textContent = s.crew.length > 1 ? "Reach the moon first, hand in hand" : "Beat Gold to the moon, hand in hand";
    rate.pause(); sound.reset();
  }
  function size() {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return;
    const [a, b] = rate.size(w, h, devicePixelRatio);
    if (canvas.width !== a) canvas.width = a;
    if (canvas.height !== b) canvas.height = b;
    unit = Math.min(w / 400, h / 600);
    width = w / unit; height = h / unit;
  }
  function touch(e, key) {
    if (s.over) return;
    const row = [key, tenth(200 + (e.clientX - innerWidth / 2) / unit), tenth(e.clientY / unit)];
    log.push([s.tick, ...row]);
    queued.push(row);
  }
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (pointer !== null || e.button !== 0 || document.hidden || gl.isContextLost()) return;
    if (paused) resume();
    if (s.over) begin(chance());
    if (!log.length) {
      // Recording might have changed while the starting pair waited.
      const level = rungs.look();
      if (level !== undefined && level !== s.level) begin(s.seed, level);
    }
    glass = e.pointerType === "touch";
    if (!muted) sound.ready();
    pointer = e.pointerId; canvas.setPointerCapture(pointer);
    touch(e, "d");
  };
  canvas.onpointermove = e => { if (pointer === e.pointerId) touch(e, "m"); };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    if (!muted && e.type === "pointerup") sound.ready();
    touch(e, e.type === "pointerup" ? "u" : "c"); pointer = null;
  };
  function cancel() {
    if (pointer !== null) touch({ clientX: innerWidth / 2, clientY: 0 }, "c");
    pointer = null; last = null;
    rate.pause();
  }
  function pause() { paused = true; cancel(); sound.on(false, true); }
  function resume() {
    if (document.hidden || gl.isContextLost()) return;
    paused = false; last = null;
    sound.on(!muted);
    if (s.awake && !muted) sound.ready();
  }
  addEventListener("blur", pause); addEventListener("focus", resume);
  addEventListener("pagehide", pause); addEventListener("pageshow", resume);
  document.addEventListener("freeze", pause); document.addEventListener("resume", resume);
  document.onvisibilitychange = () => document.hidden ? pause() : resume();
  button(document.querySelector("#again"), () => begin(s.seed));
  addEventListener("keydown", e => { if (e.key === "r" && !e.metaKey && !e.ctrlKey && !e.altKey) begin(s.seed); });
  button(speaker, () => { muted = !muted; volume(); if (!muted) sound.ready(); });
  addEventListener("resize", () => {
    if (pointer !== null && Math.abs(innerWidth - width * unit) > 1) cancel();
    size();
  });
  // WebGL loss and restoration are events, without matching on... attributes.
  // Taking responsibility for loss is what lets the browser restore it.
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); pause(); });
  canvas.addEventListener("webglcontextrestored", () => {
    scene = picture(gl, calm);
    scene.reset(s); size(); resume();
  });

  function run() {
    step(s, queued);
    if (s.over) rungs.reach(s.level + (s.winner === 0 ? 1 : -1));
    scene.tick(s, queued);
    queued.length = 0;
    sound.tick(s);
    if (glass && !calm && !muted && s.events.length && navigator.userActivation?.hasBeenActive) {
      for (const e of s.events) {
        const buzz = e.kind === "moon" ? [15, 45, 15] : e.kind === "taut" ? 6
          : e.kind === "release" && throwPower(e) > .7 ? 12 : 0;
        if (buzz) try { navigator.vibrate?.(buzz); } catch { glass = false; }
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (paused || document.hidden || gl.isContextLost() || !width) return;
    if (last !== null && s.awake && !s.over && rate.frame(now - last)) size();
    const dt = last == null ? STEP : Math.min(.1, (now - last) / 1000);
    last = now;
    time += dt;
    if (s.over) ended += dt;
    else if (s.awake || queued.length) {
      owed += dt;
      while (owed >= STEP && !s.over) { run(); owed -= STEP; }
    }
    if (s.over && ended >= 1.25 && arrival.hidden) {
      const won = s.winner === 0;
      const next = won ? s.crew.reduce((a, b) => (a.nearest ?? Infinity) <= (b.nearest ?? Infinity) ? a : b) : s;
      const name = id => names[s.bodies[id].badge ?? 0];
      const gap = next.nearest;
      winner.textContent = name(s.champion) + " won  ·  " + elapsed(s.tick);
      company.textContent = "Race " + s.level + " of 18 · House-made strokes";
      margin.textContent = gap == null ? "Enter the moon hand in hand"
        : name(next.id ?? 0) + " got within " + (Math.ceil(gap * 10) / 10).toFixed(1) + " m";
      arrival.hidden = company.hidden = false;
    }
    // Leave the opening wordless. If the race is still on, name the two
    // things the stars and the engraved hands have been showing.
    const nameRace = !s.over && s.tick >= 15 * 120 && s.tick < 19 * 120;
    if (race.hidden === nameRace) race.hidden = !nameRace;
    const visible = !s.over && s.tick >= 19 * 120 && !!(returning(s) || s.bodies.at(-1).hand);
    if (echo.hidden === visible) echo.hidden = !visible;
    scene.draw(s, width, height, time, ended, rate.detail);
    if (!firstLight.hidden) firstLight.hidden = true;
  }
  size(); volume(); begin(query.has("seed") ? Number(query.get("seed")) | 0 : chance());
  sound.warm();
  requestAnimationFrame(frame);
  if (!muted && globalThis.AudioBuffer) requestAnimationFrame(() => setTimeout(() => prepare("string"), 0));
  return { get s() { return s; }, get log() { return log; }, get muted() { return muted; }, get detail() { return rate.tier; }, sound };
}
