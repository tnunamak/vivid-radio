import * as T from "/vendor/three-160.module.js";
import { R } from "./water.mjs";
import { ocean } from "./sea.mjs";
import { flier } from "./fish.mjs";
import { shadow } from "./rules.mjs";
import { fry } from "./fry.mjs";
import { reflection } from "./reflection.mjs";
import { spray } from "./spray.mjs";

function lens(camera, kind, x, y, aspect) {
  const [z, track, tangent] = kind === "still" ? [R * .875, 0, 1.5] : [R * .72, .37, 1.82];
  const r = track * Math.hypot(x, y);
  const tilt = .5 * (Math.atan((R + r) / z) - Math.atan((R - r) / z));
  const gain = track * (1 - z * Math.tan(tilt) / (r || 1));
  camera.position.set(x * track, -y * track, z);
  camera.lookAt(x * gain, -y * gain, 0);
  camera.fov = 360 / Math.PI * Math.atan(tangent);
  camera.aspect = Math.max(.87, aspect);
  camera.updateProjectionMatrix();
}

export function createView(canvas, params) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = [flier(false), flier(true)], kind = params.get("lens");
  const near = new T.Scene();
  near.add(...fish.map(b => b.root));
  renderer.autoClear = false;
  const school = fry(), light = reflection(), mist = spray();
  scene.add(sea.mesh, school.group, light.group, mist.points);
  let x, y;
  function size() {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    sea.size(renderer);
  }
  size(); window.addEventListener("resize", size);
  return {
    reset(s) {
      x = s.players[0].x; y = s.players[0].y;
      sea.reset(s);
      mist.reset(s);
      fish.forEach((b, i) => b.reset(s.players[i]));
    },
    tick(s) {
      x += (s.players[0].x - x) * .065; y += (s.players[0].y - y) * .065;
      fish.forEach((b, i) => b.tick(s.players[i], s.tick));
      mist.tick(s);
    },
    draw(s, time, after = 0) {
      const f = s.players[0];
      const aspect = canvas.clientWidth / canvas.clientHeight || 1;
      lens(camera, kind, x, y, aspect);
      sea.draw(s, time, renderer, camera);
      fish.forEach((b, i) => b.draw(s.players[i], s.tick, time, camera, aspect));
      const aim = shadow(s);
      school.draw(s, time, aim.pass);
      mist.draw(s, canvas.height, after);
      light.draw(f, aim, time, renderer.getPixelRatio());
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(near, camera);
      return aim;
    },
  };
}
