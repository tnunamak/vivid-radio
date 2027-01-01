// Shaders for pendulum: one shared piece of physics, so the ball, its wire and
// the sheet it sweeps can never disagree about where the weight is.
//
// Each pendulum is described by its anchor (where the wire vanishes above) and
// aData = (wire length, ball radius, place along the spiral 0..1, log of the
// ratio of its true frequency to the slowest). The period comes from the
// length: omega = sqrt(g / L), so a shorter wire truly swings faster.
//
// The common phase uPhi advances at the slowest pendulum's rate. A ball's own
// phase is uPhi * exp(uDiverge * logRatio): with uDiverge = 1 every ball keeps
// its own true time and the waves and snakes form by themselves; as the breath
// is drawn in uDiverge eases to 0 and every phase slides to the common one, so
// they arrive at the same side together and hang; after the release uDiverge
// grows back only part way, so the unison opens slowly into a flower instead
// of dissolving into noise. uFlower turns each swing plane a little further
// than the last along the spiral, which is what makes the flower turn.
export const SWING = /* glsl */`
uniform float uPhi, uDiverge, uAmp, uBuild, uGatherHold, uPlane, uFlower;
float ampOf(vec4 data){
  float started = smoothstep(data.z * .78, data.z * .78 + .22, uBuild);
  return uAmp * max(started, uGatherHold);
}
float phaseOf(vec4 data){ return uPhi * exp(uDiverge * data.w); }
vec3 centreOf(vec3 anchor, vec4 data, float ph){
  float th = ampOf(data) * cos(ph);
  float psi = uPlane + uFlower * data.z * 9.424778;
  vec2 dir = vec2(cos(psi), sin(psi));
  return anchor + vec3(dir.x * sin(th), -cos(th), dir.y * sin(th)) * data.x;
}
`
export const BALL_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData;
varying vec3 vN; varying vec3 vW; varying float vPlace;
${SWING}
void main(){
  vec3 c = centreOf(aAnchor, aData, phaseOf(aData));
  vec3 w = c + position * aData.y;
  vN = position; vW = w; vPlace = aData.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
// Mirror-dark bronze: the ball is mostly a reflection of a small analytic
// surrounding -- violet dark above, a warm bronze band low down, one pale rim
// light high behind, and the lamp far below as a single warm glint. Two tones
// only, night violet and warm bronze, with the pale rim to cut the silhouette.
export const BALL_F = /* glsl */`
varying vec3 vN; varying vec3 vW; varying float vPlace;
uniform vec3 uLamp; uniform float uKick, uSnare, uGlow;
vec3 surround(vec3 r){
  vec3 col = mix(vec3(.010, .008, .026), vec3(.055, .038, .105), pow(clamp(r.y * .5 + .5, 0., 1.), 1.6));
  col += vec3(.30, .16, .055) * exp(-abs(r.y - .02) * 5.5);              // bronze band
  col += vec3(.55, .60, .78) * pow(max(dot(r, normalize(vec3(-.35, .82, -.45))), 0.), 90.) * 1.6; // pale rim
  col += vec3(.20, .17, .34) * pow(max(r.y, 0.), 6.) * .8;               // oculus glow above
  return col;
}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float mu = clamp(dot(N, V), 0., 1.);
  vec3 R = reflect(-V, N);
  vec3 col = surround(R) * mix(.55, 1.15, pow(1. - mu, 1.5));
  col *= .9 + .2 * vPlace;
  col += vec3(.045, .030, .075) * (.35 + .65 * clamp(N.y * .5 + .5, 0., 1.));   // violet body
  vec3 toLamp = uLamp - vW; float lampDist = length(toLamp); vec3 Ld = toLamp / max(lampDist, .001);
  float lampFall = 900. / (lampDist * lampDist + 120.);
  col += vec3(.55, .30, .11) * clamp(dot(N, Ld) * .5 + .5, 0., 1.) * lampFall * .55;  // warm underside
  vec3 H = normalize(Ld + V);
  col += vec3(1.9, 1.05, .42) * pow(max(dot(N, H), 0.), 140.) * lampFall * (1. + 1.6 * uKick); // lamp glint
  col += vec3(.62, .68, .95) * pow(1. - mu, 3.2) * (.34 + .5 * uSnare) * uGlow;  // rim cut
  float dist = length(cameraPosition - vW);
  float haze = 1. - exp(-dist * .0058);
  col = mix(col, vec3(.030, .024, .062), clamp(haze, 0., .88));
  gl_FragColor = vec4(col, 1.);
}
`
export const WIRE_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData; attribute float aEnd;
varying float vEnd; varying float vDist;
${SWING}
void main(){
  vec3 c = centreOf(aAnchor, aData, phaseOf(aData));
  vec3 w = mix(aAnchor, c + vec3(0., aData.y * .82, 0.), aEnd);
  vEnd = aEnd; vDist = length(cameraPosition - w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
export const WIRE_F = /* glsl */`
varying float vEnd; varying float vDist;
uniform float uWire;
void main(){
  float a = uWire * (.08 + .42 * vEnd * vEnd) * exp(-vDist * .006);
  gl_FragColor = vec4(vec3(.42, .38, .62) * a, a);
}
`
// The sheet a ball sweeps: a ribbon laid along the arc it has just travelled,
// as wide as the ball, fading behind it. Only the nearer balls carry one; far
// off the sheets merge into the general shimmer of the hall.
export const TRAIL_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData; attribute vec2 aSeg;
varying float vSeg; varying float vSpeed; varying float vDist;
uniform float uTrailLen, uPhiDir;
${SWING}
void main(){
  float ph = phaseOf(aData) - aSeg.x * uTrailLen * uPhiDir;
  vec3 c = centreOf(aAnchor, aData, ph);
  float th = ampOf(aData) * cos(ph);
  float psi = uPlane + uFlower * aData.z * 9.424778;
  vec3 radial = vec3(cos(psi) * sin(th), -cos(th), sin(psi) * sin(th));
  vec3 w = c + radial * aSeg.y * aData.y * (1. - aSeg.x * .55);
  vSeg = aSeg.x;
  vSpeed = abs(sin(ph));
  vDist = length(cameraPosition - w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
export const TRAIL_F = /* glsl */`
varying float vSeg; varying float vSpeed; varying float vDist;
uniform float uTrail;
void main(){
  float a = uTrail * pow(1. - vSeg, 2.2) * (.25 + .75 * vSpeed) * exp(-vDist * .007);
  vec3 col = mix(vec3(.30, .17, .06), vec3(.16, .12, .34), vSeg);
  gl_FragColor = vec4(col * a * 1.6, a);
}
`
export const SKY_V = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`
// A tall dark space without walls: violet air, darker below, a pale glow high
// above where the wires vanish, and the faintest warm breath low down from the
// lamp. Smooth gradients only; nothing to read but depth.
export const SKY_F = /* glsl */`
varying vec3 vDir;
uniform float uGlow;
void main(){
  vec3 d = normalize(vDir);
  float up = clamp(d.y * .5 + .5, 0., 1.);
  vec3 col = mix(vec3(.006, .005, .016), vec3(.038, .028, .085), pow(up, 1.7));
  col += vec3(.30, .27, .48) * pow(max(d.y, 0.), 9.) * .55 * uGlow;
  col += vec3(.10, .055, .020) * exp(-abs(d.y + .28) * 4.5) * .7;
  col += vec3(.05, .035, .11) * exp(-abs(d.y - .12) * 7.) * .5;
  gl_FragColor = vec4(col, 1.);
}
`
export const FLOOR_V = /* glsl */`
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
export const FLOOR_F = /* glsl */`
varying vec3 vW;
uniform vec3 uLamp; uniform float uKick;
void main(){
  float r = length(vW.xz);
  vec3 col = mix(vec3(.020, .016, .042), vec3(.004, .004, .012), smoothstep(0., 150., r));
  float pool = exp(-pow(length(vW.xz - uLamp.xz) / 26., 2.));
  col += vec3(.34, .18, .055) * pool * (1. + .35 * uKick);
  float rings = .5 + .5 * sin(r * .55);
  col += vec3(.012, .010, .030) * rings * exp(-r * .02);
  float dist = length(cameraPosition - vW);
  col = mix(col, vec3(.016, .013, .038), clamp(1. - exp(-dist * .006), 0., .9));
  gl_FragColor = vec4(col, 1.);
}
`
export const GLOW_V = /* glsl */`
varying vec2 vUv;
uniform vec3 uLamp; uniform float uGlowSize;
void main(){
  vUv = uv * 2. - 1.;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w = uLamp + (right * vUv.x + up * vUv.y) * uGlowSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
export const GLOW_F = /* glsl */`
varying vec2 vUv;
uniform float uKick;
void main(){
  float r2 = dot(vUv, vUv);
  float core = exp(-r2 * 26.) * 3.4;
  float halo = exp(-r2 * 4.5) * .5;
  vec3 col = vec3(1.0, .58, .24) * (core + halo) * (1. + .5 * uKick);
  gl_FragColor = vec4(col, clamp(core + halo, 0., 1.));
}
`
export const DARK_V = /* glsl */`
varying vec3 vN; varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vN = mat3(modelMatrix) * normal; vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
export const DARK_F = /* glsl */`
varying vec3 vN; varying vec3 vW;
uniform vec3 uLamp;
void main(){
  vec3 N = normalize(vN);
  vec3 toLamp = uLamp - vW; float d = length(toLamp);
  float warm = clamp(dot(N, toLamp / max(d, .001)), 0., 1.) * 160. / (d * d + 40.);
  vec3 col = vec3(.008, .007, .020) + vec3(.5, .27, .10) * warm
    + vec3(.05, .04, .11) * clamp(N.y * .5 + .5, 0., 1.) * .6;
  gl_FragColor = vec4(col, 1.);
}
`
export const DUST_V = /* glsl */`
attribute float aSeed;
varying float vA;
uniform float uClock, uPx;
void main(){
  vec3 p = position;
  p.x += sin(uClock * .07 + aSeed * 17.) * 2.2;
  p.y += sin(uClock * .05 + aSeed * 29.) * 1.6;
  p.z += cos(uClock * .06 + aSeed * 23.) * 2.2;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, 1.);
  gl_PointSize = clamp(uPx * .09 / dist, 1., 5.);
  vA = exp(-dist * .008) * .5;
  gl_Position = projectionMatrix * mv;
}
`
export const DUST_F = /* glsl */`
varying float vA;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.;
  float a = exp(-dot(q, q) * 3.) * vA;
  gl_FragColor = vec4(vec3(.45, .38, .62) * a, a);
}
`
