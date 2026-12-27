// The one hand that shows a move, in every game. Three moments, and a still of each explains itself:
// the touch, with a ring under the finger, the line that is drawn from there with its head at the
// finger, and the finger off the glass with a burst where it was.
//
// createHand(host) puts the drawing into an element and gives pose(). The page says where the element
// is (left and top are the place of the touch), and whether it can be seen. All lengths in pose() are in
// the drawing's own points, of which the element is WIDE across.
//
//   x, y    how far the finger has gone from the touch.
//   way     the line it drew, [[x, y], ...]. Without one it is straight.
//   ahead   { x, y }, which way it goes, of length 1.
//   touch   0 above the glass, 1 on it.
//   pulse   0 to 1, the ring that opens under the press.
//   up      0 to 1, how far the finger has let go.
export const WIDE = 92;
const RAYS = Array.from({ length: 8 }, (_, i) => `<path d="M0 -17V-29" transform="rotate(${22 + 45 * i})"/>`).join("");
const HAND = `<svg viewBox="0 0 92 102" style="display:block;width:100%;height:auto;overflow:visible">
<circle class="hand-hold" cx="31" cy="28" r="13" fill="#ffd45a66" stroke="#ffd45a" stroke-width="4"/>
<g class="hand-trail" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline class="hand-under" stroke="#04182c" stroke-width="12"/><polyline class="hand-over" stroke="#ffd45a" stroke-width="7"/></g>
<g class="hand-spark" stroke="#fff6cf" stroke-width="5" stroke-linecap="round" opacity="0">${RAYS}</g>
<circle class="hand-tap" cx="31" cy="28" r="19" fill="#7ffaff2b" stroke="#c8ffff" stroke-width="2.4" style="transform-origin:31px 28px"/>
<path class="hand-palm" fill="#ffffff" stroke="#08354a" stroke-width="2.7" stroke-linejoin="round" style="transform-origin:31px 28px" d="M30 61 19 51c-7-5-13 1-8 8l20 25c5 6 10 8 17 8h11c11 0 18-7 18-19V53c0-8-9-10-12-5v7-11c0-8-11-10-13-3v10-12c0-8-11-9-13-3v11-24c0-9-13-9-13 0z"/>
<path class="hand-head" d="M-8 -14L14 0L-8 14Z" fill="#ffd45a" stroke="#04182c" stroke-width="2.6" stroke-linejoin="round" style="transform-origin:0 0"/></svg>`;
const clamp = x => Math.max(0, Math.min(1, x));

export function createHand(host) {
  host.innerHTML = HAND;
  Object.assign(host.style, { position: "fixed", width: "clamp(104px,31vmin,150px)", transform: "translate(-33.7%,-27.5%)", overflow: "visible", pointerEvents: "none", filter: "drop-shadow(0 3px 4px #02182acc)" });
  const [hold, trail, under, over, spark, tap, palm, head] = ["hold", "trail", "under", "over", "spark", "tap", "palm", "head"].map(q => host.querySelector(".hand-" + q));
  return function pose({ x, y, way = [[0, 0], [x, y]], ahead, touch, pulse, up }) {
    let long = 0; for (let i = 1; i < way.length; i++) long += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    const points = way.map(p => (31 + p[0]).toFixed(2) + "," + (28 + p[1]).toFixed(2)).join(" "), gone = up > 0;
    under.setAttribute("points", points); over.setAttribute("points", points);
    trail.style.opacity = long > 12 ? 1 : 0;
    head.setAttribute("transform", `translate(${31 + x + ahead.x * 20} ${28 + y + ahead.y * 20}) rotate(${Math.atan2(ahead.y, ahead.x) * 180 / Math.PI}) scale(${clamp(long / 40)})`);
    hold.style.opacity = touch;
    spark.setAttribute("transform", `translate(${31 + x} ${28 + y}) scale(${.6 + .75 * up})`);
    spark.style.opacity = gone ? 1 - .5 * up : 0;
    palm.style.transform = `translate(${x + (1 - touch + up) * 9}px,${y + (1 - touch + up) * 30}px) rotate(-15deg) scale(${1.12 - .2 * (touch - up)})`;
    // The ring opens under the press, and again where the finger lets go.
    tap.style.transform = `translate(${gone ? x : 0}px,${gone ? y : 0}px) scale(${.71 + 1.05 * Math.sqrt(gone ? up : pulse)})`;
    tap.style.opacity = 1 - .92 * (gone ? up : pulse);
  };
}
