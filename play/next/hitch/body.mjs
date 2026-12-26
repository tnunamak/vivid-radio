// x right, y down, z towards us. Distances in metres. The snout is joint zero.
import { Math } from "../../kit/maths.mjs";
import { STEP, clamp, mix, random } from "../../kit/run.mjs";

const { sin, cos, sqrt, hypot, atan2, abs, min, max } = Math;
export const COUNT = 120, LONG = 196;

// An animal already coiled around its quarry. Sample by length, not by angle,
// so that lifting a bend or changing its span never pulls a tendon tight.
function sample(points, span, links) {
  const p = [];
  let gap = 0;
  for (let i = 1; i < points.length - 2; i++) {
    const [a,b,c,d] = points.slice(i - 1, i + 3);
    for (let k = 0; k < 30; k++) {
      const u = k / 30;
      const [x,y,z] = b.map((v,j) => v + u * .5 * (c[j] - a[j] + u * (2*a[j] - 5*v + 4*c[j] - d[j] + u * (3*v - 3*c[j] + d[j] - a[j]))));
      const last = p.at(-1);
      if (last) {
        const dist = hypot(x - last.x, y - last.y, z - last.z);
        if (dist < span) continue;
        gap = span / dist;
        p.push({ x:mix(last.x,x,gap), y:mix(last.y,y,gap), z:mix(last.z,z,gap) });
      } else p.push({ x,y,z });
      if (p.length === links + 1) return p;
    }
  }
  throw Error("Short spine");
}

// The two lobes have opposite crossings. The nose starts in the
// smaller eye. A chase under one rim and over the other can pull
// both eyes shut into a four-crossing figure-eight.
export function turnAt(t,wide,tall,depth) {
  const r=2+cos(2*t);
  return [r*cos(3*t)*wide,r*sin(3*t)*tall,depth*sin(4*t)];
}

function doubleBight(wide,tall,depth,first) {
  const path=[];
  for (let k=-1;k<52;k++) path.push(turnAt(first+k*Math.PI/36,wide,tall,depth));
  return path.concat([
    [3.01*wide,-1.21*tall,-.7],[3.44*wide,.56*tall,-.39],[4.5*wide,3.31*tall,.1],
    [5.1*wide,8,-.42],[3*wide,18,0],[-.65*wide,46,-1],[0,55,0],
  ]);
}

export function body(seed,{twin=false,under=false}={}) {
  const r = random(seed), sign = r() > .5 ? 1 : -1;
  const angle=twin ? r.in(-.19,.17) : r.in(-.64,-.24);
  const width=twin ? r.in(1.49,1.58) : r.in(.94,1.08), height=twin ? r.in(1.5,1.62) : r.in(.94,1.12);
  const radius=twin ? r.in(.323,.355) : r.in(.29,.336), span=twin ? r.in(.294,.306) : r.in(.28,.309);
  const sweep = r.in(3.78,5.4);
  const tail = r() < .72 ? [
    [-sweep,-3.37,-1.55], [-sweep-.58,-1.59,-2.7], [-sweep+.11,.84,-2.8],
    [-3.15,3.74,-2.17], [-1.45,5.04,-1.81], [1.15,5.93,-1.2],
    [3.56,5.31,-1], [7,3.5,-.8], [10,-1,-1],
  ] : [
    [-3.04,-5.59,-1.2], [-1.3,-7,-1.6], [3,-8.5,-1.2], [5,-13,-1.6],
    [5,-20,-1], [4,-24,-1],
  ];
  const links=twin ? LONG : COUNT;
  const path=twin ? doubleBight(width,height,r.in(.68,.83),r.in(1.49,1.64)) : [
    [.05,-1.19,-.24], [3.55,-.95,.06], [4.13,-2.21,.48], [3.09,-3.5,.81],
    [1.65,-3.48,.86], [0,-2.55,.67], [-1.83,-1.17,.34], [-2.21,.58,.06],
    [-1.61,2,-.14], [.06,2.77,-.28], [1.64,1.93,-.2], [2.05,.13,-.1],
    [1.53,-1.24,-.08], [0,-2.55,-.24], [-2.3,-3.88,-.59], ...tail,
  ].map(([x,y,z]) => [x*width,y*height,z]);
  const turn=([x,y,z])=>[sign*(x*cos(angle)-y*sin(angle)),y*cos(angle)+x*sin(angle),under ? -z : z];
  const p=sample(path.map(turn),span,links);
  const [sx,sy]=twin ? turn([-1.58*width,.64*height,0]) : [0,.22];
  for (const [i,a] of p.entries()) {
    const u = i / links;
    a.r = radius * (i < 4 ? [.94,1.36,1.43,1.13][i] : (.92 + .16*sin(5*u)) * (1 - .79*Math.pow(u,6)));
    a.ox = a.x; a.oy = a.y; a.oz = a.z; a.load = 0;
  }
  return { p, span, sign, angle, radius, sx,sy,twin,under, flow:0, gliding:false, dive:0, whip:0, bend:0, hinge:0, squeeze:0, effort:0, rest:0, drag:0, speed:0, turn:0, yaw:atan2(p[0].y-p[1].y,p[0].x-p[1].x), pitch:0, strain:0 };
}

// Pairs close enough to meet during the constraint solve. Along an unbroken
// spine we can skip whole runs of joints that cannot cover the gap.
function neighbours(p, pairs, span) {
  const last=p.length-1;
  let count = 0, press = 0;
  for (let i = 0; i < last - 4; i++) {
    const a = p[i];
    for (let j = i + 5; j <= last; j++) {
      const b = p[j], x = a.x-b.x, y = a.y-b.y, z = a.z-b.z;
      const d = sqrt(x*x+y*y+z*z), contact = a.r + b.r;
      if (d < contact + .24) {
        pairs[count++] = i; pairs[count++] = j;
        const f = max(0,1 - (d - contact) / .21);
        a.load = max(a.load,f); b.load = max(b.load,f);
        press += f*f;
      } else if (d > 1.6) j += Math.floor((d - 1.12) / (1.3*span));
    }
  }
  pairs.length = count;
  return press;
}

function lengths(p, span, reverse) {
  const last=p.length-1;
  for (let k = 0; k < last; k++) {
    const i = reverse ? last-1-k : k;
    const a = p[i], b = p[i+1], x = b.x-a.x, y = b.y-a.y, z = b.z-a.z;
    const f = .5 * (1 - span / (sqrt(x*x+y*y+z*z) || span));
    a.x += x*f; a.y += y*f; a.z += z*f;
    b.x -= x*f; b.y -= y*f; b.z -= z*f;
  }
}

// Muscle resists folding in half. Move the adjacent joints half as far
// the other way so straightening a kink cannot push the whole animal.
function flex(p, span) {
  const limit = span * .20;
  for (let i = 1; i < p.length-1; i++) {
    const a = p[i], u = p[i-1], v = p[i+1];
    let x = .5*(u.x+v.x)-a.x, y = .5*(u.y+v.y)-a.y, z = .5*(u.z+v.z)-a.z;
    const d = x*x+y*y+z*z;
    const f = d < limit*limit ? .064 : .064 + .56*(1-limit/sqrt(d));
    x *= f; y *= f; z *= f;
    a.x += x; a.y += y; a.z += z;
    u.x -= .5*x; u.y -= .5*y; u.z -= .5*z;
    v.x -= .5*x; v.y -= .5*y; v.z -= .5*z;
  }
}

function contact(p, pairs, grip) {
  for (let k = 0; k < pairs.length; k += 2) {
    const a = p[pairs[k]], b = p[pairs[k+1]], d = a.r+b.r;
    let x = a.x-b.x, y = a.y-b.y, z = a.z-b.z;
    const dd = x*x+y*y+z*z;
    if (dd >= d*d || !dd) continue;
    const length = sqrt(dd), push = .5 * (d-length);
    const vx = x-a.ox+b.ox, vy = y-a.oy+b.oy, vz = z-a.oz+b.oz;
    x /= length; y /= length; z /= length;
    const vn = x*vx+y*vy+z*vz;
    const tx = vx-x*vn, ty = vy-y*vn, tz = vz-z*vn;
    const f = min(.5, grip*push / (sqrt(tx*tx+ty*ty+tz*tz)+1e-8));
    x = x*push - tx*f; y = y*push - ty*f; z = z*push - tz*f;
    a.x += x; a.y += y; a.z += z;
    b.x -= x; b.y -= y; b.z -= z;
  }
}

// Contract the muscles on one side of the neck. Each successive
// joint turns a little farther. Integrating the rotated tangents
// preserves length before the ordinary water and contact solve.
function curl(b,dt) {
  const {p,hinge}=b;
  let x=0,y=0;
  const angle=b.bend*dt;
  for(let i=hinge;i>0;i--) {
    const a=p[i-1], q=p[i], dx=a.ox-q.ox, dy=a.oy-q.oy;
    const u=(hinge+1-i)/hinge, c=cos(angle*u)-1, r=sin(angle*u);
    x+=c*dx-r*dy; y+=r*dx+c*dy;
    a.x+=x; a.y+=y;
  }
  b.yaw+=angle;
}

export function swim(b, target, speed, clock, brace=0) {
  const { p, span } = b, head = p[0], last=p.length-1;
  const dx = target.x-head.x, dy = target.y-head.y, dz = target.z-head.z;
  const want = atan2(dy,dx)-b.yaw, dt = STEP;
  const steer = clamp(atan2(sin(want),cos(want)) * 7,-4.7,4.7);
  b.turn += (steer-b.turn)*.14;
  b.yaw += clamp(b.turn,-b.speed/.98,b.speed/.98)*dt;
  b.pitch += clamp(atan2(dz, min(1.15,hypot(dx,dy)))-b.pitch,-.064,.064);
  b.pitch = clamp(b.pitch, -.83,.83);
  const drive = speed / (1 + b.drag);
  b.speed += (drive-b.speed)*.12;
  const step = b.speed*dt, tighten = max(b.squeeze,brace);
  // Water carried forward in a guarding lunge takes the loop with it.
  // Share the stroke between bulk motion and swimming along the spine.
  const shift=step*b.flow*(1-tighten), along=step-shift;
  const noseX=cos(b.yaw)*cos(b.pitch), noseY=sin(b.yaw)*cos(b.pitch), noseZ=sin(b.pitch);
  // The tail fans down as a second coil is cast. A wave follows
  // along the spine, leaving the two new turns at hunting depth.
  b.dive = max(0,b.dive-step);
  for (const a of p) { a.ox = a.x; a.oy = a.y; a.oz = a.z; a.load = 0; }
  head.x += step*noseX;
  head.y += step*noseY;
  head.z += step*noseZ;
  // A strained neck lashes across its own direction of travel. Tension
  // and contact still decide how far the snout and the coil can move.
  const lash = b.whip*dt*5.5;
  head.x-=lash*sin(b.yaw); head.y+=lash*cos(b.yaw);
  for (let i = 1; i <= last; i++) {
    const a = p[i], u = p[i-1], v = p[min(last,i+1)];
    const x = u.ox-v.ox, y = u.oy-v.oy, z = u.oz-v.oz;
    const f = along*(1-tighten*i/last*2.08) / (sqrt(x*x+y*y+z*z) || span);
    const bend = i === last ? 0 : .01 + .325*tighten;
    const swing=i<22 ? lash*(1-i/22)**2/(span*2) : 0;
    const wave = .002 * sin(i*.24-clock*7)*i/last+swing;
    a.x += x*f + bend*(u.ox+v.ox-2*a.ox) - wave*y;
    a.y += y*f + bend*(u.oy+v.oy-2*a.oy) + wave*x;
    a.z += z*f + bend*(u.oz+v.oz-2*a.oz);
    if(shift) {
      a.x+=shift*noseX; a.y+=shift*noseY; a.z+=shift*noseZ;
    }
    if (b.dive>0) {
      const fin=clamp((i*span+b.dive-last*span)*.48,0,1);
      if(b.under)a.z+=fin*dt*clamp((3.4-a.z)*2,0,3.3);
      else a.z-=fin*dt*clamp((a.z+3.4)*2,0,3.3);
    }
  }
  if (b.bend) curl(b,dt);
  const pairs = [], press = neighbours(p,pairs,span);
  b.strain = press;
  // A prolonged squeeze tires the muscle. Let the skin slide until
  // it has recovered. A loose tangle then runs off the end of the tail.
  b.rest = max(0,b.rest-dt);
  // To make a fresh turn it has to relax the old grip. Friction
  // falls but contact still holds, even in the deepest part of a dive.
  const fanning=b.gliding || b.dive>last*span*.19;
  if (!b.rest) b.effort = max(0,b.effort + dt*(!fanning && press > 12 ? 1 : -1.6));
  if (b.effort > 4.55) { b.rest = 3.65; b.effort = 0; }
  const grip = b.rest || fanning ? 0 : 1;
  b.squeeze += (grip*min(1,press/2)-b.squeeze)*.06;
  b.drag += (grip*max(0,press-11)*.18-b.drag)*.07;
  for (let i = 0; i < 6; i++) {
    if (i%2 === 0) flex(p,span);
    lengths(p,span,i%2);
    contact(p,pairs,.05+.75*grip);
  }
}
