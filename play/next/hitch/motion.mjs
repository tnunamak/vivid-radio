// The lens follows the light, then the threaded loop as it pulls
// tight. Nothing in the rules depends on the shape of the screen.
import { clamp, mix } from "../../kit/run.mjs";
import { LONG } from "./body.mjs";
import { gill } from "./mind.mjs";
import { opening, farRim, tied } from "./signals.mjs";
import { seeming } from "./knot.mjs";
const { sin, cos, exp, min, max, abs, hypot, sqrt } = Math;
const stride = 4*(LONG+1);
const LOST = .2; // Seconds without a knot until it counts as opened.

export function movement(width,height) {
  return {
    width,height, time:0, round:0, x:0,y:0, size:0, tilt:0, spin:null, roll:0, bite:0, cheek:0, pad:0,
    buoy:0, closed:0, warning:0, depart:null, haven:null, charge:0, turn:0, blink:0, flash:0, pop:0, gate:null, hold:null, slack:null, opened:null, signal:0, castAt:0, rim:null, heading:0, thread:0,
    iris:{x:0,y:0,z:0}, gulp:-1, lesson:false, pressure:0, flare:-9, liftAt:-9, spine:new Float32Array(3*stride), trail:[], bursts:[], marks:[],
  };
}

// Only roll the view once the point is won. Fit the snout and the
// gripping loops to the long side of the glass, even on a sideways phone.
function portrait(m,s,ratio,dt) {
  const {animal:b,finish:f,sun}=s, head=b.p[0];
  const dx=head.x-f.x, dy=head.y-f.y;
  const phase=clamp((s.rest-4)/155,0,1), blend=phase*phase*(3-2*phase);
  const angle=ratio>.86 ? -Math.atan2(dy,dx) : Math.atan2(dx,dy);
  const nearest=angle+Math.PI*Math.round(((m.spin||0)-angle)/Math.PI);
  if(m.spin===null) m.spin=nearest;
  if(hypot(dx,dy)>2) m.spin=mix(m.spin,nearest,1-exp(-dt*3.5));
  m.tilt=blend*clamp(m.spin*.93,-1.86,1.86);
  const c=cos(m.tilt),r=sin(m.tilt);
  let x0=-1.96, x1=1.96, y0=-1.96, y1=1.96;
  const include=(p,w)=>{
    const x=c*(p.x-f.x)-r*(p.y-f.y), y=r*(p.x-f.x)+c*(p.y-f.y);
    const radius=w+max(0,p.z*.057)*hypot(x,y);
    x0=min(x0,x-radius); x1=max(x1,x+radius);
    y0=min(y0,y-radius); y1=max(y1,y+radius);
  };
  for(let i=0;i<6;i++) include(b.p[i],1.21);
  for(let i=6;i<=max(...f.links);i+=2) include(b.p[i],.59);
  include(sun,.65);
  const faceY=r*dx+c*dy, centerY=(y0+y1)*.5;
  const size=max(5.52,x1-x0+.62,ratio*(y1-y0)*1.18,ratio*(faceY-centerY)/.325);
  const x=(x0+x1)*.5, y=centerY+.039*size/ratio;
  return {x:f.x+c*x+r*y,y:f.y-r*x+c*y,size};
}

// Keep the closest sizeable aperture in reach. A late player has to see
// the far rim during the turn, before the two strands have actually met.
function frameLoop(s,m,ratio) {
  const p=s.animal.p, light=s.sun, {cast}=s.hunt;
  let best=null, merit=Infinity;
  for(const q of s.crossings) {
    if(q.j-q.i<15 || q.j-q.i>115) continue;
    let x0=q.x,x1=q.x,y0=q.y,y1=q.y,x=q.x,y=q.y,area=0;
    for(let i=Math.ceil(q.i);i<q.j;i++) {
      const u=p[i];
      x0=min(x0,u.x); x1=max(x1,u.x); y0=min(y0,u.y); y1=max(y1,u.y);
      area+=x*u.y-y*u.x; x=u.x; y=u.y;
    }
    area=abs(area+x*q.y-y*q.x)*.5;
    if(area<1.82)continue;
    const far=hypot(light.x-(x0+x1)*.5,light.y-(y0+y1)*.5);
    const cost=far+.014*q.i+.28*max(0,4.2-area)+.23*max(0,max(x1-x0,y1-y0)-6);
    if(cost<merit) { merit=cost; best={x0,x1,y0,y1}; }
  }
  if(!s.knot && !s.grab && cast) {
    const twin=s.animal.twin;
    const start=cast.arc;
    const opening=twin ? cast.phi-1.5*Math.PI : 6.3-start;
    if(opening>0) {
      // Draw the part of the next turn the face is already making.
      // A double loop sweeps round an offset centre. At the end
      // of its circuit it crosses the same piece of water twice.
      m.haven={x:cast.x+(twin ? cast.dx : 0),y:cast.y+(twin ? cast.dy : 0),
        r:cast.radius,twin,opening,begin:start,sign:twin ? -cast.sign : cast.sign,
        turn:twin ? cast.phi : cast.last};
    }
  }
  if(cast && !s.animal.twin && (!best || merit>6.9 && cast.arc>2.54)) {
    const r=cast.radius+.22;
    best={x0:cast.x-r,x1:cast.x+r,y0:cast.y-r,y1:cast.y+r};
  }
  if(cast && s.animal.twin && (!best || merit>7.2)) {
    const {x,y,radius:r,dx,dy}=cast;
    const cx=x+dx,cy=y+dy;
    const w=2.29*r;
    best={x0:cx-w,x1:cx+w,y0:cy-w,y1:cy+w};
  }
  if(!best)return null;
  const range=max(18.8,ratio*13.5,m.size*.88);
  const center=(lo,hi,v)=>clamp((lo+hi)*.5,v-.49*range,v+.49*range);
  const cx=center(best.x0,best.x1,light.x),cy=center(best.y0,best.y1,light.y);
  const rx=min((best.x1-best.x0)*.5,3.06),ry=min((best.y1-best.y0)*.5,3.66);
  return {left:cx-rx,right:cx+rx,top:cy-ry,bottom:cy+ry};
}

function lens(m,s,dt,fresh) {
  const a=s.sun, p=s.animal.p[0], ratio=m.width/m.height;
  const done=s.phase!=="hunt", tie=s.knot;
  let left=min(a.x,p.x), top=min(a.y,p.y), right=max(a.x,p.x), bottom=max(a.y,p.y);
  m.haven=null;
  if (tie && !done) for (const k of tie.d ? [tie.a,tie.b,tie.c,tie.d] : [tie.a,tie.b,tie.c]) {
    left=min(left,k.x-1.32); right=max(right,k.x+1.32);
    top=min(top,k.y-1.32); bottom=max(bottom,k.y+1.32);
  }
  const loop=!done && !tie && s.roundTick>55 && frameLoop(s,m,ratio);
  if(!done) {
    if(loop) {
      const fade=clamp((s.roundTick-55)/65,0,1);
      left=mix(left,min(left,loop.left+.12),fade);
      right=mix(right,max(right,loop.right-.12),fade);
      top=mix(top,min(top,loop.top+.12),fade);
      bottom=mix(bottom,max(bottom,loop.bottom-.12),fade);
    }
  }
  let x=(left+right)/2,y=(top+bottom)/2;
  const spread=max(6.83,ratio*8.8,right-left+2.89,ratio*(bottom-top+3.3));
  const open=clamp(1-s.roundTick/114,0,1);
  const focus=s.grab ? clamp(s.grab.ticks/39,0,1) : 0;
  if(done && s.last) {x=p.x; y=p.y;}
  if (open) {
    x=mix(x,s.animal.twin ? -s.animal.sign*.86 : s.animal.sign*max(.33,abs(p.x)-2.09),open);
    y=mix(y,.01,open);
  }
  if (s.hunt.cast && !tie) {
    x=mix(x,s.hunt.cast.x,.12); y=mix(y,s.hunt.cast.y,.12);
  }
  const close=loop || tie ? max(5.21,right-left+1.93,ratio*(bottom-top+2.82)) : max(4.29,ratio*6.3);
  let size=mix(mix(spread,max(s.animal.twin ? 9.94 : 7.53,ratio*10.26),open),close,focus);
  if (done && s.finish) {
    const shot=portrait(m,s,ratio,dt);
    x=shot.x; y=shot.y; size=shot.size;
  } else { m.tilt=0; m.spin=null; }
  // A press anywhere catches the light. If a thumb lands directly
  // on it, let the view rise above the pad. Keep the face on screen.
  const held=a.down && !done && !m.lesson;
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
    let lift=max(0,(dy+89)/unit*pass,(ey+77)/view*clear);
    if(m.rim) {
      const k=m.width/size/(1-m.rim.z*.052);
      const rimX=.5*m.width+(m.rim.x-x)*k-a.fx*scale;
      const rimY=.5*m.height+(m.rim.y-y)*k-a.fy*scale;
      const cover=clamp((146-abs(rimX))/88,0,1)*clamp((170-rimY)/87,0,1);
      lift=max(lift,(rimY+77)/k*cover);
    }
    const room=max(0,(.5*m.height-52)/unit+top-y);
    y+=min(room,.26*m.height/unit,lift);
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
    // Enlarge the view just enough for both edges to be possible,
    // even on a wake launch faster than the lens can catch.
    const eye=s.animal.p[1], edge=m.rim || a;
    const x0=min(a.x,p.x,eye.x,edge.x), x1=max(a.x,p.x,eye.x,edge.x);
    const y0=min(a.y,p.y,eye.y,edge.y), y1=max(a.y,p.y,eye.y,edge.y);
    const near=1-.052*max(a.z,p.z,eye.z,edge.z);
    const fit=.398*near;
    m.size=max(m.size,(x1-x0)*.5/fit,(y1-y0)*ratio*.5/fit);
    const room=fit*m.size;
    m.x=clamp(m.x,x1-room,x0+room);
    m.y=clamp(m.y,y1-room/ratio,y0+room/ratio);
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
    m.buoy=0; m.pressure=0; m.flare=-9; m.liftAt=-9;
    m.signal=0; m.gate=null; m.castAt=t; m.rim=null; m.thread=0;
    m.heading=Math.atan2(h.y,h.x);
    m.pop=s.tick ? 1 : 0;
  }
  const flashed=m.gate?.lift || m.gate?.plunge, waiting=h.mode==="wind";
  m.gate=opening(s);
  // The school leaves at the bank. Keep its heading while the
  // finger moves, even if it carries the light past the rim.
  if(fresh || !waiting && h.mode!=="charge")m.depart=null;
  if(waiting && h.strikes && !m.depart) {
    m.depart={x:a.x,y:a.y};
    m.heading=Math.atan2(a.y-p.y,a.x-p.x);
  }
  const cleared=m.gate?.entered && (b.under ? a.down && a.z<-.42 : a.z>.35);
  m.rim=m.gate && !cleared && (waiting || h.mode==="charge") ? farRim(s,m.gate,m.heading,m.depart) : null;
  lens(m,s,dt,fresh);
  const near=h.mode==="cast" ? 0 : clamp(1.24-d*.27,0,1);
  const effort=min(1,abs(b.whip)), slack=s.finish ? clamp((s.rest-211)/102,0,1) : 0;
  const power=s.finish ? (.27+.73*effort)*(1-slack) :
    waiting ? min(1,h.since/42) : h.mode==="charge" ? 1 : near*.6;
  const latch=!!s.grab;
  m.closed=gill(s);
  m.warning=m.closed && s.phase==="hunt" && !h.safe && (h.mode==="pursue" || h.mode==="charge") ?
    clamp((3.18-d)*.69,0,1) : 0;
  m.gulp=s.last===1 ? s.rest/140 : -1;
  const snap=m.gulp>=0 ? .07+.42*sin(m.gulp*4.3+.42)**4 :
    s.finish ? (.28+.71*effort)*(1-slack)+.07 :
    latch ? .24 : .12+.065*sin(t*4.3)+near*.76+power*.16;
  m.bite=mix(m.bite,snap,1-exp(-dt*(latch ? 24 : 12)));
  m.cheek=mix(m.cheek,latch ? 1 : max(near*.56,m.warning*.89),1-exp(-dt*13));
  m.charge=mix(m.charge,power,1-exp(-dt*10));
  m.turn=mix(m.turn,b.turn/4.7,1-exp(-dt*7));
  const twist=-b.sign*(.999-.6*m.cheek)+.33*m.turn+.14*sin(t*2.3)+b.whip*.47;
  m.roll=mix(m.roll,twist,1-exp(-dt*6));
  m.blink=s.tick ? min(1,.12+s.roundTick/18) :
    max(.035,.78+.11*sin(t*2.2)-.96*exp(-128*((t+2)%5.7-3.4)**2));
  if(s.finish) m.blink=max(.05,1-.59*effort-.94*slack);
  if(m.gulp>=0)m.blink=max(.04,1-1.07*exp(-110*(m.gulp-.34)**2));
  m.thread=mix(m.thread,s.knot && s.phase==="hunt" ? 1 : 0,1-exp(-dt*9));
  // In the reversed turn the hand stays above the water until
  // the face rises through the first lip, then dives.
  const high=b.under && m.rim && !m.gate.entered && waiting;
  m.buoy=mix(m.buoy,high ? 1 : 0,1-exp(-dt*16));
  const signal=m.gate?.lift || m.gate?.plunge;
  if (signal && !flashed) {
    m.flare=t;
    m.bursts.push({kind:b.under ? "plunge":"surface",x:a.x,y:a.y,z:a.z,at:t});
  }
  const pressed=s.wave?.pull && !s.wave.spent ? !s.wave.rise : a.down;
  if(s.events.some(e=>e.kind==="break" || e.kind==="lift" && !pressed))m.liftAt=t;
  m.pressure=mix(m.pressure,pressed && !s.grab && s.phase==="hunt" ? 1 : 0,1-exp(-dt*19));
  m.signal=mix(m.signal,signal ? 1 : 0,1-exp(-dt*22));
  m.flash*=exp(-dt*2.4); m.pop*=exp(-dt*6.6);
  if (!s.tick) return;
  // The ring on the knot closes as it is tied. m.opened holds for one step, when it came to nothing.
  const pull=s.phase==="hunt" ? tied(s) : null, was=m.hold; m.opened=null;
  // What only looks like a knot has the same ring, and it stays open.
  const looks=pull===null && s.phase==="hunt" && !s.grab ? seeming(s.crossings) : null, old=m.slack;
  if(looks) {
    const {x,y,i,j}=looks.b, z=max(s.animal.p[Math.round(i)].z,s.animal.p[Math.round(j)].z), k=1-exp(-dt*12);
    m.slack=old ? {x:mix(old.x,x,k),y:mix(old.y,y,k),z:mix(old.z,z,k),since:old.since,at:t} : {x,y,z,since:t,at:t};
  } else if(old && (pull!==null || s.phase!=="hunt" || t-old.at>LOST)) m.slack=null;
  if(pull!==null) {
    const {x,y,i,j}=s.knot.b, z=max(s.animal.p[Math.round(i)].z,s.animal.p[Math.round(j)].z), k=1-exp(-dt*12);
    m.hold=was ? {x:mix(was.x,x,k),y:mix(was.y,y,k),z:mix(was.z,z,k),tied:mix(was.tied,pull,k),at:t} : {x,y,z,tied:0,at:t};
  } else if(was && (s.phase!=="hunt" || t-was.at>LOST)) {
    m.hold=null;
    if(s.phase==="hunt" || s.last===1) { m.opened={...was,eaten:s.last===1 && s.phase!=="hunt"}; m.bursts.push({kind:"opened",x:was.x,y:was.y,z:was.z,at:t}); }
  }
  for(const e of s.events) {
    if (e.kind==="ready") m.castAt=t;
    if (e.kind==="thread") {
      const {a,b,c,d}=s.knot;
      for(const q of [a,b,c,d]) if(q) {
        const z=s.animal.p[Math.round(q.over>0 ? q.i : q.j)].z;
        m.bursts.push({kind:"thread",x:q.x,y:q.y,z:z+.24,at:t});
      }
    }
    if (["dive","lift","slip","grab","knot","caught","strike"].includes(e.kind)) {
      const q=e.kind==="strike" ? p : e.kind==="knot" ? s.knot.b : a;
      m.bursts.push({kind:e.kind,x:q.x,y:q.y,z:q.z ?? 0,at:t,vx:a.vx,vy:a.vy});
    }
    if(e.kind==="heave") {
      m.bursts.push({kind:"strain",x:p.x,y:p.y,z:p.z,at:t});
      m.flash=max(m.flash,.56*e.power);
    }
    if(e.kind==="knot") {
      m.flash=1; m.marks.push(Math.round(s.knot.a.i+s.knot.span*.5));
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
    if(i===0) {
      // The near eye sits in the moving head frame. Keep its gleam
      // on the scales directly in front as it dives beneath a coil.
      const X=out[stride],Y=out[stride+1],Z=out[stride+2];
      const U=out[2*stride],V=out[2*stride+1],W=out[2*stride+2];
      const side=Z*(1-.052*out[2])+.052*(X*(m.x-out[0])+Y*(m.y-out[1]))>0 ? 1 : -1;
      const unit=s.animal.radius/.263;
      m.iris.x=out[0]+unit*(-.288*x+.37*side*X+.295*U);
      m.iris.y=out[1]+unit*(-.288*y+.37*side*Y+.295*V);
      m.iris.z=out[2]+unit*(-.288*z+.37*side*Z+.295*W);
    }
  }
  return out;
}
