import * as T from "/vendor/three-160.module.js";
import { R, HALF, WIDTH, CUP, front } from "./water.mjs";
import { launch, shadow } from "./rules.mjs";
import { fry } from "./fry.mjs";

function ocean() {
  const waves = Array.from({ length: 10 }, () => new T.Vector4());
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { waves: { value: waves }, count: { value: 0 } },
    vertexShader: `
      uniform vec4 waves[10];
      uniform int count;
      varying vec3 p;
      varying vec2 foam;
      void main() {
        p = normalize(position);
        float h = 0.;
        foam = vec2(0.);
        for (int i = 0; i < 10; i++) {
          if (i >= count) break;
          vec4 w = waves[i];
          float edge = acos(clamp(-dot(w.xy, p.xy), -1., 1.)) * ${R.toFixed(1)};
          float k = min(1., edge / ${CUP.toFixed(1)});
          float d = ${HALF} - edge * k * (2. - k);
          float x = (d - abs(w.z)) / ${WIDTH};
          float y = max(0., 1. - x*x);
          h += w.w * y*y*y;
          if (w.z < 0.) foam.y = max(foam.y, y*y*y);
          else foam.x = max(foam.x, y*y*y);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p * (${R.toFixed(1)} - h), 1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      varying vec2 foam;
      void main() {
        float lat = asin(clamp(p.y,-1.,1.)) * 5.;
        float line = 1. - smoothstep(.0, .045, abs(fract(lat) - .5));
        float rim = 1. - smoothstep(.002, .025, abs(p.z));
        vec3 c = mix(vec3(.06, .10, .15), vec3(.25, .37, .42), .5 + p.y*.45);
        c += line*.1 + rim*.27;
        vec3 tint = mix(vec3(.68,.94,1.), vec3(1., .34, .24), foam.y / max(.001, foam.x + foam.y));
        float strength = max(foam.x, foam.y);
        c = mix(c, tint, .37 * strength + .57 * smoothstep(.84, .99, strength));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 192, 112), material);
  mesh.frustumCulled = false;
  return { mesh, draw(s) {
    const n = Math.min(s.waves.length, waves.length);
    material.uniforms.count.value = n;
    for (let i = 0; i < n; i++) {
      const w = s.waves[s.waves.length - 1 - i], f = front(s.tick - w.tick);
      waves[i].set(Math.sin(w.a), -Math.cos(w.a), (w.who ? -1 : 1) * f.arc, f.height);
    }
  } };
}

const object = (geometry, color) => new T.Mesh(geometry, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
function fishBody(red) {
  const body = new T.Group();
  const hull = object(new T.SphereGeometry(1, 16, 10), red ? 0xff463c : 0xfbfdf1);
  hull.scale.set(.83, 2.1, .66);
  body.add(hull);
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = object(new T.ConeGeometry(.97, 3.8, 7), red ? 0xff7953 : 0x82dcee);
    body.add(wing); wings.push(wing);
    const tail = object(new T.ConeGeometry(.46, 1.7, 7), red ? 0xf84623 : 0xf8e68b);
    tail.rotation.z = side * 2.5;
    tail.position.set(side * .42, -2.18, 0);
    body.add(tail);
  }
  for (const part of [...body.children]) {
    const shade = new T.Mesh(part.geometry, new T.MeshBasicMaterial({ color: 0x092237, side: T.BackSide }));
    shade.scale.setScalar(1.18); part.add(shade);
  }
  return { body, draw(f) {
    const dir = f.wet ? launch(f) : f;
    body.position.set(f.x, -f.y, red ? -.4 : .44);
    body.rotation.z = -Math.atan2(dir.vx, -dir.vy);
    for (let i = 0; i < wings.length; i++) {
      const a = (i ? 1 : -1) * (f.hand ? 1.82 : 2.5);
      wings[i].rotation.z = -a;
      wings[i].position.set(2.1 * Math.sin(a), 1.7 * Math.cos(a), 0);
    }
  } };
}

function lens(camera, kind, x, y, aspect) {
  const [z, track, tangent] = kind === "still" ? [R * .875, 0, 1.5] : [R * .72, .37, 1.82];
  const r = track * Math.hypot(x, y);
  const tilt = .5 * (Math.atan((R + r) / z) - Math.atan((R - r) / z));
  const gain = track * (1 - z * Math.tan(tilt) / (r || 1));
  camera.position.set(x * track, -y * track, z);
  camera.lookAt(x * gain, -y * gain, 0);
  camera.fov = 360 / Math.PI * Math.atan(tangent);
  camera.aspect = Math.max(.81, aspect);
  camera.updateProjectionMatrix();
}

export function createView(canvas, params) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 1, .1, 240);
  const sea = ocean(), fish = [fishBody(false), fishBody(true)], kind = params.get("lens");
  const dot = object(new T.SphereGeometry(.15, 6, 4), 0xa1daeb);
  const path = Array.from({ length: 33 }, () => dot.clone());
  const school = fry();
  const mark = object(new T.TorusGeometry(1.68, .25, 6, 36), 0xf9ffff);
  const edge = object(new T.TorusGeometry(1.68, .48, 6, 36), 0x092237);
  scene.add(sea.mesh, ...fish.map(b => b.body), ...path, school.group, mark, edge);
  let x, y;
  function size() {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }
  size(); window.addEventListener("resize", size);
  return {
    reset(s) { x = s.players[0].x; y = s.players[0].y; },
    tick(s) { x += (s.players[0].x - x) * .065; y += (s.players[0].y - y) * .065; },
    draw(s, time) {
      const f = s.players[0];
      lens(camera, kind, x, y, canvas.clientWidth / canvas.clientHeight);
      sea.draw(s);
      for (const [i, model] of fish.entries()) {
        model.body.visible = !!s.players[i];
        if (model.body.visible) model.draw(s.players[i]);
      }
      school.draw(s, time);
      const aim = shadow(s);
      mark.position.set(aim.x, -aim.y, 1.08);
      edge.position.set(aim.x, -aim.y, .7);
      for (const [i, d] of path.entries()) {
        const p = aim.dots[i];
        d.visible = !!p && !!f.hand;
        if (d.visible) d.position.set(p.x, -p.y, 0);
      }
      renderer.render(scene, camera);
    },
  };
}
