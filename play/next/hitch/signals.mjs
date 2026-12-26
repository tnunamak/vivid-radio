// A tell is made from the positions on the screen. It never changes
// the animal, the light or the result. An arch above a return length
// needs a low entrance. A high exit alone can't make an overhand.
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
  const diving=!!outer && distance<1 && below>1.02 && s.hunt.mode==="charge";
  // A low shoulder reverses the route. The light needs a little
  // time to shed upward speed before it can dive.
  const high=under && (s.hunt.mode==="wind" || s.hunt.mode==="charge")
    && distance<1.31 && nose.z>.16;
  const lift=!under && s.sun.down && (!!entered || diving);
  const plunge=under && !s.sun.down && (!!entered || high);
  return {loop,outer,entered,x:x/n,y:y/n,distance,below,lift,plunge};
}

// Follow a launch line out through the moving rim. The small fish
// cross the actual skin. On a bent loop the far point can be off centre.
export function farRim(s,gate,angle) {
  const {loop,outer}=gate, p=s.animal.p;
  const left=outer ? loop.j : loop.i, right=outer ? outer.j : loop.j;
  const x=Math.cos(angle),y=Math.sin(angle);
  let best=-Infinity, i;
  for(let k=Math.ceil(left);k<right;k++) {
    const q=p[k], dx=q.x-gate.x,dy=q.y-gate.y;
    const projection=x*dx+y*dy-1.25*Math.abs(dx*y-dy*x);
    if(projection>best) { best=projection; i=k; }
  }
  if(best<.61)return;
  const q=p[i];
  return {i,x:q.x,y:q.y,z:q.z,angle:Math.atan2(q.y-gate.y,q.x-gate.x),reach:Math.hypot(q.x-gate.x,q.y-gate.y)};
}
