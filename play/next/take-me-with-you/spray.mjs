import { random } from "../../kit/run.mjs";
import { program } from "./ink.mjs";
import { curl } from "./tide.mjs";
import { company, K } from "./rules.mjs";

// Extend an actual throw back to the sea. In the far fountains each tile
// gets its own depth, slant and phase, but the departure and flight time
// are the ones from rehearsal. The lip reflects the very same figures.
export function arc({ x, y, vx, vy }) {
  const speed = Math.sqrt(vy * vy + 2 * K.gravity * y);
  const period = 2 * speed / K.gravity;
  return [x - vx * (speed - vy) / K.gravity, vx * period,
    speed * speed / (2 * K.gravity), K.step * 120 / period];
}

// A distant body is a four-vertex square. At the horizon it covers a fleck
// of light. As it gets closer, the same mark opens into head, arms and knees.
const vertex = `#version 300 es
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform vec2 size;
uniform vec4 place; // horizon, longitude, altitude, first light
uniform vec4 shore;
uniform sampler2D ripples;
uniform vec3 moon;
uniform vec4 clock; // seconds, phase, light on the surface, beat
uniform vec4 flights[${company.length}];
uniform int region;
out vec2 local;
flat out vec4 pigment;
flat out vec3 pose;
${curl}
const float turn=6.2831853;
vec3 fountain(float seed,float wobble) {
  vec4 path=flights[gl_InstanceID % ${company.length}];
  float f=fract(a.x+seed*b.y+clock.x*path.w);
  float x=path.x+path.y*f, y=path.z*4.*f*(1.-f);
  float lane=fract(b.x+seed*.47);
  float depth=.49+.58*b.y;
  float height=y*(.036+.023*b.y+.013*wobble);
  float px;
  if(lane<.43) {
    px=.06+.14*wobble+.026*x*depth+height*(.25+.23*seed);
  } else if(lane<.73) {
    px=1.02+.115*wobble+.025*x*depth-height*(.36+.17*sin(seed*11.));
  } else {
    px=fract(b.z+depth*x*.051);
  }
  vec2 q=vec2(px*size.x,place.x*(1.024-height));
  q.x-=sin(place.y*.08)*(10.+15.*a.z);
  q.y+=place.z*(1.+b.y*.8);
  return vec3(q,smoothstep(.0,.09,f)*(1.-smoothstep(.91,1.,f)));
}
void main() {
  float t=clock.x, seed=clock.y;
  float k=fract(a.z+a.y*seed);
  float wobble=a.w+b.w-1.;
  float angle=turn*(a.y+t*(b.z-.5)*.26);
  float radius=.5, alpha=1.;
  vec3 c=vec3(.67,.85,.99);
  vec2 q;
  if(region==0) {
    // Crossing fountains. The top of each arc hangs almost still.
    vec3 star=fountain(seed,wobble);
    q=star.xy;
    radius=.5+.56*a.z+pow(b.z,14.)*(1.8+4.7*b.y);
    alpha=(.14+.48*k)*star.z;
    alpha*=.58+.42*sin(a.y*turn+t*(.9+1.4*b.z));
    c=mix(vec3(.32,.62,1.),vec3(1.,.884,.604),b.x*b.x);
    if(b.w>.977) {alpha+=.36*star.z;c=vec3(.95,.94,.78);}
  } else if(region==1) {
    // A travelling break in the continuous sheet of airborne spray.
    float age=fract(a.x+t*(.18+.23*b.z));
    float u=.008+.095*b.w*b.w;
    float v=.44+.56*pow(b.x,.75);
    vec2 at=current(u,v);
    float high=4.*age*(1.-age), leap=.021+.16*pow(a.z,3.)+.2*pow(b.y,13.);
    float cross=.08+.205*(v-.6)+.13*(b.z-.5);
    q=at+wave.zw*vec2(cross*age*wobble,-high*leap+age*.043);
    angle+=age*turn*(b.w-.5);
    float roll=smoothstep(.0,.34,age)*(1.-smoothstep(.71,1.,age));
    radius=.55+.59*b.y+pow(b.z,9.)*(.95+4.*pow(b.x,4.));
    alpha=roll*(.12+.74*k);
    c=mix(vec3(.16,.55,.96),vec3(.887,.99,.976),k*.82+.18);
    if(radius>2.8&&b.w<.32) c=vec3(.044,.117,.34);
  } else if(region==3) {
    // Several families leave the same crest in succession. Some skim the
    // wave. Others pass over the viewer's head before coming down again.
    float age=fract(a.x+t*(.061+.049*b.z)+.38*seed);
    float climb=4.*age*(1.-age);
    vec2 at=current(.06,.62+.29*a.w);
    float centre=b.y-.5;
    float leap=.11+.41*a.z+.69*pow(b.y,1.3);
    float travel=mix(-.45,.95,a.y)+.51*centre;
    q=at+vec2(wave.z*travel*age,wave.w*(-climb*leap+.61*age));
    q.x-=sin(place.y*.14)*13.;
    radius=2.4+2.*a.y+pow(b.w,3.)*8.;
    angle=turn*(b.x+age*(a.y*2.-.9));
    alpha=(.42+.56*k)*smoothstep(0.,.088,age)*(1.-smoothstep(.67,.97,age));
    float distanceToHand=length((q-vec2(shore.x,size.y*.58))*vec2(1.,.76));
    alpha*=.26+.74*smoothstep(42.,149.,distanceToHand);
    c=mix(vec3(.21,.56,.96),vec3(.997,.938,.685),pow(k,1.4));
    if(b.w>.89) c=mix(vec3(.04,.09,.26),vec3(.16,.57,.83),b.x);
  } else {
    // Silver bodies ride up the face. Their much slower, inverted echoes
    // show through the translucent roof of the barrel.
    bool inside=a.z<.36;
    float v=fract(a.x+t*(.084+.09*b.z));
    float u=.1*pow(b.y,3.);
    float reflection=1.;
    if(inside) {
      vec3 star=fountain(seed,wobble);
      vec2 uv=star.xy/vec2(size.x,place.x);
      v=.35+.6*clamp(uv.x,0.,1.);
      u=.16+.74*clamp(1.-uv.y,0.,1.);
      reflection=star.z*smoothstep(-.08,.02,min(uv.x,uv.y))*(1.-smoothstep(.98,1.08,max(uv.x,uv.y)));
    }
    q=current(u,v);
    angle=inside?3.14159-angle:angle+v*turn;
    radius=.62+pow(b.w,6.)*(inside?8.2:4.8);
    alpha=(.32+.65*b.x)*smoothstep(.06,.41,v)*(1.-smoothstep(.94,1.,v));
    if(inside) alpha*=.8*reflection;
    c=mix(vec3(.212,.54,.985),vec3(.941,.98,1.),b.y);
  }
  float dropped=((q.x-shore.x)/shore.y+shore.z)/shore.w;
  vec2 gust=texture(ripples,vec2(dropped+.5/128.,.5)).rg;
  q.y-=(gust.x-.502)*(region==0?12.:23.);
  float pulse=max(0.,1.-abs(fract(clock.w+b.y*.06-q.y/size.y*.69)-.54)*11.);
  float silver=min(1.,pulse*(.41+clock.z*.54)+gust.y*.51);
  c=mix(c,vec3(.96,.99,1.),silver);
  alpha*=1.+.62*silver;
  alpha*=smoothstep(moon.z-.55,moon.z+14.,length(q-moon.xy));
  float along=region==0?0.:flow.w;
  alpha*=(1.-.53*along)*(1.-.55*place.w);
  radius*=1.-.4*along;
  bool small=radius<1.51;
  if(small) radius=max(radius,.57);
  vec2 corner=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1);
  local=corner;
  vec2 spun=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*corner;
  vec2 pos=q+spun*radius;
  pigment=vec4(c,alpha);
  pose=vec3(radius,sin(angle+turn*b.y),b.x);
  gl_Position=vec4((pos/size-.5)*vec2(2.,-2.),0.,1.);
}`;

const fragment = `#version 300 es
precision mediump float;
in vec2 local;
flat in vec4 pigment;
flat in vec3 pose;
out vec4 colour;
float stroke(vec2 p,vec2 a,vec2 b) {
  vec2 v=b-a,q=p-a;
  return length(q-v*clamp(dot(v,q)/dot(v,v),0.,1.));
}
void main() {
  float r=pose.x,fold=pose.y,s=pose.z;
  vec2 p=local;
  float a;
  if(r<1.51) {
    a=1.-smoothstep(.13,1.09,length(p));
  } else {
    vec2 n=vec2(-.04,-.29),h=vec2(.03,.13);
    vec2 knee=vec2(.25+.17*fold,.47);
    vec2 heel=vec2(-.09+.48*s,.79);
    float d=length(p-vec2(-.079,-.5))-.136;
    d=min(d,stroke(p,h,n)-.109);
    d=min(d,stroke(p,n,vec2(-.48-.23*s,-.15+.46*fold))-.067);
    d=min(d,stroke(p,n,vec2(.35+.26*s,-.59-.23*fold))-.067);
    d=min(d,stroke(p,h,vec2(-.21-.28*s,.71+.13*fold))-.079);
    d=min(d,stroke(p,h,knee)-.089);
    d=min(d,stroke(p,knee,heel)-.072);
    float aa=.34/r;
    a=1.-smoothstep(-aa,aa,d);
  }
  colour=vec4(pigment.rgb,pigment.a*a);
}`;

export function spray(gl) {
  const p = program(gl, vertex, fragment), vao = gl.createVertexArray();
  const r = random(88876), count = 7200, data = new Float32Array(count * 8);
  for (let i = 0; i < data.length; i++) data[i] = r();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const at = name => gl.getUniformLocation(p, name);
  const size = at("size"), place = at("place"), moon = at("moon"), clock = at("clock");
  const wave = at("wave"), flow = at("flow"), region = at("region"), shore = at("shore");
  gl.useProgram(p);
  gl.uniform1i(at("ripples"), 1);
  gl.uniform4fv(at("flights[0]"), new Float32Array(company.flatMap(arc)));
  function draw(v, t, seed, pulse, pan, type, bank, n) {
    gl.useProgram(p); gl.bindVertexArray(vao);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(size, v.w, v.h);
    gl.uniform3f(moon, v.moon.x, v.moon.y, v.moon.r);
    gl.uniform4f(place, v.horizon, pan, v.eyeY, v.bow);
    gl.uniform4f(shore, v.x, v.shore, v.eyeX, K.width);
    gl.uniform4f(clock, t, seed, pulse, v.beat);
    gl.uniform4fv(wave, bank.form); gl.uniform4fv(flow, bank.flow);
    gl.uniform1i(region, type);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  return { draw, count };
}
