// The picture of the rule in carry.mjs. Everybody has a home on the shore in
// his colour, with an empty place for each gold that he still needs. And gold
// that is robbed crosses from beak to beak, in front of everybody.
import * as T from "/vendor/three-160.module.js";
import { clamp, mix } from "../../kit/run.mjs";
import { coats } from "./coats.mjs";
import { sheet } from "./sheet.mjs";
import { goal } from "./shoal.mjs";
import { R } from "./water.mjs";

// Ticks. FLY: gold goes from the beak to its place. In a robbery it WAITs in
// the robbed beak so that everybody sees whose it was, and has crossed at JUMP.
// The BAND behind it fades. At STILL the robbed one starts to spin, until SPIN,
// and at the same time the two draw together again, for BACK.
const FLY = 34, WAIT = 14, JUMP = 46, BAND = 84, STILL = 60, SPIN = 112, BACK = 60, SHORT = 46, KEPT = 120;
// Metres between the two in a robbery, and between two places at home.
const HOME = 2.3, APART = 29, STEP = 5.4, PIECES = 28, BENDS = 20;
// The light of a home: metres outside the shore, and how strong there.
// Outside it goes on as a tray in his colour, so that the gold on it is his.
const GLOW = [[-10, 0], [-6, .16], [-2.2, .42], [-.4, .95], [.5, .95], [1.5, .42], [6.2, .36], [8.2, 0]];
// Metres that the light reaches further in when gold has come home, and as
// flames when he needs only one more. BEGIN, NEXT: ticks after the first leap
// until White's places light up, one after the other. ALARM: ticks for which
// the sea goes dark around the home of whoever needs only one more now.
const FLARE = 16, FLAME = 9, BEGIN = 70, NEXT = 20, ALARM = 110;

const ease = t => t * t * (3 - 2 * t);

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
  // On the shore, and in front of everybody. Each is one thing to draw.
  const shore = sheet(6000, 6000), above = sheet(400, 400), group = shore.mesh, top = above.mesh;
  group.visible = top.visible = false;
  // What lies there now, by what covers what: gold, then the light of the homes, the empty places, the light of the gold, and rings.
  let gold = [], jumps = [], cups = [], rings = [], bands = [];

  // While the race stands still the gold flies on, so ages count that too.
  // stay: 1 in a race, 0 once the winner stands at the glass, where the words lie.
  // begun: the tick of White's first leap. alarm: the last time that somebody came to need only one more.
  let moves = [], held = 0, stay = 1, begun = null, alarm = null;
  const aged = (m, tick) => tick - m.tick + held - m.held;
  const robberies = tick => moves.filter(m => m.robbed && aged(m, tick) >= 0);

  const put = (to, x, y, turn, size, glow, spark) => to.push({ x, y, turn, size: size * stay, glow, spark });
  const lay = (on, all) => { for (const f of all) on.gold(f.x, f.y, 3, f.turn, f.size, f.glow); };
  const light = (on, all) => { for (const f of all) on.lamp(f.x, f.y, 2.4, f.glow * stay, f.spark * stay); };
  function ring(x, y, size, t, colour) { if (t < 1) rings.push({ x, y, size, t, colour }); }
  function beak(who) {
    fish[who].root.updateWorldMatrix(true, true);
    return new T.Vector3(0, 2.75, .95).applyMatrix4(fish[who].body.matrixWorld);
  }

  // Brighter for whoever carries, and when gold has just come home.
  function home(s, i, tick, time) {
    const { r, g, b: blue } = coats[i];
    const last = moves.findLast(m => !m.robbed && m.who === i), age = last ? aged(last, tick) : Infinity;
    const carries = s.held.some(h => h.who === i), beat = 1.25 + (calm ? 0 : .35 * Math.sin(time * 7));
    // It flashes as the gold arrives. Who needs only one more has a fire, highest while he carries it.
    const flash = age < FLY ? 0 : clamp(1 - (age - FLY) / 56, 0, 1), fire = s.score[i] < goal(s) - 1 || age < FLY ? 0 : carries ? 1.7 : 1;
    const bright = Math.max(carries ? beat : .72, fire && 1.1 + .4 * fire) + 1.6 * flash;
    if (flash && !calm) ring(Math.sin(s.home.at[i]) * (R - 2), -Math.cos(s.home.at[i]) * (R - 2), 6 + 17 * (1 - flash ** 2), 1 - flash, coats[i]);
    let at, edge, deep;
    shore.strip(PIECES, GLOW.length, (a, b, dot) => {
      if (!b) {
        const u = 2 * a / PIECES - 1, lick = calm ? .6 : .5 + .3 * Math.sin(11 * u + 6.1 * time + i) + .2 * Math.sin(23 * u - 9.7 * time);
        at = s.home.at[i] + u * s.home.door / R; edge = 1 - u ** 6; deep = edge * (FLARE * flash + FLAME * fire * (.35 + lick));
      }
      // Only the inner half reaches out into the water.
      const [rim, glow] = GLOW[b], reach = b < 3 ? deep * [1, .62, .22][b] : 0, out = rim - reach, light = glow + (b && reach ? .3 * Math.max(flash, Math.min(1, fire)) : 0);
      dot(Math.sin(at) * (R + out), -Math.cos(at) * (R + out), 1, r, g, blue, stay * clamp(light * bright * (out ? edge : 1), 0, 1));
    });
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
        put(gold, mix(m.x, x, t), mix(m.y, y, t), turn + 2 * Math.PI * t, mix(2.1, HOME * size, t) + 1.9 * size * Math.sin(Math.PI * t), 1.6, 1);
      }
      if (j < s.score[i] && age >= FLY) {
        const pop = 1 + .7 * Math.sin(Math.PI * clamp((age - FLY) / 14, 0, 1));
        put(gold, x, y, turn, HOME * pop * size, 1.4, .5);
      } else {
        // How many it takes: White's own light up in turn when the race begins.
        const lit = i || begun === null ? -1 : (tick - begun - BEGIN - NEXT * j) / 30, pop = lit > 0 && lit < 1 ? Math.sin(Math.PI * lit) : 0;
        cups.push({ x, y, size: size * stay * (1 + .8 * pop), colour: pop ? coats[i].clone().lerp(GOLD, pop) : coats[i] });
        if (pop) ring(x, y, size * (1.5 + 5 * lit), lit, GOLD);
      }
      const t = (age - FLY + 4) / 34;
      if (t >= 0 && t < 1) ring(x, y, size * (1.5 + 5 * (1 - (1 - t) ** 2)), t, GOLD);
    }
  }
  // Where robbed gold has crossed.
  function band({ on, to, wide, colour: { r, g, b }, fade }) {
    above.strip(BENDS, 2, (k, edge, dot) => {
      const p = on(to * k / BENDS), q = on(to * k / BENDS + .01), l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const w = (edge ? 1 : -1) * (.25 + .75 * k / BENDS) * wide / l;
      dot(p.x + (q.y - p.y) * w, p.y - (q.x - p.x) * w, 2.8, r, g, b, fade);
    });
  }
  function robbery(m, age) {
    // Who was robbed goes head over tail once: the loss is seen on him too.
    const start = m.big ? STILL : WAIT, end = m.big ? SPIN : STILL;
    if (age < end && !calm) fish[m.from].body.rotateZ(2 * Math.PI * clamp((age - start) / (end - start), 0, 1) ** .7);
    if (age >= BAND) return;
    if (age < STILL || !m.at) m.at = beak(m.from);
    const a = m.at, b = beak(m.who), dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, high = 4 + .4 * far;
    const on = t => ({ x: a.x + dx * t - dy / far * high * t * (1 - t), y: a.y + dy * t + dx / far * high * t * (1 - t) });
    const t = clamp((age - WAIT) / (JUMP - WAIT), 0, 1), to = ease(t);
    bands.push({ on, to, wide: m.big ? 1.5 : 1, colour: coats[m.who], fade: .85 * clamp((BAND - age) / 24, 0, 1) });
    if (age < JUMP) {
      const p = on(to), q = on(to + .02);
      put(jumps, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), m.big ? 3.6 + 2 * Math.sin(Math.PI * t) : 3.4, 1.8, 1);
    }
    if (!m.big) ring(m.x, m.y, 2.5 + 6 * (1 - (1 - clamp(age / SHORT, 0, 1)) ** 3), age / SHORT, coats[m.who]);
  }

  return {
    group, top,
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
    // slim: how high the picture is for its width.
    draw(s, tick, time, slim, eye, stood = 0) {
      stay = 1 - stood;
      group.visible = top.visible = false;
      if (!s.home || !stay) return;
      gold = []; jumps = []; cups = []; rings = []; bands = []; shore.clear(); above.clear();
      s.players.forEach((_, i) => places(s, i, tick, eye));
      lay(shore, gold);
      s.players.forEach((_, i) => home(s, i, tick, time));
      for (const m of robberies(tick).slice(-3)) robbery(m, aged(m, tick));
      for (const c of cups) shore.ring(c.x, c.y, 2, .72 * c.size, 1.2 * c.size, c.colour, .95, 24);
      light(shore, gold);
      for (const r of rings) shore.ring(r.x, r.y, 3, .8 * r.size, r.size, r.colour, 1 - r.t, 56);
      lay(above, jumps); light(above, jumps); bands.forEach(band);
      shore.done(slim); above.done(slim);
    },
  };
}
