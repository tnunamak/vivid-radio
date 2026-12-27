import { clamp, STEP } from "../../kit/run.mjs";
import { badge } from "./badge.mjs";
import { colours, names } from "./crew.mjs";
import { shout } from "./letters.mjs";
import { GOAL, HOLD, showing, WRONG } from "./lesson.mjs";
import { shoal } from "./shoal.mjs";

// Draws the lesson on the glass over the sea: the pale fish that shows the
// goal, one line of words, and the answer to each stroke.
const find = q => document.querySelector(q);
export function teller(view, calm) {
  const say = find("#say"), layer = find("#show"), yes = find("#yes"), white = find("#white"), field = find("#field");
  const [ring, burst, mark, path, went, miss] = ["#ring", "#burst", "#mark", "#path", "#went", "#miss"].map(q => layer.querySelector(q));
  const ghost = layer.querySelector("#ghost");
  ghost.innerHTML = badge({ fin: "#c9f6ff" });
  let words = "", shouted = null;
  // at: where on the glass it belongs. Without one it has its usual place.
  const write = (text, tone = "", at = null) => {
    // Below the name, as long as that stands in the sea.
    tone += at ? " here" : view.named ? " low" : "";
    if (at && text) {
      const w = layer.clientWidth, half = Math.min(w / 2, 24 + text.length * w * .024);
      say.style.left = clamp(at.x, half, w - half) + "px"; say.style.top = Math.max(at.y, 74) + "px";
    } else if (text) say.style.left = say.style.top = "";
    const now = text + "|" + tone;
    if (now === words) return;
    words = now;
    say.textContent = text; if (tone.startsWith("goal")) say.innerHTML = "<span>Eat the</span><span>gold!</span>";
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
    off(path, miss);
    // The two words stand on either side of the gold they are about, where
    // neither the hand nor the fish goes.
    write(GOAL, "goal", b);
  }

  // Beads of the dye from a bite to the score it counts for.
  function beads(from, fin, dye, age, fade) {
    if (!fin) return;
    const box = fin.getBoundingClientRect(), to = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const run = calm ? 1 : clamp(age / .45, 0, 1);
    path.style.stroke = mark.style.stroke = dye;
    line(path, from, to, calm ? 0 : clamp(age / .45 - .4, 0, 1), run);
    path.style.opacity = fade;
    if (run === 1) circle(mark, to, calm ? 17 : 14 + 40 * clamp(age - .45, 0, 1), calm ? fade : clamp(1.35 - age, 0, 1));
  }

  // The first point of a rival goes the same way, to the other side.
  function point(s, { who, ...at }, age, fade, grow, busy) {
    const p = view.screen(at), dye = colours[who], fins = field.children[who - 1]?.children;
    yes.hidden = true;
    beads(p, fins?.[Math.max(0, s.score[who] - 1)], dye, age, fade);
    burst.style.stroke = dye;
    circle(burst, p, calm ? 50 : 24 + 60 * Math.sqrt(grow), calm ? fade : 1 - grow);
    // A command under the finger goes before the name.
    if (busy) busy(); else write(names[who] + "!", "theirs", { x: p.x, y: p.y + (p.y < layer.clientHeight / 2 ? 74 : -74) });
  }

  function draw({ s, waiting, verdict, word, pass, mark: at, newcomer, finger }) {
    white.classList.remove("first");
    if (!s.tick && newcomer) return goal(s, waiting);
    const age = verdict ? (s.tick - verdict.tick) * STEP : 9;
    off(ring, burst, mark, path, went, miss, ghost);
    burst.style.stroke = "";
    // Over the finger, and never under the thumb.
    const command = word && (() => {
      // Without a finger the hand shows it at the fish, and the words keep off.
      const h = layer.clientHeight, low = view.screen(s.players[0]).y < h / 2;
      write(word, pass ? "now" : "", finger ? { x: finger.x, y: finger.y - 78 } : { x: layer.clientWidth / 2, y: h * (low ? .7 : .3) });
    });
    if (age >= HOLD || s.over && verdict?.kind === "wrong") {
      yes.hidden = true; shouted = null;
      if (command) command(); else write("");
      if (at) circle(ring, view.screen(at), 40 + (calm ? 0 : 4 * Math.sin(s.tick * .12)), 1);
      return;
    }
    const fade = clamp((HOLD - age) * 4, 0, 1), grow = clamp(age / .5, 0, 1);
    if (verdict.kind === "theirs") return point(s, verdict, age, fade, grow, command);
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
      beads(p, white.children[Math.max(0, s.score[0] - 1)], colours[0], age, fade);
      white.classList.add("first");
    }
    // The praise stands beside the bite, at the end of the line that led there.
    const beside = { x: p.x, y: p.y + (p.y < layer.clientHeight / 2 ? 1 : -1) * 92 };
    if (verdict.from && size === 1) { line(miss, view.screen(verdict.from), p); miss.style.opacity = fade; }
    circle(burst, p, calm ? 60 : 24 + 150 * size * Math.sqrt(grow), calm ? fade : 1 - grow);
    circle(ring, p, 40, fade);
    if (verdict.big && shouted !== verdict) {
      shouted = verdict;
      yes.innerHTML = shout("YES"); yes.hidden = false;
      const half = .24 * layer.clientWidth;
      yes.style.left = clamp(beside.x, half, layer.clientWidth - half) + "px"; yes.style.top = beside.y + "px";
      if (!calm) yes.animate([{ scale: .3, opacity: 0 }, { scale: 1.16, opacity: 1, offset: .45 }, { scale: 1 }], { duration: 300, easing: "ease-out" });
    }
    yes.style.opacity = fade;
    write(verdict.say, "right", verdict.big && { x: beside.x, y: beside.y + (beside.y > p.y ? 62 : -62) });
  }
  return { draw, clear() { yes.hidden = true; shouted = null; white.classList.remove("first"); off(ring, burst, mark, path, went, miss, ghost); write(""); } };
}
