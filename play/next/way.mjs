// The way between a card of the list and its game: the picture of the card grows until it fills the place of the
// game, and shrinks back onto its card. It lies over the page and holds nothing up: the game loads and starts
// below it at the same moment as without it, takes every touch, and is seen as soon as it has drawn itself.
const GROW = 340, FADE = 180, STEPS = 16, LATE = 8000; // milliseconds, but for the steps

// Where the picture is at each step, as moves of place and size alone. from and to are boxes on the glass, size is
// the size of the picture and at says which part of it stays in view (0 to 1), as in the card. The box takes the shape
// of the other one, and the picture in it is never squeezed. Both ways begin fast and land softly.
export function moves(from, to, size, at, back = false) {
  const cover = b => Math.max(b.width / size.width, b.height / size.height), mix = (a, b, t) => a + (b - a) * t, full = cover(to), outer = [], inner = [];
  for (let i = 0; i <= STEPS; i++) {
    const soft = 1 - (1 - i / STEPS) ** 3, t = back ? 1 - soft : soft, width = mix(from.width, to.width, t), height = mix(from.height, to.height, t), k = mix(cover(from), full, t), sx = width / to.width, sy = height / to.height;
    // The part that stays in view, between that of the card and the middle, where a game has it.
    const x = (width - size.width * k) * mix(at[0], .5, t), y = (height - size.height * k) * mix(at[1], .5, t);
    outer.push(`translate(${mix(from.left - to.left, 0, t)}px, ${mix(from.top - to.top, 0, t)}px) scale(${sx}, ${sy})`); inner.push(`translate(${x / sx}px, ${y / sy}px) scale(${k / full / sx}, ${k / full / sy})`);
  }
  return { outer, inner, width: size.width * full, height: size.height * full };
}

let now = null;
export const gone = () => { now?.remove(); now = null; };
// card: the link on the list, and box where it is. stage: the place of the game. back: the other way round.
// ready: whether the game has drawn itself. It is asked at every picture.
export function way(card, box, stage, { back = false, ready } = {}) {
  gone(); const picture = card?.querySelector("img"); if (!picture?.naturalWidth || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const at = getComputedStyle(picture).objectPosition.split(" ").map(v => parseFloat(v) / 100), m = moves(box, stage, { width: picture.naturalWidth, height: picture.naturalHeight }, at, back);
  const it = now = document.createElement("i"), image = picture.cloneNode(); it.id = "way"; it.append(image); Object.assign(it.style, { left: stage.left + "px", top: stage.top + "px", width: stage.width + "px", height: stage.height + "px" }); Object.assign(image.style, { width: m.width + "px", height: m.height + "px" });
  const run = { duration: GROW, fill: "both" }; document.body.append(it); image.animate({ transform: m.inner }, run); const goes = it.animate({ transform: m.outer }, run);
  const fades = () => { it.animate({ opacity: [1, 0] }, { duration: FADE, fill: "both" }).onfinish = () => it.remove(); if (now === it) now = null; };
  if (back) { goes.onfinish = fades; return; }
  const start = performance.now(); requestAnimationFrame(function look() { if (now !== it) return; if (ready() || performance.now() - start > LATE) fades(); else requestAnimationFrame(look); });
}
