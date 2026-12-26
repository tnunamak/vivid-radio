import { program, projection, optics, sample } from "./gl.mjs";
import { SEA } from "./fall.mjs";
import { limit } from "./light.mjs";

// Each drop takes a different ballistic path. Read the same scene through
// a tiny inverted lens inside it, including any hands on the other side.
const balls = projection + `
uniform vec4 jet; // origin, horizontal speed, vertical speed, age
uniform float seed;
out vec2 uv, at;
out float shine;
float r(float n){return fract(sin(n*8.211+seed)*12991.19);}
void main(){
  float id=float(gl_InstanceID);
  vec2 p=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  float u=r(id+2.), v=r(id+9.), w=r(id+33.);
  float side=(id<22.?-1.:1.);
  float angle=side*(.15+.86*u);
  float speed=(.24+.86*v)*(.61*jet.z+54.);
  float t=jet.w*(.52+.62*w);
  vec2 velocity=vec2(sin(angle)*speed+jet.y*.21,-cos(angle)*speed);
  vec2 offset=velocity*t+vec2(side*3.2,385.*t*t);
  vec2 location=vec2(jet.x,${SEA}.)+offset;
  float radius=(.82+2.56*pow(r(id+1.),3.))*min(1.,10.*jet.w);
  if(id==3. || id==27.) radius*=1.7;
  at=location+p*radius*vec2(1.,1.+.33*(1.-v));
  uv=p;
  shine=(.55+.47*w)*(1.-smoothstep(${SEA - 2}.,${SEA + 6}.,at.y));
  gl_Position=project(at);
}`;

const lens = optics + `
in vec2 uv, at;
in float shine;
uniform sampler2D scene;
out vec4 pixel;
void main(){
  float d=length(uv);
  float inside=1.-smoothstep(.75,1.,d);
  vec2 p=vec2(200.,298.)-uv*vec2(261.,420.);
  vec3 image=texture(scene,coord(p)).rgb;
  vec3 c=image*.96+vec3(.08,.24,.27);
  c+=vec3(.76,.99,.98)*(soft((d-.82)*10.)*.86+soft(length(uv+vec2(.31,.32))*4.)*.93);
  c+=vec3(.96,.77,.5)*soft((uv.x-.31)*8.)*soft((uv.y-.56)*5.);
  pixel=vec4(c,inside*shine);
}`;

// A sheet of seawater rises between the drops. Shallow cusps divide
// into thin jets along the outer edge of the crown.
const sheet = projection + `
uniform vec4 jet;
out vec2 uv;
void main(){
  uv=vec2(float(gl_VertexID&1)*2.-1.,float((gl_VertexID>>1)&1));
  float w=11.+jet.w*(122.+jet.z*.21);
  vec2 at=vec2(jet.x+jet.y*.07*jet.w+uv.x*w,${SEA + 5}.-uv.y*w*.9);
  gl_Position=project(at);
}`;
const cap = optics + `
in vec2 uv;
uniform vec4 jet;
uniform float seed;
out vec4 pixel;
void main(){
  float x=uv.x,y=uv.y,a=abs(x);
  float phi=x*19.+seed;
  float wave=.5+.5*cos(phi+1.36*sin(x*6.+seed));
  float tip=sq(wave)*sq(wave);
  float height=(.07+.15*a+.36*tip)*(1.-smoothstep(.65,1.,a));
  height*=.51+.52*min(1.,jet.w*5.);
  float edge=height-y;
  float shell=smoothstep(-.032,.011,edge);
  float skirt=soft(edge*37.);
  float rim=soft((y-.12+.052*x*x)*74.);
  float stripe=.5+.5*sin(39.*x-6.*y);
  vec3 c=vec3(.11,.37,.38)+vec3(.4,.51,.53)*(wave*.38+stripe*.21);
  c+=vec3(.76,.99,.98)*skirt+vec3(1.,.8,.63)*rim*.83;
  float base=smoothstep(.0,.12,y);
  pixel=vec4(c,(base*(.58+.18*stripe)*shell+rim*.63)*(1.-smoothstep(.77,1.,a))*sat(jet.w*9.));
}`;

export function spray(gl) {
  const streams = program(gl, sheet, cap), drops = program(gl, balls, lens);
  return (s, across, scene) => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const h of s.path.hits) {
      if (h.kind !== "skip" || h.t > limit(s)) continue;
      const age = (s.cursor - h.t) / 120;
      const t = age < 0 ? .17 : Math.min(.215, age + .014);
      function bind(u) {
        gl.uniform1f(u.across, across);
        gl.uniform4f(u.jet, h.x, h.vx, h.speed, t);
        gl.uniform1f(u.seed, s.seed % 41 + h.t / 480);
      }
      bind(streams.use());
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const u = drops.use();
      bind(u);
      sample(gl, 0, scene, u.scene);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 44);
    }
    gl.disable(gl.BLEND);
  };
}
