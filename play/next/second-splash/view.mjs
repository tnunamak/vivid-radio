import * as T from "/vendor/three-160.module.js";
import { breakers } from "./breakers.mjs";
import { plumes } from "./plumes.mjs";
import { lens } from "./lens.mjs";
import { pace } from "./pace.mjs";
import { STEP } from "../../kit/run.mjs";
import { LIFE } from "./water.mjs";
import { ocean } from "./sea.mjs";
import { flier } from "./fish.mjs";
import { sight } from "./sight.mjs";
import { rest, shoal } from "./shoal.mjs";
import { resting } from "./rival.mjs";
import { room } from "./daily.mjs";
import { fry } from "./fry.mjs";
import { reflection } from "./reflection.mjs";
import { spray } from "./spray.mjs";
import { slipstreams } from "./silk.mjs";
import { thread } from "./throw.mjs";
import { title } from "./name.mjs";
import { look } from "./looks.mjs";
import { coats } from "./coats.mjs";
import { proud } from "./proud.mjs";

export function createView(canvas, params, calm = false) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = Array.from({ length: 6 }, (_, i) => flier(i)), kind = params.get("lens");
  const near = new T.Scene(), breaking = breakers(), rolls = plumes();
  const white = new T.Scene(), marked = new T.Scene(), line = thread();
  near.add(breaking.mesh, rolls.mesh, line.mesh);
  near.add(...fish.slice(1).map(b => b.root));
  white.add(fish[0].root);
  // The next rival, seen through a porthole at the end of a race.
  const guest = flier(1), glory = proud(), shine = coats[0].clone(), was = coats[0].clone();
  guest.root.visible = false;
  const behind = new T.Scene();
  behind.add(glory.mesh);
  white.add(guest.root);
  scene.add(...fish.map(b => b.mirror));
  renderer.autoClear = false;
  const school = fry(), light = reflection(), mist = spray(), trails = slipstreams();
  const budget = pace(), guide = sight();
  scene.add(sea.mesh, school.group, light.group, mist.points, trails.mesh);
  // The best race of the day, drawn only while there is one. It is made when
  // it is first asked for, so nobody else waits for it.
  const deep = new T.Scene(), faint = { value: 0 };
  let ghost = null, making = null, ghostly = null;
  const name = title(calm), above = new T.Scene();
  above.add(name.group);
  let x, y, targets = [], next = 0, passer = null;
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
        renderer.compileAsync(white, camera),
        renderer.compileAsync(above, camera),
        renderer.compileAsync(behind, camera),
      ]);
    },
    performance: budget.read,
    get slow() { return guide.slow; },
    screen({ x, y }) {
      const p = new T.Vector3(x, -y, 0).project(camera);
      return { x: (1 + p.x) * canvas.clientWidth / 2, y: (1 - p.y) * canvas.clientHeight / 2 };
    },
    measure(ms) { if (budget.measure(ms)) size(); },
    // it: the kept race that swims along, or null.
    beside(it) {
      ghostly = it; faint.value = 0;
      if (!it) return;
      if (ghost) ghost.reset(it.s.players[0]);
      // Whoever goes in and out meanwhile waits for the same one.
      else if (!making) {
        making = flier(0, faint);
        deep.add(making.root);
        renderer.compileAsync(deep, camera).then(() => { ghost = making; if (ghostly) ghost.reset(ghostly.s.players[0]); });
      }
    },
    expect() { sea.expect(renderer, camera); },
    // it: who comes by in the deep, or null. at: the sign it waits at.
    visit(it, at) { passer = it && { it, at }; },
    // The rivals a lift would hit now.
    get targets() { return targets; },
    get named() { return name.up; },
    // gift: the look is new, and shows when the fish stands close.
    wear(style, gift = false) { was.copy(coats[0]); look(fish[0], style, gift); if (!gift) was.copy(coats[0]); },
    meet(who) { guest.wear(coats[who], 1, 1); },
    // The race that has just ended was the last one of its tide.
    leave(tide) { next = tide; },
    reset(s, coming, named = false, tide = 1) {
      next = 0;
      name.reset(named);
      x = s.players[0].x; y = s.players[0].y;
      guide.reset();
      sea.reset(s, coming, tide);
      mist.reset(s);
      trails.reset();
      rolls.reset();
      fish.forEach((b, i) => b.reset(s.players[i], s.level, s.players.length));
    },
    tick(s) {
      x += (s.players[0].x - x) * .065; y += (s.players[0].y - y) * .065;
      guide.tick(s);
      name.tick(s);
      fish.forEach((b, i) => b.tick(s.players[i], s.tick, s.players, i ? 0 : rest(s), shoal(s), !!s.players[i] && resting(s, i)));
      if (ghost && ghostly) ghost.tick(ghostly.s.players[0], ghostly.s.tick, []);
      rolls.tick(s);
      sea.tick(s);
      mist.tick(s);
      trails.tick(s);
    },
    // At the end of a race the winner comes to the glass, and the next
    // rival waits below.
    podium(it, time) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      let star = null;
      if (it) fish.forEach((b, i) => {
        const at = { ...it.hero, k: it.stand[i], grown: i ? 9 : it.grown };
        b.hero(at, time, camera, w, h);
        if (at.k > (star?.k ?? 0)) star = { ...at, who: i };
      });
      guest.hero(it?.next ?? { k: 0 }, time + 2, camera, w, h);
      const grown = Math.min(1, Math.max(0, it?.grown ?? 1));
      if (star) shine.copy(star.who ? coats[star.who] : was).lerp(coats[star.who], grown);
      glory.draw(star, shine, time, w, h, it?.grown < 1.5 ? Math.sin(Math.PI * it.grown / 1.5) : 0);
    },
    draw(s, time, after = 0, waiting = 0, fraction = 0, podium = null) {
      const f = s.players[0];
      const aspect = canvas.clientWidth / canvas.clientHeight || 1;
      lens(camera, kind, x, y, aspect, canvas.clientHeight);
      // Let the last waves finish after the score has settled.
      const tick = s.tick + after / STEP;
      const water = after ? { ...s, tick, waves: s.waves.filter(w => tick - w.tick <= LIFE) } : s;
      camera.updateMatrixWorld();
      const seen = guide.read(s), { aim, leader, claims } = seen;
      targets = seen.targets;
      if (next && podium) sea.leave(next, podium.t);
      const w = canvas.clientWidth, h = canvas.clientHeight, sign = passer?.at;
      sea.visit(passer?.it, sign && { x: (2 * sign.x - w) / h, y: 1 - 2 * sign.y / h, to: sign.x < w / 2 ? 1 : -1 }, time, camera, aspect);
      sea.draw(water, time, renderer, camera, waiting, aim);
      const pulse = guide.pulse(tick + fraction);
      fish.forEach((b, i) => {
        const target = targets.find(t => t.who === i);
        if (i) {
          const group = podium?.stand[i] > 0 ? white : target || s.splash?.who === i || s.splash?.from === i ? marked : near;
          if (b.root.parent !== group) group.add(b.root);
        }
        b.draw(s.players[i], tick, time, camera, aspect, target, s.splash, pulse);
      });
      this.podium(podium, time);
      line.draw(s, tick, fish, camera, canvas);

      school.draw(s, time, aim?.hit, canvas.height, leader, after, claims);
      mist.draw(s, canvas.height, after);
      trails.draw(s, after);
      if (aim) light.draw(f, aim, time, renderer.getPixelRatio(), waiting);
      else light.group.visible = false;
      breaking.draw(aim?.face, s.tick, time);
      rolls.draw(s, after);
      renderer.clear();
      renderer.render(scene, camera);
      name.draw(tick + fraction, time, this.screen(f), canvas.clientWidth, canvas.clientHeight, renderer.getPixelRatio());
      if (name.group.visible) renderer.render(above, camera);
      renderer.clearDepth();
      if (ghost && ghostly) {
        // It gives way to whoever is there, and leaves when its race is over.
        const g = ghostly.s.players[0], clear = room(g, s);
        faint.value += ((s.over || ghostly.over ? 0 : clear) - faint.value) * (calm ? 1 : .14);
        if (faint.value > .01) { ghost.draw(g, ghostly.s.tick, time, camera, aspect); renderer.render(deep, camera); }
      }
      renderer.render(near, camera);
      // At a crowded landing another fish can roll right through the
      // camera. The nose you control always stays above the whole pile.
      if (marked.children.length) {
        renderer.clearDepth();
        renderer.render(marked, camera);
      }
      if (glory.mesh.visible) renderer.render(behind, camera);
      renderer.clearDepth();
      renderer.render(white, camera);
      return aim;
    },
  };
}
