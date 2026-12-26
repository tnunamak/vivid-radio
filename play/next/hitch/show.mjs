// An untouched pool shows one chase. A second, ordinary match owns
// the input and the log from the very first press.
import { start,step } from "./rules.mjs";
import { opening } from "./signals.mjs";
import { Math } from "../../kit/maths.mjs";
import { clamp,tenth } from "../../kit/run.mjs";

export function show(seed) {
  const s=start(seed), {x,y,u,v}=s.hunt;
  let flare=Infinity,turn=Infinity,cross=u,side=v,pried=false;
  function next() {
    const {tick:t,sun:a,animal:b,grab:g}=s;
    if(opening(s)?.lift)flare=Math.min(flare,t+28);
    const p=b.p[0];
    if(t>143 && Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<2.6)turn=Math.min(turn,t+30);
    if(g&&!pried) {
      pried=true; turn=t+27;
      cross=-g.y; side=g.x;
    }
    const out=clamp((t-30)*1.94,0,140)-63;
    const dash=clamp(t-turn,0,52)*2.77;
    const finger=t<turn ? {down:t<flare,x:tenth(200+x*out),y:tenth(482+y*out)} :
      {down:dash<140,x:tenth(200+cross*dash),y:tenth(465+side*dash)};
    step(s,finger);
    return s.rest>151 || s.last===1 || s.tick>=966;
  }
  return {s,next};
}
