// The games: a list with a picture of each, and the one that somebody opened. Each game keeps a page
// of its own and is shown in a frame, so one visit can be followed from game to game.
import { consentOf, words } from "../kit/consent.mjs";
import { keep } from "../kit/keep.mjs";
import { shelfOf } from "../kit/shelf.mjs";
import { createDesk } from "./desk.mjs";
import { GAMES, SHOWN } from "./games.mjs";
import { marks, standing } from "./standing.mjs";
import { gone, way } from "./way.mjs";

const HERE = new URL("./", import.meta.url), ART = new URL("../art/", HERE), ids = Object.keys(GAMES), find = q => document.querySelector(q);
const stage = find("main"), list = find("#list"), header = find("header"), title = find("#title"), sheet = find("#sheet"), told = find("#told"), chance = most => crypto.getRandomValues(new Uint32Array(1))[0] % most;
// The address names the game: ?game=puff. ?list is the list of games, and so is a name that no game
// has. Without either it is the front door: the game itself, with the list behind its sign. &today asks a
// game for its race of today. Which one
// a link named is told only while the stamp of that moment is good.
const DOOR = "secondsplash", query = () => new URLSearchParams(location.search), front = () => !query().has("game") && !query().has("list");
const asked = () => { const id = query().get("game"); return ids.includes(id) ? id : null; }, first = asked();
const address = (id, race = false) => { const url = new URL(location.href), q = url.searchParams; q.delete(id ? "list" : "game"); q.delete("today"); q.set(id ? "game" : "list", id ?? ""); if (race) q.set("today", ""); return url.pathname + url.search.replace(/\b(list|today)=(?=&|$)/g, "$1"); };
// The sea of the radio may show this page in a frame, with one game in the address: somebody touched its picture there.
// It offers seaDoor before the frame: drawn() is told once, when the game can be seen or cannot start, and leave() when
// somebody wants out. The phone's Back belongs to the sea then, so nothing here adds a step to it. The radio plays on.
// A strange page may have a frame by that name, so only what can do both is the sea.
const sea = (() => { try { const it = parent !== globalThis && parent.seaDoor; return typeof it?.leave === "function" && typeof it.drawn === "function" ? it : null; } catch { return null; } })(); globalThis.music = !!sea;
const consent = consentOf(keep), since = consent.stamp();
let frame = null, recorder = null, last = 0, spent = 0, ended = 0, right = false, stood = 0, begun = false, shut = false, awake = false; const others = find("#others"); globalThis.shelf = shelfOf(keep); // Games with levels ask for it (ladder).
// The desk looks on from the start, so it knows of each touch whether recording was on at the time.
const desk = createDesk({ keep }), page = () => frame?.contentWindow?.playing;

// A busy phone may lift the finger from a button and never send the click. So the lift counts, of any
// finger that went down on this button, and no click that a finger leaves behind does, wherever it lands
// and however late: by then another button may lie under it. That may also be the finger that held the
// game while another one opened the sheet. A click by key or by a screen reader has no finger before it.
let touched = -Infinity, began = null; const pressed = new Map();
const fingers = (view, more = []) => { for (const type of ["pointerdown", "pointerup", "pointercancel", ...more]) view.addEventListener(type, e => { touched = Math.max(touched, e.timeStamp + view.performance.timeOrigin); if (type === "pointerdown") began = e.target; }, true); };
const left = e => e.detail > 0 && e.timeStamp + performance.timeOrigin - touched < 3000;
fingers(globalThis); addEventListener("pointerup", e => { pressed.delete(e.pointerId); });
function press(button, act) {
  button.addEventListener("pointerdown", e => { if (!e.button) pressed.set(e.pointerId, button); });
  button.addEventListener("pointercancel", e => { pressed.delete(e.pointerId); });
  button.addEventListener("pointerup", e => { if (pressed.get(e.pointerId) !== button) return; pressed.delete(e.pointerId); act(); });
  button.addEventListener("click", e => { if (!left(e)) act(); });
}
// The list may come up under a finger that has just lifted from All games. That click opens nothing.
list.addEventListener("click", e => { if (left(e) && !list.contains(began)) { e.preventDefault(); e.stopPropagation(); } }, true);
function open(id, seen, sinks = 0) {
  const from = list.hidden ? null : cardOf(id), box = from?.getBoundingClientRect(); gone();
  desk.open(id, page(), seen); before?.remove(); before = null; if (sinks && frame) { lets(frame, sinks); frame = null; } resting = false; ring.hidden = others.hidden = true; spent = ended = stood = 0; right = begun = false; frame?.remove(); const { name, folder } = GAMES[id]; document.title = find("#name").textContent = name;
  list.hidden = true; stage.hidden = false; sheet.hidden = true; stage.inert = false;
  // A new frame each time leaves nothing behind for the Back button.
  const mine = frame = Object.assign(document.createElement("iframe"), { title: name, src: new URL(folder + "/index.html?seed=", HERE).href + chance(2 ** 31) + (query().has("today") ? "&today" : "") });
  mine.onload = () => {
    if (mine !== frame) return; const view = mine.contentWindow, colour = view.getComputedStyle(view.document.body).backgroundColor; document.body.style.background = colour; document.querySelector("[name=theme-color]").content = colour;
    if (!page()) recorder?.fault("The game did not start", folder); // Without it nothing would be recorded, and nobody would know.
    view.addEventListener("error", e => recorder?.fault(e.message, (e.filename ?? "").split("/").pop() + ":" + e.lineno));
    fingers(view, ["touchend"]); // A stopped game lets no lift through, but this one.
    for (const type of ["pointerdown", "pointerup", "click"]) view.addEventListener(type, () => desk.look(page())); // After the game has taken it.
    view.addEventListener("pointerdown", gone); // Whoever touches it wants to see it.
    view.addEventListener("pointerup", () => { if (!page()?.muted) page()?.sound.ready(); }); // An iPhone only wakes its sound as a finger lifts.
    view.addEventListener("keydown", e => { if (e.key === "Escape") rest(); });
  };
  stage.prepend(mine); place(); // Only now does the line about recording know that a game is there.
  if (from) way(from, box, stage.getBoundingClientRect(), { ready: () => mine !== frame || page() === null || page()?.ready });
}
// A game that somebody leaves by following another one sinks on over it, for ms at least and until the
// other one has drawn itself. Then it fades, and the two are one sea.
let before = null; const LATE = 8000, FADE = 350;
function lets(old, ms) {
  before = old; old.inert = true; old.style.pointerEvents = "none"; let lasted = 0, then = null;
  requestAnimationFrame(function wait(now) {
    if (before !== old) return; lasted += Math.min(100, now - (then ?? now)); then = now;
    if (lasted < ms || !page()?.ready && lasted < LATE) return requestAnimationFrame(wait);
    old.style.transition = `opacity ${FADE}ms`; old.style.opacity = 0; setTimeout(() => { old.remove(); if (before === old) before = null; }, FADE + 50);
  });
}
// The way from one game to another, for a game that has seen somebody of the other one come by. Back
// leads to the game before, and the list stays where it was.
globalThis.trail = {
  shown(id) { desk.trail("beckon", id); },
  // ms: how long the picture of this game goes on over the other one.
  follow(id, ms = 0) { if (!frame || !ids.includes(id)) return; desk.trail("follow", id); history[sea ? "replaceState" : "pushState"](null, "", address(id)); open(id, undefined, ms); },
};
// Back on the phone and All games lead to the same list, at the place where it was left.
function home() {
  const from = frame && desk.game && cardOf(desk.game.id), whole = stage.getBoundingClientRect(); resting = false; ring.hidden = true;
  desk.home(page()); before?.remove(); before = null; frame?.remove(); frame = null; stage.hidden = sheet.hidden = true; draw(); list.hidden = false; place();
  if (from) way(from, from.getBoundingClientRect(), whole, { back: true });
  document.title = "Games"; document.body.style.background = ""; find("[name=theme-color]").content = "#07162a";
}

// One sign over the game stops it, truly (kit/still.mjs), and shows what else there is over the still
// picture. A game that is still loading is stopped as soon as it can be, by the look at each picture.
const still = () => frame?.contentWindow?.still, sign = name => frame?.contentDocument?.querySelector(`[data-sign="${name}"]`);
let resting = false;
function rest() {
  if (!frame || !sheet.hidden) return; still()?.stop(); if (!resting) desk.rest(true, page()); resting = true; ring.hidden = true;
  sheet.hidden = false; stage.inert = true; saw(); hears(); more(); find("#on").focus({ preventScroll: true });
}
// The game goes on after a breath over the still picture, or as soon as a finger is down. One that was
// held by a finger waits for it, with a ring where it was.
const BREATH = 500, ring = find("#ring");
function goOn(breath = BREATH) {
  if (sheet.hidden) return; sheet.hidden = true; stage.inert = false; place(); still()?.go(breath); frame.contentWindow.focus();
  const at = still()?.stopped && still().held; ring.hidden = !at; if (at) { ring.style.left = at.x + "px"; ring.style.top = at.y + "px"; }
}
function goes() { if (!resting || !sheet.hidden || still()?.stopped) return; resting = false; ring.hidden = true; desk.rest(false, page()); }
const hears = () => { const on = !page()?.muted, it = find("#sound"); it.setAttribute("aria-pressed", on); it.querySelector("i").textContent = on ? "on" : "off"; };
press(find("#mark"), rest);
// While another finger holds the game, this one stops it as it comes down.
find("#mark").addEventListener("pointerdown", e => { if (!e.isPrimary && !e.button) { pressed.delete(e.pointerId); rest(); } });
press(find("#on"), () => goOn()); press(find("#all"), () => leave()); press(others, () => leave());
press(find("#again"), () => { goOn(0); goes(); sign("again")?.click(); desk.look(page()); });
// What only this game has, such as a match for two. It is chosen while the game still stands.
function more() {
  for (const it of sheet.querySelectorAll(".more")) it.remove();
  for (const own of frame.contentDocument?.querySelectorAll('[data-sign="more"]') ?? []) {
    const it = Object.assign(document.createElement("button"), { type: "button", className: "more", textContent: own.title || own.textContent });
    press(it, () => { own.click(); desk.look(page()); goOn(); }); find("#all").before(it);
  }
}
press(find("#sound"), () => { sign("sound")?.click(); hears(); });
addEventListener("keydown", e => { if (e.key === "Escape") if (sheet.hidden) rest(); else goOn(); });

// The line about recording and its switch are one thing in three places: over the list, over the game
// for somebody who has not seen it yet, and then always behind the sign. A phone that cannot keep that
// it was seen shows it each time. It is seen by whoever chose a game under it, looked behind the sign,
// said OK, or played a whole match below it. It never goes while a finger is on the game, for the game
// would jump under it.
let news = keep.get("notice") !== true;
function place() {
  if (!sheet.hidden) sheet.firstElementChild.append(told); else header.prepend(told);
  title.hidden = !!frame; header.hidden = !sheet.hidden || !!frame && !news && (header.hidden || !still()?.down); find("#fine").hidden = !frame;
}
function saw() { if (recorder && news) { news = false; keep.set("notice", true); } place(); }
function below() { const { s, log } = page() ?? {}; if (news && recorder && log?.length && (s.phase ? s.phase === "over" : s.over) && !still()?.down) saw(); else if (!news && frame && !header.hidden && sheet.hidden) place(); }
press(find("#fine"), saw);

// The front door stays behind the list, so Back leads there again and from there off the page.
function leave() { if (sea) return out(); if (history.state?.list) return history.back(); if (front()) history.pushState(null, "", address()); else history.replaceState(null, "", address()); home(); }
// Back to the sea. The game stands still and is silent until the sea has taken the frame away, also one whose
// own page arrives only now.
let away = false, drawn = false;
function out() { if (away) return; away = true; still()?.stop(); desk.home(page()); recorder?.flush(); sheet.hidden = true; stage.inert = true; sea.leave(); }
// Whoever came by the front door has not seen that there are other games. The way to them stands beside
// the sign when a race is over, and for somebody who has got nothing right for a while, so nobody is
// held in a game they cannot play. A game that says it cannot start, or has drawn nothing for a while,
// makes room for the list, and is not in the door again on this page. Once it has drawn it stays.
const STARTS = 8000, LOST = 25000, SETTLED = 2500; // milliseconds, and only those that somebody could watch. The end of a race has the picture to itself first.
function door(ms) {
  if (!frame || resting || !(sea || front())) { others.hidden = true; return; } const game = page();
  if (!begun) {
    begun = !!game?.ready; stood += ms; others.hidden = !sea || game !== null && stood < STARTS; if (sea && !drawn && (begun || game === null)) { drawn = true; sea.drawn(); }
    if (!sea && !begun && (game === null || stood >= STARTS)) { shut = true; recorder?.fault("The front door stayed shut", game === null ? "it cannot" : "too slow"); go(); }
    return;
  }
  const it = game?.s; if (!it) return; if (game.ready) spent += ms; ended = it.over ? ended + ms : 0; right ||= it.score?.[0] > 0; others.hidden = it.over ? ended < SETTLED : right || spent < LOST;
}
// Every game has its own place on the list, and keeps it. The pictures come with the first look at the list, not
// behind the front door, where the game needs the line for itself.
const cardOf = id => cards[SHOWN.findIndex(([it]) => it === id)];
const cards = SHOWN.map(([id, , { at }]) => {
  const it = document.createElement("a"), picture = Object.assign(new Image(), { alt: "" }), words = document.createElement("span"), name = document.createElement("b"), under = document.createElement("i");
  picture.style.objectPosition = at; name.textContent = GAMES[id].name; words.append(name, under); it.append(picture, words);
  it.onclick = e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); saw(); const far = list.scrollHeight - list.clientHeight;
    history.pushState({ list: true }, "", it.href); open(id, far > 0 ? Math.round(Math.min(1, list.scrollTop / far) * 100) / 100 : 1);
  };
  return it;
});
find("#games").replaceChildren(...cards);
// What somebody has done stands where the words for a newcomer were, so neither crosses the name.
function draw() {
  if (!title.dataset.name) { title.dataset.name = "asked"; import("./wordmark.mjs").then(it => { title.querySelector("span").innerHTML = it.default; }, () => { title.querySelector("span").textContent = "Jellyfish Jam"; }); }
  standing(shelf(shelf.stamp()), SHOWN).forEach(({ id, line, it: { sign }, n, have, says, tells, fresh, race }, i) => {
    const card = cards[i], [picture, words] = card.children; if (!picture.src) picture.src = new URL(id + ".webp", ART).href;
    words.lastChild.innerHTML = (n && sign ? marks(sign, have) : "") + says; card.className = fresh ? "new" : ""; card.href = address(id, race);
    card.setAttribute("aria-label", [GAMES[id].name + ".", fresh && "New.", line, tells].filter(Boolean).join(" "));
  });
}
function go() { if (sea && !asked()) return out(); if (front() && shut) history.replaceState(null, "", address()); const id = asked() ?? (front() ? DOOR : null); if (id) open(id); else home(); }
// Whoever comes by a link to one game finds the list behind it, so the phone's Back button leads there too.
if (sea) others.textContent = find("#all").textContent = "To the sea"; else if (first && !history.state?.list) { const to = address(first, query().has("today")); history.replaceState(null, "", address()); history.pushState({ list: true }, "", to); }
addEventListener("popstate", go); go();
// A stopped game shows no pictures, so the recorder counts none.
requestAnimationFrame(function look(now) { requestAnimationFrame(look); if (away) return still()?.stop(); if (!sheet.hidden) { still()?.stop(); hears(); } goes(); below(); desk.look(page(), resting ? 0 : now - last); if (!document.hidden) door(awake ? Math.min(1000, now - last) : 0); awake = true; last = now; if (recorder && says()) agree(); });
document.addEventListener("visibilitychange", () => desk.unseen()); // Also while the recorder loads.
// Another page of this phone turned it off or on. What is written down counts, not the news: a page
// that comes back from sleep was told nothing. So it asks then, and at every picture.
function agree() { desk.look(page()); recorder?.turn(null, true); desk.look(page()); says(); if (!list.hidden) draw(); }
addEventListener("storage", agree); addEventListener("pageshow", agree);

// The recorder only watches. The game is already there, and goes on without it.
const recording = import("../kit/recorder.mjs").then(({ createRecorder }) => createRecorder({
  keep, shelf: (() => { try { return localStorage; } catch { return null; } })(), sound: () => page()?.sound.heard(), muted: () => !!page()?.muted,
  rules: fetch(new URL("../stamp.json", HERE), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(q => q?.rules, () => null),
  about: () => ({ page: "next", ...(sea ? { sea: true } : first && consent.good(since) && { first }), w: innerWidth, h: innerHeight, ratio: Math.round((devicePixelRatio || 1) * 100) / 100, touch: navigator.maxTouchPoints > 0, installed: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, calm: matchMedia("(prefers-reduced-motion: reduce)").matches }),
  // A closed page still sends what was asked with keepalive. Some phones only have the beacon.
  post: (text, late, signal) => { const to = new URL("../api/trace" + (late ? "?late" : ""), HERE).href; try { return fetch(to, { method: "POST", headers: { "content-type": "application/json" }, body: text, keepalive: text.length < 6e4, signal }).then(r => r.status); } catch { return navigator.sendBeacon?.(to, new Blob([text], { type: "application/json" })) ? 204 : 0; } },
})).catch(() => null);
recorder = await recording; desk.join(recorder); header.className = recorder ? "" : "without"; if (!recorder) news = false; place(); says();
// The same words and the same switch as on the page of the live games.
function says() { let news = false; words(consent).forEach((now, i) => { const it = document.querySelector(["#record", "#off"][i]); if (it.textContent !== now) { it.textContent = now; news = true; } }); return news; }
// It does what it says, even if another page was quicker.
press(document.querySelector("#off"), () => { desk.look(page()); recorder.turn(document.querySelector("#off").textContent === "Turn on"); desk.look(page()); says(); if (!list.hidden) draw(); });
document.addEventListener("visibilitychange", () => { awake = false; spent = ended = 0; agree(); recorder?.away(document.hidden); });
addEventListener("pagehide", () => { desk.look(page()); recorder?.flush(); });
addEventListener("error", e => recorder?.fault(e.message, (e.filename ?? "").split("/").pop() + ":" + e.lineno));
