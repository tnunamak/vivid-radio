// The one hand that shows a move, in every game. Three moments, and a still of each explains itself:
// the touch, with a ring under the finger, the line that is drawn from there with its head at the
// finger, and the finger off the glass with a burst where it was.
//
// createHand(host) puts the drawing into an element and gives pose(). The page says with place() where
// the touch is on the glass, and whether the element can be seen. All lengths in pose() are in
// the drawing's own points, of which the element is WIDE across.
//
//   x, y    how far the finger has gone from the touch.
//   way     the line it drew, [[x, y], ...]. Without one it is straight.
//   ahead   { x, y }, which way it goes, of length 1.
//   touch   0 above the glass, 1 on it.
//   pulse   0 to 1, the ring that opens under the press.
//   up      0 to 1, how far the finger has let go.
//   turn    degrees that the hand is turned about its finger tip, which stays where it is. turnFor() gives them.
//
// alone: no ring and no burst, for a game whose own picture is full of rings. A pale spot goes with the finger for as long as it is on the glass,
// and then the hand rises further, away from its shadow.
export const WIDE = 92;
// The sign that stops a game (../index.html) has this corner of the glass at the lower left, with a little room around it.
export const CORNER = { right: 60, high: 62 };
// How the hand lies: how far it is off the glass there, its turn and its size.
const lie = (touch, up, turn) => { const off = 1 - touch + up, a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: off * (9 * c - 30 * s), y: off * (9 * s + 30 * c), angle: turn - 15, size: 1.12 - .2 * (touch - up) }; };
// The palm with its fingers, seen from the tip, in the drawing's points and with its outline.
const PALM = [-24, -14, 48, 66];
// The upright box around the hand on the glass, as a browser gives it: left, top, right, bottom. The tip is at x, y, and k points of the glass are one of the drawing.
export function handBox(x, y, k, touch, up, turn = 0) {
  const at = lie(touch, up, turn), a = at.angle * Math.PI / 180, c = Math.cos(a) * at.size, s = Math.sin(a) * at.size, xs = [], ys = [];
  for (const p of [PALM[0], PALM[2]]) for (const q of [PALM[1], PALM[3]]) { xs.push(x + k * (at.x + c * p - s * q)); ys.push(y + k * (at.y + s * p + c * q)); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
// Every box that the hand has on a way of its tip: it comes down at the first point and leaves the glass at the last.
export const handBoxes = (points, k, turn) => points.flatMap(([x, y], i) => [[1, 0], ...(i ? [] : [[0, 0], [.5, 0]]), ...(i < points.length - 1 ? [] : [[1, .5], [1, 1]])].map(([touch, up]) => handBox(x, y, k, touch, up, turn)));
const under = (boxes, height) => boxes.reduce((sum, [x, , , y]) => sum + Math.max(0, CORNER.right - x) * Math.max(0, y - height + CORNER.high), 0);
// How far to turn the hand, for the whole of a way, so that it never lies under the sign: as little as will do.
export function turnFor(points, k, height) {
  let best = 0, least = Infinity;
  for (const turn of [0, -20, -40, -60, -80, -100, -120, -140, -160, -180]) { const lies = under(handBoxes(points, k, turn), height); if (lies < least) { least = lies; best = turn; } if (!lies) break; }
  return best;
}
const RAYS = Array.from({ length: 8 }, (_, i) => `<path d="M0 -17V-29" transform="rotate(${22 + 45 * i})"/>`).join("");
const PATH = "M30 61 19 51c-7-5-13 1-8 8l20 25c5 6 10 8 17 8h11c11 0 18-7 18-19V53c0-8-9-10-12-5v7-11c0-8-11-10-13-3v10-12c0-8-11-9-13-3v11-24c0-9-13-9-13 0z";
const HAND = `<svg viewBox="0 0 92 102" style="display:block;width:100%;height:auto;overflow:visible">
<circle class="hand-hold" cx="31" cy="28" r="13" fill="#ffd45a66" stroke="#ffd45a" stroke-width="4"/>
<g class="hand-trail" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline class="hand-under" stroke="#04182c" stroke-width="12"/><polyline class="hand-over" stroke="#ffd45a" stroke-width="7"/></g>
<g class="hand-spark" stroke="#fff6cf" stroke-width="5" stroke-linecap="round" opacity="0">${RAYS}</g>
<circle class="hand-tap" cx="31" cy="28" r="19" fill="#7ffaff2b" stroke="#c8ffff" stroke-width="2.4" style="transform-origin:31px 28px"/>
<path class="hand-shade" fill="#02182a" opacity=".4" style="transform-origin:31px 28px" d="${PATH}"/>
<path class="hand-palm" fill="#ffffff" stroke="#08354a" stroke-width="2.7" stroke-linejoin="round" style="transform-origin:31px 28px" d="${PATH}"/>
<path class="hand-head" d="M-8 -14L14 0L-8 14Z" fill="#ffd45a" stroke="#04182c" stroke-width="2.6" stroke-linejoin="round" style="transform-origin:0 0"/></svg>`;
const clamp = x => Math.max(0, Math.min(1, x));

// What moves over a game moves by transform and opacity alone. A shadow, a filter or another place
// makes a phone paint it anew for every picture (../moves.test.mjs).
export const place = (host, x, y) => { host.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; };

export function createHand(host, alone = false) {
  host.innerHTML = HAND;
  Object.assign(host.style, { position: "fixed", left: 0, top: 0, width: "clamp(104px,31vmin,150px)", transform: "translate(-33.7%,-27.5%)", overflow: "visible", pointerEvents: "none" });
  const [hold, trail, under, over, spark, tap, shade, palm, head] = ["hold", "trail", "under", "over", "spark", "tap", "shade", "palm", "head"].map(q => host.querySelector(".hand-" + q));
  if (alone) { hold.setAttribute("fill", "#ffffff8c"); hold.setAttribute("stroke", "none"); for (const it of [spark, tap]) it.style.display = "none"; }
  return function pose({ x, y, way = [[0, 0], [x, y]], ahead, touch, pulse, up, turn = 0 }) {
    let long = 0; for (let i = 1; i < way.length; i++) long += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    const points = way.map(p => (31 + p[0]).toFixed(2) + "," + (28 + p[1]).toFixed(2)).join(" "), gone = up > 0;
    under.setAttribute("points", points); over.setAttribute("points", points);
    trail.style.opacity = long > 12 ? 1 : 0;
    head.setAttribute("transform", `translate(${31 + x + ahead.x * 20} ${28 + y + ahead.y * 20}) rotate(${Math.atan2(ahead.y, ahead.x) * 180 / Math.PI}) scale(${clamp(long / 40)})`);
    hold.style.opacity = alone ? touch * (1 - clamp(4 * up)) : touch; if (alone) hold.setAttribute("transform", `translate(${x} ${y})`);
    spark.setAttribute("transform", `translate(${31 + x} ${28 + y}) scale(${.6 + .75 * up})`);
    spark.style.opacity = gone ? 1 - .5 * up : 0;
    const at = lie(touch, alone ? 1.4 * up : up, turn); const lies = down => `translate(${x + at.x}px,${y + at.y + down}px) rotate(${at.angle}deg) scale(${at.size})`; palm.style.transform = lies(0); shade.style.transform = lies(alone ? 3.5 + 16 * up : 3.5);
    // The ring opens under the press, and again where the finger lets go.
    tap.style.transform = `translate(${gone ? x : 0}px,${gone ? y : 0}px) scale(${.71 + 1.05 * Math.sqrt(gone ? up : pulse)})`;
    tap.style.opacity = 1 - .92 * (gone ? up : pulse);
  };
}
