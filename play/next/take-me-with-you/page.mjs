import { STEP, tenth } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { start, step } from "./rules.mjs";
import { picture } from "./picture.mjs";

const query = new URLSearchParams(location.search), canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: true });
const chance = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
let scene = picture(gl), s, log, queued, pointer, width, height, unit;
let last = null, owed = 0, ended = 0, time = 0, muted = query.has("quiet");
const sound = createSound(), speaker = document.querySelector("#sound");
const echo = document.querySelector("#echo");
function volume() {
  sound.on(!muted);
  speaker.setAttribute("aria-pressed", String(!muted));
  speaker.textContent = muted ? "♩" : "♫";
}
function begin(seed) {
  s = start(seed);
  scene.reset(s);
  pointer = null; queued = []; log = []; last = null; owed = ended = 0;
  sound.from({ material: "string" });
}
function size() {
  const w = innerWidth, h = innerHeight;
  if (!w || !h) return;
  const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1500000 / (w * h)));
  canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
  unit = Math.min(w / 400, h / 600);
  width = w / unit; height = h / unit;
}
function touch(e, key) {
  queued.push([key, tenth(200 + (e.clientX - innerWidth / 2) / unit), tenth(e.clientY / unit)]);
}
canvas.onpointerdown = e => {
  if (pointer !== null || e.button !== 0) return;
  if (s.over) {
    if (ended < .6) return;
    begin(chance());
  }
  if (!muted) sound.ready();
  pointer = e.pointerId; canvas.setPointerCapture(pointer);
  touch(e, "d");
};
canvas.onpointermove = e => { if (pointer === e.pointerId) touch(e, "m"); };
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (pointer !== e.pointerId) return;
  touch(e, e.type === "pointerup" ? "u" : "c"); pointer = null;
};
function cancel() {
  if (pointer !== null) queued.push(["c", 0, 0]);
  pointer = null; last = null;
}
addEventListener("blur", cancel);
document.onvisibilitychange = () => { cancel(); sound.on(!muted && !document.hidden); };
document.querySelector("#again").onclick = () => begin(s.seed);
speaker.onclick = () => { muted = !muted; volume(); if (!muted) sound.ready(); };
addEventListener("resize", size);
canvas.onwebglcontextlost = e => { e.preventDefault(); cancel(); };
canvas.onwebglcontextrestored = () => { scene = picture(gl); scene.reset(s); size(); last = null; };

function run() {
  for (const row of queued) log.push([s.tick, ...row]);
  step(s, queued);
  scene.tick(s);
  queued.length = 0;
  if (!muted) for (const e of s.events) {
    if (e.kind === "catch") sound.play("snap", .65);
    if (e.kind === "release") sound.play("swish", .65);
    if (e.kind === "moon") sound.play("chord", [0, 4, 7, 12, 16], .15, .12);
    if (e.kind === "splash" && !e.id) sound.play("drop", 4, .3);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || gl.isContextLost() || !width) return;
  const dt = last == null ? STEP : Math.min(.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (s.over) ended += dt;
  else if (s.awake || queued.length) {
    owed += dt;
    while (owed >= STEP && !s.over) { run(); owed -= STEP; }
  }
  if (echo.hidden === !!s.bodies.at(-1).hand) echo.hidden = !echo.hidden;
  scene.draw(s, width, height, time, ended);
}
size(); volume(); begin(query.has("seed") ? Number(query.get("seed")) | 0 : chance());
globalThis.playing = { get s() { return s; }, get log() { return log; }, get muted() { return muted; }, sound };
requestAnimationFrame(frame);
