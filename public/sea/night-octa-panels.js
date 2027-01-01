// The body itself: eight faces of polished midnight glass, each face carrying three
// generations of triangular flaps folded flat over it, edge hinged on edge. The whole
// fold tree is worked out in the vertex shader: every vertex knows its root face, its
// generation and its hinge lines in the flat net, and is rotated innermost hinge first.
// Closed, the flaps lie on the faces and show only as hairlines. Open, the shell plates
// part, the flaps bloom outward generation by generation, and the rose heart shows.

const VERT = /* glsl */`
attribute vec3 aOrigin;
attribute vec3 aEU;
attribute vec3 aEV;
attribute vec4 aHinge1;
attribute vec4 aHinge2;
attribute vec4 aHinge3;
attribute vec3 aBary;
attribute vec4 aMeta;
uniform vec3 uFold;
uniform float uShell;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vBary;
varying vec4 vMeta;
vec2 shrink(vec2 p){
  vec2 c = vec2(.5, .28867513);
  return c + (p - c) * (1. - .16 * uShell);
}
vec3 rotLine(vec3 p, vec4 h, float ang){
  vec3 axis = vec3(h.zw, 0.);
  vec3 q = p - vec3(shrink(h.xy), 0.);
  float c = cos(ang), s = sin(ang);
  return vec3(shrink(h.xy), 0.) + q * c + cross(axis, q) * s + axis * dot(axis, q) * (1. - c);
}
vec3 rotVec(vec3 v, vec4 h, float ang){
  vec3 axis = vec3(h.zw, 0.);
  float c = cos(ang), s = sin(ang);
  return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1. - c);
}
void main(){
  vec3 p = vec3(shrink(position.xy), aMeta.w);
  vec3 n = vec3(0., 0., 1.);
  float gen = aMeta.x;
  if(gen > 2.5){ p = rotLine(p, aHinge3, uFold.z); n = rotVec(n, aHinge3, uFold.z); }
  if(gen > 1.5){ p = rotLine(p, aHinge2, uFold.y); n = rotVec(n, aHinge2, uFold.y); }
  if(gen > 0.5){ p = rotLine(p, aHinge1, uFold.x); n = rotVec(n, aHinge1, uFold.x); }
  vec3 rootN = normalize(cross(aEU, aEV));
  vec3 local = aOrigin + (aEU * p.x + aEV * p.y + rootN * p.z) * 1.41421356 + rootN * (uShell * .34);
  vec3 nLocal = normalize(aEU * n.x + aEV * n.y + rootN * n.z);
  vec4 world = modelMatrix * vec4(local, 1.);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * nLocal);
  vBary = aBary;
  vMeta = aMeta;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const FRAG = /* glsl */`
uniform float uHair;
uniform float uSnare;
uniform float uHaze;
uniform float uHeart;
uniform vec3 uCenter;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vBary;
varying vec4 vMeta;
void main(){
  float gen = vMeta.x;
  vec3 N = normalize(vNormal);
  if(!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(max(1. - max(dot(N, V), 0.),0.), 3.);
  vec3 R = reflect(-V, N);
  vec3 refl = sky(R);
  vec3 tint = gen < 0.5 ? vec3(.52, .64, 1.06)
    : gen < 1.5 ? vec3(.60, .57, 1.12)
    : gen < 2.5 ? vec3(.84, .50, 1.06) : vec3(1.06, .54, .94);
  tint *= .88 + .24 * vMeta.y;
  vec3 col = vec3(.003, .006, .016) + refl * tint * (.85 + 1.55 * fres);
  col += tint * vec3(.009, .013, .027) * (.5 + .5 * max(N.y, 0.)) * (1. + uLevel);
  // The last light, caught in the glass: one low source behind the body.
  vec3 L = normalize(vec3(-.18, .10, -1.));
  float spec = pow(max(dot(R, L), 0.), 90.);
  float sheen = pow(max(dot(R, L), 0.), 8.);
  col += vec3(1.15, .44, .24) * spec * (.55 + .85 * uOpen);
  col += vec3(.50, .20, .16) * sheen * .10 * (1. - .4 * uGather);
  // The heart warms the inner faces; the outer glass only takes a blush of it.
  float toHeart = max(dot(N, normalize(uCenter - vWorld)), 0.);
  float inner = gl_FrontFacing ? .16 : 1.;
  col += vec3(.85, .21, .29) * uOpen * uHeart * inner
    * (.045 + .30 * toHeart * toHeart) * (1.16 - .18 * gen);
  // Thin lit edges, smoothed by the pixel footprint, never a wire.
  float e = min(min(vBary.x, vBary.y), vBary.z);
  float ew = fwidth(e) * 1.5 + .0035;
  float edge = 1. - smoothstep(0., ew, e);
  vec3 edgeCol = mix(vec3(.42, .30, 1.05), vec3(1.15, .34, .44), gen / 3.);
  col += edgeCol * edge * (.09 + .70 * uHair + .85 * uOpen + .55 * uSnare)
    * (gen < 0.5 ? .65 : 1.);
  // Hairlines across the closed faces: the folded parts showing through the verse.
  vec3 fr = abs(fract(vBary * 4.) - .5);
  float hd = min(min(fr.x, fr.y), fr.z);
  float hw = fwidth(hd) * 1.5 + .01;
  float hair = smoothstep(.5 - hw, .5, hd) * (1. - step(.5, gen));
  col += vec3(.48, .40, .95) * hair * (.04 + .50 * uHair) * (1. - .55 * uOpen);
  float dist = length(cameraPosition - vWorld);
  col = mix(col, vec3(.098, .088, .128), (1. - exp(-dist * uHaze)) * .5);
  gl_FragColor = vec4(col, 1.);
}`

const HEART_VERT = /* glsl */`
varying vec3 vLocal;
varying vec3 vViewN;
varying vec3 vViewP;
void main(){
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vViewN = normalMatrix * normal;
  vViewP = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`

const HEART_FRAG = /* glsl */`
uniform float uOpen;
uniform float uHeart;
uniform float uLevel;
varying vec3 vLocal;
varying vec3 vViewN;
varying vec3 vViewP;
void main(){
  vec3 N = normalize(vViewN);
  vec3 V = normalize(-vViewP);
  float fres = pow(max(1. - max(dot(N, V), 0.),0.), 2.5);
  float up = clamp(normalize(vLocal).y * .5 + .5, 0., 1.);
  vec3 col = mix(vec3(.42, .05, .13), vec3(.95, .22, .26), up)
    * (.35 + .85 * uHeart) * (.55 + .75 * uOpen);
  col += vec3(1.7, .48, .46) * fres * uOpen * uHeart;
  col += vec3(1.2, .30, .22) * pow(max(dot(N, V), 0.), 6.) * uLevel * uOpen;
  gl_FragColor = vec4(col, 1.);
}`

const HALO_VERT = /* glsl */`
varying vec2 vP;
void main(){
  vP = position.xy;
  vec4 mv = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.);
  mv.xy += position.xy * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}`

const HALO_FRAG = /* glsl */`
uniform float uOpen;
uniform float uHeart;
varying vec2 vP;
void main(){
  float r = length(vP) / .95;
  float glow = exp(-r * r * 3.2) * uOpen * uHeart;
  gl_FragColor = vec4(vec3(.80, .20, .28) * glow * .38, 1.);
}`

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

export function createOcta({THREE, u, sky, detail, random}) {
  const pos = [], bary = [], meta = [], origin = [], eus = [], evs = []
  const hinges = [[], [], []]
  const BASE = [0, .70, .74, .78], HEIGHT = [0, .34, .26, .19]

  function panel(face, tri, gen, chain) {
    const tint = random()
    const offset = gen === 0 ? 0 : -(.0035 + gen * .0022 + tint * .0015)
    const n = gen === 0 ? (detail > .85 ? 9 : 7) : (detail > .85 ? 5 : 4)
    const point = (i, j) => {
      const a = i / n, b = j / n
      return [tri[0][0] + (tri[1][0] - tri[0][0]) * a + (tri[2][0] - tri[0][0]) * b,
        tri[0][1] + (tri[1][1] - tri[0][1]) * a + (tri[2][1] - tri[0][1]) * b,
        1 - a - b, a, b]
    }
    const push = p => {
      pos.push(p[0], p[1], 0); bary.push(p[2], p[3], p[4])
      meta.push(gen, tint, 0, offset)
      origin.push(face.a[0], face.a[1], face.a[2])
      eus.push(face.eu[0], face.eu[1], face.eu[2])
      evs.push(face.ev[0], face.ev[1], face.ev[2])
      for (let k = 0; k < 3; k++) {
        const h = chain[k] || [0, 0, 1, 0]
        hinges[k].push(h[0], h[1], h[2], h[3])
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      push(point(i, j)); push(point(i + 1, j)); push(point(i, j + 1))
      if (j < n - i - 1) { push(point(i + 1, j)); push(point(i + 1, j + 1)); push(point(i, j + 1)) }
    }
    if (gen >= 3) return
    const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3
    const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3
    const edges = gen === 0 ? [[0, 1], [1, 2], [2, 0]] : [[1, 2], [2, 0]]
    for (const [ia, ib] of edges) {
      const a = tri[ia], b = tri[ib]
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2
      const ex = b[0] - a[0], ey = b[1] - a[1]
      const len = Math.hypot(ex, ey) || 1
      let ox = -ey / len, oy = ex / len
      if (ox * (mx - cx) + oy * (my - cy) < 0) { ox = -ox; oy = -oy }
      const f = BASE[gen + 1] / 2
      const baseA = [mx - ex * f, my - ey * f], baseB = [mx + ex * f, my + ey * f]
      const hgt = HEIGHT[gen + 1] * Math.pow(len, .55)
      const apex = [mx + ox * hgt, my + oy * hgt]
      // Axis chosen so a positive fold lifts the flap out of the face, then back over it.
      const hinge = [mx, my, oy, -ox]
      panel(face, [baseA, baseB, apex], gen + 1, chain.concat([hinge]))
    }
  }

  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    let A = [sx, 0, 0], B = [0, sy, 0], C = [0, 0, sz]
    if (sx * sy * sz < 0) { const t = B; B = C; C = t }
    const eu = norm3(sub(B, A))
    const toC = sub(C, A), along = dot3(toC, eu)
    const ev = norm3([toC[0] - eu[0] * along, toC[1] - eu[1] * along, toC[2] - eu[2] * along])
    panel({a: A, eu, ev}, [[0, 0], [1, 0], [.5, .8660254]], 0, [])
  }

  const group = new THREE.Group(), resources = []
  const geo = new THREE.BufferGeometry()
  const attr = (name, arr, size) => geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), size))
  attr("position", pos, 3); attr("aBary", bary, 3); attr("aMeta", meta, 4)
  attr("aOrigin", origin, 3); attr("aEU", eus, 3); attr("aEV", evs, 3)
  attr("aHinge1", hinges[0], 4); attr("aHinge2", hinges[1], 4); attr("aHinge3", hinges[2], 4)
  const mat = new THREE.ShaderMaterial({uniforms: u, vertexShader: VERT,
    fragmentShader: sky + FRAG, side: THREE.DoubleSide, toneMapped: false})
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false; mesh.renderOrder = 2
  group.add(mesh); resources.push(geo, mat)

  const heartGeo = new THREE.OctahedronGeometry(.46, 2)
  const heartMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: HEART_VERT,
    fragmentShader: HEART_FRAG, toneMapped: false})
  const heart = new THREE.Mesh(heartGeo, heartMat)
  heart.frustumCulled = false; heart.renderOrder = 1
  group.add(heart); resources.push(heartGeo, heartMat)

  const haloGeo = new THREE.PlaneGeometry(1.9, 1.9)
  const haloMat = new THREE.ShaderMaterial({uniforms: u, vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false})
  const halo = new THREE.Mesh(haloGeo, haloMat)
  halo.frustumCulled = false; halo.renderOrder = 4
  group.add(halo); resources.push(haloGeo, haloMat)

  return {group, heart, dispose() { for (const r of resources) r.dispose() }}
}
