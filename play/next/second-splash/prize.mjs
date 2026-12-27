import * as T from "/vendor/three-160.module.js";
import { clamp, mix } from "../../kit/run.mjs";
import { carried } from "./card.mjs";
import { shine } from "./fry.mjs";
import { FALL, flown, GULP, hoard, JUMP } from "./hoard.mjs";

// A catch, from the bite until it leaves for the score. Whoever has it holds
// it across the mouth, White and every rival alike: one gold fish, or two one
// behind the other for a catch that counts twice. A stolen one jumps over to
// the thief. One that is only knocked loose falls away.
const SEATS = 6, MOUTH = [2.75, 4.05], TAIL = 14, WIDE = 1.25;

export function prize(fish, calm = false) {
  const it = shine(SEATS * 3 + 8), { group, fish: gold, light } = it, what = hoard();
  const ribbon = new T.BufferGeometry(), corners = new T.BufferAttribute(new Float32Array(TAIL * 18), 3).setUsage(T.DynamicDrawUsage);
  ribbon.setAttribute("position", corners);
  const trail = new T.Mesh(ribbon, new T.MeshBasicMaterial({ color: 0xffc62b, transparent: true, opacity: .8, side: T.DoubleSide, depthTest: false, depthWrite: false }));
  trail.frustumCulled = false; trail.renderOrder = -1;
  group.add(trail);
  const seat = new T.Object3D(), mouth = new T.Vector3(), place = new T.Vector3(), before = new T.Vector3(), start = new T.Vector3(), over = new T.Vector3(), white = new T.Color();
  const world = new T.Matrix4();
  // big: the size of the gold on White. On a rival it is a little smaller, but never too small to see.
  const size = who => who ? 1.24 / fish[who].size : 1.54;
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
  // One bow from mouth to mouth, on the side of the middle of the sea.
  function bow(t, out) {
    const e = 1 - t;
    return out.set(e * e * start.x + 2 * e * t * over.x + t * t * mouth.x, e * e * start.y + 2 * e * t * over.y + t * t * mouth.y, 3);
  }
  function jump(m, age) {
    start.set(m.start.x, -m.start.y, 3); lips(m.who, mouth);
    const dx = mouth.x - start.x, dy = mouth.y - start.y, x = .5 * (mouth.x + start.x), y = .5 * (mouth.y + start.y);
    const side = -dy * x + dx * y > 0 ? -1 : 1, bend = .34;
    over.set(x - dy * bend * side, y + dx * bend * side, 3);
    const k = flown(age), tail = Math.max(0, k - .5);
    bow(k, place); bow(Math.max(0, k - .02), before);
    seat.position.copy(place); seat.rotation.set(0, 0, Math.atan2(place.y - before.y, place.x - before.x)); seat.scale.setScalar(2); seat.updateMatrix();
    put(seat.matrix, 1.5, 1);
    for (let i = 0; i < TAIL; i++) {
      const edge = [i, i + 1].map(j => {
        const t = mix(tail, k, j / TAIL), w = WIDE * (j / TAIL) ** 1.4;
        bow(t, place); bow(Math.max(0, t - .02), before);
        const l = Math.hypot(place.x - before.x, place.y - before.y) || 1, nx = -(place.y - before.y) / l * w, ny = (place.x - before.x) / l * w;
        return [place.x - nx, place.y - ny, place.x + nx, place.y + ny];
      }), [a, b] = edge;
      [[a[0], a[1]], [a[2], a[3]], [b[0], b[1]], [b[0], b[1]], [a[2], a[3]], [b[2], b[3]]].forEach(([px, py], c) => corners.setXYZ(6 * i + c, px, py, 2.9));
    }
    corners.needsUpdate = true; trail.visible = true;
  }
  function fall(m, age) {
    const k = age / FALL, r = Math.hypot(m.start.x, m.start.y) || 1, down = 7 * k * k;
    seat.position.set(m.start.x * (1 + down / r), -m.start.y * (1 + down / r), 3);
    seat.rotation.set(0, 0, 9 * k); seat.scale.setScalar(1.6 * (1 - k * k)); seat.updateMatrix();
    put(seat.matrix, 1.1);
  }
  return { group, lips,
    reset: what.reset, tick: what.tick,
    // Everything that is drawn once in a race, for the graphics card to know it.
    show() { gold.count = 0; put(world.identity(), 1); trail.visible = group.visible = true; light.points.geometry.setDrawRange(0, 1); },
    draw(s, tick, time, height, hidden) {
      gold.count = 0; trail.visible = false;
      group.visible = !hidden;
      if (hidden) return;
      const held = s.players.map((f, who) => { fish[who].body.updateWorldMatrix(true, false); return Math.min(MOUTH.length, carried(s, who)); });
      for (const m of what.moves) {
        const age = tick - m.tick;
        if (m.kind === "jump" && age < JUMP && !calm) jump(m, age);
        else if (m.kind === "jump") hold(m.who, 0, time, 1 - clamp((age - JUMP) / GULP, 0, 1));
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
