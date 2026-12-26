// This swimmer starts with a big sideways hook. From then on it reads a
// curve as a promise to keep turning. Break the curve after it commits.
import { Math } from "../../kit/maths.mjs";
import { STEP, W, H, dist, clamp } from "../../kit/run.mjs";

function drift(a, b, c, k) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const ux = b.x - c.x, uy = b.y - c.y;
  const turn = Math.atan2(dy*ux - dx*uy, dx*ux + dy*uy);
  const bend = Math.abs(turn) < k.maxTurn ? turn : 0;
  let x = a.x, y = a.y;
  return n => {
    const angle = bend*n;
    x += dx*Math.cos(angle) - dy*Math.sin(angle);
    y += dy*Math.cos(angle) + dx*Math.sin(angle);
    const r = Math.hypot(x-k.x, y-k.y);
    if (r > k.pool-k.head) {
      x = k.x + (x-k.x)*(k.pool-k.head)/r;
      y = k.y + (y-k.y)*(k.pool-k.head)/r;
    }
    return { x, y };
  };
}

// If two passes look alike, expect the same finish. A feint that starts
// like the previous pass will draw the same response.
function remember(history, them, k) {
  history.push(them);
  if (history.length>k.memory) history.shift();
  const now=history.length-1;
  let best=k.recognition, at=-1;
  for (let i=2; i<=now-k.horizon; i++) {
    const error=dist(them.h,history[i].h) + dist(them.p,history[i].p)
      + dist(history[now-2].h,history[i-2].h);
    if (error<best) { at=i; best=error; }
  }
  return at<0 ? [] : history.slice(at+1);
}

// Sketch short strokes from memory. No access to the live bodies, finger
// or future inputs. A change of pace or a bank spoils the prediction.
function choose(m, view, k) {
  const [them, me] = view;
  const past = m.last ?? view, older = m.older ?? past;
  m.older = past; m.last = view;
  const head = drift(them.h, past[0].h, older[0].h, k);
  const tail = drift(them.p, past[0].p, older[0].p, k);
  const lag = Math.round(k.delay/k.think), path = [];
  const familiar = remember(m.history, them, k);
  for (let i = 1; i <= k.horizon + lag; i++) {
    const guess = { h: head(i), p: tail(i) };
    path.push(familiar[i-1] ?? guess);
  }
  const stalking = m.age % k.cycle < k.stalk;
  const distance = k.think*STEP*(stalking ? k.stalkPace : k.pace);
  let best = Infinity, pick;
  for (let j = -1; j < k.directions; j++) {
    const angle = j * 2*Math.PI/k.directions;
    const dx = Math.cos(angle)*distance, dy = Math.sin(angle)*distance;
    const h = { ...me.h }, p = { ...me.p };
    let u = p.x - past[1].p.x, v = p.y - past[1].p.y;
    let goal = Infinity, risk = 0, parry = 0, room = 0;
    for (let i = 0; i < path.length; i++) {
      const stroke = i < lag ? m.recent[i] : { dx, dy, down: j >= 0 };
      const x = h.x, y = h.y;
      if (stroke?.down) {
        h.x += stroke.dx; h.y += stroke.dy;
        const r = dist(h, k);
        if (r > k.pool-k.head) {
          h.x = k.x + (h.x-k.x)*(k.pool-k.head)/r;
          h.y = k.y + (h.y-k.y)*(k.pool-k.head)/r;
        }
        p.x += u; p.y += v;
        const d = dist(h,p);
        if (d > k.length) {
          const nx = (p.x-h.x)/d, ny = (p.y-h.y)/d;
          const pull = Math.max(0, (u-h.x+x)*nx + (v-h.y+y)*ny);
          u -= nx*pull; v -= ny*pull;
          p.x = h.x + nx*k.length; p.y = h.y + ny*k.length;
        }
      } else {
        u = v = 0;
        const d = dist(p, h) || 1, go = clamp((d-k.tuck)/d, 0, k.reel*k.think*STEP/d);
        h.x += (p.x-h.x)*go; h.y += (p.y-h.y)*go;
      }
      if (i < lag) continue;
      const enemy = path[i];
      const hit = dist(p,enemy.h), exposed = dist(h,enemy.p);
      if (stalking) room = Math.max(room, k.standoff - dist(h,enemy.h));
      risk = Math.max(risk, (k.dodge-exposed)*k.caution);
      if (j < 0 && dist(p,enemy.p) < 2*k.pearl) parry = k.parryValue;
      goal = Math.min(goal, hit + i*k.hurry);
      if (hit <= k.head + k.pearl) break;
    }
    const value = goal + risk - parry + (j < 0 ? k.reelCost : 0)
      + dist(h,path.at(-1).h)*k.pursuit + room*k.reserve;
    if (value < best) { best = value; pick = { dx, dy, down: j >= 0 }; }
  }
  if (m.age < k.windup && dist(me.h, them.p) > k.dodge*2)
    return { dx: distance*m.side, dy: -distance/2, down: true };
  return pick;
}

export function rival(m, view, k) {
  m.age++;
  if (!m.hand) {
    m.hand = { down: true, x: k.x, y: k.y };
    m.recent = Array(Math.round(k.delay/k.think)).fill({ dx: 0, dy: 0, down: true });
  }
  if (!view) return m.hand;
  m.side ??= view[1].p.x < view[1].h.x ? 1 : -1;
  if (m.age % k.think === 0) {
    const pick = choose(m, view, k);
    if (m.age >= m.wait) { m.stroke = pick; m.wait = m.age + k.commit; }
    m.recent.shift(); m.recent.push(m.stroke);
  }
  if (!m.stroke) return m.hand;
  const { down, dx, dy } = m.stroke;
  // Regrip at the edge of the touch surface, just as a thumb has to.
  if (!down || m.hand.x === 0 || m.hand.x === W || m.hand.y === 0 || m.hand.y === H)
    return m.hand = { down: false, x: k.x, y: k.y };
  if (!m.hand.down) return m.hand = { down: true, x: k.x, y: k.y };
  const stride = 1 / (k.gain*k.think);
  return m.hand = { down, x: clamp(m.hand.x + dx*stride, 0, W), y: clamp(m.hand.y + dy*stride, 0, H) };
}
