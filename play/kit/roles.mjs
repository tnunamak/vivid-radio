// Who is who, and in which colour: once, for every game. One colour has one meaning in a game, so
// everybody has a colour that nobody else there has, nor the lesson around them. roles.test.mjs
// measures that. A page asks here and writes no colour of its own next to a name.
//
// The first one is the player. The others are the rivals, in the order in which the rules number them.
// more: what else in the picture has a colour with a meaning.
export const LESSON = { order: "#ffffff", good: "#fff3a6", wrong: "#ffa6dc", hand: "#ffd45a" };

const GAMES = {
  secondsplash: { who: [["You", "#81f5ff"], ["Red", "#ff3821"], ["Rose", "#f12b92"], ["Violet", "#ac69ff"], ["Jade", "#29f7ad"], ["Blue", "#329aff"]] },
  doublecross: { who: [["You", "#a5f6ff"], ["Red", "#ff8a5c"]] },
  takeme: { who: [["You", "#ff8466"], ["Gold", "#ffb42c"], ["Jade", "#55ffd0"], ["Iris", "#c8a3ff"]], more: { rise: "#ffffff", moon: "#fff3a6", fall: "#8fb4ff" } }, // Where a hand would take you.
  byabreath: { who: [["You", "#a5eaff"], ["Red", "#ff8466"]], more: { pass: "#6dff9a" } }, // The way through.
  hitch: { who: [["You", "#ffae4d"], ["Serpent", "#ff8a80"]] },
  unfell: { who: [["You", "#ffae4d"], ["Violet", "#c9a6ff"]] },
};
export const rolesOf = game => { const { who, more = {} } = GAMES[game]; return { who: who.map(([name, colour]) => ({ name, colour })), ...more }; };
export const PLAYED = Object.keys(GAMES);

// The name beside the score. A score that is an element gets it from name(). For one that is
// painted, put() lays it on the glass: x and y are its middle, and it is whole on the glass. more is what stands after the name. lit: it shines or stands back, where one of them has the turn. within: the part of the glass that it stays in, where a frame cuts off the rest.
const LOOK = `
[data-who]{position:relative}
[data-who]::after{content:attr(data-who);position:absolute;top:calc(100% + 2px);left:50%;transform:translateX(-50%);color:var(--who);font:800 11px/1 system-ui,sans-serif;letter-spacing:0;white-space:nowrap;paint-order:stroke;-webkit-text-stroke:3px #06131f}
.who{position:fixed;left:0;top:0;z-index:5;pointer-events:none;font:800 14px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:0;white-space:nowrap;paint-order:stroke;-webkit-text-stroke:4px #06131f}
.who[data-lit=yes]{font-size:21px;text-shadow:0 0 12px var(--who)}
.who[data-lit=no]{opacity:.62}`;
export function namesOf(game) {
  const { who } = rolesOf(game), tags = [], shown = []; let styled = false;
  const style = () => { if (styled) return; styled = true; const it = document.createElement("style"); it.textContent = LOOK; document.head.append(it); };
  const hide = i => { if (shown[i]) { shown[i] = ""; tags[i].style.display = "none"; } };
  return {
    name(it, i) { style(); it.dataset.who = who[i].name; it.style.setProperty("--who", who[i].colour); },
    put(i, x, y, { more = "", name = who[i].name, lit = null, within } = {}) {
      if (!tags[i]) { style(); const it = tags[i] = document.createElement("span"); it.className = "who"; it.style.color = who[i].colour; it.style.setProperty("--who", who[i].colour); it.setAttribute("aria-hidden", "true"); document.body.append(it); }
      const it = tags[i], text = more ? name + " " + more : name; if (it.textContent !== text) { it.textContent = text; it.half = 0; } const now = lit == null ? "" : lit ? "yes" : "no"; if (it.lit !== now) { it.lit = now; it.dataset.lit = now; it.half = 0; } if (!shown[i]) it.style.display = "";
      if (!it.half) { it.half = it.offsetWidth / 2; it.rise = it.offsetHeight / 2; } const { left, right, top, bottom } = within ?? { left: 0, right: innerWidth, top: -Infinity, bottom: Infinity }, half = it.half + 6, rise = it.rise + 6;
      const at = `translate(${Math.max(left + half, Math.min(right - half, x)).toFixed(1)}px,${Math.max(top + rise, Math.min(bottom - rise, y)).toFixed(1)}px) translate(-50%,-50%)`; if (shown[i] !== at) it.style.transform = shown[i] = at;
    },
    hide(i) { if (i != null) hide(i); else for (let k = 0; k < tags.length; k++) hide(k); },
  };
}
