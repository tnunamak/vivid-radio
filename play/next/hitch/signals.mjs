// A tell is made from the positions on the screen. It never changes
// the animal, the light or the result. An arch above a return length
// needs a low entrance. A high exit alone can't make an overhand.
import { Math } from "../../kit/maths.mjs";

export function opening(s) {
  if (s.phase!=="hunt" || s.knot || s.grab) return;
  const b=s.animal.p, nose=b[0], crossings=s.crossings;
  let loop, outer;
  const {under}=s.animal, up=under ? -1 : 1;
  for(const q of crossings) {
    if (q.i>45 || q.j-q.i<23 || q.over!==up) continue;
    if(s.animal.twin) {
      for(const f of crossings) {
        if(f.hand===q.hand || f.over!==q.over || f.i<=q.i || f.i>=q.j || f.j<=q.j) continue;
        if(!outer || f.j<outer.j) { loop=q; outer=f; }
      }
    } else if(!loop || q.j-q.i>loop.j-loop.i) loop=q;
  }
  if(!loop) return;
  // In a double loop the return length is beyond the first
  // crossover. The two apertures are closer together. Signal the
  // dive as it clears the first lip so there is time to rise again.
  const left=outer ? loop.j : loop.i, right=outer ? outer.j : loop.j;
  const entered=crossings.find(q=>q.over*up<0 && q.hand===loop.hand &&
      q.i<loop.i && q.j>left && q.j<right);
  let nearest=Infinity, below=0, x=0, y=0, n=0;
  for(let i=Math.ceil(left);i<right;i++) {
    const p=b[i], d=(p.x-nose.x)**2+(p.y-nose.y)**2;
    x+=p.x; y+=p.y; n++;
    if (d<nearest) { nearest=d; below=p.z-nose.z; }
  }
  if(!n) return;
  const distance=Math.sqrt(nearest);
  const charging=s.hunt.mode==="charge";
  const unassisted=!s.wave;
  const diving=!!outer && distance<1 && below>1.02 && charging;
  const wind=s.sun.age-s.hunt.since/120;
  // A late press needs an earlier flash. In a first hunt let the
  // warning distance shrink gradually as the hand gets quicker.
  // One tick of difference used to cost the entire warning.
  const warning=s.newcomer ? Math.max(0,Math.min(1.4,(.46-wind)*10)) : wind<.324 ? 1.4 : 0;
  const call=unassisted && !under && !outer && charging
    && distance<(s.hunt.strikes ? warning : 1.3) && below>.12;
  // A low shoulder reverses the route. The light needs a little
  // time to shed upward speed before it can dive.
  const high=under && (s.hunt.mode==="wind" || s.hunt.mode==="charge")
    && distance<(s.animal.twin ? 1.43 : 1.31) && nose.z>.16;
  const pressed=s.wave?.pull && !s.wave.spent ? !s.wave.rise : s.sun.down;
  const lift=!under && pressed && (!!entered || diving || call);
  const plunge=under && !s.sun.down && (!!entered || high);
  return {loop,outer,entered,x:x/n,y:y/n,distance,below,lift,plunge};
}

// How far the knot is tied, from 0 to 1: what the rules ask of it, namely a short loop whose parts touch, a pull on it,
// and that all this lasts. It falls again when the pull ends.
export function tied(s) {
  const k=s.knot, part=v=>Math.max(0,Math.min(1,v)); if(!k) return null;
  const [most,room]=s.animal.twin ? [99,50] : [70,30];
  return .3*part(1-(k.span-most)/room)+.3*part(1-(k.gap-.2)*4)+.2*part(s.animal.strain/12)+.2*part(s.tight/48);
}

// The side by which the light gets out of the jaws: the open one, and when both are, the one it already moves to.
export function out(s) {
  const g=s.grab; if(!g) return null;
  const side=Math.abs(g.closed)>.34 ? -Math.sign(g.closed) : Math.abs(g.side)>.12 ? Math.sign(g.side) : s.animal.sign;
  return {x:-g.y*side,y:g.x*side,side};
}

// Follow a launch line out through the moving rim. The small fish
// cross the actual skin. On a bent loop the far point can be off centre.
export function farRim(s,gate,angle,start) {
  const {loop,outer}=gate, p=s.animal.p;
  // In a figure-eight the sun starts off the centre of the second
  // lobe. Trace the ray from the sun through both rims.
  const right=outer ? Math.min(p.length,outer.j+23) : loop.j;
  const x=Math.cos(angle),y=Math.sin(angle);
  const ax=start?.x ?? s.hunt.ax,ay=start?.y ?? s.hunt.ay;
  let best=-Infinity, i;
  for(let k=Math.ceil(loop.i);k<right;k++) {
    const q=p[k], dx=q.x-ax,dy=q.y-ay;
    const projection=x*dx+y*dy-4*Math.abs(dx*y-dy*x);
    if(projection>best) { best=projection; i=k; }
  }
  if(best<.31 && !outer)return;
  const q=p[i];
  return {i,x:q.x,y:q.y,z:q.z,angle:Math.atan2(q.y-ay,q.x-ax),reach:Math.hypot(q.x-ax,q.y-ay),ax,ay};
}
