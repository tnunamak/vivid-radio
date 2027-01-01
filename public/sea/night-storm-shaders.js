// Shaders for night-storm: sky, plain, grass, the farmhouse window, and the
// cloud tower itself, marched at a quarter of the pixels in its own target.
// Light values arrive precomputed as uniforms: one internal glow (centre,
// colour, strength) and the climbing front. No tone curve anywhere here.
export const SKY = `
varying vec3 vDir;
uniform float uT, uGlowAmt, uAfter, uSeed;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.08, 1.0);
  vec3 zen = vec3(0.002, 0.005, 0.016);
  vec3 mid = vec3(0.008, 0.016, 0.040);
  vec3 hor = mix(vec3(0.030, 0.036, 0.062), vec3(0.075, 0.048, 0.040), uAfter);
  vec3 col = mix(hor, mid, smoothstep(0.0, 0.16, h));
  col = mix(col, zen, smoothstep(0.14, 0.75, h));
  // A faint answering tint low over the tower while a glow is alive inside it.
  vec2 az = d.xz / max(0.001, length(d.xz));
  float toward = pow(max(0.0, -az.y), 6.0) * exp(-max(0.0, d.y) * 9.0);
  col += vec3(0.10, 0.035, 0.055) * toward * uGlowAmt;
  col += vec3(0.16, 0.075, 0.030) * toward * uAfter * 0.8;
  // Sparse fixed stars, only well above the horizon, never pulsing.
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 90.0;
  vec2 id = floor(g), f = fract(g);
  vec2 k = vec2(hash21(id), hash21(id + 17.31));
  float star = 1.0 - smoothstep(0.02, 0.10, length(f - mix(vec2(0.2), vec2(0.8), k)));
  col += vec3(0.20, 0.26, 0.38) * star * step(0.962, k.x) * smoothstep(0.06, 0.30, d.y) * (1.0 - 0.55 * uAfter);
  gl_FragColor = vec4(col, 1.0);
}`

export const PLAIN = `
varying vec3 vWorld;
uniform float uT, uAfter, uWind, uGlowAmt, uSeed;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main(){
  vec2 p = vWorld.xz;
  float dist = length(p - vec2(0.0, 4.0));
  float grain = vnoise(p * 0.11) * 0.6 + vnoise(p * 0.013) * 0.4;
  float streak = vnoise(vec2(p.x * 0.55, p.y * 0.045));
  vec3 dark = mix(vec3(0.006, 0.010, 0.014), vec3(0.020, 0.022, 0.016), grain);
  dark = mix(dark, vec3(0.030, 0.026, 0.014), streak * 0.45);
  // The plain gets its colour back when the tower is lit: a warm wash that
  // is strongest toward the tower and falls off toward us.
  float toward = 1.0 - smoothstep(-420.0, 60.0, vWorld.z);
  vec3 lit = mix(vec3(0.045, 0.038, 0.020), vec3(0.115, 0.068, 0.030), toward);
  lit *= 0.75 + 0.5 * grain;
  vec3 col = mix(dark, lit, uAfter);
  col += vec3(0.05, 0.02, 0.035) * uGlowAmt * toward * 0.35;
  // Wind arriving as visible waves running over the grass toward us.
  float wave = sin(dist * 0.085 - uT * 2.6 + vnoise(p * 0.02) * 5.0);
  col *= 1.0 + uWind * 0.20 * wave * exp(-dist * 0.004);
  // Haze takes the far plain into the horizon colour.
  vec3 haze = mix(vec3(0.026, 0.032, 0.056), vec3(0.070, 0.046, 0.038), uAfter);
  col = mix(col, haze, smoothstep(120.0, 1150.0, dist));
  gl_FragColor = vec4(col, 1.0);
}`

export const GRASS_VS = `
attribute vec3 aOff;
attribute vec4 aPar;
varying vec3 vCol;
varying float vY;
uniform float uT, uWind, uKick, uSnare, uAfter, uGlowAmt, uStill;
void main(){
  float hgt = aPar.x, wid = aPar.y, phase = aPar.z, hue = aPar.w;
  vec3 pos = position;
  pos.x *= wid;
  pos.y *= hgt;
  float ca = cos(phase), sa = sin(phase);
  pos = vec3(pos.x * ca, pos.y, -pos.x * sa);
  float bendAmt = position.y * position.y;
  // Near stillness in the breath; a slow sway otherwise; then the wind
  // arrives and the grass lies down in waves that run toward the camera.
  float sway = sin(uT * 0.9 + phase + aOff.x * 0.35 + aOff.z * 0.22) * 0.05 * (1.0 - uStill);
  float wave = sin(aOff.z * 0.55 + aOff.x * 0.18 - uT * 3.1 + phase * 0.3);
  float lie = uWind * (0.55 + 0.45 * wave);
  float shiver = sin(uT * 26.0 + phase * 7.0) * 0.035 * uKick;
  pos.z += bendAmt * hgt * (0.10 + lie * 0.85 + shiver);
  pos.x += bendAmt * hgt * (sway + lie * 0.22);
  pos.y -= bendAmt * hgt * lie * 0.38;
  vec3 world = aOff + pos;
  float dist = length(aOff.xz - vec2(0.0, 4.0));
  vec3 root = vec3(0.012, 0.011, 0.007);
  vec3 tip = mix(vec3(0.085, 0.066, 0.030), vec3(0.115, 0.082, 0.034), hue);
  vec3 col = mix(root, tip, position.y);
  col += vec3(0.10, 0.04, 0.06) * uGlowAmt * position.y * 0.5;
  col = mix(col, col * vec3(1.9, 1.35, 0.85) + vec3(0.030, 0.016, 0.004), uAfter * position.y);
  col += vec3(0.20, 0.15, 0.08) * uSnare * smoothstep(0.82, 1.0, position.y) * 0.35;
  // Calm and dark in the column behind her.
  col *= mix(0.38, 1.0, smoothstep(0.15, 1.7, abs(aOff.x)));
  col = mix(col, vec3(0.026, 0.032, 0.056), smoothstep(9.0, 30.0, dist) * 0.55);
  vCol = col;
  vY = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`

export const GRASS_FS = `
varying vec3 vCol;
varying float vY;
void main(){ gl_FragColor = vec4(vCol * (0.72 + 0.28 * vY), 1.0); }`

export const WINDOW = `
varying vec2 vUv;
uniform float uAfter;
void main(){
  vec2 q = abs(vUv - 0.5);
  float frame = step(0.46, q.x) + step(0.46, q.y) + step(q.x, 0.035) + step(q.y, 0.035);
  vec3 warm = vec3(2.6, 1.45, 0.55) * (1.0 - 0.25 * uAfter);
  vec3 col = mix(warm, vec3(0.008, 0.006, 0.005), clamp(frame, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`

// The tower: a union of boiling domes marched in 24 steps. One internal glow
// at a time (centre, colour, strength precomputed on the CPU); on the release
// a lit front climbs foot to crown and stays, showing vault ribs in the light.
export const CLOUD = `
varying vec2 vNdc;
uniform mat4 uInvVP;
uniform vec3 uCamPos, uGlowPos, uGlowCol;
uniform float uT, uGlowAmt, uClimbY, uClimbOn, uCrown, uSeed, uAfter, uStill;
float hash31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)) + uSeed) * 43758.5453); }
float vnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = hash31(i), b = hash31(i + vec3(1.0, 0.0, 0.0));
  float c = hash31(i + vec3(0.0, 1.0, 0.0)), d = hash31(i + vec3(1.0, 1.0, 0.0));
  float e = hash31(i + vec3(0.0, 0.0, 1.0)), g = hash31(i + vec3(1.0, 0.0, 1.0));
  float h = hash31(i + vec3(0.0, 1.0, 1.0)), k = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
             mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
}
float fbm(vec3 p){
  float v = 0.0, amp = 0.55;
  for (int i = 0; i < 3; i++){
    v += amp * vnoise3(p);
    p = p * 2.13 + vec3(11.3, 7.1, 5.7);
    amp *= 0.5;
  }
  return v;
}
float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float towerSdf(vec3 p){
  float d = length(p - vec3(0.0, 95.0, -650.0)) - 108.0;
  d = smin(d, length(p - vec3(-72.0, 188.0, -668.0)) - 118.0, 70.0);
  d = smin(d, length(p - vec3(58.0, 278.0, -658.0)) - 128.0, 70.0);
  d = smin(d, length(p - vec3(-18.0, 368.0, -650.0)) - 138.0, 75.0);
  // The crown: a flattened dome that spreads out over us after the release.
  vec3 q = (p - vec3(0.0, 448.0, -640.0)) / vec3(205.0 + 330.0 * uCrown, 62.0 + 26.0 * uCrown, 185.0);
  float crown = (length(q) - 1.0) * 62.0;
  d = smin(d, crown, 80.0);
  return d;
}
void main(){
  vec4 wp = uInvVP * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(wp.xyz / wp.w - uCamPos);
  vec3 centre = vec3(0.0, 275.0, -650.0);
  float radius = 470.0 + 260.0 * uCrown;
  vec3 oc = uCamPos - centre;
  float bq = dot(oc, dir);
  float cq = dot(oc, oc) - radius * radius;
  float disc = bq * bq - cq;
  if (disc <= 0.0){ gl_FragColor = vec4(0.0); return; }
  float sq = sqrt(disc);
  float t0 = max(0.0, -bq - sq), t1 = -bq + sq;
  if (t1 <= t0){ gl_FragColor = vec4(0.0); return; }
  float jitter = hash31(vec3(vNdc * 913.0, uSeed));
  float stepLen = (t1 - t0) / 24.0;
  float tt = t0 + stepLen * jitter;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  float boil = uT * (1.0 - 0.85 * uStill);
  for (int i = 0; i < 24; i++){
    vec3 p = uCamPos + dir * tt;
    float sdf = towerSdf(p);
    if (sdf < 90.0){
      vec3 np = p * 0.0085 + vec3(0.0, -boil * 0.016, boil * 0.004);
      float n = fbm(np);
      float n2 = vnoise3(p * 0.030 + vec3(boil * 0.010, -boil * 0.020, 0.0));
      float shape = -sdf + (n - 0.5) * 190.0 + (n2 - 0.5) * 46.0;
      float density = smoothstep(-46.0, 74.0, shape);
      density *= smoothstep(-14.0, 66.0, p.y);
      if (density > 0.003){
        float alpha = 1.0 - exp(-density * stepLen * 0.011);
        float hgt = clamp(p.y / 500.0, 0.0, 1.0);
        // Blue shade: black on blue-black, a little moonlit modelling on top.
        vec3 shade = mix(vec3(0.004, 0.007, 0.018), vec3(0.020, 0.030, 0.058), hgt);
        shade *= 0.55 + 0.9 * n;
        shade += vec3(0.010, 0.014, 0.026) * smoothstep(0.55, 0.95, n2) * hgt;
        vec3 light = shade;
        // The one silent glow, deep inside: nearer domes veil the lit one.
        vec3 gd = p - uGlowPos;
        float glow = uGlowAmt * exp(-dot(gd, gd) / 24200.0);
        light += uGlowCol * glow * (0.30 + 0.85 * n);
        // The climbing front, then hall above hall held in apricot and rose.
        float lit = uClimbOn * (1.0 - smoothstep(uClimbY - 70.0, uClimbY + 46.0, p.y));
        if (lit > 0.003){
          float ang = atan(p.x, p.z + 650.0);
          float ribs = 0.72 + 0.28 * sin(ang * 15.0 + p.y * 0.018);
          float halls = 0.78 + 0.22 * sin(p.y * 0.052 + n * 3.0);
          vec3 warm = mix(vec3(0.95, 0.48, 0.20), vec3(0.92, 0.36, 0.34), hgt);
          light += warm * lit * ribs * halls * (0.16 + 0.55 * n) * 1.35;
          float edge = exp(-abs(p.y - uClimbY) / 34.0) * uClimbOn;
          light += vec3(1.15, 0.62, 0.34) * edge * (0.25 + 0.6 * n);
        }
        col += trans * alpha * light;
        trans *= 1.0 - alpha;
        if (trans < 0.02) break;
      }
    }
    tt += stepLen;
  }
  float alphaOut = 1.0 - trans;
  // Dither against bands in the smooth dark.
  col += (jitter - 0.5) * 0.0016;
  gl_FragColor = vec4(max(col, vec3(0.0)), alphaOut);
}`

export const COMPOSITE = `
varying vec2 vUv;
uniform sampler2D uTex;
void main(){
  vec4 c = texture2D(uTex, vUv);
  gl_FragColor = c;
}`
