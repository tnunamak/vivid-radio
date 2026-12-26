// Rip always opens wide on one side, then cuts across the expected path.
// Reverse during the hook to make the throw go wide. On the hunt Rip dives
// at the first close pass, even if the silk is about to swing out of reach.
import { Math } from "../../kit/maths.mjs";
import { STEP, W, H, dist, clamp } from "../../kit/run.mjs";

const ahead = (b,t) => ({ x:b.x+b.vx*t, y:b.y+b.vy*t });
function choose(m,view,k) {
  const {heads:[them,me],p,owner,shot} = view;
  const lag = k.delay*STEP, here = ahead(me,lag);
  let target = ahead(p,k.chaseLead), pace = k.rush;
  if (owner===1) {
    m.took ??= m.age;
    pace = k.pace;
    const face = ahead(them,k.lead), gap = dist(face,p)||1;
    const x = (face.x-p.x)/gap, y = (face.y-p.y)/gap;
    const hook = m.side*k.hook;
    if (m.age-m.took < k.windup) {
      target = { x:p.x-y*hook-x*k.knot, y:p.y+x*hook-y*k.knot };
    } else {
      target = face;
      const vx = p.vx + me.vx*k.stroke, vy = p.vy + me.vy*k.stroke;
      const miss = Math.abs(vx*y-vy*x)*gap/(Math.hypot(vx,vy)||1);
      if (miss<k.aim && vx*x+vy*y>k.tapSound || gap<k.knot) return null;
    }
  } else {
    if (m.took!==undefined) { delete m.took; m.side *= -1; }
    // A straight run at a contested serve feeds the first throw. Peel off
    // toward the hook side, then come back at the silk across the line.
    if (owner===null && shot===null && dist(them,p)<k.contest && dist(here,p)<k.contest) {
      m.peel ??= m.age;
      const d = dist(me,p)||1;
      if (m.age-m.peel<k.peel) {
        target.x += (me.y-p.y)*m.side*k.flank/d;
        target.y -= (me.x-p.x)*m.side*k.flank/d;
      }
    }
    if (owner===0) {
      const d = dist(p,them)||1;
      const x=(them.x-p.x)/d, y=(them.y-p.y)/d;
      // When a swimmer sits between us and the pearl, take the long
      // way around its shoulder. A straight dive would just push faces.
      const behind=(here.x-them.x)*x+(here.y-them.y)*y;
      if (behind>0 && dist(here,p)>k.head+k.pearl+k.reach && d>k.reach) {
        let flank = m.side*k.flank;
        const edge = { x:k.x, y:clamp(p.y,k.y-k.straight,k.y+k.straight) };
        if (dist({x:p.x-y*flank,y:p.y+x*flank},edge)>k.pool-k.head) flank *= -1;
        target.x -= y*flank; target.y += x*flank;
      } else {
        target.x += x*k.knot; target.y += y*k.knot;
      }
    }
    if (((owner===0 && dist(them,p)<k.taut) || shot===0) && dist(here,target)<k.bite && m.age>=m.ready) return null;
  }
  const stride = Math.min(1/k.think,pace*STEP/(dist(here,target)||1))/k.gain;
  return { dx:(target.x-here.x)*stride, dy:(target.y-here.y)*stride };
}

export function rival(m,view,k) {
  m.age++;
  m.ready ??= 0;
  if (!m.hand?.down) return m.hand={down:true,x:k.x,y:k.y};
  if (view && m.age>=m.wait) {
    m.stroke = choose(m,view,k);
    m.wait = m.age+k.think;
    if (!m.stroke) {
      m.ready=m.age+k.jaws+k.recover;
      m.wait=m.age+k.commit;
      return m.hand={down:false};
    }
  }
  if (!m.stroke) return m.hand;
  const {x,y} = m.hand;
  if (x===0 || x===W || y===0 || y===H) return m.hand={down:false};
  return m.hand={down:true,x:clamp(x+m.stroke.dx,0,W),y:clamp(y+m.stroke.dy,0,H)};
}
