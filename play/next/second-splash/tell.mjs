import { clamp, STEP } from "../../kit/run.mjs";
import { badge } from "./badge.mjs";
import { colours, names } from "./crew.mjs";
import { point, R } from "./water.mjs";
import { GOAL, HOLD, PRAISE, showing, WRONG } from "./lesson.mjs";
import { shoal } from "./shoal.mjs";
import { busy, clear, spot } from "./spot.mjs";

// Draws the lesson on the glass over the sea: the pale fish that shows the
// goal, one line of words, and the answer to each stroke. Praise is small and
// short, for the race goes on under it: the gold that flies to the score says the rest.
const find = q => document.querySelector(q);
// Half the width of a line in the large letters, which stop shrinking on a narrow glass.
const across = (text, w) => text.length * Math.max(10, .024 * w);
export function teller(view, calm) {
  const say = find("#say"), layer = find("#show"), praise = find("#praise"), white = find("#white");
  const [ring, burst, went, miss] = ["#ring", "#burst", "#went", "#miss"].map(q => layer.querySelector(q));
  const ghost = layer.querySelector("#ghost");
  ghost.innerHTML = '<ellipse rx="34" ry="30" fill="url(#halo)"/>' + badge({ fin: "#c9f6ff" });
  let words = "", said = null, place = null;
  // at: where on the glass it belongs. Without one it has its usual place.
  const write = (text, tone = "", at = null) => {
    // Below the name, as long as that stands in the sea.
    tone += at ? " here" : view.named ? " low" : "";
    if (at && text) {
      const w = layer.clientWidth, half = Math.min(w / 2, 24 + across(text, w));
      say.style.transform = `translate(${clamp(at.x, half, w - half)}px,${Math.max(at.y, 74)}px)`;
    } else if (text) say.style.transform = "";
    const now = text + "|" + tone;
    if (now === words) return;
    words = now;
    say.textContent = text; if (tone.startsWith("goal")) say.innerHTML = "<span>Catch</span><span>gold!</span>";
    say.className = tone; say.hidden = !text;
  };
  const line = (it, a, b, from = 0, to = 1) => {
    it.setAttribute("x1", a.x + (b.x - a.x) * from); it.setAttribute("y1", a.y + (b.y - a.y) * from);
    it.setAttribute("x2", a.x + (b.x - a.x) * to); it.setAttribute("y2", a.y + (b.y - a.y) * to);
  };
  const circle = (it, p, r, opacity) => {
    it.setAttribute("cx", p.x); it.setAttribute("cy", p.y); it.setAttribute("r", Math.max(0, r)); it.style.opacity = opacity;
  };
  const off = (...all) => { for (const it of all) it.style.opacity = 0; };

  // The goal, shown before anybody has touched the sea.
  function goal(s, waiting) {
    const { flight } = showing(waiting), a = view.screen(s.players[0]), b = view.screen(shoal(s));
    const t = calm ? .55 : clamp(flight, 0, 1), eaten = calm ? 0 : clamp((flight - 1) / .75, 0, 1);
    circle(ring, b, 43 + (calm ? 0 : 4 * Math.sin(waiting * 4.2)), clamp((waiting - .4) * 3, 0, 1));
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    // It leaves a line behind it, so that one look says where it came from.
    line(went, a, { x, y });
    went.style.opacity = flight > 0 && !calm ? .9 * (1 - eaten) : 0;
    ghost.setAttribute("transform", `translate(${x} ${y}) rotate(${Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI}) scale(1.05)`);
    ghost.style.opacity = flight > 0 || calm ? .92 * (1 - eaten) * clamp(t * 6, 0, 1) : 0;
    circle(burst, b, 20 + 66 * Math.sqrt(eaten), flight > 1 && !calm ? 1 - eaten : 0);
    off(miss);
    // The two words stand on either side of the gold they are about, where
    // neither the hand nor the fish goes.
    write(GOAL, "goal", b);
  }

  // Below the score, or beside the fish: the first place that is free. It
  // stays there, and goes at once when the race comes to it.
  function cheer(s, verdict, age, finger, land) {
    const w = layer.clientWidth, h = layer.clientHeight, all = busy(s, view.screen, finger, w, h, land);
    const text = verdict.kind === "theirs" ? names[verdict.who] + "!" : verdict.say || (verdict.big ? "Yes!" : ""), wide = 6 + text.length * 5.8, tall = 15;
    if (said !== verdict) {
      said = verdict;
      const me = view.screen(s.players[0]), off = wide + .12 * w;
      const low = white.getBoundingClientRect();
      place = text ? spot([{ x: w / 2, y: low.top + low.height + 45 }, { x: me.x, y: me.y + 74 }, { x: me.x, y: me.y - 74 }, { x: me.x + off, y: me.y }, { x: me.x - off, y: me.y }], wide, tall, all, w, h) : null;
      praise.textContent = text; praise.style.color = verdict.kind === "theirs" ? colours[verdict.who] : "";
    }
    if (place && !clear(place, wide, tall, all)) place = null;
    praise.hidden = !place;
    if (!place) return;
    praise.style.transform = `translate(${place.x}px,${place.y}px)`;
    praise.style.opacity = clamp((PRAISE - age) * 6, 0, 1);
  }

  // What to do with the gold that somebody has now: a ring where to go, and the words beside it, clear of the fish.
  function errand(s, { did, who }, finger, land) {
    const w = layer.clientWidth, h = layer.clientHeight, home = did === "home", text = home ? "Carry it home!" : `Ram ${names[who]}!`;
    const at = view.screen(home ? point(s.home.at[0], R) : s.players[who]), wide = 20 + across(text, w), up = at.y < h / 2 ? 1 : -1;
    circle(ring, at, (home ? 52 : 38) + (calm ? 0 : 5 * Math.sin(s.tick * .12)), 1);
    const all = [...busy(s, view.screen, finger, w, h, land), ...(home ? [] : [{ ...at, r: 34 }])];
    write(text, "now", spot([{ x: at.x, y: at.y + up * 92 }, { x: w / 2, y: .4 * h }, { x: w / 2, y: .6 * h }, { x: at.x, y: at.y + up * 150 }], wide, 24, all, w, h) ?? { x: w / 2, y: (at.y < h / 2 ? .62 : .38) * h });
  }

  function draw({ s, waiting, verdict, word, pass, mark: at, newcomer, finger, land, task }) {
    if (!s.tick && newcomer) return goal(s, waiting);
    const age = verdict ? (s.tick - verdict.tick) * STEP : 9, wrong = verdict?.kind === "wrong";
    off(ring, burst, went, miss, ghost);
    if (wrong || age >= PRAISE || s.over) { praise.hidden = true; said = null; }
    else cheer(s, verdict, age, finger, land);
    // Over the finger, and never under the thumb.
    const command = word && (() => {
      // Without a finger the hand shows it at the fish, and the words keep off.
      const h = layer.clientHeight, low = view.screen(s.players[0]).y < h / 2;
      if (finger) {
        const w = layer.clientWidth, all = busy(s, view.screen, finger, w, h, land), over = { x: finger.x, y: finger.y - 78 };
        write(word, pass ? "now" : "", spot([over, { x: w / 2, y: .4 * h }, { x: w / 2, y: .62 * h }], 74, 24, all, w, h) ?? over);
      } else write(word, pass ? "now" : "", { x: layer.clientWidth / 2, y: h * (low ? .7 : .3) });
    });
    if (!wrong || age >= HOLD || s.over) {
      if (task && !(finger && pass)) return errand(s, task, finger, land);
      if (command) command(); else write("");
      if (at) circle(ring, view.screen(at), 40 + (calm ? 0 : 4 * Math.sin(s.tick * .12)), 1);
      return;
    }
    // Where that stroke went, and next to it the one that was wanted.
    const from = view.screen(verdict.from), gold = view.screen(verdict.gold);
    line(went, from, view.screen(verdict.went)); line(miss, from, gold, 0, calm ? 1 : clamp(age / .5, 0, 1));
    // The lines leave before the words, for the next stroke is on its way.
    const drawn = clamp((.85 - age) * 4, 0, 1);
    went.style.opacity = .8 * drawn; miss.style.opacity = drawn;
    circle(ring, gold, 43, drawn);
    write(WRONG[verdict.why], "wrong");
  }
  return { draw, clear() { praise.hidden = true; said = null; off(ring, burst, went, miss, ghost); write(""); } };
}
