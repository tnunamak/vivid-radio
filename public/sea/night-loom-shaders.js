// Shaders for the loom hall: warp ribbons, the far tone of two thread sheets,
// the woven cloth, dark polished wood, and the hall air itself. One warm lamp
// far inside is the light everything answers to; a cool wash from above keeps
// the undyed wool readable in the quiet. Linear light throughout.

export const BG_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

export const BG_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uTime, uLow, uOpen, uLamp;
uniform vec3 uLampPos;
void main(){
  vec3 d = normalize(vDir);
  float up = clamp(d.y * .5 + .5, 0., 1.);
  // A hall with no horizon: indigo depth above, near-black below where she hangs.
  vec3 col = mix(vec3(.002, .003, .010), vec3(.016, .022, .052), pow(up, 1.6));
  col += vec3(.020, .026, .050) * exp(-abs(d.y - .10) * 5.5) * (.55 + .45 * uLow);
  // Tens of thousands of threads far away, averaged into tone: fine vertical
  // striations that converge with depth and never resolve into single lines.
  float az = atan(d.x, -d.z);
  float lines = .5 + .5 * sin(az * 240. + sin(az * 23.) * 2.2);
  float sheetBand = exp(-abs(d.y - .16) * 3.4) + .7 * exp(-abs(d.y + .02) * 4.5);
  col += vec3(.034, .037, .046) * lines * sheetBand * (1. - smoothstep(.12, .55, abs(az))) * (.5 + .5 * uLow);
  // The lamp, far inside, is the one warm place; it is there from the first second.
  vec3 toLamp = normalize(uLampPos - cameraPosition);
  float g = max(dot(d, toLamp), 0.);
  col += vec3(1.15, .62, .26) * (pow(g, 900.) * 2.6 + pow(g, 90.) * .30 + pow(g, 9.) * .045) * uLamp;
  // When the shed opens, a breath of madder air spills from between the sheets.
  col += vec3(.16, .030, .038) * uOpen * exp(-abs(d.y - .05) * 4.2) * (1. - smoothstep(.1, .8, abs(az)));
  gl_FragColor = vec4(col, 1.);
}
`

// One warp thread is a ribbon: position.x is the side (-1..1), position.y runs
// 0 at the near end to 1 far inside. Instances carry their place across the
// hall, which sheet they belong to, and their own tone and ringing fate.
export const WARP_VERT = /* glsl */`
attribute float aX;
attribute float aSheet;
attribute float aPhase;
attribute float aTone;
varying float vSide, vZ, vTone, vPhase, vSheet, vDist;
varying vec3 vWorld;
uniform float uTime, uOpen, uWave, uRing, uGather;
void main(){
  float seg = position.y;
  float z = 74. - 266. * pow(seg, 1.32);
  float centre = 7.2 + max(-z, 0.) * .020;
  // Two sheets cross far inside, where the lamp is: near us one sheet lies
  // above the other, beyond the crossing they have traded places.
  float crossOff = aSheet * 2.7 * tanh((-80. - z) / 52.);
  // The shed: between the cloth fell and the far frames the sheets part,
  // one rising, one sinking, and the shuttle will pass between them.
  float shedP = smoothstep(-112., -74., z) * (1. - smoothstep(-36., -16., z));
  float y = centre + crossOff + aSheet * uOpen * 5.0 * shedP;
  // Verse waves travel through the sheets; the breath draws them taut and still.
  float still = 1. - uGather * .92;
  y += sin(z * .105 - uTime * 2.1 + aX * .045 + aPhase * 6.2832) * .38 * uWave * still * (.35 + .65 * shedP);
  float x = aX + sin(z * .07 + uTime * 1.3 + aPhase * 6.2832) * .16 * uWave * still;
  // A ringing thread trembles sideways, small and fast, after a low note.
  float ringSel = step(.965, aPhase);
  x += sin(z * 1.35 - uTime * 19. + aPhase * 40.) * .045 * uRing * ringSel;
  vec3 p = vec3(x, y, z);
  float dist = length(p - cameraPosition);
  // Ribbons widen a hair with distance so far threads hold their tone
  // instead of breaking into flicker; near ones stay fine.
  float w = .020 + dist * .00038;
  p.x += position.x * w;
  p.y += position.x * w * .18 * aSheet;
  vSide = position.x; vZ = z; vTone = aTone; vPhase = aPhase; vSheet = aSheet; vDist = dist;
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const WARP_FRAG = /* glsl */`
varying float vSide, vZ, vTone, vPhase, vSheet, vDist;
varying vec3 vWorld;
uniform float uTime, uOpen, uRing, uLow, uLamp;
uniform vec3 uLampPos;
void main(){
  float across = clamp(1. - vSide * vSide, 0., 1.);
  float roundness = sqrt(across);
  // Undyed wool and silk: silver-grey, a few threads warmer, a few indigo-dark.
  vec3 base = mix(vec3(.30, .31, .34), vec3(.46, .43, .38), vTone);
  base = mix(base, vec3(.10, .12, .24), step(.93, vTone) * .8);
  // Twist: a slow spiral shading along the length, and fuzz at the edges
  // that catches light where the round body turns away.
  float twist = .82 + .18 * sin(vZ * 2.4 + vSide * 3.2 + vPhase * 6.2832);
  float fuzz = pow(1. - roundness, 2.) * .5;
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampLight = uLamp * 520. / (60. + lampDist * lampDist);
  vec3 col = base * (vec3(.10, .12, .20) * (.7 + .6 * uLow) + vec3(1.25, .72, .36) * lampLight);
  col *= (.35 + .85 * roundness) * twist;
  col += vec3(.55, .50, .44) * fuzz * (.10 + lampLight * .8);
  // Single threads ring: a bright pulse runs their whole length and dies.
  float ringSel = step(.965, vPhase);
  float pulsePos = fract(vZ * .010 - uTime * .30 + vPhase * 7.);
  float pulseOff = (pulsePos - .5) * 7.;
  float pulse = exp(-pulseOff * pulseOff);
  col += vec3(1.35, .95, .45) * pulse * ringSel * uRing * (.35 + .65 * roundness);
  // The opened shed lets warm air between the sheets; inner faces take it.
  col += vec3(.30, .07, .06) * uOpen * .18 * roundness;
  vec3 air = mix(vec3(.010, .014, .034), vec3(.030, .034, .062), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0075));
  float alpha = clamp(across * 1.6, 0., 1.) * (1. - smoothstep(150., 215., vDist) * .55);
  if (alpha < .04) discard;
  gl_FragColor = vec4(col, alpha);
}
`

// The far tone of each sheet: one broad surface per sheet carrying fine
// stripes across its width, so the hall reads as tens of thousands of threads
// even where single ribbons would be thinner than a pixel.
export const SHEET_VERT = /* glsl */`
attribute float aSheet;
varying vec2 vUv;
varying float vSheet, vDist;
varying vec3 vWorld;
uniform float uTime, uOpen, uWave;
void main(){
  float seg = uv.y;
  float z = 70. - 262. * pow(seg, 1.30);
  float centre = 7.2 + max(-z, 0.) * .020;
  float crossOff = aSheet * 2.7 * tanh((-80. - z) / 52.);
  float shedP = smoothstep(-112., -74., z) * (1. - smoothstep(-36., -16., z));
  float y = centre + crossOff + aSheet * uOpen * 5.0 * shedP;
  y += sin(z * .105 - uTime * 2.1 + position.x * .045) * .38 * uWave * (.35 + .65 * shedP);
  vec3 p = vec3(position.x, y, z);
  vUv = uv; vSheet = aSheet; vWorld = p;
  vDist = length(p - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const SHEET_FRAG = /* glsl */`
varying vec2 vUv;
varying float vSheet, vDist;
varying vec3 vWorld;
uniform float uLow, uLamp, uOpen;
uniform vec3 uLampPos;
void main(){
  float stripes = .5 + .5 * sin(vUv.x * 2600. + sin(vUv.x * 90.) * 3.);
  stripes = mix(.5, stripes, exp(-vDist * .018));
  float lampDist = length(uLampPos - vWorld);
  float lampLight = uLamp * 520. / (60. + lampDist * lampDist);
  vec3 col = vec3(.34, .35, .38) * (vec3(.10, .12, .20) * (.7 + .6 * uLow) + vec3(1.25, .72, .36) * lampLight);
  col *= .68 + .32 * stripes;
  vec3 air = mix(vec3(.010, .014, .034), vec3(.030, .034, .062), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0075));
  float edge = smoothstep(0., .10, vUv.x) * (1. - smoothstep(.90, 1., vUv.x));
  float alpha = .13 * edge * smoothstep(6., 42., vDist) * (1. - smoothstep(150., 210., vDist) * .6);
  gl_FragColor = vec4(col, alpha);
}
`

