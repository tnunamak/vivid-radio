import { ORIGINALS, CLASSICS, load } from "./games/index.mjs";
import { createMatch, fieldHeight } from "./kit/match.mjs";
import { createSound } from "./kit/sound.mjs";
const $ = q => document.querySelector(q), stage = $("#stage"), field = $("#field"), g = field.getContext("2d", { alpha: false }), sound = createSound(), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const keep = { get(k, d) { try { return JSON.parse(localStorage.getItem("lab:" + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("lab:" + k, JSON.stringify(v)); } catch { /* Private windows forget. */ } } };
const games = await load(), byId = Object.fromEntries(games.map(q => [q.id, q])), order = games.map(q => q.id);
let muted = keep.get("muted", false); sound.on(!muted);
let game = null, match = null, mode = "home", H = 760, scale = 1, sharp = Math.min(2, devicePixelRatio || 1), log = null, seed = 0, shown = {}, began = 0, last = 0, slow = 0, finger = null, sent = null;

function home() {
  mode = "home"; match = null; stage.hidden = true; $("#home").hidden = false; document.title = "Game Lab"; $("#count").textContent = ORIGINALS.length + " new games. Tap one and say how it feels.";
  for (const [at, ids] of [["#originals", ORIGINALS], ["#classics", CLASSICS]]) $(at).replaceChildren(...ids.map(id => {
    const q = byId[id], b = document.createElement("button"), best = keep.get("best:" + id, 0), feel = keep.get("feel:" + id); b.className = "card"; b.dataset.game = id; b.style.setProperty("--tint", q.tint);
    b.innerHTML = '<img alt="" src="art/' + id + '.webp"><div><strong></strong><span></span></div>'; b.querySelector("strong").textContent = q.name; b.querySelector("span").textContent = q.kin || q.how;
    if (best || feel) { const e = document.createElement("em"); e.textContent = feel === "hooked" ? "Hooked · " + best : "Best " + best; if (feel === "hooked") e.className = feel; b.append(e); } b.onclick = () => open(id); return b;
  }));
}
function open(id, push = true) {
  game = byId[id]; if (!game) return home(); if (push) history.pushState({ id }, "", "#" + id); document.title = game.name; $("#home").hidden = true; stage.hidden = false; size(); mode = "title"; sound.on(false); match = createMatch(game, { seed: 1 + Math.random() * 1e6 | 0, H, bot: .9, calm });
  $("#title strong").textContent = game.name; $("#title .how").textContent = game.how; const best = keep.get("best:" + id, 0); $("#title small").textContent = best ? "Your best is " + best : ""; show("title"); $("#hint").className = ""; scrollTo(0, 0);
}
const show = what => { for (const k of ["title", "over", "pause"]) $("#" + k).hidden = k !== what; $("#hud").hidden = what === "title" || what === "over"; if (what) $("#hint").className = ""; };
function start() {
  seed = 1 + Math.floor(Math.random() * 2 ** 30); log = []; log.pending = []; sound.on(!muted); sound.ready(); match = createMatch(game, { seed, H, sound, calm, log }); match.juice.touch = true; mode = "play"; began = performance.now(); shown = {}; sent = null; finger = null; show(""); hud();
  const n = keep.get("plays:" + game.id, 0); keep.set("plays:" + game.id, n + 1); $("#hint").textContent = game.how; $("#hint").className = n < 3 && !game.calm ? "on" : ""; 
}
function finish() {
  mode = "over"; finger = null; const s = match.s, score = Math.round(s.score), old = keep.get("best:" + game.id, 0); if (score > old) keep.set("best:" + game.id, score);
  $("#over .why").textContent = s.why; $("#over .big").textContent = score; $("#over .best").textContent = score > old ? old ? "New best! It was " + old + "." : "First score on the board." : !old ? "" : "Best " + old + (old - score < old * .12 ? ". So close." : ""); $("#over .tip").textContent = game.tip; const feel = keep.get("feel:" + game.id); for (const b of document.querySelectorAll("[data-feel]")) b.classList.toggle("on", b.dataset.feel === feel);
  show("over"); sent = { game: game.id, seed, H, ticks: s.tick, score, why: s.why, secs: Math.round(s.real), log: log.length < 60000 ? Array.from(log) : null }; tell("play", sent);
}
const tell = (kind, body) => fetch("api/" + kind, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
function pause() { if (mode !== "play") return; mode = "pause"; lift(); $("#pause .tip").textContent = game.how + " " + game.tip; $(".mute").textContent = muted ? "Sound off" : "Sound on"; show("pause"); }
function resume() { mode = "play"; show(""); }
function hud() {
  const s = match.s, put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
  put("score", Math.round(s.score), v => { $("#score").textContent = v; if (!calm && v) $("#score").animate([{ transform: "scale(1.16)" }, { transform: "scale(1)" }], { duration: 160, easing: "ease-out" }); });
  put("note", s.note || "", v => { $("#note").textContent = v; }); put("hearts", s.most ? s.hearts + "/" + s.most : "", v => { $("#hearts").innerHTML = v ? "♥".repeat(Math.max(0, s.hearts)) + "<s>" + "♥".repeat(Math.max(0, s.most - s.hearts)) + "</s>" : ""; });
  put("bar", s.meter == null ? -1 : Math.round(s.meter * 200) / 200, v => { $("#bar").style.visibility = v < 0 ? "hidden" : ""; $("#bar i").style.transform = "scaleX(" + Math.max(0, v) + ")"; $("#bar").className = v < .25 && !game.calm ? "low" : ""; });
}
function size() { const w = innerWidth, h = innerHeight; const wide = Math.min(w, h * 400 / 640); scale = wide / 400; H = fieldHeight(wide, h); if (H * scale > h + 1) scale = h / H; stage.style.setProperty("--w", 400 * scale + "px"); field.style.width = 400 * scale + "px"; field.style.height = H * scale + "px"; field.width = Math.round(400 * scale * sharp); field.height = Math.round(H * scale * sharp); }
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; if (!match || mode === "home" || mode === "pause" || document.hidden) return;
  // A phone that cannot keep up gets fewer pixels, never fewer frames.
  slow = slow * .95 + dt * .05; if (slow > .021 && sharp > 1 && now - began > 2500) { sharp = Math.max(1, sharp - .25); slow = .012; const was = H; size(); H = was; }
  match.run(dt); if (mode === "play" && match.s.real - (shown.woke ??= match.s.woke ? match.s.real : undefined) > 3) $("#hint").className = ""; const k = field.width / 400; g.setTransform(k, 0, 0, k, 0, 0); match.draw(g); if (mode !== "title") hud();
  if (mode === "title" && match.s.over && match.s.since > .6) match = createMatch(game, { seed: match.s.tick, H, bot: .9, calm }); if (mode === "play" && match.s.over && match.s.since > .85) finish();
}
const at = e => { const r = field.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.height * match.s.H]; }, lift = () => { if (finger == null) return; finger = null; match.push("cancel", match.input.x, match.input.y); };
field.addEventListener("pointerdown", e => { if (mode !== "play" || finger != null) return; e.preventDefault(); sound.ready(); finger = e.pointerId; try { field.setPointerCapture(finger); } catch { /* A finished pointer has nothing to hold. */ } match.push("down", ...at(e)); });
field.addEventListener("pointermove", e => { if (e.pointerId !== finger || mode !== "play") return; const l = e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) match.push("move", ...at(q)); });
field.addEventListener("pointerup", e => { if (e.pointerId !== finger) return; finger = null; if (mode === "play") match.push("up", ...at(e)); }); field.addEventListener("pointercancel", e => { if (e.pointerId === finger) lift(); });
for (const n of ["contextmenu", "touchmove"]) stage.addEventListener(n, e => e.preventDefault(), { passive: false });
$("#title").onclick = start; $("#leave").onclick = pause; $("#over .again").onclick = start; $("#pause .again").onclick = resume; $(".restart").onclick = start; for (const b of document.querySelectorAll(".home")) b.onclick = () => history.back(); $(".next").onclick = () => { const id = order[(order.indexOf(game.id) + 1) % order.length]; history.replaceState({ id }, "", "#" + id); open(id, false); };
$(".mute").onclick = () => { muted = !muted; keep.set("muted", muted); sound.on(!muted); $(".mute").textContent = muted ? "Sound off" : "Sound on"; };
for (const b of document.querySelectorAll("[data-feel]")) b.onclick = () => { keep.set("feel:" + game.id, b.dataset.feel); for (const q of document.querySelectorAll("[data-feel]")) q.classList.toggle("on", q === b); tell("feel", { game: game.id, feel: b.dataset.feel, score: sent?.score, plays: keep.get("plays:" + game.id, 0) }); };
addEventListener("popstate", () => { const id = location.hash.slice(1); if (id && byId[id]) open(id, false); else home(); }); document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
addEventListener("resize", () => { if (mode === "title") { size(); match = createMatch(game, { seed: 3, H, bot: .9, calm }); } else if (match) { const was = H; size(); if (mode === "play" || mode === "pause") H = was; const w = Math.min(innerWidth, innerHeight * 400 / H); field.style.width = w + "px"; field.style.height = w * H / 400 + "px"; field.height = Math.round(field.width * H / 400); } });
addEventListener("keydown", e => { if (e.key === "Escape") mode === "pause" ? resume() : pause(); });
home(); if (byId[location.hash.slice(1)]) { const id = location.hash.slice(1); history.replaceState(null, "", location.pathname + location.search); open(id); } requestAnimationFrame(frame);
globalThis.lab = { get match() { return match; }, get mode() { return mode; } };
