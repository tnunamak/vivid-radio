// A sounding line hangs down from a little sunrise. Two drops climb it
// in the same units, including while the camera turns or a distant rival
// has to be brought back into view. The larger silver drop is the hand.
import { clamp } from "../../kit/run.mjs";
import { program } from "./gl.mjs";

export function marks(f, s) {
  const unit = f.unit / 400, x = f.w - 37 * unit;
  const top = f.tall * .16, bottom = f.tall * .816, step = (bottom - top) / s.height;
  const left = i => s.over
    ? s.winner < 0 || s.winner === i ? 0 : s.finish.margin
    : s.height - s.rings[i].h;
  const y = i => top + step * clamp(left(i), 0, s.height);
  return { x, top, bottom, unit, silver: y(0), red: y(1), step };
}

const vertex = `#version 300 es
precision highp float;
uniform vec4 area;  // centre x, top and bottom in pixels, pixels per point
uniform vec4 glass; // width, height, life of the marker, metres per point
out vec2 p;
void main() {
  vec2 uv=vec2(gl_VertexID%2,gl_VertexID/2);
  vec2 q=vec2(area.x,mix(area.y,area.z,uv.y))+area.w*(uv-.5)*vec2(43.,54.);
  p=(q-area.xy)/area.w;
  gl_Position=vec4((q/glass.xy-.5)*vec2(2.,-2.),0.,1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 p;
out vec4 outColor;
uniform vec4 area;
uniform vec4 glass;
uniform vec4 drops; // silver height, red height, time, first touch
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
  float h=(area.z-area.y)/area.w;
  float x=abs(p.x), y=p.y;
  float above=clamp(drops.y-drops.x,-1.,1.);
  if(x<3.8&&y>=0.&&y<h+1.1){
    float mark=abs(fract(y*glass.w*.1+.5)-.5)*10./glass.w;
    float line=ink(x-.48);
    float dot=ink(length(vec2(p.x,mark))-1.68);
    float a=clamp(y*.11,.0,1.);
    paint(shadow,ink(x-1.3)*.31*a);
    paint(ivory,max(.41*line,.82*dot)*a);
  }
  if(y<10.) {
    vec2 q=p+vec2(0.,3.);
    float sun=max(length(q)-6.9,q.y);
    float water=abs(p.y-.36*sin(p.x*.43+drops.z));
    float horizon=min(max(water-.76,x-10.7),max(abs(p.y-3.)-.47,x-6.3));
    paint(shadow,ink(min(sun,horizon)-1.15)*.58);
    paint(warm,ink(sun));
    paint(ivory,ink(horizon));
  }
  if(y>h-4.) {
    paint(shadow,ink(length(p-vec2(0.,h))-3.)*.59);
    paint(ivory,ink(abs(length(p-vec2(0.,h))-1.8)-.56)*.69);
  }
  for(int i=0;i<2;i++){
    bool own=i==0;
    vec3 c=own?silver:coral;
    float dist=y-(own?drops.x:drops.y);
    float lead=own?max(0.,above):max(0.,-above);
    float side=own?-1.:1.;
    vec2 q=vec2(p.x-side*6.7,dist);
    if (dist>0.&&dist<45.&&y<h) {
      float t=dist/45.;
      float d=abs(q.x+side*(t*3.7+.67*sin(t*6.3+drops.z)));
      paint(c,ink(d-1.3*(1.-t))*(1.-t)*.78);
    }
    bead(q,own?6.4+drops.w*1.36:5.34,c,drops.z+side,lead);
  }
  outColor=result*glass.z;
}`;

export function sounding(gl) {
  const shader = program(gl, vertex, fragment, "depth 1");
  return (f, s) => {
    const visible = clamp(1 - (f.end - .17) * 3.68, 0, 1);
    if (!visible || f.practice) return;
    const { x, top, bottom, unit, silver, red, step } = marks(f, s);
    const tap = Math.max(0, 1 - f.touchAge * 3.68);
    shader.use();
    shader.four("area", x, top, bottom, unit);
    shader.four("glass", f.w, f.tall, visible, unit / step);
    shader.four("drops", (silver - top) / unit, (red - top) / unit, f.time * 4.1, tap);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  };
}
