// A tell is made from the positions on the screen. It never changes
// the animal, the light or the result. An arch above a return length
// needs a low entrance. A high exit alone can't make an overhand.
export function opening(s) {
  if (s.phase!=="hunt" || s.knot || s.grab) return;
  const b=s.animal.p, nose=b[0], crossings=s.crossings;
  let loop;
  for(const q of crossings) {
    if (q.i>45 || q.j-q.i<23 || q.over!==1) continue;
    if (!loop || q.j-q.i>loop.j-loop.i) loop=q;
  }
  if(!loop) return;
  const entered=crossings.find(q=>q.over<0 && q.hand===loop.hand &&
      q.i<loop.i && q.j>loop.i && q.j<loop.j);
  let nearest=Infinity, below=0, x=0, y=0, n=0;
  for(let i=Math.ceil(loop.i);i<loop.j;i++) {
    const p=b[i], d=(p.x-nose.x)**2+(p.y-nose.y)**2;
    x+=p.x; y+=p.y; n++;
    if (d<nearest) { nearest=d; below=p.z-nose.z; }
  }
  // A close pass can still be a feint. Flash only after a real crossing.
  return {loop,entered,x:x/n,y:y/n,distance:Math.sqrt(nearest),below,
    lift:s.sun.down && !!entered};
}
