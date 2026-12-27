import { drawnToBid } from "./meeting.mjs";
import { clamp, mix, STEP } from "../../kit/run.mjs";
import { approach, inMoon, step, wrap, tucked } from "./rules.mjs";
import { smooth, turn } from "./lens.mjs";

const length = 13;
export const measure = 236;
function make(b) {
  const player = b.id === 0, pair = b.id < 2;
  const phase = b.x * .47 + b.y * .27 + b.id * 3.32;
  const angle = player ? -.29 : b.id === 1 ? 2.78 : Math.atan2(b.vx, b.vy) + 1.08 * Math.sin(phase);
  const tail = Math.atan2(-b.vx, b.vy) + Math.sin(phase * 1.7) * .94;
  const x = new Float32Array(length), y = new Float32Array(length);
  for (let i = 1; i < length; i++) {
    const theta = tail + Math.sin(i * .41 + phase) * .55;
    x[i] = pair ? .13 * i * (player ? -1 : 1) : x[i - 1] + .118 * Math.sin(theta);
    y[i] = pair ? .125 * Math.sin(i * .45) + (player ? 1 : -1) * i * .061 : y[i - 1] + .118 * Math.cos(theta);
  }
  return {
    b, angle, spin: 0, x, y, lastX: x.slice(), lastY: y.slice(),
    px: b.x, py: b.y, light: b.id <= 1 ? 1 : 0, early: 0,
    folded: pair ? 0 : .4 + .4 * Math.sin(phase * 2), stretch: 0, flare: 0, glide: 0, hit: 0, caught: 0,
    released: -Infinity, invite: -Infinity, parted: null, alone: -Infinity, lastAlone: -Infinity, next: null,
  };
}

// Work relative to the moving knot. Each bit of cloth keeps its own inertia.
// The band is allowed to bend back on itself when the bodies change places.
function silk(m, t) {
  const { b, x, y, lastX, lastY } = m;
  const dx = wrap(b.x - m.px), dy = m.py - b.y;
  m.px = b.x; m.py = b.y;
  const span = b.id === 0 ? .166 : b.badge ? .158 : b.id === 1 ? .149 : .124;
  const breeze = Math.sin(t * 3.2 + b.id * 7.4);
  for (let i = 1; i < length; i++) {
    const u = x[i], v = y[i];
    const wind = Math.sin(8 * t - i * .53 + b.id) * .0011;
    const vx = (u - lastX[i]) * .935 + breeze * .0012 + wind;
    const vy = (v - lastY[i]) * .935 + .0018 - wind;
    lastX[i] = u - dx; lastY[i] = v - dy;
    const a = u + vx - dx - x[i - 1], c = v + vy - dy - y[i - 1];
    const n = span / (Math.sqrt(a * a + c * c) || 1);
    x[i] = x[i - 1] + a * n; y[i] = y[i - 1] + c * n;
  }
}

// A release lights the sky and strikes the bass in proportion to the speed
// that is really there. Tapping the screen pays out no bonus.
export function throwPower(e) {
  if (e.who === "cancel") return 0;
  return smooth(7, 18, Math.hypot(e.vx * .85, e.vy));
}

// The eye catches up with the joined palms during a sweep, then stays
// behind for the first beat of a fast throw. The bodies never slow down.
function follow(camera, s) {
  const { grip, bodies } = s, [p] = bodies, partner = grip && bodies[grip.id];
  camera.rush *= .981;
  for (const e of s.events) {
    if (e.kind === "release") camera.rush = throwPower(e);
    if (e.kind === "catch") camera.rush = 0;
  }
  const contested = !grip && s.contest && (!s.contest.goal || drawnToBid(s)) && bodies[s.contest.id];
  const zoom = s.contest?.goal ? .86 * smooth(s.contest.since, s.contest.at - 25, s.tick) : .86;
  const want = grip ? .49 + .48 * grip.effort : contested ? zoom : 0;
  camera.close = mix(camera.close, want, grip ? .13 : .066 + .078 * camera.rush);
  const hand = partner || contested;
  const x = hand ? .38 * wrap(hand.x - p.x) : -.038 * p.vx * camera.rush;
  const y = hand ? .35 * (hand.y - p.y) : -.053 * p.vy * camera.rush;
  camera.x = mix(camera.x, clamp(x, -.96, .96), .15);
  camera.y = mix(camera.y, clamp(y, -1.05, .96), .14);
}

// The chests are the exact masses from the game. Rotation, folding and silk
// lag behind them. Tick these at the game's rate even when several touches
// arrive in the same frame.
export function choreography() {
  const dancers = [];
  const camera = {};
  let ahead = null;
  function reset(s) {
    camera.close = camera.x = camera.y = camera.rush = 0;
    dancers.length = 0; ahead = null;
    for (const b of s.bodies) dancers.push(make(b));
  }
  function tick(s, touches = []) {
    if (!s.awake) return;
    follow(camera, s);
    const { grip, bodies, finger } = s, player = bodies[0];
    dancers.length = bodies.length;
    for (const b of bodies) {
      const i = b.id, m = dancers[i]?.b === b ? dancers[i] : (dancers[i] = make(b));
      const hold = grip && (!i || i === grip.id) ? grip
        : b.link != null && s.crew.find(r => r.grip && (r.id === i || r.grip.id === i))?.grip;
      const paired = !!hold;
      const other = b.link != null ? bodies[b.link] : i ? player : bodies[s.focus];
      const wanted = s.contest?.goal && i === s.contest.id;
      const prominent = !i || b.badge || (i === s.focus || i === s.other || wanted) && !s.over || paired;
      const side = i % 2 === 0 ? 1 : -1;
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      const theta = Math.atan2(b.vx + side * (1.2 + 1.1 * Math.cos(b.y * .7 + i)), b.vy + 1.6);
      let target = theta, spin = 0;
      if (paired) {
        const x = wrap(other.x - b.x), y = other.y - b.y, a = Math.atan2(x, y);
        const rotation = ((other.vx - b.vx) * y - (other.vy - b.vy) * x) / (.86 + x * x + y * y);
        const spring = clamp(.76 + hold.pull * .04, .76, .92);
        // The shoulders trade places before the feet do. Turn both torsos
        // the same way around the clasp so the heads pass on opposite sides.
        const curl = clamp(1.78 - .72 * Math.sqrt(x * x + y * y), .31, 1.65);
        target = theta + turn(theta, a - curl) * spring;
        spin = clamp(rotation, -12, 12) * .72;
      } else if (speed < 6) {
        // Legs come through over the head at the top of a leap.
        target = m.angle + side * .7 + turn(m.angle, theta) * (speed / 9);
      }
      m.spin += (turn(m.angle, target) * 208 + (spin - m.spin) * 20) * STEP;
      m.angle += clamp(m.spin, -18, 18) * STEP;
      // Even with both hands occupied the next person can see us coming.
      // Save the full halo for a hand a press could actually choose.
      const incoming = i && !paired && !s.over && b.wait <= s.tick && approach(player, b, 120, 3) < Infinity;
      m.early = prominent ? 1 : mix(m.early, incoming ? 1 : 0, incoming ? .14 : .07);
      if (b.wait > s.tick) m.early = 0;
      const light = prominent ? 1 : b.hand ? .32 : incoming ? .14 : 0;
      m.light = mix(m.light, light, prominent ? .23 : .095);
      m.glide = mix(m.glide, !i && tucked(finger) ? 1 : 0, .24);
      m.folded = mix(m.folded, paired ? clamp(hold.effort * .6 + Math.abs(spin) * .08, 0, 1)
        : clamp(1 - speed / 6, 0, 1), .14);
      m.stretch = mix(m.stretch, clamp(speed / 13, 0, 1), .11);
      m.flare *= .975;
      m.hit *= .93;
      silk(m, s.tick * STEP);
    }
    const me = dancers[0];
    if (grip) {
      me.alone = me.lastAlone = -Infinity;
    } else if (inMoon(s, player)) {
      if (me.lastAlone !== s.tick - 1) me.alone = s.tick;
      me.lastAlone = s.tick;
    }
    // Alone in the moon: whose hand comes next is what the same race says, a little ahead of itself.
    if (me.lastAlone !== s.tick || s.over) { ahead = null; me.next = null; }
    else if (me.next == null) {
      ahead ??= { s: structuredClone(s), left: 240 };
      for (let i = 0; i < 8 && me.next == null && ahead.left > 0 && !ahead.s.over; i++, ahead.left--) { step(ahead.s); me.next = ahead.s.focus; }
    }
    for (const e of s.events) {
      if (e.kind === "save") me.save = { ...e, tick: s.tick };
      if (e.kind === "taken" || e.kind === "steal" || e.kind === "save") me.contest = { ...e, tick: s.tick };
      if (e.kind === "release" || e.kind === "catch") {
        // The two wrists remember who opened first. Only a real lift
        // leaves a print under the thumb, even on a tap between pictures.
        const lift = e.who === "you" && touches.find(row => row[0] === "u");
        me.parted = e.kind === "release" && e.who !== "cancel"
          ? { tick: s.tick, id: e.id, who: e.who, lift } : null;
        for (const m of [dancers[0], dancers[e.id]]) {
          if (!m) continue;
          if (e.kind === "release") { m.flare = 1; m.released = s.tick; }
          else { m.hit = 1; m.caught = s.tick; m.invite = -Infinity; }
        }
      }
    }
    // After an accidental tap, wait until a new palm is available before
    // showing another stroke. Let that one stroke finish if the palm passes.
    if (!finger && !grip && s.focus && s.tick - me.released >= 52 && me.invite < me.released) {
      me.invite = s.tick;
    }
  }
  return { reset, tick, dancers, camera };
}
