// Shaders for night-answer.js: the stones, the sphere skin, the earth and the mist.
export const VERT = /* glsl */`
attribute vec3 aPos; attribute vec3 aUp; attribute vec3 aSide;
attribute vec2 aScale; attribute vec2 aSeed;   // half-width,height / seed,kind (0 plain, 1 sphere, 2 the far one)
attribute vec4 aShape;                          // taper, aspect, lobe phase, wave angle from the far stone
varying vec3 vW; varying vec3 vN; varying vec2 vSeed; varying float vY;
varying float vDist; varying float vGlow; varying float vWave; varying float vPassed; varying float vElev;
uniform float uT, uLean, uNear, uKick, uDark, uAnswer, uWave, uBreathe, uAfter;
uniform vec3 uHeart;
void main(){
  float seed = aSeed.x, kind = aSeed.y;
  vec3 up = normalize(aUp);
  vec3 side = normalize(aSide - up * dot(aSide, up));
  vec3 fwd = cross(side, up);
  float yn = clamp(position.y, 0.0, 1.0);
  float ang = atan(position.z, position.x + 0.0001);
  // each stone its own heavy shape: broad foot, its own taper, slow lobes, never a lathe drop
  float prof = mix(1.12, 0.64, pow(yn, aShape.x));
  prof *= 1.0 + 0.075 * sin(ang * 3.0 + aShape.z) + 0.045 * sin(ang * 5.0 - aShape.z * 1.7 + yn * 2.2);
  vec3 local = side * (position.x * prof * aScale.x)
             + fwd * (position.z * prof * aScale.x * aShape.y)
             + up * (position.y * aScale.y);
  vec3 base = aPos + local;
  float bend = yn * yn * (3.0 - 2.0 * yn);
  // a slow, heavy sway, each stone on its own long period; the world quickens, they do not
  base += side * sin(uT * (0.08 + seed * 0.06) + seed * 39.0) * 0.006 * bend * aScale.y;
  // the ring: a clear bright front at the wave angle, everything behind it passed
  float wd = aShape.w - uWave;
  float front = exp(-wd * wd * 85.0);
  float passed = 1.0 - smoothstep(-0.10, 0.10, wd);
  // stones lean as the ring passes them, and keep a slight inward lean behind it
  vec3 inward = kind > 0.5 ? up : normalize(vec3(-aPos.x, 0.0, -20.0 - aPos.z) + vec3(0.0, 0.0, 0.001));
  base += inward * bend * aScale.y * (0.055 * front + 0.045 * passed * uAfter);
  // the near plain stones lean toward her, letting go behind her; dark in the breath
  vec2 toHeart = uHeart.xz - aPos.xz;
  float dHeart = length(toHeart);
  float nearK = exp(-dHeart * dHeart / 60.0) * step(kind, 0.5);
  vec2 leanDir = dHeart > 0.01 ? toHeart / dHeart : vec2(0.0);
  base.xz += leanDir * bend * aScale.y * 0.13 * nearK * uLean;
  vW = base;
  vN = normalize(side * normal.x + up * normal.y + fwd * normal.z);
  vY = yn; vSeed = aSeed; vWave = front * (0.85 + 0.5 * seed); vPassed = passed;
  vElev = kind > 0.5 && kind < 1.5 ? clamp(aPos.y / 172.0, 0.0, 1.0) : 0.0;
  vDist = length(base - cameraPosition);
  // the light shut inside, gathered per stone; the fragment lets it out only up high
  float ember = (kind > 0.5 ? 0.03 : 0.05) + 0.07 * seed;
  float nearGlow = nearK * uNear * (0.5 + 1.1 * uKick * exp(-dHeart * dHeart / 24.0));
  float answerGlow = step(1.5, kind) * uAnswer * (1.9 + 0.7 * uKick);
  vGlow = ember * (1.0 - 0.8 * uDark) + nearGlow * (1.0 - uDark)
        + passed * uAfter * (0.16 + 0.14 * seed)
        + uBreathe * (0.10 + 0.20 * seed) * max(passed, step(kind, 0.5) * uAfter)
        + answerGlow;
  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);
}`

export const FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec2 vSeed; varying float vY;
varying float vDist; varying float vGlow; varying float vWave; varying float vPassed; varying float vElev;
uniform float uDark;
const vec3 MOON = vec3(-0.462, 0.201, -0.864);
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec3 N = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float mu = clamp(dot(-rd, N), 0.0, 1.0);
  // grey-blue river-worn skin, mottled, lit by blue-black air and one low moon
  float mottle = noise(vW.xz * 0.9 + vSeed.x * 23.0) * 0.6 + noise(vW.xy * 2.6 + vSeed.x * 7.0) * 0.4;
  vec3 albedo = vec3(0.42, 0.50, 0.64) * (0.45 + 0.85 * mottle);
  float diff = clamp(dot(N, MOON), 0.0, 1.0);
  vec3 col = albedo * (vec3(0.010, 0.016, 0.034) + vec3(0.10, 0.14, 0.23) * diff * diff);
  col *= 0.45 + 0.55 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);
  // the moon's cold rim on the edge that turns toward it
  float rim = pow(1.0 - mu, 3.0) * clamp(dot(N, MOON) * 0.5 + 0.5, 0.0, 1.0);
  col += vec3(0.30, 0.42, 0.66) * rim * 0.16 * (1.0 - uDark * 0.35);
  // sphere stones paler with height and haze; overhead, a faint web before the ring comes
  col = mix(col, vec3(0.016, 0.026, 0.052), vElev * 0.45 * (1.0 - vPassed));
  col += vec3(0.018, 0.028, 0.055) * vElev * (1.0 - vPassed);
  // cold mist between them: near stones stand clear, far ones drown in blue-black
  float fog = 1.0 - exp(-vDist * vDist * 0.000042);
  col = mix(col, vec3(0.009, 0.016, 0.034), clamp(fog, 0.0, 1.0));
  // the ember is shut inside: a dim red depth seen only through the thin upper part,
  // never a red body. Warm white only where the answer itself is strong.
  float thin = smoothstep(0.60, 0.86, vY) * (1.0 - smoothstep(0.94, 1.0, vY));
  float through = thin * (0.30 + 0.70 * pow(1.0 - mu, 2.0));
  vec3 emberCol = mix(vec3(0.62, 0.07, 0.015), vec3(1.0, 0.55, 0.24), clamp(vGlow * 0.45, 0.0, 1.0));
  col += emberCol * through * vGlow * 0.38 * (1.0 - fog * 0.45);
  // the ring itself: white-gold, strongest high on the stone and facing us
  col += vec3(1.0, 0.79, 0.46) * vWave * (0.22 + 0.78 * pow(vY, 1.5)) * (0.40 + 0.60 * mu) * (1.0 - fog * 0.5);
  gl_FragColor = vec4(col, 1.0);
}`

// shared by the bowl, the earth and the mist: where the ring is, from any point
export const WAVE_GLSL = /* glsl */`
uniform float uWave, uAfter, uDark, uBreathe, uAnswer;
const vec3 FAR = vec3(0.0, 0.119, -0.993);
float waveAngle(vec3 w){ return acos(clamp(dot(normalize(w - vec3(0.0, 0.0, -20.0)), FAR), -1.0, 1.0)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`

export const BOWL_FRAG = /* glsl */`
varying vec3 vW;
${WAVE_GLSL}
const vec3 MOON = vec3(-0.462, 0.201, -0.864);
void main(){
  vec3 d = normalize(vW - vec3(0.0, 0.0, -20.0));
  // blue-black air: a shade of cold mist at the horizon, deepening overhead,
  // so the sphere's rows read as a faint web against it before the ring arrives
  vec3 col = mix(vec3(0.013, 0.023, 0.048), vec3(0.003, 0.007, 0.020), smoothstep(-0.05, 0.75, d.y));
  col += vec3(0.016, 0.026, 0.050) * exp(-abs(d.y - 0.03) * 8.0);
  col *= 0.75 + 0.5 * noise(d.xz * 7.0 + d.y * 4.0);
  col *= 1.0 - uDark * 0.45;
  // the low moon, small and cold, the one light the plain is lit by
  float md = clamp(dot(d, MOON), 0.0, 1.0);
  col += vec3(0.22, 0.31, 0.50) * pow(md, 160.0) * 0.55;
  col += vec3(0.65, 0.78, 1.0) * smoothstep(0.99925, 0.99965, md) * 1.1;
  // the ring running up the wall and closing overhead, and the warm hold behind it
  float wd = waveAngle(vW) - uWave;
  float front = exp(-wd * wd * 60.0);
  float passed = 1.0 - smoothstep(-0.10, 0.10, wd);
  col += vec3(1.0, 0.80, 0.48) * front * 0.50;
  col += vec3(0.055, 0.030, 0.014) * passed * uAfter;
  col += vec3(0.030, 0.016, 0.007) * uBreathe * passed;
  float farGlow = pow(clamp(dot(d, FAR), 0.0, 1.0), 110.0);
  col += vec3(0.85, 0.26, 0.07) * farGlow * uAnswer * 0.75;
  gl_FragColor = vec4(col, 1.0);
}`

export const GROUND_FRAG = /* glsl */`
varying vec3 vW;
${WAVE_GLSL}
uniform float uTrail;
uniform vec3 uHeart;
void main(){
  vec2 c = vW.xz - vec2(0.0, -20.0);
  float r = length(c);
  float grain = noise(vW.xz * 0.30) * 0.6 + noise(vW.xz * 1.8) * 0.4;
  vec3 col = vec3(0.010, 0.015, 0.028) * (0.5 + grain);       // cold earth, calm behind her
  col *= 1.0 - uDark * 0.45;
  // the loose rings the stones stand in, felt as faint moonlit arcs in the earth
  float rings = 0.5 + 0.5 * sin(r * 0.46 + noise(vW.xz * 0.06) * 5.0);
  col += vec3(0.010, 0.016, 0.030) * rings * rings;
  float wd = waveAngle(vW + vec3(0.0, 4.0, 0.0)) - uWave;
  float front = exp(-wd * wd * 60.0);
  float passed = 1.0 - smoothstep(-0.10, 0.10, wd);
  col += vec3(1.0, 0.80, 0.48) * front * (0.35 + 0.40 * rings);
  col += vec3(0.045, 0.024, 0.011) * passed * uAfter * (0.4 + 0.6 * rings);
  col += vec3(0.024, 0.013, 0.006) * uBreathe * passed;
  // her trail: a faint warmth in the earth along her lane, fading slowly
  float behind = max(vW.z - uHeart.z, 0.0);
  float trail = exp(-behind / 22.0) * exp(-vW.x * vW.x / 30.0) * step(uHeart.z, vW.z);
  col += vec3(0.34, 0.09, 0.025) * trail * uTrail * 0.30;
  float fog = 1.0 - exp(-r * r * 0.000045);
  col = mix(col, vec3(0.010, 0.018, 0.038), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

export const MIST_FRAG = /* glsl */`
varying vec3 vW; varying vec2 vUv;
${WAVE_GLSL}
uniform float uT;
void main(){
  vec2 p = vW.xz * 0.040;
  float n = noise(p + vec2(uT * 0.007, 0.0)) * 0.65 + noise(p * 2.6 - vec2(0.0, uT * 0.004)) * 0.35;
  float edge = 1.0 - smoothstep(0.55, 1.0, length(vUv - 0.5) * 2.0);
  float a = smoothstep(0.40, 0.85, n) * edge * 0.17 * (1.0 + uDark * 0.6);
  float wd = waveAngle(vW + vec3(0.0, 4.0, 0.0)) - uWave;
  float front = exp(-wd * wd * 60.0);
  vec3 col = vec3(0.020, 0.032, 0.058) + vec3(0.85, 0.62, 0.34) * front * 0.55;
  gl_FragColor = vec4(col, a);
}`

export const SIMPLE_VERT = /* glsl */`
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`
