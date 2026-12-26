// Where the drawn hand goes. It shows a stroke next to the fish, so it
// must not lie on the one place the player looks at, the fish's face.
// All of this is on glass, in points. The tip of the finger is the hand's
// place. The palm hangs below it, a little to the right.
const PALM = { x: 7, y: 41 }, WIDE = 22, FACE = 24;
export const PULL = 92, CLEAR = WIDE + FACE;

// From the skin of the hand at (x, y) to a point.
function apart(x, y, p) {
  const u = Math.min(1, Math.max(0, ((p.x - x) * PALM.x + (p.y - y) * PALM.y) / (PALM.x ** 2 + PALM.y ** 2)));
  return Math.hypot(p.x - x - u * PALM.x, p.y - y - u * PALM.y);
}

// The closest the hand comes to any of these faces in one whole stroke.
export function clearance(at, pull, faces) {
  let least = Infinity;
  for (let i = 0; i <= 4; i++) for (const p of faces) {
    least = Math.min(least, apart(at.x + pull.x * i / 4, at.y + pull.y * i / 4, p));
  }
  return least;
}

// The first place with room for the stroke. With none, the best of them.
export function place(places, pull, faces, w, h) {
  let best = null, most = -Infinity;
  for (const at of places) {
    const off = Math.max(...[at, { x: at.x + pull.x, y: at.y + pull.y }].map(p =>
      Math.max(24 - p.x, p.x + 40 - w, 78 - p.y, p.y + 66 - h)), 0);
    const room = Math.min(clearance(at, pull, faces), CLEAR) - 2 * off;
    if (room >= CLEAR) return at;
    if (room > most) { most = room; best = at; }
  }
  return best;
}

// Beside a waiting fish, starting on the side with more room.
export function beside(fish, line, w, h) {
  const side = line.y * (w / 2 - fish.x) - line.x * (h / 2 - fish.y) >= -1 ? 1 : -1, places = [];
  for (const off of [62, 84, 106, 130]) for (const way of [side, -side]) for (const on of [11, -30, 50]) {
    places.push({ x: fish.x + line.x * on + line.y * way * off, y: fish.y + line.y * on - line.x * way * off });
  }
  return places;
}
