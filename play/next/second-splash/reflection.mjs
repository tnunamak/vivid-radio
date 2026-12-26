import * as T from "/vendor/three-160.module.js";

// A dark fish on the far wall. The light and the beads turn gold along
// a line through the school. They cannot predict another fish's jump.
export function reflection() {
  const group = new T.Group();
  const uniforms = { time: { value: 0 }, through: { value: 0 }, density: { value: 1 } };
  const image = new T.Mesh(new T.PlaneGeometry(11, 8.4), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, through;
      varying vec2 v;
      void main() {
        vec2 p = vec2(abs(v.x), v.y);
        float body = length(vec2(p.x * 2.6, p.y + .079)) - .38;
        float sail = max(abs(p.y + .169 - .44 * p.x) - (.191 - .17 * p.x),p.x - .59);
        float tail = max(abs(p.x - .70 * (p.y - .24)) - .066,abs(p.y - .36) - .13);
        float fish = min(body,min(sail,tail));
        float d = length(v) - .014 * sin(time * 6. + v.x * 8.);
        float ring = 1. - smoothstep(.0,.075,abs(d-.73));
        float shade = 1. - smoothstep(.0,.05,fish);
        vec3 pearl = mix(vec3(.67,1.,1.),vec3(1.,.88,.32),through);
        vec3 c = mix(pearl,vec3(.007,.067,.118),shade);
        float a = 1. - smoothstep(.041,.15,fish);
        gl_FragColor = vec4(c,max(.89 * a,.82 * ring));
      }`,
  }));
  image.renderOrder = 3;
  const path = new T.BufferGeometry(), points = new T.BufferAttribute(new Float32Array(45 * 3), 3);
  path.setAttribute("position", points.setUsage(T.DynamicDrawUsage));
  const beads = new T.Points(path, new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform float time, density;
      varying float gleam;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.);
        gleam = pow(.5 + .5 * cos(position.z - 6.1 * time), 3.);
        gl_PointSize = density * (3.8 + 2.3 * gleam);
      }`,
    fragmentShader: `
      uniform float through;
      varying float gleam;
      void main() {
        float r = length(gl_PointCoord - .5);
        vec3 c = mix(vec3(.71,1.,1.),vec3(1.,.86,.22),through);
        c = mix(c, vec3(.02,.12,.19), smoothstep(.18,.38,r));
        gl_FragColor = vec4(c,(.62 + .38 * gleam) * (1. - smoothstep(.22,.49,r)));
      }`,
  }));
  beads.frustumCulled = false;
  beads.renderOrder = 2;
  group.add(image, beads);
  return { group, draw(f, aim, time, density) {
    group.visible = !!f.hand || !f.wet || !!f.launches;
    uniforms.time.value = time;
    uniforms.density.value = density;
    uniforms.through.value = +aim.pass;
    image.position.set(aim.x, -aim.y, 0);
    image.rotation.z = aim.a;
    const size = aim.pass ? .73 : .92;
    image.scale.setScalar(size);
    beads.visible = !!f.hand;
    if (!beads.visible) return;
    let n = 0;
    for (const p of aim.dots) {
      if (Math.hypot(p.x - aim.x, p.y - aim.y) < 4.5) break;
      points.setXYZ(n, p.x, -p.y, n * .83);
      n++;
    }
    path.setDrawRange(0,n);
    points.needsUpdate = true;
  } };
}
