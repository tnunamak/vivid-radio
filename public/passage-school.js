/* Passage school: two fixed schools of tiny folded-ribbon manta-like swimmers
 * circling the rim of the palace hollow at z ~ +12 (near) and z ~ -12 (far).
 * One InstancedBufferGeometry, one ShaderMaterial, one draw, no textures, no
 * per-frame CPU. The parent owns and updates the uniforms.
 *
 *   window.makePassageSchool(THREE, parent, uniforms, bandGLSL, seed)
 *     -> { mesh, dispose() }
 *
 * uniforms: uPassage vec4(frontZ, halfWidth, power, gather), uTime, uBass,
 *           uAir, uEnergy, uPresence (floats), uCam (local-space vec3).
 * bandGLSL: defines float passageBand(float z); inserted after uPassage.
 * Tier control: mesh.geometry.instanceCount (48 or 128; both split evenly
 * between the near and far school at every prefix, instances alternate).
 */
(function () {
  'use strict';

  var MAX_INSTANCES = 128;

  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Base animal: (u, v, part). part 0 wing grid, 1 pearl head, 2 tail strip.
  function buildBase() {
    var pos = [], idx = [];
    var NU = 9, NV = 4, i, j, base;
    for (j = 0; j < NV; j++) {
      for (i = 0; i < NU; i++) {
        pos.push(-1 + 2 * i / (NU - 1), -1 + 2 * j / (NV - 1), 0);
      }
    }
    for (j = 0; j < NV - 1; j++) {
      for (i = 0; i < NU - 1; i++) {
        var a = j * NU + i, b = a + 1, c = a + NU, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    base = pos.length / 3;
    pos.push(-1, 0, 1, 0, -1, 1, 1, 0, 1, 0, 1, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base = pos.length / 3;
    var NT = 6;
    for (j = 0; j <= NT; j++) {
      pos.push(-1, j / NT, 2, 1, j / NT, 2);
    }
    for (j = 0; j < NT; j++) {
      var p = base + j * 2;
      idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
    return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
  }

  var VERT = `
uniform vec4 uPassage;
uniform float uTime;
uniform float uBass;
uniform float uAir;
uniform float uEnergy;
uniform vec3 uCam;
@BAND@
attribute vec4 aHome; // theta, radius, hero flag (instances 0 and 1), group (0 near, 1 far)
attribute vec4 aSeed; // a, b, c, slot (slot = position along the gathered arc, 1 = lead)
varying vec3 vUvp;
varying vec4 vSd;
varying vec3 vN;
varying vec3 vView;
varying float vS;
varying vec2 vHero; // hero flag, follower presence
varying vec2 vTrail; // relay glow, relay order 0..1
const float TAU = 6.2831853;
// The two arcs open from opposite ends. The first follows the light
// down the bore so the eye can follow the handoff through the city.
// The two leaders are cued by the reply front: age 0 at front 18, 10 units a second.
// The near one turns at the musical return, the far one repeats about 2.4 s later.
vec3 heroPath(float front, float t, out float band, out float folded){
  float farEnd = aHome.w;
  float tau = max((18.0 - front) * 0.1 - 2.4 * farEnd, 0.0);
  float e = smoothstep(0.0, 1.0, clamp(tau / 2.4, 0.0, 1.0));
  float theta = mix(-1.5708, 1.9, farEnd) + 2.0 * e;
  float radius = mix(4.1, 4.3, farEnd) + 0.55 * sin(3.1416 * e) + 0.05 * sin(t * 0.9) * (1.0 - e);
  float z = mix(12.4, -12.4, farEnd) - 9.0 * e + 0.07 * sin(t * 0.7) * (1.0 - e);
  folded = 0.0;
  band = passageBand(z);
  return vec3(radius * cos(theta), radius * sin(theta), z);
}
vec3 swim(float t, float front, out float band, out float folded){
  if (aHome.z > 0.5) return heroPath(front, t, band, folded);
  float farEnd = aHome.w, slot = aSeed.w, lane = aSeed.z - 0.5;
  float signArc = mix(1.0, -1.0, farEnd);
  float z = 12.0 * signArc + (slot - 0.5) * 4.2 + lane * 0.65;
  float past = z - front;
  float bank = smoothstep(-3.5, 4.0, past);
  float sail = smoothstep(-1.0, 19.0, past);
  folded = uPassage.w * (1.0 - bank);
  band = passageBand(z);
  float center = mix(-1.32, 2.52, farEnd);
  float width = mix(2.55, 2.0, folded) + 0.6 * bank;
  // The near school dives below the far one after its initial bank.
  // Keep the answering arc clear when both occupy the same sightline.
  float theta = center + signArc * ((slot - 0.5) * width + bank * 1.45)
                       + mix(-2.35, -1.3, farEnd) * sail;
  theta += 0.13 * sin(t * 0.8 - slot * 5.0) + (1.0 - folded) * lane * 0.35;
  float radius = 3.77 + 0.33 * cos(slot * TAU + 1.5 * t) + lane * (1.0 - 0.6 * folded);
  float travel = mix(-15.0, 7.0, farEnd) * sail;
  return vec3(radius * cos(theta), radius * sin(theta), z + travel + 0.3 * sin(t + aHome.x));
}
void main(){
  vec4 S = aSeed;
  float sB, gE, unusedBand, unusedFold;
  vec3 p = swim(uTime, uPassage.x, sB, gE);
  vec3 vel = (swim(uTime + 0.04, uPassage.x - 0.4, unusedBand, unusedFold) - p) * 25.0;
  vec3 rad = normalize(vec3(p.xy, 0.0));
  vec3 tang = vec3(-rad.y, rad.x, 0.0) * mix(1.0,-1.0,aHome.w);
  vec3 fwd = normalize(vel + tang * 1.2);
  float hero = step(0.5, aHome.z);
  float tau = (18.0 - uPassage.x) * 0.1 - 2.4 * aHome.w;
  float turn = smoothstep(0.0, 0.9, tau);
  float open = smoothstep(0.0, 0.5, tau) * (1.0 - 0.35 * smoothstep(1.8, 3.0, tau));
  // anticipation: the leader gathers just before age 0, then banks hard
  float pre = smoothstep(-1.0, -0.05, tau) * (1.0 - smoothstep(0.0, 0.25, tau));
  if (hero > 0.5) {
    // held broadside and three-quarter to the rider (never edge on), then one turn into the current
    vec3 held = normalize(vec3(0.0, 0.0, 0.5) + tang * 0.9);
    fwd = normalize(mix(held, normalize(vel + vec3(0.0, 0.0, -0.02)), turn));
    open = max(open, 0.75 + 0.25 * pre);
  }
  float wake = mix(smoothstep(0.2, 1.0, tau), 1.0, hero);
  vec3 rt = normalize(cross(-rad, fwd));
  vec3 up = cross(fwd, rt);
  float roll = 0.55 + 1.2 * sB + 0.22 * sin(S.w * 4.7 - uTime * 0.8);
  float bump = smoothstep(0.0, 0.3, tau) * (1.0 - smoothstep(0.3, 1.4, tau));
  float rollH = mix(1.05 + 0.3 * pre, 0.5, smoothstep(0.0, 2.4, tau)) - 1.8 * bump;
  roll = mix(roll, rollH, hero);
  float cr = cos(roll), sr = sin(roll);
  vec3 R2 = rt * cr + up * sr;
  vec3 U2 = up * cr - rt * sr;
  float u = position.x, v = position.y, part = position.z;
  // a few large leads at the head of each arc, followers taper and stretch behind them
  float lead = max(smoothstep(0.92, 1.0, S.w) * 0.5, hero);
  float sc = (0.58 + 0.3 * S.y) * mix(1.0, 1.55, aHome.w);
  sc *= (1.0 + 0.42 * lead) * mix(0.75, 1.0, S.w);
  sc *= mix(0.7, 3.0 / (1.0 + 0.42), hero);
  float W = sc * 0.62, L = sc * 0.55 * (1.0 + 0.6 * gE * (1.0 - S.w));
  float au = abs(u);
  float amp = mix(0.42 + 0.35 * sB + 0.25 * gE + 0.15 * uBass, mix(0.1, 0.55, open) + 0.1 * sB, hero);
  W *= mix(1.0, mix(0.75, 1.5, open), hero);
  float fr = 1.5 + 0.7 * S.y;
  float ph = uTime * fr + 1.8 * sB + S.x * TAU - au * 1.6;
  float stroke = sin(ph) + 0.3 * sin(2.0 * ph + 0.8);
  vec3 q;
  if (part < 0.5) {
    float ch = mix(0.14, 1.0, 1.0 - pow(au, 1.3));
    float side = hero * (u > 0.0 ? 1.0 : -1.0);
    q = vec3(u * W * (1.0 + 0.4 * side),
             stroke * au * 0.45 * W * amp + au * 0.12 * W + hero * au * au * 0.5 * W * open,
             v * ch * L * 0.5 - au * au * 0.35 * L - hero * step(0.0, u) * au * 0.45 * L);
  } else if (part < 1.5) {
    float hb = 1.0 + 3.0 * hero;
    q = vec3(u * 0.05 * sc * hb, 0.03 * sc, L * 0.5 + 0.03 + v * 0.06 * sc * hb);
  } else {
    float ht = 1.0 + 2.4 * hero;
    float wid = mix(0.006 * (1.0 - v * 0.5), 0.045 * (1.0 - v), hero);
    q = vec3(sin(uTime * mix(2.0, 1.5, hero) + v * mix(5.0, 4.0, hero) + S.x * TAU) * 0.08 * sc * v * (1.0 + sB + hero * (0.6 + 1.2 * open)) + u * wid * sc,
             0.0, -L * 0.5 - v * L * 1.6 * ht);
  }
  vec3 wp = p + R2 * q.x + U2 * q.y + fwd * q.z;
  vUvp = vec3(u, v, part);
  vSd = vec4(S.x, S.y, au, lead);
  vN = U2;
  vView = uCam - wp;
  vS = sB;
  // a coloured pulse runs near leader -> near followers -> far followers -> far leader (2.4 s)
  float ageA = (18.0 - uPassage.x) * 0.1;
  float tp = hero > 0.5 ? 2.4 * aHome.w + 0.1 * (1.0 - aHome.w)
                        : mix(0.2 + 1.0 * (1.0 - S.w), 1.3 + 0.9 * S.w, aHome.w);
  float rel = (ageA - tp) / 0.32;
  float g = exp(-rel * rel) * step(-0.5, ageA) * step(ageA, 3.5);
  vTrail = vec2(g, tp / 2.4);
  vHero = vec2(hero, max(mix(0.12, 1.0, wake), g));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
}`;

  var FRAG = `
precision highp float;
uniform float uPresence;
uniform float uBass;
uniform float uAir;
uniform float uEnergy;
varying vec3 vUvp;
varying vec4 vSd;
varying vec3 vN;
varying vec3 vView;
varying float vS;
varying vec2 vHero;
varying vec2 vTrail;
void main(){
  float u = vUvp.x, v = vUvp.y, part = vUvp.z;
  vec3 n = normalize(vN);
  vec3 vw = normalize(vView);
  float fres = pow(1.0 - abs(dot(n, vw)), 2.0);
  float shimmer = 0.5 + 0.5 * sin(vSd.x * 20.0 + u * 3.0 + vSd.y * 6.0);
  vec3 cyan = mix(vec3(0.34, 0.92, 0.95), vec3(0.72, 0.68, 1.0), shimmer * 0.5);
  // wake edge: rose to pearl, so it separates from amber windows; cyan at rest
  vec3 wake = mix(vec3(1.0, 0.46, 0.70), vec3(1.0, 0.95, 0.97), clamp(0.35 + 0.65 * vS + 0.4 * vSd.w, 0.0, 1.0));
  vec3 opal = mix(cyan, wake, smoothstep(0.05, 0.6, vS));
  float lum = 0.55 + 0.3 * uAir + 0.2 * uEnergy;
  vec3 col; float a;
  if (part < 0.5) {
    float edge = max(smoothstep(0.5, 1.0, vSd.z), pow(abs(v), 3.0));
    float ea = clamp(max(edge, fres * 0.7), 0.0, 1.0);
    // near-black body keeps the silhouette dark against amber; the rim carries the colour
    vec3 ink = vec3(0.006, 0.014, 0.030) + vec3(0.01, 0.03, 0.04) * (1.0 - vSd.z) * (1.0 - vS);
    col = ink + opal * (0.16 + 0.84 * ea) * lum * (1.0 + 1.1 * vS + 0.4 * vSd.w);
    col += wake * vS * ea * ea * 0.9;
    a = mix(0.96, 0.8, ea * 0.5);
    if (vHero.x > 0.5) {
      // luminous solid body, brightest down the spine, rim carried by the wake
      float body = 1.0 - smoothstep(0.0, 0.45, vSd.z);
      vec3 skin = mix(vec3(0.30, 0.78, 0.98), vec3(1.0, 0.86, 0.96), 0.3 + 0.5 * body);
      col = skin * lum * (0.5 + 0.9 * body) + opal * ea * lum * 0.7 + wake * vS * ea * 0.6;
      a = 0.97;
    }
  } else if (part < 1.5) {
    col = vec3(1.0, 0.94, 0.90) * (0.8 + 0.2 * lum) + wake * vS * 0.3;
    a = 1.0;
  } else {
    col = opal * lum * (0.9 + 0.8 * vS);
    a = 0.6 * (1.0 - v);
    if (vHero.x > 0.5) { col *= 1.25; a = 0.85 * (1.0 - 0.7 * v); }
  }
  // relay light: rose to gold to cyan along the hand-off
  vec3 tint = mix(vec3(1.0, 0.42, 0.68), mix(vec3(1.0, 0.82, 0.36), vec3(0.4, 0.95, 1.0), smoothstep(0.5, 1.0, vTrail.y)), smoothstep(0.0, 0.5, vTrail.y));
  col += tint * vTrail.x * (part < 1.5 ? 1.3 : 2.0);
  a = max(a, 0.85 * vTrail.x);
  gl_FragColor = vec4(col, a * vHero.y * uPresence);
}`;

  window.makePassageSchool = function (THREE, parent, uniforms, bandGLSL, seed) {
    var rnd = mulberry32((seed | 0) ^ 0x5CA1AB1E);
    var base = buildBase();
    var geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base.pos, 3));
    geo.setIndex(new THREE.BufferAttribute(base.idx, 1));

    var home = new Float32Array(MAX_INSTANCES * 4);
    var sd = new Float32Array(MAX_INSTANCES * 4);
    var golden = 0.6180339887;
    var off = [rnd(), rnd()];
    for (var i = 0; i < MAX_INSTANCES; i++) {
      var g = i & 1;           // alternate near/far so every prefix splits evenly
      var k = i >> 1;
      var slot = (off[g] + k * golden) % 1;
      var a = rnd(), b = rnd(), c = rnd();
      home[i * 4] = rnd() * Math.PI * 2;           // ring angle
      home[i * 4 + 1] = 3.3 + 1.7 * rnd();         // rest radius, clear of r < 1.8
      home[i * 4 + 2] = i < 2 ? 1 : 0;             // hero flag: one leader per school (consumes the same draw)
      rnd();
      home[i * 4 + 3] = g;
      sd[i * 4] = a; sd[i * 4 + 1] = b; sd[i * 4 + 2] = c; sd[i * 4 + 3] = slot;
    }
    geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 4));
    geo.instanceCount = MAX_INSTANCES;

    var mat = new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT.replace('@BAND@', bandGLSL),
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    var mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.name = 'passageSchool';
    parent.add(mesh);

    return {
      mesh: mesh,
      dispose: function () {
        if (mesh.parent) mesh.parent.remove(mesh);
        geo.dispose();
        mat.dispose();
      }
    };
  };
})();
