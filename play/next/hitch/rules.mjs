// First to three. One side has to hold the light, the other has to get
// free of the jaws with the knot still tight. The last one needs two loops.
import { Math } from "../../kit/maths.mjs";
import { STEP } from "../../kit/run.mjs";
import { body, swim } from "./body.mjs";
import { light, stroke } from "./light.mjs";
import { diagram, figureEight, overhand } from "./knot.mjs";
import { escape, launch, hunt, mind, remember, watch } from "./mind.mjs";
const { hypot, min, max, sign } = Math;

function round(s) {
  s.roundTick = 0; s.round++;
  s.phase = "hunt"; s.rest = 0; s.last = -1;
  s.animal = body(s.seed + (s.round-1)*4735,{twin:s.score[0]===2});
  s.sun = light();
  s.sun.x=s.animal.sx; s.sun.y=s.animal.sy;
  s.hunt = launch(s.animal,s.sun);
  s.grab = null; s.tight = 0; s.knot = null;
  s.crossings = diagram(s.animal.p);
}

export function start(seed, { learn = true } = {}) {
  const s = { seed, tick:0, score:[0,0], winner:-1, over:false, round:0, events:[], learn, brain:mind() };
  round(s);
  return s;
}

function point(s, side) {
  s.score[side]++; s.last = side; s.phase = "rest";
  s.events.push({kind:side ? "caught" : "knot"});
  remember(s,!side);
}

function bite(s) {
  const { animal:b, sun:a, hunt:h } = s;
  const [nose, cheek] = b.p;
  const dx = nose.x-cheek.x, dy = nose.y-cheek.y, len = hypot(dx,dy) || 1;
  const x = dx/len, y = dy/len;
  if (!s.grab) {
    if (h.safe || h.mode === "wind") return;
    const gap = hypot(a.x-nose.x,a.y-nose.y,a.z-nose.z);
    if (gap > nose.r+.18) return;
    s.grab = { ticks:0, side:0, depth:0, closed:s.brain.jaw, x,y };
    a.ax = a.x; a.ay = a.y; h.past.length = 0;
    s.events.push({kind:"grab"});
  }
  // Sweep across the open jaws to break their grip. A sweep along the
  // teeth pulls the light further in. The longer they hold, the less play.
  const g = s.grab;
  g.ticks++;
  g.side = g.side*.977 + (-g.y*a.vx+g.x*a.vy)*STEP;
  g.depth = g.depth*.977 + .25*a.vz*STEP;
  const push = g.side*(1-.91*max(0,g.closed*sign(g.side)));
  const reach = hypot(push,g.depth);
  const grip = .87+min(1.75,g.ticks/160);
  // Carry the outstanding stroke with the mouth. Resetting the aim
  // here would throw away all but a single tick of a sideways pull.
  const ox = a.ax-a.x, oy = a.ay-a.y;
  a.x = nose.x+x*.16-y*push*.44;
  a.y = nose.y+y*.16+x*push*.44;
  a.z = nose.z + g.depth*.6;
  a.ax = a.x+ox; a.ay = a.y+oy;
  if (reach > grip) {
    s.grab = null; h.safe = 52;
    if (h.mode==="charge") h.strikes++;
    h.mode = "turn"; h.cast = null; h.since = 0;
    if (s.learn && push) escape(s.brain,sign(push));
    a.vx = -y*push*9/reach; a.vy = x*push*9/reach; a.vz = g.depth*9/reach;
    a.wake = 1;
    s.events.push({kind:"slip"});
  } else if (g.ticks >= 174) point(s,1);
}

export function step(s, finger) {
  s.events.length = 0;
  if (s.over) return s.events;
  s.tick++; s.roundTick++;
  const { animal:b, sun:a } = s;
  if (s.phase === "rest") {
    s.rest++;
    swim(b,a,4.7,s.tick*STEP);
    if (s.rest >= (s.last ? 140 : 265)) {
      if (s.score[s.last] === 3) {
        s.winner = s.last; s.over = true; s.phase = "over";
        s.events.push({kind:"end"});
      } else {
        round(s);
        s.events.push({kind:"round"});
      }
    }
    return s.events;
  }
  if (!!finger?.down !== a.down) s.events.push({kind:finger?.down ? "dive" : "lift"});
  stroke(a,finger,b.p);
  watch(s);
  const { target,speed } = hunt(s);
  swim(b,target,speed,s.tick*STEP);
  bite(s);
  if (s.roundTick%4 === 0 && s.phase === "hunt") {
    s.crossings = diagram(b.p);
    const knot = b.twin ? figureEight(s.crossings) : overhand(s.crossings);
    if (knot && !s.knot) s.events.push({kind:"thread"});
    s.knot = knot;
    if (knot && knot.span < (b.twin ? 99 : 70) && knot.gap < .20 && b.strain > 6) {
      s.tight += 4;
      if (s.tight >= 48 && !s.grab) point(s,0);
    } else s.tight = 0;
  }
  return s.events;
}
