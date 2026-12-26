import { clamp, STEP } from "../../kit/run.mjs";
import { badge } from "./badge.mjs";
import { shout } from "./letters.mjs";
import { GOAL, HOLD, showing, WRONG } from "./lesson.mjs";
import { shoal } from "./shoal.mjs";

// Draws the lesson on the glass over the sea: the pale fish that shows the
// goal, one line of words, and the answer to each stroke.
const find = q => document.querySelector(q);
export function teller(view, calm) {
  const say = find("#say"), layer = find("#show"), yes = find("#yes"), white = find("#white");
  const [ring, burst, mark, path, went, miss] = ["#ring", "#burst", "#mark", "#path", "#went", "#miss"].map(q => layer.querySelector(q));
  const ghost = layer.querySelector("#ghost");
  ghost.innerHTML = badge({ fin: "#c9f6ff" });
  let words = "", shouted = null;
  const write = (text, tone = "") => {
    // Below the name, as long as that stands in the sea.
    tone += view.named ? " low" : "";
    const now = text + "|" + tone;
    if (now === words) return;
    words = now;
    say.textContent = text; say.className = tone; say.hidden = !text;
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
    line(path, a, b, .13, .93);
    path.style.opacity = .85 * clamp((waiting - .4) * 3, 0, 1);
    circle(ring, b, 43 + (calm ? 0 : 4 * Math.sin(waiting * 4.2)), clamp((waiting - .4) * 3, 0, 1));
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ghost.setAttribute("transform", `translate(${x} ${y}) rotate(${Math.atan2(b.x - a.x, a.y - b.y) * 180 / Math.PI}) scale(.82)`);
    ghost.style.opacity = flight > 0 || calm ? .92 * (1 - eaten) * clamp(t * 6, 0, 1) : 0;
    circle(burst, b, 20 + 66 * Math.sqrt(eaten), flight > 1 && !calm ? 1 - eaten : 0);
    white.classList.toggle("first", flight >= 1 && flight < 2 && !calm);
    off(went, miss);
    write(GOAL, "goal");
  }

  function draw({ s, waiting, verdict, word, pass, mark: at, newcomer }) {
    white.classList.remove("first");
    if (!s.tick && newcomer) return goal(s, waiting);
    const age = verdict ? (s.tick - verdict.tick) * STEP : 9;
    off(ring, burst, mark, path, went, miss, ghost);
    if (age >= HOLD || s.over && verdict?.kind === "wrong") {
      yes.hidden = true; shouted = null;
      write(word, word && pass ? "now" : "");
      if (at) circle(ring, view.screen(at), 40 + (calm ? 0 : 4 * Math.sin(s.tick * .12)), 1);
      return;
    }
    const fade = clamp((HOLD - age) * 4, 0, 1), grow = clamp(age / .5, 0, 1);
    if (verdict.kind === "wrong") {
      yes.hidden = true;
      // Where that stroke went, and next to it the one that was wanted.
      const from = view.screen(verdict.from), gold = view.screen(verdict.gold);
      line(went, from, view.screen(verdict.went)); line(miss, from, gold, 0, calm ? 1 : grow);
      // The lines leave before the words, for the next stroke is on its way.
      const drawn = clamp((.85 - age) * 4, 0, 1);
      went.style.opacity = .8 * drawn; miss.style.opacity = drawn;
      circle(ring, gold, 43, drawn);
      write(WRONG[verdict.why], "wrong");
      return;
    }
    // The first stroke that worked shows what it changed, without a word:
    // beads of gold run from the bite to the score. The second one, made
    // without help, gets the biggest answer of the game.
    const p = view.screen(verdict), size = verdict.first || verdict.big ? 1 : .5;
    if (verdict.first) {
      const box = white.children[Math.max(0, s.score[0] - 1)]?.getBoundingClientRect();
      if (box) {
        const fin = { x: box.left + box.width / 2, y: box.top + box.height / 2 }, run = calm ? 1 : clamp(age / .45, 0, 1);
        line(path, p, fin, calm ? 0 : clamp(age / .45 - .4, 0, 1), run);
        path.style.opacity = fade;
        if (run === 1) circle(mark, fin, calm ? 17 : 14 + 40 * clamp(age - .45, 0, 1), calm ? fade : clamp(1.35 - age, 0, 1));
      }
      white.classList.add("first");
    }
    circle(burst, p, calm ? 60 : 24 + 150 * size * Math.sqrt(grow), calm ? fade : 1 - grow);
    circle(ring, p, calm ? 44 : 16 + 84 * Math.sqrt(grow), 1 - grow);
    if (verdict.big && shouted !== verdict) {
      shouted = verdict;
      yes.innerHTML = shout("YES"); yes.hidden = false;
      if (!calm) yes.animate([{ scale: .3, opacity: 0 }, { scale: 1.16, opacity: 1, offset: .45 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
    }
    yes.style.opacity = fade;
    write(verdict.say, "right");
  }
  return { draw, clear() { yes.hidden = true; shouted = null; white.classList.remove("first"); off(ring, burst, mark, path, went, miss, ghost); write(""); } };
}
