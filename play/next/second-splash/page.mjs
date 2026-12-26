import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { oceanSound } from "./sound.mjs";
import { start, step } from "./rules.mjs";
import { WIN } from "./shoal.mjs";
import { createView } from "./view.mjs";
import { onWater } from "./lens.mjs";

const canvas = document.querySelector("canvas");
const params = new URLSearchParams(location.search);
const view = createView(canvas, params);
const sound = oceanSound(), speaker = document.querySelector("#speaker");
let muted = params.has("quiet");
try { muted ||= localStorage.getItem("second-splash:mute") === "1"; } catch { /* Private window. */ }
function volume() {
  speaker.setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
  speaker.classList.toggle("off", muted);
  sound.on(!muted && !document.hidden);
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
const options = { mode: params.has("solo") ? "solo" : "rival", level: clamp(parseInt(params.get("level")) || 1, 1, 3) };
let s, log, due, pointer, anchor, then, debt, tape, finished;

function score() {
  outputs.forEach((out, i) => {
    out.hidden = s.mode === "solo";
    out.replaceChildren(...Array.from({ length: WIN }, (_, j) => {
      const fin = document.createElement("i");
      if (j < s.score[i]) fin.className = "full";
      return fin;
    }));
    out.setAttribute("aria-label", (i ? "Red" : "You") + " " + s.score[i]);
  });
  end.hidden = !s.over;
  if (s.over) {
    end.querySelector("strong").textContent = s.winner === 0 ? "You won" : "Red won";
    finished = performance.now();
  }
}

function reset(seed, recording = null) {
  sound.reset();
  s = start(seed, recording ?? options);
  due = []; log = []; pointer = null; then = undefined; debt = 0; tape = recording;
  view.reset(s); score();
}
reset(Number(params.get("seed") ?? draw()) | 0);
document.querySelector("#restart").onclick = () => reset(s.seed);
function send(key, e) {
  if (key === "d") {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    anchor = { x: e.clientX, y: e.clientY, gain: 400 / Math.min(w, h), aspect: w / h };
  }
  const bank = onWater(e.clientX - anchor.x, e.clientY - anchor.y, anchor.aspect);
  due.push([key, tenth((anchor.x + bank.x) * anchor.gain), tenth((anchor.y + bank.y) * anchor.gain)]);
}
canvas.onpointerdown = e => {
  if (pointer !== null || e.button !== 0) return;
  if (s.over && performance.now() - finished < 360) return;
  if (s.over || tape) reset(s.over ? draw() : s.seed);
  sound.ready(); pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  send("d", e);
};
canvas.onpointermove = e => { if (e.pointerId === pointer) send("m", e); };
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (e.pointerId !== pointer) return;
  if (e.type === "pointerup") sound.ready();
  send(e.type === "pointerup" ? "u" : "c", e);
  pointer = null;
};
document.onvisibilitychange = () => {
  then = undefined;
  volume();
  if (document.hidden && pointer !== null) { due.push(["c", 0, 0]); pointer = null; }
};

function tick() {
  let finger, pressed = false;
  while (tape ? tape.log[log.length]?.[0] <= s.tick : due.length) {
    const [key, x, y] = tape ? tape.log[log.length].slice(1) : due.shift();
    log.push([s.tick, key, x, y]);
    pressed = key === "d";
    finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
    if (key !== "m") break;
  }
  const events = step(s, finger);
  if (events.some(e => e.kind === "scatter")) score();
  if (!tape) sound.hit(s, pressed);
  view.tick(s);
}

function frame(now) {
  if (!s.over && (tape ? s.tick < tape.ticks : due.length || log.length)) {
    debt += Math.min(.1, (now - (then ?? now)) / 1000);
    while (debt >= STEP && !s.over && (!tape || s.tick < tape.ticks)) {
      tick();
      debt -= STEP;
    }
  }
  then = now;
  const aim = view.draw(s, tape ? s.tick * STEP : now / 1000, s.over && !tape ? Math.max(0, now - finished) / 1000 : 0);
  if (!tape) sound.fly(s, aim);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// The page, the recorder and a local replay all use the same finger.
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, get muted() { return muted; } };
globalThis.secondSplash = {
  record: () => ({ seed: s.seed, mode: s.mode, level: s.level, ticks: s.tick, log: log.slice() }),
  replay: recording => reset(recording.seed, { ...recording }),
  seek(ticks) {
    if (!tape || !Number.isInteger(ticks) || ticks < 0 || ticks > 120 * 1200) return;
    if (ticks < s.tick) reset(tape.seed, tape);
    tape.ticks = ticks;
    while (!s.over && s.tick < ticks) tick();
    view.draw(s, s.tick * STEP);
  },
};
