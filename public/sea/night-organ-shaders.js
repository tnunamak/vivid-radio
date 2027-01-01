// Shaders for night-organ. One shared pipe transform so pipe, mouth sheet and
// breath column can never disagree about where a pipe stands or whether it speaks.
// aPipe = x, z, radius, height.  aInfo = kind (0 pewter, 1 copper, 2 wood), phase,
// rank (0 small at the sides, 1 greatest in the middle), seed.
// aMisc = quiet flag (the two or three far pipes that speak in the hush), base y, tint, row.
export const PIPE = `
attribute vec4 aPipe; attribute vec4 aInfo; attribute vec4 aMisc;
uniform float uAfter, uGather, uClock, uLow;
float waveOf() { float delay = (1. - aInfo.z) * .58; return smoothstep(delay, delay + .24, uAfter); }
float speakOf() {
  float quiet = aMisc.x * (1. - smoothstep(0., .18, uAfter));
  return clamp(quiet + waveOf(), 0., 1.) * (1. - uGather * .78);
}
float riseOf() {
  float top = aMisc.y + aPipe.w;
  float arch = 64. - pow(clamp(aPipe.x / 135., -1., 1.), 2.) * 40.;
  return waveOf() * (max(0., arch - top) * .88 + 5.);
}
vec3 pipeCentre(float y01) {
  float lean = -sign(aPipe.x) * uGather * 1.4 * y01 * y01;
  float sway = sin(uClock * .45 + aInfo.y) * .10 * y01 * (.4 + uLow);
  return vec3(aPipe.x + lean + sway, aMisc.y + riseOf() + y01 * aPipe.w, aPipe.z);
}`
export const pipeVert = PIPE + `
varying vec3 vN; varying vec3 vW; varying vec4 vInfo; varying vec3 vLocal;
void main() {
  float y01 = position.y + .5;
  vec3 c = pipeCentre(y01);
  vec3 p = c + vec3(position.x * aPipe.z, 0., position.z * aPipe.z);
  if (aInfo.x > 1.5) p = c + vec3(position.x * aPipe.z * 1.7, 0., position.z * aPipe.z * 1.15);
  vN = normal; vW = p; vInfo = aInfo;
  vLocal = vec3(y01, aPipe.w, speakOf());
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const pipeFrag = `
precision highp float;
varying vec3 vN; varying vec3 vW; varying vec4 vInfo; varying vec3 vLocal;
uniform float uAfter, uClock, uLow, uKick, uGather;
uniform vec3 uLamp;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  float kind = vInfo.x, seed = vInfo.w, speak = vLocal.z;
  float ang = atan(N.x, N.z);
  vec3 base = kind < .5 ? vec3(.34, .37, .43) : kind < 1.5 ? vec3(.42, .20, .11) : vec3(.15, .085, .045);
  float patina = vnoise(vec2(ang * 3. + seed * 40., vLocal.x * vLocal.y * .055));
  base *= .72 + .55 * patina;
  if (kind > 1.5) base *= .75 + .5 * vnoise(vec2(vW.x * 6. + seed * 30., vW.y * .12));
  vec3 L = normalize(vec3(-.25, .75, -.55));
  float dif = max(dot(N, L), 0.);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.), kind > 1.5 ? 14. : 90.);
  float fres = pow(1. - abs(dot(N, V)), 3.);
  vec3 R = reflect(-V, N);
  float stripes = smoothstep(.15, .95, .5 + .5 * sin(R.x * 11. + seed * 47. + R.y * 3.));
  float darkBand = smoothstep(.75, .05, .5 + .5 * sin(R.x * 7. - seed * 31.));
  vec3 col = base * (.10 + .85 * dif);
  col += base * stripes * .55 * (kind > 1.5 ? .25 : 1.);
  col *= 1. - darkBand * .38 * (kind > 1.5 ? .3 : 1.);
  col += vec3(1., .82, .58) * spec * (kind > 1.5 ? .12 : .85);
  col += mix(vec3(.45, .5, .75), vec3(1., .68, .38), uAfter) * fres * .30;
  vec3 toLamp = uLamp - vW;
  float lampD = length(toLamp);
  float lamp = max(dot(N, toLamp / max(lampD, .001)), 0.) * 260. / (60. + lampD * lampD);
  col += vec3(1., .62, .30) * lamp * .55;
  // The mouth: a dark slot with a lit lip above it, facing us, high on the pipe.
  float mouthY = .80;
  float front = kind > 1.5 ? smoothstep(.86, .98, N.z) : smoothstep(.45, .88, N.z);
  float slot = front * smoothstep(.028, .012, abs(vLocal.x - mouthY + .018));
  float lip = front * smoothstep(.014, .004, abs(vLocal.x - mouthY - .016));
  col = mix(col, vec3(.008, .006, .010), slot * .92);
  col += vec3(1., .74, .42) * lip * (.25 + speak * 1.5);
  col += vec3(1., .70, .36) * slot * speak * (.35 + .3 * uLow + .5 * uKick);
  // Open top: dark inside, a warm rim when the pipe speaks.
  if (N.y > .5) col = mix(vec3(.012, .010, .016), vec3(1., .66, .32) * 1.4, speak * .55);
  if (N.y < -.5) col *= .3;
  // Calm and dark low down, behind her; pale air far away.
  col *= mix(.22, 1., smoothstep(-30., 8., vW.y));
  vec3 fogCol = mix(vec3(.055, .045, .085), vec3(.16, .10, .13), uAfter);
  col = mix(col, fogCol, 1. - exp(-dist * .0042));
  gl_FragColor = vec4(col, 1.);
}`
export const breathVert = PIPE + `
varying vec2 vUv; varying vec3 vData;
void main() {
  vUv = uv;
  vec3 top = pipeCentre(1.);
  float speak = speakOf();
  float h = mix(26., 96., aInfo.z) * (0.35 + 0.65 * speak);
  vec3 toCam = cameraPosition - top; toCam.y = 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), normalize(toCam + vec3(.001, 0., 0.))));
  float sway = sin(uClock * .35 + aInfo.y + uv.y * 2.6) * (1.5 + uv.y * 7.);
  vec3 p = top + right * (position.x * (aPipe.z * 1.5 + uv.y * uv.y * 17.))
         + vec3(sway * uv.y, uv.y * h, cos(uClock * .28 + aInfo.y) * uv.y * 4.);
  vData = vec3(speak, aInfo.w, aInfo.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const breathFrag = `
precision highp float;
varying vec2 vUv; varying vec3 vData;
uniform float uAfter, uClock, uLow;
void main() {
  float speak = vData.x;
  float edge = smoothstep(0., .38, vUv.x) * smoothstep(1., .62, vUv.x);
  float rise = smoothstep(0., .10, vUv.y) * pow(1. - vUv.y, 1.35);
  float streak = .65 + .35 * sin(vUv.x * 23. + vData.y * 80. - uClock * 1.7 + sin(vUv.y * 9. - uClock * 2.3) * 1.6);
  float a = edge * rise * streak * speak * mix(.30, .10, uAfter);
  vec3 col = mix(vec3(1.35, .82, .40), vec3(.62, .42, .95), smoothstep(.35, 1., vUv.y) * (.35 + .65 * uAfter));
  col *= .8 + .45 * uLow;
  gl_FragColor = vec4(col * a, a);
}`
export const sheetVert = PIPE + `
varying vec2 vUv; varying float vSpeak;
void main() {
  vUv = uv; vSpeak = speakOf();
  vec3 mouth = pipeCentre(.80);
  vec3 toCam = cameraPosition - mouth; toCam.y = 0.;
  vec3 right = normalize(cross(vec3(0., 1., 0.), normalize(toCam + vec3(.001, 0., 0.))));
  float tremble = 1. + sin(uClock * 22. + aInfo.y * 9.) * .10 * (.4 + uLow);
  vec3 p = mouth + vec3(0., -aPipe.w * .018, aPipe.z * 1.05)
         + right * position.x * aPipe.z * 1.35 * tremble
         + vec3(0., position.y * aPipe.w * .030 * tremble, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const sheetFrag = `
precision highp float;
varying vec2 vUv; varying float vSpeak;
uniform float uLow, uKick;
void main() {
  float edge = smoothstep(0., .30, vUv.x) * smoothstep(1., .70, vUv.x)
             * smoothstep(0., .25, vUv.y) * smoothstep(1., .75, vUv.y);
  float a = edge * vSpeak * (.16 + .30 * uLow + .35 * uKick);
  gl_FragColor = vec4(vec3(1.5, .92, .48) * a, a);
}`
export const skyVert = `
varying vec3 vDir;
void main() { vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }`
export const skyFrag = `
precision highp float;
varying vec3 vDir;
uniform float uAfter, uClock, uGather;
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, -1., 1.);
  vec3 col = mix(vec3(.010, .008, .022), vec3(.075, .060, .115), smoothstep(-.55, .25, up));
  col = mix(col, vec3(.30, .24, .30), smoothstep(.18, .75, up) * .55);
  float glow = pow(max(dot(d, normalize(vec3(0., .42, -1.))), 0.), 5.);
  col += vec3(.85, .58, .34) * glow * (.22 + .55 * uAfter);
  // Slow rolling vaults of gold and violet high above, once the organ speaks.
  float vault = sin(d.x * 6. + uClock * .10 + sin(d.z * 4. - uClock * .07) * 2.2 + up * 9.);
  float band = smoothstep(.25, .95, .5 + .5 * vault) * smoothstep(.12, .55, up);
  col += mix(vec3(.55, .34, .10), vec3(.30, .18, .55), .5 + .5 * sin(d.x * 3. - uClock * .06)) * band * uAfter * .55;
  col *= 1. - uGather * .18;
  gl_FragColor = vec4(col, 1.);
}`
export const solidVert = `
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
void main() {
  vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
export const solidFrag = `
precision highp float;
varying vec3 vN; varying vec3 vW; varying vec2 vUv;
uniform vec3 uColor; uniform vec3 uLamp; uniform float uAfter, uPlank;
void main() {
  vec3 N = normalize(vN);
  float dif = max(dot(N, normalize(vec3(-.25, .75, -.55))), 0.);
  vec3 col = uColor * (.16 + .9 * dif);
  if (uPlank > .5) col *= .72 + .28 * smoothstep(.0, .12, abs(fract(vUv.x * 46.) - .5));
  vec3 toLamp = uLamp - vW; float lampD = length(toLamp);
  col += vec3(1., .62, .30) * max(dot(N, toLamp / max(lampD, .001)), 0.) * 200. / (50. + lampD * lampD) * .5;
  col *= mix(.25, 1., smoothstep(-30., 8., vW.y));
  float dist = length(cameraPosition - vW);
  col = mix(col, mix(vec3(.055, .045, .085), vec3(.16, .10, .13), uAfter), 1. - exp(-dist * .0042));
  gl_FragColor = vec4(col, 1.);
}`
export const glowVert = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const glowFrag = `
precision highp float;
varying vec2 vUv;
uniform float uKick;
void main() {
  float d = length(vUv - .5) * 2.;
  float a = pow(max(1. - d, 0.), 2.6) * (.55 + .25 * uKick);
  gl_FragColor = vec4(vec3(1.6, .95, .45) * a, a);
}`
export const ringVert = `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const ringFrag = `
precision highp float;
varying vec2 vP;
uniform float uRingA;
void main() {
  float r = length(vP);
  float a = smoothstep(.86, .985, r) * smoothstep(1., .99, r) * uRingA;
  gl_FragColor = vec4(vec3(1.1, .78, .48) * a, a);
}`
export const dustVert = `
attribute float aSeed;
varying float vA;
uniform float uClock, uAfter, uPixel;
void main() {
  vec3 p = position;
  float lift = uAfter * (6. + aSeed * 14.);
  p.y += mod(uClock * (1.2 + aSeed * 2.4) * (.25 + uAfter) + aSeed * 90., 95.) - 12. + lift * .2;
  p.x += sin(uClock * .3 + aSeed * 40.) * 2.2;
  vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = clamp(uPixel * (90. / max(-mv.z, 1.)), 1., 5.);
  vA = (.10 + .55 * uAfter) * smoothstep(-24., 4., p.y);
  gl_Position = projectionMatrix * mv;
}`
export const dustFrag = `
precision highp float;
varying float vA;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = pow(max(1. - d, 0.), 2.) * vA * .35;
  gl_FragColor = vec4(vec3(1.25, .88, .52) * a, a);
}`
