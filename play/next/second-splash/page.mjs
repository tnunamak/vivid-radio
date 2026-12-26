import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { createSound } from "../../kit/sound.mjs";
import { start, step } from "./rules.mjs";
import { WIN } from "./shoal.mjs";
import { createView } from "./view.mjs";

const canvas = document.querySelector("canvas");
const params = new URLSearchParams(location.search);
const view = createView(canvas, params);
const sound = createSound(), muted = params.has("quiet");
sound.on(!muted);
const end = document.querySelector("#end"), outputs = [...document.querySelectorAll("output")];
const draw = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
const options = { mode: params.has("solo") ? "solo" : "rival", level: clamp(parseInt(params.get("level")) || 1, 1, 3) };
let s, log, due, pointer, then, debt, tape, finished;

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
  s = start(seed, recording ?? options);
  due = []; log = []; pointer = null; then = undefined; debt = 0; tape = recording;
  view.reset(s); score();
}
reset(Number(params.get("seed") ?? draw()) | 0);
document.querySelector("button").onclick = () => reset(s.seed);
function send(key, e) {
  const gain = 400 / Math.min(canvas.clientWidth, canvas.clientHeight);
  due.push([key, tenth(e.clientX * gain), tenth(e.clientY * gain)]);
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
  const events = step(s, finger);
  if (events.some(e => e.kind === "scatter")) score();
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
  view.draw(s, tape ? s.tick * STEP : now / 1000, s.over && !tape ? Math.max(0, now - finished) / 1000 : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// The page, the recorder and a local replay all use the same finger.
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, muted };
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
