import { clamp } from "../../kit/run.mjs";

// The end of a race, in order: the winner swims up to the glass, what was
// won grows on the fish, and then come the words and the next rival.
const COME = .3, STAND = .95, GIFT = 1.45;
export function closing(view, calm) {
  const find = q => document.querySelector(q), { body } = document;
  const end = find("#end"), hero = find("#hero"), port = find("#port");
  let stand, winner = 0, guest = null, gift = false, skipped = 0, last = 0, t = 0, told = false, meets = 0;
  const middle = el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; };
  const until = () => gift ? STAND + GIFT : STAND;
  const it = {
    open: false,
    reset() {
      stand = [0, 0, 0, 0, 0, 0]; it.open = false; guest = null; gift = false; skipped = last = t = meets = 0; told = false;
      body.classList.remove("over", "told"); end.className = "";
    },
    begin(s, meet, won) {
      winner = s.winner; guest = meet; gift = won;
      if (guest) view?.meet(guest);
      body.classList.add("over");
    },
    // Whether there was still something to pass.
    pass() { if (!gift || t >= until()) return false; skipped += until() - t; t = until(); return true; },
    // seen: the seconds for which the result has been on the screen.
    frame(seen) {
      const dt = Math.max(0, seen - last); last = seen; t = seen + skipped;
      const giving = gift && t >= STAND && t < until(), settled = t >= until();
      end.className = [t > .5 ? "scored" : "", giving ? "giving" : "", settled ? "settled" : "", it.open ? "aside" : ""].join(" ").trim();
      body.classList.toggle("told", settled);
      // What was won is worn by White, also when a rival has the race.
      const star = it.open || gift && !settled ? 0 : winner;
      stand = stand.map((k, i) => { const to = i === star && t > COME ? 1 : 0; return calm ? to : k + clamp(to - k, -dt * 2.6, dt * 1.7); });
      meets = calm ? +settled : clamp(meets + (settled && !it.open ? dt * 2.4 : it.open ? -dt * 5 : 0), 0, 1);
      const a = middle(hero), b = middle(port), news = giving && !told;
      if (news) told = true;
      return { stand, news, grown: !gift ? 9 : settled ? 9 : calm ? (t >= STAND ? 9 : 0) : clamp((t - STAND) / .8, 0, 1.9),
        hero: { x: a.x, y: a.y, wide: Math.min(a.w * .8, a.h * 1.05, 460) },
        next: { k: guest ? meets : 0, x: b.x, y: b.y, wide: b.w * .92 } };
    },
  };
  it.reset();
  return it;
}
