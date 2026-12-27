// The picture of the rule in carry.mjs. Everybody has a home on the shore in
// his colour, with an empty place for each gold that he still needs. And gold
// that is robbed crosses from beak to beak, in front of everybody.
import * as T from "/vendor/three-160.module.js";
import { clamp, mix } from "../../kit/run.mjs";
import { coats } from "./coats.mjs";
import { shine } from "./fry.mjs";
import { goal, WIN } from "./shoal.mjs";
import { R } from "./water.mjs";

// Ticks. FLY: gold goes from the beak to its place. In a robbery it WAITs in
// the robbed beak so that everybody sees whose it was, and has crossed at JUMP.
// The BAND behind it fades. At STILL the robbed one starts to spin, until SPIN,
// and at the same time the two draw together again, for BACK.
const FLY = 34, WAIT = 14, JUMP = 46, BAND = 84, STILL = 60, SPIN = 112, BACK = 60, SHORT = 46, KEPT = 120;
// Metres between the two in a robbery, and between two places at home.
const HOME = 2.3, APART = 29, STEP = 5.4, LANES = 6, PIECES = 28, BENDS = 20;
// The light of a home: metres outside the shore, and how strong there.
// Outside it goes on as a tray in his colour, so that the gold on it is his.
const GLOW = [[-10, 0], [-6, .16], [-2.2, .42], [-.4, .95], [.5, .95], [1.5, .42], [6.2, .36], [8.2, 0]];
// Metres that the light reaches further in when gold has come home, and as
// flames when he needs only one more. BEGIN, NEXT: ticks after the first leap
// until White's places light up, one after the other. ALARM: ticks for which
// the sea goes dark around the home of whoever needs only one more now.
const FLARE = 16, FLAME = 9, BEGIN = 70, NEXT = 20, ALARM = 110;

const glass = more => new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, ...more });
const ease = t => t * t * (3 - 2 * t);
function lay(mesh, order) {
  mesh.renderOrder = order; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}

// A strip of so many pieces across, each with the same few points along it.
function strip(pieces, points, material, coloured) {
  const shape = new T.BufferGeometry(), index = [], n = (pieces + 1) * points;
  shape.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * n), 3));
  if (coloured) shape.setAttribute("color", new T.BufferAttribute(new Float32Array(4 * n), 4));
  for (let a = 0; a < pieces; a++) for (let b = 0; b < points - 1; b++) {
    const p = points * a + b;
    index.push(p, p + 1, p + points, p + 1, p + points + 1, p + points);
  }
  shape.setIndex(index);
  return new T.Mesh(shape, material);
}

// From the robbed one to the robber on the glass, a little across, so that
// neither hides the other. At the rim it leads to the middle.
function between(o, f) {
  let x = o.x - f.x, y = f.y - o.y;
  if (Math.hypot(x, y) < .5) x = f.vy || 1;
  x = Math.sign(x) || 1;
  if (Math.abs(f.x - x * APART) > 27) x = Math.sign(f.x) || 1;
  y = .45 * Math.sign(-f.y || 1);
  const far = Math.hypot(x, y);
  return { x: x / far, y: y / far };
}

export function nests(fish, calm = false) {
  const group = new T.Group(), top = new T.Group(), round = new T.RingGeometry(.8, 1, 56);
  const homes = Array.from({ length: LANES }, () => lay(strip(PIECES, GLOW.length, glass({ vertexColors: true, side: T.DoubleSide }), true), 5));
  const cups = lay(new T.InstancedMesh(new T.RingGeometry(.72, 1.2, 24), glass({ opacity: .95 }), LANES * WIN), 6);
  const rings = Array.from({ length: 10 }, () => lay(new T.Mesh(round, glass()), 8));
  const bands = [0, 1, 2].map(() => lay(strip(BENDS, 2, glass({ side: T.DoubleSide })), 8));
  const kept = shine(LANES * WIN + 6), leap = shine(4), seat = new T.Object3D(), tint = new T.Color();
  for (const { fish: gold, light } of [kept, leap]) {
    gold.renderOrder = 9; light.points.renderOrder = 7;
    gold.material.depthTest = light.points.material.depthTest = false;
    gold.setColorAt(0, tint);
  }
  cups.setColorAt(0, tint); cups.visible = true;
  group.add(...homes, cups, ...rings, kept.group);
  top.add(...bands, leap.group);
  group.visible = top.visible = false;

  // While the race stands still the gold flies on, so ages count that too.
  // stay: 1 in a race, 0 once the winner stands at the glass, where the words lie.
  // begun: the tick of White's first leap. alarm: the last time that somebody came to need only one more.
  let moves = [], held = 0, stay = 1, begun = null, alarm = null;
  const aged = (m, tick) => tick - m.tick + held - m.held;
  const robberies = tick => moves.filter(m => m.robbed && aged(m, tick) >= 0);

  function put({ fish: gold, light }, x, y, turn, size, glow, spark) {
    const j = gold.count++;
    seat.position.set(x, y, 3); seat.rotation.set(0, 0, turn); seat.scale.setScalar(size * stay); seat.updateMatrix();
    gold.setMatrixAt(j, seat.matrix); gold.setColorAt(j, tint.setRGB(glow, 0, 0));
    light.position.setXYZ(j, x, y, 2.4); light.shine.setXYZ(j, glow * stay, spark * stay, 0);
  }
  function sent({ fish: gold, light }, height) {
    light.height.value = height;
    light.points.geometry.setDrawRange(0, gold.count);
    light.position.needsUpdate = light.shine.needsUpdate = gold.instanceMatrix.needsUpdate = gold.instanceColor.needsUpdate = true;
  }
  function ring(x, y, size, t, colour) {
    const free = rings.find(r => !r.visible);
    if (!free || t >= 1) return;
    free.visible = true; free.position.set(x, y, 3); free.scale.setScalar(size);
    free.material.opacity = 1 - t; free.material.color.copy(colour);
  }
  function beak(who) {
    fish[who].root.updateWorldMatrix(true, true);
    return new T.Vector3(0, 2.75, .95).applyMatrix4(fish[who].body.matrixWorld);
  }

  // Brighter for whoever carries, and when gold has just come home.
  function home(s, i, tick, time) {
    const mesh = homes[i], { position, color } = mesh.geometry.attributes, points = GLOW.length;
    const last = moves.findLast(m => !m.robbed && m.who === i), age = last ? aged(last, tick) : Infinity;
    const carries = s.held.some(h => h.who === i), beat = 1.25 + (calm ? 0 : .35 * Math.sin(time * 7));
    // It flashes as the gold arrives. Who needs only one more has a fire, highest while he carries it.
    const flash = age < FLY ? 0 : clamp(1 - (age - FLY) / 56, 0, 1), fire = s.score[i] < goal(s) - 1 || age < FLY ? 0 : carries ? 1.7 : 1;
    const bright = Math.max(carries ? beat : .72, fire && 1.1 + .4 * fire) + 1.6 * flash;
    if (flash && !calm) ring(Math.sin(s.home.at[i]) * (R - 2), -Math.cos(s.home.at[i]) * (R - 2), 6 + 17 * (1 - flash ** 2), 1 - flash, coats[i]);
    for (let a = 0; a <= PIECES; a++) {
      const u = 2 * a / PIECES - 1, at = s.home.at[i] + u * s.home.door / R, edge = 1 - u ** 6;
      const lick = calm ? .6 : .5 + .3 * Math.sin(11 * u + 6.1 * time + i) + .2 * Math.sin(23 * u - 9.7 * time);
      const deep = edge * (FLARE * flash + FLAME * fire * (.35 + lick));
      GLOW.forEach(([rim, glow], b) => {
        // Only the inner half reaches out into the water.
        const reach = b < 3 ? deep * [1, .62, .22][b] : 0, out = rim - reach, light = glow + (b && reach ? .3 * Math.max(flash, Math.min(1, fire)) : 0);
        const n = points * a + b, { r, g, b: blue } = coats[i];
        position.setXYZ(n, Math.sin(at) * (R + out), -Math.cos(at) * (R + out), 1);
        color.setXYZW(n, r, g, blue, stay * clamp(light * bright * (out ? edge : 1), 0, 1));
      });
    }
    position.needsUpdate = color.needsUpdate = true;
  }
  const GOLD = new T.Color(1, .82, .3);
  function places(s, i, tick, eye) {
    for (let j = 0; j < goal(s); j++) {
      const a = s.home.at[i] + (j - (goal(s) - 1) / 2) * STEP / R;
      // The sides of a tall picture cut the shore, so there it stands further in.
      const r = Math.min(R + 3.6, 36.8 / Math.max(.01, Math.abs(Math.sin(a))));
      const x = Math.sin(a) * r, y = -Math.cos(a) * r, turn = a + Math.PI / 2;
      const size = clamp(Math.hypot(x - eye.x, y - eye.y, eye.z) / 44, 1, 2.1);
      const m = moves.find(m => !m.robbed && m.who === i && j >= m.from && j < m.to), age = m ? aged(m, tick) : Infinity;
      if (age < FLY) {
        const t = 1 - (1 - age / FLY) ** 2;
        put(kept, mix(m.x, x, t), mix(m.y, y, t), turn + 2 * Math.PI * t, mix(2.1, HOME * size, t) + 1.9 * size * Math.sin(Math.PI * t), 1.6, 1);
      }
      if (j < s.score[i] && age >= FLY) {
        const pop = 1 + .7 * Math.sin(Math.PI * clamp((age - FLY) / 14, 0, 1));
        put(kept, x, y, turn, HOME * pop * size, 1.4, .5);
      } else {
        // How many it takes: White's own light up in turn when the race begins.
        const lit = i || begun === null ? -1 : (tick - begun - BEGIN - NEXT * j) / 30, pop = lit > 0 && lit < 1 ? Math.sin(Math.PI * lit) : 0;
        seat.position.set(x, y, 2); seat.rotation.set(0, 0, 0); seat.scale.setScalar(size * stay * (1 + .8 * pop)); seat.updateMatrix();
        cups.setMatrixAt(cups.count, seat.matrix); cups.setColorAt(cups.count++, tint.copy(coats[i]).lerp(GOLD, pop));
        if (pop) ring(x, y, size * (1.5 + 5 * lit), lit, GOLD);
      }
      const t = (age - FLY + 4) / 34;
      if (t >= 0 && t < 1) ring(x, y, size * (1.5 + 5 * (1 - (1 - t) ** 2)), t, GOLD);
    }
  }
  function robbery(m, age, band) {
    // Who was robbed goes head over tail once: the loss is seen on him too.
    const start = m.big ? STILL : WAIT, end = m.big ? SPIN : STILL;
    if (age < end && !calm) fish[m.from].body.rotateZ(2 * Math.PI * clamp((age - start) / (end - start), 0, 1) ** .7);
    if (age >= BAND) return;
    if (age < STILL || !m.at) m.at = beak(m.from);
    const a = m.at, b = beak(m.who), dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, high = 4 + .4 * far;
    const on = t => ({ x: a.x + dx * t - dy / far * high * t * (1 - t), y: a.y + dy * t + dx / far * high * t * (1 - t) });
    const t = clamp((age - WAIT) / (JUMP - WAIT), 0, 1), to = ease(t), { position } = band.geometry.attributes;
    band.visible = true; band.material.color.copy(coats[m.who]);
    band.material.opacity = .85 * clamp((BAND - age) / 24, 0, 1);
    for (let k = 0; k <= BENDS; k++) {
      const p = on(to * k / BENDS), q = on(to * k / BENDS + .01), l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const w = (.25 + .75 * k / BENDS) * (m.big ? 1.5 : 1) / l, x = (q.y - p.y) * w, y = (q.x - p.x) * w;
      position.setXYZ(2 * k, p.x - x, p.y + y, 2.8); position.setXYZ(2 * k + 1, p.x + x, p.y - y, 2.8);
    }
    position.needsUpdate = true;
    if (age < JUMP) {
      const p = on(to), q = on(to + .02);
      put(leap, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), m.big ? 3.6 + 2 * Math.sin(Math.PI * t) : 3.4, 1.8, 1);
    }
    if (!m.big) ring(m.x, m.y, 2.5 + 6 * (1 - (1 - clamp(age / SHORT, 0, 1)) ** 3), age / SHORT, coats[m.who]);
  }

  return {
    group, top,
    // All of it, hidden or not, for as long as the shaders are asked for.
    show(ask) {
      const parts = [...homes, ...rings, ...bands], was = parts.map(m => m.visible);
      parts.forEach(m => { m.visible = true; });
      group.visible = top.visible = true;
      const asked = ask();
      parts.forEach((m, i) => { m.visible = was[i]; });
      group.visible = top.visible = false;
      return asked;
    },
    reset() { moves = []; held = 0; begun = alarm = null; },
    // The race stood still for so many ticks.
    hold(ticks) { held += ticks; },
    // The robbery of or by White that all others step back for. k: how far they
    // do. gap: metres that the robbed one is drawn away from the robber.
    focus(tick) {
      const m = robberies(tick).findLast(m => m.big), age = m ? aged(m, tick) : Infinity;
      if (age > STILL + BACK) return null;
      const left = STILL + BACK - age;
      return { ...m, k: Math.min(clamp(age / 5, 0, 1), clamp(left / 45, 0, 1)), gap: APART * Math.min(clamp(age / 8, 0, 1), clamp(left / 25, 0, 1)) };
    },
    // How dark the sea is because somebody needs only one more now, 0 to 1.
    dark(tick) {
      const age = alarm === null ? Infinity : tick - alarm;
      return age < ALARM ? Math.min(clamp(age / 14, 0, 1), clamp((ALARM - age) / 40, 0, 1)) : 0;
    },
    // Gold that is still crossing isn't in the new beak yet.
    jumping: (who, tick) => robberies(tick).some(m => m.who === who && aged(m, tick) < JUMP),
    tick(s) {
      moves = moves.filter(m => aged(m, s.tick) < KEPT);
      for (const e of s.events) {
        if (e.kind === "leap" && !e.who) begun ??= s.tick;
        if (e.kind === "scatter" && e.home && s.score[e.who] === goal(s) - 1) alarm = s.tick;
        const it = { held, tick: s.tick, who: e.who, x: e.x, y: -e.y };
        if (e.kind === "scatter" && e.home) moves.push({ ...it, from: s.score[e.who] - (e.second ? 2 : 1), to: s.score[e.who] });
        if (e.kind === "rob") moves.push({ ...it, robbed: true, from: e.from, big: !e.who || !e.from, away: between(s.players[e.who], s.players[e.from]) });
      }
    },
    draw(s, tick, time, height, eye, stood = 0) {
      stay = 1 - stood;
      group.visible = top.visible = !!s.home && stay > 0;
      if (!group.visible) return;
      kept.fish.count = leap.fish.count = cups.count = 0;
      for (const m of [...rings, ...bands]) m.visible = false;
      homes.forEach((mesh, i) => {
        mesh.visible = i < s.players.length;
        if (!mesh.visible) return;
        home(s, i, tick, time);
        places(s, i, tick, eye);
      });
      robberies(tick).slice(-bands.length).forEach((m, k) => robbery(m, aged(m, tick), bands[k]));
      cups.instanceMatrix.needsUpdate = cups.instanceColor.needsUpdate = true;
      sent(kept, height); sent(leap, height);
    },
  };
}
