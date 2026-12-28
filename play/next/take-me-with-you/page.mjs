import { STEP, tenth } from "../../kit/run.mjs";
import { closing } from "../../kit/closing.mjs";
import { opening } from "../../kit/opening.mjs";
import { saved } from "../../kit/progress.mjs";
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
import * as hands from "./chain.mjs";
import { missed } from "./missed.mjs";
import { WORDS, missing } from "./missing.mjs";
import { NAME } from "./name.mjs";
import { FULL, LEAVES, SHORT, title } from "./title.mjs";
import { smooth } from "./lens.mjs";
import { asked, fork } from "./fork.mjs";
import { trial } from "./trial.mjs";
import { before, plain, today } from "../../kit/today.mjs";
import * as daily from "./daily.mjs";
import { SLOW, shade } from "./alone.mjs";

// The end of a race in seconds: [from, takes]. The dance in the moon is seen first, or how the others get in. Then
// the sky draws back, and there is the chain.
const WON = { rest: [1.7, .9], comes: [2.35, .7], kicks: [3.05, 1.2], lights: [3.4, .8] }, LOST = { rest: [1, .8], missing: [1.6, 1.3] };
const FOOT = 160; // Points of the glass under the sea of that picture: three lines of words, and the buttons.
const JOINS = { 5: "Jade", 11: "Iris" }; // Who else races from there on.

const query = new URLSearchParams(location.search), canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: true });
globalThis.playing = gl ? play() : unavailable();

function unavailable() {
  const line = document.createElement("p");
  line.textContent = NAME + " needs WebGL 2. This browser couldn’t start it.";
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
  const rungs = ladder("takeme", { most: 18, falls: true }), memory = saved("takeme", 1, hands.read, hands.both);
  const orders = [closing(WON, calm), closing(LOST, calm)]; let watched = missed(), result = null; // What the race that is over has come to, for the picture after it.
  const arrival = document.querySelector("#arrival");
  const winner = document.querySelector("#winner"), margin = document.querySelector("#margin");
  const onward = document.querySelector("#onward"), wrong = document.querySelector("#missing"), cause = document.querySelector("#missing b"), remedy = document.querySelector("#missing span");
  const tries = trial(), ask = document.querySelector("#ask"), question = document.querySelector("#ask b"), answer = document.querySelector("#ask span"), ends = ["#one", "#other", "#third"].map(q => document.querySelector(q)); let moment = null, missedIt = 0, side = [], stale = false; // side: the touches of what is only tried.
  // Today's moon. day: its date, while it is the one of the race on the page. awaited: somebody new came for it by a link, and first races as everybody does.
  const days = daily.races("takeme:today"), door = document.querySelector("#today"), begins = document.querySelector("#begins"), [title1, title2] = ["b", "span"].map(q => begins.querySelector(q)); let day = null, awaited = false, owned = 0, idles = 0;
  let felt = { due: false, on: false, much: 0 }; // Alone in the moon for the first time (./alone.mjs).
  // stale: this thumb lay there before the race had the glass again.
  const firstLight = document.querySelector("#first-light");
  // The name comes only when the page is opened, whole for whoever is new here and short for everybody else.
  const name = title(NAME); let named = false, writing = false; const written = opening(() => named);
  document.title = NAME; canvas.setAttribute("aria-label", NAME + ". " + canvas.getAttribute("aria-label"));
  const roles = rolesOf("takeme").who, names = roles.map(it => it.name), tags = namesOf("takeme");
  const LINE = 18; // How far the moon still is stands under it: for everybody who races, and in the practice for the player.
  // When a low moon goes down in the picture they stay in it, over the buttons and the place of the lowest word.
  const metres = i => Math.min((scene.moon.y + scene.moon.r) * unit + 15, innerHeight - 141 - LINE * (racers() - 1)) + LINE * i;
  const racers = () => real || !s.crew ? 1 : 1 + s.crew.length;
  let glass = false, paused = false, alone = false, slid = first.slide(), heedless = first.heedless(), kept = null, real = null; // The race that waits while the first one teaches.
  const none = [], silks = roles.map(it => it.colour), badge = id => s.bodies[id]?.badge ?? 0;
  const lesson = createLesson({
    name: "takeme", canvas: () => canvas, calm, wake: "Take somebody to the moon!", say: first.say, judge: first.judge, you: first.you, rests: first.rests, ideas: first.ideas, onward: first.onward, threat: { ...first.threat, top: "77%", begin: copy, run() { run([]); }, end: back }, steady: true, night: true,
    opens: () => written.left === null ? 1000 * Math.max(0, form.stands + LEAVES - written.shown) : 0, // One thing at a time: first the name, then what the game is about.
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
    match: () => real ?? (tries.apart ? kept.s : s), begin(wait) { teach(wait, 0); }, renew(uses, wait) { teach(wait, uses); }, done(wait) { begin(wait.seed); },
  });
  const form = lesson.wanted ? FULL : SHORT;
  // The sea goes on under the thumb, and the race as it is now is put aside until that has been tried. The race stays the
  // same object all the time, for whoever looks at the page takes another one for a new race. The bodies that are painted go on.
  // owed: 0, for the steps of this picture are already being taken, and none may be taken again afterwards.
  function aside(found) { const now = { ...s }; kept = { s: Object.assign(s, structuredClone(s)), owed: 0, ended }; s = now; tries.letby(found, s); moment = null; side = []; }
  function counts() {
    const race = kept.s; for (const k of Object.keys(race)) if (!(k in s)) delete race[k];
    s = Object.assign(race, s); kept = null; log.push(...side); if (tries.tried || missedIt++) learnt("letby");
  }
  function learnt(id) { const now = mine(); memory.save({ ...now, tried: [...now.tried, id] }); }
  const mine = () => memory.latest(day ? 1 : s.level); // The race of today says nothing of how far somebody has come.
  function goOn() {
    learnt("letby"); queued.length = 0; stale = pointer !== null; back(); sound.reset();
  }
  function copy(other) { kept = { s, owed, ended }; s = other; scene.reset(s); }
  function back() { ({ s, owed, ended } = kept); kept = null; scene.reset(s); }
  function teach(wait, uses) { begin(wait.seed); real = wait; s = first.practice(wait.seed, uses); scene.reset(s); }
  function volume() {
    sound.on(!muted && !paused && !document.hidden);
    speaker.setAttribute("aria-pressed", String(!muted));
  }
  // The race after this one, and another day has another sea.
  function next() { if (awaited || day) day = today(); awaited = false; begin(day ? daily.seedOf(day) : chance()); }
  function begin(seed, level = day ? daily.FIELD : rungs.anew()) {
    if (tries.apart) kept = null; tries.stop(); stale = false;
    real = null; lesson.hush(); // It may still have a copy of the last match on.
    s = start(seed, { level }); const { hands: all, tried } = memory.load(day ? 1 : level); owned = all.length; idles = 0; felt = { due: !tried.includes("alone"), on: false, much: 0 };
    moment = fork(asked(level, tried)); watched = missed(); result = null;
    scene.reset(s);
    pointer = null; queued = []; log = []; last = null; owed = ended = 0; alone = false; slid = first.slide(); heedless = first.heedless();
    arrival.hidden = wrong.hidden = begins.hidden = door.hidden = true; days.load({ day }); // A race belongs to the day and to the recording choice that it began with.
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
    if (!real) (tries.apart ? side : log).push([s.tick, ...row]);
    queued.push(row); lesson.touch(...row);
  }
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (pointer !== null || e.button !== 0 || document.hidden || gl.isContextLost()) return;
    if (paused) resume();
    if (!lesson.hold()) return;
    // A last reach can land just after the winning catch.
    if (s.over && (ended < .8 || tries.apart)) return;
    if (s.over) next();
    else if (day && !log.length && !real && day !== today()) next();
    if (!log.length && !real) if (day) days.load({ day }); else {
      // Recording might have changed while the starting pair waited.
      const level = rungs.look();
      if (level !== undefined && level !== s.level) begin(s.seed, level);
    }
    glass = e.pointerType === "touch";
    if (!muted) sound.ready();
    pointer = e.pointerId; canvas.setPointerCapture(pointer);
    touch(e, "d");
  };
  canvas.onpointermove = e => { if (pointer !== e.pointerId) return; touch(e, stale ? "d" : "m"); stale = false; };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    if (!muted && e.type === "pointerup") sound.ready();
    if (!stale) touch(e, e.type === "pointerup" ? "u" : "c"); pointer = null; stale = false;
  };
  function cancel() {
    if (pointer !== null && !stale) touch({ clientX: innerWidth / 2, clientY: 0 }, "c");
    pointer = null; stale = false; last = null;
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
    if (real || kept && !tries.apart) first.asleep(s);
    step(s, queued);
    if (tries.see(s)) counts();
    if (!kept) { if (!real) { watched.see(s); tell(); } lesson.saw(s); }
    if (moment && !real && !kept) {
      const found = moment(s);
      if (found === true) { tries.hold(); moment = null; learnt("hold"); }
      else if (found) aside(found);
    }
    if (s.over && !real && !kept) settle();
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

  // The race goes up or down, and the chain only grows: by whoever went into the moon in a race never won before.
  function settle() {
    const won = s.winner === 0, cause = won ? null : watched.worst?.cause ?? null;
    if (day) { const seen = days.after({ day, seed: s.seed, ticks: s.tick, won }); result = { won, joins: null, cause, moon: hands.MOONS[1], today: { ...seen, best: seen.was, yesterday: days.latest({ day: before(day) }) } }; return; }
    const was = mine(), b = s.bodies[s.grip?.id], joins = won && s.level > was.won ? b?.badge ? -2 - b.badge - (b.badge > 1) : b?.silk ?? 1 : null;
    memory.save(joins === null ? was : hands.joined(was, joins)); // Also after a loss: the race may go down, and what was won before it may not.
    rungs.reach(s.level + (won ? 1 : -1));
    owned = was.hands.length + (joins !== null);
    result = { won, joins, hands: was.hands, moon: hands.moonOf(s.level), cause, next: Math.max(1, Math.min(hands.RACES, s.level + (won ? 1 : -1))) };
  }
  // What the chain came to, in one line, and what a touch leads to, in another.
  function chained({ won, joins, hands: all, moon, next, today }) {
    if (today) return [daily.said(today), "Touch to race again"];
    const now = hands.held(moon, all.length) + (joins !== null), left = moon.hands - now, many = n => n + (n === 1 ? " hand" : " hands");
    const chain = joins !== null ? left ? "New hand in your chain! " + left + (moon === hands.MOONS.at(-1) ? " still missing" : " to the next moon") : "Your chain reaches the sea!" : now ? "Your chain keeps its " + many(now) : "Win, and your partner starts the chain";
    return [chain, awaited ? "Touch for today's moon" : joins !== null && all.length + 1 === hands.RACES ? "All 18 races won! Touch to race again" : "Touch for race " + next + (JOINS[next] && won ? ": " + JOINS[next] + " joins in" : "")];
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
    // The first time half of it goes dark as well (./alone.mjs).
    felt.on &&= alone; if (alone && !was && felt.due) { felt.due = false; felt.on = true; learnt("alone"); }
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
      const pace = tries.pace(s, pointer !== null && !stale) * (felt.on && pointer === null ? SLOW : 1); owed += dt * pace;
      if (queued.length && pace < 1 && dt) owed = Math.max(owed, STEP); // No touch waits for a slow sea. While the game is stopped every touch waits.
      while (owed >= STEP && !s.over) { run(queued); owed -= STEP; }
    }
    if (tries.pass(dt, pointer !== null)) goOn();
    if (s.over && !real && !tries.apart && ended >= (s.winner === 0 && !calm ? DANCED : 1.25) && arrival.hidden) {
      const won = s.winner === 0;
      const next = won ? s.crew.reduce((a, b) => (a.nearest ?? Infinity) <= (b.nearest ?? Infinity) ? a : b) : s;
      const name = id => names[s.bodies[id].badge ?? 0];
      const gap = next.nearest;
      winner.textContent = name(s.champion) + " won  ·  " + elapsed(s.tick);
      if (!won && gap != null) winner.textContent += "  ·  you: " + (Math.ceil(gap * 10) / 10).toFixed(1) + " m short";
      [margin.textContent, onward.textContent] = chained(result);
      arrival.classList.toggle("lost", !won); arrival.hidden = false;
    }
    if (!named && s.awake && !real) written.leave(0); // Somebody was quicker than the first picture.
    if (named) written.pass(dt); if (written.left === null && written.shown >= form.stands) written.leave(form.stands);
    felt.much = shade(felt.much, felt.on, dt);
    // Before the first touch, once the name has gone: how far somebody has come, and who races next.
    const idle = !s.awake && !s.over && !real && !kept && !lesson.on && !(written.left === null || written.gone < LEAVES) && !!(day || owned); idles = idle ? idles + dt : 0; let told = null;
    const order = result && !kept ? orders[+!result.won](ended) : null, place = order && hands.seat(width, height, result.moon, FOOT / unit);
    if (order && !result.won && result.cause && order.missing > .1 && wrong.hidden) { const [what, how] = WORDS[result.cause]; cause.textContent = what; remedy.textContent = how; wrong.hidden = false; }
    if (place) { arrival.style.top = place.sea * unit + 8 + "px"; wrong.style.left = width * .27 * unit + "px"; wrong.style.top = (place.sea - 172) * unit + "px"; } // Whoever turns the phone finds them where the sea is now.
    scene.draw(s, width, height, time, ended, rate.detail, !!real, !lesson.guides && !writing, {
      rest: order && { ...place, at: smooth(0, 1, order.rest) }, left: result?.joins != null && order?.comes > 0, silver: !!day, alone: felt.much, quiet: smooth(0, .3, idles),
      over(g, v, people) {
        if (order?.rest > 0) {
          if (result.today) told = daily.thread(g, place, result.today, order.comes ?? 0, smooth(.35, 1, order.rest), time, calm, unit);
          else hands.chain(g, place, { ...result, ...order, from: people[s.focus]?.p, shown: smooth(.35, 1, order.rest) }, time, calm);
          if (result.cause) missing(g, result.cause, v.w * .27, place.sea, order.missing, time, calm);
        }
        if (idle) {
          const moon = hands.moonOf(s.level), top = v.moon.y + v.moon.r + 5, link = Math.min(21, (v.h * .56 - top) / moon.hands), sea = top + link * moon.hands;
          if (!day) hands.chain(g, { ...v.moon, link, top, sea }, { moon, hands: mine().hands, shown: smooth(0, .3, idles), small: true }, time, calm);
          // The words stand in the free sky beside the moon.
          const right = v.moon.x < v.w / 2, a = right ? v.moon.x + v.moon.r : 0, b = right ? v.w : v.moon.x - v.moon.r; begins.style.top = Math.max(70, v.moon.y * unit) + "px"; begins.style.left = (a + b) / 2 * unit + "px"; begins.style.width = Math.min(230, (b - a) * unit - 20) + "px";
        }
        tries.draw(g, v, s, time);
        writing = !s.over && !kept && name(g, v, people[0].hand ?? people[0].p, written.shown, written.gone, form, calm); named = true;
      },
    });
    document.body.classList.toggle("opens", writing); document.body.classList.toggle("begins", idle);
    if (begins.hidden === idle) {
      begins.hidden = !idle; if (idle) { const others = s.crew.map(r => names[s.bodies[r.id].badge]), best = day && days.latest({ day }); [title1.textContent, title2.textContent] = day ? ["Today's moon", best?.won ? "Your best: " + daily.clock(best.ticks) : "One race for everybody. How fast are you?"] : ["Race " + s.level, "against " + [others.slice(0, -1).join(", "), others.at(-1)].filter(Boolean).join(" and ")]; }
    }
    const opens = !lesson.on && !real && (idle || !arrival.hidden) && !!(day || owned); if (door.hidden === opens) { door.hidden = !opens; door.textContent = day ? "My chain" : "Today"; door.setAttribute("aria-label", day ? "Back to your chain" : "Today's moon: the same race for everybody"); door.classList.toggle("back", !!day); door.classList.toggle("waits", !day && !days.latest({ day: today() })); }
    if (s.over) tags.hide();
    // Under the moon.
    else { const n = racers(); for (let i = 0; i < roles.length; i++) if (i < n) { const b = i ? s.bodies[s.crew[i - 1].id] : s.bodies[0]; tags.put(b.badge ?? 0, scene.moon.x * unit, metres(i), { more: first.near(s, b), within: lesson.frame }); } else tags.hide(i); }
    lesson.draw(s);
    const words = tries.words; if (ask.hidden !== !words) ask.hidden = !words; document.body.classList.toggle("asks", !!words); document.body.classList.toggle("tries", tries.apart || tries.marks.length > 0);
    if (words && question.textContent !== words[0]) { // Under the moon, where no hand comes from, or at the foot of the glass if the player is up there.
      const free = (scene.moon.y + scene.moon.r) * unit + 16; ask.style.top = (!tries.apart || scene.at(s.bodies[0].x, s.bodies[0].y).y * unit - free < 150 ? innerHeight * .76 : free) + "px";
    }
    if (words && question.textContent !== words[0]) [question.textContent, answer.textContent] = words;
    let above = null; // Where the first number stands: the second is never on it.
    ends.forEach((el, i) => {
      const q = (told ?? tries.marks)[i]; if (el.hidden !== !q) el.hidden = !q; if (!q) return;
      if (el.textContent !== q.says) el.textContent = q.says; el.classList.toggle("falls", !!q.falls); el.classList.toggle("small", !!q.small); el.classList.toggle("left", !!q.left);
      const half = el.offsetWidth / 2 + 8, x = Math.max(half, Math.min(innerWidth - half, q.x * unit + (q.small ? (half - 8) * (q.left ? -1 : 1) : 0))), foot = parseFloat(ask.style.top) > innerHeight / 2 ? innerHeight * .76 - 26 : innerHeight * .86;
      let y = Math.max(60, Math.min(foot, q.y * unit + (q.small ? 0 : q.falls ? 44 : -44)));
      if (above && Math.abs(above.x - x) < above.half + half && Math.abs(above.y - y) < 26) y = above.y + (above.y < 90 ? 26 : -26);
      above = { x, y, half }; el.style.left = x + "px"; el.style.top = y + "px";
    });
    if (!firstLight.hidden) firstLight.hidden = true;
  }
  button(door, () => { day = day ? null : today(); awaited = false; begin(day ? daily.seedOf(day) : chance()); });
  if (query.has("today")) { if (memory.load(rungs.anew()).hands.length || days.load({ day: today() })) day = today(); else awaited = true; }
  size(); volume(); begin(day ? daily.seedOf(day) : query.has("seed") ? Number(query.get("seed")) | 0 : chance());
  if (lesson.wanted) lesson.first();
  sound.warm();
  requestAnimationFrame(frame);
  if (!muted && globalThis.AudioBuffer) requestAnimationFrame(() => setTimeout(() => prepare("string"), 0));
  return { get ready() { return firstLight.hidden; }, get day() { return day ? plain(day) : undefined; }, get s() { return real ?? kept?.s ?? s; }, get log() { return real ? none : log; }, get lesson() { return lesson.rows; }, get muted() { return muted; }, get detail() { return rate.tier; }, sound };
}
