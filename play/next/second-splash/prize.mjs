import * as T from "/vendor/three-160.module.js";
import { clamp, mix } from "../../kit/run.mjs";
import { carried } from "./card.mjs";
import { shine } from "./fry.mjs";
import { FALL, flown, GULP, hoard } from "./hoard.mjs";
import { coats } from "./coats.mjs";
import { home } from "./raid.mjs";

// A catch, from the bite until it leaves for the score. Whoever has it holds
// it across the mouth, White and every rival alike: one gold fish for
// every point, one behind the other. A stolen one rides home to
// the thief on the wave that shook it loose. One that is only knocked loose falls away.
const SEATS = 6, MOUTH = [2.75, 4.05, 5.35, 6.65, 7.95], TAIL = 14, WIDE = 2.1, WAKE = 2.8, HOME = 1.3;
// How the light falls off across the way: the place, and how much is there.
const ACROSS = [[-1, 0], [-.45, .22], [0, 1], [.45, .22], [1, 0]];

export function prize(fish, calm = false) {
  const it = shine(SEATS * MOUTH.length + 8), { group, fish: gold, light } = it, what = hoard();
  // Light along the way home: the wake of the wave in the colour of the thief,
  // and the trail of the gold on it. Bright in the middle, nothing at the edges.
  function ribbon(parts, order) {
    const N = ACROSS.length, shape = new T.BufferGeometry(), index = [];
    const field = size => new T.BufferAttribute(new Float32Array((parts + 1) * N * size), size).setUsage(T.DynamicDrawUsage), corners = field(3), glow = field(4);
    for (let i = 0; i < parts; i++) for (let c = 0; c < N - 1; c++) { const p = N * i + c; index.push(p, p + 1, p + N, p + 1, p + N + 1, p + N); }
    shape.setAttribute("position", corners); shape.setAttribute("color", glow); shape.setIndex(index);
    const mesh = new T.Mesh(shape, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, forceSinglePass: true, depthTest: false, depthWrite: false }));
    mesh.frustumCulled = false; mesh.renderOrder = order; group.add(mesh);
    // From one part of the way to another. look(j): half its width there and its light, j from 0 to 1.
    return { mesh, lay(way, from, to, color, look, z) {
      for (let i = 0; i <= parts; i++) {
        const j = i / parts, t = mix(from, to, j), p = way(t), q = way(t - .01), r = way(t + .01), l = Math.hypot(r.x - q.x, r.y - q.y) || 1, { wide, light } = look(j);
        const nx = (r.y - q.y) / l * wide, ny = (r.x - q.x) / l * wide;
        ACROSS.forEach(([out, k], c) => { corners.setXYZ(N * i + c, p.x + out * nx, -p.y + out * ny, z); glow.setXYZW(N * i + c, color.r, color.g, color.b, k * light); });
      }
      corners.needsUpdate = glow.needsUpdate = true; mesh.visible = true;
    } };
  }
  const wake = ribbon(48, -2), trail = ribbon(TAIL, -1), dye = new T.Color(), amber = new T.Color(0xffa814);
  const seat = new T.Object3D(), mouth = new T.Vector3(), white = new T.Color();
  const world = new T.Matrix4();
  // big: the size of the gold on White. On a rival it is a little smaller, but never too small to see.
  // Where it is carried home it is what the race is about, and larger.
  let more = 1;
  const size = who => more * (who ? 1.24 / fish[who].size : 1.54);
  function put(matrix, glow, spark = .3) {
    const j = gold.count++;
    gold.setMatrixAt(j, matrix); gold.setColorAt(j, white.setRGB(glow, 0, 0));
    light.position.setXYZ(j, matrix.elements[12], matrix.elements[13], matrix.elements[14] - .59);
    light.shine.setXYZ(j, glow, spark, 0);
  }
  // The j-th gold fish in a mouth. k: how much of it is still there.
  function hold(who, j, time, k = 1) {
    const { body } = fish[who], big = size(who) * k;
    seat.position.set(0, MOUTH[j] + .1 * Math.sin(time * 9 + who), .95);
    seat.rotation.set(0, 0, (j ? .16 : -.1) + .07 * Math.sin(time * 9 + who + j)); seat.scale.setScalar(big); seat.updateMatrix();
    put(world.multiplyMatrices(body.matrixWorld, seat.matrix), 1.2 + .25 * Math.sin(time * 6 + j) ** 2, .5 + .5 * Math.sin(time * 6 + 2 * j) ** 8);
  }
  const lips = (who, out) => out.set(0, MOUTH[0], .95).applyMatrix4(fish[who].body.matrixWorld);
  // The gold rides the wake of the wave that shook it loose. The way still before it stays lit.
  function ride(m, age) {
    lips(m.who, mouth);
    const way = home(m.way, { x: mouth.x, y: -mouth.y }), k = calm ? 0 : flown(age, m.last), come = calm ? 1 : clamp(age / 4, 0, 1);
    wake.lay(way, k, mix(k, 1, come), dye.copy(coats[m.who]).lerp(white.setRGB(1, 1, 1), .15), j => { const far = mix(k, 1, j); return { wide: WAKE * (1 - .6 * far * far), light: (.72 - .4 * far * far) * clamp(9 * (1 - j), 0, 1) }; }, 2.8);
    if (calm) return hold(m.who, 0, 0);
    const p = way(k), q = way(k - .01), r = way(k + .01);
    seat.position.set(p.x, -p.y, 3); seat.rotation.set(0, 0, Math.atan2(q.y - r.y, r.x - q.x)); seat.scale.setScalar(2.2); seat.updateMatrix();
    put(seat.matrix, 1.5, 1);
    trail.lay(way, Math.max(0, k - .3), k, amber, j => ({ wide: WIDE * j ** .7, light: .95 * j }), 2.9);
  }
  function fall(m, age) {
    const k = age / FALL, r = Math.hypot(m.start.x, m.start.y) || 1, down = 7 * k * k;
    seat.position.set(m.start.x * (1 + down / r), -m.start.y * (1 + down / r), 3);
    seat.rotation.set(0, 0, 9 * k); seat.scale.setScalar(1.6 * (1 - k * k)); seat.updateMatrix();
    put(seat.matrix, 1.1);
  }
  return { group, lips, get moves() { return what.moves; },
    reset: what.reset, tick: what.tick,
    // Whether somebody has just lost gold, or gets it now.
    has: who => what.moves.some(m => m.who === who || m.robbed === who),
    // Everything that is drawn once in a race, for the graphics card to know it.
    show() { gold.count = 0; put(world.identity(), 1); wake.mesh.visible = trail.mesh.visible = group.visible = true; light.points.geometry.setDrawRange(0, 1); },
    draw(s, tick, time, height, hidden) {
      gold.count = 0; wake.mesh.visible = trail.mesh.visible = false; more = s.home ? HOME : 1;
      group.visible = !hidden;
      if (hidden) return;
      const held = s.players.map((f, who) => { fish[who].body.updateWorldMatrix(true, false); return this.jumping?.(who) ? 0 : Math.min(MOUTH.length, carried(s, who)); });
      for (const m of what.moves) {
        const age = tick - m.tick;
        if (m.kind === "jump" && age < m.last) ride(m, age);
        else if (m.kind === "jump") hold(m.who, 0, time, 1 - clamp((age - m.last) / GULP, 0, 1));
        else if (m.kind === "fall") { if (age < FALL) fall(m, age); }
        else if (!held[m.who]) for (let j = 0; j < m.many; j++) hold(m.who, j, time, 1 - clamp(age / GULP, 0, 1));
      }
      held.forEach((many, who) => { for (let j = 0; j < many; j++) hold(who, j, time); });
      group.visible = gold.count > 0;
      light.height.value = height; light.points.geometry.setDrawRange(0, gold.count);
      light.position.needsUpdate = light.shine.needsUpdate = gold.instanceMatrix.needsUpdate = gold.instanceColor.needsUpdate = true;
    },
  };
}
