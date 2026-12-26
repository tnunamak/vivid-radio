import { STEP, tenth } from "../../kit/run.mjs";
import { start, step } from "./rules.mjs";
import { link, openLink } from "./link.mjs";
import { painter } from "./paint.mjs";
import { view } from "./gl.mjs";
import { LEVELS } from "./rival.mjs";
import { prepare, soundscape } from "./sound.mjs";

const $ = selector => document.querySelector(selector);
const canvas = $("canvas"), result = $("#result"), copy = $("#copy");
const url = new URL(location.href), seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const gl = canvas.getContext("webgl2", { alpha: false, depth: false, antialias: false, powerPreference: "low-power" });
if (!gl) {
  $("#notice").textContent = "Unfell needs WebGL 2 to draw the sea.";
  throw new Error("WebGL 2 unavailable");
}
let draw = painter(gl), stage, s, log, due, mine = null, then, owed, ended, noticeTimer;
const sound = soundscape();
const mute = $("#mute");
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
  const width = Math.max(1, innerWidth), height = Math.max(1, innerHeight);
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1250000 / (width * height)));
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  stage = view(width, height);
}
function say(text) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  noticeTimer = setTimeout(() => { $("#notice").textContent = ""; }, 2400);
}
function reset(match) {
  sound.halt();
  s = match;
  log = [];
  due = [];
  mine = then = ended = null;
  owed = 0;
  copy.hidden = result.hidden = true;
}
function open() {
  const incoming = openLink(location.hash);
  if (location.hash && !incoming) say("This link is incomplete. A new fall has started.");
  const initial = url.searchParams.has("seed") ? Number(url.searchParams.get("seed")) : seed();
  reset(incoming || start(initial, { pair: url.searchParams.has("pair") }));
}
function again(keep) {
  const level = keep || s.pair ? s.level : Math.min(LEVELS, s.level + (s.winner === 0 ? 1 : 0));
  reset(start(keep ? s.seed : seed(), { level, pair: s.pair }));
}
function send(letter, e) {
  const [x, y] = stage.point(e.clientX, e.clientY);
  due.push([letter, tenth(x), tenth(y)]);
}
canvas.addEventListener("pointerdown", e => {
  if (mine !== null || e.button !== 0) return;
  sound.ready();
  copy.hidden = true;
  if (s.phase === "over") {
    if (ended !== null && performance.now() - ended > 320) again(false);
    return;
  }
  mine = e.pointerId;
  canvas.setPointerCapture(mine);
  send("d", e);
});
canvas.addEventListener("pointermove", e => { if (e.pointerId === mine) send("m", e); });
canvas.addEventListener("pointerup", e => {
  if (e.pointerId !== mine) return;
  mine = null;
  send("u", e);
  sound.ready();
});
function lost(e) {
  if (mine === null || (e.pointerId != null && e.pointerId !== mine)) return;
  mine = null;
  due.push(["c", 0, 0]);
}
canvas.addEventListener("pointercancel", lost);
canvas.addEventListener("lostpointercapture", lost);
addEventListener("blur", lost);
document.addEventListener("visibilitychange", () => {
  then = null;
  if (document.hidden) lost({});
  sound.visible(!document.hidden);
});
canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); then = null; });
canvas.addEventListener("webglcontextrestored", () => { draw = painter(gl); size(); then = null; });
addEventListener("resize", size);
addEventListener("hashchange", open);
$("#restart").onclick = () => again(true);
$("#send").onclick = async () => {
  const target = new URL(location.pathname, location.href);
  target.hash = link(s);
  const message = { title: "Unfell", text: "Can you bring this star back to your shore?", url: target.href };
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
  result.querySelector("strong").textContent = s.pair ? (s.winner ? "Violet wins" : "Amber wins") : s.winner ? "Violet wins" : "You win";
  result.querySelector("span").textContent = s.score.join("  ·  ");
  result.hidden = false;
  ended = performance.now();
}
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden || gl.isContextLost()) return;
  owed = Math.min(1 / 12, owed + (then == null ? 0 : (now - then) / 1000));
  then = now;
  while (owed >= STEP && s.phase !== "over") {
    owed -= STEP;
    for (const row of due) log.push([s.tick, ...row]);
    step(s, due);
    sound.tick(s);
    if (s.phase === "over") finish();
  }
  draw(s, stage, now * .001);
}
size();
open();
prepare();
requestAnimationFrame(frame);
globalThis.playing = { get s() { return s; }, get log() { return log; }, sound, get muted() { return sound.muted; } };
