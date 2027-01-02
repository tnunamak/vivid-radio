// The great sleeping face herself, standing in the sea: white porcelain leaning back in the dark, forty metres high, fine old cracks mended with gold,
// moonlight along her brow, nose and lips. In her cheek a tall door where one curved piece has slid aside: through it, blue moonlight and the small faces.
// She is one closed shell, front and back with a rim between, so she is whole from the side and from below; the door has thickness and a golden edge.
import {face, half} from "./night-masks-face.js"
import {HER} from "./night-her.js"
export const GATE = [-5.5, 5, 9.3], SHUT = [-16, -8, -6, 16, 34, 12], WIDE = [-15.5, -8, -8, 15.5, 34, 12]
const CY = 13, H = 20, LEAN = .20 // her middle, half her height, how far she leans back
const surf = (gx, gy, back = 0) => { const y = CY + gy * H; return [gx * H, y, 5.5 + face(gx, gy) * 8 - (y - 5) * LEAN - back] }
// the door is a tall leaf that follows the cheek: narrower towards its ends, its middle wandering a little as it rises. The same shape is cut in the shader, dot by dot, so its edge is smooth however coarse the shell's grid is
const doorF = (x, y) => { const v = (y - GATE[1]) / 5, u = (x - GATE[0]) / 3 - (.16 * v - .08 * v * v); return (u / (1 - .22 * v * v)) ** 2 + v * v - 1 }
const inDoor = (x, y, grow = 0) => doorF(x, y) < grow * .28
const inEgg = (gx, gy) => Math.hypot(gx / half(gy), gy) < .995

export function* shellGeometry(THREE) {
  const pos = [], fc = [], kind = [], ix = [], NX = 84, NY = 108
  const put = (p, gx, gy, k) => { pos.push(...p); fc.push(gx, gy); kind.push(k); return pos.length / 3 - 1 }
  // front and back, one grid each; the door is left out of both
  for (const [back, k] of [[0, 0], [2.6, 1]]) {
    const at = []
    for (let j = 0; j <= NY; j++) { const gy = -1.02 + 2.04 * j / NY; at.push([])
      for (let i = 0; i <= NX; i++) { const gx = -.86 + 1.72 * i / NX; at[j].push(inEgg(gx, gy) ? put(surf(gx, gy, back), gx, gy, k) : -1) }
      if (j % 4 === 3) yield "shell" }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = at[j][i], b = at[j][i + 1], c = at[j + 1][i], d = at[j + 1][i + 1]; if (a < 0 || b < 0 || c < 0 || d < 0) continue
      const x = (pos[a * 3] + pos[d * 3]) / 2, y = (pos[a * 3 + 1] + pos[d * 3 + 1]) / 2; if (inDoor(x, y, -1.2)) continue /* the grid leaves a smaller hole; the shader cuts the true curve */
      if (back) ix.push(a, d, c, a, b, d); else ix.push(a, c, d, a, d, b) }
    yield "shell" }
  // a strip between two loops of points, each point [p, gx, gy]
  const strip = (loopA, loopB, kA, kB) => { const A = loopA.map(([p, gx, gy]) => put(p, gx, gy, kA)), B = loopB.map(([p, gx, gy]) => put(p, gx, gy, kB))
    for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; ix.push(A[i], B[i], B[j], A[i], B[j], A[j]) } }
  // her rim: round the egg, front to back
  const rim = [], rimB = []
  for (let i = 0; i < 160; i++) { const a = i / 160 * Math.PI * 2, gy = Math.sin(a) * .995, gx = Math.cos(a) * .995 * half(gy); rim.push([surf(gx, gy), gx, gy]); rimB.push([surf(gx, gy, 2.6), gx, gy]) }
  strip(rim, rimB, 2, 2); yield "shell"
  // the door: a lip that lies over the shell, then the thickness of the porcelain, golden at its edge
  const doorLoop = () => { const pts = []
    for (let i = 0; i < 128; i++) { const a = i / 128 * Math.PI * 2, v = Math.sin(a)
      pts.push([GATE[0] + 3 * (Math.cos(a) * (1 - .22 * v * v) + .16 * v - .08 * v * v), GATE[1] + 5 * v]) } return pts }
  const onShell = (x, y, dz) => { const gx = x / H, gy = (y - CY) / H, p = surf(gx, gy); p[2] += dz; return [p, gx, gy] }
  // no frame laid over the cheek: only the thickness of the porcelain, from her face to the inside, following the curve
  strip(doorLoop().map(([x, y]) => onShell(x, y, .02)), doorLoop().map(([x, y]) => onShell(x, y, -2.55)), 2, 2); yield "shell"
  // the curved piece that slid aside, hanging over her cheek to the left of the door, its edge golden
  const PX = 22, PY = 34, piece = []
  for (let j = 0; j <= PY; j++) { piece.push([]); for (let i = 0; i <= PX; i++) { const x = GATE[0] - 3 + 6 * i / PX, y = GATE[1] - 5 + 10 * j / PY
    piece[j].push(inDoor(x, y, .9) ? put((() => { const [p, gx, gy] = onShell(x, y, 1.0 + .45 * (x - GATE[0]) / 3); const dx = x - GATE[0], dy = y - GATE[1]; p[0] += dx * -.002 - dy * .07 - 6.0; p[1] += dx * .07 - .8; return p })(), x / H, (y - CY) / H, 3) : -1) /* leaning beside the door, turned a little, its near edge towards her */ } }
  for (let j = 0; j < PY; j++) for (let i = 0; i < PX; i++) { const a = piece[j][i], b = piece[j][i + 1], c = piece[j + 1][i], d = piece[j + 1][i + 1]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; ix.push(a, c, d, a, d, b) }
  yield "shell"
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aFace", new THREE.Float32BufferAttribute(fc, 2)); g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(ix); return g
}

export const SHELL_VERT = /* glsl */`
attribute vec2 aFace; attribute float aKind;
uniform float uSlide;
varying vec2 vFace; varying vec3 vWorld; varying float vKind;
void main() { vec3 p = position; if (aKind > 2.5) p += vec3(-.9, -.35, .25) * uSlide;
  vFace = aFace; vWorld = p; vKind = aKind; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`
export const SHELL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uPicture; uniform float uTime, uMoon, uLamp, uWake, uShellA; uniform vec3 uLampAt, uEye;
varying vec2 vFace; varying vec3 vWorld; varying float vKind;
${HER}
float lash(vec2 p, float w) { float e = (abs(p.x) - .315) / .205; w *= 1.1 - .6 * min(e * e, 1.); float y = .030 - .062 * (1. - e * e); return (1. - smoothstep(w * .4, w, abs(p.y - y))) * (1. - smoothstep(.75, 1.05, abs(e))); }
float crack(vec2 p, float x0, float bend, float lo, float hi) { float x = x0 + bend * sin(p.y * 4.6 + x0 * 31.); return (1. - smoothstep(.0025, .007, abs(p.x - x))) * smoothstep(lo, lo + .12, p.y) * (1. - smoothstep(hi - .12, hi, p.y)); }
void main() {
  // the door's true curve, cut dot by dot: the shell's grid is coarse, this edge is not. The piece that slid aside is trimmed by the same curve
  vec2 dp = vec2(vFace.x * 20., 13. + vFace.y * 20.); float dv = (dp.y - 5.) / 5., du = (dp.x + 5.5) / 3. - (.16 * dv - .08 * dv * dv), df = du / (1. - .22 * dv * dv); df = df * df + dv * dv - 1.;
  if (vKind < 1.5 && df < 0.) discard; if (vKind > 2.5 && df > 0.) discard;
  vec4 t = texture2D(uPicture, vFace * .5 + .5);
  vec3 n = normalize(vec3(-.8 * t.x, -.8 * t.y + .20, 1.)); if (vKind > .5 && vKind < 1.5) n = -n;
  vec3 see = normalize(uEye - vWorld), moonDir = normalize(vec3(-.50, .60, .62));
  float moon = max(dot(n, moonDir) * .85 + .15, 0.) * mix(.30, 1., t.z);
  float shine = pow(max(dot(n, normalize(moonDir + see)), 0.), 18.) * t.z; // one soft long highlight, not a hard spot
  float rim = pow(1. - abs(dot(n, see)), 3.);
  vec3 c;
  if (vKind > 1.5 && vKind < 2.5) { // the thickness of the porcelain: a fine line of gold at the break, white, then warm within
    float deep = clamp((9.6 - vWorld.z) / 2.8, 0., 1.);
    vec3 door = mix(mix(vec3(1.05, .68, .24), vec3(.96, .93, .90), smoothstep(.015, .10, deep)), vec3(.52, .32, .19), smoothstep(.22, .85, deep));
    c = mix(vec3(.95, .62, .22), vec3(.30, .20, .10), deep) * (0.35 + .9 * moon) + vec3(.10, .16, .34) * (1. - deep) * .6;
    c = mix(c, door * (0.30 + .95 * moon) + vec3(.08, .13, .30) * (1. - deep) * .5, 1. - smoothstep(.02, .25, abs(df)));
  } else if (vKind > .5 && vKind < 1.5) { // inside her: blue moonlight on the inner porcelain
    float dl = length(uLampAt - vWorld);
    c = vec3(.16, .24, .46) * (.25 + .75 * moon) * t.w + vec3(1., .47, .17) * uLamp * .55 / (1. + .55 * dl * dl);
  } else { // her face in the moonlight, glaze bands following her, cracks mended with gold
    // porcelain: white where the moon lies on her, cool in the shadow side, a soft change over the whole form and no even stripes
    float glaze = .97 + .03 * sin(vFace.y * 2.7 + vFace.x * 1.9) + .02 * sin(vFace.x * 5.3 - vFace.y * 3.7);
    float grain = fract(sin(dot(floor(vFace * 220.), vec2(12.9898, 78.233))) * 43758.5453) - .5;
    vec3 porc = mix(vec3(.30, .40, .64), vec3(.97, .96, .98), clamp(moon * 1.2, 0., 1.));
    c = porc * (moon * uMoon * 1.45 + .045) * t.w * glaze * (1. + grain * .035 * (1. - smoothstep(.004, .012, fwidth(vFace.y)))) + vec3(1., .97, .92) * shine * uMoon * .55 + vec3(.34, .44, .70) * rim * .30;
    float lipY = -.47 + .75 * vFace.x * vFace.x, rose = exp(-pow((vFace.y - lipY) / .055, 2.)) * (1. - smoothstep(.10, .20, abs(vFace.x))) * .55
      + exp(-pow((abs(vFace.x) - .315) / .16, 2.) - pow((vFace.y - .02) / .07, 2.)) * .32; // a little rose in lips and lids
    c = mix(c, c * vec3(1.10, .70, .76) + vec3(.05, .008, .015), clamp(rose, 0., .7) * clamp(moon + .25, 0., 1.));
    c = mix(c, vec3(1.05, .68, .24) * (.35 + moon), (1. - smoothstep(0., .035, abs(df))) * .65); // the fine gold line along the break, and round the piece
    float cr = max(max(crack(vFace, .17, .045, -.62, .72), crack(vFace, -.52, .035, -.35, .55)), max(crack(vFace, .48, -.04, -.75, .15), crack(vFace, -.13, .03, .25, .92)));
    c = mix(c, vec3(1.05, .66, .20) * (.35 + moon), cr * .85);
    float line = lash(vFace, max(.013, fwidth(vFace.y) * 1.2));
    c *= 1. - .72 * line * (1. - .55 * uWake);
    // on the way back her eyes are a little open, and evening sky shines out of them
    vec2 q = vec2((abs(vFace.x) - .315) / .185, (vFace.y - .038) / (.020 + .055 * uWake));
    float eye = exp(-dot(q, q)) * uWake;
    c += mix(vec3(.85, .30, .22), vec3(1.15, .72, .34), clamp(vFace.y * 3. + .5, 0., 1.)) * eye * 1.5;
    float dl = length(uLampAt - vWorld);
    c += vec3(1., .47, .17) * uLamp * .8 / (1. + 2.2 * dl * dl) * max(dot(n, normalize(uLampAt - vWorld)) * .5 + .5, 0.);
  }
  c += her(vWorld, n) * vec3(.75, .80, .95);
  gl_FragColor = vec4(max(c, 0.) * uShellA, uShellA);
}`
