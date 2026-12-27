import * as T from "/vendor/three-160.module.js";
import { clamp, random } from "../../kit/run.mjs";

// The shadow of Hitch's serpent: one flat dark shape, bent along the way it
// swims, like a snake that goes through its own track. It lies in the far
// picture behind the water, so the water moves over it and it is under
// everything in the race. All lengths are in halves of the picture's height.
const JOINTS = 128, LONG = 1.7, CLOSE = 2.3;
const bell = (t, at, wide) => Math.exp(-(((t - at) / wide) ** 2));
// Spikes between two places that point back to the tail.
const spikes = (t, from, to, many) => { const at = (t - from) / (to - from) * many; return at > 0 && at < many ? (1 - at % 1) ** 1.5 * Math.sin(Math.PI * Math.sqrt((Math.floor(at) + .7) / many)) : 0; };
// The body, the head, the frill of fins behind it and the two horns.
const width = t => (.031 * Math.sqrt(Math.min(1, t / .55)) * (1 - .25 * bell(t, .93, .02)) + .019 * bell(t, .966, .017)) * Math.sqrt(clamp((1 - t) / .02, 0, 1))
  + .062 * spikes(t, .8, .905, 4) + .036 * spikes(t, .925, .957, 1);
// From the tail to the nose, with most of the joints around the head.
const ALONG = Array.from({ length: JOINTS }, (_, i) => i < 48 ? .78 * i / 48 : .78 + .22 * (i - 48) / (JOINTS - 49));

const vertex = `
  attribute vec2 body;
  varying vec2 st;
  void main() { st = body; gl_Position = vec4(position.xy, 0., 1.); }`;
const fragment = `
  varying vec2 st;
  uniform float k, look, near;
  void main() {
    float side = abs(st.y);
    float edge = 1. - smoothstep(.74, 1., side);
    vec3 c = mix(vec3(.004,.035,.075), vec3(.012,.12,.17), .5 * smoothstep(.25,.8,side));
    // Close behind the result the last light of the water runs along its edge.
    c += near * vec3(.05,.50,.52) * smoothstep(.45,.95,side) * (.35 + .65 * smoothstep(.55,1.,st.x));
    // Two eyes, only while it knows that somebody is there.
    vec2 eye = vec2((st.x - .974) / .0065, (side - .5) / .26);
    float lit = (1. - smoothstep(.55, 1., length(eye))) * look;
    float slit = 1. - smoothstep(.10, .24, abs(eye.y)) * 1.;
    c = mix(c, mix(vec3(1.,.83,.36), vec3(.02,.03,.05), slit), lit);
    gl_FragColor = vec4(c, edge * k * mix(.74, .94, max(look, lit)));
  }`;

export function serpent() {
  const geometry = new T.BufferGeometry(), places = new T.BufferAttribute(new Float32Array(JOINTS * 6), 3), body = [], faces = [];
  ALONG.forEach((t, i) => {
    body.push(t, -1, t, 1);
    if (i) { const a = 2 * i; faces.push(a - 2, a - 1, a, a, a - 1, a + 1); }
  });
  places.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", places);
  geometry.setAttribute("body", new T.Float32BufferAttribute(body, 2));
  geometry.setIndex(faces);
  const uniforms = { k: { value: 0 }, look: { value: 0 }, near: { value: 0 } };
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide }));
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false;
  const middle = new T.Vector3();
  let side = 1, tilt = 0;
  // It goes through the upper water, where the light behind it is.
  const LOW = .02, HIGH = .62;
  // Where the track is, d behind the place where the nose comes to rest.
  function swims(d, aspect) {
    const x = 2 * aspect + .24, y = HIGH - LOW + tilt, far = Math.hypot(x, y), out = far - d, bend = .1 * Math.sin(out * 7.4 + 1);
    return [side * (x / 2 - (out * x - bend * y) / far), LOW + (out * y + bend * x) / far];
  }
  // There it is close, and so it is larger.
  function waits(far, at, time) {
    const d = far / CLOSE;
    const bend = Math.min(1, d * 2.4);
    return [at.x + CLOSE * (at.to * bend * (.17 + .15 * Math.sin(d * 5.4 - .9)) + .012 * bend * Math.sin(time * 1.1 - d * 4)), at.y - CLOSE * d * .86];
  }
  return { mesh,
    reset(seed) { const rand = random(seed ^ 0x5e27e47); side = rand.pick([-1, 1]); tilt = rand.in(-.08, .12); mesh.visible = false; },
    // it: visitor.read(). at: where the nose waits, and to which side there is room.
    draw(it, at, time, camera, aspect) {
      mesh.visible = !!it && it.k > 0;
      if (!mesh.visible) return;
      const rising = it.up !== undefined, far = Math.hypot(2 * aspect + .24, HIGH - LOW + tilt);
      // The deep stands still while the eye of the race moves over it.
      if (rising) middle.set(0, 0, 0); else middle.set(0, 0, -36).project(camera);
      const start = rising ? LONG * (1 - it.up) ** 2 : far + LONG - it.swim * (far + LONG);
      const place = rising ? d => waits(d, at, time) : d => swims(d, aspect);
      const grown = 1 + .3 * it.look, size = rising ? CLOSE : 1, out = places.array;
      for (let i = 0; i < JOINTS; i++) {
        const d = start + (1 - ALONG[i]) * LONG, [x, y] = place(d), [ax, ay] = place(d + .01), [bx, by] = place(d - .01);
        const long = Math.hypot(bx - ax, by - ay) || 1, w = size * width(ALONG[i]) * (1 + (grown - 1) * bell(ALONG[i], .96, .04));
        const nx = -(by - ay) / long * w, ny = (bx - ax) / long * w;
        out[6 * i] = (x - nx) / aspect + middle.x; out[6 * i + 1] = y - ny + middle.y;
        out[6 * i + 3] = (x + nx) / aspect + middle.x; out[6 * i + 4] = y + ny + middle.y;
      }
      places.needsUpdate = true;
      uniforms.k.value = it.k; uniforms.near.value = rising ? it.up : 0; uniforms.look.value = rising ? Math.max(it.look, .7 * it.up) : 0;
    },
  };
}
