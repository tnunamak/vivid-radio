// The solid things in the loom: dark polished wood for the shuttle and the
// somebody, the coloured thread on the pirn and trailing behind the
// shuttle, the lamp itself, and fibre dust near the light. No glow cards,
// no beams: light comes from the lamp and a cool wash from above.

export const WOOD_VERT = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

// uBase is the body's own colour (walnut, brass, deep violet cloth);
// uBrass raises the polished highlight. One lit edge from the lamp, one
// cool rim from above, so a dark hull reads against dark threads.
export const WOOD_FRAG = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
uniform float uLow, uLamp, uBrass, uGrain;
uniform vec3 uLampPos, uBase;
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float grain = 1. - uGrain * .20 + uGrain * .20 * sin(vUv.y * 220. + sin(vUv.x * 25.) * 2.2);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampLight = min(uLamp * 900. / (400. + lampDist * lampDist), 1.1);
  float diff = max(dot(n, lampDir), 0.);
  vec3 coolDir = normalize(vec3(-.3, .8, .4));
  float cool = max(dot(n, coolDir), 0.);
  vec3 halfDir = normalize(lampDir + viewDir);
  float spec = pow(max(dot(n, halfDir), 0.), 70.) * (.5 + 1.8 * uBrass);
  float rim = pow(1. - max(dot(n, viewDir), 0.), 3.);
  vec3 col = uBase * grain * (vec3(.16, .19, .34) * (.7 + .6 * uLow)
    + vec3(.30, .38, .62) * cool * .55
    + vec3(1.15, .66, .32) * lampLight * (.22 + .85 * diff));
  col += vec3(1.15, .72, .40) * spec * lampLight * .85;
  col += vec3(.35, .42, .70) * rim * .16 + vec3(.85, .48, .22) * rim * lampLight * .35;
  float dist = length(cameraPosition - vWorld);
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-dist * .0062));
  gl_FragColor = vec4(col, 1.);
}
`

// Thread wound on a spool or a rope: wraps shading round the body, lit by
// the lamp, its own colour held deep. uGlowAmt is how much of its colour
// it gives back as light; the pirn glows a little, the rope almost not.
export const SPOOL_VERT = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const SPOOL_FRAG = /* glsl */`
varying vec3 vWorld, vNormal;
varying vec2 vUv;
uniform float uLow, uLamp, uGlowAmt;
uniform vec3 uLampPos, uCol;
uniform vec2 uWrap;
void main(){
  vec3 n = normalize(vNormal);
  float wraps = .82 + .18 * sin(vUv.x * uWrap.x + vUv.y * uWrap.y + sin(vUv.x * 18.85) * 1.5);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  vec3 lampDir = toLamp / max(lampDist, .001);
  float lampLight = min(uLamp * 900. / (400. + lampDist * lampDist), 1.1);
  float diff = max(dot(n, lampDir), 0.);
  float cool = max(dot(n, normalize(vec3(-.3, .8, .4))), 0.);
  vec3 col = uCol * wraps * (vec3(.20, .24, .42) * (.7 + .6 * uLow)
    + vec3(.30, .38, .62) * cool * .5
    + vec3(1.15, .66, .32) * lampLight * (.25 + .8 * diff)
    + uGlowAmt);
  float dist = length(cameraPosition - vWorld);
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-dist * .0062));
  gl_FragColor = vec4(col, 1.);
}
`

// The weft trailing from the shuttle back to the selvedge it entered by:
// one round glowing thread, light side up, fibre edge, nothing wider.
export const TRAIL_VERT = /* glsl */`
varying vec2 vUv;
varying float vDist;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.);
  vDist = length(w.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const TRAIL_FRAG = /* glsl */`
varying vec2 vUv;
varying float vDist;
uniform vec3 uWeft;
uniform float uTrailAlpha;
void main(){
  float side = vUv.y * 2. - 1.;
  float roundness = sqrt(clamp(1. - side * side, 0., 1.));
  float shade = .40 + .85 * (.5 + .5 * side) * roundness;
  shade *= .92 + .08 * sin(vUv.x * 420.);
  vec3 col = uWeft * shade * 1.15;
  vec3 air = vec3(.010, .013, .038);
  col = mix(col, air, 1. - exp(-vDist * .0062));
  float alpha = (1. - smoothstep(.62, 1., abs(side))) * uTrailAlpha;
  if (alpha < .03) discard;
  gl_FragColor = vec4(col, alpha);
}
`

// The lamp itself: a small warm body, bright at its heart, darkening to
// its edge. It is the one source; there is no halo card around it.
export const LAMP_VERT = /* glsl */`
varying vec3 vWorld, vNormal;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vWorld = w.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const LAMP_FRAG = /* glsl */`
varying vec3 vWorld, vNormal;
uniform float uLamp, uTime;
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float facing = max(dot(n, viewDir), 0.);
  float flicker = .93 + .07 * sin(uTime * 11.) * sin(uTime * 5.7);
  vec3 col = vec3(1.55, .86, .38) * (0.35 + 1.9 * facing * facing) * uLamp * flicker;
  gl_FragColor = vec4(col, 1.);
}
`

// Fibre dust drifting near the lamp, blue-grey, never a milky cloud.
export const MOTE_VERT = /* glsl */`
attribute float aPhase;
varying float vFade;
uniform float uTime, uLow;
void main(){
  vec3 p = position;
  p.x += sin(uTime * .24 + aPhase * 6.2832) * 1.4;
  p.y += sin(uTime * .17 + aPhase * 12.0) * .9;
  p.z += cos(uTime * .13 + aPhase * 9.0) * 1.4;
  vec4 mv = viewMatrix * vec4(p, 1.);
  float dist = max(-mv.z, .1);
  gl_PointSize = clamp(70. / dist, 1., 4.);
  vFade = (.20 + .60 * uLow) * exp(-dist * .014);
  gl_Position = projectionMatrix * mv;
}
`

export const MOTE_FRAG = /* glsl */`
varying float vFade;
void main(){
  vec2 p = gl_PointCoord - .5;
  float a = clamp(1. - length(p) * 2., 0., 1.);
  gl_FragColor = vec4(vec3(.42, .46, .62) * a * vFade * .30, a * vFade * .42);
}
`
