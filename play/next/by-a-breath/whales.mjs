// Build the animal in body lengths. The origin is midway from the flukes
// to the tip of the snout. x runs towards the head, y up the back, z across.
import { program, space } from "./gl.mjs";
import { clamp, TAU } from "../../kit/run.mjs";
import { crossing, migration } from "./migration.mjs";

// Stations from the tail stock to the lower jaw. Each gives the height
// of the spine, depth to the belly, and half beam.
const sections = [
  [.055,.011,-.013,.008], [.09,.022,-.022,.012], [.145,.031,-.031,.018],
  [.23,.043,-.042,.027], [.34,.060,-.052,.048], [.46,.076,-.070,.069],
  [.56,.083,-.085,.085], [.65,.080,-.088,.091], [.715,.074,-.084,.087],
  [.79,.065,-.079,.076], [.86,.051,-.071,.063], [.917,.038,-.053,.048],
  [.967,.025,-.030,.032], [.992,.009,-.014,.017], [1,.002,-.003,.002],
];
function contour(t, n) {
  let j = 0;
  while (j < sections.length - 2 && sections[j + 1][0] < t) j++;
  const a = sections[j], b = sections[j + 1];
  const prev = sections[Math.max(0, j - 1)], next = sections[Math.min(sections.length - 1, j + 2)];
  const dt = b[0] - a[0], u = (t - a[0]) / dt;
  const m0 = (b[n] - prev[n]) * dt / (b[0] - prev[0]);
  const m1 = (next[n] - a[n]) * dt / (next[0] - a[0]);
  return a[n] + (b[n] - a[n]) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * m0 - u * m1);
}

export function anatomy() {
  const mesh = [], index = [];
  function skin(around, along, part, make) {
    const start = mesh.length / 6;
    for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) {
      const u = j / along, v = i / around;
      const [x, y, z] = make(u, v * TAU);
      mesh.push(x - .5, y, z, u, v, part);
      if (j < along && i < around) {
        const a = start + j * (around + 1) + i, b = a + around + 1;
        index.push(a, b, a + 1, b, a + 1, b + 1);
      }
    }
  }
  skin(32, 74, 0, (u, phi) => {
    const x = .055 + .945 * u, top = contour(x, 1), bottom = contour(x, 2);
    const y = .5 * (top + bottom + (top - bottom) * Math.cos(phi));
    const z = contour(x, 3) * Math.sin(phi);
    const bumps = Math.max(0, Math.sin(187 * x + Math.cos(phi) * 5)) ** 3 * clamp((x - .74) * 6, 0, 1);
    return [x, y, z * (1 + bumps * .032)];
  });
  for (const side of [-1, 1]) {
    // An indented, scalloped trailing edge curves past the stock.
    skin(12, 36, 1, (u, phi) => {
      const front = .098 - .04 * u - .039 * u * u - .038 * u ** 6;
      const scallop = .0022 * (Math.sin(57 * u) + .74 * Math.cos(89 * u));
      const back = .023 - .033 * Math.sqrt(u) + .006 * Math.sin(4.1 * u)
        - .008 * u ** 4 + scallop * (1 - u);
      const x = .5 * ((front + back) + (front - back) * Math.cos(phi));
      const y = .012 * Math.sin(phi) * Math.sqrt(1 - u) - .043 * u ** 2 + .008 * Math.sin(u * 5);
      return [x, y, side * (.165 * u + .008 * Math.sin(3 * u))];
    });
    // The long pectoral fins curve back, with knuckles on the leading edge.
    skin(12, 28, 2, (u, phi) => {
      const width = .046 * Math.sqrt(1 - u) * (.83 + .23 * Math.sin(6 * u) + .079 * Math.sin(u * 48));
      const x = .683 - .242 * u + .031 * Math.sin(u * 4) + width * Math.cos(phi);
      const y = -.03 - .14 * u + .027 * Math.cos(4.2 * u) + .011 * Math.sin(phi) * Math.sqrt(1 - u);
      return [x, y, side * (.065 + .19 * u - .042 * u ** 3)];
    });
  }
  skin(8, 12, 3, (u, phi) => [
    .342 - .09 * u + .068 * Math.cos(phi) * (1 - u),
    .048 + .052 * u, .014 * Math.sin(phi) * (1 - u),
  ]);
  return { vertices: new Float32Array(mesh), triangles: new Uint16Array(index) };
}

const vertex = `#version 300 es
${space}
layout(location=0) in vec3 local;
layout(location=1) in vec3 part;
uniform vec4 course; // centre in the window, depth, length
uniform vec4 turn;   // roll, yaw, heading, phase
out vec3 spot, position, pattern;

mat2 turnBy(float a) {
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main() {
  float t=turn.w;
  vec3 p=local;
  float back=sat(.51-p.x);
  float wave=sin(t-4.6*back);
  float down=.126*pow(back,2.6)*wave;
  p.y+=down+.009*cos(t*.71+p.x*4.);
  p.z+=.048*back*back*sin(t*.68-3.*back);
  if(part.z==1.) {
    p.y+=.044*part.x*part.x*sin(t-5.1)-.26*local.x*.2*cos(t-4.7);
  }
  if(part.z==2.) {
    float side=sign(p.z), a=part.x;
    float wing=(.46+.44*sin(t*.59+side-a*.76))*side;
    vec2 fin=p.yz-vec2(-.027,.065*side);
    p.yz=turnBy(wing)*fin+vec2(-.027,.065*side);
  }
  p.yz=turnBy(turn.x)*p.yz;
  p.xz=turnBy(turn.y)*p.xz;
  p.xy=turnBy(turn.z)*p.xy;
  position=vec3(course.xy*course.z,0.) + p*course.w;
  float z=course.z-position.z;
  gl_Position=vec4(2.*position.xy*screen.z/screen.xy, z*.995-.2,z);
  spot=local;
  pattern=part;
}`;

const fragment = `#version 300 es
${space}
in vec3 spot, position, pattern;
uniform vec4 course;
uniform vec4 skin; // distance veil, opacity, age, pigment
out vec4 outColor;
void main() {
  vec3 n=normalize(cross(dFdx(position),dFdy(position)));
  if(n.z<0.) n=-n;
  float side=spot.z, u=spot.x+.5, back=1.-u;
  float a=pattern.x, q=pattern.y*TAU;
  vec2 salt=spot.xz*vec2(1.43,1.7)+vec2(.17,-.25)*spot.y+skin.w*.2;
  vec3 speck=texture(ripples,salt+.002*life.x).rgb;
  vec3 broad=texture(ripples,spot.xz*.28+spot.yy*.13+life.z).rgb;
  vec2 surf=position.xy*vec2(.12,.37)+vec2(life.x*.01,-.024*life.x);
  float d=noise(surf+speck.xy*.002)+.42*noise(surf*.62+life.x*.01);
  float caustic=1.-smoothstep(.014,.122,abs(d-.64));
  float belly=1.-smoothstep(-.78,-.46,cos(q)+.36*(broad.b-.5)-.16*speck.r);
  float throat=1.-smoothstep(.35,.65,back);
  float grooves=smoothstep(.21,.99,sin((q-3.14)*29.+side*9.));
  float jaw=1.-smoothstep(.003,.013,abs(spot.y+.01-.013*sin(18.*u)));
  float t=pattern.z;
  float seabird=smoothstep(.51,.87,speck.g)*smoothstep(.14,.4,speck.b);
  vec3 slate=vec3(.024,.102,.157)+vec3(.076,.16,.19)*(.31*speck.r+.26*broad.b+.23*seabird);
  vec3 ash=vec3(.46,.61,.66)+vec3(.21,.22,.18)*(.66*broad.b+.24*speck.g);
  vec3 c=slate;
  if(t<.5) {
    c=mix(c,ash,belly*(.46+.54*throat)*(.94-.31*grooves*throat));
    c*=1.-.63*jaw*smoothstep(.738,.775,u);
    float eye=length(vec2((u-.738)*.87,spot.y+.007));
    c=mix(c,vec3(.003,.009,.017),1.-smoothstep(.0035,.0065,eye));
    c+=vec3(.8,.94,.76)*(1.-smoothstep(.0005,.0018,length(vec2(u-.736,spot.y+.0065))));
  } else if(t<1.5) {
    // A pale fan of ragged markings runs out along the fluke from the
    // stock. Keep the dark leading edge when it turns against the sun.
    float edge=cos(q)+.28*(speck.b-.5)+.13*(broad.g-.5);
    float fan=smoothstep(.1,.43,a+.13*speck.g)*(1.-smoothstep(.82,.99,a));
    float blaze=(1.-smoothstep(.05,.69,edge))*smoothstep(-1.01,-.71,edge);
    float mottled=smoothstep(.28,.68,.52*broad.b+.32*speck.b+.26*seabird+.16*(1.-a));
    c=mix(c,ash,fan*blaze*(.22+.57*mottled)*(.69+.26*skin.z));
    c+=vec3(.21,.34,.39)*smoothstep(.021,.075,-spot.x-.42)*smoothstep(.79,.95,-edge)*(.37+.51*speck.b);
  } else if(t<2.5) {
    float ivory=smoothstep(.09,.43,a)*(.86+.27*speck.r-.66*pow(abs(cos(q)),9.));
    c=mix(c,ash,ivory);
  }
  float lit=sat(dot(n,normalize(vec3(.3,.81,-.3))));
  float rim=pow(1.-abs(n.z),3.);
  float surface=smoothstep(.05,.75,n.y);
  c*=.64+.39*lit+.26*surface+.14*broad.g;
  float fleck=smoothstep(.12,.57,d)*(.4+.6*broad.b);
  c+=vec3(.26,.74,.73)*(.049*speck.b+.33*caustic*fleck)*(.61+.39*lit);
  c+=vec3(1.,.81,.48)*rim*(.37+.67*lit)*(.56+.38*speck.r);
  vec2 p=toScreen(gl_FragCoord.xy)-sun.xy;
  float sunbeam=1.-smoothstep(.21,.85,length(p*vec2(1.,1.35)));
  vec3 haze=mix(vec3(.012,.21,.27),vec3(.12,.57,.56),sunbeam);
  c=mix(c,haze,skin.x);
  outColor=vec4(c,skin.y);
}`;

export function whales(gl) {
  const { vertices, triangles } = anatomy(), shader = program(gl, vertex, fragment, "whales 1");
  let seed, visitors;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
  }
  gl.bindVertexArray(null);
  return (f, s) => {
    shader.use(f);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(vao);
    function animal(x, y, len, bank, yaw, heading, phase, fog = .03, alpha = 1, age = .7) {
      if (alpha <= .002) return;
      shader.four("course", x, y, 2.48, 2.48 * len);
      shader.four("turn", bank, yaw, heading, phase);
      shader.four("skin", fog, alpha, age, f.seed);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    }
    const t = f.time, h = f.h - .6;
    const y = f.skyY, a = Math.min(1, Math.max(0, h / 10));
    const pt = t * 1.61;
    if (a < 1) {
      animal(-.54 - a * .61 + .017 * Math.sin(.43 * t), y + .45 + a * .2, 1.34,
        -1.06 + .18 * Math.cos(t), -.22 + .31 * a, 2.25 + .13 * a, pt + .6, .041, 1 - a ** 4, .12);
    }
    if (h >= 1 && h < 23) {
      const at = (h - 1) / 22, v = at * 1.52 - .8;
      animal(v, y - .14 + .16 * Math.sin(at * 3.9), .72, -.52 + .43 * Math.cos(t * .43),
        .8 - 1.4 * at, .43 - at * .35, t * 1.84, .13, Math.min(1, at * 6, (1 - at) * 6), .8);
    }
    if (s.seed !== seed) {
      visitors = migration(s);
      seed = s.seed;
    }
    for (const whale of visitors) crossing(animal, whale, f);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  };
}
