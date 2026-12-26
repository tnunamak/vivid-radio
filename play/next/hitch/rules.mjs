// First to three. The jaws and the knot race to establish their grip.
// The last knot needs two loops.
import { Math } from "../../kit/maths.mjs";
import { STEP, clamp } from "../../kit/run.mjs";
import { body, swim } from "./body.mjs";
import { current, liftOff, surge } from "./current.mjs";
import { light, stroke } from "./light.mjs";
import { diagram, figureEight, holds, overhand } from "./knot.mjs";
import { escape, gill, launch, hunt, mind, remember, watch } from "./mind.mjs";
const { hypot, min, max, sign, sin, cos } = Math;

function round(s) {
  s.roundTick = 0; s.round++;
  s.phase = "hunt"; s.rest = 0; s.last = -1;
  const twin=s.score[0]===2, under=twin && s.brain.pattern>.7;
  s.animal = body(s.seed + (s.round-1)*4735,{twin,under});
  s.sun = light();
  s.sun.x=s.animal.sx; s.sun.y=s.animal.sy;
  // Leave two body widths of clear water in front of the
  // reversed shoulder. Its blue fins can rise before the nose
  // is close enough to make a new hand dive by reflex.
  if (s.newcomer && under) {
    const {x,y}=launch(s.animal,s.sun);
    s.sun.x+=1.36*x; s.sun.y+=1.36*y;
  }
  s.hunt = launch(s.animal,s.sun);
  s.grab = null; s.tight = 0; s.knot = null; s.finish = null;
  s.crossings = diagram(s.animal.p);
  s.wave=s.newcomer && !s.score[0] ? current() : null;
}

export function start(seed, { learn = true, newcomer = true } = {}) {
  const s = { seed,newcomer,spared:false, tick:0, score:[0,0], winner:-1, over:false, round:0, events:[], learn, brain:mind() };
  round(s);
  return s;
}

function point(s, side) {
  s.score[side]++; s.last = side; s.phase = "rest";
  s.events.push({kind:side ? "caught" : "knot"});
  remember(s,!side);
  if(!side) {
    // A knot that closes before the bite holds pries the jaws apart.
    if (s.grab) { s.spared=true; s.grab=null; s.events.push({kind:"slip"}); }
    // Follow these actual parts of the skin even if the projected
    // crossings slide, or disappear as the exhausted animal lets go.
    const links=[];
    for(const q of [s.knot.a,s.knot.b,s.knot.c,s.knot.d]) {
      if(q) links.push(Math.round(q.i),Math.round(q.j));
    }
    s.finish={links,x:0,y:0,down:s.sun.down,stroke:null,loose:0};
    s.animal.hinge=min(...links);
    // A short exposed neck runs out of room before a long one.
    s.finish.reach=clamp(s.animal.hinge/30,.72,1);
    followGrip(s);
  }
}

function followGrip({finish:f,animal:b}) {
  let x=0, y=0;
  for(const i of f.links) { x+=b.p[i].x; y+=b.p[i].y; }
  f.x=x/f.links.length; f.y=y/f.links.length;
}

function heave(s,finger) {
  const {finish:f,sun:a,animal:b,rest:t}=s, [head]=b.p;
  const last=s.score[0]===3;
  const down=!!finger?.down;
  // A fresh stroke can comb the knot loose between points.
  if(!last && !f.loose && down && !f.down) f.stroke={x:finger.x,y:finger.y};
  if(!down) f.stroke=null;
  f.down=down;
  if(t>110 && !f.loose && f.stroke && hypot(f.stroke.x-finger.x,f.stroke.y-finger.y)>68) {
    f.loose=t; b.rest=1.4; s.events.push({kind:"loosen"});
  }
  const pulse=(from,duration)=>sin(clamp((t-from)/duration,0,1)*Math.PI)**2;
  const power=f.loose ? 0 : pulse(5,77)-.88*pulse(84,91)+.65*pulse(174,84);
  b.whip=(power-.46*pulse(55,201))*b.sign;
  if((t===11 || t===93 || t===180) && !f.loose) s.events.push({kind:"heave",power:t<80 ? 1 : t<170 ? .75 : .46});
  const ease=clamp((t-213)/114,0,1);
  b.bend=f.loose ? 0 : b.sign*(3.84*f.reach*pulse(28,207)-.56*pulse(229,101));
  const yaw=b.yaw+.17*b.whip;
  const target={x:head.x+cos(yaw),y:head.y+sin(yaw),z:.69+power*.57-.68*ease};
  swim(b,target,(1.62+6.6*Math.abs(power))*(1-.86*ease),s.tick*STEP);
  followGrip(s);
  // The whirlpool carries the light back over the knot. The score is
  // already settled. This stroke and its wake cannot change the winner.
  const gap=hypot(a.x-head.x,a.y-head.y);
  const avoid=max(0,1.74-gap)/(gap||1);
  const x=f.x+.84*cos(.017*t)+(a.x-head.x)*avoid-a.x;
  const y=f.y+.84*sin(.017*t)+(a.y-head.y)*avoid-a.y;
  const speed=min(6,10/(hypot(x,y)||1));
  a.vx+=(x*speed-a.vx)*.042; a.vy+=(y*speed-a.vy)*.042;
  a.x+=a.vx*STEP; a.y+=a.vy*STEP; a.z+=(1.49-a.z)*.045;
  a.speed=hypot(a.vx,a.vy);a.wake*=.97; a.lift*=.95;
  return f.loose ? t-f.loose>=72 : t>=(last ? 480 : 354);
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
    // On a rematch one gill closes on the banking side. An escape
    // teaches the mouth which gill to close the next time.
    s.grab={ticks:0,side:0,depth:0,closed:gill(s),x,y,draw:0};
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
  // Pressing on the closed side feeds the throat.
  if(!s.newcomer)g.draw+=.032*max(0,g.side*sign(g.closed)-.25);
  const lip=.16-.42*min(1,g.draw);
  // Carry the outstanding stroke with the mouth. Resetting the aim
  // here would throw away all but a single tick of a sideways pull.
  const ox = a.ax-a.x, oy = a.ay-a.y;
  a.x = nose.x+x*lip-y*push*.44;
  a.y = nose.y+y*lip+x*push*.44;
  a.z = nose.z + g.depth*.6;
  a.ax = a.x+ox; a.ay = a.y+oy;
  if (reach > grip) {
    s.spared=true;
    // The larger jaw takes longer to close after a sideways
    // escape. Give a first hand room to clear the second loop.
    s.grab = null; h.safe = s.newcomer && b.twin ? 90 : 52;
    if (h.mode==="charge") h.strikes++;
    h.mode = "turn"; h.cast = null; h.since = 0;
    if (s.learn && push) escape(s.brain,sign(push));
    a.vx = -y*push*9/reach; a.vy = x*push*9/reach; a.vz = g.depth*9/reach;
    a.wake = 1;
    s.events.push({kind:"slip"});
  } else if (s.newcomer && !s.spared && g.ticks>=110) {
    s.spared=true; s.grab=null; h.safe=67;
    if(h.mode==="charge")h.strikes++;
    h.mode="turn"; h.cast=null; h.since=0;
    a.vx=-y*b.sign*7.8+x*1.1; a.vy=x*b.sign*7.8+y*1.1;
    a.vz=7.5; a.wake=1; a.lift=1;
    a.ax=a.x+a.vx*.126; a.ay=a.y+a.vy*.126;
    s.events.push({kind:"slip"},{kind:"spit"});
  } else if (g.ticks>=174 || g.ticks>64 && g.draw+g.ticks/174>=1) point(s,1);
}

export function step(s, finger) {
  s.events.length = 0;
  if (s.over) return s.events;
  s.tick++; s.roundTick++;
  const { animal:b, sun:a } = s;
  if (s.phase === "rest") {
    s.rest++;
    if(s.last) {
      const [head]=b.p;
      const target={x:head.x+cos(b.yaw+.67*b.sign),y:head.y+sin(b.yaw+.67*b.sign),z:-.4};
      swim(b,target,3.7,s.tick*STEP);
      const throat=b.p[min(5,Math.floor(s.rest/14))];
      a.x=throat.x; a.y=throat.y; a.z=throat.z;
      a.speed=0; a.wake=0;
    }
    if (s.last ? s.rest>=140 : heave(s,finger)) {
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
  const stream=liftOff(s,finger);
  // The raised face sends a small wave along the surface. A press
  // cuts it off at once. Staying high cannot finish the knot.
  if(b.under && b.twin && s.roundTick<29 && !finger?.down && !a.down) {
    a.vx+=.14*(s.hunt.x*2.2-a.vx);
    a.vy+=.14*(s.hunt.y*2.2-a.vy);
  }
  stroke(a,finger,b.p,stream,s.wave?.surfaced && !s.grab);
  watch(s);
  const { target,speed,brace } = hunt(s);
  swim(b,target,surge(s,speed),s.tick*STEP,brace);
  bite(s);
  if (s.roundTick%4 === 0 && s.phase === "hunt") {
    s.crossings = diagram(b.p);
    const knot = b.twin ? figureEight(s.crossings) : overhand(s.crossings);
    if (knot && !s.knot) s.events.push({kind:"thread"});
    s.knot = knot;
    if (knot && knot.span < (b.twin ? 99 : 70) && knot.gap < .20 && b.strain > 6 && holds(b.p,s.crossings,b.twin)) {
      s.tight += 4;
      if (s.tight >= 48) point(s,0);
    } else s.tight = 0;
  }
  return s.events;
}
