// The lens follows the light, then the threaded loop as it pulls
// tight. Nothing in the rules depends on the shape of the screen.
import { clamp, mix } from "../../kit/run.mjs";
import { LONG } from "./body.mjs";
import { opening } from "./signals.mjs";
const { sin, cos, exp, min, max, abs, hypot, sqrt } = Math;
const stride = 4*(LONG+1);

export function movement(width,height) {
  return {
    width,height, time:0, round:0, x:0,y:0, size:0, roll:0, bite:0, cheek:0, pad:0,
    charge:0, turn:0, blink:0, flash:0, pop:0, gate:null, signal:0, castAt:0,
    spine:new Float32Array(3*stride), trail:[], bursts:[], marks:[],
  };
}

function lens(m,s,dt,fresh) {
  const a=s.sun, p=s.animal.p[0], ratio=m.width/m.height;
  const done=s.phase!=="hunt", tie=s.knot;
  let left=min(a.x,p.x), top=min(a.y,p.y), right=max(a.x,p.x), bottom=max(a.y,p.y);
  if (tie) for (const k of tie.d ? [tie.a,tie.b,tie.c,tie.d] : [tie.a,tie.b,tie.c]) {
    left=min(left,k.x-1.32); right=max(right,k.x+1.32);
    top=min(top,k.y-1.32); bottom=max(bottom,k.y+1.32);
  }
  let x=(left+right)/2,y=(top+bottom)/2;
  const spread=max(6.83,ratio*8.8,right-left+2.89,ratio*(bottom-top+3.3));
  const open=clamp(1-s.roundTick/114,0,1);
  const focus=s.grab ? clamp(s.grab.ticks/39,0,1) : 0;
  if (open) {
    x=mix(x,s.animal.twin ? -s.animal.sign*.86 : s.animal.sign*max(.33,abs(p.x)-2.09),open);
    y=mix(y,.01,open);
  }
  if (s.hunt.cast && !tie) {
    x=mix(x,s.hunt.cast.x,.43); y=mix(y,s.hunt.cast.y,.43);
  }
  let size=mix(mix(spread,max(s.animal.twin ? 9.94 : 7.53,ratio*10.26),open), max(4.29,ratio*6.3),focus);
  if (done && !s.last && tie) {
    const pull=clamp((s.rest-10)/95,0,1);
    x=mix(x,(tie.a.x+tie.b.x+tie.c.x)/3,pull);
    y=mix(y,(tie.a.y+tie.b.y+tie.c.y)/3,pull);
    size=mix(size,max(5.85,ratio*6.65),pull);
  }
  // A press anywhere catches the light. If a thumb lands directly
  // on it, let the view rise above the pad. Keep the face on screen.
  const held=a.down && !done;
  if (held) {
    const unit=m.width/size/(1-a.z*.052);
    const scale=Math.min(m.width/400,m.height/590);
    const dx=.5*m.width+(a.x-x)*unit-a.fx*scale;
    const dy=.5*m.height+(a.y-y)*unit-a.fy*scale;
    const pupil=s.animal.p[1], view=m.width/size/(1-pupil.z*.052);
    const ex=.5*m.width+(pupil.x-x)*view-a.fx*scale;
    const ey=.5*m.height+(pupil.y-y)*view-a.fy*scale;
    const pass=clamp((164-abs(dx))/75,0,1);
    const clear=clamp((127-abs(ex))/59,0,1)*clamp((201-ey)/95,0,1);
    const room=max(0,(.5*m.height-52)/unit+top-y);
    y+=min(room,.26*m.height/unit,max(0,(dy+89)/unit*pass,(ey+77)/view*clear));
    if (ratio>1.1) {
      if(!m.pad) m.pad=dx<0 ? -1 : 1;
      const close=clamp((133-abs(dy))/60,0,1);
      x-=m.pad*min(.18*m.width,max(0,104-dx*m.pad)*pass*close)/unit;
    }
  } else m.pad=0;
  const chase=fresh ? 1 : 1-exp(-dt*(held ? 14.4 : tie ? 7.6 : 9.7));
  m.x=mix(m.x,x,chase); m.y=mix(m.y,y,chase);
  m.size=mix(m.size,size,fresh ? 1 : 1-exp(-dt*(size>m.size ? 9.4 : 4.75)));
  if (!done) {
    // Keep the sun inside both thumb margins even on a full wake launch.
    const margin=.37*m.size;
    m.x=clamp(m.x,a.x-margin,a.x+margin);
    m.y=clamp(m.y,a.y-margin/ratio,a.y+margin/ratio);
  }
}

export function refit(m,s,width,height) {
  m.width=width; m.height=height;
  lens(m,s,0,true);
}

export function move(m,s,dt) {
  const b=s.animal,h=s.hunt,a=s.sun,p=b.p[0], fresh=m.round!==s.round;
  const t=m.time+=dt, d=hypot(a.x-p.x,a.y-p.y,a.z-p.z);
  if(fresh) {
    m.round=s.round; m.trail.length=m.bursts.length=0;
    m.roll=-b.sign*.94; m.bite=.27; m.turn=0; m.cheek=0; m.charge=0;
    m.signal=0; m.gate=null; m.castAt=t;
    m.pop=s.tick ? 1 : 0;
  }
  lens(m,s,dt,fresh);
  const near=h.mode==="cast" ? 0 : clamp(1.24-d*.27,0,1);
  const waiting=h.mode==="wind";
  const power=waiting ? min(1,h.since/42) : h.mode==="charge" ? 1 : near*.6;
  const latch=!!s.grab;
  const snap=latch ? .24 : .12+.065*sin(t*4.3)+near*.76+power*.16;
  m.bite=mix(m.bite,snap,1-exp(-dt*(latch ? 24 : 12)));
  m.cheek=mix(m.cheek,latch ? 1 : near*.56,1-exp(-dt*13));
  m.charge=mix(m.charge,power,1-exp(-dt*10));
  m.turn=mix(m.turn,b.turn/4.7,1-exp(-dt*7));
  const twist=-b.sign*(.999-.6*m.cheek)+.33*m.turn+.14*sin(t*2.3);
  m.roll=mix(m.roll,twist,1-exp(-dt*6));
  m.blink=s.tick ? min(1,.12+s.roundTick/18) :
    max(.035,.78+.11*sin(t*2.2)-.96*exp(-128*((t+2)%5.7-3.4)**2));
  const flashed=m.gate?.lift;
  m.gate=opening(s);
  if (m.gate?.lift && !flashed) {
    m.bursts.push({kind:"surface",x:a.x,y:a.y,z:a.z,at:t});
  }
  m.signal=mix(m.signal,m.gate?.lift ? 1 : 0,1-exp(-dt*22));
  m.flash*=exp(-dt*2.4); m.pop*=exp(-dt*6.6);
  if (!s.tick) return;
  for(const e of s.events) {
    if (e.kind==="ready") m.castAt=t;
    if (["dive","lift","slip","grab","knot","caught","strike"].includes(e.kind)) {
      const q=e.kind==="strike" ? p : e.kind==="knot" ? s.knot.b : a;
      m.bursts.push({kind:e.kind,x:q.x,y:q.y,z:q.z ?? 0,at:t,vx:a.vx,vy:a.vy});
    }
    if(e.kind==="knot") {
      m.flash=1; m.marks.push(Math.round((s.knot.a.i+s.knot.c.j)*.5));
    }
  }
  while(m.bursts.length && t-m.bursts[0].at>1.9) m.bursts.shift();
  if(s.tick%2===0 && !s.over) m.trail.push({x:a.x,y:a.y,z:a.z,at:t});
  while(m.trail.length && t-m.trail[0].at>.65) m.trail.shift();
}

// Transport the frame instead of making each ring face the camera.
// The dorsal fin can twist but cannot flip when a bend points at us.
export function bones(m,s) {
  const {p}=s.animal, out=m.spine, t=m.time, idle=!s.tick;
  let sx=0,sy=0,sz=0;
  for(let i=0;i<p.length;i++) {
    const q=p[i], a=p[max(i-1,0)], b=p[min(i+1,p.length-1)];
    let x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
    const len=1/(sqrt(x*x+y*y+z*z)||1);
    x*=len;y*=len;z*=len;
    if (!i) {sx=-y; sy=x;}
    const dot=x*sx+y*sy+z*sz;
    const follow=max(0,.018+.07*(1-abs(z)));
    sx-=dot*x+y*follow; sy-=dot*y-x*follow; sz-=dot*z;
    const l=1/(sqrt(sx*sx+sy*sy+sz*sz)||1);
    sx*=l;sy*=l;sz*=l;
    const roll=m.roll*exp(-i*.087)+.43*sin(i*.16-t*2.85)*min(1,i/10);
    const c=cos(roll), d=sin(roll);
    const ux=sy*z-sz*y, uy=sz*x-sx*z, uz=sx*y-sy*x;
    const k=4*i;
    const wave=idle ? .055*sin(t*1.4-i*.23) : 0;
    out[k]=q.x+sx*wave; out[k+1]=q.y+sy*wave;
    out[k+2]=q.z+(idle ? .07*cos(t*1.35-i*.18) : 0);
    out[k+3]=q.r*(1+.032*sin(i*.34-t*5.4)*exp(-i*.039));
    out[k+stride]=sx*c-ux*d;
    out[k+stride+1]=sy*c-uy*d;
    out[k+stride+2]=sz*c-uz*d;
    const run=exp(-.0065*(i-14+23*Math.sin(2.7*t))**2);
    out[k+stride+3]=min(1,.12+m.charge*(run+.57*exp(-i*.045))+.32*s.animal.squeeze);
    out[k+stride*2]=-ux*c-sx*d;
    out[k+stride*2+1]=-uy*c-sy*d;
    out[k+stride*2+2]=-uz*c-sz*d;
    out[k+stride*2+3]=min(1,q.load);
  }
  return out;
}
