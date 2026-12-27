import { coats, night } from "./coats.mjs";
import * as T from "/vendor/three-160.module.js";
import { clamp, mix, STEP, TAU } from "../../kit/run.mjs";
import { K, launch, finLoad, waterLeft } from "./rules.mjs";
import { surface } from "./surface.mjs";

// Local +Y is the nose. Build the whole trunk and both eyes as one skin.
// A second surface carries the individual rays of the six fins.
function skin(body = surface()) {
  body.patch(0, 28, 26, (u, v) => {
    const girth = Math.pow(Math.sin(Math.PI * v), .58) * (1.42 - v * 1.05) + .015 + .09 * v;
    return [-Math.sin(u * TAU) * girth, 2.91 - 5.84 * v, -Math.cos(u * TAU) * girth * .85];
  });
  function oval(id, x, y, z, scale) {
    body.patch(id, 12, 9, (u, v) => {
      const r = Math.sin(v * Math.PI) * scale;
      return [x + Math.sin(u * TAU) * r, y + Math.cos(v * Math.PI) * scale,
        z + Math.cos(u * TAU) * r * .84];
    });
  }
  for (const side of [-1, 1]) {
    oval(1, side * .73, 1.67, .34, .38);
    oval(2, side * .79, 1.72, .485, .303);
    oval(3, side * .80 - .06, 1.82, .705, .1);
  }
  return body;
}

// Six fish have the same shapes, so each is made once.
const once = make => { let it; return () => it ??= make(); };
const hides = once(() => skin().mesh()), wings = once(() => sails().mesh()), whole = once(() => sails(skin(), APART).mesh());

const sway = `
  uniform float time, bend, taut, beat, scarlet;
  attribute float piece;
  varying vec2 st;
  varying float part;
  // Bring the outer ray of a flared wing round the edge of the lens.
  // At the centre the stroke and its shadow keep the same projection.
  vec4 frame(vec3 p) {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.);
    vec2 rim = vec2(.86, clip.y > 0. ? .77 : .86);
    vec2 tip = max(vec2(0.), abs(clip.xy) - rim * clip.w);
    clip.xy -= sign(clip.xy) * tip * tip / (vec2(.13,.14) * clip.w + tip);
    return clip;
  }
  vec3 spine(vec3 p, float joint) {
    float t = clamp((.72 - joint) / 4., 0., 1.);
    float swing = sin(time * 13. + joint * 1.09) * (.35 + beat * .93);
    p.x += t*t * (swing - bend * 1.25);
    p.z += t * (.18 * sin(time * 7. + joint) - .28 * beat);
    return p;
  }
`;

const bodyAt = `
  uniform float border;
  vec3 bodyAt() { return spine(position, position.y) + normal * border; }`;
const bodyVertex = sway + bodyAt + `
  varying vec3 norm;
  void main() {
    st = uv; part = piece;
    norm = normalize(normalMatrix * normal);
    gl_Position = frame(bodyAt());
  }`;

const bodyPaint = `
  varying vec3 norm;
  varying vec2 st;
  varying float part;
  uniform vec3 dye;
  uniform float scarlet, taut, time, quiet;
  void main() {
    vec3 n = normalize(norm);
    float key = clamp(dot(n, vec3(-.55, .47, .70)) * .62 + .43, 0., 1.);
    vec3 ink = vec3(.018, .09, .16);
    float t = st.y, flank = abs(2. * st.x - 1.);
    vec3 low = mix(vec3(.14, .67, .83), dye * .52, scarlet);
    vec3 high = mix(vec3(1.,1.,.93), dye, scarlet);
    vec3 c = mix(low, high, smoothstep(.04,.56,key));
    c += vec3(1.,.76,.44) * pow(key, 12.) * .35;
    // Two lateral lines and a run of dark, offset scales down the back.
    float lateral = 1. - smoothstep(.0,.046,abs(flank-.27));
    float scales = step(.76, fract(t * 14. + flank * 3.)) * smoothstep(.28,.48,t);
    c = mix(c, mix(vec3(.03,.32,.51),dye*.34,scarlet),
            (.23 * scales + .8 * lateral) * smoothstep(.14,.34,t));
    float ridge = (1. - smoothstep(.02,.082,flank)) * smoothstep(.04,.2,t);
    c = mix(c, vec3(1.,.85,.28), ridge * (.51 + .40 * taut));
    if (part > .5) c = vec3(1.,.84,.22);
    if (part > 1.5) c = ink + .13 * key * vec3(0.,.5,.87);
    if (part > 2.5) c = vec3(1.,1.,.95);
    gl_FragColor = vec4(c * (1. - quiet),1.);
  }`;

// apart: how far their numbers lie from those of the body, on a shape that has both.
const APART = 10;
function sails(fan = surface(), apart = 0) {
  for (const side of [-1, 1]) for (const id of [1, 2, 3]) {
    fan.patch(side * (id + apart), id === 1 ? 36 : 18, 9, (u, v) => [u, v, 0]);
  }
  return fan;
}

const finAt = `
  uniform float open, lift;
  vec3 finAt(float piece) {
    float side = sign(piece), u = uv.x, v = uv.y;
    bool tail = abs(piece) > 2.5, pelvic = abs(piece) > 1.5;
    float spread = open + .054 * sin(time * 6.7 + v * 3.) - .13 * side * bend;
    float sweep = mix(.20, 1., spread) * (1.65 - 1.08 * pow(u,.83));
    float reach = (7.43 - 4.03 * pow(u,1.53)) * (.77 + .23 * spread);
    float x = .64, y = 1.29 - .85 * u, z = .015;
    float rib = abs(sin(3.141593 * u * 9.));
    if (pelvic) {
      reach *= .34; sweep *= .72; x = .32; y = -1.04 - .38 * u;
    }
    if (tail) {
      reach = 3.63 - 2.21 * pow(u,.59);
      sweep = (.44 + .23 * spread) * (1. - u);
      x = 0.; y = -2.65; z = .05;
    }
    reach *= v * (1. - rib * .037);
    float arch = sin(v * 3.141593) * (.59 + .28 * cos(6. * time + 5. * v));
    float flex = lift + .29 * sin(time * 8. - 4. * v + u) + .29 * side * bend;
    vec3 p = vec3(side * (x + reach * sin(sweep)), y - reach * cos(sweep),
      z + (pelvic ? .50 : 1.) * (arch + v*v * flex - .16 * u - rib * .073));
    return spine(p, tail ? p.y : y);
  }`;
const finVertex = sway + finAt + `
  void main() {
    st = uv; part = piece;
    gl_Position = frame(finAt(piece));
  }`;
// Body and fins as one shape, the fins on top.
const wholeVertex = sway + bodyAt + finAt + `
  void main() {
    st = uv; part = piece;
    bool fin = abs(piece) > ${APART}.;
    gl_Position = frame(fin ? finAt(piece - sign(piece) * ${APART}.) : bodyAt());
  }`;

const finPaint = `
  varying vec2 st;
  varying float part;
  uniform vec3 dye;
  uniform vec3 before;
  uniform float early, grown;
  uniform float scarlet, taut, time, level, rush, edge, loaded, night, under, quiet;
  void main() {
    float u = st.x, v = st.y;
    // New fins run out over the old ones, from the body to the tips.
    float on = smoothstep(-.09,.09,grown - v);
    vec3 tint = mix(before,dye,on);
    float share = mix(early,scarlet,on);
    float rays = abs(part) < 1.5 ? 9. : 5.;
    float rib = abs(fract(u * rays + .5) - .5);
    float line = 1. - smoothstep(.0, min(.48, .055 + .62 * fwidth(rib)), rib);
    float hem = min(min(u, 1. - u), (1. - v) * 1.65);
    float ink = 1. - smoothstep(.002 + .035 * under, .022 + .045 * under + .65 * fwidth(hem), hem);
    float stripe = 1. - smoothstep(.005,.06,abs(v - .79 - .045 * cos(u * 7.)));
    float shine = smoothstep(.67,1.,sin(8. * v + 3. * u + 2. * time));
    // In the dark the pale blue of White is too near to Blue. There the wings are white.
    vec3 sea = mix(mix(vec3(.026,.40,.69),vec3(.60,.74,.80),night),tint*.76,share);
    vec3 milk = mix(mix(vec3(.87,1.,1.),vec3(1.),night),tint*.9+.17,share);
    vec3 spar = mix(vec3(1.,.89,.39),mix(tint,vec3(1.),.53),share);
    vec3 c = mix(sea,milk,.32 + .46 * v + .17 * shine);
    c = mix(c,sea,.69 * stripe);
    float bars = step(1.5,level) * (1. - smoothstep(.0,.035,abs(v - .67)));
    bars += step(2.5,level) * (1. - smoothstep(.0,.035,abs(v - .55)));
    c = mix(c,spar,share * bars * .89);
    c = mix(c,spar,line * (.47 + .46 * v));
    c += ((1. - rib * 2.) * .06 + .23 * taut) * vec3(.70,.82,.82);
    c = mix(c,vec3(1.,.93,.54),rush * (.49 + .37 * line) * smoothstep(.05,.85,v));
    c = mix(c,spar,1. - smoothstep(.024,.079,u));
    c = mix(c,vec3(.013,.092,.17), ink * .91);
    float alpha = clamp(.64 + .22 * v + .26 * line + .46 * ink + .13 * share, 0., 1.);
    // Over a rival the wings are closed, with a dark rim, or he looks like a part of White.
    alpha = max(alpha, .97 * under);
    if (loaded > .0 && abs(part) < 1.5) {
      // A band builds from the body to both wingtips in flight. Rose
      // carries her own colour when she prepares the same stroke.
      float span = 1. - smoothstep(loaded - .16, loaded + .08, v);
      float lip = 1. - smoothstep(.055,.145,u);
      vec3 foam = mix(vec3(.87,1.,1.), tint + .24, share);
      c = mix(c, vec3(.02,.17,.29), span * (1. - smoothstep(.13,.23,u)));
      c = mix(c, foam, lip * span);
      alpha = max(alpha, lip * span);
    }
    c = mix(c, vec3(1.,.97,.70), step(grown,2.) * (1. - smoothstep(.02,.17,abs(v - grown))));
    if (edge > .5) {
      // Keep the colour through the middle so the rival is still theirs.
      float tip = step(1.5, edge) * smoothstep(.62,.89,v);
      vec3 lip = mix(vec3(1.), vec3(1.,.76,.06), tip);
      float outer = 1. - smoothstep(.073,.12 + .5 * fwidth(hem), hem);
      c = mix(c, vec3(.012,.085,.16), 1. - smoothstep(.122,.18,hem));
      c = mix(c, lip, outer);
      alpha = 1.;
    }
    gl_FragColor = vec4(c * (1. - quiet), alpha);
  }`;

// The reflected fish uses the same spine and fin rays as its body. The
// steep outside wall compresses the image in the direction of the beach.
function wetSkin(u) {
  const material = new T.ShaderMaterial({
    uniforms: { ...u, border: { value: 0 } }, vertexShader: wholeVertex,
    side: T.DoubleSide, depthWrite: false, depthTest: false, transparent: true,
    fragmentShader: `
      uniform float time, scarlet, taut;
      uniform vec3 dye;
      varying vec2 st;
      void main() {
        float x = gl_FragCoord.x, t = time * 3.;
        float row = gl_FragCoord.y * .65 + x * .031 + 1.77 * sin(.088 * x + t)
          + .81 * sin(.174 * x - t) - .56 * cos(.33 * x + t);
        float glint = .5 + .5 * sin(row + sin(.23 * row + 9. * time) * 4.);
        float clear = smoothstep(.0,.11,abs(st.x - .5));
        vec3 deep = vec3(.0,.03,.095);
        vec3 edge = mix(vec3(.24,.83,.97),dye,scarlet);
        vec3 c = mix(deep,edge,glint * (.26 + .67 * clear));
        gl_FragColor = vec4(c,(.087 + .28 * glint + .11 * taut) * (1. - .23 * st.y));
      }`,
  });
  material.forceSinglePass = true;
  const copy = new T.Mesh(whole(), material);
  copy.frustumCulled = false;
  return copy;
}

function model(red, i) {
  const body = new T.Group(), hide = hides();
  const uniforms = { night, scarlet: { value: +red }, dye: { value: coats[i] }, before: { value: coats[i] }, early: { value: +red }, grown: { value: 9 } }, flesh = { value: +red };
  for (const name of ["open", "bend", "taut", "time", "lift", "beat", "level", "rush", "edge", "outline", "loaded", "under", "quiet"]) uniforms[name] = { value: 0 };
  body.add(new T.Mesh(hide, new T.ShaderMaterial({
    uniforms: { ...uniforms, scarlet: flesh, border: { value: 0 } }, vertexShader: bodyVertex, fragmentShader: bodyPaint,
  })));
  body.add(new T.Mesh(hide, new T.ShaderMaterial({
    side: T.BackSide, uniforms: { ...uniforms, border: uniforms.outline }, vertexShader: bodyVertex,
    fragmentShader: `
      uniform float edge;
      void main() {
        gl_FragColor = edge > .5 ? vec4(1.) : vec4(.01,.066,.126,1.);
      }`,
  })));
  const membrane = new T.ShaderMaterial({
    uniforms, vertexShader: finVertex, fragmentShader: finPaint,
    transparent: true, depthWrite: false, side: T.DoubleSide,
  });
  membrane.forceSinglePass = true;
  const fins = new T.Mesh(wings(), membrane);
  fins.frustumCulled = false;
  body.add(fins);
  const mirror = new T.Group();
  mirror.matrixAutoUpdate = false;
  mirror.add(wetSkin(uniforms));
  return { body, mirror, uniforms, flesh };
}

// The best race of the day swims along as light in the shape of a fish. It
// has no ink and no gold, so nobody takes it for the one they steer.
function pale(faint) {
  const body = new T.Group(), uniforms = { faint };
  for (const name of ["open", "bend", "taut", "time", "lift", "beat", "level", "rush", "edge", "outline", "loaded", "under", "quiet", "border"]) uniforms[name] = { value: 0 };
  const light = (geometry, vertexShader, ribs) => {
    const material = new T.ShaderMaterial({ uniforms, vertexShader, transparent: true, depthWrite: false, side: ribs ? T.DoubleSide : T.FrontSide,
      fragmentShader: `
        uniform float faint;
        varying vec2 st;
        void main() {
          float rib = abs(fract(st.x * 9. + .5) - .5);
          float line = ${ribs ? "1. - smoothstep(.05,.2,rib)" : ".55"};
          gl_FragColor = vec4(.74,.95,1.,faint * (.34 + .4 * line));
        }` });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  };
  body.add(light(hides(), bodyVertex, false), light(wings(), finVertex, true));
  return { body, mirror: new T.Group(), uniforms: { ...uniforms, scarlet: {}, dye: {}, before: {}, early: {}, grown: {} }, flesh: {} };
}

function heading(f) {
  const v = f.wet ? launch(f) : f;
  const run = f.wet ? clamp((Math.abs(f.coast) - 9) / 31, 0, 1) : 0;
  const x = mix(v.vx, f.coast * Math.cos(f.a), run);
  const y = mix(v.vy, -f.coast * Math.sin(f.a), run);
  return -Math.atan2(x, -y);
}

// Without a finger White looks at the gold with his fins folded. Once in a
// while of waiting he lifts his nose and looks at the player.
const GLANCE = { from: 170, ticks: 130 };
// From tip to tip of wide open wings.
const WINGS = 13.4, CLOSE = 21, LEVEL = new T.Quaternion();

// faint: how bright, for the pale one.
export function flier(i, faint = null) {
  const red = i !== 0;
  const { body, mirror, uniforms: u, flesh } = faint ? pale(faint) : model(red, i);
  const root = new T.Group(), frame = new T.Group();
  const nose = new T.Vector3(), centre = new T.Vector3(), place = new T.Vector3();
  root.add(frame); frame.add(body);
  let bearing, spread, lean, tension, size, fold, hit, crowd, calm, glance, under = 0, here = false;
  return { root, mirror, body, get size() { return size; },
    // How far this fish stands back while the gold of others is counted.
    hush(k) { u.quiet.value = k; },
    // Another dye on the fins, and a little of it on the body.
    // gift: they are new, and wait for hero() to grow them.
    wear(dye, fin, share, gift = false) {
      if (gift) { u.before.value = u.dye.value; u.early.value = u.scarlet.value; }
      u.grown.value = gift ? 0 : 9;
      u.dye.value = dye; u.scarlet.value = fin; flesh.value = share;
    },
    reset(f, level = 1, count = 2, more = 1) {
      crowd = count > 2;
      size = more * (!red ? 1 : crowd ? .635 : .84);
      root.visible = here = !!f; mirror.visible = !!f?.wet;
      if (!f) return;
      u.level.value = level;
      bearing = heading(f); spread = .56; lean = tension = fold = calm = glance = under = 0;
      hit = null;
    },
    tick(f, tick, players, rested = 0, gold = null, folded = false) {
      if (!f) return;
      if (f.sweep?.tick === tick) hit = f.sweep;
      // Reef the fins before a close pass at the food. Two fish can
      // cross in midair without having to fold their wings.
      let gap = 14;
      for (const other of players) {
        if (f !== other && (f.wet || other.wet)) gap = Math.min(gap, Math.hypot(f.x-other.x, f.y-other.y));
      }
      // Who lies still for a while after a landing folds them as well.
      const close = folded ? 1 : clamp((14-gap)/9, 0, 1);
      fold += (close - fold) * (close > fold ? .28 : .13);
      const below = red ? 0 : clamp((12 - Math.min(...players.filter(q => q && q !== f).map(q => Math.hypot(f.x-q.x, f.y-q.y)), 14)) / 3, 0, 1);
      under += (below - under) * .3;
      const waits = rested > 24;
      calm += (waits - calm) * (waits ? .04 : .3);
      glance = Math.sin(Math.PI * clamp((rested - GLANCE.from) / GLANCE.ticks, 0, 1));
      const d = (waits ? -Math.atan2(gold.x - f.x, f.y - gold.y) : heading(f)) - bearing;
      const turn = Math.atan2(Math.sin(d), Math.cos(d));
      bearing += waits ? clamp(turn * .07, -.05, .05) : clamp(turn * .29, -.35, .35);
      const flying = !f.wet && tick - f.since > 12;
      const bank = f.hand?.spread ?? 0;
      // What can catch with a fin must be visible. A cupped landing
      // fans the wings out. They keep that reach all the way across.
      const cup = f.hand?.draw;
      const wet = cup == null ? .72 + .37 * bank : .59 + .24 * bank + .35 * cup;
      const wing = f.span == null ? .98 : .64 + .44 * f.span;
      const open = !f.launches ? 1 : f.wet ? wet : wing + .16 * bank;
      const free = flying ? (f.span == null ? .68 : .4 + .64 * f.span) : .33 - .19 * calm;
      spread += ((f.hand ? open : free) - spread) * .18;
      const tilt = f.hand ? f.hand.dx * Math.cos(bearing) - f.hand.dy * Math.sin(bearing) : 0;
      lean += (clamp(tilt - turn * .77, -1, 1) - lean) * .16;
      tension += ((f.wet ? (launch(f).speed - K.low) / (K.high - K.low) : 0) - tension) * .15;
    },
    draw(f, tick, time, camera, aspect, target, splash, pulse = 0) {
      if (!f) return;
      const lit = !!target;
      u.edge.value = lit ? (target.take ? 2 : 1) : 0;
      u.loaded.value = crowd && f.hand ? (f.wet ? (f.curl || 0) * waterLeft(f, tick) : finLoad(f)) : 0;
      u.outline.value = lit ? .59 + .20 * pulse : (crowd && !red ? .24 : .126) + .2 * under;
      u.under.value = under;
      const age = (tick - f.since) * STEP;
      const slap = f.wet ? 0 : Math.exp(-age * 7);
      const rush = f.kick / 36 * (f.wet ? 1 : Math.exp(-age * 3.75));
      // A short bank continues through the recovery. A real leap
      // still takes over immediately, even on the frame of the hit.
      const struck = splash?.who === i && tick - splash.tick < 37;
      const over = struck ? (tick - splash.tick + 3) / 40 :
        hit && f.wet ? clamp((tick - hit.tick) * STEP / .325, 0, 1) : 0;
      const roll = over ? Math.sin(Math.PI * Math.pow(over, .67)) * (struck ? splash.side : hit.side) : 0;
      const tuck = lit ? 0 : fold * (crowd ? (red ? .15 + .17 * night.value : .04) : (red ? .09 : .20));
      const scale = size * (1 + tension * .10 + slap * .1 + .06 * rush) * (lit ? 1.18 + .09 * pulse : 1 - tuck);
      // The wide-angle lens keeps both shores on a tall screen. Undo
      // its horizontal squeeze locally so a fish can flare both fins.
      const lift = Math.abs(roll);
      root.position.set(f.x * (1 - .05 * lift), -f.y * (1 - .05 * lift),
        (red ? -.88 - .13 * i : .78) + 2.3 * lift);
      root.quaternion.copy(camera.quaternion);
      centre.set(f.x, -f.y, 0).project(camera);
      const edge = clamp((Math.abs(centre.x) - .61) / .25, 0, 1);
      root.scale.set(scale * camera.aspect / aspect, scale, scale).multiplyScalar(1 - .16 * edge);
      frame.quaternion.copy(camera.quaternion).invert();
      // The fins are their natural width now. Aim the nose along the
      // flight as seen on glass, so Red's windup gives away its line.
      nose.set(f.x - Math.sin(bearing), -f.y + Math.cos(bearing), 0).project(camera);
      const facing = Math.atan2((centre.x - nose.x) * aspect, nose.y - centre.y);
      body.rotation.set(.14 + .43 * slap - tension * .22 + .36 * lift + .62 * glance, lean * .49 + roll * .93 + .3 * glance * Math.sin(glance * 5),
        facing - roll * .46, "ZXY");
      const breathe = !tick ? red ? -.18 : .23 * (1 + Math.sin(time * 6.7)) : 0;
      mirror.visible = f.wet;
      if (f.wet) {
        const x = Math.sin(f.a), y = -Math.cos(f.a);
        const edge = Math.hypot(f.x,f.y) + K.depth + 2.38 - .53 * f.pressure;
        const k = 1.62 + .06 * Math.sin(time * 5);
        body.updateWorldMatrix(true, false);
        mirror.matrix.set(
          1 - k*x*x, -k*x*y, 0, k*x*edge,
          -k*x*y, 1 - k*y*y, 0, k*y*edge,
          0,0,1,0, 0,0,0,1
        ).multiply(body.matrixWorld);
        mirror.matrixWorldNeedsUpdate = true;
      }
      const open = lit ? Math.max(.91 + .18 * pulse, spread) : spread * (1 - (crowd && !red ? .23 : .48) * fold);
      u.open.value = open * (1 - (struck ? .59 * lift : 0)) + .038 * Math.sin(time * 3.1) + breathe;
      u.bend.value = lean; u.taut.value = tension; u.rush.value = Math.max(rush, .88 * lift);
      u.time.value = time + (red ? 1.4 : 0);
      u.beat.value = slap + (f.wet ? .3 + tension * .4 : .06);
      u.lift.value = f.wet ? .46 + tension : -1.96 * slap;
    },
    // Close to the glass, swimming on the spot. k: how far it has come from
    // its place in the race. x, y and wide are in points. grown: how far
    // new fins have run out, and past 2 they are simply worn.
    hero({ k, x, y, wide, grown = 9 }, time, camera, w, h) {
      if (!(k > 0)) { if (!here) root.visible = false; return; }
      const e = k * k * (3 - 2 * k), spring = grown < 2 ? Math.sin(Math.PI * clamp(grown / 1.5, 0, 1)) : 0;
      const roam = 1 - .8 * spring;
      root.visible = true; mirror.visible = false;
      nose.set(0, 0, -1).applyQuaternion(camera.quaternion);
      place.set(2 * (x + .055 * wide * roam * Math.sin(time * .8)) / w - 1, 1 - 2 * (y + .03 * wide * Math.sin(time * 1.6)) / h, .5).unproject(camera).sub(camera.position);
      place.multiplyScalar(CLOSE / place.dot(nose)).add(camera.position);
      if (!here) { root.position.copy(place); root.scale.setScalar(.001); body.rotation.set(0, 0, 0, "ZXY"); u.open.value = .5; }
      const scale = wide * (1 + .16 * spring) / WINGS * 2 * CLOSE * Math.tan(camera.fov * Math.PI / 360) / h;
      root.position.lerp(place, e);
      root.quaternion.copy(camera.quaternion);
      place.set(scale * camera.aspect * h / w, scale, scale);
      root.scale.lerp(place, e);
      frame.quaternion.copy(camera.quaternion).invert().slerp(LEVEL, e);
      const to = -.24 * roam * Math.cos(time * .8), turn = to - body.rotation.z;
      body.rotation.set(mix(body.rotation.x, .1 + .1 * Math.sin(time * 1.6), e), mix(body.rotation.y, .32 * roam * Math.sin(time * .8 + .6), e),
        body.rotation.z + Math.atan2(Math.sin(turn), Math.cos(turn)) * e, "ZXY");
      u.edge.value = u.loaded.value = u.rush.value = u.under.value = 0;
      u.outline.value = .126; u.time.value = time * .62; u.beat.value = .12; u.taut.value = .25;
      u.bend.value = mix(u.bend.value, .3 * Math.cos(time * .8), e);
      u.open.value = mix(u.open.value, .93 + .09 * Math.sin(time * 2.3) + .2 * spring, e);
      u.lift.value = mix(u.lift.value, .35 + .75 * Math.sin(time * 2.3), e);
      u.grown.value = grown;
    },
  };
}
