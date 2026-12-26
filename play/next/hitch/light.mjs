// One stroke has two axes on the glass and one through it. A new press
// catches the light wherever it is, leaving room to reach across a phone.
import { Math } from "../../kit/maths.mjs";
import { STEP, clamp } from "../../kit/run.mjs";

const { min, max, hypot } = Math;
export const SCALE = 43;
export function light() {
  return { x:0,y:.22,z:.38, vx:0,vy:0,vz:0, down:false, fx:0,fy:0, ax:0,ay:0, wake:0, lift:0, age:0, near:-1, speed:0 };
}

export function stroke(a, finger, p, stream, surf) {
  const down = !!finger?.down;
  if (down) {
    if (!a.down) {
      a.ax = a.x; a.ay = a.y; a.fx = finger.x; a.fy = finger.y;
      a.age = 0;
    }
    const x = a.ax + (finger.x-a.fx)*1.31/SCALE - a.x;
    const y = a.ay + (finger.y-a.fy)*1.31/SCALE - a.y;
    a.fx = finger.x; a.fy = finger.y;
    const d = hypot(x,y), f = min(1,1.02/(d || 1));
    a.ax = a.x + x*f; a.ay = a.y + y*f;
    const drive = min(24, (5.95+4.9*a.wake)/(d || .01));
    if(surf){
      const dx=x*drive,dy=y*drive;
      const pace=hypot(dx,dy);
      const ease=pace>.6 ? .15 : .016;
      a.vx+=(dx-a.vx)*ease;
      a.vy+=(dy-a.vy)*ease;
      a.ax=a.x; a.ay=a.y;
    } else {
      a.vx+=(x*drive-a.vx)*.23;
      a.vy+=(y*drive-a.vy)*.23;
    }
  } else {
    if (a.down) {
      a.age = 0;
      a.lift = finger?.cancel ? 0 : min(1,(.65-a.z)*.66);
      const kick = 1+.28*a.lift;
      a.vx *= kick; a.vy *= kick;
    }
    const drag = a.age < .19 ? .998 : .981;
    a.vx *= drag; a.vy *= drag;
  }
  if(stream) {
    a.vx+=(stream.x-a.vx)*stream.strength;
    a.vy+=(stream.y-a.vy)*stream.strength;
    if(!stream.down)a.lift=max(a.lift,(1.34-a.z)*.4);
    if(down) {
      a.ax+=a.vx*STEP*.46;
      a.ay+=a.vy*STEP*.46;
      a.ax+=(a.x-a.ax)*stream.slip;
      a.ay+=(a.y-a.ay)*stream.slip;
    }
  }
  a.down = down; a.age += STEP;
  a.vz += (clamp((((stream?.down ?? (down&&!surf)) ? -1.34 : 1.34)-a.z)*14,-6.8,7.8)-a.vz)*.33;
  a.x += a.vx*STEP; a.y += a.vy*STEP; a.z += a.vz*STEP;
  a.wake *= .983;
  a.lift *= .965;
  let distance = 1, near = -1;
  for (let i = 5; i < p.length; i++) {
    const b = p[i], x = a.x-b.x, y = a.y-b.y, z = a.z-b.z;
    const dd = x*x+y*y+z*z;
    if (dd > 1.5) continue;
    const d = Math.sqrt(dd) || .0001;
    const gap = d - b.r - .12;
    if (gap < distance) { distance = gap; near = i; }
    if (gap >= 0) continue;
    a.x -= gap*x/d; a.y -= gap*y/d; a.z -= gap*z/d;
    const into = min(0,(x*a.vx+y*a.vy+z*a.vz)/dd);
    a.vx -= x*into; a.vy -= y*into; a.vz -= z*into;
  }
  a.near = near;
  a.speed = hypot(a.vx,a.vy);
  if (near >= 0 && distance < .48 && a.speed > 1) {
    const b = p[near], c = p[near-1], x = c.x-b.x, y = c.y-b.y;
    const flow = max(0,(x*a.vx+y*a.vy) / (a.speed*(hypot(x,y)||1)));
    a.wake = max(a.wake,(1-distance/.48) * (.32+.68*flow));
  }
}
