import { figure } from "./letters.mjs";
import { schools, WIN } from "./shoal.mjs";
import { clear } from "./spot.mjs";

// The score as it is read from the corner of the eye: White's number against
// the number of the rival who leads. Whoever only draws level does not take
// that place, so it does not jump to and fro.
export const leader = (score, now = 1) => score.reduce((best, n, who) => who && n > score[best] ? who : best, now < score.length ? now : 1);

// outputs: the group of everybody: the five marks of the race, then the number.
export function figures(outputs, calm) {
  const all = outputs.map(() => document.createElement("b"));
  let lead = 1, shown = [], boxes = null;
  // Measured again only after something in the score has changed.
  const places = () => boxes ??= outputs.filter(o => !o.hidden && !(o.classList.contains("none") && !o.classList.contains("lead"))).map(o => o.getBoundingClientRect());
  return {
    fill(who, marks) {
      outputs[who].replaceChildren(...marks, all[who]);
      // The bar of a rival who has nothing yet says nothing.
      outputs[who].classList.toggle("none", !marks.some(m => m.className));
      boxes = null;
    },
    // Where the score ends, from the top of the glass.
    get low() { return Math.max(0, ...places().map(b => b.top + b.height)); },
    // Gold can lie at the top of the ring. Then the numbers let it through.
    over(s, screen, w, h) {
      const r = .085 * Math.min(w, .58 * h), food = s.over ? [] : schools(s).map(g => ({ ...screen(g), r }));
      return places().some(b => !clear({ x: b.left + b.width / 2, y: b.top + b.height / 2 }, b.width / 2, b.height / 2, food));
    },
    // due: how many pieces of somebody are still on their way. The number waits for them.
    show(caught, due) {
      const score = caught.map((n, who) => n - due(who));
      if (!score.some(n => n)) lead = 1;
      lead = leader(score, lead);
      outputs.forEach((out, who) => {
        if (out.classList.contains("lead") !== (who === lead)) boxes = null;
        out.classList.toggle("lead", who === lead);
        out.classList.toggle("near", score[who] === WIN - 1);
        if (shown[who] === score[who]) return;
        if (who in score) all[who].innerHTML = figure(score[who], !who);
        if (score[who] > shown[who] && !calm) all[who].animate?.([{ scale: 1 }, { scale: 1.5, offset: .3 }, { scale: 1 }], { duration: 380, easing: "ease-out" });
      });
      shown = score.slice();
    },
  };
}
