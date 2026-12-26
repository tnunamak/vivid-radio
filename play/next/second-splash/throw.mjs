import * as T from "/vendor/three-160.module.js";
import { coats } from "./coats.mjs";
import { R, wrap } from "./water.mjs";
import { SPLASH_TICKS } from "./shoal.mjs";

// One unbroken thread. Run back down the flight to the point the fish
// left, then round the inside of that shore to the fin the water folded.
// Work on glass so a nearly edge-on flight still has a visible width.
export function thread() {
  const point = () => ({ value: new T.Vector3() });
  const u = {
    sender: point(), start: point(), shoulder: point(), victim: point(),
    size: { value: new T.Vector2() }, dye: { value: coats[0] }, age: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      uniform vec3 sender, start, shoulder, victim;
      uniform vec2 size;
      uniform float age;
      varying vec2 st;
      vec2 track(float t) {
        vec2 across = start.xy - sender.xy;
        float phase = 2.5 * t;
        vec2 run = sender.xy + phase * across;
        run += vec2(-across.y,across.x) * sin(3.14159 * phase) * (.043 + .015 * cos(age * 9.));
        float a = (t - .4) / .6;
        vec2 p = mix(start.xy, shoulder.xy, a);
        vec2 q = mix(shoulder.xy, victim.xy, a);
        return mix(run, mix(p, q, a), smoothstep(.36,.44,t));
      }
      void main() {
        st = uv;
        float t = uv.x;
        vec2 tangent = (track(t+.006) - track(t-.006)) * size;
        vec2 across = vec2(-tangent.y,tangent.x) / max(length(tangent),.001);
        float spark = exp(-180. * pow(abs(t - .4 - age * 1.24), 2.));
        float radius = clamp(.012 * min(size.x,size.y), 3.1, 6.7);
        float knot = 1. - smoothstep(.0,.058,abs(t-.4));
        float crest = .71 + .56 * smoothstep(.25, .42, t);
        float w = radius * (crest + .86 * spark + 1.13 * knot) * (1. - .53 * age);
        vec2 xy = track(t) + across * (uv.y * 2. - 1.) * w * 2. / size;
        gl_Position = vec4(xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform float age;
      varying vec2 st;
      void main() {
        float h = abs(st.y * 2. - 1.);
        float hot = 1. - smoothstep(.0,.107,abs(st.x - .4 - age * 1.24));
        float core = 1. - smoothstep(.14,.46,h);
        vec3 c = mix(vec3(.008,.061,.126), dye, 1. - smoothstep(.33,.71,h));
        c = mix(c, mix(vec3(1.),vec3(1.,.86,.22),hot),core);
        float show = .98 * (1. - smoothstep(.51,1.,age)) * (1. - smoothstep(.49,1.,h));
        gl_FragColor = vec4(c,show);
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1, 60, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  function draw(s, tick, fish, camera, canvas) {
    const h = s.splash;
    mesh.visible = !!h && tick - h.tick < SPLASH_TICKS;
    if (!mesh.visible) return;
    const delta = wrap(s.players[h.who].a - h.origin), mid = h.origin + delta * .5;
    const radial = (R - 2) / Math.max(.68, Math.cos(delta * .5));
    u.sender.value.copy(fish[h.from].root.position).project(camera);
    u.start.value.set(R * Math.sin(h.origin), -R * Math.cos(h.origin), 0).project(camera);
    u.shoulder.value.set(radial * Math.sin(mid), -radial * Math.cos(mid), 0).project(camera);
    u.victim.value.copy(fish[h.who].root.position).project(camera);
    u.size.value.set(canvas.clientWidth, canvas.clientHeight);
    u.age.value = (tick - h.tick) / SPLASH_TICKS;
    u.dye.value = coats[h.from];
  }
  return { mesh, draw };
}
