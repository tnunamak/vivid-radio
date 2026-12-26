import * as T from "/vendor/three-160.module.js";
import { random, mix, clamp } from "../../kit/run.mjs";
import { water } from "./water.mjs";

const V = T.Vector3, { sin, cos, PI } = Math;
const BANKS = 12;
const colour = n => new T.Color(n).convertLinearToSRGB();
const at = (a, z, r) => new V(1.54 * sin(a), -1.75 * cos(a), 0).multiplyScalar((29 - z) * r).setZ(z);

function* grow(seed, stations) {
  const rng = random(seed ^ 0x71bcbc39), vertices = [], colours = [], growth = [], indices = [];
  // The weight of a tip on a moving branch is zero at its root.
  function vertex(p, hue, sway = 0, bed = 0, heat = 0) {
    vertices.push(p.x, p.y, p.z);
    colours.push(hue.r, hue.g, hue.b);
    growth.push(sway, bed, heat);
    return colours.length / 3 - 1;
  }
  function join(h, k) { indices.push(h, h + 1, k, k, h + 1, k + 1); }

  // Separate silhouettes far enough apart that the light can show through.
  function shelf(depth, scale, stone, edge) {
    const phase = rng.in(0, 2 * PI), phase2 = rng.in(0, 2 * PI);
    const n = 91, margin = rng.in(2.19,2.65);
    let previous = null;
    for (let i = 0; i <= n; i++) {
      const a = (2 * i / n - 1) * margin;
      const teeth = sin(7 * a + phase) * .047 + sin(13 * a + phase2) * .041;
      const gap = Math.pow(Math.abs(a) / margin, 6);
      const rim = scale + .15 * cos(a * 2.2 + phase) + teeth + gap * .7 + rng.in(-.043,.043);
      const z = depth + sin(5 * a + phase) * 6 + rng.in(-3,3);
      const light = rng.in(.66,1.08);
      const top = vertex(at(a,z,rim), colour(edge).multiplyScalar(light));
      vertex(at(a,z + 3,rim + .056), colour(edge).lerp(colour(stone),rng.in(.25,.77)));
      vertex(at(a,z + 5,rim + .12 + .074 * cos(10 * a + phase)), colour(stone).multiplyScalar(light));
      vertex(at(a,z + 7,2.4), colour(stone));
      if (previous !== null) for (let k = 0; k < 3; k++) join(previous + k, top + k);
      previous = top;
    }
  }
  shelf(-104, .64, 0x033969, 0x097f98);
  shelf(-53, .83, 0x062541, 0x075666);
  shelf(-14, 1.16, 0x041327, 0x033144);
  yield;

  function bush(base, a, length, id, near) {
    const tilt = rng.in(-.38,.38), lean = rng.in(-.28, .29);
    const right = new V(cos(a), sin(a), lean).normalize();
    const up = new V(-sin(a) * .63, cos(a) * .63, -.80).addScaledVector(right, tilt).normalize();
    const normal = right.clone().cross(up).normalize();
    const spread = rng.in(.39,.88), cup = rng.in(-.48, .48);
    const dark = colour(near ? 0x360e31 : 0x092846);
    const light = colour(near ? rng.pick([0xf8432c,0xe53231,0xff6941,0xe05b48]) : rng.pick([0x135676,0x0b445b,0x05635e]));
    const seed = rng.in(0,6.28), lobes = rng.pick([2, 3, 5]);
    const shape = rng.in(.27,.78);
    function project(x, y) {
      const z = cup * x*x + .045 * sin(4 * y + seed) + lean * x;
      return base.clone().addScaledVector(up, y * length).addScaledVector(right, x * length)
        .addScaledVector(normal, z * length);
    }
    function strip(points, width, shine = 1) {
      let last;
      for (let j = 0; j < points.length; j++) {
        const [x, y] = points[j], p = project(x, y);
        const [x1, y1] = points[Math.max(0,j - 1)], [x2,y2] = points[Math.min(j + 1,points.length - 1)];
        const thickness = length * width * (1 - .37 * j / (points.length - 1));
        const offset = right.clone().multiplyScalar(y2 - y1).addScaledVector(up,x1 - x2)
          .normalize().multiplyScalar(thickness);
        const tint = dark.clone().lerp(light,clamp(.13 + 1.04 * y + .24 * Math.abs(x),0,1)).multiplyScalar(shine);
        const weight = y * y * length;
        const first = vertex(p.clone().sub(offset),tint,weight,id,+near);
        vertex(p.add(offset),tint.multiplyScalar(1.15),weight,id,+near);
        if (last !== undefined) join(last,first);
        last = first;
      }
    }
    // Each fork inherits part of the space at the crown. Branches
    // divide at different heights, then meet again in a fine outer web.
    const tips = [];
    const depth = near ? rng.pick([5,6]) : 5;
    function fork(start, left, rightEdge, level) {
      const u = mix(left, rightEdge, rng.in(.33,.67)), t = (level + 1) / (depth + 1);
      const lobe = .105 * sin(u * PI * lobes + seed) + .06 * cos(7 * u - seed);
      const r = t * (1 + t * lobe);
      const tip = [
        spread * u * r * (1.26 - .26 * r) + .038 * sin(8 * t + seed) * t,
        r * (1 - shape * .71 * u * u) + rng.in(-.025,.032),
      ];
      const elbow = [mix(start[0],tip[0],.4) + rng.in(-.022,.022), mix(start[1],tip[1],.64)];
      const thickness = .005 + (near ? .026 : .04) * Math.sqrt((rightEdge - left) * .5);
      strip([start, elbow, tip],thickness,rng.in(.84,1.11));
      if (level === depth) {
        const previous = tips.at(-1);
        if (previous && rng() < .52) strip([elbow,previous],.0056,1.05);
        tips.push(tip);
      } else {
        const mid = mix(left,rightEdge,rng.in(.35,.65));
        fork(tip,left,mid,level + 1);
        if (level < 2 || rng() > .07) fork(tip,mid,rightEdge,level + 1);
      }
    }
    fork([0,0],-1,1,0);
  }

  // The tall kelp fill gaps between fans, curving well behind the water.
  function frond(base, a, height, bed) {
    const up = new V(-sin(a) * .57, cos(a) * .68 + .19, -.74).normalize();
    const side = new V(cos(a), sin(a), 0);
    const phase = rng.in(0,6.28), lean = rng.in(-.24,.24);
    let previous;
    for (let k = 0; k <= 14; k++) {
      const v = k / 14, x = v * (lean + .073 * sin(phase + 7.2 * v));
      const p = base.clone().addScaledVector(up,v * height).addScaledVector(side,x * height);
      const width = height * (.012 + .037 * sin(v * PI)) * (.48 + .52 * cos(v * 12 + phase));
      const c = colour(0x03132b).lerp(colour(0x107872),v * v);
      const j = vertex(p.clone().addScaledVector(side,-width), c, v*v*height, bed);
      vertex(p.addScaledVector(side,width), c.multiplyScalar(1.46), v*v*height, bed);
      if (previous !== undefined) join(previous,j);
      previous = j;
    }
  }

  const orientation = rng.pick([-1,1]);
  for (let j = 0; j < BANKS; j++) {
    const a = orientation * ((j % 2 ? -1 : 1) * (.27 + Math.floor(j/2) * .385) + rng.in(-.22, .18));
    stations[j] = a;
    const z = rng.in(-25,-7);
    const size = rng.in(9,23) * (j < 3 ? 1.22 : 1);
    for (let k = 0; k < 4; k++) {
      const u = a + rng.in(-.33,.33);
      frond(at(u,z-4,rng.in(1.02,1.26)),u,size * rng.in(.75,1.97),j);
    }
    for (let k = 0; k < 2; k++) {
      const u = a + rng.in(-.28,.28);
      bush(at(u,z-33,rng.in(.80,.99)), u, size * rng.in(1.25,1.91), j, false);
    }
    if (j < 3 || rng() > .39) {
      bush(at(a,z,rng.in(1.045,1.18)),a,size,j,true);
      const u = a + rng.in(-.16,.16);
      bush(at(u,z+2,1.055),u,size * rng.in(.48,.83),j,true);
    }
    yield;
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  g.setAttribute("tint",new T.Float32BufferAttribute(colours,3));
  g.setAttribute("leaf",new T.Float32BufferAttribute(growth,3));
  return g;
}

// Grow the next draw one bank at a time. Swap the whole picture on
// the next touch. A restart keeps both reefs.
function plant(seed) {
  const stations = [], work = grow(seed, stations);
  return { seed, stations, work, geometry: null };
}

export function reef(common) {
  const pressure = new Float32Array(BANKS);
  const material = new T.ShaderMaterial({
    uniforms: { ...common, pressure: { value: pressure } },
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 tint, leaf;
      uniform float pressure[${BANKS}], time;
      varying vec3 shade;
      void main() {
        vec3 p = position;
        float crest = pressure[int(leaf.y)];
        float tilt = sin(.84 * time + leaf.y + p.z * .095);
        float swing = tilt * .068 + .22 * crest;
        p.xz += vec2(swing, swing * .56) * leaf.x;
        float fog = smoothstep(46.,195.,length(cameraPosition - p));
        vec3 c = tint * (1. + leaf.z * (.12 * tilt + .75 * crest));
        c += vec3(.38,.26,.06) * leaf.z * crest * smoothstep(0.,16.,leaf.x);
        vec3 mist = mix(vec3(.016,.18,.32),vec3(.09,.71,.71),smoothstep(-68.,54.,p.y));
        shade = mix(c, mist, fog * .75);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 shade;
      void main() { gl_FragColor = vec4(shade,1.); }`,
  });
  const mesh = new T.Mesh(new T.BufferGeometry(), material);
  let here, next;
  return { mesh,
    reset(s, coming) {
      if (here?.seed !== s.seed) {
        here = next?.seed === s.seed ? next : plant(s.seed);
        while (!here.geometry) here.geometry = here.work.next().value;
        mesh.geometry.dispose();
        mesh.geometry = here.geometry;
      }
      if (coming != null && next?.seed !== coming) next = plant(coming);
    },
    draw(s) {
      if (s.tick && next && !next.geometry) next.geometry = next.work.next().value;
      for (let i = 0; i < BANKS; i++) {
        const a = here.stations[i];
        pressure[i] = Math.min(1, water(s, a).height + .7 * water(s, a, s.tick - 12).height);
      }
    },
  };
}
