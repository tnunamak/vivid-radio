import * as T from "/vendor/three-160.module.js";
import { coats, night, worn } from "./coats.mjs";
import { R } from "./water.mjs";

// The incoming edge breaks just outside the landing. The placing of
// the foam survives a crowd and a pole lights up on both sides at once.
export function breakers() {
  const white = new T.Color(.03, 1, 1);
  const uniforms = {
    time: { value: 0 }, side: { value: 0 }, eta: { value: 0 },
    heat: { value: 0 }, ink: { value: white },
  };
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, side: T.BackSide,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = position.xy;
        float a = v.x / ${R.toFixed(1)};
        vec2 p = vec2(sin(a), -cos(a)) * (${R.toFixed(1)} + v.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,0.,1.);
      }`,
    fragmentShader: `
      uniform float time, side, eta, heat;
      uniform vec3 ink;
      varying vec2 v;
      void main() {
        if (side * v.x > 0.) discard;
        float d = abs(v.x);
        float x = d - 1.6 - 6.7 * smoothstep(0.,.77,eta);
        float swell = sin(3.14159265 * clamp(x / 14.,0.,1.));
        float wind = time * 7.1;
        float chop = .25 * sin(d*1.92 + wind) + .14 * sin(d*3.2 - wind*.72) + .11 * sin(d*6.25 + wind*1.4);
        float edge = .72 + 2.*swell + chop + .28 * sin(d*.77 + wind*.84);
        float w = 1.38 * sqrt(swell + .001);
        float deep = abs(v.y - edge + .34);
        float crop = smoothstep(-.13,1.8,x) * (1. - smoothstep(9.2,14.,x));
        float fade = 1. - smoothstep(w+.36,w+1.15,deep);
        float lip = 1. - smoothstep(.25,.87,abs(v.y-edge-.35));
        float light = 1. - smoothstep(.13,.63,abs(v.y-edge-1.63-.3*sin(d*2.7+wind)));
        float roll = 1. - smoothstep(.09,.62,abs(v.y-edge+1.2+.6*swell));
        float jet = clamp(.75*lip + .81*light + .42*roll + .13*sin(5.8*d+wind),0.,1.);
        vec3 c = mix(vec3(.005,.024,.09),ink*(.86+.29*swell),1.-smoothstep(w-.48,w+.62,deep));
        c = mix(c,ink*.53+vec3(.28),light);
        c = mix(c,vec3(1.),jet*.82);
        float alpha = max(max(light*.86,roll*.8),fade)*crop;
        gl_FragColor = vec4(c,alpha*heat);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(48,13,40,1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  return { mesh, draw(face, tick, time) {
    mesh.visible = !!face && face.peak > 10.75 && face.t >= tick;
    if (!mesh.visible) return;
    mesh.rotation.z = face.a;
    uniforms.time.value = time;
    uniforms.ink.value = face.wave.who || worn.value || night.value ? coats[face.wave.who] : white;
    uniforms.eta.value = (face.t - tick) / 120;
    uniforms.side.value = face.dir;
    uniforms.heat.value = Math.min(1, (face.peak - 10.75) / 3.85) *
      Math.min(1, Math.max(.35, (230 + tick - face.t) / 85));
  } };
}
