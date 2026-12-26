import { STEP, tenth } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { start, step } from "./rules.mjs";
import { createView } from "./view.mjs";

const canvas = document.querySelector("canvas");
const params = new URLSearchParams(location.search);
const view = createView(canvas, params);
const sound = createSound(), muted = params.has("quiet");
sound.on(!muted);
let s, log, due, pointer, then, debt, tape;

function reset(seed, recording = null) {
  s = start(seed);
  due = []; log = []; pointer = null; then = undefined; debt = 0; tape = recording;
  view.reset(s);
}
reset(Number(params.get("seed") ?? 7) | 0);
document.querySelector("button").onclick = () => reset(s.seed);
function send(key, e) {
  const gain = 400 / Math.min(canvas.clientWidth, canvas.clientHeight);
  due.push([key, tenth(e.clientX * gain), tenth(e.clientY * gain)]);
}
canvas.onpointerdown = e => {
  if (pointer !== null || e.button !== 0) return;
  if (s.over || tape) reset(s.seed);
  sound.ready(); pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  send("d", e);
};
canvas.onpointermove = e => { if (e.pointerId === pointer) send("m", e); };
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (e.pointerId !== pointer) return;
  send(e.type === "pointerup" ? "u" : "c", e);
  pointer = null;
};
document.onvisibilitychange = () => {
  then = undefined;
  if (document.hidden && pointer !== null) { due.push(["c", 0, 0]); pointer = null; }
};

function tick() {
  let finger;
  while (tape ? tape.log[log.length]?.[0] <= s.tick : due.length) {
    const [key, x, y] = tape ? tape.log[log.length].slice(1) : due.shift();
    log.push([s.tick, key, x, y]);
    finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
    if (key !== "m") break;
  }
  step(s, finger);
  view.tick(s);
}

function frame(now) {
  if (!s.over && (due.length || log.length || tape)) {
    debt += Math.min(.1, (now - (then ?? now)) / 1000);
    while (debt >= STEP && !s.over && (!tape || s.tick < tape.ticks)) {
      tick();
      debt -= STEP;
    }
  }
  then = now;
  view.draw(s, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// The page, the recorder and a local replay all use the same finger.
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, muted };
globalThis.secondSplash = {
  record: () => ({ seed: s.seed, ticks: s.tick, log: log.slice() }),
  replay: recording => reset(recording.seed, recording),
  seek(ticks) {
    if (!tape) return;
    if (ticks < s.tick) reset(tape.seed, tape);
    tape.ticks = ticks;
    while (!s.over && s.tick < ticks) tick();
    view.draw(s, s.tick * STEP);
  },
};
