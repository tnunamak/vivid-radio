// The games: a list with a picture of each, and the one that somebody opened. Each game keeps a page
// of its own and is shown in a frame, so one visit can be followed from game to game.
import { consentOf, words } from "../kit/consent.mjs";
import { keep } from "../kit/keep.mjs";
import { shelfOf } from "../kit/shelf.mjs";
import { createDesk } from "./desk.mjs";
import { GAMES, SHOWN } from "./games.mjs";

const HERE = new URL("./", import.meta.url), ART = new URL("../art/", HERE), ids = Object.keys(GAMES), find = q => document.querySelector(q);
const nav = find("nav"), stage = find("main"), list = find("#list"), chance = most => crypto.getRandomValues(new Uint32Array(1))[0] % most;
// The address names the game: ?game=puff. Without a name it is the list of games. Which one a link
// named is told only while the stamp of that moment is good.
const asked = () => { const id = new URLSearchParams(location.search).get("game"); return ids.includes(id) ? id : null; }, first = asked();
const address = id => { const url = new URL(location.href); if (id) url.searchParams.set("game", id); else url.searchParams.delete("game"); return url.pathname + url.search; };
const consent = consentOf(keep), since = consent.stamp();
let frame = null, recorder = null, last = 0; globalThis.shelf = shelfOf(keep); // Games with levels ask for it (ladder).
// The desk looks on from the start, so it knows of each touch whether recording was on at the time.
const desk = createDesk({ keep }), page = () => frame?.contentWindow?.playing;

// A busy phone may lift the finger from a button and never send the click. So the lift counts, and the
// click that belongs to it does not, wherever it lands and however late: by then another name may lie
// under the finger. A click by key or by a screen reader has no lift before it. A finger that scrolls
// the names is cancelled and never lifts here, and one that only stops them opens nothing.
let lifted = -Infinity, owed = false, moved = -Infinity, pressed = null;
nav.addEventListener("scroll", () => { moved = performance.now(); }); // When it is heard of. On a busy phone it happened long before.
addEventListener("pointerdown", () => { owed = false; }, true);
function press(button, act) {
  button.addEventListener("pointerdown", e => { pressed = e.isPrimary && !e.button && !(nav.contains(button) && e.timeStamp - moved < 120) ? button : null; });
  button.addEventListener("pointercancel", () => { pressed = null; });
  button.addEventListener("pointerup", e => { if (pressed !== button) return; pressed = null; lifted = e.timeStamp; owed = true; act(); });
  button.addEventListener("click", e => { if (owed && e.detail && e.timeStamp - lifted < 3000) owed = false; else act(); });
  return button;
}
// The list may come up under a finger that has just lifted from All games. That click opens nothing.
list.addEventListener("click", e => { if (owed && e.detail && e.timeStamp - lifted < 3000) { owed = false; e.preventDefault(); e.stopPropagation(); } }, true);
function open(id, seen) {
  list.hidden = true; stage.hidden = nav.hidden = false;
  desk.open(id, page(), seen); frame?.remove(); const { name, folder } = GAMES[id]; document.title = name;
  // A new frame each time leaves nothing behind for the Back button.
  const mine = frame = Object.assign(document.createElement("iframe"), { title: name, src: new URL(folder + "/index.html?seed=", HERE).href + chance(2 ** 31) });
  mine.onload = () => {
    if (mine !== frame) return; const view = mine.contentWindow, colour = view.getComputedStyle(view.document.body).backgroundColor; document.body.style.background = colour; document.querySelector("[name=theme-color]").content = colour;
    if (!page()) recorder?.fault("The game did not start", folder); // Without it nothing would be recorded, and nobody would know.
    view.addEventListener("error", e => recorder?.fault(e.message, (e.filename ?? "").split("/").pop() + ":" + e.lineno));
    for (const type of ["pointerdown", "pointerup", "click"]) view.addEventListener(type, () => desk.look(page())); // After the game has taken it.
    view.addEventListener("pointerup", () => { if (!page()?.muted) page()?.sound.ready(); }); // An iPhone only wakes its sound as a finger lifts.
  };
  stage.append(mine);
  nav.replaceChildren(press(Object.assign(document.createElement("button"), { type: "button", textContent: "All games" }), leave), ...SHOWN.filter(([q]) => q !== id).map(([q]) => press(Object.assign(document.createElement("button"), { type: "button", textContent: GAMES[q].name }), () => { history.replaceState(history.state, "", address(q)); open(q); })));
}
// Back on the phone and All games lead to the same list, at the place where it was left.
function home() {
  desk.home(page()); frame?.remove(); frame = null; stage.hidden = nav.hidden = true; list.hidden = false;
  document.title = "Games"; document.body.style.background = ""; find("[name=theme-color]").content = "#07162a";
}
function leave() { if (history.state?.list) history.back(); else { history.replaceState(null, "", address()); home(); } }
function card([id, line, href]) {
  const it = document.createElement("a"), picture = Object.assign(new Image(), { src: new URL(id + ".webp", ART).href, alt: "" }), words = document.createElement("span"), name = document.createElement("b");
  name.textContent = GAMES[id]?.name ?? "Swallow Me"; words.append(name, line); it.append(picture, words); it.href = href ?? address(id);
  if (!href) it.onclick = e => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const far = list.scrollHeight - list.clientHeight;
    history.pushState({ list: true }, "", address(id)); open(id, far > 0 ? Math.round(Math.min(1, list.scrollTop / far) * 100) / 100 : 1);
  };
  return it;
}
// The last one has the page of the earlier games, and comes back here.
find("#games").replaceChildren(...SHOWN.map(card), card(["swallow", "Swim to your finger. Get eaten, nose first.", "early.html?alone#swallow"]));
const go = () => { const id = asked(); if (id) open(id); else home(); };
addEventListener("popstate", go); go();
requestAnimationFrame(function look(now) { requestAnimationFrame(look); desk.look(page(), now - last); last = now; if (recorder && says()) agree(); });
// Another page of this phone turned it off or on. What is written down counts, not the news: a page
// that comes back from sleep was told nothing. So it asks then, and at every picture.
function agree() { desk.look(page()); recorder?.turn(null, true); desk.look(page()); says(); }
addEventListener("storage", agree); addEventListener("pageshow", agree);

// The recorder only watches. The game is already there, and goes on without it.
const recording = import("../kit/recorder.mjs").then(({ createRecorder }) => createRecorder({
  keep, shelf: (() => { try { return localStorage; } catch { return null; } })(), sound: () => page()?.sound.heard(), muted: () => !!page()?.muted,
  rules: fetch(new URL("../stamp.json", HERE), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(q => q?.rules, () => null),
  about: () => ({ page: "next", ...(first && consent.good(since) && { first }), w: innerWidth, h: innerHeight, ratio: Math.round((devicePixelRatio || 1) * 100) / 100, touch: navigator.maxTouchPoints > 0, installed: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, calm: matchMedia("(prefers-reduced-motion: reduce)").matches }),
  // A closed page still sends what was asked with keepalive. Some phones only have the beacon.
  post: (text, late, signal) => { const to = new URL("../api/trace" + (late ? "?late" : ""), HERE).href; try { return fetch(to, { method: "POST", headers: { "content-type": "application/json" }, body: text, keepalive: text.length < 6e4, signal }).then(r => r.status); } catch { return navigator.sendBeacon?.(to, new Blob([text], { type: "application/json" })) ? 204 : 0; } },
})).catch(() => null);
recorder = await recording; desk.join(recorder); document.querySelector("header").className = recorder ? "" : "without"; says();
// The same words and the same switch as on the page of the live games.
function says() { let news = false; words(consent).forEach((now, i) => { const it = document.querySelector(["#record", "#off"][i]); if (it.textContent !== now) { it.textContent = now; news = true; } }); return news; }
// It does what it says, even if another page was quicker.
press(document.querySelector("#off"), () => { desk.look(page()); recorder.turn(document.querySelector("#off").textContent === "Turn on"); desk.look(page()); says(); });
document.addEventListener("visibilitychange", () => { agree(); recorder?.away(document.hidden); });
addEventListener("pagehide", () => { desk.look(page()); recorder?.flush(); });
addEventListener("error", e => recorder?.fault(e.message, (e.filename ?? "").split("/").pop() + ":" + e.lineno));
