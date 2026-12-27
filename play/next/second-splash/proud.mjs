import * as T from "/vendor/three-160.module.js";

// The water behind the winner at the end of a race: light around the fish
// and the wake that runs off its tail, in the dye it has.
export function proud() {
  const uniforms = { size: { value: new T.Vector2(1, 1) }, at: { value: new T.Vector3() }, dye: { value: new T.Color() }, k: { value: 0 }, time: { value: 0 }, flash: { value: 0 } };
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform vec2 size;
      uniform vec3 at;
      varying vec2 q;
      void main() {
        q = position.xy * vec2(1.15,1.5);
        vec2 p = at.xy + q * at.z;
        gl_Position = vec4(p / size * 2. - 1., 0., 1.);
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform float k, time, flash;
      varying vec2 q;
      void main() {
        float r = length(q * vec2(1.,1.15));
        float light = (1. - smoothstep(.0,1.05,r)) * (.34 + .5 * flash);
        // Two arms of foam open behind the tail and run down the glass.
        float down = -q.y - .12;
        float wave = .035 * sin(q.y * 17. + time * 7.) + .02 * sin(q.y * 41. + time * 11.);
        float arm = abs(abs(q.x + .06 * sin(q.y * 5. + time * 1.6)) - (.05 + .44 * max(0.,down)) - wave);
        float ends = smoothstep(.0,.12,down) * (1. - smoothstep(.55,1.3,down));
        float body = 1. - smoothstep(.02,.075 + .07 * max(0.,down),arm);
        float salt = .5 + .5 * sin(q.y * 73. + q.x * 57. + time * 15. + 3. * sin(q.x * 31. - time * 4.));
        float crest = (1. - smoothstep(.0,.028,arm)) * (.55 + .45 * salt);
        vec3 c = mix(dye * .9 + .06, vec3(1.), .8 * crest);
        float a = max(light, ends * max(.72 * body, crest));
        gl_FragColor = vec4(mix(mix(dye,vec3(1.,.98,.85),.55), c, ends * max(body,crest)), a * k);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  mesh.userData.first = () => { uniforms.at.value.z = 1; };
  return { mesh, draw(at, dye, time, w, h, flash = 0) {
    mesh.visible = !!at && at.k > 0;
    if (!mesh.visible) return;
    uniforms.size.value.set(w, h);
    uniforms.at.value.set(at.x, h - at.y, at.wide / 2);
    uniforms.dye.value.copy(dye);
    uniforms.k.value = at.k * at.k; uniforms.time.value = time; uniforms.flash.value = flash;
  } };
}
