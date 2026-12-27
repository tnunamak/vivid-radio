import { clamp } from "../../kit/run.mjs";

// The end of a race, in order: the winner swims up to the glass, what was
// won grows on the fish, and then come the words and the next rival.
const COME = .3, STAND = .95, GIFT = 1.45;
// Where the winner stands, and how much smaller, while somebody comes up beside.
const ASIDE = { x: .24, y: .38, k: .5 };
// Where the nose of somebody who comes by waits in the free place of the card, and how large a metre of it is.
export const nose = a => ({ x: a.x - .04 * a.w, y: a.y + .04 * a.h, metre: Math.min(a.h / 2.1, a.w / 2.9, 210) });
// Its head, which can be touched.
export const head = ({ x, y, metre }) => ({ left: x - 1.15 * metre, top: y - 1.3 * metre, width: 1.75 * metre, height: 1.75 * metre });

export function closing(view, calm) {
  const find = q => document.querySelector(q), { body } = document;
  const end = find("#end"), hero = find("#hero"), port = find("#port");
  let places = null, phase = "", stand, winner = 0, guest = null, gift = false, skipped = 0, last = 0, t = 0, told = false, meets = 0;
  // Where something lies when it has come to rest, however it moves there.
  const middle = el => { let x = el.offsetWidth / 2, y = el.offsetHeight / 2; for (let q = el; q && q !== end; q = q.offsetParent) { x += q.offsetLeft; y += q.offsetTop; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
  // Asking the page where things lie is slow, so once for each step will do.
  addEventListener("resize", () => { places = null; });
  const until = () => gift ? STAND + GIFT : STAND;
  const it = {
    open: false,
    reset() {
      stand = [0, 0, 0, 0, 0, 0]; it.open = false; guest = null; gift = false; skipped = last = t = meets = 0; told = false;
      body.classList.remove("over", "told"); end.className = phase = ""; places = null;
    },
    begin(s, meet, won) {
      winner = s.winner; guest = meet; gift = won;
      if (guest) view?.meet(guest);
      body.classList.add("over"); places = null;
    },
    // Whether there was still something to pass.
    pass() { if (!gift || t >= until()) return false; skipped += until() - t; t = until(); return true; },
    // seen: the seconds for which the result has been on the screen. room: how
    // far the winner has made room for somebody who comes by, from 0 to 1.
    frame(seen, room = 0) {
      const dt = Math.max(0, seen - last); last = seen; t = seen + skipped;
      const giving = gift && t >= STAND && t < until(), settled = t >= until();
      const now = [t > .5 && "scored", giving && "giving", settled && "settled", it.open && "aside"].filter(Boolean).join(" ");
      if (now !== phase) { end.className = phase = now; body.classList.toggle("told", settled); places = null; }
      places ??= { hero: middle(hero), port: middle(port) };
      // What was won is worn by White, also when a rival has the race.
      const star = it.open || gift && !settled ? 0 : winner;
      stand = stand.map((k, i) => { const to = i === star && t > COME ? 1 : 0; return calm ? to : k + clamp(to - k, -dt * 2.6, dt * 1.7); });
      meets = calm ? +settled : clamp(meets + (settled && !it.open ? dt * 2.4 : it.open ? -dt * 5 : 0), 0, 1);
      const { hero: a, port: b } = places, news = giving && !told;
      if (news) told = true;
      return { t: seen, stand, news, settled, grown: !gift ? 9 : settled ? 9 : calm ? (t >= STAND ? 9 : 0) : clamp((t - STAND) / .8, 0, 1.9),
        hero: { x: a.x + ASIDE.x * room * a.w, y: a.y + ASIDE.y * room * a.h, wide: Math.min(a.w * .8, a.h * 1.05, 460) * (1 - ASIDE.k * room) },
        guest: nose(a),
        next: { k: guest ? meets : 0, x: b.x, y: b.y, wide: b.w * .92 } };
    },
  };
  it.reset();
  return it;
}
