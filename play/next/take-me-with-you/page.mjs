import { STEP, tenth } from "../../kit/run.mjs";
import { ladder } from "../../kit/shelf.mjs";
import { prepare } from "../../kit/sound.mjs";
import { elapsed, pace } from "./pace.mjs";
import { throwPower } from "./motion.mjs";
import { instrument } from "./instrument.mjs";
import { inMoon, start, step } from "./rules.mjs";
import { picture } from "./picture.mjs";
import { DANCED } from "./lens.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { LESSON, namesOf, rolesOf } from "../../kit/roles.mjs";
import * as first from "./first.mjs";

const query = new URLSearchParams(location.search), canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: true });
globalThis.playing = gl ? play() : unavailable();

function unavailable() {
  const line = document.createElement("p");
  line.textContent = "Take Me With You needs WebGL 2. This browser couldn’t start it.";
  document.body.replaceChildren(line);
  return null;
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
  const arrival = document.querySelector("#arrival"), company = document.querySelector("#company");
  const winner = document.querySelector("#winner"), margin = document.querySelector("#margin");
  const firstLight = document.querySelector("#first-light");
  const roles = rolesOf("takeme").who, names = roles.map(it => it.name), tags = namesOf("takeme");
  const LINE = 18; // How far the moon still is stands under it: for everybody who races, and in the practice for the player.
  // When a low moon goes down in the picture they stay in it, over the buttons and the place of the lowest word.
  const metres = i => Math.min((scene.moon.y + scene.moon.r) * unit + 15, innerHeight - 141 - LINE * (racers() - 1)) + LINE * i;
  const racers = () => real || !s.crew ? 1 : 1 + s.crew.length;
  let glass = false, paused = false, alone = false, slid = first.slide(), heedless = first.heedless(), kept = null, real = null; // The race that waits while the first one teaches.
  const none = [], silks = roles.map(it => it.colour), badge = id => s.bodies[id]?.badge ?? 0;
  const lesson = createLesson({
    name: "takeme", canvas: () => canvas, calm, wake: "Take somebody to the moon!", say: first.say, judge: first.judge, you: first.you, rests: first.rests, ideas: first.ideas, onward: first.onward, threat: { ...first.threat, top: "77%", begin: copy, run() { run([]); }, end: back }, steady: true, night: true,
    path: q => first.path(q, b => { const p = scene.at(b.x, b.y); return { x: 200 + p.x - width / 2, y: p.y, h: height }; }),
    place(x, y, side) { const p = scene.at(x, y), at = p.y * unit; return [p.x * unit, side < 0 ? Math.max(at, metres(racers() - 1) + 55) : side > 0 ? Math.min(at, metres(0) - 30) : at]; }, // side: a word under the metres, with room for how far it floats up, or over them.
    glass: (x, y) => [innerWidth / 2 + (x - 200) * unit, y * unit],
    // The hand flies with a copy.
    demo: {
      begin() { copy(structuredClone(s)); },
      step(rows) { run(rows); return s; },
      end: back,
    },
    goal: { say: "Take somebody to the moon!", top: "77%", ms: 1900, begin() { copy(first.goal(s)); }, step() { run([]); }, end: back },
    clear(q) { if (q.grip && first.leads(q)) return { top: "77%" }; const { x, y, r } = scene.moon; return { x: x * unit, y: y * unit, r: r * unit + 8 + LINE * racers() }; }, // And the metres under it.
    match: () => real ?? s, begin(wait) { teach(wait, 0); }, renew(uses, wait) { teach(wait, uses); }, done(wait) { begin(wait.seed); },
  });
  function copy(other) { kept = { s, owed, ended }; s = other; scene.reset(s); }
  function back() { ({ s, owed, ended } = kept); kept = null; scene.reset(s); }
  function teach(wait, uses) { begin(wait.seed); real = wait; s = first.practice(wait.seed, uses); scene.reset(s); }
  function volume() {
    sound.on(!muted && !paused && !document.hidden);
    speaker.setAttribute("aria-pressed", String(!muted));
  }
  function begin(seed, level = rungs.anew()) {
    real = null; lesson.hush(); // It may still have a copy of the last match on.
    s = start(seed, { level });
    scene.reset(s);
    pointer = null; queued = []; log = []; last = null; owed = ended = 0; alone = false; slid = first.slide(); heedless = first.heedless();
    arrival.hidden = company.hidden = true;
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
    if (!real) log.push([s.tick, ...row]);
    queued.push(row); lesson.touch(...row);
  }
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (pointer !== null || e.button !== 0 || document.hidden || gl.isContextLost()) return;
    if (paused) resume();
    if (!lesson.hold()) return;
    // A last reach can land just after the winning catch.
    if (s.over && ended < .8) return;
    if (s.over) begin(chance());
    if (!log.length && !real) {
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
  button(document.querySelector("#again"), again);
  addEventListener("keydown", e => { if (e.key === "r" && !e.metaKey && !e.ctrlKey && !e.altKey) again(); });
  function again() { if (lesson.on) lesson.first(); else begin(s.seed); }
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

  function run(queued) {
    if (real || kept) first.asleep(s);
    step(s, queued);
    if (!kept) { if (!real) tell(); lesson.saw(s); }
    if (s.over && !real && !kept) rungs.reach(s.level + (s.winner === 0 ? 1 : -1));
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

  // Why a race turned, and what a new moment in it is good for.
  function tell() {
    const red = s.bodies[0], left = heedless(s);
    for (const e of s.events) {
      const b = s.bodies[e.id ?? e.by];
      if (e.kind === "throw") lesson.why("You threw " + names[badge(e.id)] + " down", b, silks[0], { cause: "throw" });
      if (e.kind === "taken") lesson.why(names[badge(e.by)] + " took that hand", b, silks[badge(e.by)], { cause: "taken" });
      if (e.kind === "beaten" && s.crew) lesson.why(names[badge(e.by)] + "'s pair got in!", first.beside(s, -1), silks[badge(e.by)], { cause: "beaten", last: true });
      if (e.kind === "moon") lesson.why("In, hand in hand!", first.beside(s, -1), silks[0], { cause: "in", last: true });
      // Letting go is what wins metres, and right under that place, for the flight goes up, it says how many. Not those that held on would have won.
      if (e.kind === "release" && e.who !== "cancel") {
        const here = { x: red.x, y: red.y - 1.7 }, metres = first.worth(s, red, e), own = e.who === "you";
        if (own && left) lesson.why(first.LED, here, LESSON.wrong, { cause: "led" });
        else if (metres > 0 && !s.over) lesson.worth(metres + " m closer", here, own ? silks[0] : "#fff", { pale: !own });
      }
    }
    const lost = slid(s); if (lost) lesson.worth(lost + " m back", { x: red.x, y: red.y - 1.7 }, "#fff", { pale: true });
    // The moon takes nobody in alone. The empty place says so, for as long as somebody is there, and no metres of before stand on it.
    const was = alone; alone = !s.over && !s.grip && inMoon(s, red);
    if (alone && !was) lesson.why("Bring a hand!", first.call(s, () => scene.next), silks[0], { cause: "alone", last: true });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (paused || document.hidden || gl.isContextLost() || !width) return;
    if (last !== null && s.awake && !s.over && rate.frame(now - last)) size();
    const dt = last == null ? (s.over ? 0 : STEP) : Math.min(.1, (now - last) / 1000);
    last = now;
    time += dt;
    if (s.over && !(kept && s.winner)) ended += dt; // In the sight of the rival the moon stays where they reach it.
    if (s.over && !kept) owed = 0;
    else if (lesson.shows(s) || lesson.waits(s)) owed = 0;
    else if (s.awake || queued.length) {
      owed += dt;
      while (owed >= STEP && !s.over) { run(queued); owed -= STEP; }
    }
    if (s.over && !real && ended >= (s.winner === 0 && !calm ? DANCED : 1.25) && arrival.hidden) {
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
    scene.draw(s, width, height, time, ended, rate.detail, !!real, !lesson.guides);
    if (s.over) tags.hide();
    // Under the moon.
    else { const n = racers(); for (let i = 0; i < roles.length; i++) if (i < n) { const b = i ? s.bodies[s.crew[i - 1].id] : s.bodies[0]; tags.put(b.badge ?? 0, scene.moon.x * unit, metres(i), { more: first.near(s, b), within: lesson.frame }); } else tags.hide(i); }
    lesson.draw(s);
    if (!firstLight.hidden) firstLight.hidden = true;
  }
  size(); volume(); begin(query.has("seed") ? Number(query.get("seed")) | 0 : chance());
  if (lesson.wanted) lesson.first();
  sound.warm();
  requestAnimationFrame(frame);
  if (!muted && globalThis.AudioBuffer) requestAnimationFrame(() => setTimeout(() => prepare("string"), 0));
  return { get ready() { return firstLight.hidden; }, get s() { return real ?? kept?.s ?? s; }, get log() { return real ? none : log; }, get lesson() { return lesson.rows; }, get muted() { return muted; }, get detail() { return rate.tier; }, sound };
}
