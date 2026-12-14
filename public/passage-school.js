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
attribute vec4 aHome; // theta, radius, zoff, group (0 near, 1 far)
attribute vec4 aSeed; // a, b, c, slot (slot = position along the gathered arc, 1 = lead)
varying vec3 vUvp;
varying vec4 vSd;
varying vec3 vN;
varying vec3 vView;
varying float vS;
const float PI = 3.14159265;
const float TAU = 6.2831853;
const float R_MAX = 5.1;
// gather / scatter state shared by position and its finite difference
float gE; float sB; vec4 H; vec4 S; float dirS; float zc;
vec3 swim(float t){
  float g = H.w;
  float s = S.w;
  float w = (0.045 + 0.05 * S.x) * dirS;
  float thR = H.x + 0.6 * sin(t * w) + sB * 0.9 * dirS;
  float r0 = H.y + 0.22 * sin(t * 0.31 + S.z * TAU);
  float rR = mix(r0, min(R_MAX, 4.7 + 0.45 * S.y), sB);
  float zR = zc + H.z + 0.9 * sin(t * 0.17 + S.x * TAU) + sB * dirS * 0.8;
  // Gathered form: one folded pennant per school. Slot s runs along the arc, the
  // lead end (s = 1) is narrow and high, the trailing end fans out in depth and radius.
  float c = mix(-2.05, 0.95, g);
  float span = mix(1.9, 1.5, g);
  float rA = mix(4.75, 4.35, g) - 0.3 * s + (S.z - 0.5) * 0.35 * (1.0 - s)
           + 0.12 * sin(t * 0.5 - s * 4.0);
  float thT = c + (s - 0.5) * span + 0.06 * sin(t * 0.45 - s * 5.0);
  float fold = sin(s * PI) * mix(0.9, -0.7, g);
  float zT = zc + (S.y - 0.5) * mix(2.4, 0.3, s) + fold
           + (s - 0.5) * (s - 0.5) * mix(1.6, -1.2, g)
           + 0.25 * sin(t * 0.6 - s * 4.0);
  float d = mod(c - H.x + PI, TAU) - PI;
  float e = gE * gE * (3.0 - 2.0 * gE);
  float th = mix(thR, H.x + d + thT - c, e);
  float r = mix(rR, rA, e);
  return vec3(r * cos(th), r * sin(th), mix(zR, zT, e));
}
void main(){
  H = aHome; S = aSeed;
  dirS = (S.x > 0.5) ? 1.0 : -1.0;
  zc = (H.w > 0.5) ? -12.0 : 12.0;
  float zRest = zc + H.z;
  // sequential sweep: each animal samples the band a little ahead/behind in z by slot
  float depth = zRest + (S.w - 0.5) * 2.4;
  sB = clamp(passageBand(depth), 0.0, 1.0);
  gE = clamp(uPassage.w, 0.0, 1.0) * (1.0 - smoothstep(-3.0, 1.8, depth - uPassage.x));
  float eE = gE * gE * (3.0 - 2.0 * gE);
  vec3 p = swim(uTime);
  vec3 vel = (swim(uTime + 0.1) - p) * 10.0;
  vec3 rad = normalize(vec3(p.xy, 0.0001));
  vec3 tang = vec3(-rad.y, rad.x, 0.0);
  vec3 fwd = normalize(mix(vel + tang * dirS * 0.18, tang + vel * 0.3, eE));
  vec3 up0 = vec3(-rad.xy, 0.0);
  vec3 rt = normalize(cross(up0, fwd));
  vec3 up = cross(fwd, rt);
  // the bank sweeps coherently along the arc: a travelling roll shared by the whole school
  float sweep = sin(S.w * 4.7 - uTime * 0.8) * 0.4 * eE * (0.4 + sB);
  float roll = mix(dirS, 1.0, eE) * (0.4 + 0.85 * sB) + sweep + 0.12 * sin(uTime * 0.7 + S.y * TAU) * (1.0 - eE);
  float cr = cos(roll), sr = sin(roll);
  vec3 R2 = rt * cr + up * sr;
  vec3 U2 = up * cr - rt * sr;
  float u = position.x, v = position.y, part = position.z;
  // a few large leads at the head of each arc, followers taper and stretch behind them
  float lead = smoothstep(0.92, 1.0, S.w);
  float sc = 0.5 + 0.3 * S.y + 0.12 * S.z;
  sc *= (1.0 + 1.1 * lead * eE) * mix(1.0, 0.6, eE * (1.0 - S.w));
  float W = sc * 0.62, L = sc * 0.55 * (1.0 + 0.6 * eE * (1.0 - S.w));
  float au = abs(u);
  float amp = 0.42 + 0.35 * sB + 0.25 * gE + 0.15 * uBass;
  float fr = 1.5 + 0.7 * S.y;
  float ph = uTime * fr + 1.8 * sB + S.x * TAU - au * 1.6;
  float stroke = sin(ph) + 0.3 * sin(2.0 * ph + 0.8);
  vec3 q;
  if (part < 0.5) {
    float ch = mix(0.14, 1.0, 1.0 - pow(au, 1.3));
    q = vec3(u * W,
             stroke * au * 0.45 * W * amp + au * 0.12 * W,
             v * ch * L * 0.5 - au * au * 0.35 * L);
  } else if (part < 1.5) {
    q = vec3(u * 0.05 * sc, 0.03 * sc, L * 0.5 + 0.03 + v * 0.06 * sc);
  } else {
    q = vec3(sin(uTime * 2.0 + v * 5.0 + S.x * TAU) * 0.08 * sc * v * (1.0 + sB) + u * 0.006 * sc * (1.0 - v * 0.5),
             0.0, -L * 0.5 - v * L * 1.6);
  }
  vec3 wp = p + R2 * q.x + U2 * q.y + fwd * q.z;
  vUvp = vec3(u, v, part);
  vSd = vec4(S.x, S.y, au, lead * eE);
  vN = U2;
  vView = uCam - wp;
  vS = sB;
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
    col = ink + opal * ea * lum * (1.0 + 1.1 * vS + 0.4 * vSd.w);
    col += wake * vS * ea * ea * 0.9;
    a = mix(0.96, 0.8, ea * 0.5);
  } else if (part < 1.5) {
    col = vec3(1.0, 0.94, 0.90) * (0.8 + 0.2 * lum) + wake * vS * 0.3;
    a = 1.0;
  } else {
    col = opal * lum * (0.9 + 0.8 * vS);
    a = 0.6 * (1.0 - v);
  }
  gl_FragColor = vec4(col, a * uPresence);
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
      home[i * 4 + 2] = (rnd() - 0.5) * 7.0;       // z spread around school centre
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
