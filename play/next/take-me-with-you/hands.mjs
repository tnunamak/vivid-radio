// A hand is a stroke in its owner's coordinates. Each row holds a tick since
// first tension, metres towards the other chest, metres across that line.
// These are the house's strokes. They never claim to be somebody else's play.
export const HOUSE = [
  [[0, 0, 0], [12, 0, 0], [29, -1.5, .3], [41, -1.7, .7], [74, .5, 1], [102, 2, 1]],
  [[0, 0, 0], [8, .4, .15], [22, 2.55, .75], [37, .15, 0], [55, 0, 0], [76, -3.8, .3], [89, -4.1, .4], [137, -3.3, 1]],
  [[0, 0, 0], [19, .15, .4], [40, .5, 3.9], [66, 2.2, 3.7], [89, 3.6, .5], [112, 2, 0]],
  [[0, 0, 0], [17, .1, -.2], [43, 2.2, -1.25], [61, 3.9, -.8], [78, 4, 0]],
];

// After a held beat the opening partner leans toward the moon. Ease
// across the line of the shoulders to cancel the initial rightward tilt.
export function patient(side) {
  const lean = .58 * side;
  return [
    [0, 0, 0], [12, -.18, 0], [23, -.18, 0], [32, 0, 0], [44, 0, 0],
    [61, -1.5, .3 * lean - .1], [73, -1.7, .7 * lean - .13],
    [106, .5, lean - .17], [134, 2, lean - .17],
  ];
}
export const handOf = b => b.hand ?? b.tape ?? HOUSE[b.silk];

// At first tension the saved axis points from the other diver to us.
// Write our sweep in the opposite frame. In another meeting the old hand
// will be on the other end of the arm.
export function remember(g, x, y) {
  const along = -g.nx * x - g.ny * y, across = g.ny * x - g.nx * y;
  g.rows.push([g.rows.length, along, across]);
  g.peak = Math.max(g.peak, g.pull);
}

// The preview and the other hand read the same clock. No seeking by distance:
// a hesitation or a lift survives every change in the speed of the two bodies.
export function stroke(rows, tick, nx, ny) {
  for (let i = 1; i < rows.length; i++) {
    const [end, a, b] = rows[i];
    if (tick > end) continue;
    const [start, u, v] = rows[i - 1], t = (tick - start) / (end - start);
    const along = u + (a - u) * t, across = v + (b - v) * t;
    return { x: nx * along - ny * across, y: ny * along + nx * across };
  }
  return null;
}
