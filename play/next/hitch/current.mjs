// The first lunge drives a current through the loop. A short drag
// starts the ride. Its angle and speed come from the actual stroke.
// It runs under the rim until the face follows it through. A hand
// that holds on too long can ride the first breaking wave as well.
import { Math } from "../../kit/maths.mjs";
import { clamp } from "../../kit/run.mjs";
import { opening } from "./signals.mjs";

const { hypot,max,cos,sin }=Math;

export function current() {
  return {warm:0,side:0,along:0,reach:0,pull:0,entered:0,rise:0,
    vx:0,vy:0,spent:false,surfaced:false};
}

// The rim can flash again when the light slips out of the mouth,
// so count each blue charge once. After two misses the next bow
// wave carries the light high, then pulls it under the lip.
function undertow({newcomer,animal:b,hunt:h,sun:a,grab,knot,events}) {
  if(!newcomer || !b.twin || !b.under || h.strikes<2 || grab || knot)return;
  if(h.mode!=="wind" && (h.mode!=="charge" || h.since>115))return;
  // Keep the bearing of the approach. The hand can still steer
  // across the current, and must still escape if the jaws close.
  if(h.undertow?.strike!==h.strikes) {
    const x=a.x-b.p[0].x, y=a.y-b.p[0].y, flow=2.2/(hypot(x,y)||1);
    h.undertow={strike:h.strikes,x:x*flow,y:y*flow,strength:.21,slip:.65,down:false};
  }
  if(!h.undertow.down && h.mode==="charge" && h.since>=26) {
    h.undertow.down=true;
    if(!events.length)events.push({kind:"dive"});
  }
  return h.undertow;
}

export function liftOff(s,finger) {
  const {wave:w,sun:a,hunt:h,tick:t}=s;
  if(!w)return undertow(s);
  if(!finger?.down || t-w.rise>236 || s.grab)w.surfaced=false;
  if(w.spent || s.grab)return;
  if(h.mode==="turn" || h.mode==="cast" || h.mode==="pursue" && !w.rise) {
    w.spent=true;
    return;
  }
  w.warm++;
  if(!w.pull && !a.down)w.side=w.along=w.reach=0;
  if(a.down && finger && !finger.cancel && !w.rise && (finger.down || !w.pull)) {
    const x=finger.x-a.fx, y=finger.y-a.fy;
    w.reach+=hypot(x,y);
    w.along+=x*h.x+y*h.y;
    w.side+=y*h.x-x*h.y;
    // A resting finger can shake a little without pulling the light.
    if(!w.pull && hypot(w.side,w.along)>=5)w.pull=t;
  }
  if(!w.pull)return;
  if(!w.entered && opening(s)?.entered)w.entered=t;
  if(!w.entered && h.mode==="charge" && h.since>104) {
    w.spent=true;
    return;
  }
  if(!w.rise && w.entered && t-w.entered>=(finger?.down ? 53 : 28)) {
    w.rise=t; w.surfaced=!!finger?.down;
    s.events.push({kind:"break"});
  }
  if(!w.rise) {
    const stretch=max(32,w.reach);
    const across=clamp(w.side/stretch,-1,1);
    // The tail breaks the flow on the inside of the curve.
    const yaw=.195*across-.12*s.animal.sign*Math.abs(across);
    const speed=6.3+.35*clamp(w.along/stretch,-1,1)+.22*clamp(w.reach/93,0,1);
    w.vx=speed*(h.x*cos(yaw)-h.y*sin(yaw));
    w.vy=speed*(h.y*cos(yaw)+h.x*sin(yaw));
    const start=w.warm<23 ? .28+.72*w.warm/23 : 1;
    return {x:w.vx*start,y:w.vy*start,strength:.77,down:true,slip:.4};
  }
  const age=t-w.rise;
  if(age>=132) {
    w.spent=true;
    return;
  }
  const kick=1.34*Math.exp(-.012*max(0,age-22));
  return {x:w.vx*kick,y:w.vy*kick,strength:.73*(1-.73*age/132),down:false,slip:.21};
}

export function surge(s,speed) {
  const {wave:w,hunt:h}=s;
  if(!w || w.spent || s.grab)return speed;
  // A tap lets the light float up. Keep watching it there and
  // start the lunge as it dips back to its resting depth. Otherwise
  // the head is already over the rim when the next swipe arrives.
  if(w.warm<95 && h.mode==="wind") {
    if(!s.sun.down && !w.pull || s.sun.z>.38) {
      h.since=0;
      return .16;
    }
    if(!w.pull && h.since>=26) {
      h.since=26;
      return .16;
    }
  }
  // When the shoulders enter the narrow part, the back has to
  // straighten against the rim before it can drive the head again.
  const age=s.tick-w.entered;
  if(!w.entered || w.rise || age<=19)return speed;
  return speed*(age<=28 ? .56 : .15);
}
