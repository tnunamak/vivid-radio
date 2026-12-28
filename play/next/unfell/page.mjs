import { STEP, tenth } from "../../kit/run.mjs";
import { ladder } from "../../kit/shelf.mjs";
import { AGAIN, canTake, start, step, TO_WIN } from "./rules.mjs";
import { link, openLink } from "./link.mjs";
import { painter } from "./paint.mjs";
import { view } from "./gl.mjs";
import { SEA } from "./fall.mjs";
import { limit, shoreLight, short } from "./light.mjs";
import { LEVELS } from "./rival.mjs";
import { prepare, soundscape } from "./sound.mjs";
import { budget, meter } from "./pace.mjs";
import { createLesson } from "../../kit/lesson.mjs";
import { namesOf, rolesOf } from "../../kit/roles.mjs";
import * as first from "./first.mjs";

const $ = selector => document.querySelector(selector);
const canvas = $("canvas"), result = $("#result"), copy = $("#copy");
const url = new URL(location.href), seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: false, powerPreference: "low-power" });
if (!gl) {
  $("#notice").textContent = "Unfell needs WebGL 2 to draw the sea."; globalThis.playing = null;
  throw new Error("WebGL 2 unavailable");
}
let draw, stage, s, log, due, mine = null, then, owed, seen, noticeTimer;
const sound = soundscape(), pace = meter();
const rungs = ladder("unfell", { most: LEVELS });
const dawn = $("#dawn"), beam = $("#first-beam"), star = $("#first-star");
const mute = $("#mute"), pair = $("#pair");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let changeUntil = 0, failures = 0, kept = null, learnt = 0, settled = false, real = null; // The match that waits while the first one teaches.
const none = [], names = namesOf("unfell"), sides = rolesOf("unfell").who;
const place = (x, y) => [canvas.clientWidth * (.5 + (x - 200) / stage.across), y * canvas.clientHeight / 760];
const lesson = createLesson({
  name: "unfell", canvas: () => canvas, calm: calm.matches, wake: "First to three!", onward: first.onward, named: false, say: first.say, path: first.path, judge: first.judge, you: first.you, goes: first.goes, place,
  // The hand pulls in a copy.
  demo: { after: 2200, begin() { swap(structuredClone(s)); }, step(rows) { fly(rows); return s; }, end: back },
  threat: { ...first.threat, begin: swap, run() { fly(first.threat.rows(s)); }, end: back },
  match: () => real ?? s, begin(wait) { teach(wait, 0); }, renew(uses, wait) { teach(wait, uses); }, done({ seed, pair }) { reset(start(seed, { pair })); },
});
function swap(other) { kept = s; s = other; }
function back() { s = kept; kept = null; }
function teach(wait, uses) { reset(first.practice(wait.seed, uses)); real = wait; s.taught = true; learnt = uses; }
// Why somebody scored. The one who pulled last did not bring the star over.
function tell() {
  for (const e of s.events) if (e.kind === "land" && s.point >= 0) {
    // How far a pull was short of the middle is a line on the water (lights.mjs). Without one there was no trail left to pull.
    if (!short(s)) lesson.why("No trail left!", { x: e.x, y: SEA - 58 }, sides[s.point].colour, { cause: "trail" });
  }
}
function setMuted(value) {
  sound.mute(value);
  mute.setAttribute("aria-pressed", String(value));
  mute.title = value ? "Turn sound on" : "Mute";
}
try { if (localStorage.getItem("unfell:mute") === "yes") setMuted(true); } catch {}
mute.onclick = () => {
  setMuted(!sound.muted);
  try { localStorage.setItem("unfell:mute", sound.muted ? "yes" : "no"); } catch {}
};

function size() {
  const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
  const [w, h] = budget(width, height, devicePixelRatio, pace.level);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  stage = view(width, height);
  stage.quiet = calm.matches;
  dawn.setAttribute("viewBox", [200 - stage.across / 2, 0, stage.across, 760].join(" "));
  pace.pause();
}

// While the phone is linking shaders the same star is already there.
// There is no second clock and a touch goes straight into this flight.
function firstLight() {
  const p = s.path, t = s.cursor, end = limit(s);
  let path = "M" + p.x[0] + " 0";
  for (let i = 0; i < end; i += 3) path += "L" + p.x[i] + " " + p.y[i];
  beam.setAttribute("d", path + "L" + p.x[end] + " " + p.y[end]);
  star.setAttribute("cx", p.x[t]);
  star.setAttribute("cy", p.y[t]);
}
function say(text) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  noticeTimer = setTimeout(() => { $("#notice").textContent = ""; }, 2400);
}
function reset(match) {
  real = null; lesson.hush();
  sound.halt();
  $("#notice").textContent = "";
  s = match;
  const level = rungs.anew();
  s.level = s.pair ? 1 : level;
  log = [];
  settled = false;
  due = [];
  mine = then = null;
  owed = seen = 0;
  changeUntil = 0;
  pair.setAttribute("aria-pressed", String(s.pair));
  pair.title = s.pair ? "New game against Violet" : "New game for two";
  copy.hidden = result.hidden = true;
}
// Recording may have changed since the board appeared. Fix the rival
// at the first touch or tick and keep it for the whole match.
function settle() {
  if (settled || real || kept) return;
  settled = true;
  if (!s.tick && !s.pair) s.level = rungs.look() ?? s.level;
}
function open() {
  lesson.quit();
  const incoming = openLink(location.hash, { show: true });
  const initial = url.searchParams.has("seed") ? Number(url.searchParams.get("seed")) : seed();
  reset(incoming || start(initial, { pair: url.searchParams.has("pair") }));
  if (!incoming) lesson.ask(); // A fall that a friend sent plays by itself: their pull is what one comes to see.
  if (location.hash && !incoming) say("This link is incomplete. A new fall has started.");
}
function again(keep) {
  reset(start(keep ? s.seed : seed(), { pair: s.pair }));
  if (location.hash) history.replaceState(null, "", location.pathname);
}
pair.onclick = () => {
  if (mine !== null) return;
  const now = performance.now(), { seed: same } = real ?? s;
  // Whoever chose it over the stopped game has already said so.
  if (!globalThis.still?.stopped && !real && s.phase !== "over" && (s.round || s.moves.length || s.grab || s.plan?.recorded || due.length) && now >= changeUntil) {
    changeUntil = now + 2400;
    say(s.pair ? "Tap again to start over against Violet." : "Tap again to start a game for two.");
    return;
  }
  if (location.hash) history.replaceState(null, "", location.pathname);
  lesson.quit();
  reset(start(s.phase === "over" ? seed() : same, { pair: !(real ?? s).pair }));
  say(s.pair ? "Two players. Amber pulls left first." : "You play amber. Pull left.");
};

function queue(letter, x, y) {
  const row = [letter, tenth(x), tenth(y)];
  if (!real) log.push([s.tick, ...row]);
  due.push(row); lesson.touch(...row);
}
function send(letter, e) {
  const [x, y] = stage.point(e.clientX, e.clientY);
  queue(letter, x, y);
}
// The touch that lets the first star fall holds nothing, and a swipe with it pulls nothing. But a thumb that stays
// down can pull after half a second: towards its own shore, from the farthest place from it, as after a pull (rules.mjs).
let rests = null;
function rest(e) { if (!s.pair) { const [x, y] = stage.point(e.clientX, e.clientY); rests = { id: e.pointerId, x, y }; } }
function wake(e) {
  // A mouse tells of its ways also after its button came up outside the page.
  if (!e.buttons) { rests = null; return; }
  const [x, y] = stage.point(e.clientX, e.clientY);
  if (s.tick < 60 || !canTake(s) || s.pair || x > rests.x) { rests.x = x; rests.y = y; return; }
  if (rests.x - x < AGAIN) return;
  queue("d", rests.x, rests.y); mine = rests.id; rests = null;
  canvas.setPointerCapture(mine);
}
canvas.addEventListener("pointerdown", e => {
  if (mine !== null || e.button !== 0 || !lesson.hold()) return;
  changeUntil = 0;
  $("#notice").textContent = "";
  copy.hidden = true;
  if (s.phase === "over") {
    // A hand still pulling at the last fall must not wipe the result away.
    if (seen < .8) return;
    again(false); rest(e);
    sound.ready();
    return;
  }
  settle();
  // The first touch only lets the star fall. It holds nothing, so no pull is in the match that nobody could aim.
  if (lesson.waiting) { lesson.touch("d", 0, 0); lesson.touch("u", 0, 0); rest(e); sound.ready(); return; }
  mine = e.pointerId; rests = null;
  canvas.setPointerCapture(mine);
  send("d", e);
  sound.ready();
});
canvas.addEventListener("pointermove", e => { if (e.pointerId === rests?.id) wake(e); if (e.pointerId === mine) send("m", e); });
canvas.addEventListener("pointerup", e => {
  if (e.pointerId === rests?.id) rests = null;
  if (e.pointerId !== mine) return;
  mine = null;
  send("u", e);
  sound.ready();
});
function lost(e) {
  if (e.pointerId == null || e.pointerId === rests?.id) rests = null;
  if (mine === null || (e.pointerId != null && e.pointerId !== mine)) return;
  mine = null;
  queue("c", 0, 0);
}
canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointercancel", lost);
canvas.addEventListener("lostpointercapture", lost);
addEventListener("blur", lost);
function visible(value) {
  then = null;
  pace.pause();
  if (!value) lost({});
  sound.visible(value);
}
document.addEventListener("visibilitychange", () => visible(!document.hidden));
addEventListener("pagehide", () => visible(false));
addEventListener("pageshow", () => visible(!document.hidden));
canvas.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  then = null;
  lost({});
  firstLight();
  dawn.classList.remove("lit");
});
canvas.addEventListener("webglcontextrestored", () => { failures = 0; draw = painter(gl); size(); then = null; });
addEventListener("resize", size);
calm.addEventListener("change", size);
addEventListener("hashchange", open);
$("#restart").onclick = () => { if (mine !== null) return; if (lesson.on) lesson.first(); else again(true); };
$("#send").onclick = async () => {
  if (mine !== null) return;
  // The lift may have arrived between pictures. Account for it here
  // without advancing the real clock or consuming the recorder's rows.
  const sent = real ?? (due.length ? structuredClone(s) : s);
  if (!real && due.length) step(sent, due.slice());
  const target = new URL(location.pathname, location.href);
  target.hash = link(sent);
  const color = sent.turn ? "violet shore on the right" : "amber shore on the left";
  const ending = sent.winner >= 0 || (sent.phase === "fall" && sent.point >= 0 && sent.score[sent.point] + 1 === TO_WIN);
  const text = sent.plan?.recorded ? "Catch my swing in Unfell." : ending ? "Watch the last swing in Unfell."
    : sent.point >= 0 ? "Take the next fall in Unfell." : "Pull the star to the " + color + ".";
  const message = { title: "Unfell", text, url: target.href };
  if (navigator.share) {
    try { await navigator.share(message); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(target.href); say("Link copied. Pass the fall on."); }
  catch {
    copy.hidden = false;
    copy.value = target.href;
    copy.focus(); copy.select();
  }
};

function finish() {
  if (!s.pair && s.winner === 0) rungs.reach(s.level + 1);
  mine = null;
  result.querySelector("strong").textContent = s.pair ? (s.winner ? "Violet wins" : "Amber wins") : s.winner ? "Violet wins" : "You win";
  result.querySelector("span").textContent = s.score.join(" – ");
  result.dataset.side = s.winner;
  result.hidden = false;
}
function fly(due) {
  settle();
  step(s, due);
  sound.tick(s);
  if (real) first.hurry(s);
  if (!kept) { if (!real) tell(); lesson.saw(s); }
  if (s.phase === "over") finish();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || gl.isContextLost()) return;
  const passed = then == null ? 0 : (now - then) / 1000;
  owed = Math.min(1 / 12, owed + passed);
  // Only pictures that were shown count, so a stall cannot use the time up.
  if (s.phase === "over") seen += Math.min(.1, passed);
  then = now;
  if (lesson.shows(s) || lesson.waiting) owed = 0;
  if (real && !kept) first.prepare(real.seed, learnt + 1);
  while (owed >= STEP && s.phase !== "over") {
    owed -= STEP;
    fly(due);
  }
  if (dawn.classList.contains("lit") && s.phase !== "over" && pace.sample(now)) size();
  if (failures > 2) { firstLight(); lesson.draw(s); return; }
  stage.only = lesson.guides && (!kept || !!real); // Then nothing shines but the place to pull. Not in s, which is the recorded match.
  try {
    if (!draw) {
      firstLight();
      draw = painter(gl);
    } else if (!draw(s, stage, pace.level)) firstLight();
    else if (!dawn.classList.contains("lit")) dawn.classList.add("lit");
  } catch (error) {
    if (dawn.classList.contains("lit")) throw error; // One bad picture is only one.
    firstLight();
    if (++failures > 2) say("The detailed picture could not start. The fall can still be played.");
    console.warn(error);
  }
  // Each row of lamps says whose it is, and the name of the one whose turn it is shines.
  for (const i of [0, 1]) names.put(i, ...place(i ? 347 : 53, 672), { within: lesson.frame, lit: real ? null : i === shoreLight(s), ...(s.pair && !real && !i && { name: "Amber" }) });
  lesson.draw(s);
}
size();
open();
if (lesson.wanted && !s.pair && !location.hash) lesson.first();
prepare();
if (!document.hidden) sound.prime();
requestAnimationFrame(frame);
globalThis.playing = { get ready() { return then != null; }, get s() { return real ?? kept ?? s; }, get log() { return real ? none : log; }, get lesson() { return lesson.rows; }, sound, get muted() { return sound.muted; },
  get detail() { return pace.level; }, get lit() { return dawn.classList.contains("lit"); } };
