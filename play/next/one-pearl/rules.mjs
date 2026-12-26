// Drag anywhere to swim. Only a released pearl scores, until its first bank.
// A lift without it commits to a short, straight dive with jaws open. A miss
// leaves the swimmer briefly stuck. A tight line shields against dives,
// but exposes a stretch of silk just behind the pearl. No possession clock.
// Each call takes one tick of {down,x,y} or {cancel:true} per swimmer.
// Omitted hands stay put. Use versus for two hands or solo for practice.
import { Math } from "../../kit/maths.mjs";
import { STEP, dist, random, tenth, clamp } from "../../kit/run.mjs";
import { rival } from "./rival.mjs";

export const K = Object.freeze({
  x: 200, y: 334, pool: 183, straight: 83, head: 18, pearl: 14, length: 90,
  gain: 2, halfLife: .030, swim: 330, chase: 405, fling: 620, drag: .85,
  bounce: .85, looseDrag: .32, tapSound: 32, taut: 84, knot: 40,
  throwBase: 210, stroke: .85, dive: 540, jaws: 15, recover: 30, reach: 14,
  shove: 365, recoil: 12, win: 3, freeze: 8, aftermath: 65, startGap: 156, tilt: .47,
  delay: 19, think: 8, commit: 19, pace: 306, rush: 353, hook: 96, lead: .20,
  peel: 24, bite: 84, aim: 35, windup: 46, flank: 108, contest: 146, chaseLead: .12, carry: .25,
});
const follow = 1 - Math.pow(.5, STEP / K.halfLife);
const coast = Math.pow(K.drag, STEP), drift = Math.pow(K.looseDrag, STEP);
const point = (x, y) => ({ x, y });
const body = (x, y) => ({ x, y, vx: 0, vy: 0 });
function limit(v, max) {
  const speed = Math.hypot(v.vx, v.vy);
  if (speed > max) { v.vx *= max / speed; v.vy *= max / speed; }
}
function confine(a, center, radius) {
  const d = dist(a, center);
  if (d <= radius) return;
  a.x = center.x + (a.x - center.x) * radius / d;
  a.y = center.y + (a.y - center.y) * radius / d;
}
const spine = a => point(K.x, clamp(a.y, K.y-K.straight, K.y+K.straight));
function serve(s) {
  const roll = random(s.seed + s.round), angle = roll.in(-K.tilt, K.tilt);
  s.players = (s.mode === "solo" ? [1] : [1,-1]).map(sign => {
    const h = body(K.x + sign*Math.sin(angle)*K.startGap, K.y + sign*Math.cos(angle)*K.startGap);
    return { h, target:point(h.x,h.y), hand:null, dive:0, recovery:0, recoil:0 };
  });
  s.p = body(K.x, K.y);
  s.owner = s.shot = s.hit = null;
  s.views = [];
  s.brain = { age:0, wait:0, side:roll.pick([-1,1]) };
}
export function start(seed = 1, { mode = "rival" } = {}) {
  if (!["solo","versus","rival"].includes(mode)) throw new RangeError("Unknown pool mode");
  const s = { seed, mode, tick:0, round:0, score:[0,0], events:[], over:false, winner:null };
  serve(s);
  return s;
}

// The aim mark and the actual throw share the same blend of swing and stroke.
// With both still, a tug sends the pearl down the line toward the swimmer.
export function launch(h,p) {
  let vx = p.vx + K.stroke*h.vx, vy = p.vy + K.stroke*h.vy;
  const speed = Math.hypot(vx,vy);
  if (speed < K.tapSound) { vx = h.x-p.x; vy = h.y-p.y; }
  if (!vx && !vy) vy = -1;
  const scale = clamp(speed,K.throwBase,K.fling) / Math.hypot(vx,vy);
  return { vx:vx*scale, vy:vy*scale };
}
function steer(s,i,hand) {
  const a = s.players[i], {h,target} = a, {p} = s;
  if (a.dive && !--a.dive) a.recovery = K.recover;
  else if (a.recovery) a.recovery--;
  if (a.recoil) a.recoil--;
  if (hand?.down) {
    const now = point(tenth(hand.x),tenth(hand.y)), prev = a.hand ?? now;
    target.x += (now.x-prev.x)*K.gain;
    target.y += (now.y-prev.y)*K.gain;
    confine(target,spine(target),K.pool-K.head);
    a.hand = now;
  } else if (hand && a.hand) {
    a.hand = null;
    if (!hand.cancel && !a.dive && !a.recovery && !a.recoil) {
      if (s.owner === i) {
        Object.assign(p,launch(h,p));
        s.shot = i; s.owner = null;
        s.events.push({ kind:"throw", who:i, x:p.x, y:p.y });
      } else if (s.shot !== i) {
        const speed = K.dive / (dist(h,p) || 1);
        h.vx = (p.x-h.x)*speed; h.vy = (p.y-h.y)*speed;
        a.dive = K.jaws;
        s.events.push({ kind:"dive", who:i, x:h.x, y:h.y });
      }
    }
  }
  if (a.dive || a.recoil) return;
  h.vx = a.hand ? (target.x-h.x)*follow/STEP : 0;
  h.vy = a.hand ? (target.y-h.y)*follow/STEP : 0;
  limit(h, a.recovery ? 0 : s.owner === i ? K.swim : K.chase);
}

// Fit the trip before the sweep. A slack pearl coasts straight through its
// own swimmer. At full extension only the outward velocity is lost.
function fit(s,dt) {
  const {p} = s, {h} = s.players[s.owner];
  const x = p.x-h.x+(p.vx-h.vx)*dt, y = p.y-h.y+(p.vy-h.vy)*dt;
  const length = Math.hypot(x,y);
  if (length <= K.length) return;
  const pull = (length-K.length)/dt;
  p.vx -= x*pull/length; p.vy -= y*pull/length;
  limit(p,K.fling);
  if (dist(h,p)<K.length-1e-7 && pull>K.tapSound)
    s.events.push({ kind:"pluck", x:p.x, y:p.y });
}
function take(s,who,kind) {
  const {p} = s, a = s.players[who];
  s.owner = who; s.shot = null;
  p.vx *= K.carry; p.vy *= K.carry;
  a.dive = a.recovery = a.recoil = 0;
  s.events.push({ kind, who, x:p.x, y:p.y });
}
export function tight(s) {
  return s.owner!==null && dist(s.players[s.owner].h,s.p)>=K.taut;
}
function cut(s) {
  const {p,owner,players} = s, thief = players[1-owner];
  if (!thief || thief.recoil || !tight(s)) return;
  const {h} = players[owner], d = dist(h,p);
  const x = (h.x-p.x)/d, y = (h.y-p.y)/d;
  const along = clamp((thief.h.x-p.x)*x+(thief.h.y-p.y)*y,K.pearl,K.knot);
  if (dist(thief.h,point(p.x+x*along,p.y+y*along)) <= K.head) take(s,1-owner,"steal");
}

function move(b,dt) { b.x += b.vx*dt; b.y += b.vy*dt; }
function trip(b,dt) { return point(b.x+b.vx*dt,b.y+b.vy*dt); }
function contact(a,b,r) {
  const x = a.x-b.x, y = a.y-b.y, u = a.vx-b.vx, v = a.vy-b.vy;
  const c = x*x+y*y-r*r, dot = x*u+y*v, speed = u*u+v*v;
  if (dot >= -1e-8 || !speed) return Infinity;
  const disc = dot*dot-speed*c;
  return disc<0 ? Infinity : Math.max(0,(-Math.sqrt(disc)-dot)/speed);
}
function clip(b,r,dt) {
  const to = trip(b,dt), center = spine(to);
  if (dist(to,center)<=r) return;
  confine(to,center,r);
  b.vx = (to.x-b.x)/dt; b.vy = (to.y-b.y)/dt;
}
function bankTime(p,dt) {
  const end = trip(p,dt), r = K.pool-K.pearl;
  if (dist(end,spine(end))<=r) return Infinity;
  // The stadium is convex. Find the exit even across a straight/arc seam.
  let lo = 0, hi = dt;
  for (let j=0;j<32;j++) {
    const mid = (lo+hi)/2, q = trip(p,mid);
    if (dist(q,spine(q))<=r) lo = mid; else hi = mid;
  }
  return lo;
}
function bank(s,left) {
  const {p} = s, center = spine(p), d = dist(p,center);
  const x = (p.x-center.x)/d, y = (p.y-center.y)/d;
  const speed = p.vx*x+p.vy*y;
  p.vx -= x*speed*(1+K.bounce); p.vy -= y*speed*(1+K.bounce);
  if (left) clip(p,K.pool-K.pearl,left);
  if (speed>K.tapSound || s.shot!==null)
    s.events.push({ kind:"bank", x:p.x, y:p.y, speed, who:s.shot });
  s.shot = null;
}
function touch(s,i) {
  const {p,shot,owner} = s, a = s.players[i], {h} = a;
  if (shot!==null && !a.dive) {
    s.score[shot]++;
    const ratio = K.head/(K.head+K.pearl);
    s.hit = { tick:s.tick, who:shot, x:h.x+(p.x-h.x)*ratio, y:h.y+(p.y-h.y)*ratio };
    s.events.push({kind:"hit", ...s.hit});
  } else if (owner===null || (a.dive && !tight(s))) {
    take(s,i,shot!==null ? "catch" : owner!==null ? "steal" : "take");
  } else {
    const scale = K.shove/(dist(p,h)||1);
    h.vx = (h.x-p.x)*scale; h.vy = (h.y-p.y)*scale;
    a.dive = 0; a.recoil = K.recoil;
    s.events.push({kind:"block", x:p.x, y:p.y, who:owner});
  }
}

function advance(s) {
  const {p,players} = s, [a,b] = players;
  const drag = s.owner===null && s.shot===null ? drift : coast;
  p.vx *= drag; p.vy *= drag;
  let left = STEP;
  for (let pass=0; left>0 && pass<8; pass++) {
    for (const {h} of players) clip(h,K.pool-K.head,left);
    if (s.owner!==null) fit(s,left);
    let dt = left, action = null;
    const wall = bankTime(p,dt);
    if (wall<=dt) { dt=wall; action="bank"; }
    if (b) {
      const push = contact(a.h,b.h,2*K.head);
      if (push<=dt) { dt=push; action="push"; }
    }
    for (const [i,f] of players.entries()) {
      if (i===s.owner || i===s.shot || (f.recoil && s.owner!==null)) continue;
      const r = K.head+K.pearl+(f.dive && !tight(s) ? K.reach : 0);
      const t = dist(p,f.h)<=r ? 0 : contact(p,f.h,r);
      if (t<=dt) { dt=t; action=i; }
    }
    for (const {h} of players) move(h,dt);
    move(p,dt); left-=dt;
    if (action===null) break;
    if (action==="bank") bank(s,left);
    else if (action==="push") {
      const u=a.h, v=b.h, d=dist(u,v), x=(u.x-v.x)/d, y=(u.y-v.y)/d;
      const impulse=((u.vx-v.vx)*x+(u.vy-v.vy)*y)/2;
      u.vx-=impulse*x; u.vy-=impulse*y; v.vx+=impulse*x; v.vy+=impulse*y;
      // Repeated zero-time pushes mean a swimmer is pinned to the rim.
      // Let the other slide round it, keeping the sideways stroke.
      if (pass>=3) {
        const [fixed,free]=dist(u,spine(u))>dist(v,spine(v)) ? [u,v] : [v,u];
        fixed.vx=fixed.vy=0;
        const normal=free.vx*x+free.vy*y;
        free.vx-=normal*x; free.vy-=normal*y;
        if (pass>=5) free.vx=free.vy=0;
      }
    } else {
      touch(s,action);
      if (s.hit) return;
    }
  }
  for (const f of players) {
    confine(f.h,spine(f.h),K.pool-K.head);
    if (!f.hand || f.dive || f.recoil || f.recovery) f.target=point(f.h.x,f.h.y);
  }
  confine(p,spine(p),K.pool-K.pearl);
  if (s.owner!==null) {
    confine(p,players[s.owner].h,K.length);
    cut(s);
  }
}

// Mutates only the supplied plain state and returns this tick's sounds/cues.
export function step(s, first, second) {
  s.events.length=0;
  if (s.over) return s.events;
  s.tick++;
  if (s.hit && s.tick-s.hit.tick>=K.freeze+K.aftermath) { s.round++; serve(s); }
  if (!s.hit) {
    if (s.mode==="rival") {
      s.views.push({ heads:s.players.map(({h})=>({...h})), p:{...s.p}, owner:s.owner, shot:s.shot });
      second=rival(s.brain,s.views.length>K.delay?s.views.shift():null,K);
    }
    steer(s,0,first); if (s.players[1]) steer(s,1,second);
    advance(s);
  }
  if (Math.max(...s.score)>=K.win) { s.over=true; s.winner=s.hit.who; }
  return s.events;
}

// Sparse kit tapes, one per side. Each row is [tick, d/m/u/c, x, y].
export function run({ seed, log = [], other = [], ticks = 60 / STEP, ...options }) {
  const s = start(seed, options);
  const hands = [null, null], at = [0, 0], logs = [log, other];
  while (!s.over && s.tick < ticks) {
    for (let i = 0; i < 2; i++) {
      const rows = logs[i];
      while (at[i] < rows.length && rows[at[i]][0] <= s.tick) {
        const [, key, x, y] = rows[at[i]++];
        hands[i] = { down: key === "d" || key === "m", cancel: key === "c", x, y };
        if (key !== "m") break;
      }
    }
    step(s, ...hands);
  }
  return s;
}
