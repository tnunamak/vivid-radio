// Last Light, as a place in the page: one dialog that holds the sea, the few
// words on top of it, and the cards between matches. The song is not ours. It
// plays on through all of this, and nothing here can stop it.
import { STEP, createMatch } from "./rules.mjs?v=1";
import { fillRivals } from "./rivals.mjs?v=1";
import { GIFTS, ICONS } from "./gifts.mjs?v=1";
import { createSea } from "./sea.mjs?v=1";
import { createLife } from "./life.mjs?v=1";
import { createHands } from "./hands.mjs?v=1";
import { createSound } from "./sound.mjs?v=1";
import { createLesson } from "./lesson.mjs?v=1";
import { NAMES, createRecord, cause, advice, ordinal, nextGoal } from "./record.mjs?v=1";

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[id] + '"/></svg>';
const button = (text, cls, run) => { const b = el("button", cls, text); b.type = "button"; b.onclick = run; return b; };

let styled = null;
const style = () => styled ??= new Promise((done, fail) => {
  const link = document.createElement("link"); link.rel = "stylesheet"; link.href = new URL("./game.css?v=1", import.meta.url).href;
  link.onload = done; link.onerror = () => { link.remove(); styled = null; fail(Error("The game’s style is unavailable")); };
  document.head.append(link);
});

export function createLastLight({ storage, effects = () => null, volume = () => 0, pulse = () => 0, onClose = () => {}, seed } = {}) {
  const record = createRecord(storage), motion = matchMedia("(prefers-reduced-motion: reduce)");
  const box = el("dialog", "ll"), top = el("div", "ll-top"), count = el("div", "ll-count"), tideText = el("div", "ll-tide"),
    feed = el("div", "ll-feed"), hand = el("div", "ll-hand"), tell = el("p", "ll-tell"), floats = el("div", "ll-floats"), card = el("section", "ll-card"), spoken = el("div", "ll-spoken");
  box.setAttribute("aria-label", "Last Light"); spoken.setAttribute("role", "status");
  const pauseButton = button("", "ll-pause", () => pause()); pauseButton.setAttribute("aria-label", "Pause"); pauseButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
  const skip = button("Skip", "ll-skip", () => begin());
  const left = el("div", "ll-left"); left.append(count, tideText, feed); top.append(left, skip, pauseButton);
  box.append(floats, top, tell, hand, card, spoken); document.body.append(box);

  let canvas, sea, hands, match, life, lesson, rivals = [], play = createSound(effects, volume), hero = 0, view = null;
  let raf = 0, last = 0, owed = 0, mode = "closed", clock = 0, entering = 1, scale = 1, slowness = 0, frames = 0, told = 0, ended = 0, dash = false, ending = { by: -1, how: "" };

  function size() {
    const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
    const most = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (w * h)));
    sea?.resize(Math.max(2, Math.round(w * most * scale)), Math.max(2, Math.round(h * most * scale)));
    return [w, h];
  }
  // The picture gives way before the motion does. The next frame takes the new
  // size as it draws, because a canvas is blank from a resize until then.
  function ease(ms) {
    slowness += (ms - slowness) * .05; frames++;
    if (frames < 45) return;
    if (slowness > 21 && scale > .45) { scale *= .86; frames = 0; }
    else if (slowness < 12 && scale < 1) { scale = Math.min(1, scale * 1.08); frames = -120; }
  }
  const say = text => { spoken.textContent = text; };
  function news(text, mine) {
    const line = el("div", mine ? "mine" : "", text); feed.append(line);
    while (feed.children.length > 3) feed.firstChild.remove();
    setTimeout(() => line.remove(), 4200);
  }
  function message(text, seconds = 3) { tell.textContent = text; tell.hidden = !text; told = clock + seconds; }

  function watch(events) {
    life.saw(events);
    if (mode === "home") return;
    for (const e of events) {
      const mine = e.slot === hero;
      if (e.kind === "eat" && mine) play("eat");
      else if (e.kind === "grab" && mine) play("grab");
      else if (e.kind === "release" && mine && e.why === "chose") play("release", e.speed);
      else if (e.kind === "burst" && mine) play("burst");
      else if (e.kind === "hit" && mine) play("take", Math.min(1, e.lost / 45));
      else if (e.kind === "hit" && e.by === hero) play("give", Math.min(1, e.lost / 45));
      else if (e.kind === "gift" && mine) { play("gift"); showHand(); const g = GIFTS[e.gift]; message(g.name + ". " + g.does + ".", 3.4); }
      else if (e.kind === "ember" && mine) { play("gift"); showHand(); message("Your second light is spent.", 3); }
      else if (e.kind === "pearl") { play("pearl"); message("A pearl. Hold it to drink its light.", 3.4); }
      else if (e.kind === "closing" && !lesson) { play("tide"); if (!match.jellies[hero].out) message(e.stage ? "The dark closes in." : "The dark closes in. Follow the arrows.", 3); }
      else if (e.kind === "out" && !lesson) {
        if (mine) { play("out", true); ended = clock + (motion.matches ? .6 : 1.5); ending = e; hand.replaceChildren(); message(""); }
        else if (e.by === hero) { play("out", false); news("You put out " + NAMES[e.slot], true); }
        else if (match.alive <= 8) news(e.by >= 0 ? NAMES[e.by] + " put out " + NAMES[e.slot] : NAMES[e.slot] + " went dark");
      } else if (e.kind === "win" && !lesson) { if (e.slot === hero) { play("win"); ended = clock + 2; message("You are the last light.", 6); } else if (mode === "watching") ended = clock + 1.4; }
    }
  }
  function showHand() {
    hand.replaceChildren(...match.jellies[hero].gifts.map(id => { const d = el("div", "ll-gift"); d.innerHTML = icon(id); d.append(el("span", "", GIFTS[id].name)); d.title = GIFTS[id].does + ". " + GIFTS[id].cost + "."; return d; }));
  }
  function words() {
    if (lesson) { count.textContent = ""; tideText.textContent = "First swim · " + (Math.min(lesson.step + 1, lesson.steps)) + " of " + lesson.steps; tell.textContent = lesson.text(hands.kind); tell.hidden = false; return; }
    const { tide } = match, n = match.alive + (match.alive === 1 ? " light left" : " lights left"); if (count.textContent !== n) count.textContent = n;
    const s = Math.ceil(tide.left), t = match.winner || !match.time ? "" : tide.phase === "close" ? "The dark is closing" : tide.phase === "wait" ? "Dark in " + s + " s" : "No safe water";
    if (tideText.textContent !== t) tideText.textContent = t;
    tideText.classList.toggle("now", tide.phase !== "wait");
    if (clock > told && !tell.hidden) tell.hidden = true;
  }
  function numbers() {
    const list = view.floats; while (floats.children.length < list.length) floats.append(el("span"));
    [...floats.children].forEach((s, i) => { const f = list[i]; s.hidden = !f; if (!f) return; const [x, y] = view.toScreen(f.x, f.y); s.textContent = f.text; s.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; s.style.opacity = String(Math.min(1, (.9 - f.age) * 3)); });
  }

  function advance(input) {
    const inputs = rivals.map(r => r?.think());
    // Behind the title a match plays itself.
    if (mode !== "home") inputs[hero] = match.jellies[hero].out ? null : input;
    life.before();
    const events = [...match.step(inputs)];
    watch(events);
    if (lesson?.watch(events, STEP)) { play(lesson.done ? "win" : "pearl"); if (lesson.done) lessonDone(); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last); last = now; render(ms / 1000); ease(ms);
  }
  function render(dt, still = false) {
    // A result due in a moment waits while the listener is paused.
    if (mode !== "paused") clock += dt;
    entering = Math.min(1, entering + dt / (motion.matches ? .01 : 1.5));
    const live = !still && (mode === "playing" || mode === "watching" || mode === "over" || mode === "home"), me = match.jellies[hero];
    if (live) {
      const raw = mode === "playing" ? hands.read() : null, k = view ? view.w / box.clientWidth : 1;
      // One press is one dash, on the next step there is, however many that is.
      dash ||= !!raw?.burst;
      if (entering >= .75) owed += dt * life.pace(dt);
      for (let i = 0; owed >= STEP && i < 7; i++) { owed -= STEP; advance(raw && { x: raw.x * k, y: raw.y * k, hold: raw.hold, burst: dash }); dash = false; }
      if (owed > STEP) owed = 0;
    }
    view = life.draw(sea, { dt: live || still ? dt : 0, alpha: owed / STEP, size: size(), pulse: pulse(), aim: me.aim, target: mode === "playing" && !me.out && !me.line ? match.target(me) : null, entering });
    words(); numbers();
    if (ended && clock > ended) { ended = 0; over(); }
  }
  const place = () => { if (!view) return [innerWidth / 2, innerHeight / 2]; const j = match.jellies[hero]; return view.toScreen(j.x, j.y); };
  function near(px, py) {
    if (!view) return false;
    const [x, y] = view.toSea(px, py), me = match.jellies[hero], slack = 34 * view.w / box.clientWidth;
    return match.bodies.some(b => b !== me && !b.gone && Math.hypot(b.x - x, b.y - y) < b.r + slack && Math.hypot(b.x - me.x, b.y - me.y) - b.r < match.R.reach * me.k.reach);
  }

  /* ------------------------------------------------ the cards */
  function show(kind, ...parts) { card.className = "ll-card"; card.replaceChildren(...parts); card.hidden = false; box.dataset.card = kind; card.querySelector("button")?.focus({ preventScroll: true }); }
  function hide() { card.hidden = true; card.replaceChildren(); delete box.dataset.card; canvas.focus({ preventScroll: true }); }
  const row = (...b) => { const r = el("div", "ll-row"); r.append(...b.filter(Boolean)); return r; };
  function sail(m, enter = 0) {
    match = m; life = createLife(match, hero, { calm: motion.matches }); view = null; owed = 0; entering = enter; ended = 0; told = 0; tell.hidden = true; feed.replaceChildren(); showHand(); hands.drop(); dash = false;
  }
  function home() {
    mode = "home"; lesson = null; hero = 0; const s = (Math.random() * 1e9) | 0, m = createMatch({ seed: s }); rivals = fillRivals(m, { seed: s, level: .7 }); sail(m, .6);
    const title = el("h2", "ll-title", "Last Light"), r = record.read();
    const first = !r.swum, about = el("p", "", "Twenty-four jellies. The dark closes in. Be the last one lit.");
    const small = el("small", "", r.matches ? "Best " + ordinal(r.best) + (r.wins ? " · " + r.wins + (r.wins === 1 ? " win" : " wins") : "") + " · rivals at level " + record.rank() : "You swim against 23 computer rivals. A match takes about two and a half minutes.");
    show("home", title, about, row(button("Play", "primary", () => first ? school() : begin()), first ? null : button("Practice", "quiet", school), button("Leave", "quiet", close)), small);
  }
  function school() { lesson = createLesson(); rivals = lesson.others; mode = "playing"; sail(lesson.match, .3); box.dataset.lesson = ""; hide(); say(lesson.text(hands.kind)); }
  function lessonDone() {
    record.swum(); mode = "between"; tell.hidden = true;
    show("lesson", el("h2", "", "That is everything."), el("p", "", "Stay in the light. Glowing pods hold gifts that change how you move. Be the last one lit."), row(button("Start a match", "primary", () => begin()), button("Leave", "quiet", close)));
  }
  function begin() {
    if (lesson) record.swum();
    lesson = null; delete box.dataset.lesson;
    const s = seed ?? (Math.random() * 1e9) | 0; hero = 0;
    const m = createMatch({ seed: s }); hero = s % m.R.players;
    rivals = fillRivals(m, { seed: s, human: hero, level: record.level(), spread: .22 });
    mode = "playing"; sail(m, 0); hide(); play("tide"); message("Be the last one lit.", 4); say("Match started. 24 lights.");
  }
  function over() {
    if (mode === "between" || mode === "home" || lesson) return;
    if (mode === "watching") return again(null);
    const me = match.jellies[hero], result = { place: me.out ? me.place : 1, of: match.R.players, outs: me.outs, seconds: me.out ? me.outAt : match.time, by: me.out ? ending.by : -1, how: me.out ? ending.how : "won" };
    again(record.add(result), result);
  }
  function again(change, result) {
    if (!change) { mode = "over"; return show("over", el("h2", "", NAMES[match.winner?.slot ?? 0] + " was the last light"), row(button("Play again", "primary", () => begin()), button("Leave", "quiet", close))); }
    mode = "over";
    const won = result.place === 1, head = el("h2", "", won ? "Last light" : ordinal(result.place) + " of " + result.of);
    const why = el("p", "", won ? "You outlasted all " + (result.of - 1) + " of them." : cause(result));
    const facts = el("p", "ll-facts", [result.outs ? "You put out " + result.outs : "", Math.floor(result.seconds / 60) + ":" + String(Math.floor(result.seconds % 60)).padStart(2, "0") + " lit", change.best ? "Your best yet" : ""].filter(Boolean).join(" · "));
    const next = el("p", "ll-next", change.up ? "Rivals are now level " + record.rank() + "." : nextGoal(record.read(), result)), tip = won ? null : el("small", "", advice(result));
    const go = button("Play again", "primary", () => begin());
    // A press meant for the sea must not start the next match.
    go.disabled = true; setTimeout(() => { go.disabled = false; if (!card.hidden && box.open) go.focus({ preventScroll: true }); }, 450);
    show("over", ...[head, why, facts, next, row(go, ...(won || match.winner ? [] : [button("Watch the end", "quiet", () => { mode = "watching"; hide(); })]), button("Leave", "quiet", close)), tip].filter(Boolean));
    say(head.textContent + ". " + why.textContent);
  }
  function pause() {
    if (mode !== "playing" && mode !== "watching") return;
    const was = mode; mode = "paused"; hands.drop();
    const resume = () => { mode = was; hide(); last = performance.now(); };
    show("pause", el("h2", "", "Paused"), row(button("Resume", "primary", resume), button("Leave", "quiet", close)), el("small", "", "Hold to grab. Let go to throw. Tap to dash. Speed is what hurts."));
    card.resume = resume;
  }
  function close() { if (box.open) box.close(); }

  const escape = e => { e.preventDefault(); if (mode === "playing" || mode === "watching") pause(); else if (mode === "paused") card.resume(); else close(); };
  // A browser lets a page refuse only one close request in a row, so the key is
  // answered before it becomes one. A phone's Back still arrives as "cancel".
  box.addEventListener("keydown", e => { if (e.key === "Escape") escape(e); });
  box.addEventListener("cancel", escape);
  box.addEventListener("close", () => { cancelAnimationFrame(raf); raf = 0; mode = "closed"; hands?.dispose(); hands = null; sea?.dispose(); sea = null; onClose(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", () => { if (!lesson) pause(); });
  const api = {
    get open() { return box.open; }, get mode() { return mode; },
    async show() {
      if (box.open) return;
      await style();
      // A canvas that gave its picture back cannot draw again, so each visit has its own.
      canvas?.remove(); canvas = el("canvas"); canvas.tabIndex = 0; canvas.setAttribute("aria-label", "The sea");
      const mine = canvas; mine.addEventListener("webglcontextlost", e => { e.preventDefault(); if (box.open && canvas === mine) close(); });
      box.prepend(canvas);
      sea = createSea(canvas, Object.values(ICONS)); hands = createHands(canvas, { place, near });
      box.showModal(); home(); size(); last = performance.now(); raf = requestAnimationFrame(frame);
    },
    close,
    // For checks: play on quickly with a given hand, drawing only the last frame.
    fast(seconds, bot) {
      cancelAnimationFrame(raf); entering = 1; const real = sea; sea = { begin() {}, sprite() {}, ribbon() {}, draw() {}, resize() {}, mark: 0 };
      for (let i = 0; i < seconds / STEP && mode === "playing"; i++) { advance(bot?.think() || null); if (i % 2) render(STEP * 2, true); }
      sea = real; render(STEP, true); last = performance.now(); raf = requestAnimationFrame(frame);
    },
    get match() { return match; }, get hero() { return hero; }, get lesson() { return lesson; }, begin, school,
  };
  return api;
}
