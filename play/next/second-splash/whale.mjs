import * as T from "/vendor/three-160.module.js";
import { TAU, STEP, random } from "../../kit/run.mjs";
import { surface } from "./surface.mjs";

// Frames along a humpback, from the broad lower jaw to the narrow wrist
// of the tail. Each gives the height, breadth and elevation of a section.
const profile = [
  [0, .002, .004, .036], [.028, .043, .066, .032], [.08, .068, .1, .028],
  [.17, .089, .113, .017], [.28, .109, .111, .002], [.39, .108, .098, 0],
  [.54, .092, .074, -.002], [.67, .064, .048, .001], [.79, .04, .026, .003],
  [.90, .022, .013, .004], [.96, .012, .019, .003], [1, .004, .003, .006],
];
function section(t, k) {
  let i = 0;
  while (profile[i + 1][0] < t) i++;
  const a = profile[Math.max(0, i - 1)], b = profile[i], c = profile[i + 1];
  const d = profile[Math.min(profile.length - 1, i + 2)];
  const v = (t - b[0]) / (c[0] - b[0]);
  const left = (c[k] - a[k]) * (c[0] - b[0]) / (c[0] - a[0]);
  const right = (d[k] - b[k]) * (c[0] - b[0]) / (d[0] - b[0]);
  return b[k] + v * left + v*v * ((3 - 2*v) * (c[k] - b[k]) + (v - 2) * left + (v - 1) * right);
}

function skeleton() {
  const skin = surface();
  skin.patch(0, 36, 60, (u, t) => {
    const a = TAU * u;
    return [.45 - t, section(t, 1) * Math.cos(a) + section(t, 3), section(t, 2) * Math.sin(a)];
  });
  for (const side of [-1, 1]) {
    // Long, scalloped pectoral flippers. The tip lags the shoulder.
    skin.patch(side, 12, 30, (u, t) => {
      const a = TAU * u, span = Math.sin(Math.PI * (.18 + .82 * t)) ** .65;
      const w = (.045 + .011 * Math.cos(t * Math.PI * 16) * (1 - t)) * span;
      return [.182 - .26 * t ** 1.35 + Math.cos(a) * w,
        -.031 - .19 * t - .04 * Math.sin(t * Math.PI) + .014 * Math.sin(a) * span,
        side * (.069 + .31 * t - .073 * t*t)];
    });
    skin.patch(2 * side, 10, 16, (u, t) => {
      const a = TAU * u, edge = Math.sin(Math.PI * (.21 + .79 * t)) ** .7;
      const span = .072 * edge;
      return [-.503 - .074 * t + .015 * Math.sin(t * Math.PI) + Math.cos(a) * span,
        .006 + .052 * t*t + .014 * Math.sin(a) * edge, side * t * .198];
    });
    // An eye sits just below and behind the end of the mouth.
    skin.patch(4, 10, 8, (u, t) => {
      const d = .008 * Math.sin(t * Math.PI);
      return [.266 + d * Math.cos(u * TAU), .018 + .006 * Math.cos(t * Math.PI),
        side * (.113 + d * Math.sin(u * TAU))];
    });
  }
  skin.patch(3, 10, 12, (u, t) => {
    const a = TAU * u, span = (1 - t) ** 1.3;
    return [-.18 - .076 * t + .057 * Math.cos(a) * span, .046 + t * .076, .013 * Math.sin(a) * span];
  });
  return skin.mesh();
}

const swimming = `
  uniform float stroke;
  attribute float piece;
  varying vec2 st;
  varying float part;
  varying vec3 lightNormal, eye, pos;
  void main() {
    vec3 p = position;
    st = uv;
    part = abs(piece);
    float t = clamp(.45 - p.x, 0., 1.);
    if (part > .5 && part < 1.5) {
      // Lift a flipper about its root, from the inside out.
      float a = .25 * sin(.73 * stroke - 1.6 * uv.y + .8 * piece) * sign(piece);
      vec2 r = p.yz - vec2(-.031,.069 * sign(piece));
      p.yz += mat2(cos(a), sin(a), -sin(a), cos(a)) * r - r;
      t = .285;
    }
    if (part > 1.5 && part < 2.5) t = .94;
    float phase = stroke - t * 4.25;
    float wave = .075 * t*t * sin(phase);
    float slope = -.075 * t * (2. * sin(phase) - 4.25 * t * cos(phase));
    mat2 rotation = mat2(1., slope, -slope, 1.) * inversesqrt(1. + slope * slope);
    vec2 pivot = vec2(.45 - t, 0.);
    p.xy = rotation * (p.xy - pivot) + pivot + vec2(0., wave);
    p.z += sin(stroke * .74 - t * 3.2) * t * .033;
    vec3 n = normal;
    n.xy = rotation * n.xy;
    vec4 world = modelMatrix * vec4(p,1.);
    pos = world.xyz;
    eye = cameraPosition - world.xyz;
    lightNormal = mat3(modelMatrix) * n;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const hide = `
  varying vec3 lightNormal, eye, pos;
  varying vec2 st;
  varying float part;
  uniform sampler2D currents;
  uniform vec3 sun;
  uniform float time, glow;
  void main() {
    vec3 n = normalize(lightNormal), v = normalize(eye);
    if (dot(n,v) < 0.) n = -n;
    float rim = 1. - max(0.,dot(n,v));
    float key = max(0.,dot(n,sun));
    vec2 uv = pos.xz * .009 + vec2(.014,.01) * time;
    vec4 pattern = texture2D(currents, uv + pos.y * vec2(.002,.008));
    vec4 lichen = texture2D(currents, st * vec2(2.3,3.4));
    float t = st.y, belly = -cos(6.283185 * st.x);
    float fleck = (lichen.g - .51) * .16;
    float pale = smoothstep(.05, .17, belly + fleck - t * .54);
    float throat = smoothstep(.10,.34,belly) * (1. - smoothstep(.33,.57,t));
    float grooves = abs(fract(st.x * 44. + .66 * sin(7. * t)) - .5);
    float pleats = (1. - smoothstep(.025,.13 + .65 * fwidth(grooves),grooves)) * throat;
    vec3 back = mix(vec3(.014,.092,.17), vec3(.065,.35,.47), .42 * key + .44 * pattern.b);
    vec3 cream = mix(vec3(.18,.50,.59),vec3(.90,.92,.71), .48 + .4 * key + .24 * fleck);
    cream -= vec3(.17,.12,.08) * pleats;
    if (part > .5) pale = smoothstep(.22,.49,-n.y + .11 * lichen.g);
    vec3 skin = mix(back, cream, pale);
    if (part < .5) {
      float jaw = abs(belly - .065 - .35 * smoothstep(.03,.20,t));
      skin *= 1. - .7 * (1. - smoothstep(.018,.067,jaw)) * (1. - smoothstep(.14,.19,t));
      skin += smoothstep(.72,.82,lichen.b) * smoothstep(.48,.9,t) * .26;
    }
    skin += (.1 + .9 * key) * (.18 * pattern.r + .19 * key) * vec3(.75,1.,.89);
    skin += vec3(.99,.95,.59) * pow(rim, 3.) * (.07 + .52 * key);
    if (part > 3.5) skin = vec3(.011,.027,.078);
    vec3 mist = vec3(.04,.54,.61);
    // Against the moon it is one dark shape.
    gl_FragColor = vec4(mix(mix(skin, mist, smoothstep(40.,190.,length(eye)) * .49), vec3(.004,.016,.04), glow),1.);
  }`;

const ease = (v, a, b) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export function whale(common) {
  const uniforms = { ...common, stroke: { value: 0 } };
  const mesh = new T.Mesh(skeleton(), new T.ShaderMaterial({
    uniforms, vertexShader: swimming, fragmentShader: hide, side: T.DoubleSide,
  }));
  let side, x, y, z, velocity, pitch, beat, length, moonlit, middle;
  return { mesh,
    reset(seed) {
      const rng = random(seed ^ 0x61a42e2d), sun = common.sun.value;
      side = rng.pick([-1, 1]); pitch = rng.in(-.19,.17);
      velocity = rng.in(10.7, 15.7); beat = rng.in(0, TAU);
      // By night it is far away, so that the whole of it fits before the moon.
      moonlit = common.glow.value > 0;
      length = rng.in(109, 138) * (moonlit ? .3 : 1);
      mesh.scale.set(length * 1.38, length, length);
      z = rng.in(-61,-44);
      // Under the moon it comes a little later, so that the race begins with the moon alone.
      middle = sun.x / -sun.z * (29 - z) * side;
      x = middle - rng.in(25,64) - (moonlit ? 60 : 0);
      y = sun.y / -sun.z * (29 - z) - (moonlit ? 1.5 : rng.in(3,24));
    },
    // As large as it gets, in the middle of the glass, until it is drawn where it belongs.
    first(camera) { mesh.scale.set(length * 1.38, length, length); mesh.position.copy(camera.position); mesh.position.z -= 90; },
    draw(s, time, camera) {
      const t = s.tick * STEP;
      const here = (t * velocity + x + 340) % 680 - 340;
      const stroke = uniforms.stroke.value = beat + time * 1.65;
      // It comes up out of the deep before the moon and goes down again behind
      // it, so that no more and no less than a whole whale is ever on the light.
      const off = here - middle, far = Math.abs(off), at = moonlit ? middle + Math.sign(off) * 18 * (1 - Math.exp(-far / 18)) : here;
      if (moonlit) { const near = length * Math.max(.001, 1 - ease(far, 8, 42)); mesh.scale.set(near * 1.38, near, near); }
      mesh.position.set(at * side, y + Math.sin(stroke * .42) * (moonlit ? .8 : 3) + (moonlit ? at - middle : here) * pitch * .44,
        z + (moonlit ? 0 : 6 * Math.sin(.24 * t)));
      // The moon goes along with whoever looks at it, and so does its whale.
      if (moonlit) { mesh.position.x += camera.position.x; mesh.position.y += camera.position.y; }
      mesh.rotation.set(-.24 + .09 * Math.sin(stroke * .28), side < 0 ? Math.PI : 0,
        pitch + .06 * Math.cos(.53 * stroke), "YZX");
    },
  };
}
