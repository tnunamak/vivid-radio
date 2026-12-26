import { STEP, tenth, clamp } from "../../kit/run.mjs";
import { ladder } from "../../kit/shelf.mjs";
import { colours, names } from "./coats.mjs";
import { oceanSound } from "./sound.mjs";
import { prepare } from "./voices.mjs";
import { RIVALS, launch, start, step } from "./rules.mjs";
import { meals, rest, shoal, WIN } from "./shoal.mjs";
import { createView } from "./view.mjs";
import { onWater } from "./lens.mjs";
import { beside, clearance, CLEAR, place, PULL } from "./hint.mjs";
import { firstPress, tempo } from "./pace.mjs";
import { teacher } from "./teacher.mjs";
import { after as settle, careers, change, choices, moment, open, witness } from "./career.mjs";
import { button, feats, print, season } from "./card.mjs";

const canvas = document.querySelector("canvas");
const press = document.querySelector("#press");
const finger = press.querySelector("path"), ring = press.querySelector("circle");
const stroke = press.querySelector("line");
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
const fixed = params.has("level") || mode === "solo";
// An empty shelf means a first race. Even a loss leaves a level of at least one.
const levels = fixed ? null : ladder("secondsplash", { from: 0, most: RIVALS.length, falls: true });
const preset = clamp(parseInt(params.get("level")) || 1, 1, RIVALS.length);
let upcoming = draw();
let s, log, due, pointer, anchor, then, debt, tape, finished, seen, readyAt, idle;
// The name stands over the first race of a visit, and the first tape.
let opening = true, taped = null;
// What has been won between races. A set level is practice and keeps none.
const kept = careers(fixed ? null : "secondsplash"), race = witness();
const find = q => document.querySelector(q), home = find("#home"), coat = find("#coat");
let career, coming = preset;
let spot = null; // Where the drawn hand is on this landing, from the fish.

function score(catches = []) {
  document.body.classList.toggle("crowd", s.players.length > 2);
  outputs.forEach((out, i) => {
    const caught = catches.find(e => e.who === i), held = meals(s).filter(m => m.who === i).length;
    out.hidden = s.mode === "solo" || i >= s.players.length;
    if (out.hidden) return;
    if (i) out.style.color = colours[i];
    out.replaceChildren(...Array.from({ length: WIN }, (_, j) => {
      const fin = document.createElement("i");
      if (j < s.score[i]) fin.className = "full";
      if (j >= s.score[i] && j < s.score[i] + held) fin.className = "loose";
      if (caught && j + 1 === s.score[i] && !tape) fin.classList.add("caught");
      return fin;
    }));
    if (caught && !calm && !tape && !out.hidden) {
      const p = view.screen(caught);
      const fin = out.children[s.score[i] - 1], box = fin.getBoundingClientRect();
      const x = p.x - box.left - box.width / 2, y = p.y - box.top - box.height / 2;
      fin.animate([
        { translate: x + "px " + y + "px", backgroundColor: "#ffb512", scale: 1.52, offset: 0 },
        { translate: (x * .42 + (i ? 38 : -38)) + "px " + y * .41 + "px", backgroundColor: "#fff489", scale: 1.13, offset: .43 },
        { translate: "0 0", scale: 1.65, offset: .76 },
        { translate: "0 0", scale: 1 }
      ], { duration: 510, easing: "ease-out" });
    }
    out.setAttribute("aria-label", names[i] + " " + s.score[i] + (held ? ", holding a catch" : ""));
  });
  end.hidden = !s.over;
  if (s.over) {
    const other = s.winner === 0 ? Math.max(...s.score.slice(1)) : s.score[0];
    if (s.splash?.tick === s.tick && !tape && !calm) {
      end.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 360, duration: 180, fill: "backwards" });
    }
    find("#result").textContent = names[s.winner] + " won " + s.score[s.winner] + "–" + other;
    // A win brings a bigger field. A close loss keeps the same race.
    if (!tape) {
      coming = clamp(s.level + (s.winner === 0 ? 1 : s.score[0] < 3 ? -1 : 0), 1, RIVALS.length);
      levels?.reach(coming);
      if (s.winner !== 0 && s.level < 3) teach.forget();
    }
    finished = performance.now();
  }
}

// The race is over: say the best thing that happened in it, and what it won.
function card() {
  const r = race.read, was = career, { career: now, news } = settle(was, r), best = moment(r, was.said);
  end.classList.toggle("won", r.won);
  end.querySelector("strong").textContent = best.line;
  find("#print").innerHTML = print(r.flights, tape ? {} : was.look);
  find("#feats").innerHTML = tape ? "" : feats(open(was, s.level), news);
  // A season that has just been won is shown full, once.
  find("#next").innerHTML = tape ? "" : season(now, RIVALS[coming - 1], news.beaten);
  if (tape) return;
  career = kept.save({ ...now, said: best.said, skills: teach.skills });
  if (news.looks.length) view?.wear(career.look);
  wardrobe(true);
}
// Coats are changed between races, on the fish itself.
function wardrobe(shown) {
  coat.hidden = !shown || !!tape || choices(career) < 2;
  if (!coat.hidden) coat.innerHTML = button(career);
}
coat.onclick = () => {
  career = kept.save(change(career));
  view.wear(career.look);
  wardrobe(true);
};

// Has the recording switch moved since the last race? The first race of
// a visit counts too. Asking ladder twice would hide the answer.
const switched = () => levels ? levels.look() !== undefined : !s;

function reset(seed, recording = null, fresh = !recording && switched()) {
  sound.reset();
  const saved = recording ? null : levels?.anew();
  s = start(seed, recording ? { league: 0, ...recording } : { mode, level: saved || preset });
  spot = null;
  due = []; log = []; pointer = null; then = undefined; debt = 0; tape = recording;
  readyAt = performance.now(); idle = seen = 0;
  if (upcoming === seed) {
    upcoming = draw();
    if (upcoming === seed) upcoming ^= 1;
  }
  if (recording) taped ??= recording.log;
  career = kept.load(s.level); race.reset();
  // A tape is swum in the plain coat, on whatever phone it is shown.
  view?.wear(recording ? {} : career.look);
  const known = career.beaten || career.feats.length || career.season > 1;
  home.hidden = !!recording || !opening || !known;
  if (!home.hidden) home.innerHTML = season(career, s.players.length - 1);
  wardrobe(!home.hidden);
  // Each side of the switch has its own level, and so its own lesson.
  const named = recording ? recording.log === taped : opening;
  teach.reset(s, { fresh: recording ? 1 : fresh ? 2 : null, taught: !recording || named, skills: recording ? [] : career.skills });
  view?.reset(s, recording || mode === "solo" ? null : upcoming, named);
  score();
}
reset(Number(params.get("seed") ?? draw()) | 0);
document.querySelector("#restart").onclick = () => reset(s.seed);
function enqueue(key, x, y) {
  if (s.over) return;
  log.push([s.tick, key, x, y]);
  due.push([key, x, y]);
}
function send(key, e) {
  if (key === "d") {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    anchor = { x: e.clientX, y: e.clientY, gain: 400 / Math.min(w, h), aspect: w / h };
  }
  const bank = onWater(e.clientX - anchor.x, e.clientY - anchor.y, anchor.aspect);
  enqueue(key, tenth((anchor.x + bank.x) * anchor.gain), tenth((anchor.y + bank.y) * anchor.gain));
}
canvas.onpointerdown = e => {
  if (!active || pointer !== null || e.button !== 0) return;
  // A hand still steering at the last catch must not wipe the result away.
  if (s.over && !tape && seen < .8) return;
  if (s.over || tape) reset(s.over ? upcoming : s.seed);
  // The switch on the surrounding page may have changed while we waited.
  else if (!log.length && switched()) reset(s.seed, null, true);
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
canvas.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  graphics = false;
  document.body.classList.remove("ready");
  attention(visible);
});
canvas.addEventListener("webglcontextrestored", async () => {
  await view.prepare(s);
  graphics = true;
  attention(visible);
  document.body.classList.add("ready");
});

function tick() {
  let finger, pressed = false;
  while (tape ? tape.log[log.length]?.[0] <= s.tick : due.length) {
    const [key, x, y] = tape ? tape.log[log.length].slice(1) : due.shift();
    if (tape) log.push(tape.log[log.length].slice());
    pressed = key === "d";
    finger = { down: key === "d" || key === "m", cancel: key === "c", x, y };
    if (key !== "m") break;
  }
  teach.touch(s, finger);
  const events = step(s, finger);
  const catches = events.filter(e => e.kind === "scatter");
  if (catches.length || events.some(e => e.kind === "take" || e.meal)) score(catches);
  if (!tape) {
    sound.hit(s, pressed);
    if (!muted && !calm && events.some(e => !e.who && e.kind === "leap" && e.kick > 16)) {
      navigator.vibrate?.(14);
    }
  }
  if (!tape && events.some(e => e.kind === "leap" && !e.who)) opening = false;
  race.tick(s, events);
  if (s.over) card();
  const said = teach.tick(s, events);
  if (said && !tape && !s.over) sound.answer(s, said.kind === "right");
  if (s.tick === 1) { home.hidden = true; wardrobe(false); }
  view.tick(s);
}

function showPress(waiting) {
  const f = s.players[0], turn = teach.stroke(s, waiting);
  let t = turn || teach.hand && firstPress(s);
  if (!t || t >= 1) {
    // Under a finger the hand fades. Otherwise its stroke is over.
    const left = f.hand && !calm && !press.hidden ? press.style.opacity * .78 : 0;
    press.style.opacity = left;
    press.hidden = !(left > .05);
    return;
  }
  if (calm) t = turn ? .69 : .41;
  const a = view.screen(f), b = view.screen(shoal(s));
  const dx = b.x - a.x, dy = b.y - a.y, far = Math.max(1, Math.hypot(dx, dy));
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // A fish that waits looks at the gold.
  const line = { x: dx / far, y: dy / far };
  const way = !f.wet ? f : rest(s) ? { vx: shoal(s).x - f.x, vy: shoal(s).y - f.y } : launch(f);
  const ahead = 4.5 / (Math.hypot(way.vx, way.vy) || 1);
  const face = view.screen({ x: f.x + way.vx * ahead, y: f.y + way.vy * ahead });
  let at;
  if (turn) {
    // Next to the fish, clear of its face for the whole stroke. It keeps
    // that place until the fish leaps or the gold moves on.
    const n = shoal(s).n;
    if (spot?.n !== n || spot.launches !== f.launches) {
      const p = place(beside(a, line, w, h), { x: line.x * PULL, y: line.y * PULL }, [face], w, h);
      spot = { n, launches: f.launches, x: p.x - a.x, y: p.y - a.y };
    }
    at = { x: a.x + spot.x, y: a.y + spot.y };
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
  press.hidden = clearance({ x: at.x + x, y: at.y + y }, { x: 0, y: 0 }, [face]) < CLEAR;
  press.style.left = at.x + "px";
  press.style.top = at.y + "px";
  stroke.setAttribute("x2", 31 + x);
  stroke.setAttribute("y2", 28 + y);
  press.style.opacity = .91 * Math.min(1, t * 7, (1 - t) * 9);
  finger.style.transform = `translate(${x}px,${y + (1 - touch - up) * 23}px) rotate(-15deg) scale(${1.09 - .23 * (touch - up)})`;
  // The ring opens under the press, and again where the finger lets go.
  const gone = up > 0;
  ring.style.transform = `translate(${gone ? x : 0}px,${gone ? y : 0}px) scale(${.71 + 1.05 * Math.sqrt(gone ? up : pulse)})`;
  ring.style.opacity = 1 - .92 * (gone ? up : pulse);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!active) return;
  if (!s.over && (tape ? s.tick < tape.ticks : due.length || log.length)) {
    const ms = now - (then ?? now);
    if (!tape) view.measure(ms);
    debt += Math.min(.1, ms / 1000) * (calm ? 1 : tempo(s, view.slow) * teach.pace(s.tick));
    // A lift during a slow opening still leaves the hand immediately.
    if (!tape && pointer === null && due.length && s.tick < view.slow) debt = Math.max(debt, STEP);
    while (debt >= STEP && !s.over && (!tape || s.tick < tape.ticks)) {
      tick();
      debt -= STEP;
    }
  }
  // Only pictures that were shown count, so a stall cannot use the time up.
  else if (s.over) seen += Math.min(.1, (now - (then ?? now)) / 1000);
  then = now;
  if (!document.body.classList.contains("ready")) return;
  // The whole sea follows the same clock as the race. Ease the small
  // movement of the resting fins into it, without jumping on touch.
  if (!s.tick && !tape) idle = .31 * Math.sin((now - readyAt) * .00174);
  const elapsed = s.over && !tape ? Math.max(0, now - finished) / 1000 : 0;
  const after = !calm && s.splash?.tick === s.tick ? elapsed - Math.min(.29, .73 * elapsed) : elapsed;
  const time = s.tick * STEP + after + idle * Math.max(0, 1 - s.tick / 96);
  const waiting = !s.tick && !tape ? Math.max(0, (now - readyAt) / 1000) : 0;
  const aim = view.draw(s, time, after, waiting, calm ? 0 : debt / STEP);
  showPress(waiting);
  // A line that has gone gold means a lift now would reach the school.
  teach.draw(s, waiting, aim, s.level === 1 && home.hidden);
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
  get ready() { return document.body.classList.contains("ready"); },
  get muted() { return muted; }, performance: view.performance,
};
if (!view) {
  document.body.className = "unavailable";
  document.body.textContent = "Second Splash needs WebGL 2 to draw the sea.";
} else {
  await view.prepare(s);
  readyAt = performance.now();
  view.draw(s, s.tick * STEP);
  document.body.classList.add("ready");
}

// The page, the recorder and a local replay all use the same finger.
globalThis.secondSplash = view && {
  record: () => ({ seed: s.seed, mode: s.mode, level: s.level, league: s.league ?? 0, ticks: s.tick, log: log.slice() }),
  replay: recording => reset(recording.seed, { ...recording }),
  seek(ticks) {
    if (!tape || !Number.isInteger(ticks) || ticks < 0 || ticks > 120 * 1200) return;
    if (ticks < s.tick) reset(tape.seed, tape);
    tape.ticks = ticks;
    while (!s.over && s.tick < ticks) tick();
    view.draw(s, s.tick * STEP);
  },
};
