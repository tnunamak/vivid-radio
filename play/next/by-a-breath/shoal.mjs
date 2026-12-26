// Schools move down through the race. Each body turns away separately on
// its approach to either rim, then the two halves of a school rejoin.
import { program, space } from "./gl.mjs";
import { clamp, random } from "../../kit/run.mjs";

const vertex = `#version 300 es
${space}
layout(location=0) in vec4 scale;
layout(location=1) in vec4 choice;
uniform vec4 current; // height, signed width, rear distance, pattern phase
uniform vec4 water;   // body length, school extent, course, transparency
out vec4 chrome;
out vec3 local;

float weight(vec3 p, vec4 b) {
  vec3 d=p-vec3(b.xy,0.);
  d.y*=.88;
  return exp(-dot(d,d)/(b.z*b.z*1.22));
}

vec3 stream(float along, float side, float front, float seed, float phase) {
  float t=life.x;
  float curl=along*2.3+phase+.34*t;
  float arm=current.y*side;
  vec3 p;
  p.y=current.x+along;
  p.z=current.z+front+.52*sin(phase+along*.61+t*.29);
  p.x=(.55+1.12*abs(current.y))*cos(.7*phase+along*.89+t*.36)
      + .34*sin(curl)+.43*arm;
  p.x+=.46*water.z*along;
  p.y+=.26*arm*cos(curl*.57)+.19*sin(arm*4.+phase);
  float f=weight(p,silver), g=weight(p,red);
  float dir=tanh(5.*(side+.29*p.x-.15*(silver.x+red.x)));
  p.x+=dir*(1.25*f+1.19*g);
  p.z-=.47*(g+f);
  p+=.043*vec3(sin(8.*seed+t*1.83),sin(11.*seed+t*1.52),sin(47.*seed+.86*t));
  return p;
}
void main() {
  float seed=choice.w;
  float travel=choice.x*water.y+.19*seed+sin(seed*51.)*.13;
  float side=choice.y, front=choice.z;
  float phase=current.w;
  vec3 p=stream(travel,side,front,seed,phase);
  vec3 down=stream(travel-.07,side,front,seed,phase);
  vec3 D=normalize(down-p);
  float t=life.x;
  vec3 sideway=normalize(cross(D,vec3(.3,.22,1.)));
  float roll=sin(phase+travel*.91+.71*t)+.45*sin(seed*42.+t*1.19);
  vec3 up=normalize(cross(sideway,D));
  vec3 flank=sideway*cos(roll)+up*sin(roll);
  vec3 wide=normalize(cross(D,flank));
  float swim=sin(t*(6.+4.*seed)+81.*seed+scale.x*4.);
  vec3 shape=scale.xyz;
  shape.z+=.18*sq(1.-shape.x)*swim;
  float size=water.x*(.69+.69*seed);
  vec3 world=p+size*((shape.x-.43)*D+shape.y*flank+shape.z*wide);
  vec4 at=project(world);
  gl_Position=at;
  float flare=smoothstep(.78,.99,cos(roll*2.3+.39*swim+1.2*seed));
  float high=smoothstep(-1.,1.,p.y-camera.y);
  float sunward=smoothstep(1.,4.5,p.y-camera.y);
  float white=sat(.33+.41*seed+.37*flare+.09*scale.w-.45*sunward);
  float escape=1.-sat(.42*weight(p,silver)+.41*weight(p,red));
  float alpha=.89*water.w*escape*(1.-smoothstep(2.9,5.8,abs(travel)));
  alpha*=smoothstep(.65,1.86,at.w);
  chrome=vec4(white,flare,high,alpha);
  local=scale.xyz;
}`;

const fragment = `#version 300 es
precision highp float;
in vec4 chrome;
in vec3 local;
out vec4 outColor;
void main() {
  vec3 c=mix(vec3(.012,.058,.084),vec3(.49,.88,.90),chrome.x);
  float fin = smoothstep(.01,.113,local.y+.017);
  c*=.56+.53*fin+.14*local.x;
  c+=vec3(1.,.91,.68)*chrome.y*fin*(.35+.6*chrome.x);
  c=mix(c,vec3(.37,.56,.62),chrome.z*.09);
  outColor=vec4(c,chrome.w);
}`;

// The nose, shoulder, narrow wrist and forked caudal fin are separate
// stations. Leave a fine dark edge above the row of flashing scales.
export function school(gl) {
  const fish = [];
  const nose = [1, .02, 0, .32], back = [.65, .159, 0, -.44], belly = [.63, -.134, 0, .82];
  const tail = [.13, .036, 0, .27], ankle = [.13, -.039, 0, .06];
  const keel = [.61, -.014, .107, .45], slash = [.29, .007, .057, .16];
  function tri(a, b, c) { fish.push(...a, ...b, ...c); }
  tri(nose, back, keel); tri(nose, keel, belly); tri(keel, back, slash); tri(belly, keel, slash);
  tri(back, slash, tail); tri(ankle, belly, slash); tri(tail, slash, ankle);
  tri(tail, ankle, [-.109,.149,0,.22]); tri(tail, ankle, [-.084,-.117,0,.08]);
  const shader = program(gl, vertex, fragment, "shoal 1"), vao = gl.createVertexArray(), r = random(9158);
  const count = 680, shoal = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const side = r.in(-1, 1), depth = r.in(-1, 1);
    shoal.set([r.in(-1, 1), side * (.36 + .9 * Math.abs(side)), depth * (.36 + .72 * Math.abs(depth)), r()], 4 * i);
  }
  gl.bindVertexArray(vao);
  for (const [i, data] of [new Float32Array(fish), shoal].entries()) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(i, i);
  }
  gl.bindVertexArray(null);
  return (f, s) => {
    shader.use(f);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao);
    const seed = random(s.seed ^ 870476), t = s.tick / 120;
    for (let i = 0, base = 1.35; base < s.height + 7; i++, base += seed.in(10, 17)) {
      const phase = i === 0 ? 1.64 : seed.in(0, 6.28), width = seed.in(.84, 2.4);
      const depth = i === 0 ? -.89 : seed.in(-2.35, -.25);
      const power = seed.in(.41, .86);
      const height = base - t * .12;
      const delta = height - f.h;
      const alpha = clamp(Math.min((13 - delta) / 4, (delta + 5.9) / 3.1), 0, 1);
      if (alpha === 0) continue;
      shader.four("current", height, width, depth, phase);
      shader.four("water", .114 + .051 * power, 4.64, Math.sin(phase) * .48, alpha * (.68 + .28 * power));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, fish.length / 4, Math.round(count * (.65 + .38 * power) * (f.detail ?? 1)));
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  };
}
