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
  let last, key;
  const ready = readyToPaint(gl);
  return (s, { across }, level = 0) => {
    if (!ready()) return false;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (last !== s.world) {
      const next = random(s.seed + 1039 * s.round);
      key = [next() * 117, next() * 97];
      last = s.world;
    }
    sky.prepare(w, h, across, s.world, key);
    field.paint(s, w, h, across, level);
    skyAndGlass.begin(w, h);
    sky.draw(across, field.texture);
    bells(s, across, sky.texture, field.texture, level);
    lines(s, across);
    lights.flight(s, across);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    water(s, across, skyAndGlass.texture, field.texture, key);
    drops(s, across, skyAndGlass.texture, level);
    hands(s, across);
    lights.shore(s, across);
    return true;
  };
}
