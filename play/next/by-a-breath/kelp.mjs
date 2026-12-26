// Forests anchored in the water column. A swimmer climbs through their
// crowns and out into open water. The holdfast, stipe and leaves share a
// bend so no blade can detach from its parent in the surge.
import { random, TAU } from "../../kit/run.mjs";
import { program, space } from "./gl.mjs";

export function forest(seed, height) {
  const choose = random(seed ^ 734931);
  const plants = [];
  const east = choose.pick([-1, 1]);
  for (const shore of [-1, 1]) {
    let at = choose.in(-3, 5);
    while (at < height - 13) {
      const ridge = choose.in(3.6, 6.9), x = shore * (ridge * .22 + choose.in(1.64, 2.54));
      const dense = choose() < .47;
      const mass = choose.int(dense ? 4 : 3) + (dense ? 4 : 2);
      const span = choose.in(4.6, 10.7);
      for (let j = 0; j < mass; j++) {
        const root = x + choose.in(-.73, .77), z = -ridge + choose.in(-2.15, 1.72);
        const high = at + choose.in(-3.7, 1.4);
        const length = Math.min(span * choose.in(.62, 1.11), height - 6 - high);
        const weight = choose.in(.44, .98), lean = choose.in(-.96, 1.19);
        const phase = choose.in(0, TAU), colour = choose.in(.09, .95);
        const fan = choose.in(1.27, 3.3), count = Math.round(length * choose.in(1.43, 2.99));
        plants.push({ root, high, z, length, phase, weight, lean, colour, count, fan });
      }
      at += choose.in(8.2, 15.6) * (east === shore ? .83 : 1.18);
    }
  }
  return plants;
}

function leaves(plants) {
  let count = 0;
  for (const p of plants) count += p.count + 1;
  const data = new Float32Array(count * 12);
  let i = 0;
  for (const p of plants) {
    const { root, high, z, length, phase, weight, lean, colour, fan } = p;
    for (let j = 0; j <= p.count; j++) {
      const u = j / p.count;
      data[i++] = root; data[i++] = high; data[i++] = z; data[i++] = length;
      data[i++] = phase; data[i++] = weight; data[i++] = lean; data[i++] = colour;
      data[i++] = u; data[i++] = j * fan + phase;
      data[i++] = .63 + .21 * Math.sin(phase + 11 * j) + .17 * Math.sin(17 * u);
      data[i++] = .74 + .26 * Math.cos(fan + 32 * u);
    }
  }
  return data;
}

// Each shore runs from the floor toward the surface in the instance
// buffer. Keep whole plants and the original order of translucent leaves.
export function stands(plants) {
  const sides = [[], []];
  let first = 0;
  for (const p of plants) {
    const end = first + p.count + 1;
    sides[+(p.root > 0)].push({ first, end, low: p.high - 14, high: p.high + p.length + 10 });
    first = end;
  }
  return sides;
}

export function visible(shore, height) {
  let first = -1, end = 0;
  for (const plant of shore) {
    if (height < plant.low || height > plant.high) continue;
    if (first < 0) first = plant.first;
    end = plant.end;
  }
  return first < 0 ? null : { first, count: end - first };
}

const vertex = `#version 300 es
${space}
layout(location=0) in vec4 root; // holdfast and height
layout(location=1) in vec4 bend; // phase, weight, lean, age
layout(location=2) in vec4 node; // location on stipe, angle, length, width
out vec4 tone;
out vec3 leaf;

vec3 blade(float u) {
  float phase = bend.x + life.x*.51;
  float v = u*root.w;
  float x = (.31*sin(phase+.68*v)+.14*cos(.91*phase+v*1.22)+bend.z)*u;
  float z = .29*sin(1.16*phase+.59*v)*u;
  return root.xyz + vec3(x,v,z);
}

void main() {
  float bottom=root.y-camera.y;
  if (bottom > 14. || bottom+root.w < -10.) {
    gl_Position=vec4(3.,3.,3.,1.);
    return;
  }
  bool stem = node.x==0.;
  float a = float(gl_VertexID);
  float u = .5 * (mod(a,3.) - 1.);
  float v = floor(a/3.)/9.;
  float q = node.y + sin(.48*life.x+node.x*7.+bend.x)*.57;
  float t = life.x*.77+.64*bend.x;
  float wide = (.017+.025*bend.y)*(1.-.86*v);
  vec3 p = blade(v);
  float tint = .43;
  if (!stem) {
    float rootHeight = node.x;
    vec3 stipe = blade(rootHeight);
    float length = node.z * (.71+.34*bend.y) * (1.18-.47*sq(rootHeight));
    float curl = .23*sin(8.*v-t+q*1.32)+.23*sin(4.*v+.71*t);
    float twist = q+.52*v+curl*.67;
    float run = (.88+.22*cos(q)) * length * v;
    p = stipe + vec3(run*cos(twist),length*v*(.68+.43*rootHeight+.51*v+curl),sin(twist)*run);
    float belly = pow(max(.0,sin(v*3.1415926)),.6);
    float bladder = 1.-smoothstep(.0,.17,v);
    wide=(.14+.14*bend.y)*node.w*(belly+.54*bladder)*(1.+.24*sin(v*24.+t+q));
    float tilt=.37+.58*sin(q+.56*t+5.*v)+.19*cos(t+v*11.);
    float inward = sin(twist);
    vec3 edge=vec3(.77*inward,-.75*cos(twist),-.68*cos(twist));
    p+=u*wide*(edge+vec3(tilt,.37*tilt,.67*inward));
    p.z+=.024*belly*(1.-abs(2.*u));
    tint=sat(.26+.34*cos(q*1.48+t*.43)+.46*tilt+.29*v+.19*u);
  } else {
    p.x += u*wide;
  }
  vec4 at=project(p);
  float h=p.y-camera.y;
  float depth=sat((-p.z-2.55)*.19);
  float away = abs(at.x/max(.23,at.w));
  float alpha=smoothstep(.26,.77,away)*(.65+.35*bend.y);
  alpha*=smoothstep(.9,2.6,at.w)*(1.-smoothstep(5.9,14.,h))*(1.-smoothstep(8.,10.,-h));
  alpha*=smoothstep(3.4,13.8,life.y);
  float gold=smoothstep(.27,.87,bend.w)*(.33+.67*light.x);
  tone=vec4(depth,tint,gold,alpha);
  leaf=vec3(u,v,stem?.0:1.);
  gl_Position=at;
}`;

const fragment = `#version 300 es
${space}
in vec4 tone;
in vec3 leaf;
out vec4 outColor;
void main() {
  if (tone.w < .002) discard;
  float depth=tone.x, lit=tone.y, honey=tone.z;
  vec2 p=toScreen(gl_FragCoord.xy);
  float d=length((p-sun.xy)*vec2(1.,1.68));
  float flare=1.-smoothstep(.31,.89,d);
  float sunlit=smoothstep(-.92,.8,p.y+.19);
  float midrib=1.-smoothstep(.009,.063,abs(leaf.x));
  float edge=smoothstep(.33,.49,abs(leaf.x));
  float rib=midrib*(1.-leaf.y)*.24+edge*lit*.27;
  vec3 cold=vec3(.009,.088,.103)+vec3(.029,.23,.17)*lit;
  vec3 warm=vec3(.078,.106,.049)+vec3(.6,.39,.117)*sq(lit);
  vec3 c=mix(cold,warm,honey);
  c+=vec3(.43,.78,.54)*rib*leaf.z;
  c*=.48+.42*sunlit+.21*flare;
  vec3 mist=mix(vec3(.013,.17,.227),vec3(.12,.51,.52),sat(.36*sunlit+.66*flare));
  c=mix(c,mist,.07+.66*depth);
  outColor=vec4(c,tone.w*(1.-.19*depth));
}`;

export function kelp(gl) {
  const shader = program(gl, vertex, fragment, "kelp 1");
  const buffer = gl.createBuffer(), index = gl.createBuffer(), links = [];
  for (let i = 0; i < 27; i++) {
    if (i % 3 === 2) continue;
    links.push(i, i + 1, i + 3, i + 3, i + 1, i + 4);
  }
  const shores = [0, 1].map(side => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    if (!side) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(links), gl.STATIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribDivisor(k, 1);
    }
    return { vao, start: -1, side };
  });
  gl.bindVertexArray(null);
  let seed = null, beds;
  return (f, s) => {
    if (f.left < 2.3) return;
    if (s.seed !== seed) {
      seed = s.seed;
      const plants = forest(seed, s.height);
      beds = stands(plants);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, leaves(plants), gl.STATIC_DRAW);
    }
    shader.use(f);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const shore of shores) {
      const range = visible(beds[shore.side], f.h);
      if (!range) continue;
      gl.bindVertexArray(shore.vao);
      if (shore.start !== range.first) {
        shore.start = range.first;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (let k = 0; k < 3; k++) {
          gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 48, 48 * range.first + k * 16);
        }
      }
      gl.drawElementsInstanced(gl.TRIANGLES, links.length, gl.UNSIGNED_SHORT, 0, range.count);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  };
}
