// Shaders for pendulum, second round: one shared piece of physics, so the
// ball, its wire and the ribbon it trails can never disagree about where
// the weight is.
//
// The hall is now built for the wave. About twenty-four rows run away from
// us into the depth; in each row the phase steps evenly from ball to ball
// as it goes deeper (uStep, radians per ball), so the displacement along a
// row is a true wave whose wavelength shortens as uStep grows: a broad bow,
// one long serpent winding away above us, a snake, two alternating arms,
// and -- with a phase twist across the rows (uRowPhase) and the swing
// planes turning a little with depth (uFlower) -- a double spiral. When
// uStep reaches a full turn the balls in a row are in phase again and the
// serpent closes into one straight line, for a moment, before going on.
//
// aData = (wire length, ball radius, place along the row 0.. , row 0..23).
// Near balls hang low on long wires, far balls higher on shorter ones, so
// the rows climb as they recede and we always look up along them, never
// down. The swing is measured in metres (uAmp), the same for near and far,
// so the near balls stay house-sized and cross the picture while the far
// ones dissolve into the violet.
export const SWING = /* glsl */`
uniform float uPhi, uStep, uRowPhase, uAmp, uFlower, uDepth;
float phaseOf(vec4 data){
  return uPhi + uStep * data.z + uRowPhase * (data.w - 11.5);
}
vec3 centreOf(vec3 anchor, vec4 data, float ph){
  float s = data.z / uDepth;
  float th = (uAmp / data.x) * cos(ph);
  float psi = .12 + uFlower * (s * 1.35 + (data.w / 23. - .5) * .85);
  vec2 dir = vec2(cos(psi), sin(psi));
  return anchor + vec3(dir.x * sin(th), -cos(th), dir.y * sin(th)) * data.x;
}
`
export const BALL_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData;
varying vec3 vN; varying vec3 vW; varying float vS;
${SWING}
void main(){
  vec3 c = centreOf(aAnchor, aData, phaseOf(aData));
  vec3 w = c + position * aData.y;
  vN = position; vW = w; vS = aData.z / uDepth;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
// Polished bronze and glass: each ball is a true reflection of the place
// it hangs in -- the pale glow far above and far away, the warm lamp to one
// side, violet depth below -- with a dark belly, one sharp point of light
// from above and one from the lamp, and a colour that deepens with
// distance until the far balls are only violet beads in the haze. No two
// are alike, because no two reflect the lamp from the same place.
export const BALL_F = /* glsl */`
varying vec3 vN; varying vec3 vW; varying float vS;
uniform vec3 uLamp; uniform float uKick, uSnare, uGlow;
vec3 surround(vec3 r){
  vec3 col = mix(vec3(.012, .010, .032), vec3(.075, .058, .140),
    pow(clamp(r.y * .5 + .5, 0., 1.), 1.7));
  col += vec3(.62, .58, .82) * pow(max(r.y, 0.), 5.) * .85 * uGlow;   // glow above
  col += vec3(.48, .30, .16) * pow(max(dot(r, normalize(vec3(-.18, .38, -.91))), 0.), 7.) * .8;
  col += vec3(.20, .11, .035) * exp(-abs(r.y + .06) * 2.1) * .55;      // warm air, soft
  return col;
}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float mu = clamp(dot(N, V), 0., 1.);
  vec3 R = reflect(-V, N);
  vec3 col = surround(R) * mix(.5, 1.25, pow(1. - mu, 1.4));
  col *= mix(1.08, .52, vS);                                            // deeper far off
  float belly = 1. - smoothstep(-.65, .3, N.y);
  col *= 1. - .58 * belly;                                              // dark belly
  col += vec3(.038, .028, .070) * clamp(N.y * .5 + .5, 0., 1.) * (1. - .6 * vS);
  vec3 toLamp = uLamp - vW; float lampDist = length(toLamp);
  vec3 Ld = toLamp / max(lampDist, .001);
  float lampFall = 650. / (lampDist * lampDist + 90.);
  col += vec3(.58, .31, .11) * clamp(dot(N, Ld) * .5 + .5, 0., 1.) * lampFall * .5;
  vec3 Hl = normalize(Ld + V);
  col += vec3(2.1, 1.15, .45) * pow(max(dot(N, Hl), 0.), 160.) * lampFall * (1. + 1.4 * uKick);
  vec3 Ha = normalize(normalize(vec3(.15, .92, -.35)) + V);
  col += vec3(1.5, 1.45, 1.9) * pow(max(dot(N, Ha), 0.), 210.) * uGlow * (1. - .55 * vS);
  col += vec3(.55, .58, .92) * pow(1. - mu, 3.4) * (.30 + .45 * uSnare) * uGlow;
  float dist = length(cameraPosition - vW);
  float haze = clamp(1. - exp(-dist * .0105), 0., .93);
  col = mix(col, vec3(.052, .040, .105), haze);                         // dissolve in violet
  gl_FragColor = vec4(col, 1.);
}
`
export const WIRE_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData; attribute float aEnd;
varying float vEnd; varying float vDist; varying float vS;
${SWING}
void main(){
  vec3 c = centreOf(aAnchor, aData, phaseOf(aData));
  vec3 w = mix(aAnchor, c + vec3(0., aData.y * .85, 0.), aEnd);
  vEnd = aEnd; vDist = length(cameraPosition - w); vS = aData.z / uDepth;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
export const WIRE_F = /* glsl */`
varying float vEnd; varying float vDist; varying float vS;
uniform float uWire;
void main(){
  float a = uWire * (.05 + .38 * vEnd * vEnd) * exp(-vDist * .008) * (1. - .45 * vS);
  gl_FragColor = vec4(vec3(.46, .42, .68) * a, a);
}
`
// The ribbon a ball trails: a soft short wake laid along the arc it has
// just travelled, narrower than the ball, feathered across its width so
// there is no sheet and no edge. Amber on the one side of the swing, pale
// blue on the other, so the serpent shines as a ribbon of two colours and
// the two arms can be told apart. Every ball carries one; far off they
// merge into the glow of the wave itself.
export const TRAIL_V = /* glsl */`
attribute vec3 aAnchor; attribute vec4 aData; attribute vec2 aSeg;
varying vec2 vSeg; varying float vSide; varying float vSpeed; varying float vDist;
uniform float uTrailLen;
${SWING}
void main(){
  float ph = phaseOf(aData) - aSeg.x * uTrailLen;
  vec3 c = centreOf(aAnchor, aData, ph);
  float th = (uAmp / aData.x) * cos(ph);
  float s = aData.z / uDepth;
  float psi = .12 + uFlower * (s * 1.35 + (aData.w / 23. - .5) * .85);
  vec3 radial = vec3(cos(psi) * sin(th), -cos(th), sin(psi) * sin(th));
  vec3 w = c + radial * aSeg.y * aData.y * .62 * (1. - aSeg.x * .4);
  vSeg = aSeg;
  vSide = cos(ph);
  vSpeed = abs(sin(ph));
  vDist = length(cameraPosition - w);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`
export const TRAIL_F = /* glsl */`
varying vec2 vSeg; varying float vSide; varying float vSpeed; varying float vDist;
uniform float uTrail;
void main(){
  float across = 1. - abs(vSeg.y);
  float a = uTrail * pow(1. - vSeg.x, 1.9) * across * across
    * (.18 + .82 * vSpeed) * exp(-vDist * .009);
  vec3 col = mix(vec3(.34, .48, .85), vec3(.95, .55, .18),
    smoothstep(-.45, .45, vSide));
  gl_FragColor = vec4(col * a * 1.35, a);
}
`
export const SKY_V = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`
// Only depth: violet air deepening below, a pale glow high and far away
// where the rows vanish, and the faintest warm breath toward the lamp.
// Smooth gradients only -- no bands, no floor, no horizon, nothing with a
// straight edge anywhere behind the balls.
export const SKY_F = /* glsl */`
varying vec3 vDir;
uniform float uGlow;
void main(){
  vec3 d = normalize(vDir);
  float up = clamp(d.y * .5 + .5, 0., 1.);
  vec3 col = mix(vec3(.010, .009, .028), vec3(.052, .040, .105), pow(up, 1.8));
  col += vec3(.34, .30, .55) * pow(max(dot(d, normalize(vec3(-.05, .52, -.85))), 0.), 5.) * .75 * uGlow;
  col += vec3(.16, .09, .03) * pow(max(dot(d, normalize(vec3(-.35, .10, -.93))), 0.), 9.) * .8;
  col += vec3(.05, .04, .12) * pow(max(d.y, 0.), 7.) * .7 * uGlow;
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
  float core = exp(-r2 * 26.) * 3.2;
  float halo = exp(-r2 * 4.5) * .45;
  vec3 col = vec3(1.0, .58, .24) * (core + halo) * (1. + .45 * uKick);
  gl_FragColor = vec4(col, clamp(core + halo, 0., 1.));
}
`
// The hanging platform, its lamp stand and the somebody beside the lamp:
// nearly silhouette, warmed on the lamp side, rimmed pale from above.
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
uniform vec3 uLamp; uniform float uGlow;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 toLamp = uLamp - vW; float d = length(toLamp);
  float warm = clamp(dot(N, toLamp / max(d, .001)), 0., 1.) * 130. / (d * d + 30.);
  float rim = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  vec3 col = vec3(.010, .009, .026) + vec3(.55, .29, .10) * warm
    + vec3(.07, .055, .14) * clamp(N.y * .5 + .5, 0., 1.) * .8
    + vec3(.30, .32, .55) * rim * .35 * uGlow;
  float dist = length(cameraPosition - vW);
  col = mix(col, vec3(.040, .032, .085), clamp(1. - exp(-dist * .008), 0., .85));
  gl_FragColor = vec4(col, 1.);
}
`
// The platform's own hanging wires, fading up out of the picture.
export const LINE_V = /* glsl */`
varying float vY; varying float vDist;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vY = position.y; vDist = length(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
export const LINE_F = /* glsl */`
varying float vY; varying float vDist;
void main(){
  float a = .34 * exp(-vDist * .008) * clamp(1. - (vY + 52.) / 70., .15, 1.);
  gl_FragColor = vec4(vec3(.48, .44, .70) * a, a);
}
`
export const DUST_V = /* glsl */`
attribute float aSeed;
varying float vA;
uniform float uClock, uPx;
void main(){
  vec3 p = position;
  p.x += sin(uClock * .07 + aSeed * 17.) * 2.0;
  p.y += sin(uClock * .05 + aSeed * 29.) * 1.4;
  p.z += cos(uClock * .06 + aSeed * 23.) * 2.0;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, 1.);
  gl_PointSize = clamp(uPx * .08 / dist, 1., 4.);
  vA = exp(-dist * .009) * .4;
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
