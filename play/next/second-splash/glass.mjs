// Where the players see a place in the sea, on the glass under their finger.
// The rules read a stroke by it, so it is worked out from fixed numbers and
// with the rules' own Math: one picture for all screens, and a camera right
// on the fish.
import { Math } from "../../kit/maths.mjs";
import { R } from "./water.mjs";

// The tape keeps the place where a finger goes down in this picture.
export const PICTURE = Object.freeze({ w: 400, h: 718 });
const Z = R * .72, TRACK = .37, WIDE = .87, TALL = 1.82 * 1.0156;

// The way from a finger at X, Y in it to a place in the sea, seen from
// behind the fish, turned like the strokes on the tape.
export function seen(fish, at, x, y) {
  const r = TRACK * Math.hypot(fish.x, fish.y);
  const tilt = .5 * (Math.atan((R + r) / Z) - Math.atan((R - r) / Z));
  const gain = TRACK * (1 - Z * Math.tan(tilt) / (r || 1));
  // Towards the middle of the picture, then to its right and up.
  const fx = (gain - TRACK) * fish.x, fy = (TRACK - gain) * fish.y;
  const far = Math.hypot(fx, fy, Z), flat = Math.hypot(fx, Z);
  const px = at.x - TRACK * fish.x, py = TRACK * fish.y - at.y;
  const depth = (px * fx + py * fy + Z * Z) / far;
  const right = Z * (px - fx) / flat;
  const up = (py * (Z * Z + fx * fx) - fy * (px * fx + Z * Z)) / (far * flat);
  const { w, h } = PICTURE;
  return {
    x: (w / 2 * (1 + right / (depth * TALL * WIDE)) - x) * WIDE * h / w,
    y: h / 2 * (1 - up / (depth * TALL)) - y,
  };
}
