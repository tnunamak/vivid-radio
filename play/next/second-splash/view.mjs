import * as T from "/vendor/three-160.module.js";
import { lens } from "./lens.mjs";
import { pace } from "./pace.mjs";
import { STEP } from "../../kit/run.mjs";
import { LIFE } from "./water.mjs";
import { ocean } from "./sea.mjs";
import { flier } from "./fish.mjs";
import { shadow } from "./rules.mjs";
import { fry } from "./fry.mjs";
import { reflection } from "./reflection.mjs";
import { spray } from "./spray.mjs";
import { slipstreams } from "./silk.mjs";

export function createView(canvas, params) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = [flier(false), flier(true)], kind = params.get("lens");
  const near = new T.Scene();
  near.add(...fish.map(b => b.root));
  renderer.autoClear = false;
  const school = fry(), light = reflection(), mist = spray(), trails = slipstreams();
  const budget = pace();
  scene.add(sea.mesh, school.group, light.group, mist.points, trails.mesh);
  let x, y, redHit;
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
    prepare(s) {
      // Include the shadow, the first boost and the colours of the
      // instanced fry, even though some are hidden until the first leap.
      school.draw(s, 0, null, canvas.height, false);
      return Promise.all([
        sea.prepare(renderer, camera),
        renderer.compileAsync(scene, camera),
        renderer.compileAsync(near, camera),
      ]);
    },
    performance: budget.read,
    measure(ms) { if (budget.measure(ms)) size(); },
    reset(s, coming) {
      x = s.players[0].x; y = s.players[0].y;
      redHit = undefined;
      sea.reset(s, coming);
      mist.reset(s);
      trails.reset();
      fish.forEach((b, i) => b.reset(s.players[i], s.level));
    },
    tick(s) {
      x += (s.players[0].x - x) * .065; y += (s.players[0].y - y) * .065;
      // Red commits to a straight flight. A new wave or a change of
      // school is the only thing that can change that forecast.
      if (s.events.some(e => e.kind === "leap" || e.kind === "scatter")) redHit = undefined;
      fish.forEach((b, i) => b.tick(s.players[i], s.tick));
      mist.tick(s);
      trails.tick(s);
    },
    draw(s, time, after = 0) {
      const f = s.players[0];
      const aspect = canvas.clientWidth / canvas.clientHeight || 1;
      lens(camera, kind, x, y, aspect, canvas.clientHeight);
      // Let the last waves finish after the score has settled.
      const tick = s.tick + after / STEP;
      const water = after ? { ...s, tick, waves: s.waves.filter(w => tick - w.tick <= LIFE) } : s;
      sea.draw(water, time, renderer, camera);
      fish.forEach((b, i) => b.draw(s.players[i], s.tick, time, camera, aspect));
      const red = s.players[1];
      if (!red || red.wet || s.over) redHit = null;
      else if (redHit === undefined || s.mode === "versus") redHit = shadow(s, 1).hit;
      const aim = s.over ? null : shadow(s, 0, redHit);
      school.draw(s, time, aim?.hit, canvas.height, !!redHit, after);
      mist.draw(s, canvas.height, after);
      trails.draw(s, after);
      if (aim) light.draw(f, aim, time, renderer.getPixelRatio());
      else light.group.visible = false;
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(near, camera);
      return aim;
    },
  };
}
