// The lab on a phone. It shows what the desk says and passes on what a thumb does.
// It decides nothing: every button is one of the desk's commands.
import { ORIGINALS, EARLIER, CLASSICS, load } from "./games/index.mjs";
import { consentOf } from "./kit/consent.mjs";
import { FEELINGS, createDesk } from "./kit/desk.mjs";
import { createLens } from "./kit/lens.mjs";
import { createMatch } from "./kit/match.mjs";
import { H, W, clamp } from "./kit/run.mjs";
import { pack } from "./kit/tape.mjs";
import { createRoom } from "./kit/room.mjs";
import { createSound } from "./kit/sound.mjs";
import { loadPairs } from "./versions/pairs.mjs";

// Played inside the sea (public/sea/doors.js): the page lies behind the picture, shows its game being played, and starts when somebody comes through.
const inside = parent !== self && new URLSearchParams(location.search).has("inside"); let rest = false;
if (inside) { document.documentElement.classList.add("inside", "peek"); document.getElementById("stage").append(Object.assign(document.createElement("button"), { id: "ashore", className: "home" })); } // the title has no way out of its own
const $ = q => document.querySelector(q), all = q => document.querySelectorAll(q);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, flat = createSound(), room = createRoom(), sound = { on(v) { flat.on(v); room.on(v); }, ready: () => (spoke = voice()).ready(), band: (...a) => voice().band(...a), heard: () => spoke.heard() };
const voice = () => desk.game?.space ? room : flat; let spoke = flat; // The last one to sound: a match is still being written down when its game is gone.
const keep = {
  get(name) { try { return JSON.parse(localStorage.getItem("lab:" + name)) ?? undefined; } catch { return undefined; } },
  set(name, value) { try { localStorage.setItem("lab:" + name, JSON.stringify(value)); } catch { /* Private windows forget. */ } },
};
const consent = consentOf(keep);
// How smoothly this phone drew the match goes with it, since nothing else can tell us.
const post = (kind, body) => fetch("api/" + kind, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(kind === "play" ? { ...body, ...(body.log && { log: pack(body.log) }), ...(recorder?.visit && { visit: recorder.visit, run: recorder.run }), fps: Math.round(drawn / (spent || 1)), jolts, sharp } : body) }).then(r => r.status < 500 && r.status !== 429, () => false);
// What somebody said is too dear to lose to a bad signal, so it waits on the phone until it is
// taken, each with the stamp of when it was said (kit/consent.mjs). Every page of this phone
// shares the list, so it is read again before each change. `spare` is for a phone that keeps nothing.
let spare = [], sending = Promise.resolve(); const unsent = () => keep.get("unsent") ?? spare, change = f => { spare = f(unsent()); keep.set("unsent", spare); }, tidy = () => change(list => list.filter(q => consent.good(q.stamp)));
const flush = () => { sending = sending.then(async () => { for (;;) { tidy(); const [first] = unsent(); if (!first) return; const { stamp, id, ...body } = first; if (!await post("feel", body)) return; const same = JSON.stringify(first); change(list => list.filter(q => JSON.stringify(q) !== same)); if (JSON.stringify(unsent()[0]) === same) return; } }); }; // A phone that will not let go of it must not send it for ever.
// The desk tells only what may be told. Without the recorder the page cannot say that plays are recorded, so no match is sent.
const tell = (kind, body) => {
  if (kind !== "feel") { if (recorder) post(kind, body); return; }
  if (consent.on) { change(list => [...list, { ...body, stamp: consent.stamp(), id: crypto.getRandomValues(new Uint32Array(1))[0] }]); flush(); }
};
const turn = (it, on, told) => { it?.turn(on, told); tidy(); };
// Asked for beside the games, so that it never makes anybody wait.
const watching = location.hash === "#watch", recording = watching ? Promise.resolve(null) : import("./kit/recorder.mjs").catch(() => null), named = fetch("stamp.json", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(q => q?.rules, () => null);
const [games, pairs] = await Promise.all([load(), loadPairs()]);
const desk = createDesk(games, { pairs, keep, tell, begin(game, options) { const match = createMatch(game, { ...options, sound: game.space ? room : flat, calm }); match.juice.touch = true; return match; } });

// The picture is drawn once and then shown through the lens. A phone without one sees it plain.
const field = $("#field"), stage = $("#stage"), picture = document.createElement("canvas"), g = picture.getContext("2d", { alpha: false });
let lens = null; try { lens = createLens(field); } catch { /* The plain picture is still a game. */ }
// A game with depth has a picture of its own, which lies over the field and lets touches through.
const space = $("#space"), views = {}, sharps = {}; let view = null, kind = "flat", lost = false;
async function look3(game) {
  // Each kind of picture keeps its own sharpness, so a hard one does not blur the others.
  sharps[kind] = sharp; kind = game?.space ? "space" : "flat"; sharp = sharps[kind] ?? Math.min(2, devicePixelRatio || 1);
  view = null; lost = false; space.hidden = true; size(); if (!game?.space) return setTimeout(() => game && flat.prepare(game.material), 60); room.prepare();
  if (!views[game.id]) {
    // A download that hangs is given up after twenty seconds, so that there is something to press.
    const made = await Promise.race([import("./space/" + game.id + ".mjs").catch(e => { console.warn(e); return null; }), new Promise(done => setTimeout(done, 20000, null))]);
    if (made) try { views[game.id] ??= made.createView(space, { calm }); } catch (e) { console.warn(e); views[game.id] = "none"; }
    if (desk.game !== game) return; lost = !views[game.id];
  }
  if (views[game.id] && views[game.id] !== "none") { view = views[game.id]; space.hidden = false; size(); } show();
}
const unable = game => game?.space && views[game.id] === "none", ready = game => !game?.space || !!view;
// The recorder only watches. If it cannot load, there is none and nothing else changes. A lost
// signal may leave it unanswered: three seconds after the games are here, they open without it.
const record = async () => (await Promise.race([recording, new Promise(done => setTimeout(done, 3000, null))]).then(({ createRecorder }) => createRecorder({
  keep, shelf: (() => { try { return localStorage; } catch { return null; } })(), sound: sound.heard, muted: () => desk.muted,
  rules: named,
  about: () => ({ w: innerWidth, h: innerHeight, ratio: Math.round((devicePixelRatio || 1) * 100) / 100, lens: !!lens, touch: navigator.maxTouchPoints > 0, installed: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, calm, ...(inside && { inside: true }) }),
  // A closed page still sends what was asked with keepalive. Some phones only have the beacon.
  post: (text, late, signal) => { const to = "api/trace" + (late ? "?late" : ""); try { return fetch(to, { method: "POST", headers: { "content-type": "application/json" }, body: text, keepalive: text.length < 6e4, signal }).then(r => r.status); } catch { return navigator.sendBeacon?.(to, new Blob([text], { type: "application/json" })) ? 204 : 0; } },
})).catch(() => null));
let recorder = inside ? null : await record(), parked = null; // A game that is only seen through a door is not a visit.
const plain = lens ? null : field.getContext("2d", { alpha: false });
let scale = 1, left = 0, above = 0, sharp = Math.min(2, devicePixelRatio || 1), demo = null, shown = {}, last = 0, slow = 0, began = 0, thumb = null, ended = 0, asked = 0, rung = null, drawn = 0, spent = 0, jolts = 0;

function size() {
  const w = innerWidth, h = innerHeight; scale = Math.min(w / W, h / H);
  const wide = kind === "space" ? w : Math.min(w, W * scale * 1.3); // A picture with depth fills the screen, and all of it can be touched.
   left = (wide / scale - W) / 2; above = Math.max(0, (h / scale - H) / 2);
  field.style.width = wide + "px"; field.style.height = h + "px"; field.style.left = (w - wide) / 2 + "px";
  picture.width = Math.round(wide * sharp); picture.height = Math.round(h * sharp);
  view?.size(w, h, sharp);
  stage.style.setProperty("--w", W * scale + "px"); stage.style.setProperty("--top", above * scale * .5 + "px");
}
const at = e => [(e.clientX - field.offsetLeft) / scale - left, e.clientY / scale - above];

function card(it, tint) {
  const b = document.createElement("button"); b.className = "card"; b.dataset.game = it.id; b.style.setProperty("--tint", tint);
  b.innerHTML = '<img alt="" src="art/' + it.id + '.webp"><div><strong></strong><span></span></div>';
  b.querySelector("strong").textContent = it.name; b.querySelector("span").textContent = it.kin || it.how;
  if (it.best || it.feel === "hooked") { const e = document.createElement("em"); e.textContent = it.feel === "hooked" ? "Hooked" + (it.best ? " · " + it.best : "") : "Best " + it.best; if (it.feel === "hooked") e.className = "hooked"; b.append(e); }
  b.onclick = () => go("open", { game: it.id }); return b;
}
async function rehearse(game) {
  demo = null; const tape = desk.turn ? null : await fetch("demos/" + game.id + ".json").then(r => r.ok ? r.json() : null, () => null);
  const again = () => { if (desk.screen === "title" && desk.game === game) demo = tape ? createMatch(game, { recording: tape, calm: true }) : createMatch(game, { seed: 5, calm }); }; again(); if (demo) demo.again = again;
}

// Everything a button does passes through here, and the page is then redrawn from the desk.
function go(name, more, { push = !inside } = {}) {
  const was = desk.screen, tall = document.documentElement.scrollHeight - innerHeight, seen = was === "home" && name === "open" ? Math.round(clamp(tall > 0 ? scrollY / tall : 1, 0, 1) * 100) / 100 : undefined; let answer; try { answer = desk.do(name, more); } catch { recorder?.see(desk, name, more, true); return; } recorder?.see(desk, name, { ...more, seen });
  if (name === "choose") { history[was === "home" && push ? "pushState" : "replaceState"](null, "", "#choose"); asked = performance.now(); scrollTo(0, 0); }
  if (name === "open" || name === "next") { history[was === "home" && push ? "pushState" : "replaceState"](null, "", desk.turn ? "#choose" : "#" + desk.game.id); rung = null; rehearse(desk.game); look3(desk.game); scrollTo(0, 0); }
  if (name === "start" || name === "carry") { sound.on(!desk.muted); sound.ready(); shown = { plays: desk.turn ? 0 : desk.do("games").find(q => q.id === desk.game.id).plays }; thumb = null; began = performance.now(); drawn = spent = jolts = 0; demo = null; $("#hint").textContent = desk.game.taught ? "" : desk.game.how; // Some pictures say it themselves.
    $("#hint").className = !desk.game.calm && shown.plays < 4 ? "on" : ""; }
  if (name === "mute") sound.on(!desk.muted); if (name === "resume") sound.ready();
  show(); return answer;
}
function show() {
  const { screen, game } = desk, sheet = { title: "title", over: "over", pause: "pause" }[screen]; stage.hidden = screen === "home" || screen === "choose"; $("#choose").hidden = screen !== "choose"; $("#home").hidden = screen !== "home"; document.title = game?.name ?? "Game Lab"; const { choose } = desk.do("look");
  if (screen !== "play") { $("#hint").className = ""; sound.band(null); }
  for (const id of ["title", "over", "pause"]) $("#" + id).hidden = id !== sheet; $("#hud").hidden = screen !== "play" && screen !== "pause";
  const list = desk.do("games"), mine = desk.turn ? choose : game && list.find(q => q.id === game.id);
  if (screen === "home") {
    $("#record").hidden = !recorder; $("#record span").textContent = recorder?.on ? "Plays are recorded without names, to make the games better." : "Plays are not being recorded."; $("#record button").textContent = recorder?.on ? "Turn off" : "Turn on";
    sound.on(false); $("#count").textContent = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][ORIGINALS.length] + " new games. Tap one and say how it feels."; const tints = Object.fromEntries(games.map(q => [q.id, q.tint]));
    const { pair } = desk.do("look"); $("#pair").hidden = !pair;
    $("#pair div").replaceChildren(...(pair ?? []).map(id => { const b = document.createElement("button"); b.textContent = list.find(q => q.id === id).name; b.onclick = () => { go("prefer", { game: id }); go("open", { game: id }); }; return b; }));
    for (const [spot, ids] of [["#originals", ORIGINALS], ["#earlier", EARLIER], ["#classics", CLASSICS]]) $(spot).replaceChildren(...ids.map(id => card(list.find(q => q.id === id), tints[id])));
  }
  if (screen === "choose") {
    const { left, of, name, played = [] } = choose, ready = played.length === 2;
    $("#choose .count").textContent = left ? "Pair " + (of - left + 1) + " of " + of : ""; $("#choose h1").textContent = left ? name : "That's all of them";
    $("#choose .ask").textContent = !left ? "Thank you. Your choices are saved." : ready ? "Which would you play again?" : played.length ? "Now play the other one." : "Play both, then pick one. Stop each whenever you like.";
    $(".sides").hidden = !left; $("#choose [data-side=neither]").hidden = !ready;
    for (const b of all(".sides button")) { const done = played.includes(b.dataset.side); b.className = ready || !done ? "on" : ""; b.querySelector("span").textContent = ready ? "" : done ? "Played" : "Tap to play"; }
  }
  if (inside) $("#ashore").hidden = screen !== "title";
  if (screen === "title") { size(); $("#title strong").textContent = mine.name; $("#title .how").textContent = mine.how; $("#title small").textContent = mine.best ? "Your best is " + mine.best : ""; }
  for (const q of ["#over .feel", "#over .next", "#over .best"]) $(q).hidden = !!desk.turn; $("#over .onward").hidden = $("#pause .enough").hidden = !desk.turn;
  if (screen === "title" && unable(game)) $("#title small").textContent = "This one is drawn in 3D, and this browser cannot do that. Try it in Chrome or Safari, or play another game."; $("#title em").hidden = unable(game);
  if (screen === "title" && lost) $("#title small").textContent = "The picture did not arrive. The signal may be weak.";
  $("#title").disabled = screen === "title" && !ready(game) && !unable(game) && !lost; $("#title em").textContent = lost ? "Try again" : $("#title").disabled ? "Getting it ready" : mine?.waiting ? "Carry on" : "Tap to play"; // A stray tap must never throw a run away.
  $("#fresh").hidden = !mine?.waiting; $("#more").hidden = screen !== "title" || !(mine.level || mine.waiting); $("#title").classList.toggle("long", !$("#more").hidden);
  if (!$("#more").hidden) {
    rung ??= mine.level; $("#rung").hidden = !mine.level; $("#less").disabled = rung < 1; $("#harder").disabled = rung >= mine.level;
    $("#rung p").textContent = rung ? "Level " + (rung + 1) + ". " + mine.ladder[rung - 1] : "Level 1. The way it began.";
  }
  if (screen === "over") {
    const { score, beat, why, climbed, level } = desk.last; $("#over .why").textContent = why + (climbed ? " Level " + (level + 2) + " is open: " + mine.ladder[level] : ""); const board = desk.match?.s.board; $("#over .big").textContent = board ?? score; $("#over .again").textContent = climbed ? "Play level " + (level + 2) : "Play again"; $("#over .tip").textContent = mine.tip;
    $("#over .best").textContent = board != null ? "" : score > beat ? beat ? "New best! It was " + beat + "." : "First score on the board." : !beat ? "" : "Best " + beat + (beat - score < beat * .12 ? ". So close." : "");
  }
  if (screen === "over" && desk.turn) $("#over .onward").textContent = choose.played.length < 2 ? "Now play " + (choose.side === "first" ? "Second" : "First") : "Pick one";
  if (screen === "pause") { $("#pause .tip").textContent = mine.how + " " + mine.tip; $(".mute").textContent = desk.muted ? "Sound off" : "Sound on"; }
  for (const b of all("[data-feel]")) b.classList.toggle("on", b.dataset.feel === mine?.feel);
}
function hud(s) {
  const put = (name, v, f) => { if (shown[name] !== v) { shown[name] = v; f(v); } };
  put("score", s.board ?? Math.round(s.score), v => { $("#score").textContent = v; if (!calm && s.score) $("#score").animate([{ transform: "scale(1.16)" }, { transform: "scale(1)" }], { duration: 160, easing: "ease-out" }); });
  put("note", s.note || "", v => { $("#note").textContent = v; });
  put("hearts", s.most ? s.hearts + "/" + s.most : "", v => { $("#hearts").innerHTML = v ? "♥".repeat(Math.max(0, s.hearts)) + "<s>" + "♥".repeat(Math.max(0, s.most - s.hearts)) + "</s>" : ""; });
  put("bar", s.meter == null ? -1 : Math.round(s.meter * 200) / 200, v => { $("#bar").style.visibility = v < 0 ? "hidden" : ""; $("#bar i").style.transform = "scaleX(" + clamp(v, 0, 1) + ")"; $("#bar").className = v < .25 && !desk.game.calm ? "low" : ""; });
}
// A game may say one thing at the moment it matters. It stays long enough to be read.
function coach(game, s) {
  const cue = !s.over && !desk.turn && game.cue?.(s, shown.plays); if (cue) { shown.cue = cue; shown.till = s.real + 1.3; }
  const on = shown.cue && s.real < shown.till; if (on) $("#hint").textContent = shown.cue; $("#hint").className = on ? "on cue" : shown.cue ? "cue" : "";
}
function frame(now) {
  requestAnimationFrame(frame); recorder?.frame(desk, now - last); const dt = Math.min(.1, (now - last) / 1000); last = now; if (document.hidden || rest) return;
  const match = desk.match ?? demo; if (!match || desk.screen === "home" || desk.screen === "pause") return;
  // A phone that cannot keep up gets fewer pixels, never fewer frames.
  slow = slow * .95 + dt * .05; if (slow > .021 && sharp > 1 && now - began > 2500) { sharp = Math.max(1, sharp - .25); slow = .012; size(); recorder?.soft(sharp); }
  if (desk.screen === "play") { drawn++; spent += dt; if (dt > .034) jolts++; }
  match.run(dt); const { s } = match, k = scale * sharp;
  if (match.game.space) view?.draw(match, dt); else {
  g.setTransform(k, 0, 0, k, left * k, above * k); match.draw(g);
  if (lens) lens.show(picture, { split: calm ? 0 : match.juice.force * .02, time: match.juice.time, bloom: match.game.bloom ?? .22 }); else { if (field.width !== picture.width || field.height !== picture.height) { field.width = picture.width; field.height = picture.height; } plain.drawImage(picture, 0, 0); } }
  recorder?.drew(performance.now());
  if (desk.screen === "play") { hud(s); sound.band(inside ? null : match.game.music, s.woke && !s.over ? s.heat ?? .35 : null, match.game.air?.(s)); if (s.woke) { shown.woke ??= s.real; if (s.real - shown.woke > 3) coach(match.game, s); } if (s.over && s.since > .85 && desk.settle()) show(); }
  if (desk.screen === "title" && match.finished && (ended += dt) > .8) { ended = 0; match.again?.(); }
}

const lift = () => { if (thumb == null) return; thumb = null; if (desk.screen === "play") go("touch", { type: "cancel" }); };
const send = (type, e) => { recorder?.touch(e.timeStamp); const [x, y] = at(e); try { desk.do("touch", { type, x, y }); } catch { /* The match just ended. */ } };
field.addEventListener("pointerdown", e => { if (desk.screen !== "play" || thumb != null) { if (thumb != null) recorder?.idle("second finger", ...at(e)); return; } e.preventDefault(); sound.ready(); thumb = e.pointerId; try { field.setPointerCapture(thumb); } catch { /* A finished pointer has nothing to hold. */ } send("down", e); });
field.addEventListener("pointermove", e => { if (e.pointerId !== thumb || desk.screen !== "play") return; const more = e.getCoalescedEvents?.() || []; for (const q of more.length ? more : [e]) send("move", q); });
field.addEventListener("pointerup", e => { if (e.pointerId !== thumb) return; thumb = null; if (desk.screen === "play") { sound.ready(); send("up", e); } }); // An iPhone only wakes its sound as a finger lifts.
field.addEventListener("pointercancel", e => { if (e.pointerId === thumb) lift(); });
for (const kind of ["contextmenu", "touchmove"]) stage.addEventListener(kind, e => e.preventDefault(), { passive: false });
for (const [q, name, more] of [["#leave", "pause"], ["#over .again", "start"], ["#pause .again", "resume"], [".restart", "start"], [".next", "next"], [".mute", "mute"], ...FEELINGS.map(feel => ["[data-feel=" + feel + "]", "rate", { feel }])]) $(q).onclick = () => go(name, more);
$("#blind").onclick = $("#pause .enough").onclick = () => go("choose");
$("#over .onward").onclick = () => { const { played, side } = desk.do("look").choose; played.length < 2 ? go("open", { side: side === "first" ? "second" : "first" }) : go("choose"); };
// The same button plays a version and then chooses it, so a double tap must not answer.
for (const b of all("[data-side]")) b.onclick = () => { if (performance.now() - asked < 450) return; const { side } = b.dataset; if (desk.do("look").choose.played.length < 2) go("open", { side }); else { go("prefer", { side }); go("choose"); } };
const fresh = () => ready(desk.game) && go("start", rung == null ? {} : { level: rung });
$("#title").onclick = () => { if (lost) return location.reload(); if ($("#fresh").hidden) fresh(); else if (ready(desk.game)) { go("carry"); show(); if (desk.screen === "title") $("#title small").textContent = "That run was from an older version of this game."; } };
$("#fresh").onclick = fresh;
$("#less").onclick = () => { rung--; show(); }; $("#harder").onclick = () => { rung++; show(); };
for (const b of all(".home")) b.onclick = () => inside ? lab.out?.() : history.state === null && history.length > 1 && location.hash ? history.back() : go("home");
addEventListener("popstate", () => { const id = location.hash.slice(1); id === "choose" ? go("choose", {}, { push: false }) : games.some(q => q.id === id) ? go("open", { game: id }, { push: false }) : go("home"); });
// A tap on nothing often means that something looked like a button.
document.addEventListener("click", e => { if (e.target !== field && !e.target.closest?.("button")) recorder?.idle(e.target.closest?.("#home, #choose, #title, #over, #pause")?.id ?? "stage", e.clientX, e.clientY); });
// Both switches do what they say, even if another page was quicker.
$("#record button").onclick = e => { turn(recorder, e.target.textContent === "Turn on"); show(); };
addEventListener("storage", e => { if (e.key === "lab:quiet") { turn(recorder ?? parked, null, true); if (desk.screen === "home") show(); } });
addEventListener("error", e => recorder?.fault(e.message, (e.filename ?? "").split("/").pop() + ":" + e.lineno)); addEventListener("unhandledrejection", e => recorder?.fault(e.reason?.message ?? "A promise failed", String(e.reason?.stack ?? "").split("\n")[1]?.trim().split("/").pop()));
const pause = () => { if (desk.screen === "play") { thumb = null; go("pause"); } };
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); recorder?.away(document.hidden); });
addEventListener("pagehide", () => recorder?.flush());
addEventListener("resize", size);
addEventListener("keydown", e => { if (e.key === "Escape") desk.screen === "pause" ? go("resume") : pause(); });
size(); show(); flush();
const wanted = location.hash.slice(1); if (wanted === "choose" || games.some(q => q.id === wanted)) { history.replaceState(null, "", location.pathname + location.search); wanted === "choose" ? go("choose") : go("open", { game: wanted }); }
globalThis.lab = { desk, go, get recorder() { return recorder; },
  // For the sea: hold the picture still, show another game, let somebody in, and what to do when they want out.
  rest(on) { rest = on; }, get rests() { return rest; }, get able() { return !unable(desk.game); }, out: null,
  peek(game) { parked = recorder ?? parked; recorder?.flush(); recorder = null; document.documentElement.classList.add("peek"); go("open", { game }); },
  async enter() { rest = false; recorder ??= parked ?? await record(); document.documentElement.classList.remove("peek"); if (desk.screen !== "title") return; go("open", { game: desk.game.id }); if (ready(desk.game)) $("#title").onclick(); },
};
if (inside) { for (const b of all(".home")) b.textContent = "Back to the sea"; $("#pause").append(Object.assign(document.createElement("p"), { id: "told", className: "tip" })); $("#told").innerHTML = "Plays are recorded without names, to make the games better. <button></button>";
  const said = () => { $("#told button").textContent = consent.on ? "Turn off" : "Turn on"; }; said(); $("#told button").onclick = () => { if (recorder) turn(recorder, $("#told button").textContent === "Turn on"); said(); }; }
if (watching) globalThis.lab.viewer = await import("./kit/viewer.mjs").then(m => m.open()); else requestAnimationFrame(frame);
