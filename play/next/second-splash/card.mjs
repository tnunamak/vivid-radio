import { RIVALS, tide } from "./career.mjs";
import { colours } from "./crew.mjs";
import { fish } from "./badge.mjs";
import { dress, rival, wake } from "./looks.mjs";
import { R } from "./water.mjs";

// What stands between two races: the season, the three open feats and a
// print of the race that has just been swum.
const next = c => c.beaten + 1;
export function season(c, field, fresh = null) {
  const row = RIVALS.map((name, i) => {
    const state = i < c.beaten ? "won" : i === c.beaten ? "next" : "far";
    return `<i class="${state}${fresh === i ? " new" : ""}" style="--dye:${colours[i + 1]}">${fish(rival(i + 1))}</i>`;
  }).join("");
  const name = RIVALS[c.beaten];
  return `<p class="tide">${tide(c)}</p><p class="row" aria-hidden="true">${row}</p>
    <p class="against">${next(c) <= field ? "Beat" : "Win to meet"} <b style="color:${colours[next(c)]}">${name}</b></p>`;
}

export const feats = (open, news) => open.map(f => `<li class="${news.feats.includes(f.id) ? "done" : ""}">${f.name}</li>`).join("")
  + news.looks.map(k => `<li class="gift">New ${k === "coat" ? "fins" : "wake"}</li>`).join("");

// The lagoon from above with each leap that ate, the longest one in gold.
export function print(flights, look = {}) {
  if (!flights.length) return "";
  const best = flights.reduce((a, b) => b.far > a.far ? b : a), n = v => v.toFixed(1);
  const line = f => `<path class="${f === best ? "best" : ""}" pathLength="1" d="M${n(f.x0)} ${n(f.y0)}L${n(f.x1)} ${n(f.y1)}"/>`;
  const a = Math.atan2(best.x1 - best.x0, best.y0 - best.y1) * 180 / Math.PI;
  return `<svg viewBox="${-R - 6} ${-R - 6} ${2 * R + 12} ${2 * R + 12}" aria-hidden="true"><circle r="${R}"/>
    ${flights.filter(f => f !== best).map(line).join("")}${line(best)}${flights.map(f => `<circle class="gold" cx="${n(f.x1)}" cy="${n(f.y1)}" r="2.2"/>`).join("")}
    <g transform="translate(${n(best.x0 + (best.x1 - best.x0) * .55)} ${n(best.y0 + (best.y1 - best.y0) * .55)}) rotate(${n(a)}) scale(.16)">${fish(dress(look.coat ?? 0)).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g></svg>`;
}

// One button turns through everything that has been won.
export const button = ({ look }) => `<span style="--wake:${wake(look.wake)}">${fish(dress(look.coat))}</span>`;
