import * as T from "/vendor/three-160.module.js";
import { coats, night, worn } from "./coats.mjs";
import { R } from "./water.mjs";

// What a wave brings to the place where White lies or lands, just outside the
// shore: a swell that lifts him, or one that leans over and pushes him along.
export function breakers() {
  const white = new T.Color(.03, 1, 1);
  const uniforms = {
    side: { value: 0 }, eta: { value: 0 },
    heat: { value: 0 }, push: { value: 0 }, ink: { value: white },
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
      uniform float side, eta, heat, push;
      uniform vec3 ink;
      varying vec2 v;
      void main() {
        // Along the shore, in the direction the water goes. The fish is at 0.
        float d = side * v.x;
        float come = 1.6 + 6.7 * smoothstep(0.,.77,eta);
        // One smooth swell on the side it comes from.
        float swell = sin(3.14159265 * clamp((-d - come) / 14.,0.,1.));
        // A wave that pushes him off leans over his place and runs out
        // to a point on the other side, where he will be.
        float lean = clamp((13. - d) / 21.,0.,1.) * smoothstep(-15. - come,-3. - come,d);
        swell = mix(swell, lean * lean * (.55 + .45 * lean), push);
        float edge = .5 + (1.9 + .7 * push) * swell;
        float body = exp(-pow((v.y - edge) / (.35 + 1.5 * swell), 2.)) * min(1., 1.6 * swell);
        vec3 c = mix(ink, vec3(.95,.99,1.), .55 * exp(-pow((v.y - edge) / .5, 2.)));
        float alpha = .8 * body;
        gl_FragColor = vec4(c,alpha*heat);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(48,13,40,1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  return { mesh, draw(face, tick) {
    mesh.visible = !!face && face.peak > 10.75 && face.t >= tick;
    if (!mesh.visible) return;
    mesh.rotation.z = face.a;
    uniforms.ink.value = face.wave.who || worn.value || night.value ? coats[face.wave.who] : white;
    uniforms.eta.value = (face.t - tick) / 120;
    uniforms.side.value = face.dir;
    uniforms.push.value = face.push ? 1 : 0;
    uniforms.heat.value = Math.min(1, (face.peak - 10.75) / 3.85) *
      Math.min(1, face.wave.who ? (face.from + tick - face.t) / 12 : Math.max(.35, (230 + tick - face.t) / 85));
  } };
}
