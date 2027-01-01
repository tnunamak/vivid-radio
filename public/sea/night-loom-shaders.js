// Shaders for the loom: the hall air, the warp threads, and the woven rows.
// There are no sheet surfaces anywhere: every visible thing is a round
// thread with a light side, a dark side and a fibre edge, or a solid body.
// One warm lamp far inside is the only warm source; the rest is night
// violet and blue. Linear light throughout, nothing near white in bulk.

export const BG_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

export const BG_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uLow, uLamp;
uniform vec3 uLampPos;
void main(){
  vec3 d = normalize(vDir);
  float up = clamp(d.y * .5 + .5, 0., 1.);
  // Deep violet below where she hangs, indigo above. No band, no horizon.
  vec3 col = mix(vec3(.003, .002, .009), vec3(.013, .017, .048), pow(up, 1.7));
  // Far threads averaged into tone, running to the one point the warp
  // converges on, high in the picture. Faint enough to stay air.
  vec2 rel = vec2(atan(d.x, -d.z + .001), atan(d.y, -d.z + .001)) - vec2(0., .096);
  float ang = atan(rel.y, rel.x);
  float lines = .5 + .5 * sin(ang * 210. + sin(ang * 17.) * 1.6);
  float radial = exp(-length(rel) * 2.6) * smoothstep(.015, .10, length(rel));
  col += vec3(.010, .013, .034) * lines * radial * (.55 + .45 * uLow);
  // The lamp is a source, not a fog: a small warm heart, a short falloff.
  vec3 toLamp = normalize(uLampPos - cameraPosition);
  float g = max(dot(d, toLamp), 0.);
  col += vec3(1.15, .60, .24) * (pow(g, 1400.) * 2.2 + pow(g, 180.) * .22 + pow(g, 24.) * .028) * uLamp;
  gl_FragColor = vec4(col, 1.);
}
`

// One warp thread is a ribbon whose width is a thread's width, shaded round
// across it. position.x is the side (-1..1), position.y runs 0 at the near
// end, behind the eye, to 1 at the far point every thread runs to. Instances
// carry their place across the hall, which layer they belong to (above or
// below the eye), and their own tone and ringing fate.
export const WARP_VERT = /* glsl */`
attribute float aS;
attribute float aLayer;
attribute float aPhase;
attribute float aTone;
varying float vSide, vTone, vPhase, vDist;
varying vec3 vWorld;
uniform float uTime, uOpen, uWave, uRing, uGather;
void main(){
  float q = position.y;
  vec3 nearP = vec3(aS * 38., 2. + aLayer * (11. + 7. * abs(aS)) + (aTone - .5) * 3., 64.);
  vec3 farP = vec3(aS * 3.2, 22. + aLayer * 1.7, -168.);
  vec3 p = mix(nearP, farP, q);
  // The mouth: in the middle distance the two layers part, one rising over
  // the weave, one sinking under it, slowly and heavily. Near the eye and
  // at the far point they stay where they were, so nothing jumps.
  float bz = (p.z + 64.) / 46.;
  float bell = exp(-bz * bz);
  p.y += aLayer * uOpen * 11. * bell;
  // Verse waves travel through the layers; the breath draws them taut.
  float still = 1. - uGather * .92;
  p.y += sin(p.z * .085 - uTime * 2. + aPhase * 6.2832 + aS * 2.2) * .34 * uWave * still * (.35 + .65 * bell);
  p.x += sin(p.z * .06 + uTime * 1.25 + aPhase * 6.2832) * .14 * uWave * still;
  // A ringing thread trembles sideways, small and fast, after a low note.
  float ringSel = step(.97, aPhase);
  p.x += sin(p.z * 1.2 - uTime * 17. + aPhase * 40.) * .04 * uRing * ringSel;
  // Face the ribbon to the eye, a thread wide and no wider, near or far.
  vec3 dirN = normalize(farP - nearP);
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 cr = cross(dirN, toCam / max(dist, .001));
  float cl = length(cr);
  vec3 sideDir = vec3(1., 0., 0.);
  if (cl > .05) sideDir = cr / cl;
  float halfW = .030 + dist * .00022;
  p += sideDir * position.x * halfW;
  vSide = position.x; vTone = aTone; vPhase = aPhase; vDist = dist; vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const WARP_FRAG = /* glsl */`
varying float vSide, vTone, vPhase, vDist;
varying vec3 vWorld;
uniform float uTime, uRing, uLow, uLamp, uClothIn;
uniform vec3 uLampPos;
void main(){
  float across = clamp(1. - vSide * vSide, 0., 1.);
  float roundness = sqrt(across);
  // Blue and violet wool and silk, a few threads silver-blue. Never beige.
  vec3 base = mix(vec3(.07, .10, .30), vec3(.18, .07, .32), vTone);
  base = mix(base, vec3(.26, .32, .48), step(.90, vTone) * .85);
  // Twist along the length, and a fine fibre edge where the body turns away.
  float twist = .84 + .16 * sin(vWorld.z * 2.2 + vSide * 3.2 + vPhase * 6.2832);
  float fuzz = (1. - roundness) * (1. - roundness);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampLight = min(uLamp * 700. / (500. + lampDist * lampDist), .85);
  vec3 col = base * (vec3(.30, .36, .62) * (.70 + .50 * uLow) + vec3(1.10, .62, .30) * lampLight);
  col *= (.32 + .88 * roundness) * twist;
  col += vec3(.10, .12, .24) * fuzz * (.25 + lampLight);
  // Single threads ring: a pale pulse runs their length and dies.
  float ringSel = step(.97, vPhase);
  float pulsePos = fract(vWorld.z * .010 - uTime * .30 + vPhase * 7.);
  float pulseOff = (pulsePos - .5) * 7.;
  col += vec3(.85, .62, .30) * exp(-pulseOff * pulseOff) * ringSel * uRing * (.30 + .70 * roundness) * .8;
  // Calm and dark in the lower middle, behind her bell.
  float calmMask = (1. - smoothstep(9., 16., abs(vWorld.x))) * (1. - smoothstep(2., 6., vWorld.y)) * smoothstep(-110., -70., vWorld.z);
  col *= 1. - .55 * calmMask;
  // Behind the woven picture the warp gives way to the rows.
  float clothMask = (1. - smoothstep(24., 29., abs(vWorld.x))) * smoothstep(3., 6., vWorld.y)
    * (1. - smoothstep(26., 31., vWorld.y)) * (1. - smoothstep(-84., -68., vWorld.z)) * uClothIn;
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0062));
  float alpha = (1. - smoothstep(.55, 1., abs(vSide))) * smoothstep(4., 9., vDist)
    * (1. - smoothstep(170., 225., vDist) * .6) * (1. - .65 * calmMask) * (1. - .60 * clothMask);
  if (alpha < .03) discard;
  gl_FragColor = vec4(col, alpha);
}
`

// The woven picture is rows, and each row is one round thread laid across
// the warp: instanced ribbons a thread tall with a gap of dark between
// them, light on top, dark underneath, fibre at the edge, and the warp
// crossings bumping along its length. Rows appear behind the shuttle, band
// by band, and close up as each pass completes.
export const CLOTH_VERT = /* glsl */`
attribute float aRow;
varying vec2 vUv;
varying float vSide, vRow, vDist;
varying vec3 vWorld;
uniform float uTime, uRows, uBandLo, uClose, uBeat;
void main(){
  float x = position.x * 27.;
  float y = 5. + aRow * .55 + position.y * .24;
  // The newest band starts loose and closes up behind the shuttle.
  float bandK = clamp(aRow - uBandLo + 1., 0., 14.);
  y += bandK * .16 * (1. - uClose);
  // The beat home: rows settle with a small shock that dies down the cloth.
  y -= uBeat * .14 * exp(-max(uRows - aRow, 0.) * .35);
  y -= (1. - position.x * position.x) * .30;
  float z = -78. + sin(position.x * 4.5 + uTime * .6) * .12 + sin(x * 13.96 + aRow * 3.14159) * .045;
  vec4 wp = modelMatrix * vec4(x, y, z, 1.);
  vUv = vec2(position.x * .5 + .5, aRow / 41.);
  vSide = position.y; vRow = aRow; vWorld = wp.xyz;
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const CLOTH_FRAG = /* glsl */`
varying vec2 vUv;
varying float vSide, vRow, vDist;
varying vec3 vWorld;
uniform float uRows, uBandLo, uRevealU, uRevealDir, uLow, uLamp, uClothFade;
uniform vec3 uLampPos, uWeft;
void main(){
  if (vRow > uRows) discard;
  // In the band being laid, a row exists only behind the shuttle's tail.
  float inBand = step(uBandLo, vRow) * step(vRow, uBandLo + 13.5);
  if (inBand > .5) {
    float behind = uRevealDir > 0. ? step(vUv.x, uRevealU) : step(uRevealU, vUv.x);
    if (behind < .5) discard;
  }
  // The picture: a moon over hills in six deep colours, with a bird
  // crossing the moon. Indigo sky, violet upper air, bone-gold moon,
  // teal and deep green-blue hills, madder foreground.
  vec3 col = mix(vec3(.05, .06, .20), vec3(.16, .07, .28), smoothstep(.45, 1., vUv.y));
  vec2 pM = vec2((vUv.x - .62) * 54., (vUv.y - .68) * 22.6);
  float moonD = length(pM);
  float moon = 1. - smoothstep(6.2, 6.7, moonD);
  col = mix(col, vec3(.80, .63, .34), moon);
  float wingD = abs(length(vec2(abs(pM.x) * 1.15, (pM.y + .4) * 2.2)) - 3.4);
  float bird = exp(-wingD * wingD * 1.4) * smoothstep(-.4, .6, pM.y)
    + exp(-(pM.x * pM.x / 1.4 + pM.y * pM.y / .55));
  col = mix(col, vec3(.04, .05, .16), clamp(bird, 0., 1.) * moon * .85);
  float ridge1 = .40 + .055 * sin(vUv.x * 9. + 1.2) + .03 * sin(vUv.x * 23.);
  float ridge2 = .26 + .05 * sin(vUv.x * 13. + 4.1);
  float ridge3 = .12 + .035 * sin(vUv.x * 17. + 2.3);
  col = mix(col, vec3(.03, .20, .20), 1. - smoothstep(ridge1 - .012, ridge1 + .012, vUv.y));
  col = mix(col, vec3(.02, .12, .16), 1. - smoothstep(ridge2 - .012, ridge2 + .012, vUv.y));
  col = mix(col, vec3(.34, .07, .10), 1. - smoothstep(ridge3 - .012, ridge3 + .012, vUv.y));
  // Thread light: round across the row, lit from above, dark underneath,
  // warp crossings along it, fine fibre streaks in it.
  float roundness = sqrt(clamp(1. - vSide * vSide, 0., 1.));
  float shade = .42 + .78 * (.5 + .5 * vSide) * roundness;
  shade *= .82 + .18 * sin(vUv.x * 754. + vRow * 3.14159);
  shade *= .94 + .06 * sin(vUv.x * 2600. + vRow * 23.);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampLight = min(uLamp * 700. / (500. + lampDist * lampDist), .85);
  col *= shade * (vec3(.42, .48, .72) * (.75 + .45 * uLow) + vec3(1.10, .62, .30) * lampLight * .7);
  // The row just laid still holds the shuttle's colour at the reveal edge.
  float freshOff = (vUv.x - uRevealU) * 16.;
  col += uWeft * inBand * exp(-freshOff * freshOff) * .30;
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0062));
  float alpha = (1. - smoothstep(.78, 1., abs(vSide))) * uClothFade;
  if (alpha < .03) discard;
  gl_FragColor = vec4(col, alpha);
}
`
