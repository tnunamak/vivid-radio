// Who is ahead, and by how much: the two drops stand as far apart as the rings are, close enough to
// see what one pass is worth. The short line beside them is the whole way to daylight, with the leader on it.
import { clamp } from "../../kit/run.mjs";
import { program } from "./gl.mjs";

const HALF = 62, NEAR = 44; // Points: half the height of it all, and one metre between the two.
export function marks(f, s) {
  const unit = f.unit / 400, x = f.w - 50 * unit, mid = f.tall * .7, [a, b] = s.rings;
  const gap = s.over ? s.finish.margin * [1, -1][s.winner] || 0 : a.h - b.h;
  const apart = Math.tanh(gap * NEAR / (2 * HALF)) * HALF * unit; // More than three metres look like three.
  const left = s.over ? 0 : clamp(1 - Math.max(a.h, b.h) / s.height, 0, 1);
  return { x, mid, unit, half: HALF * unit, silver: mid - apart, red: mid + apart, gap, left };
}

const vertex = `#version 300 es
precision highp float;
uniform vec4 area;  // centre x, middle and half the height in pixels, pixels per point
uniform vec4 glass; // width, height, life of the marker, the way that is left, from 1 to 0
out vec2 p;
void main() {
  vec2 uv=vec2(gl_VertexID%2,gl_VertexID/2);
  p=mix(vec2(-24.,-86.),vec2(48.,84.),uv);
  vec2 q=area.xy+area.w*p;
  gl_Position=vec4((q/glass.xy-.5)*vec2(2.,-2.),0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 p;
out vec4 outColor;
uniform vec4 area;
uniform vec4 glass;
uniform vec4 drops; // silver and red, in points under the middle, time, first touch
const vec3 shadow=vec3(.018,.123,.18);
const vec3 ivory=vec3(.91,1.,1.);
const vec3 coral=vec3(1.,.16,.054);
const vec3 warm=vec3(1.,.855,.49);
const vec3 silver=vec3(.12,.81,1.);
float aa;
float ink(float distance) {
  return 1.-smoothstep(-aa,aa,distance);
}
vec4 result;
void paint(vec3 c,float a) {
  result=vec4(c*a+result.rgb*(1.-a),a+result.a*(1.-a));
}
void bead(vec2 q, float size, vec3 dye, float turn, float lead) {
  float radius=length(q);
  if(radius>15.) return;
  q/=size;
  float r=radius/size;
  float highlight=1.-smoothstep(.11,.35,length(q+vec2(.28,.41)));
  float water=sin(turn+q.y*3.)*.21;
  vec3 pigment=mix(dye,ivory,.27+.22*q.y+water);
  vec3 shine=mix(pigment,dye,smoothstep(.12,.72,r));
  vec3 c=shine+ivory*highlight+.28*ivory*smoothstep(.61,.93,r);
  paint(dye,.25*lead*exp(-radius*.064));
  paint(shadow,.85*ink(radius-size-1.34));
  paint(c,ink(radius-size));
  paint(ivory,ink(radius-size*.42)*.41);
  paint(ivory,lead*ink(abs(q.y+1.42)+abs(q.x)*.55-.22)*.76);
}
void main(){
  aa=.61/area.w;
  result=vec4(0.);
  float h=area.z/area.w, above=clamp(drops.y-drops.x,-1.,1.);
  // The way: a short line up to the sun, with the leader on it.
  vec2 q=p-vec2(35.,0.);
  float line=max(abs(q.x)-.8,abs(q.y)-h);
  paint(shadow,.5*ink(line-1.2));
  paint(ivory,.6*ink(line));
  float sun=max(length(q+vec2(0.,h+3.))-6.9,q.y+h+3.);
  float horizon=max(abs(q.y+h+2.)-.76,abs(q.x)-10.);
  paint(shadow,.58*ink(min(sun,horizon)-1.15));
  paint(warm,ink(sun));
  paint(ivory,ink(horizon));
  float at=length(q-vec2(0.,h*(2.*glass.w-1.)));
  paint(shadow,.8*ink(at-4.6));
  paint(above>0.?silver:coral,ink(at-3.4));
  // The two, and what lies between them.
  float top=min(drops.x,drops.y), bottom=max(drops.x,drops.y);
  float between=max(abs(p.x)-1.7,max(top-p.y,p.y-bottom));
  paint(shadow,.7*ink(between-1.4));
  paint(above>0.?silver:coral,ink(between));
  for(int i=0;i<2;i++){
    bool own=i==0;
    bead(vec2(p.x,p.y-(own?drops.x:drops.y)),own?7.6+drops.w*1.4:7.6,own?silver:coral,drops.z+(own?-1.:1.),own?max(0.,above):max(0.,-above));
  }
  outColor=result*glass.z;
}`;

export function sounding(gl) {
  const shader = program(gl, vertex, fragment, "depth 2");
  return (f, s) => {
    const visible = clamp(1 - (f.end - .17) * 3.68, 0, 1);
    if (!visible || f.practice) return;
    const { x, mid, half, unit, silver, red, left } = marks(f, s);
    const tap = Math.max(0, 1 - f.touchAge * 3.68);
    shader.use();
    shader.four("area", x, mid, half, unit);
    shader.four("glass", f.w, f.tall, visible, left);
    shader.four("drops", (silver - mid) / unit, (red - mid) / unit, f.time * 4.1, tap);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  };
}
