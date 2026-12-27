import { RIVALS, tide } from "./career.mjs";
import { colours } from "./crew.mjs";
import { fish } from "./badge.mjs";
import { COATS, dress, rival, wake } from "./looks.mjs";

// What stands between two races.
export function season(c, field) {
  const row = RIVALS.map((name, i) => {
    const state = i < c.beaten ? "won" : i === c.beaten ? "next" : "far";
    return `<i class="${state}" style="--dye:${colours[i + 1]}">${fish(rival(i + 1))}</i>`;
  }).join("");
  const name = RIVALS[c.beaten];
  return `<p class="tide">${tide(c)}</p><p class="row" aria-hidden="true">${row}</p>
    <p class="against">${c.beaten + 1 <= field ? "Beat" : "Win to meet"} <b style="color:${colours[c.beaten + 1]}">${name}</b></p>`;
}

// Everything that can be won now, behind the badge with the fins.
export const feats = open => `<ul>${open.map(f => `<li>${f.name}</li>`).join("")}</ul>`;
// After a race only one of them: just won, or the closest.
export const feat = f => !f ? "" : `<span class="pips">${Array.from({ length: f.need }, (_, i) => `<i class="${i < f.have ? "full" : ""}"></i>`).join("")}</span>${f.name}`;
export const next = (c, field) => `<p>${c.beaten + 1 <= field ? "Beat" : "Win to meet"}</p><b style="color:${colours[c.beaten + 1]}">${RIVALS[c.beaten]}</b>`;
export const gifts = (looks, look) => looks.map(k => k === "coat" ? COATS[look.coat].name : looks.length > 1 ? "a new wake" : "New wake").join(" and ") + "!";

// The way to today's water, and from there back to the season.
export const door = (there, won) => `<svg viewBox="0 0 48 48" aria-hidden="true">${there
  ? '<path d="M29 13 17 24l12 11"/>'
  : `<circle cx="24" cy="21" r="7.5"${won ? ' class="won"' : ""}/><path d="M24 6v4M9.5 12l3 3M38.5 12l-3 3M5 32q4.8-4.5 9.5 0t9.5 0 9.5 0 9.5 0"/>`}</svg><b>${there ? "Season" : "Today"}</b>`;
export const banner = best => `<p class="tide">Today's water</p><p class="against">${best?.won ? `Beat <b>${best.time}</b>` : "The same for everybody"}</p>`;
export const target = best => `<p>${best?.won ? "Beat" : "First to five"}</p><b>${best?.won ? best.time : "Today"}</b>`;

// One button turns through everything that has been won.
export const button = ({ look }) => `<span style="--wake:${wake(look.wake)}">${fish(dress(look.coat))}</span>`;
