import { ended, RIVALS, tide } from "./career.mjs";
import { colours } from "./crew.mjs";
import { fish } from "./badge.mjs";
import { meals, WIN } from "./shoal.mjs";
import { COATS, dress, rival, wake } from "./looks.mjs";

// How many marks are still in the mouth of a fish: two for a catch that counts twice, if both still count.
export const carried = (s, who) => Math.min(WIN - s.score[who], meals(s).reduce((n, m) => n + (m.who !== who ? 0 : m.second ? 2 : 1), 0));

// The last race of the last tide has been won.
export const ENDED = "Both tides are yours";

// What stands between two races.
export function season(c, field) {
  const row = RIVALS.map((name, i) => {
    const state = i < c.beaten || ended(c) ? "won" : i === c.beaten ? "next" : "far";
    return `<i class="${state}" style="--dye:${colours[i + 1]}">${fish(rival(i + 1))}</i>`;
  }).join("");
  if (ended(c)) return `<p class="row" aria-hidden="true">${row}</p><p class="against">${ENDED}</p>`;
  const name = RIVALS[c.beaten];
  return `<p class="tide">${tide(c)}</p><p class="row" aria-hidden="true">${row}</p>
    <p class="against">${c.beaten + 1 <= field ? "Beat" : "Win to meet"} <b style="color:${colours[c.beaten + 1]}">${name}</b></p>`;
}

// Everything that can be won now, behind the badge with the fins.
export const feats = open => `<ul>${open.map(f => `<li>${f.name}</li>`).join("")}</ul>`;
// After a race only one of them: just won, or the closest.
export const feat = f => !f ? "" : `<span class="pips">${Array.from({ length: f.need }, (_, i) => `<i class="${i < f.have ? "full" : ""}"></i>`).join("")}</span>${f.name}`;
export const next = (c, field) => `<p>${c.beaten + 1 <= field ? "Beat" : "Win to meet"}</p><b style="color:${colours[c.beaten + 1]}">${RIVALS[c.beaten]}</b>`;
// After the last tide the night stays open: against whoever was the hardest this time.
export const again = (r, who) => `<p>${r.won ? "Race" : "Beat"}</p><b style="color:${colours[who]}">${RIVALS[who - 1]}</b>`;
export const gifts = (looks, look) => looks.map(k => k === "coat" ? COATS[look.coat].name : looks.length > 1 ? "a new wake" : "New wake").join(" and ") + "!";

// The way to today's water, and from there back to the season. The sun is
// still coming up until today's race has been swum.
export const door = (there, swum) => `<svg viewBox="0 0 48 48" aria-hidden="true">${there
  ? '<path d="M29 13 17 24l12 11"/>'
  : (swum ? '<circle cx="24" cy="18" r="8"/>' : '<path class="rising" d="M14.5 26a9.5 9.5 0 0 1 19 0z"/><path d="M24 7.5v4M9.5 13.5l3.2 2.9M38.5 13.5l-3.2 2.9"/>')
    + '<path d="M5 34q4.8-4.5 9.5 0t9.5 0 9.5 0 9.5 0"/>'}</svg><b>${there ? "Season" : "Today"}</b>`;
// Whoever waits in the deep looks out of the sign.
export const follow = () => '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="neck" d="M24 26q-1 7-6 9t-5 9"/><path class="head" d="M24 5c6 0 9 6 8 12-1 5-5 9-8 10-3-1-7-5-8-10-1-6 2-12 8-12z"/><path class="eyes" d="m18.6 17 3 3.4M29.4 17l-3 3.4"/></svg><b>Follow</b>';
// What there is to beat: a time, or before the first win the gold he got.
const mark = best => best?.won ? ["Beat", best.time] : best?.score ? ["Your best", best.score + " of 5"] : null;
export const banner = best => `<p class="tide">Today's water</p><p class="against">${mark(best) ? `${mark(best)[0]} <b>${mark(best)[1]}</b>` : "The same for everybody"}</p>`;
export const target = best => { const [word, what] = mark(best) ?? ["First to five", "Today"]; return `<p>${word}</p><b>${what}</b>`; };

// One button turns through everything that has been won.
export const button = ({ look }) => `<span style="--wake:${wake(look.wake)}">${fish(dress(look.coat))}</span>`;
