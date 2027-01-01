// Shaders for night-answer.js: sky and round dawn, the shells and their sleepers,
// the lit earth with its shadow blades, and the mist between the rows.
const NOISE = /* glsl */`
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`

export const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT, uDawn, uBuild, uDark, uKick;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  // cold air: deep blue-grey overhead, pale mist at the horizon, calm and dark below it
  vec3 col = mix(vec3(0.030, 0.042, 0.062), vec3(0.004, 0.008, 0.020), smoothstep(0.0, 0.55, h));
  col = mix(vec3(0.010, 0.014, 0.024), col, smoothstep(-0.16, 0.02, h));
  float belt = exp(-abs(h - 0.012) * 13.0);
  col += vec3(0.038, 0.052, 0.072) * belt;                       // the pale band behind the stones
  col += vec3(0.020, 0.028, 0.042) * exp(-abs(h - 0.10) * 6.0);  // a second, higher veil of mist
  float toward = clamp(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(0.0, 0.0, -1.0)) * 0.5 + 0.5, 0.0, 1.0);
  // before the release: a small pale promise low at the far end, seen from the first second
  float pre = exp(-pow(length(vec2(d.x * 1.6, h - 0.035)) * 7.0, 2.0));
  col += vec3(0.16, 0.11, 0.055) * pre * (0.16 + 0.30 * uBuild) * (1.0 - uDawn);
  col *= 1.0 - uDark * 0.28;                                     // the breath dims, never blacks
  // the round dawn: centre rising a little, radius growing from a tenth of the width
  // to fill the upper half over about ten seconds, then held. Edge always soft.
  float sunY = mix(0.030, 0.205, uDawn);
  vec3 sunDir = normalize(vec3(0.0, sunY, -1.0));
  float ang = acos(clamp(dot(d, sunDir), -1.0, 1.0));
  float rad = mix(0.026, 0.335, pow(uDawn, 1.35));
  float disc = 1.0 - smoothstep(rad * 0.58, rad, ang);
  float heart = 1.0 - smoothstep(0.0, rad * 0.72, ang);
  float halo = exp(-ang * mix(9.0, 2.6, uDawn));
  float lit = smoothstep(0.0, 0.10, uDawn);
  col += vec3(0.42, 0.24, 0.085) * halo * lit * (0.35 + 0.65 * uDawn);
  col += mix(vec3(1.55, 0.92, 0.40), vec3(2.5, 1.72, 0.86), heart) * disc * lit;
  // gold spills into the mist round it, strongest low and toward the far end
  col += vec3(0.30, 0.165, 0.055) * belt * toward * toward * uDawn * 0.85;
  // sparse faint stars overhead, gone as the dawn takes the sky
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(h, -1.0, 1.0))) * 61.0;
  vec2 id = floor(g), f = fract(g);
  float star = (1.0 - smoothstep(0.02, 0.10, length(f - vec2(0.3 + 0.4 * hash(id), 0.3 + 0.4 * hash(id + 7.0)))))
    * step(0.978, hash(id + 3.0)) * smoothstep(0.16, 0.42, h);
  col += vec3(0.10, 0.13, 0.18) * star * (1.0 - uDawn) * (1.0 - uDark * 0.5);
  gl_FragColor = vec4(col, 1.0);
}`

export const STONE_VERT = /* glsl */`
attribute vec3 aPos; attribute vec2 aScale; attribute vec3 aSeed; // half-width,height / seed,tilt,near-two flag
varying vec3 vW; varying vec3 vN; varying vec3 vSeed; varying vec2 vLocal;
varying float vDist; varying float vWake; varying float vNearGlow;
uniform float uT, uDawn, uNear, uKick, uDark;
void main(){
  float seed = aSeed.x;
  float yn = clamp(position.y, 0.0, 1.0);
  float ang = atan(position.z, position.x);
  // hand-made, not turned: slow lobes round the body, each stone its own
  float wob = 1.0 + 0.10 * sin(ang * 3.0 + seed * 23.0 + yn * 2.2)
                  + 0.05 * sin(ang * 5.0 - seed * 11.0 - yn * 3.5);
  vec3 local = vec3(position.x * wob * aScale.x * 2.0, position.y * aScale.y,
                    position.z * wob * aScale.x * 1.55);
  float ca = cos(aSeed.y), sa = sin(aSeed.y);
  local.xz = mat2(ca, -sa, sa, ca) * local.xz;
  // a heavy, barely-there sway; the kick does not move them, only the light inside
  local.x += sin(uT * (0.07 + seed * 0.05) + seed * 31.0) * 0.008 * yn * yn * aScale.y;
  vec3 base = aPos + local;
  vW = base;
  vec3 n = vec3(normal.x * ca - normal.z * sa, normal.y, normal.x * sa + normal.z * ca);
  vN = normalize(vec3(n.x, n.y * 0.8, n.z));
  vSeed = aSeed;
  vLocal = vec2(position.x * 2.0, yn);          // across the face, up the body
  vDist = length(base - cameraPosition);
  // the sleepers wake far first, nearer later, the nearest two beside her last of all
  float dist0 = length(aPos.xz - vec2(0.0, 14.0));
  float thr = clamp(1.0 - log(max(dist0, 13.0) / 13.0) / log(520.0 / 13.0), 0.0, 1.0);
  thr = mix(thr * 0.82, 0.86, aSeed.z);
  vWake = smoothstep(thr, thr + 0.16, uDawn * 1.04);
  // before the dawn, only the nearest breathe a little warmth; the kick is a heartbeat there
  float nearK = exp(-dist0 * dist0 / 420.0);
  vNearGlow = nearK * uNear * (0.35 + 0.65 * uKick) * (1.0 - uDark * 0.85) * (1.0 - vWake);
  gl_Position = projectionMatrix * viewMatrix * vec4(base, 1.0);
}`

export const STONE_FRAG = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vSeed; varying vec2 vLocal;
varying float vDist; varying float vWake; varying float vNearGlow;
uniform float uT, uDawn, uDark, uBreathe;
${NOISE}
float seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * t);
}
void main(){
  vec3 N = normalize(vN);
  vec3 rd = normalize(vW - cameraPosition);
  float mu = clamp(dot(-rd, N), 0.0, 1.0);
  float seed = vSeed.x;
  // charcoal blue-grey shell, mottled; a clear dark outline against the pale mist
  float mottle = noise(vW.xz * 1.4 + seed * 29.0) * 0.6 + noise(vW.xy * 3.6 + seed * 9.0) * 0.4;
  vec3 col = vec3(0.013, 0.016, 0.022) * (0.55 + 0.95 * mottle);
  col *= 0.45 + 0.75 * clamp(N.y * 0.5 + 0.5, 0.0, 1.0);         // cold sky on the shoulders
  col += vec3(0.030, 0.042, 0.058) * pow(1.0 - mu, 3.0) * (1.0 - uDawn * 0.55); // cold rim
  col += vec3(0.55, 0.30, 0.10) * pow(1.0 - mu, 2.6) * uDawn * 0.55;            // gold rim, backlit
  col *= 1.0 - uDark * 0.30;
  // the sleeper: a smooth figure of light in the thickness of the shell, no face, no eyes.
  // Head bowed a little, shoulders, a long body, arms resting down. Each stone's figure
  // sits and tilts a little differently; some shells are empty.
  float has = step(0.22, fract(seed * 7.31));
  float sc = mix(0.82, 1.12, fract(seed * 3.77)) * mix(1.0, 1.22, vSeed.z);
  vec2 p = vec2(vLocal.x * 0.48 - (fract(seed * 5.13) - 0.5) * 0.07, (vLocal.y - 0.06) / sc);
  float bow = (fract(seed * 9.17) - 0.5) * 0.10;
  float head = length(p - vec2(bow, 0.70)) - 0.105;
  float body = seg(p, vec2(0.0, 0.60), vec2(bow * 0.4, 0.10)) - mix(0.085, 0.150, clamp((0.60 - p.y) / 0.50, 0.0, 1.0));
  float armL = seg(p, vec2(-0.10, 0.55), vec2(-0.20, 0.24)) - 0.042;
  float armR = seg(p, vec2(0.10, 0.55), vec2(0.20, 0.24)) - 0.042;
  float fig = min(min(head, body), min(armL, armR));
  float through = 0.30 + 0.70 * mu;                              // seen through the shell's face
  float breathe = 0.82 + 0.30 * uBreathe;
  float glowAmt = vWake * has * breathe;
  col += vec3(1.35, 0.72, 0.30) * (1.0 - smoothstep(-0.015, 0.055, fig)) * glowAmt * through * 0.85;
  col += vec3(0.85, 0.42, 0.16) * exp(-max(fig, 0.0) * 7.0) * glowAmt * through * 0.30; // halo in the shell
  // the whole shell turns translucent where it is thin, once its sleeper wakes
  float thin = pow(1.0 - mu, 1.7) * exp(-pow((vLocal.y - 0.42) * 2.2, 2.0));
  col += vec3(0.70, 0.36, 0.14) * thin * vWake * (0.25 + 0.75 * has) * breathe * 0.55;
  col += vec3(0.80, 0.38, 0.15) * thin * vNearGlow * 0.35;       // the nearest, before the dawn
  // mist between the rows: far stones pale into it, near ones stand clear and dark.
  // Toward the dawn the mist itself is gold, so far shells stay silhouettes in the light.
  float fog = 1.0 - exp(-pow(vDist / 430.0, 2.0));
  vec3 mist = mix(vec3(0.040, 0.055, 0.078), vec3(0.20, 0.115, 0.045), uDawn * 0.75);
  col = mix(col, mist * (1.0 - uDark * 0.30), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

export const GROUND_FRAG = /* glsl */`
varying vec3 vW;
uniform float uT, uDawn, uDark, uBuild;
uniform vec4 uShadows[28];
${NOISE}
void main(){
  float dist = length(vW.xz - vec2(0.0, 14.0));
  float grain = noise(vW.xz * 0.22) * 0.6 + noise(vW.xz * 1.3) * 0.4;
  // cold dark earth, readable near her, never bright at the bottom edge
  vec3 col = vec3(0.014, 0.018, 0.026) * (0.55 + 0.85 * grain);
  // sheets of cold mist lying on the plain, drifting almost imperceptibly
  float sheet = noise(vec2(vW.x * 0.030, vW.z * 0.075) + vec2(uT * 0.004, 0.0));
  col += vec3(0.026, 0.036, 0.052) * smoothstep(0.38, 0.82, sheet) * (1.0 - uDawn * 0.6);
  col *= 1.0 - uDark * 0.30;
  // dawn light on the ground: strongest far away toward the light, held once it comes
  float toward = clamp(0.5 - vW.z / 260.0, 0.0, 1.0);
  float lit = uDawn * (0.16 + 0.84 * toward * toward) * exp(-abs(vW.x) / 240.0);
  vec3 gold = vec3(0.34, 0.185, 0.065) * (0.45 + 0.55 * grain);
  // the stones' shadows: long dark blades running toward us, shortening and swinging
  // a little as the round light rises. Analytic, from the nearest rows only.
  float shade = 0.0;
  float elev = mix(0.055, 0.34, uDawn);
  for (int i = 0; i < 28; i++) {
    vec4 s = uShadows[i];                                        // x, z, half-width, height
    float len = s.w / max(tan(elev), 0.045);
    vec2 dir = normalize(vec2(s.x * 0.0035, 1.0));               // away from the dawn, toward us
    vec2 pa = vW.xz - s.xy;
    float along = clamp(dot(pa, dir) / len, 0.0, 1.0);
    float side = length(pa - dir * (along * len));
    float wid = s.z * (1.15 - 0.55 * along) + along * len * 0.012;
    float blade = (1.0 - smoothstep(wid * 0.55, wid, side))
      * smoothstep(0.0, 0.05, along) * (1.0 - smoothstep(0.72, 1.0, along));
    shade = max(shade, blade);
  }
  col += gold * lit * (1.0 - shade * 0.82);
  col = mix(col, vec3(0.012, 0.013, 0.018), shade * uDawn * 0.45);
  // far ground drowns in the same mist as the stones
  float fog = 1.0 - exp(-pow(dist / 460.0, 2.0));
  vec3 mist = mix(vec3(0.040, 0.055, 0.078), vec3(0.20, 0.115, 0.045), uDawn * 0.75);
  col = mix(col, mist * (1.0 - uDark * 0.30), clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

export const MIST_FRAG = /* glsl */`
varying vec3 vW; varying vec2 vUv;
uniform float uT, uDawn, uDark, uMistA;
${NOISE}
void main(){
  // a curtain of cold mist between the rows: denser low, torn slowly by noise
  float n = noise(vec2(vW.x * 0.016 + uT * 0.0035, vW.y * 0.045)) * 0.65
          + noise(vec2(vW.x * 0.055 - uT * 0.002, vW.y * 0.11)) * 0.35;
  float low = exp(-max(vW.y, 0.0) * 0.16);
  float edge = 1.0 - smoothstep(0.62, 1.0, abs(vUv.x - 0.5) * 2.0);
  float a = smoothstep(0.34, 0.85, n) * low * edge * uMistA;
  vec3 col = mix(vec3(0.052, 0.070, 0.098), vec3(0.30, 0.17, 0.07), uDawn * 0.8);
  col *= 1.0 - uDark * 0.25;
  gl_FragColor = vec4(col, a);
}`

export const SIMPLE_VERT = /* glsl */`
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`

export const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

