// The great sleeping mask herself, standing in the sea: white porcelain leaning back in the dark, forty metres high, a cap of carved gold scales, and round her head a crown of long leaves,
// gold before and dark lacquered wood behind. In her cheek a tall golden door: through it, blue moonlight and the small faces. What broke there once is mended with gold.
// She is one closed shell, front and back with a rim between, so she is whole from the side and from below; the door has thickness and a golden edge.
import {face, half} from "./night-masks-face.js"
import {HER} from "./night-her.js"
// The door stands where the world's own eye stands behind it: she swims through it, not through the cheek
export const GATE = [-3, 1.5, 9.3], MID = [GATE[0] + 5.5, GATE[1] + 8]
const H = 20, LEAN = .20, LEAVES = 21 // half her height, how far she leans back, how many leaves each row of the crown has
export const SHUT = [MID[0] - 21, MID[1] - 21, -8, MID[0] + 21, MID[1] + 30, 12], WIDE = SHUT
const surf = (gx, gy, back = 0) => { const y = MID[1] + gy * H; return [MID[0] + gx * H, y, 5.5 + face(gx, gy) * 8 - (y - GATE[1]) * LEAN - back] }
// the door is a tall leaf that follows the cheek: narrower towards its ends, its middle wandering a little as it rises. The same shape is cut in the shader, dot by dot, so its edge is smooth however coarse the shell is
const inDoor = (x, y) => { const v = (y - GATE[1]) / 5, u = (x - GATE[0]) / 3 - (.16 * v - .08 * v * v), w = u / (1 - .22 * v * v); return w * w + v * v < .6 }

export function* shellGeometry(THREE) {
  const pos = [], fc = [], kind = [], root = [], ix = []
  const put = (p, gx, gy, k, r = p) => { pos.push(...p); fc.push(gx, gy); kind.push(k); root.push(...r); return pos.length / 3 - 1 }
  // the crown behind her brow, from ear to ear: leaves with a ridge, in two rows. It comes first: with the nearest first, what is hidden costs nothing, and the rows lie apart
  const crown = function* (row) { const n = LEAVES - row
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n * 2 - 1, a = Math.PI / 2 - s * 1.86, gy = Math.sin(a) * .93, gx = Math.cos(a) * .93 * half(gy), base = surf(gx, gy, 1.5 + row * .9), high = Math.cos(s * 1.25), long = (row ? 9.8 : 6.6) * (.50 + .50 * high) + .5 * (i & 1), wide = (row ? 1.75 : 1.5) * (.72 + .28 * high)
      const dx = Math.cos(a) * .96, dy = Math.sin(a), l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, rows = []
      for (let j = 0; j <= 9; j++) { const t = j / 9, w = wide * Math.sin(Math.PI * Math.min(1, .16 + .84 * t)) ** .8 * (t === 1 ? 0 : 1), bend = .9 * t * t * (s < 0 ? -1 : 1) * Math.abs(s), ox = base[0] + ux * long * t + uy * bend, oy = base[1] + uy * long * t - ux * bend, oz = base[2] - long * t * .16 + 1.1 * t * t
        rows.push([-1, 0, 1].map(e => put([ox + uy * w * e, oy - ux * w * e, oz + (e ? 0 : .42 * w)], e, t, 3 + row, base))) }
      for (let j = 0; j < 9; j++) for (let e = 0; e < 2; e++) { const q = rows[j][e], r = rows[j][e + 1], t = rows[j + 1][e], z = rows[j + 1][e + 1]; ix.push(q, t, z, q, z, r) }
      if (i % 4 === 3) yield "shell" } }
  // front and back: rings round her middle, closer together towards the rim, so her outline is as smooth as the rings have parts
  for (const [back, k, rings, parts] of [[0, 0, 22, 144], [2.6, 1, 9, 80]]) {
    const at = [[put(surf(0, 0, back), 0, 0, k)]]
    for (let r = 1; r <= rings; r++) { at.push([]); const q = Math.sin(r / rings * Math.PI / 2) * .995
      for (let i = 0; i < parts; i++) { const a = i / parts * Math.PI * 2, gy = Math.sin(a) * q, gx = Math.cos(a) * q * half(gy); at[r].push(put(surf(gx, gy, back), gx, gy, k)) }
      if (r % 3 === 2) yield "shell" }
    const tri = (a, b, c) => { for (const i of [a, b, c]) if (!inDoor(pos[i * 3], pos[i * 3 + 1])) { if (back) ix.push(a, c, b); else ix.push(a, b, c); return } } /* the hole here is a little smaller; the shader cuts the true curve */
    for (let i = 0; i < parts; i++) tri(at[0][0], at[1][i], at[1][(i + 1) % parts])
    for (let r = 1; r < rings; r++) { for (let i = 0; i < parts; i++) { const j = (i + 1) % parts, a = at[r][i], b = at[r][j], c = at[r + 1][i], d = at[r + 1][j]; tri(a, c, d); tri(a, d, b) } if (r % 4 === 3) yield "shell" }
    yield "shell" }
  // a strip between two loops of points, each point [p, gx, gy]
  const strip = (loopA, loopB, k) => { const A = loopA.map(([p, gx, gy]) => put(p, gx, gy, k)), B = loopB.map(([p, gx, gy]) => put(p, gx, gy, k))
    for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; ix.push(A[i], B[i], B[j], A[i], B[j], A[j]) } }
  // her rim: round the egg, front to back
  const rim = [], rimB = []
  for (let i = 0; i < 144; i++) { const a = i / 144 * Math.PI * 2, gy = Math.sin(a) * .995, gx = Math.cos(a) * .995 * half(gy); rim.push([surf(gx, gy), gx, gy]); rimB.push([surf(gx, gy, 2.6), gx, gy]) }
  strip(rim, rimB, 2); yield "shell"
  // the door: the thickness of the porcelain, from her face to the inside, following the curve
  const loop = dz => Array.from({length: 128}, (_, i) => { const a = i / 128 * Math.PI * 2, v = Math.sin(a), x = GATE[0] + 3 * (Math.cos(a) * (1 - .22 * v * v) + .16 * v - .08 * v * v), y = GATE[1] + 5 * v, gx = (x - MID[0]) / H, gy = (y - MID[1]) / H, p = surf(gx, gy); p[2] += dz; return [p, gx, gy] })
  strip(loop(.02), loop(-2.55), 2); yield "shell"
  yield* crown(0); yield* crown(1)
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); yield "shell"; g.setAttribute("aFace", new THREE.Float32BufferAttribute(fc, 2)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute("aRoot", new THREE.Float32BufferAttribute(root, 3)); yield "shell"; g.setIndex(ix); return g
}

export const SHELL_VERT = /* glsl */`
attribute vec2 aFace; attribute float aKind; attribute vec3 aRoot;
uniform float uCrown;
varying vec2 vFace; varying vec3 vWorld; varying float vKind;
void main() { float far = abs(aRoot.x - ${MID[0].toFixed(2)}) / 16., grow = clamp(uCrown * 1.7 - far * .7, 0., 1.); // the leaves open from her brow to her ears
  vec3 p = mix(aRoot, position, grow * grow * (3. - 2. * grow)); vFace = aFace; vWorld = p; vKind = aKind; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`
export const SHELL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPicture; uniform float uTime, uMoon, uLamp, uWake, uShellA, uSeal; uniform vec3 uLampAt, uEye;
varying vec2 vFace; varying vec3 vWorld; varying float vKind;
${HER}
float lash(vec2 p, float w) { float e = (abs(p.x) - .315) / .205; w *= 1.1 - .6 * min(e * e, 1.); float y = .030 - .062 * (1. - e * e); return (1. - smoothstep(w * .4, w, abs(p.y - y))) * (1. - smoothstep(.75, 1.05, abs(e))); }
// a crack that runs out from the door, in the direction a, as far as far: it wanders, and ends in a hair
float crack(float r, float way, float a, float far, float fine) { float off = way - a - .16 * sin(r * 13. + a * 7.) - .07 * sin(r * 37. + a * 3.); return (1. - smoothstep(.35, 1., abs(off) * r / (max(.0085 * (1. - r / far), 0.) + fine))) * step(r, far); }
void main() {
  vec3 see = normalize(uEye - vWorld), moonDir = normalize(vec3(-.50, .60, .62)), c; vec3 gold = vec3(1.05, .66, .24);
  if (vKind > 2.5) { // a leaf of the crown: a ridge along its middle, carved veins, a bright edge
    vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))); n *= sign(n.z + 1e-5); float back = step(3.5, vKind), e = abs(vFace.x), t = vFace.y, fine = fwidth(t);
    float moon = max(dot(n, moonDir), 0.), vein = smoothstep(.2, .8, abs(fract((t - e * .16) * 9.) - .5) * 2.) * (1. - smoothstep(.04, .10, fine)), edge = smoothstep(.70, .86, e), shine = pow(max(dot(n, normalize(moonDir + see)), 0.), 9.);
    vec3 wood = mix(vec3(.10, .045, .16), vec3(.34, .10, .13), t), body = mix(gold, wood, back * (1. - edge));
    float wave = .5 + .5 * sin(uTime * .55 - vWorld.x * .16 - t * 2.); // a slow light goes over the leaves
    c = body * (.10 + moon * uMoon * (1.15 + .5 * vein) + .22 * wave * wave * t) * mix(.35, 1., smoothstep(0., .35, t)) + mix(gold, vec3(.5, .5, .7), back) * shine * uMoon * .7;
  } else {
  // the door's true curve, cut dot by dot, in metres from its middle
  vec2 dp = vFace * 20. + vec2(5.5, 8.); float dv = dp.y / 5., du = dp.x / 3. - (.16 * dv - .08 * dv * dv), df = du / (1. - .22 * dv * dv); df = df * df + dv * dv - 1.;
  if (vKind < 1.5 && df < 0.) discard;
  // after the great moment the porcelain flows out from the door over all the faces, with a seam of gold before it
  float r = length(dp) * .05, seam = uSeal - r * (1. + .035 * sin(vFace.x * 7. + vFace.y * 5.)); if (seam < 0.) discard;
  vec4 t = texture2D(uPicture, vFace * .5 + .5);
  vec3 n = normalize(vec3(-.8 * t.x, -.8 * t.y + .20, 1.)); if (vKind > .5 && vKind < 1.5) n = -n;
  float moon = max(dot(n, moonDir) * .85 + .15, 0.) * mix(.30, 1., t.z);
  if (vKind > 1.5) { // the thickness of the porcelain: gold at the break, warm within, as if somebody had a light in there
    float deep = clamp((9.6 - vWorld.z) / 2.8, 0., 1.);
    c = mix(vec3(.95, .62, .22), vec3(.42, .20, .08), deep) * (.42 + .8 * moon) + vec3(.10, .16, .34) * (1. - deep) * .3;
  } else if (vKind > .5) { // inside her: blue moonlight on the inner porcelain
    float dl = length(uLampAt - vWorld);
    c = vec3(.16, .24, .46) * (.25 + .75 * moon) * t.w + vec3(1., .47, .17) * uLamp * .55 / (1. + .55 * dl * dl);
  } else { // porcelain: white where the moon lies on her, cool in the shadow side
    float fine = fwidth(vFace.y), shine = pow(max(dot(n, normalize(moonDir + see)), 0.), 18.) * t.z, rim = 1. - abs(dot(n, see)); rim *= rim * rim;
    float glaze = .97 + .03 * sin(vFace.y * 2.7 + vFace.x * 1.9) + .02 * sin(vFace.x * 5.3 - vFace.y * 3.7);
    vec3 porc = mix(vec3(.30, .40, .64), vec3(.97, .96, .98), clamp(moon * 1.2, 0., 1.));
    c = porc * (moon * uMoon * 1.45 + .045) * t.w * glaze + vec3(1., .97, .92) * shine * uMoon * .55 + vec3(.34, .44, .70) * rim * .30;
    float ax = abs(vFace.x), lipY = (vFace.y + .47 - .75 * ax * ax) / .055, lx = (ax - .315) / .16, ly = (vFace.y - .02) / .07, rose = exp(-lipY * lipY) * (1. - smoothstep(.10, .20, ax)) * .55 + exp(-lx * lx - ly * ly) * .32; // a little rose in lips and lids
    c = mix(c, c * vec3(1.10, .70, .76) + vec3(.05, .008, .015), clamp(rose, 0., .7) * clamp(moon + .25, 0., 1.));
    // the cap: scales of gold leaf, each with its own light, and under it a band with a row of pearls. It comes down to a point over her nose
    float brow = vFace.y - .50 - .30 * ax * ax + .13 * exp(-ax * ax * 60.), cap = smoothstep(-fine, fine, brow);
    if (brow > -.02) { vec2 q = vec2(vFace.x, brow) * vec2(11., 13.); float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 f = vec2(fract(q.x) - .5, fract(q.y)); float one = fract(sin(dot(vec2(floor(q.x), row), vec2(12.9898, 78.233))) * 43758.5453);
      float far = length(f * vec2(1.25, .82)), keep = 1. - smoothstep(.05, .16, fine * 13.), ridge = mix(.62, smoothstep(.95, .30, far) * (.55 + .45 * smoothstep(0., .12, abs(f.x))), keep), band = 1. - smoothstep(.055, .055 + fine, brow);
      float pearl = 1. - smoothstep(.30, .46, length(vec2(fract(vFace.x * 17.) - .5, (brow - .028) * 17.)));
      vec3 leaf = mix(vec3(.55, .25, .12), gold, ridge) * (.06 + moon * uMoon * (1.15 + .45 * one * keep)) + gold * shine * uMoon * .9 * (.5 + ridge);
      leaf = mix(leaf, mix(gold * (.05 + moon * uMoon * .7), vec3(.95, .95, 1.) * (.08 + moon * uMoon * 1.7), pearl * (1. - smoothstep(.03, .09, fine * 4.))), band); c = mix(c, leaf, cap); }
    // what broke at the door is mended with gold
    float way = atan(dp.y, dp.x), cr = max(max(crack(r, way, 1.95, .62, fine), crack(r, way, -1.25, .40, fine)), max(crack(r, way, 2.72, .30, fine), crack(r, way, 1.20, .33, fine)));
    c = mix(c, gold * (.35 + moon), cr * .85 * (1. - cap)); c = mix(c, gold * (.40 + moon), 1. - smoothstep(.10, .10 + .25 * max(fine * 20., .15), df)); // and round the door lies a golden frame
    c *= 1. - .72 * lash(vFace, max(.013, fine * 1.2)) * (1. - .55 * uWake);
    // on the way back her eyes are a little open, and evening sky shines out of them
    vec2 q = vec2((ax - .315) / .185, (vFace.y - .038) / (.020 + .055 * uWake));
    c += mix(vec3(.85, .30, .22), vec3(1.15, .72, .34), clamp(vFace.y * 3. + .5, 0., 1.)) * exp(-dot(q, q)) * uWake * 1.5;
  }
  c += her(vWorld, n) * vec3(.75, .80, .95);
  c = mix(c, vec3(1.9, 1.05, .36), (1. - smoothstep(0., .045, seam)) * (1. - smoothstep(1.55, 1.9, uSeal)));
  }
  gl_FragColor = vec4(max(c, 0.) * uShellA, uShellA);
}`
