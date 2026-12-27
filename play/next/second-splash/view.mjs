import * as T from "/vendor/three-160.module.js";
import { breakers } from "./breakers.mjs";
import { plumes } from "./plumes.mjs";
import { closer, lens, sinks } from "./lens.mjs";
import { pace } from "./pace.mjs";
import { STEP } from "../../kit/run.mjs";
import { LIFE } from "./water.mjs";
import { ocean } from "./sea.mjs";
import { flier } from "./fish.mjs";
import { sight } from "./sight.mjs";
import { meals, rest, shoal } from "./shoal.mjs";
import { leader as ahead } from "./figures.mjs";
import { resting } from "./rival.mjs";
import { room } from "./daily.mjs";
import { fry } from "./fry.mjs";
import { reflection } from "./reflection.mjs";
import { spray } from "./spray.mjs";
import { slipstreams } from "./silk.mjs";
import { prize } from "./prize.mjs";
import { hush } from "./hush.mjs";
import { coming, SOON } from "./coming.mjs";
import { strikes } from "./raid.mjs";
import { title } from "./name.mjs";
import { look } from "./looks.mjs";
import { coats, night } from "./coats.mjs";
import { caller, moves } from "./caller.mjs";
import { proud } from "./proud.mjs";
import { nests } from "./nests.mjs";
import { firsts } from "./firsts.mjs";

// Where gold is carried everybody has to see at a glance who has it, so all are
// LARGE there, and in a robbery a rival is about as large as White.
const BEHIND = .3, LARGE = 1.35, CLOSE = 1.25;

export function createView(canvas, params, calm = false) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = Array.from({ length: 6 }, (_, i) => flier(i)), kind = params.get("lens");
  const near = new T.Scene(), breaking = breakers(), rolls = plumes();
  const white = new T.Scene(), marked = new T.Scene(), gold = prize(fish, calm), quiet = hush(calm), warned = coming();
  near.add(breaking.mesh, rolls.mesh);
  near.add(...fish.slice(1).map(b => b.root));
  white.add(fish[0].root);
  // The next rival, seen through a porthole at the end of a race.
  const guest = flier(1), glory = proud(), shine = coats[0].clone(), was = coats[0].clone();
  guest.root.visible = false;
  // The homes lie on the shore, below everybody. Robbed gold crosses above.
  const bays = nests(fish, calm), shore = new T.Scene(), crown = new T.Scene();
  shore.add(bays.group); crown.add(bays.top);
  const behind = new T.Scene();
  behind.add(glory.mesh);
  white.add(guest.root, gold.group);
  scene.add(...fish.map(b => b.mirror));
  renderer.autoClear = false;
  const school = fry(), light = reflection(), mist = spray(), trails = slipstreams();
  const budget = pace(), guide = sight();
  scene.add(sea.mesh, school.group, light.group, mist.points, trails.mesh);
  // The best race of the day, drawn only while there is one. It is made when
  // it is first asked for, so nobody else waits for it.
  const deep = new T.Scene(), faint = { value: 0 };
  const from = caller(context, calm);
  let ghost = null, making = null, ghostly = null;
  const name = title(calm), above = new T.Scene();
  above.add(name.group);
  const early = firsts(renderer, [scene, near, white, above, behind, shore, crown]);
  let x, y, targets = [], next = 0, passer = null, followed = null;
  // Whose number stands beside White's: he keeps his full colour, and the
  // other rivals wear theirs a little darker, unless they have or lose gold now.
  let front = 1; const shade = fish.map(() => 0);
  function shades(s, busy) {
    front = s.score.some(n => n) ? ahead(s.score, front) : 1;
    shade.forEach((k, i) => { const goal = i && !s.home && i !== front && s.score.length > 2 && s.score[front] && !busy(i) ? BEHIND : 0; shade[i] = calm ? goal : k + (goal - k) * .1; });
  }
  function clean(s) {
    guide.reset(); mist.reset(s); trails.reset(); rolls.reset(); gold.reset(); bays.reset(); quiet.reset(); warned.reset();
    fish.forEach((b, i) => b.reset(s.players[i], s.level, s.players.length, !s.home ? 1 : i && s.level > 1 ? s.level > 3 ? 1.5 : 1.7 : LARGE));
  }
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const cap = Math.sqrt(1400000 / (w * h));
    renderer.setPixelRatio(Math.min(budget.detail.density, devicePixelRatio || 1, cap));
    renderer.setSize(w, h, false);
    sea.size(renderer, budget.detail);
  }
  size(); window.addEventListener("resize", size);
  // Who lies under another cannot be seen. So in a robbery the robbed one is
  // drawn beside the robber until they are apart, and a rival larger.
  function stand(root, { who, from, gap, away, k }, i, players) {
    if (i === from) {
      const more = Math.max(0, gap - Math.hypot(players[who].x - players[from].x, players[who].y - players[from].y));
      root.position.x -= more * away.x; root.position.y -= more * away.y;
    }
    root.scale.multiplyScalar(1 + (i ? CLOSE / fish[i].size - 1 : 0) * k);
  }
  return {
    // The race stood still, and what happens on the glass went on.
    hold(seconds) { bays.hold(seconds / STEP); },
    // The phone took all pictures away.
    lost() { from.lost(); },
    prepare(s) {
      // Include the shadow, the first boost and the colours of the
      // instanced fry, even though some are hidden until the first leap.
      school.draw(s, 0, null, canvas.height);
      gold.show();
      return Promise.all([
        sea.prepare(renderer, camera),
        renderer.compileAsync(scene, camera),
        renderer.compileAsync(near, camera),
        renderer.compileAsync(white, camera),
        renderer.compileAsync(above, camera),
        renderer.compileAsync(behind, camera),
        renderer.compileAsync(shore, camera),
      ]).then(() => { early.watch(); });
    },
    performance: budget.read,
    get slow() { return guide.slow; },
    screen({ x, y }) {
      const p = new T.Vector3(x, -y, 0).project(camera);
      return { x: (1 + p.x) * canvas.clientWidth / 2, y: (1 - p.y) * canvas.clientHeight / 2 };
    },
    // Where somebody holds a catch, on the glass.
    mouth(who) {
      const p = gold.lips(who, new T.Vector3()).project(camera);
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
    // it: who comes by in the deep, or null. gone: the seconds since it was followed.
    visit(it, gone = null) { passer = it; followed = gone; },
    // Whether whoever came by can also come up.
    get awaited() { return from.ready(() => renderer.resetState()); },
    // The rivals a lift would hit now.
    get targets() { return targets; },
    get named() { return name.up; },
    // gift: the look is new, and shows when the fish stands close.
    wear(style, gift = false) { was.copy(coats[0]); look(fish[0], style, gift); if (!gift) was.copy(coats[0]); },
    meet(who) { guest.wear(coats[who], 1, 1); },
    // The race that has just ended was the last one of its tide.
    leave(tide) { next = tide; },
    reset(s, upcoming, named = false, tide = 1) {
      next = 0;
      name.reset(named);
      x = s.players[0].x; y = s.players[0].y;
      sea.reset(s, upcoming, tide);
      clean(s);
    },
    // The same race goes on from an earlier moment.
    again(s) { x = s.players[0].x; y = s.players[0].y; clean(s); },
    // The winning catch has been seen again, so it does not jump once more.
    settle() { gold.reset(); },
    tick(s) {
      x += (s.players[0].x - x) * .065; y += (s.players[0].y - y) * .065;
      guide.tick(s);
      name.tick(s);
      fish.forEach((b, i) => b.tick(s.players[i], s.tick, s.players, i ? 0 : rest(s), shoal(s), !!s.players[i] && resting(s, i)));
      if (ghost && ghostly) ghost.tick(ghostly.s.players[0], ghostly.s.tick, []);
      rolls.tick(s);
      gold.tick(s); bays.tick(s);
      quiet.tick(s);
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
    draw(s, time, after = 0, waiting = 0, fraction = 0, podium = null, close = null) {
      const f = s.players[0];
      const aspect = canvas.clientWidth / canvas.clientHeight || 1;
      lens(camera, kind, x, y, aspect, canvas.clientHeight);
      if (close) closer(camera, close.places(s).map(p => new T.Vector3(p.x, -p.y, 0)), close.k, canvas.clientWidth, canvas.clientHeight); else if (followed) sinks(camera, moves(0, followed, calm).sunk, canvas.clientWidth, canvas.clientHeight); else if (camera.view) camera.clearViewOffset();
      // Let the last waves finish after the score has settled.
      const tick = s.tick + after / STEP;
      const water = after ? { ...s, tick, waves: s.waves.filter(w => tick - w.tick <= LIFE) } : s;
      camera.updateMatrixWorld();
      const seen = guide.read(s), { leader, claims } = seen, aim = close ? null : seen.aim;
      targets = seen.targets;
      if (next && podium) sea.leave(next, podium.t);
      const w = canvas.clientWidth, h = canvas.clientHeight, sunk = followed ? moves(0, followed, calm).sunk : 0;
      sea.visit(passer?.swim === undefined ? null : passer, camera, aspect);
      if (waiting) sea.first();
      // What stands in full colour concerns White now: his own wave, or one that is about to reach him.
      // No wave takes gold where it is carried home, so there the waves of others all stay faint.
      const soon = close || s.home ? null : warned.read(s, aim), still = quiet.at(tick, night.value), coup = s.home ? bays.focus(tick) : null;
      sea.draw(water, time, renderer, camera, waiting, aim, soon, Math.max(still.k, coup ? .78 * coup.k : 0, s.home ? .6 * bays.dark(tick) : 0), strikes(water, gold.moves));
      const pulse = guide.pulse(tick + fraction);
      shades(s, i => targets.some(t => t.who === i) || gold.has(i) || meals(s).some(m => m.who === i));
      fish.forEach((b, i) => {
        const mine = coup && (i === coup.who || i === coup.from);
        const target = targets.find(t => t.who === i) ?? (mine && coup.k > .3 ? { who: i, take: false } : undefined);
        // Who comes by looks past a beaten White, not through him.
        if (!i) { const group = passer?.up !== undefined && podium && !podium.stand[0] ? near : white; if (b.root.parent !== group) group.add(b.root); }
        if (i) {
          const group = podium?.stand[i] > 0 ? white : target || s.splash?.who === i || s.splash?.from === i ? marked : near;
          if (b.root.parent !== group) group.add(b.root);
        }
        b.hush(Math.max(shade[i], !still.k || still.part(i) ? 0 : still.k, coup && !mine ? .8 * coup.k : 0));
        b.draw(s.players[i], tick, time, camera, aspect, target, s.splash, pulse);
        if (mine) stand(b.root, coup, i, s.players);
      });
      this.podium(podium && sunk ? { ...podium, hero: { ...podium.hero, y: podium.hero.y - sunk * h }, next: { ...podium.next, y: podium.next.y - sunk * h } } : podium, time);
      bays.draw(s, tick, time, canvas.height / canvas.width, camera.position, Math.max(0, ...podium?.stand ?? []));
      gold.jumping = who => bays.jumping(who, tick);
      gold.draw(s, tick, time, canvas.height, !!podium?.stand.some(k => k > 0));
      school.draw(s, time, aim?.hit, canvas.height, leader, claims);
      mist.draw(s, canvas.height, after);
      trails.draw(s, after);
      if (aim) light.draw(f, aim, time, renderer.getPixelRatio(), waiting, !!s.home);
      else light.group.visible = false;
      breaking.draw(s.home ? null : soon ? { ...soon, dir: soon.side, peak: 15, push: soon.kind === "push", from: SOON } : aim?.face?.wave.who ? null : aim?.face, s.tick);
      rolls.draw(s, after);
      renderer.clear();
      if (waiting) early.next();
      renderer.render(scene, camera);
      name.draw(tick + fraction, time, this.screen(f), canvas.clientWidth, canvas.clientHeight, renderer.getPixelRatio());
      if (name.group.visible) renderer.render(above, camera);
      renderer.clearDepth();
      if (ghost && ghostly && !close) {
        // It gives way to whoever is there, and leaves when its race is over.
        const g = ghostly.s.players[0], clear = room(g, s);
        faint.value += ((s.over || ghostly.over ? 0 : clear) - faint.value) * (calm ? 1 : .14);
        if (faint.value > .01) { ghost.draw(g, ghostly.s.tick, time, camera, aspect); renderer.render(deep, camera); }
      }
      if (bays.group.visible) { renderer.render(shore, camera); renderer.clearDepth(); }
      renderer.render(near, camera);
      // At a crowded landing another fish can roll right through the
      // camera. The nose you control always stays above the whole pile.
      if (marked.children.length) {
        renderer.clearDepth();
        renderer.render(marked, camera);
      }
      if (glory.mesh.visible) renderer.render(behind, camera);
      const guest = passer?.up !== undefined && podium && this.awaited && (() => { from.draw(podium.guest, passer, followed, time, w, h, canvas); renderer.resetState(); });
      // While it waits it is behind the winner, and then it comes past.
      if (guest && !followed) guest();
      renderer.clearDepth();
      renderer.render(white, camera);
      if (bays.top.visible) { renderer.clearDepth(); renderer.render(crown, camera); }
      if (guest && followed) guest();
      return aim;
    },
  };
}
