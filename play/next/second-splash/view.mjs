import * as T from "/vendor/three-160.module.js";
import { lens } from "./lens.mjs";
import { pace } from "./pace.mjs";
import { ocean } from "./sea.mjs";
import { flier } from "./fish.mjs";
import { shadow } from "./rules.mjs";
import { fry } from "./fry.mjs";
import { reflection } from "./reflection.mjs";
import { spray } from "./spray.mjs";

export function createView(canvas, params) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = [flier(false), flier(true)], kind = params.get("lens");
  const near = new T.Scene();
  near.add(...fish.map(b => b.root));
  renderer.autoClear = false;
  const school = fry(), light = reflection(), mist = spray();
  const budget = pace();
  scene.add(sea.mesh, school.group, light.group, mist.points);
  let x, y;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const cap = Math.sqrt(1400000 / (w * h));
    renderer.setPixelRatio(Math.min(budget.detail.density, devicePixelRatio || 1, cap));
    renderer.setSize(w, h, false);
    sea.size(renderer, budget.detail);
  }
  size(); window.addEventListener("resize", size);
  return {
    performance: budget.read,
    measure(ms) { if (budget.measure(ms)) size(); },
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
      school.draw(s, time, aim.pass, canvas.height);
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
