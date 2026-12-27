import { PICTURE } from "./glass.mjs";
import { R } from "./water.mjs";

// Both shores must fit on a tall phone. Undo the horizontal squeeze
// for the finger before recording it. Keep the length of the gesture,
// so tipping the phone won't change how far a thumb has to travel.
export const stretch = aspect => Math.max(1, .87 / aspect);

export function onWater(dx, dy, aspect) {
  const x = dx * stretch(aspect);
  const scale = Math.hypot(dx, dy) / (Math.hypot(x, dy) || 1);
  return { x: x * scale, y: dy * scale };
}

// The place under a finger on this screen, in the picture all screens share.
export const onPicture = (x, y, w, h) => ({
  x: PICTURE.w * (.5 + (x - w / 2) * stretch(w / h) / (.87 * h)),
  y: PICTURE.h * y / h,
});
// And back: where a finger of a recording was, on this glass.
export const onGlass = (x, y, w, h) => ({ x: w / 2 + (x / PICTURE.w - .5) * .87 * h / stretch(w / h), y: h * y / PICTURE.h });

export function lens(camera, kind, x, y, aspect, height = Infinity) {
  const [z, track, tangent] = kind === "still" ? [R * .875, 0, 1.5] : [R * .72, .37, 1.82];
  const r = track * Math.hypot(x, y);
  const tilt = .5 * (Math.atan((R + r) / z) - Math.atan((R - r) / z));
  const gain = track * (1 - z * Math.tan(tilt) / (r || 1));
  camera.position.set(x * track, -y * track, z);
  camera.lookAt(x * gain, -y * gain, 0);
  camera.aspect = aspect * stretch(aspect);
  // With this tracking distance the most distant rim projects at .764
  // of the half-height. Leave space for the score on a short screen
  // and for back gestures on a narrow one, without changing aim.
  const across = Math.max(.5, 1 - 50 / (aspect * height));
  const down = Math.max(.5, 1 - 104 / height);
  const fit = Math.max(1, .77 / down, .77 / (across * camera.aspect));
  camera.fov = 360 / Math.PI * Math.atan(tangent * fit);
  camera.updateProjectionMatrix();
}

// The whole sea goes up, as for somebody who dives. sunk: in heights of the glass.
export function sinks(camera, sunk, w, h) {
  const { aspect } = camera;
  camera.setViewOffset(w, h, 0, sunk * h, w, h);
  camera.aspect = aspect; camera.updateProjectionMatrix();
}

// How much of the glass the places may span.
const FULL = .72;
// Close on one place in the sea, or on the middle of several, after lens().
// k: how much larger than the whole sea, or less if they would not all fit. Never past the edge of the whole picture.
export function closer(camera, places, k, w, h) {
  const { aspect } = camera;
  // The places are those of the whole sea, not of the last close picture.
  camera.clearViewOffset(); camera.updateMatrixWorld();
  const at = places.map(place => place.clone().project(camera)), span = axis => { const all = at.map(p => p[axis]), low = Math.min(...all), high = Math.max(...all); return [(low + high) / 2, high - low]; };
  const [x, across] = span("x"), [y, down] = span("y");
  k = Math.max(1, Math.min(k, FULL * 2 / Math.max(across, down, .01)));
  const wide = w / k, high = h / k, keep = (middle, part, all) => Math.min(all - part, Math.max(0, middle - part / 2));
  camera.setViewOffset(w, h, keep((1 + x) * w / 2, wide, w), keep((1 - y) * h / 2, high, h), wide, high);
  // That took the shape of the glass for the camera's, and lens() had made it wider on a tall phone.
  camera.aspect = aspect; camera.updateProjectionMatrix();
}
