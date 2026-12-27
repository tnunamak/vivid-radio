import { clamp } from "../../kit/run.mjs";

// What the serpent does behind the result: it swims up out of the deep, bows
// over, turns its face to whoever is there and waits. Whoever follows sees it
// come past and dive, and the sea sinks away after it into the other water.
export const RISE = 1.5, DIVE = 1.25;
const FAR = 9, soft = t => t * t * (3 - 2 * t), part = (t, from, to) => soft(clamp((t - from) / (to - from), 0, 1));

// since: seconds since it began to rise. gone: seconds since it was followed, or null.
// near: 1 while a finger is on it, and it leans closer.
export function moves(since, gone, calm, near = 0) {
  const t = calm ? RISE + .6 : since, d = gone ?? 0, turned = part(t, RISE * .75, RISE + .35), idle = calm ? 0 : t;
  // It looks round once, then only the head moves a little, as if it breathed.
  const face = [.95 + turned * (-.85 + .1 * Math.sin(idle * .8)), .25 + turned * (.17 + .06 * Math.sin(idle * 1.1)) + .12 * near, .45 + .55 * turned];
  // A slow blink, the first one soon after it has looked.
  const shut = calm || gone ? 1 : clamp(Math.abs((t - RISE + 1.6) % 3.4 - 3) / .26, 0, 1), blink = .04 + .96 * soft(shut);
  return {
    lag: d ? -(.55 * near + 1.4 * d + 12 * d * d) : FAR * (1 - Math.min(1, t / RISE)) ** 2.2 - .55 * near,
    face, blink, keen: .35 + .3 * turned, bite: .1 * part(t, RISE, RISE + .5) + .35 * part(d, 0, .25),
    // How far the sea has sunk, in heights of the glass, and how high the other water stands.
    sunk: 1.15 * part(d, .2, DIVE), edge: 1 - 1.5 * part(d, .15, DIVE - .1),
  };
}

// gl: the brush of the game. The shape is fetched and made ready after the race
// in which somebody was seen in the deep, so no race ever waits for it.
export function caller(gl, calm) {
  let fetched = null, make = null, it = null, fine = false, never = false;
  const call = () => { fetched ??= import("../hitch/guest.mjs").then(all => { make = all.createGuest; }, () => { never = true; }); };
  return {
    // Whether it can come up. drawn: called after somebody else has used the brush.
    ready(drawn) {
      call();
      if (fine) return true;
      if (never || !make) return false;
      try { if (!it) { it = make(gl); drawn(); } return fine = it.ready(); } catch (e) { never = true; console.warn(e); return false; }
    },
    // The phone took all pictures away, and what was made for them. It is made again when somebody asks for it.
    lost() { it = null; fine = false; },
    // place: where the nose waits, in points of a glass w wide and h high.
    draw(place, { since, near }, gone, time, w, h, pixels) {
      const m = moves(since, gone, calm, near);
      if (gone && m.edge < 1) it.flood(m.edge, time, pixels.width, pixels.height);
      it.draw({ x: place.x / w - .5, y: place.y / h - .5 - .3 * m.sunk, wide: w / place.metre, to: -1, time: calm ? 0 : time, heat: .5, melt: gone ? [-.2 , -.1] : [.1, .38], ...m }, pixels.width, pixels.height);
    },
  };
}
