// What turns a toy into a run: a goal for each stage, a choice between stages that changes
// how the next one is played, and a harder journey waiting for whoever finishes this one.
// The match itself holds the question, so a recording, an agent and a phone all answer it
// the same way: with a finger on a card.
import { H, W, clamp } from "./run.mjs";
import { box, ring, text, wrap } from "./ink.mjs";

const PAUSE = .35; // A thumb still busy with the stage must not choose by accident.

// Different cards, dealt fairly. `weight` makes some rarer. What was refused last time is
// not dealt again at once, so a new offer is news.
export function deal(s, pool, n = 3, weight = () => 1) {
  const last = s.dealt ?? [], fresh = pool.filter(q => !last.includes(q.id)), left = fresh.length >= n ? fresh : pool.slice(), hand = [];
  while (hand.length < n && left.length) {
    let at = s.r() * left.reduce((sum, q) => sum + weight(q), 0), i = 0;
    while (i < left.length - 1 && (at -= weight(left[i])) > 0) i++;
    hand.push(left.splice(i, 1)[0]);
  }
  s.dealt = hand.map(q => q.id);
  return hand;
}

// Stops the match and asks. cards: [{ id, name, line, tint?, tag? }], two to four of them.
// extra: up to two small answers under the cards, such as skipping. The game hears the answer
// in chosen(s, id, ask) and draws each card's picture in card(g, card, x, y, r, s).
// `see: true` leaves the top half of the board in view, for a choice that depends on it.
export function offer(s, { title, line = "", cards, extra = [], see = false, ...more }) {
  s.ask = { ...more, title, line, see, cards: cards.map(({ id, name, line, tint = "#8fb7ff", tag = "" }) => ({ id, name, line, tint, tag })), extra: extra.map(({ id, name, line = "" }) => ({ id, name, line })), at: s.real, on: -1 };
  s.emit("offer");
}
// Where each answer is. The cards come first, then the small ones.
export function places(s) {
  const { cards, extra, see } = s.ask, top = see ? 356 : 214, foot = s.H - 24 - (extra.length ? 62 : 0), gap = 10, h = Math.min(142, (foot - top - gap * (cards.length - 1)) / cards.length);
  return [...cards.map((_, i) => ({ x: 18, y: top + i * (h + gap), w: W - 36, h })), ...extra.map((_, i) => ({ x: 18 + i * ((W - 26) / extra.length), y: foot + 8, w: (W - 26) / extra.length - 10, h: 50 }))];
}
export function answer(game, s, input) {
  if (s.real - s.ask.at < PAUSE) return;
  const at = places(s).findIndex(q => input.x >= q.x && input.x <= q.x + q.w && input.y >= q.y && input.y <= q.y + q.h);
  if (input.pressed) s.ask.on = at;
  else if (input.down && at !== s.ask.on) s.ask.on = -1; // Sliding off a card lets it go.
  if (!input.released) return;
  const pick = s.ask.on, ask = s.ask; ask.on = -1; if (pick < 0 || pick !== at) return;
  const it = [...ask.cards, ...ask.extra][pick]; s.ask = null; s.emit("chosen", { id: it.id, x: input.x, y: input.y });
  game.chosen(s, it.id, ask);
}
// A simulated player's finger going to the answer it wants.
export function reach(s, index) {
  const q = places(s)[index], wait = s.real - s.ask.at; if (!q || wait < PAUSE + .1) return { down: false };
  return { down: wait < PAUSE + .2, x: q.x + q.w / 2, y: q.y + q.h / 2 };
}

export function drawAsk(g, s, game) {
  const { ask } = s, age = s.real - ask.at, all = [...ask.cards, ...ask.extra], top = ask.see ? 296 : 92;
  g.globalAlpha = clamp(age * 5, 0, 1) * (ask.see ? .93 : .86); g.fillStyle = "#070914"; g.fillRect(-260, ask.see ? top - 8 : -260, W + 520, Math.max(H, s.H) + 520); g.globalAlpha = 1;
  text(g, ask.title, W / 2, top + (ask.line ? 16 : 28), ask.see ? 24 : 32, "#fff");
  if (ask.line) wrap(g, ask.line, W / 2, top + (ask.see ? 40 : 52), 350, 15.5, "#c6cdea", "center", 2);
  places(s).forEach((q, i) => {
    const it = all[i], small = i >= ask.cards.length, on = ask.on === i, rise = clamp((age - i * .05) * 5, 0, 1), y = q.y + (1 - rise) * 26, r = Math.min(40, q.h * .33);
    g.globalAlpha = rise; box(g, q.x, y, q.w, q.h, small ? 16 : 22, on ? "#33406e" : small ? "#161b33" : "#1c2342");
    if (small) { text(g, it.name, q.x + q.w / 2, y + (it.line ? 18 : 25), 16, "#fff"); if (it.line) text(g, it.line, q.x + q.w / 2, y + 36, 13, "#aeb8dd", "center", 650); return; }
    ring(g, q.x + 54, y + q.h / 2, r + 5, it.tint + "80", 2);
    g.save(); game.card?.(g, it, q.x + 54, y + q.h / 2, r, s); g.restore(); g.globalAlpha = rise;
    text(g, it.name, q.x + 108, y + q.h * .5 - 27, 20, it.tint, "left", 900); if (it.tag) text(g, it.tag, q.x + q.w - 16, y + q.h * .5 - 27, 13, "#ffe27a", "right");
    wrap(g, it.line, q.x + 108, y + q.h * .5 - 3, q.w - 122, 15, "#eef1ff", "left", 3);
  });
  g.globalAlpha = 1;
}
