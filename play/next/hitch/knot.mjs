// Read the diagram of the moving tube from the camera. The solver never
// sees these crossings. A pile of loops, however tight, scores nothing.
import { Math } from "../../kit/maths.mjs";
import { mix } from "../../kit/run.mjs";

// On a steep strand the gap along a viewing ray can be large while
// the flanks are touching. Check the very same balls as the solver,
// within two links of each intersection on each of its two branches.
export function gapAt(p,x,y) {
  const left=Math.round(x), right=Math.round(y);
  let gap=Infinity;
  for (let i=Math.max(0,left-2);i<=Math.min(p.length-1,left+2);i++) {
    const a=p[i];
    for (let j=Math.max(i+5,right-2);j<=Math.min(p.length-1,right+2);j++) {
      const b=p[j];
      gap=Math.min(gap,Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-a.r-b.r);
    }
  }
  return gap;
}

export function diagram(p) {
  const crossings = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i+1], ux = b.x-a.x, uy = b.y-a.y;
    const x0 = Math.min(a.x,b.x), x1 = Math.max(a.x,b.x), y0 = Math.min(a.y,b.y), y1 = Math.max(a.y,b.y);
    for (let j = i+4; j < p.length-1; j++) {
      const c = p[j], d = p[j+1];
      if ((c.x < x0 && d.x < x0) || (c.x > x1 && d.x > x1) || (c.y < y0 && d.y < y0) || (c.y > y1 && d.y > y1)) continue;
      const vx = d.x-c.x, vy = d.y-c.y, k = ux*vy-uy*vx;
      if (!k) continue;
      const s = ((c.x-a.x)*vy - (c.y-a.y)*vx) / k;
      const t = ((c.x-a.x)*uy - (c.y-a.y)*ux) / k;
      if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
      const dz = mix(a.z,b.z,s) - mix(c.z,d.z,t);
      crossings.push({ i:i+s, j:j+t, x:mix(a.x,b.x,s), y:mix(a.y,b.y,s), gap:gapAt(p,i+s,j+t), over:Math.sign(dz), hand:Math.sign(dz*k) });
    }
  }
  return crossings.sort((a,b) => a.i-b.i);
}

// Two strands can cross and cross back without trapping either one.
// Read both visits along the same spine. Adjacent overpasses and
// adjacent underpasses with opposite twists cancel, as do isolated
// curls. A genuine alternating knot survives both moves.
function untuck(crossings) {
  let xs=crossings;
  while(xs.length>=3) {
    const trail=[];
    for(const q of xs) {
      trail.push({q,t:q.i,top:q.over},{q,t:q.j,top:-q.over});
    }
    trail.sort((a,b)=>a.t-b.t);
    let shorter;
    for(let i=1;i<trail.length;i++) {
      const a=trail[i-1], b=trail[i];
      if(a.q!==b.q) {
        if(a.top!==b.top || a.q.hand===b.q.hand) continue;
        const other=trail.findIndex(e=>e.q===a.q && e!==a);
        const twin=trail.findIndex(e=>e.q===b.q && e!==b);
        if(Math.abs(twin-other)!==1) continue;
      }
      shorter=xs.filter(q=>q!==a.q && q!==b.q);
      break;
    }
    if(!shorter)return xs;
    xs=shorter;
  }
  return xs;
}

// A wake can leave unrelated tail passes projected through the same
// opening. Prefer the tightest real contact among equivalent diagrams.
function tighter(found,next) {
  if(!found) return next;
  if ((next.gap<.2)!==(found.gap<.2)) return next.gap<.2 ? next : found;
  return next.span<found.span ? next : found;
}

// Simplify to check that the knot exists. Measure the grip on the real
// path. The same bend can press the neck twice before doubling back.
function tied(crossings,read,size) {
  const grip=read(crossings);
  if(!grip || crossings.length===size)return grip;
  const simple=untuck(crossings);
  if(simple!==crossings && !read(simple))return null;
  return grip;
}

export const overhand=crossings=>tied(crossings,three,3);
export const figureEight=crossings=>tied(crossings,four,4);

// What looks like a knot to an eye that does not see which part lies above: the same three crossings, wherever they are.
export function seeming(crossings) {
  let found=null;
  for (const a of crossings) for (const b of crossings) {
    if (a.i>=b.i || b.i>=a.j || a.j>=b.j) continue;
    for (const c of crossings) if (b.i<c.i && c.i<a.j && b.j<c.j && (!found || c.j-a.i<found.span)) found={a,b,c,span:c.j-a.i};
  }
  return found;
}

function three(crossings) {
  let found=null;
  // Following the spine, meet A B C A B C, alternating above and below.
  for (const a of crossings) for (const b of crossings) {
    if (a.i >= b.i || a.j >= b.j || a.over === b.over || a.hand !== b.hand) continue;
    for (const c of crossings) {
      if (b.i < c.i && c.i < a.j && b.j < c.j && c.over === a.over && a.hand === c.hand) {
        found=tighter(found,{ a,b,c, span:c.j-a.i, gap:Math.max(a.gap,b.gap,c.gap) });
      }
    }
  }
  return found;
}

// Four alternating crossings in two opposite pairs. Starting one
// crossing later changes A B C A D C B D into A B C D B A D C.
function four(crossings) {
  let found=null;
  for (const a of crossings) for (const b of crossings) {
    if (a.i>=b.i || b.i>=a.j || a.over===b.over) continue;
    for (const c of crossings) {
      if (b.i>=c.i || c.i>=a.j || c.over!==a.over || c.hand!==-a.hand) continue;
      for (const d of crossings) {
        if (c.i>=d.i) continue;
        if (a.j<d.i && d.i<c.j && c.j<b.j && b.j<d.j &&
            b.hand===c.hand && d.hand===a.hand && d.over===a.over) {
          found=tighter(found,{a,b,c,d,span:d.j-a.i,gap:Math.max(a.gap,b.gap,c.gap,d.gap)});
        }
        if (d.i<b.j && b.j<a.j && a.j<d.j && d.j<c.j &&
            a.hand===b.hand && c.hand===d.hand && d.over===b.over) {
          found=tighter(found,{a,b,c,d,span:c.j-a.i,gap:Math.max(a.gap,b.gap,c.gap,d.gap)});
        }
      }
    }
  }
  return found;
}

// Bring both ends towards the eye and join them clear of the
// animal. Each strand crossed by that bridge passes under it.
// A knot in one part of the drawing can slip free through another.
export function holds(p,crossings,twin) {
  const cuts=crossings.map(q=>q.over>0 ? [q.j,q.i] : [q.i,q.j]);
  const tip=p.at(-1), dx=p[0].x-tip.x, dy=p[0].y-tip.y;
  for(let i=1;i<p.length-2;i++) {
    const a=p[i], b=p[i+1], ux=b.x-a.x, uy=b.y-a.y;
    const x=tip.x-a.x, y=tip.y-a.y, det=ux*dy-uy*dx;
    if(!det)continue;
    const along=(x*dy-y*dx)/det, across=(x*uy-y*ux)/det;
    if(along>=0 && along<1 && across>0 && across<1)cuts.push([i+along,p.length]);
  }
  cuts.sort((a,b)=>a[0]-b[0]);
  return coloured(cuts,twin ? 5 : 3);
}

// Fox colouring of the closed diagram. The colours of two arcs
// meeting below a bridge add to twice its colour, modulo 3 for an
// overhand or 5 for a figure eight. Fix one arc to zero and eliminate
// one column at a time. Only a free variable permits another colour.
function coloured(cuts,mod) {
  const n=cuts.length-1, basis=[];
  for(let i=0;i<n;i++) {
    const row=new Int8Array(n);
    const first=cuts.findIndex(q=>q[0]>cuts[i][1]);
    const bridge=first<0 ? 0 : first;
    if(bridge<n)row[bridge]+=2;
    row[i]--;
    if(i+1<n)row[i+1]--;
    let pivot=0;
    for(;pivot<n;pivot++) {
      const x=row[pivot];
      if(!x)continue;
      const q=basis[pivot];
      if(!q) { basis[pivot]=row; break; }
      for(let j=pivot+1;j<n;j++)row[j]=(q[pivot]*row[j]-x*q[j])%mod;
    }
    if(pivot===n)return true;
  }
  return false;
}
