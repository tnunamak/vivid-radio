import { figure } from "./letters.mjs";
import { schools, WIN } from "./shoal.mjs";
import { clear } from "./spot.mjs";

// The score as it is read from the corner of the eye: White's number against
// the number of the rival who leads. Whoever only draws level does not take
// that place, so it does not jump to and fro.
export const leader = (score, now = 1) => score.reduce((best, n, who) => who && n > score[best] ? who : best, now < score.length ? now : 1);
// Another rival has a small number of his own only once he comes close to winning.
export const CLOSE = 3;

// outputs: the place of everybody.
export function figures(outputs, calm) {
  const all = outputs.map(out => { const b = document.createElement("b"); out.replaceChildren(b); return b; });
  let lead = 1, shown = [], boxes = null, up = [];
  // Measured again only after something in the score has changed, or the glass was turned.
  addEventListener("resize", () => { boxes = null; });
  const places = () => boxes ??= outputs.filter((o, who) => !o.hidden && up[who]).map(o => o.getBoundingClientRect());
  return {
    // Everybody who is not in this race has left the row.
    reset() { boxes = null; },
    // Where the score ends, from the top of the glass.
    get low() { return Math.max(0, ...places().map(b => b.top + b.height)); },
    // Gold can lie at the top of the ring. Then the numbers let it through.
    over(s, screen, w, h) {
      const r = .085 * Math.min(w, .58 * h), food = s.over ? [] : schools(s).map(g => ({ ...screen(g), r }));
      return places().some(b => !clear({ x: b.left + b.width / 2, y: b.top + b.height / 2 }, b.width / 2, b.height / 2, food));
    },
    // The number that a catch changes, when `caught` is the score with it. Who
    // takes the lead changes the big one. Small catches of the others have none.
    target(who, caught) {
      const place = who && caught[who] > caught[lead] ? lead : who;
      return !who || place === lead || caught[who] >= CLOSE ? all[place]?.getBoundingClientRect() ?? null : null;
    },
    // due: how many pieces of somebody are still on their way. The number waits for them.
    show(caught, due) {
      const score = caught.map((n, who) => n - due(who));
      if (!score.some(n => n)) lead = 1;
      lead = leader(score, lead);
      outputs.forEach((out, who) => {
        const seen = !who || who === lead || score[who] >= CLOSE;
        if (out.classList.contains("lead") !== (who === lead) || up[who] !== seen) boxes = null;
        up[who] = seen;
        out.classList.toggle("lead", who === lead);
        out.classList.toggle("none", !seen);
        out.classList.toggle("near", score[who] === WIN - 1);
        if (shown[who] === score[who]) return;
        if (who in score) all[who].innerHTML = figure(score[who], !who);
        if (score[who] > shown[who] && !calm) all[who].animate?.([{ scale: 1 }, { scale: 1.5, offset: .3 }, { scale: 1 }], { duration: 380, easing: "ease-out" });
      });
      shown = score.slice();
    },
  };
}
