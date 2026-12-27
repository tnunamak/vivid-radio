import { random } from "../../kit/run.mjs";
import { readyToPaint, target } from "./gl.mjs";
import { lattice, atmosphere } from "./sky.mjs";
import { radiance } from "./light.mjs";
import { medusae } from "./bells.mjs";
import { strands } from "./ribbon.mjs";
import { beacons } from "./lights.mjs";
import { imprints } from "./knots.mjs";
import { reflection } from "./sea.mjs";
import { spray } from "./spray.mjs";

export function painter(gl) {
  const noise = lattice(gl), sky = atmosphere(gl, noise), field = radiance(gl);
  const bells = medusae(gl, noise), lines = strands(gl), lights = beacons(gl);
  const hands = imprints(gl);
  const skyAndGlass = target(gl), water = reflection(gl, noise), drops = spray(gl);
  let last, key, still;
  const ready = readyToPaint(gl);
  return (s, { across, quiet, only }, level = 0) => {
    if (!ready()) return false;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (last !== s.world) {
      const next = random(s.seed + 1039 * s.round);
      key = [next() * 117, next() * 97];
      last = s.world;
      still = null;
    }
    // Between swings the gestures and the shore still pulse, but the
    // glass and all its reflections can keep the same exposure.
    const fixed = s.phase === "over" || (s.phase === "ready" && (!s.moves.length || s.age >= 110));
    if (!fixed || !still || still.w !== w || still.h !== h || still.across !== across ||
        still.count !== s.moves.length || still.phase !== s.phase || still.level !== level) {
      sky.prepare(w, h, across, s.world, key);
      field.paint(s, w, h, across, level);
      skyAndGlass.begin(w, h);
      sky.draw(across, field.texture);
      bells(s, across, sky.texture, field.texture, level);
      lines(s, across);
      lights.flight(s, across);
      still = fixed ? { w, h, across, count: s.moves.length, phase: s.phase, level } : null;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    water(s, across, skyAndGlass.texture, field.texture, key);
    drops(s, across, skyAndGlass.texture, level);
    hands(s, across, only);
    lights.shore(s, across, quiet, only);
    return true;
  };
}
