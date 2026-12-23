// Last Light, as a place in the page: one dialog that holds the sea, the few
// words on top of it, and the cards between matches. The song is not ours. It
// plays on through all of this, and nothing here can stop it.
import { STEP, REEFS, createMatch, random, warmth } from "./rules.mjs?v=4";
import { fillRivals } from "./rivals.mjs?v=4";
import { invite, HABIT } from "./cast.mjs?v=4";
import { FEATS, GLOWS, createFeats } from "./feats.mjs?v=4";
import { GIFTS, ICONS, PAIRS, pairsOf } from "./gifts.mjs?v=4";
import { createSea } from "./sea.mjs?v=4";
import { createLife, HEAT, css, guestHue } from "./life.mjs?v=4";
import { createHands } from "./hands.mjs?v=4";
import { createSound } from "./sound.mjs?v=4";
import { createLesson, words as WORDS } from "./lesson.mjs?v=4";
import { cue, learned, patience, WAITS, ENOUGH, RULEBOOK } from "./teach.mjs?v=4";
import { createRecord, cause, advice, ordinal, nextGoal, today, story } from "./record.mjs?v=4";

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[id] + '"/></svg>';
const button = (text, cls, run) => { const b = el("button", cls, text); b.type = "button"; b.onclick = run; return b; };

const LOUD = { full: 1, soft: .4, off: 0 };
let styled = null;
const style = () => styled ??= new Promise((done, fail) => {
  const link = document.createElement("link"); link.rel = "stylesheet"; link.href = new URL("./game.css?v=4", import.meta.url).href;
  link.onload = done; link.onerror = () => { link.remove(); styled = null; fail(Error("The game’s style is unavailable")); };
  document.head.append(link);
});

export function createLastLight({ storage, effects = () => null, volume = () => 0, pulse = () => 0, lift = () => null, onClose = () => {}, seed } = {}) {
  const record = createRecord(storage), motion = matchMedia("(prefers-reduced-motion: reduce)");
  const box = el("dialog", "ll"), top = el("div", "ll-top"), count = el("div", "ll-count"), tideText = el("div", "ll-tide"),
    feed = el("div", "ll-feed"), hand = el("div", "ll-hand"), tell = el("p", "ll-tell"), floats = el("div", "ll-floats"), names = el("div", "ll-names"), four = el("div", "ll-four"), grip = el("div", "ll-grip"), base = el("div", "ll-stick"), card = el("section", "ll-card"), spoken = el("div", "ll-spoken");
  box.setAttribute("aria-label", "Last Light"); spoken.setAttribute("role", "status");
  const pauseButton = button("", "ll-pause", () => pause()); pauseButton.setAttribute("aria-label", "Pause"); pauseButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
  const skip = button("Skip", "ll-skip", () => begin());
  const left = el("div", "ll-left"); left.append(count, tideText, four, feed); top.append(left, skip, pauseButton);
  grip.append(el("i"), el("span")); base.append(el("i")); grip.hidden = base.hidden = true; box.append(names, floats, base, grip, top, tell, hand, card, spoken); document.body.append(box);

  let canvas, sea, hands, match, life, lesson, rivals = [], play = createSound(effects, () => volume() * LOUD[record.read().sound]), hero = 0, view = null;
  let warned = null, wasWarm = 0, gather = 0, raf = 0, last = 0, owed = 0, mode = "closed", clock = 0, entering = 1, scale = 1, slowness = 0, frames = 0, told = 0, ended = 0, dash = false, tapped = false, dropped = false, gripped = false, kept = false, ending = { by: -1, how: "" }, guests = [], mine4 = [], daily = null, feats = null, tally = null, small = false;
  const nameOf = slot => slot === hero ? "You" : guests[slot]?.name || "A jelly";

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
    while (feed.children.length > (small ? 2 : 3)) feed.firstChild.remove();
    setTimeout(() => line.remove(), 4200);
  }
  function message(text, seconds = 3) { tell.textContent = text; tell.hidden = !text; told = clock + seconds; }

  // A short word the first times something matters, at the moment it matters.
  function coach(id, text) { if (mode !== "playing" || lesson || match.jellies[hero].out || !record.tip(id)) return; message(text, 4); }
  // Glass can answer a thumb. Small, and only for what happens to you.
  const buzz = (...ms) => { if (hands?.kind === "touch" && volume() > 0 && !motion.matches) try { navigator.vibrate?.(ms); } catch { /* Not every glass can. */ } };
  const near = e => { const j = match.jellies[hero]; return Math.hypot(e.x - j.x, e.y - j.y) < 260; };
  function watch(events) {
    life.saw(events);
    if (mode === "home") return;
    if (mode === "playing") for (const e of events) { const id = learned(e, hero); if (id) record.did(id, ENOUGH); }
    if (tally) for (const e of events) {
      if (e.kind === "catch" && (e.slot === hero || e.from === hero)) tally.rally = Math.max(tally.rally, e.rally);
      if (e.kind === "out" && e.by === hero) tally.put.push(e.slot);
      if (e.kind === "miss" && e.slot === hero && e.why === "early") tally.early = e.time;
      if (e.kind === "hit" && e.slot === hero && !e.graze) { tally.full = e.full; tally.rushed = e.time - tally.early < 1 ? e.time - tally.early : 0; }
    }
    for (const f of feats?.watch(events) || []) { const glow = record.feat(f.id); play("feat"); toast(f.name, glow ? "New glow: " + glow.name : f.how); }
    for (const e of events) {
      const mine = e.slot === hero;
      if (e.kind === "eat" && mine) play("eat");
      else if (e.kind === "grab" && mine) { play("grab"); if (e.on === "pearl") coach("pearl", "Keep holding to drink it. You are slower, and others will come."); }
      else if (e.kind === "grab" && e.target === match.jellies[hero].id) { play("shove", true); coach("held", "You are held. Dash to slip free."); }
      else if (e.kind === "miss" && mine) play("miss", e.why === "early");
      else if (e.kind === "refused" && mine) play("refused");
      else if (e.kind === "ripple" && e.slot === hero) play("ripple");
      else if (e.kind === "pair" && mine) { play("pair"); showHand(); const p = PAIRS[e.pair], first = record.pair(e.pair); message(p.name + ". " + p.does + ".", 3.2); if (first) news("New pair: " + p.name, true); }
      else if (e.kind === "charged" && !lesson) { play("charged"); if (!match.jellies[hero].out) message("The sea is charged. Every hit hurts more.", 3.6); }
      else if (e.kind === "swell" && !lesson) coach("swell", "The song lifts. For a moment everything heats up faster.");
      else if (e.kind === "duel" && !lesson) { play("duel"); const foe = e.slots.find(s => s !== hero); if (e.slots.includes(hero)) message("Two lights left. You and " + nameOf(foe) + ".", 4); }
      else if (e.kind === "release" && mine && e.why === "chose") play("release", e.speed, e.heat, e.how);
      else if (e.kind === "catch" && (mine || e.from === hero)) { play("catch", e.rally, e.sharp, mine); if (mine) buzz(e.sharp ? 22 : 14); }
      else if (e.kind === "daze" && (mine || e.by === hero)) play("shove", mine);
      else if (e.kind === "moon" && mine || e.kind === "clash" && near(e)) play("block");
      else if (e.kind === "burst" && mine) play("burst");
      else if (e.kind === "hit" && e.graze) { if (mine) { play("graze"); coach("burn", "That trail burns. Go round it."); } }
      else if (e.kind === "hit" && mine) { play("take", Math.min(1, e.lost / 45)); buzz(38); if (e.full) coach("full", "Full hands cannot catch. Let go, or dash."); else coach("light", "Light is your life. Eat the small lights to win it back."); }
      else if (e.kind === "hit" && e.by === hero) play("give", Math.min(1, e.lost / 45));
      else if (e.kind === "gift" && mine) { play("gift"); showHand(); const g = GIFTS[e.gift]; if (!events.some(o => o.kind === "pair" && o.slot === hero)) message(g.name + ". " + g.does + "." + (g.cost ? " " + g.cost + "." : ""), 2.6); }
      else if (e.kind === "ember" && mine) { play("gift"); showHand(); message("Your second light is spent.", 3); }
      else if (e.kind === "pearl") { play("pearl"); if (!lesson && !match.jellies[hero].out) message("A pearl. The pale arrow points to it.", 3.4); }
      else if (e.kind === "closing" && !lesson) { play("tide"); if (!match.jellies[hero].out) message(e.stage ? "The dark closes in." : "The dark closes in. Follow the arrows.", 3); }
      else if (e.kind === "out" && !lesson) {
        if (mine) { play("out", true); ended = clock + (motion.matches ? .6 : 1.5); ending = e; hand.replaceChildren(); message(""); }
        else if (e.by === hero) { play("out", false); news("You put out " + nameOf(e.slot), true); showFour(); }
        else { if (mine4.includes(e.slot)) { showFour(); if (!match.jellies[hero].out) news("You outlasted " + nameOf(e.slot), true); } else if (match.alive <= 8) news(e.by >= 0 ? nameOf(e.by) + " put out " + nameOf(e.slot) : nameOf(e.slot) + " went dark"); }
      } else if (e.kind === "win" && !lesson) { if (e.slot === hero) { play("win"); buzz(30, 60, 30, 60, 80); ended = clock + (motion.matches ? 1.4 : 3.2); message("You are the last light.", 6); } else if (mode === "watching") ended = clock + 1.4; }
    }
  }
  function showHand() {
    hand.replaceChildren(...match.jellies[hero].gifts.map(id => { const d = el("div", "ll-gift"); d.innerHTML = icon(id); d.append(el("span", "", GIFTS[id].name)); d.title = GIFTS[id].does + "."; return d; }), ...pairsOf(match.jellies[hero].gifts).map(id => { const d = el("div", "ll-gift pair", PAIRS[id].name); d.title = PAIRS[id].does; return d; }));
  }
  // Four rivals of your own, so there is something to win long before the end.
  function showFour() {
    four.replaceChildren(...mine4.map(slot => { const d = el("span", match.jellies[slot].out ? "gone" : "", nameOf(slot)), dot = el("i"); dot.style.background = css(guestHue(guests[slot])); d.prepend(dot); return d; }));
  }
  function toast(title, detail) {
    const t = el("div", "ll-toast"); t.append(el("b", "", title), el("span", "", detail)); box.append(t); say(title + ". " + detail);
    box.querySelectorAll(".ll-toast").forEach((o, i, all) => { if (o !== t && all.length > 1) o.remove(); }); setTimeout(() => t.remove(), 3600);
  }
  function words() {
    if (lesson) { count.textContent = ""; tideText.textContent = "First swim · " + (Math.min(lesson.step + 1, lesson.steps)) + " of " + lesson.steps; const read = view?.choice && GIFTS[view.choice.gift]; const t = read && lesson.step === lesson.steps - 1 ? read.name + ". " + read.does + "." : lesson.text(hands.kind); if (tell.textContent !== t) tell.textContent = t; tell.hidden = false; return; }
    const { tide } = match, n = match.alive + (match.alive === 1 ? " light left" : " lights left"); if (count.textContent !== n) count.textContent = n;
    const s = Math.ceil(tide.left), t = match.winner || !match.time ? "" : match.alive === 2 && tide.phase !== "close" ? "The last two" : tide.phase === "close" ? "The dark is closing" : tide.phase === "wait" ? "Dark in " + s + " s" : "No safe water";
    if (tideText.textContent !== t) tideText.textContent = t;
    tideText.classList.toggle("now", tide.phase !== "wait");
    // In front of a bloom, what the nearest gift does. Reading it is the choice.
    const pick = mode === "playing" && view?.choice, g = pick && GIFTS[pick.gift];
    if (clock > told && g) {
      const held = match.jellies[hero].gifts, full = held.length >= match.R.slots, t = full ? "Hold to swap " + GIFTS[held[0]].name + " for " + g.name + ". " + g.does + "." : pick.pair ? PAIRS[pick.pair].name + ". " + PAIRS[pick.pair].does + "." : g.name + ". " + g.does + "." + (g.cost ? " " + g.cost + "." : "") + (record.read().matches < 3 ? " Take one and the others close." : "");
      if (tell.textContent !== t) tell.textContent = t; tell.hidden = false; tell.classList.add("offer");
    } else { if (clock > told && !tell.hidden) tell.hidden = true; tell.classList.remove("offer"); }
    if (!lesson && mode === "playing" && clock > told && match.time > 11 && match.time < 20 && !match.jellies[hero].gifts.length) coach("gift", "Green rings hold gifts. The green arrow points to one. Take it.");
    if (match.jellies[hero].dark > .4) coach("dark", "The dark drinks your light. Follow the arrows.");
  }
  function numbers() {
    const list = view.floats; while (floats.children.length < list.length) floats.append(el("span"));
    [...floats.children].forEach((s, i) => { const f = list[i]; s.hidden = !f; if (!f) return; const [x, y] = view.toScreen(f.x, f.y); s.textContent = f.text; if (s.className !== f.look) s.className = f.look; s.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; s.style.opacity = String(Math.min(1, (.9 - f.age) * 3)); });
    const me_ = match.jellies[hero], next = mode === "playing" && !(hands?.kind === "touch" && !hands.stick && !match.time) ? cue(match, me_, record.read().did, WORDS[hands?.kind], lesson?.only) : null;
    const tags = next ? [...view.labels, { x: me_.x, y: me_.y + me_.r + (small ? 104 : 92), text: next.text, hue: next.now ? [.9, 1.9, 1.8] : [.95, .95, .95], look: next.now ? "cue now" : "cue" }] : view.labels; while (names.children.length < tags.length) names.append(el("span"));
    [...names.children].forEach((s, i) => { const f = tags[i]; s.hidden = !f; if (!f) return; const [x, y] = view.toScreen(f.x, f.y); if (s.className !== (f.look || "")) s.className = f.look || ""; if (s.textContent !== f.text) s.textContent = f.text; const c = css(f.hue); if (s.dataset.c !== c) { s.dataset.c = c; s.style.color = c; } s.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-100%)"; });
    // On glass: where the pointing thumb is, and what the other one would do now.
    const glass = hands?.kind === "touch" && mode === "playing"; grip.hidden = !glass; grip.classList.toggle("left", hands?.side === 1); base.hidden = !(glass && hands.stick);
    if (!glass) return;
    const me = match.jellies[hero], hot = !me.line && match.incoming(me, match.R.catch * me.k.catch), aimed = !me.line && !hot && match.target(me), t = me.line && !["pod", "pearl"].includes(me.line.kind) ? warmth(me.wound, match.R, me.k.most) : 0;
    const word = hot ? "Catch" : me.line ? me.line.kind === "coral" ? "Fly" : t || me.line.kind === "stone" ? "Throw" : "Hold" : aimed ? "Grab" : "Hold", look = hot ? "catch" : me.line ? "busy" : aimed ? "ready" : "";
    if (grip.dataset.look !== look) grip.dataset.look = look; if (grip.lastChild.textContent !== word) grip.lastChild.textContent = word;
    grip.style.setProperty("--heat", me.line ? css(HEAT[t]) : ""); grip.classList.toggle("down", hands.thumb);
    if (hands.stick) { const { from, p } = hands.stick, dx = p[0] - from[0], dy = p[1] - from[1], d = Math.hypot(dx, dy) || 1, k = Math.min(1, 58 / d); base.style.transform = "translate(" + from[0] + "px," + from[1] + "px)"; base.firstChild.style.transform = "translate(" + dx * k + "px," + dy * k + "px)"; }
  }

  let waited = null;
  function waiting(me) {
    const k = patience(match, me, record.read().did); if (k === 1) return 1;
    const b = match.incoming(me, .85)?.body; if (b && b !== waited) { waited = b; record.did("wait", WAITS); } return k;
  }
  function advance(input) {
    const inputs = rivals.map(r => r?.think());
    // Behind the title a match plays itself.
    if (mode !== "home") inputs[hero] = match.jellies[hero].out ? null : input;
    life.before();
    const j = match.jellies[hero], t = j.line && (j.line.kind === "coral" || j.line.kind === "stone" || j.line.kind === "jelly") ? warmth(j.wound, match.R, j.k.most) : 0;
    if (t > wasWarm && mode === "playing") play("heat", t); wasWarm = t;
    // You can hear a throw coming before you find it, and from which side.
    const hot = mode === "playing" && !j.out && match.incoming(j, .8); if (hot && hot.body !== warned) play("warn", Math.max(-1, Math.min(1, (hot.body.x - j.x) / 320))); warned = hot ? hot.body : null;
    match.jellies[hero].assist = mode === "home" ? .02 : hands?.assist;
    const events = [...match.step(inputs)];
    watch(events);
    const read = mode === "playing" && !lesson && !j.out && rivals.read?.(events, mine4);
    if (read) { message(nameOf(read.slot) + (read.habit === "long" ? " has read you. You hold long, so it will dash at you." : " has read you. You catch, so it waits until your hands are full."), 4.5); play("warn", 0); }
    if (lesson?.watch(events, STEP)) { play(lesson.done ? "win" : "pearl"); if (lesson.done) lessonDone(); else say(lesson.text(hands.kind)); }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = Math.max(0, Math.min(100, now - last)); last = now; render(ms / 1000); ease(ms);
  }
  function render(dt, still = false) {
    // A result due in a moment waits while the listener is paused.
    if (mode !== "paused") clock += dt;
    entering = Math.min(1, entering + dt / (motion.matches ? .01 : 1.5));
    const live = !still && (mode === "playing" || mode === "watching" || mode === "over" || mode === "home"), me = match.jellies[hero];
    // The song moves the sea. The daily sea is the same for everyone, so there it only shines.
    const song = mode === "playing" && !lesson ? lift() : null; gather = song && song.until < 3 && match.time > 8 ? 1 - song.until / 3 : 0;
    if (song && song.since < .25 && match.time > 8 && !daily) match.swell();
    if (live) {
      const raw = mode === "playing" ? hands.read() : null, k = view ? view.w / box.clientWidth : 1;
      // One press is one dash, on the next step there is, however many that is.
      // After a pause you still hold what you held, until you press again.
      if (kept && (raw?.hold || !me.line)) kept = false; if (kept) raw.hold = true;
      dash ||= !!raw?.burst; tapped ||= !!raw?.tap; dropped ||= !!raw?.cancel; gripped ||= !!raw?.hold;
      if (entering >= .75) owed += dt * life.pace(dt) * (lesson ? lesson.slow : mode === "playing" && !daily ? waiting(me) : 1);
      for (let i = 0; owed >= STEP && i < 7; i++) { owed -= STEP; advance(raw && { x: raw.x * k, y: raw.y * k, sx: raw.sx === undefined ? undefined : raw.sx * k, sy: raw.sy === undefined ? undefined : raw.sy * k, hold: gripped, burst: dash, tap: tapped, cancel: dropped }); dash = tapped = dropped = false; gripped = !!raw?.hold; }
      if (owed > STEP) owed = 0;
    }
    view = life.draw(sea, { dt: live || still ? dt : 0, alpha: owed / STEP, size: size(), pulse: Math.min(1.6, pulse() + gather * gather * .5 + match.swelling * .8), gather, aim: me.aim, target: mode === "playing" && !me.out && !me.line ? match.target(me) : null, entering });
    words(); numbers();
    if (ended && clock > ended) { ended = 0; over(); }
  }
  const place = () => { if (!view) return [innerWidth / 2, innerHeight / 2]; const j = match.jellies[hero]; return view.toScreen(j.x, j.y); };
  const button_ = () => { const b = grip.getBoundingClientRect(), o = box.getBoundingClientRect(); return grip.hidden || !b.width ? null : [b.left - o.left + b.width / 2, b.top - o.top + b.height / 2, b.width * .85]; };

  /* ------------------------------------------------ the cards */
  function show(kind, ...parts) { card.className = "ll-card"; card.replaceChildren(...parts); card.hidden = false; box.dataset.card = kind; card.querySelector("button")?.focus({ preventScroll: true }); }
  function hide() { card.hidden = true; card.replaceChildren(); delete box.dataset.card; canvas.focus({ preventScroll: true }); }
  const row = (...b) => { const r = el("div", "ll-row"); r.append(...b.filter(Boolean)); return r; };
  function sail(m, enter = 0) {
    small = Math.min(innerWidth, innerHeight) < 520;
    match = m; life = createLife(match, hero, { calm: motion.matches, glow: record.glow().hue, guests, rivals: mine4, first: rivals?.first ?? -1, small, tall: innerHeight > innerWidth * 1.2 }); view = null; owed = 0; entering = enter; ended = 0; told = 0; tell.hidden = true; feed.replaceChildren(); showHand(); showFour(); hands.drop(); box.querySelectorAll('.ll-toast').forEach(t => t.remove()); kept = dash = tapped = gripped = false;
  }
  // The song comes first for many. The game can speak softly, or not at all.
  function speaker() {
    const names = Object.keys(LOUD), b = button("Sounds " + record.read().sound, "quiet", () => { const next = names[(names.indexOf(record.read().sound) + 1) % names.length]; record.sound(next); b.textContent = "Sounds " + next; play("catch", 1, false, true); });
    return b;
  }
  function home() {
    mode = "home"; lesson = null; feats = tally = null; guests = []; mine4 = []; hero = 0; const s = (Math.random() * 1e9) | 0, m = createMatch({ seed: s }); rivals = fillRivals(m, { seed: s, level: .7 }); sail(m, .6);
    const title = el("h2", "ll-title", "Last Light"), r = record.read();
    const first = !r.swum, about = el("p", "", "Twenty-four jellies. The dark closes in. Be the last one lit.");
    const small = el("small", "", r.matches ? "Best " + ordinal(r.best) + (r.wins ? " · " + r.wins + (r.wins === 1 ? " win" : " wins") : "") + " · rivals at level " + record.rank() : "You swim against 23 computer rivals. A match takes about two and a half minutes.");
    show("home", title, about, row(button("Play", "primary", () => first ? school() : begin()), first ? button("Leave", "quiet", close) : button("Daily sea", "quiet", () => begin(today()))), ...(first ? [] : [row(button("Feats", "quiet", showFeats), button("How to play", "quiet", () => how(home)), button("Leave", "quiet", close))]), small);
  }
  function school() { lesson = createLesson(); feats = tally = null; guests = []; mine4 = []; rivals = lesson.others; mode = "playing"; sail(lesson.match, .3); box.dataset.lesson = ""; hide(); say(lesson.text(hands.kind)); }
  function lessonDone() {
    record.swum(); mode = "between"; tell.hidden = true;
    show("lesson", el("h2", "", "You have the hands for it."), el("p", "", "Now 23 rivals, and a sea that shrinks. One of them throws first, so be ready to catch. Then take a gift from the green rings ahead of you."), row(button("Start a match", "primary", () => begin()), button("Leave", "quiet", close)));
  }
  function begin(day = null) {
    if (lesson) record.swum();
    lesson = null; delete box.dataset.lesson;
    daily = day; const s = day ? day.seed : seed ?? (Math.random() * 1e9) | 0, level = day ? .5 : record.level(); hero = 0;
    const m = createMatch({ seed: s }); hero = s % m.R.players;
    const was = record.read(), grudge = was.grudge, party = invite(random(s ^ 0x51ed), { players: m.R.players, human: hero, level, spread: .2, grudge: day ? "" : grudge });
    guests = party.guests; mine4 = party.rivals; const old = guests.find(g => g?.name === grudge)?.slot ?? -1;
    rivals = fillRivals(m, { seed: s, human: hero, level, guests });
    feats = createFeats(m, hero, { had: was.feats, rivals: mine4, grudge: old }); tally = { rally: 0, put: [], early: -9, full: false, rushed: 0 };
    mode = "playing"; sail(m, 0); hide(); play("tide"); const land = REEFS.find(r => r.id === m.reef)?.name; message(day ? "The daily sea. The same for everyone until midnight." : old >= 0 ? grudge + " put you out last time. " + grudge + " " + HABIT[guests[old].style] + "." : was.matches ? land + ". " + nameOf(rivals.first) + " throws first." : nameOf(rivals.first) + " throws first. Catch it, or dash.", 4); say("Match started. 24 lights.");
  }
  function over() {
    if (mode === "between" || mode === "home" || lesson) return;
    if (mode === "watching") return again(null);
    const me = match.jellies[hero], result = { place: me.out ? me.place : 1, of: match.R.players, outs: me.outs, seconds: me.out ? me.outAt : match.time, by: me.out && ending.by >= 0 ? nameOf(ending.by) : "", who: me.out && ending.by >= 0 ? nameOf(ending.by) : "", how: me.out ? ending.how : "won", catches: me.catches, rally: tally.rally, put: tally.put.map(nameOf), full: tally.full, rushed: tally.rushed };
    if (daily) return again({ ...record.daily(daily, result), day: daily }, result);
    again(record.add(result), result);
  }
  function again(change, result) {
    if (!change) { mode = "over"; return show("over", el("h2", "", nameOf(match.winner?.slot ?? 0) + " was the last light"), row(button("Play again", "primary", () => begin()), button("Leave", "quiet", close))); }
    mode = "over";
    const won = result.place === 1, head = el("h2", "", won ? "Last light" : ordinal(result.place) + " of " + result.of);
    const why = el("p", "", won ? "You outlasted all " + (result.of - 1) + " of them." : cause(result));
    const beat = mine4.filter(x => { const j = match.jellies[x]; return j.out && j.place > result.place; }).map(nameOf);
    // One reason and one thing to try. A wall of names is not why anyone plays again.
    const v = change.versus, facts = el("small", "ll-facts", [beat.length ? "Outlasted " + (beat.length === 4 ? "all four rivals" : beat.length + " of your 4 rivals") : "", result.outs ? "Put out " + result.outs : "", result.catches ? result.catches + (result.catches === 1 ? " catch" : " catches") : "", change.rally ? "Longest rally yet: " + result.rally : result.rally > 1 ? "Rally of " + result.rally : "", v ? result.by + " " + v[1] + ", you " + v[0] : "", change.best ? "Your best yet" : ""].filter(Boolean).join(" · "));
    const day = change.day, next = el("p", "ll-next", day ? "Daily sea, try " + change.tries + ". Best " + ordinal(change.top.place) + (change.top.outs ? ", " + change.top.outs + " put out" : "") + "." : change.up ? "Rivals are now level " + record.rank() + "." : nextGoal(record.read(), result)), tip = won ? null : el("p", "ll-tip", advice(result));
    const go = button("Play again", "primary", () => begin(day)), send = day && button("Share", "quiet", async () => {
      const text = story(day, result, change); try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); send.textContent = "Copied"; } } catch { /* Changing your mind is fine. */ }
    });
    // A press meant for the sea must not start the next match.
    go.disabled = true; setTimeout(() => { go.disabled = false; if (!card.hidden && box.open) go.focus({ preventScroll: true }); }, 450);
    show("over", ...[head, why, tip, next, row(go, send, ...(won || match.winner ? [] : [button("Watch the end", "quiet", () => { if (match.winner) return again(null); mode = "watching"; hide(); })]), button("Leave", "quiet", close)), facts.textContent ? facts : null].filter(Boolean));
    say(head.textContent + ". " + why.textContent);
  }
  function showFeats() {
    const r = record.read(), open = record.glows(), wear = el("div", "ll-glows"), all = el("ul", "ll-feats"), pairs = el("ul", "ll-feats");
    for (const [id, p] of Object.entries(PAIRS)) { const has = r.pairs.includes(id), li = el("li", has ? "done" : ""); li.append(el("b", "", has ? p.name : p.of.map(g => GIFTS[g].name).join(" and ")), el("span", "", has ? p.of.map(g => GIFTS[g].name).join(" and ") + ". " + p.does + "." : "Not found yet")); pairs.append(li); }
    GLOWS.forEach((g, i) => {
      const has = open.includes(g), b = button("", "ll-glow" + (r.glow === i ? " on" : ""), () => { record.wear(i); wear.querySelectorAll(".on").forEach(o => { o.classList.remove("on"); o.setAttribute("aria-pressed", "false"); }); b.classList.add("on"); b.setAttribute("aria-pressed", "true"); });
      b.style.setProperty("--glow", g.hue ? css(g.hue) : "conic-gradient(#ff8fa8,#ffd27a,#a7f3da,#8fb8ff,#ff8fa8)"); b.disabled = !has; b.setAttribute("aria-pressed", String(r.glow === i)); b.setAttribute("aria-label", g.name + (has ? "" : ", opens at " + g.at + " feats")); b.title = has ? g.name : g.at + " feats"; wear.append(b);
    });
    for (const f of FEATS) { const li = el("li", r.feats.includes(f.id) ? "done" : ""); li.append(el("b", "", f.name), el("span", "", f.how)); all.append(li); }
    show("feats", el("h2", "", r.feats.length + " of " + FEATS.length + " feats"), el("p", "", "Every second feat opens a new glow."), wear, all, el("h3", "", r.pairs.length + " of " + Object.keys(PAIRS).length + " pairs found"), pairs, row(button("Done", "primary", home)));
  }
  function how(back) {
    const list = el("dl", "ll-how"); for (const [name, text] of RULEBOOK(WORDS[hands?.kind] || WORDS.mouse)) list.append(el("dt", "", name), el("dd", "", text));
    show("how", el("h2", "", "How to play"), list, row(button("Done", "primary", back), back === home ? button("Practice", "quiet", school) : null));
  }
  function pause() {
    if (mode !== "playing" && mode !== "watching") return;
    const was = mode; mode = "paused"; hands.drop(); dash = tapped = gripped = false; owed = 0; kept = !!match.jellies[hero].line;
    const resume = () => { mode = was; hide(); last = performance.now(); };
    const menu = () => show("pause", el("h2", "", "Paused"), row(button("Resume", "primary", resume), button("How to play", "quiet", () => how(menu)), speaker(), button("Leave", "quiet", close)));
    menu();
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
      sea = createSea(canvas, Object.values(ICONS)); hands = createHands(canvas, { place, button: button_ });
      box.showModal(); home(); size(); last = performance.now(); raf = requestAnimationFrame(frame);
    },
    close,
    // For checks: play on quickly with a given hand, drawing only the last frame.
    fast(seconds, bot) {
      cancelAnimationFrame(raf); entering = 1; const real = sea; sea = { begin() {}, sprite() {}, ribbon() {}, draw() {}, resize() {}, mark: 0 };
      for (let i = 0; i < seconds / STEP && mode === "playing"; i++) { advance(bot?.think() || null); if (i % 2) render(STEP * 2, true); }
      sea = real; render(STEP, true); last = performance.now(); raf = requestAnimationFrame(frame);
    },
    // Stop the clock, then draw one moment at a time.
    freeze() { cancelAnimationFrame(raf); raf = 0; entering = 1; },
    tick(seconds, bot) { for (let t = 0; t < seconds; t += STEP) { if (mode === "playing") { owed += STEP * life.pace(STEP); if (owed >= STEP) { owed -= STEP; advance(bot?.think() || null); } } render(STEP, true); } },
    get view() { return view; }, get match() { return match; }, get hero() { return hero; }, get lesson() { return lesson; }, begin, school,
  };
  return api;
}
