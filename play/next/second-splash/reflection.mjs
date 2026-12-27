import * as T from "/vendor/three-160.module.js";
import { coats, night } from "./coats.mjs";

// A dark fish on the far wall. The light and the beads turn gold along
// a line through the school. They cannot predict another fish's jump.
export function reflection() {
  const group = new T.Group();
  const uniforms = {
    night, dye: { value: coats[0] }, time: { value: 0 }, through: { value: 0 }, caught: { value: 0 },
    guide: { value: -1 }, density: { value: 1 }, lift: { value: 0 },
  };
  const image = new T.Mesh(new T.PlaneGeometry(11, 8.4), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform float time, through, lift, caught, night;
      varying vec2 v;
      void main() {
        vec2 p = vec2(abs(v.x), v.y);
        float flap = .024 * sin(time * 9.) * p.x;
        float body = length(vec2(p.x * (3.27 + 2.26*p.y), p.y + .064)) - .41;
        float sail = length(vec2((p.x - .27) * .68,p.y - .05 - flap - .31 * p.x*p.x)) - .227;
        sail = max(sail, p.y - .14 - .29 * p.x + .017 * sin(51. * p.x));
        float tail = max(abs(p.x - .86 * (p.y - .22)) - .065,abs(p.y - .37) - .16);
        float fish = min(body,min(sail,tail));
        float d = length(v) - .014 * sin(time * 6. + v.x * 8.);
        float ring = (1. - smoothstep(.0,.075,abs(d-.73))) * smoothstep(.18,.51,p.x);
        float shade = 1. - smoothstep(.0,.05,fish);
        vec3 pearl = mix(mix(vec3(.67,1.,1.),vec3(1.,.96,.88),night),vec3(1.,.88,.32),through);
        vec3 c = mix(pearl,vec3(.007,.067,.118),shade);
        c = mix(c,pearl,1. - smoothstep(.02,.06,length(p - vec2(.099,-.27))));
        float a = 1. - smoothstep(.041,.15,fish);
        float charge = smoothstep(.075,.67,abs(lift));
        float roll = .5 + .5 * sin(time * 9.);
        float crest = 1. - smoothstep(.051,.14,abs(d - .83 - .056 * roll));
        float wing = smoothstep(.33,.61,abs(v.x)) * charge;
        float glow = wing * (1. - smoothstep(.07,.2,abs(d - .81)));
        vec3 colour = dye;
        float edge = crest * wing;
        vec3 band = mix(colour,vec3(1.),edge * .95);
        band = mix(vec3(.015,.065,.18),band,.24 + .76 * smoothstep(.1,.97,crest));
        c = mix(c,band,glow);
        c += colour * max(0.,charge * shade * (.46 + .18 * roll));
        // A broken gold edge fills in when the cup holds the angle.
        float set = caught * (1. - smoothstep(.015,.095,abs(d-.69)));
        c = mix(c,vec3(1.,.77,.09),set);
        a = max(a,set);
        gl_FragColor = vec4(c,max(max(.92 * a,.82 * ring),glow));
      }`,
  }));
  image.renderOrder = 3;
  const path = new T.BufferGeometry(), points = new T.BufferAttribute(new Float32Array(45 * 3), 3);
  path.setAttribute("position", points.setUsage(T.DynamicDrawUsage));
  const beads = new T.Points(path, new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform float time, density, guide, caught;
      varying float gleam;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.);
        gleam = pow(.5 + .5 * cos(position.z - 6.1 * time), 3.);
        if (guide >= 0.) {
          float dist = guide - position.z;
          gleam = sin(3.14159 * clamp(dist / .30, .0, 1.));
          gl_PointSize = density * (2.2 + 4.85 * gleam);
        } else gl_PointSize = density * (3.8 + 2.3 * gleam + caught * 2.1);
      }`,
    fragmentShader: `
      uniform float through, night;
      varying float gleam;
      void main() {
        float r = length(gl_PointCoord - .5);
        vec3 c = mix(mix(vec3(.71,1.,1.),vec3(1.,.96,.88),night),vec3(1.,.86,.22),through);
        c = mix(c, vec3(.02,.12,.19), smoothstep(.18,.38,r));
        gl_FragColor = vec4(c,(.62 + .38 * gleam) * (1. - smoothstep(.22,.49,r)));
      }`,
  }));
  beads.frustumCulled = false;
  beads.renderOrder = 2;
  const band = ribbon(uniforms);
  group.add(band.mesh, image, beads);
  return { group, draw(f, aim, time, density, waiting, plain = false) {
    group.visible = true;
    // At rest a little flight of bubbles goes from white to the gold.
    // Touch and the whole line is under the finger, with a true landing.
    const idle = !f.launches && !f.hand;
    const guide = (.12 + waiting / 2.76) % 1 * 1.54;
    // With homes a fish in the air has no shadow waiting on the shore. It belongs to the finger.
    image.visible = !idle && (!plain || !!f.hand);
    uniforms.guide.value = idle ? guide : -1;
    uniforms.time.value = time;
    uniforms.density.value = density;
    uniforms.lift.value = (aim.kick || 0) / 36;
    uniforms.dye.value = coats[plain ? 0 : aim.from ?? 0];
    uniforms.through.value = idle ? Math.min(1,guide) : +aim.pass;
    uniforms.caught.value = +(!!f.hand?.seat && aim.pass);
    image.position.set(aim.x, -aim.y, 0);
    image.rotation.z = aim.a;
    const size = (aim.pass ? .69 : .92) + .175 * Math.abs(uniforms.lift.value);
    image.scale.setScalar(size);
    band.draw(f, aim);
    beads.visible = !!f.hand || idle;
    if (!beads.visible) return;
    let n = 0, i = 0;
    for (const p of aim.dots) {
      if (n === points.count || Math.hypot(p.x - aim.x, p.y - aim.y) < 4.5) break;
      const d = ++i / aim.dots.length;
      if (idle && (d < guide - .30 || d > guide)) continue;
      points.setXYZ(n, p.x, -p.y, idle ? d : n * .83);
      n++;
    }
    path.setDrawRange(0,n);
    points.needsUpdate = true;
  } };
}

// In a first race the line under the finger is a broad band of light.
// It fills from the fish while the finger rests. Full, the fish goes.
function ribbon({ time, through }) {
  const most = 48, shape = new T.BufferGeometry();
  const place = new T.BufferAttribute(new Float32Array(most * 6), 3).setUsage(T.DynamicDrawUsage);
  const along = new T.BufferAttribute(new Float32Array(most * 4), 2).setUsage(T.DynamicDrawUsage);
  shape.setAttribute("position", place);
  shape.setAttribute("along", along);
  shape.setIndex(Array.from({ length: (most - 1) * 6 }, (_, i) => 2 * Math.floor(i / 6) + [0, 1, 2, 2, 1, 3][i % 6]));
  const uniforms = { night, time, through, cup: { value: 0 }, reach: { value: 1 } };
  const mesh = new T.Mesh(shape, new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec2 along;
      varying vec2 v;
      void main() {
        v = along;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time, through, cup, reach, night;
      varying vec2 v;
      void main() {
        float side = abs(v.y), d = v.x / reach;
        float edge = 1. - smoothstep(.78, 1., side);
        float full = 1. - smoothstep(cup - .02, cup + .015, d);
        // Arrowheads run out along the band, the way the fish will go.
        float arrow = fract((v.x + side * 2.1) / 6.4 - time * 1.7);
        float head = smoothstep(.0, .09, arrow) * (1. - smoothstep(.34, .46, arrow));
        vec3 dye = mix(mix(vec3(.62, 1., 1.), vec3(1., .96, .88), night), vec3(1., .8, .16), through);
        float front = (1. - smoothstep(.0, 2.2, abs(d - cup) * reach)) * step(.001, cup);
        vec3 c = mix(dye, vec3(1.), max(front, full * (.72 - .5 * side)));
        float rim = smoothstep(.55, .8, side) * edge;
        float a = edge * max(mix(.1 + .25 * head, .94, full), front) + .28 * rim;
        gl_FragColor = vec4(c, min(.93, a) * smoothstep(.0, 3.5, v.x));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh, draw(f, aim) {
    mesh.visible = !!f.hand?.points && aim.dots.length > 1;
    if (!mesh.visible) return;
    uniforms.cup.value = f.wet ? f.hand.cup ?? 0 : 0;
    let n = 0, last = f, length = 0;
    const line = [f, ...aim.dots, aim];
    for (let i = 0; i < line.length && n < most; i++) {
      const p = line[i], q = line[i + 1] ?? p, step = Math.hypot(p.x - last.x, p.y - last.y);
      if (i && step < .6) continue;
      length += step;
      const dx = q.x - last.x, dy = q.y - last.y, wide = 1.75 / (Math.hypot(dx, dy) || 1);
      for (const side of [-1, 1]) {
        const j = 2 * n + (side > 0);
        place.setXYZ(j, p.x - dy * wide * side, -(p.y + dx * wide * side), 0);
        along.setXY(j, length, side);
      }
      n++; last = p;
    }
    uniforms.reach.value = length;
    shape.setDrawRange(0, 6 * (n - 1));
    place.needsUpdate = along.needsUpdate = true;
  } };
}
