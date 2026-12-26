// The flying fish as a flat sign: on the season, the button and the icon.
// Nose up, seen from above, in the same colours as the fish in the water.
const wing = side => {
  const x = v => (side * v).toFixed(1);
  return `M${x(3.4)} -9C${x(18)} -21 ${x(36)} -20 ${x(47)} -11C${x(42)} -9 ${x(42)} -6 ${x(43)} -2C${x(37)} -2 ${x(35)} 2 ${x(34)} 6C${x(28)} 4 ${x(25)} 8 ${x(23)} 12C${x(16)} 8 ${x(9)} 7 ${x(4)} 8Z`;
};
const rays = side => [[45, -11], [41, -3], [33, 5], [22, 11]].map(([x, y]) => `M${side * 5} -3L${side * x} ${y}`).join("");
const edge = side => `M${side * 3.4} -9C${side * 18} -21 ${side * 36} -20 ${side * 47} -11`;
export function badge({ body = "#fffdf0", fin = "#8fe3ff", spar = "#ffd45a", ink = "#04182c" } = {}, inside = "") {
  return `<g stroke-linejoin="round" stroke-linecap="round">
<path d="${wing(1)}${wing(-1)}" fill="${fin}" stroke="${ink}" stroke-width="5" paint-order="stroke"/>
<path d="${rays(1)}${rays(-1)}" stroke="${body}" stroke-width="1.6" fill="none" opacity=".8"/>
<path d="${edge(1)}${edge(-1)}" stroke="${spar}" stroke-width="3.6" fill="none"/>
<path d="M0 22C5 27 11 33 13 42C7 40 3 37 0 33C-3 37 -7 40 -13 42C-11 33 -5 27 0 22Z" fill="${fin}" stroke="${ink}" stroke-width="5" paint-order="stroke"/>
<path d="M0 -31C7 -29 9.5 -20 8.6 -9C7.6 4 3.5 17 0 27C-3.5 17 -7.6 4 -8.6 -9C-9.5 -20 -7 -29 0 -31Z" fill="${body}" stroke="${ink}" stroke-width="5" paint-order="stroke"/>
${inside}<path d="M0 -26C1.2 -10 1 8 0 21C-1 8 -1.2 -10 0 -26Z" fill="${spar}"/>
<circle cx="-6.6" cy="-20" r="3.1" fill="${ink}"/><circle cx="6.6" cy="-20" r="3.1" fill="${ink}"/><circle cx="-7.3" cy="-21" r="1" fill="#fff"/><circle cx="5.9" cy="-21" r="1" fill="#fff"/></g>`;
}
export const fish = (dress, inside) => `<svg viewBox="-52 -38 104 86" aria-hidden="true">${badge(dress, inside)}</svg>`;
