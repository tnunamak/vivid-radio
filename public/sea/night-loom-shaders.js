// Shaders for the loom: the hall air, the warp threads, and the woven rows.
// No sheet surfaces anywhere: every visible thing is a round thread with a
// light side, a dark side and a fibre edge, or a solid body. One warm lamp
// is the only warm source in the quiet; after the release the cloth itself
// gives light back onto the threads round it. Linear light throughout.

export const BG_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`

export const BG_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uLow, uLamp, uClothIn;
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
  // The woven picture lights the air behind and round it, a warm breath
  // high in the frame, strongest toward the moon side.
  vec3 toCloth = normalize(vec3(10., 30., -58.) - cameraPosition);
  float cg = max(dot(d, toCloth), 0.);
  col += (vec3(.30, .19, .07) * pow(cg, 9.) + vec3(.05, .10, .11) * pow(cg, 3.)) * uClothIn * .55;
  // The lamp is a source, not a fog: a small warm heart, a short falloff.
  vec3 toLamp = normalize(uLampPos - cameraPosition);
  float g = max(dot(d, toLamp), 0.);
  col += vec3(1.15, .60, .24) * (pow(g, 1400.) * 2.2 + pow(g, 180.) * .22 + pow(g, 24.) * .028) * uLamp;
  gl_FragColor = vec4(col, 1.);
}
`

// One warp thread is a ribbon whose width is a thread's width, shaded round
// across it. position.x is the side (-1..1), position.y runs 0 at the near
// end, behind the eye, to 1 at the far point every thread runs to. In the
// quiet single threads are plucked: one lights along its length and trembles.
// On the release the layers part and every thread bends to run into the top
// or bottom edge of the cloth, across its whole width.
export const WARP_VERT = /* glsl */`
attribute float aS;
attribute float aLayer;
attribute float aPhase;
attribute float aTone;
attribute float aPluck;
varying float vSide, vTone, vPhase, vDist, vQ, vPluck;
varying vec3 vWorld;
uniform float uTime, uOpen, uWave, uRing, uGather, uClothGrow;
uniform float uPluckSlot, uPluckAge, uPluckAmt;
void main(){
  float q = position.y;
  vec3 nearP = vec3(aS * 40., 2. + aLayer * (12. + 7. * abs(aS)) + (aTone - .5) * 3., 66.);
  vec3 farP = vec3(aS * 3.2, 24. + aLayer * 1.7, -172.);
  vec3 p = mix(nearP, farP, q);
  // The mouth: in the middle distance the two layers part, one rising over
  // the weave, one sinking under it, slowly and heavily.
  float bz = (p.z + 58.) / 44.;
  float bell = exp(-bz * bz);
  p.y += aLayer * uOpen * 9. * bell;
  // And the warp runs into the cloth: near the cloth plane every thread is
  // drawn to its place along the top edge (upper layer) or the bottom edge
  // (lower layer), so the edges are held by a fringe of real threads.
  float ez = (p.z + 58.) / 17.;
  float edgeBell = exp(-ez * ez) * uClothGrow;
  vec3 edgeP = vec3(aS * 47., aLayer > 0. ? 48.6 : 3.4, -58.);
  p = mix(p, edgeP, edgeBell * .88);
  // Verse waves travel through the layers; the breath draws them taut.
  float still = 1. - uGather * .92;
  p.y += sin(p.z * .085 - uTime * 2. + aPhase * 6.2832 + aS * 2.2) * .34 * uWave * still * (.35 + .65 * bell);
  p.x += sin(p.z * .06 + uTime * 1.25 + aPhase * 6.2832) * .14 * uWave * still;
  // A ringing thread trembles sideways, small and fast, after a low note.
  float ringSel = step(.97, aPhase);
  p.x += sin(p.z * 1.2 - uTime * 17. + aPhase * 40.) * .04 * uRing * ringSel;
  // The plucked thread: it shivers along its whole length, most in the
  // middle, dying away over a few seconds.
  float plucked = (1. - step(.5, abs(aPluck - uPluckSlot))) * uPluckAmt;
  float shiver = plucked * exp(-uPluckAge * 1.1) * sin(3.14159 * q);
  p.x += sin(q * 46. - uPluckAge * 34.) * .22 * shiver;
  p.y += cos(q * 38. - uPluckAge * 29.) * .13 * shiver;
  vPluck = plucked;
  // Face the ribbon to the eye, a thread wide and no wider, near or far.
  // The plucked thread swells a little where the light runs along it.
  vec3 dirN = normalize(farP - nearP);
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 cr = cross(dirN, toCam / max(dist, .001));
  float cl = length(cr);
  vec3 sideDir = vec3(1., 0., 0.);
  if (cl > .05) sideDir = cr / cl;
  float pulseAt = fract(uPluckAge * .42);
  float pulseOff = (q - pulseAt) * 5.5;
  float swell = 1. + 1.6 * plucked * exp(-pulseOff * pulseOff) * exp(-uPluckAge * .8);
  float halfW = (.030 + dist * .00022) * swell;
  p += sideDir * position.x * halfW;
  vSide = position.x; vTone = aTone; vPhase = aPhase; vDist = dist; vQ = q; vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
`

export const WARP_FRAG = /* glsl */`
varying float vSide, vTone, vPhase, vDist, vQ, vPluck;
varying vec3 vWorld;
uniform float uTime, uRing, uLow, uLamp, uClothIn, uPluckAge, uPluckSlot;
uniform vec3 uLampPos;
void main(){
  float across = clamp(1. - vSide * vSide, 0., 1.);
  float roundness = sqrt(across);
  // Blue and violet wool and silk, a few threads silver-blue. Never beige.
  vec3 base = mix(vec3(.07, .10, .30), vec3(.18, .07, .32), vTone);
  base = mix(base, vec3(.26, .32, .48), step(.90, vTone) * .85);
  float twist = .84 + .16 * sin(vWorld.z * 2.2 + vSide * 3.2 + vPhase * 6.2832);
  float fuzz = (1. - roundness) * (1. - roundness);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampLight = min(uLamp * 700. / (500. + lampDist * lampDist), .85);
  vec3 col = base * (vec3(.30, .36, .62) * (.70 + .50 * uLow) + vec3(1.10, .62, .30) * lampLight);
  col *= (.32 + .88 * roundness) * twist;
  col += vec3(.10, .12, .24) * fuzz * (.25 + lampLight);
  // The cloth's own light falls on the threads round it: warm from the moon
  // side above, teal from the hills below, fading with distance from the
  // woven rectangle. Threads in front of it catch the most.
  vec2 rectD = vec2(max(abs(vWorld.x) - 48., 0.),
    max(max(4. - vWorld.y, vWorld.y - 48.), 0.));
  float clothNear = exp(-length(rectD) * .055) * smoothstep(-96., -58., vWorld.z);
  vec3 clothLight = mix(vec3(.05, .16, .15), vec3(.42, .27, .10),
    clamp((vWorld.y - 4.) / 44., 0., 1.));
  col += clothLight * clothNear * uClothIn * (.25 + .75 * roundness) * .8;
  // Single threads ring after low notes: a pale pulse runs their length.
  float ringSel = step(.97, vPhase);
  float ringPos = fract(vWorld.z * .010 - uTime * .30 + vPhase * 7.);
  float ringOff = (ringPos - .5) * 7.;
  col += vec3(.85, .62, .30) * exp(-ringOff * ringOff) * ringSel * uRing * (.30 + .70 * roundness) * .8;
  // The plucked thread lights along its length, one by one with the notes:
  // blue, then rose, then gold, the light running from the eye into the
  // depth and the whole thread holding a fading afterglow.
  float slotKind = mod(uPluckSlot, 3.);
  vec3 pluckCol = vec3(.30, .48, 1.05);
  if (slotKind > 1.5) pluckCol = vec3(1.05, .68, .22);
  else if (slotKind > .5) pluckCol = vec3(1.02, .34, .48);
  float pulseAt = fract(uPluckAge * .42);
  float pulseOff = (vQ - pulseAt) * 5.5;
  float run = exp(-pulseOff * pulseOff);
  float afterglow = .30 * exp(-uPluckAge * .75);
  col += pluckCol * vPluck * (run * 1.35 + afterglow) * (.35 + .65 * roundness);
  // Calm and dark in the lower middle, behind her bell.
  float calmMask = (1. - smoothstep(9., 16., abs(vWorld.x))) * (1. - smoothstep(2., 6., vWorld.y)) * smoothstep(-110., -70., vWorld.z);
  col *= 1. - .55 * calmMask;
  // Behind the woven picture the warp gives way to the rows.
  float clothMask = (1. - smoothstep(44., 50., abs(vWorld.x))) * smoothstep(2., 6., vWorld.y)
    * (1. - smoothstep(44., 50., vWorld.y)) * (1. - smoothstep(-72., -56., vWorld.z)) * uClothIn;
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0062));
  float alpha = (1. - smoothstep(.55, 1., abs(vSide))) * smoothstep(4., 9., vDist)
    * (1. - smoothstep(170., 225., vDist) * .6) * (1. - .65 * calmMask) * (1. - .60 * clothMask);
  alpha = max(alpha, vPluck * run * .9);
  if (alpha < .03) discard;
  gl_FragColor = vec4(col, alpha);
}
`

// The woven picture is rows, and each row is one round thread laid across
// the warp: instanced ribbons a thread tall with a gap of dark between
// them, light on top, dark underneath, fibre at the edge, warp crossings
// bumping along the length. The cloth is the event: 96 wide, 44 tall,
// beyond the frame on a phone, bending and sinking in the middle like
// real cloth held only by the warp at its edges. Rows run in behind the
// shuttle from the middle line upward, band by band, each row a little
// behind the one below it. At rest it is wound away downward into a roll.
export const CLOTH_VERT = /* glsl */`
attribute float aRow;
varying vec2 vUv;
varying float vSide, vRow, vDist, vRoll;
varying vec3 vWorld;
uniform float uTime, uRows, uBandLo, uClose, uBeat, uWind, uLow, uClothGrow;
void main(){
  float x = position.x * 48.;
  float v = aRow / 62.;
  float y = 4. + aRow * .71 + position.y * .30;
  // The newest band starts loose and closes up behind the shuttle.
  float bandK = clamp(aRow - uBandLo + 1., 0., 21.);
  y += bandK * .13 * (1. - uClose);
  // The beat home: rows settle with a small shock that dies down the cloth.
  y -= uBeat * .16 * exp(-max(uRows - aRow, 0.) * .30);
  // Real cloth: it bows toward the eye and sinks in the middle, pinned at
  // the edges where the warp runs into it, breathing slowly with the song.
  float acrossK = 1. - position.x * position.x;
  float hangK = sin(3.14159 * clamp(v, 0., 1.));
  float bow = acrossK * hangK * uClothGrow;
  y -= bow * (1.5 + .5 * uLow);
  float z = -58. + bow * (5.5 + 1.2 * sin(uTime * .45 + position.x * 2.2));
  z += sin(position.x * 5.2 + uTime * .55 + v * 4.) * .35 * bow;
  z += sin(x * 7.85 + aRow * 3.14159) * .05;
  // Wound away downward at rest: a front travels from the top edge down,
  // and everything above it wraps into a growing roll that hangs at the
  // front, turning toward the eye as it takes the cloth in.
  float front = mix(52., 1., uWind);
  vRoll = 0.;
  if (y > front && uWind > .001) {
    float d = y - front;
    float rollR = 1.1 + 2.6 * sqrt(uWind);
    float ang = d / rollR;
    float rEff = max(rollR - ang * .10, .35);
    y = front - rollR + rEff * cos(ang);
    z = z + rEff * sin(ang) + rollR * .35;
    vRoll = clamp(ang / 6.2832, 0., 1.);
  }
  vec4 wp = modelMatrix * vec4(x, y, z, 1.);
  vUv = vec2(position.x * .5 + .5, v);
  vSide = position.y; vRow = aRow; vWorld = wp.xyz;
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const CLOTH_FRAG = /* glsl */`
varying vec2 vUv;
varying float vSide, vRow, vDist, vRoll;
varying vec3 vWorld;
uniform float uTime, uRows, uBandLo, uRevealU, uRevealDir, uLow, uLamp;
uniform float uClothFade, uLive, uClimb;
uniform vec3 uLampPos, uWeft;
float hash21(vec2 p){
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main(){
  if (vRow > uRows) discard;
  // In the band being laid, each row runs in behind the shuttle's lit
  // edge, the higher rows a little behind the lower, so the front of the
  // weaving is a diagonal and the picture grows row by row.
  float inBand = step(uBandLo, vRow) * step(vRow, uBandLo + 20.5);
  float rowDelay = clamp((vRow - uBandLo) / 21., 0., 1.) * .34;
  float front = clamp(uRevealU * 1.34 - rowDelay, 0., 1.);
  if (inBand > .5) {
    float behind = uRevealDir > 0. ? step(vUv.x, front) : step(front, vUv.x);
    if (behind < .5) discard;
  }
  // The picture: hills in five deep blues and greens, a large warm moon
  // climbing, a flight of birds, a river carrying the moon. Sky first:
  // indigo low, violet high, a few gold stars that are really threads.
  vec3 col = mix(vec3(.045, .07, .22), vec3(.15, .07, .29), smoothstep(.42, 1., vUv.y));
  col = mix(col, vec3(.10, .16, .30), smoothstep(.30, .55, vUv.y) * .55);
  vec2 cell = vec2(floor(vUv.x * 190.), vRow);
  float starH = hash21(cell);
  float star = step(.994, starH) * smoothstep(.55, .75, vUv.y);
  col += vec3(.85, .62, .28) * star * (.35 + .65 * pow(.5 + .5 * sin(uTime * 1.7 + starH * 60.), 4.));
  // The moon, large and warm. After six seconds it climbs, slowly, and
  // the light it throws on the sky threads climbs with it.
  float moonY = .74 + uClimb * .13;
  vec2 pM = vec2((vUv.x - .62) * 96., (vUv.y - moonY) * 44.);
  float moonD = length(pM);
  float moon = 1. - smoothstep(10.2, 10.9, moonD);
  vec3 moonCol = mix(vec3(.72, .50, .24), vec3(.92, .72, .42),
    clamp(.5 - pM.x * .018 + pM.y * .012, 0., 1.));
  moonCol *= .92 + .08 * sin(pM.x * .55 + sin(pM.y * .8) * 1.6) * sin(pM.y * .45);
  col = mix(col, moonCol, moon);
  col += vec3(.55, .36, .14) * exp(-max(moonD - 10.5, 0.) * .16) * .38;
  // A flight of birds. Still in the picture at first; once it lives they
  // fly from thread to thread, hopping row to row as they cross.
  float birdMask = 0.;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float bx = .16 + fi * .052 + uLive * .011 * (1. + fi * .04);
    bx = fract(bx);
    float hop = floor(uLive * 1.4 + fi * 2.7);
    float by = .80 - fi * .016 + (fract(hop * .37) - .5) * .035;
    by = floor(by * 62.) / 62. + .008;
    vec2 bp = vec2((vUv.x - bx) * 96., (vUv.y - by) * 44.);
    float flap = sin(uTime * (5. + fi * .35) + fi * 1.9) * .45 * clamp(uLive, 0., 1.);
    float wingD = abs(length(vec2(abs(bp.x) * 1.05, (bp.y + abs(bp.x) * (.30 + flap)) * 2.1)) - 1.55);
    float bird = exp(-wingD * wingD * 1.1) + exp(-(bp.x * bp.x / .8 + bp.y * bp.y / .30));
    birdMask = max(birdMask, clamp(bird, 0., 1.));
  }
  col = mix(col, vec3(.03, .04, .13), birdMask * .88);
  col += vec3(.80, .55, .24) * birdMask * moon * .18;
  // Five ridges, five deep blues and greens, nearer darker and greener.
  float r1 = .60 + .045 * sin(vUv.x * 7. + 1.1) + .022 * sin(vUv.x * 19.);
  float r2 = .49 + .05 * sin(vUv.x * 9. + 3.7) + .02 * sin(vUv.x * 23. + 2.);
  float r3 = .38 + .05 * sin(vUv.x * 11. + .6);
  float r4 = .27 + .045 * sin(vUv.x * 13. + 5.2);
  float r5 = .15 + .04 * sin(vUv.x * 15. + 2.4);
  col = mix(col, vec3(.04, .17, .30), 1. - smoothstep(r1 - .010, r1 + .010, vUv.y));
  col = mix(col, vec3(.03, .22, .30), 1. - smoothstep(r2 - .010, r2 + .010, vUv.y));
  col = mix(col, vec3(.02, .24, .24), 1. - smoothstep(r3 - .010, r3 + .010, vUv.y));
  col = mix(col, vec3(.015, .19, .17), 1. - smoothstep(r4 - .010, r4 + .010, vUv.y));
  col = mix(col, vec3(.01, .13, .13), 1. - smoothstep(r5 - .010, r5 + .010, vUv.y));
  // A tree line on the nearest ridge: small dark firs, thread by thread.
  float treeH = hash21(vec2(floor(vUv.x * 260.), 7.));
  float treeTop = r5 + .012 + treeH * .030;
  float trees = (1. - smoothstep(treeTop - .006, treeTop + .006, vUv.y))
    * smoothstep(r5 - .05, r5 - .01, vUv.y) * step(.45, treeH);
  col = mix(col, vec3(.005, .06, .07), trees * .8);
  // The river winds down through the hills to the bottom edge, carrying
  // the moon in broken gold dashes that drift once the picture lives.
  float riverC = .55 + .13 * sin(vUv.y * 8.5 + 1.3) + .05 * sin(vUv.y * 21.);
  float riverW = .018 + .075 * clamp((.42 - vUv.y) / .42, 0., 1.);
  float riverD = abs(vUv.x - riverC);
  float river = (1. - smoothstep(riverW * .7, riverW, riverD)) * (1. - smoothstep(.40, .46, vUv.y));
  col = mix(col, vec3(.03, .14, .24), river * .92);
  float dash = step(.55, fract(vRow * .5 + hash21(vec2(floor(vUv.x * 300.), vRow)) * .8
    - uLive * .22));
  float moonPath = exp(-riverD * riverD * 900.) * river;
  col += vec3(.95, .66, .28) * moonPath * dash * (.55 + .45 * uClimb);
  col += vec3(.25, .42, .55) * river * pow(.5 + .5 * sin(vUv.x * 900. + vRow * 3.14159), 6.) * .5;
  // Thread light: round across the row, lit from above, dark underneath,
  // warp crossings along it, fine fibre streaks in it. Gold threads glint
  // as the light moves, sparsely, more of them near the moon.
  float roundness = sqrt(clamp(1. - vSide * vSide, 0., 1.));
  float shade = .40 + .82 * (.5 + .5 * vSide) * roundness;
  shade *= .80 + .20 * sin(vUv.x * 1508. + vRow * 3.14159);
  shade *= .94 + .06 * sin(vUv.x * 4200. + vRow * 23.);
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampLight = min(uLamp * 700. / (500. + lampDist * lampDist), .85);
  col *= shade * (vec3(.46, .52, .78) * (.78 + .45 * uLow) + vec3(1.10, .62, .30) * lampLight * .65);
  float glintH = hash21(vec2(floor(vUv.x * 240.), vRow * 1.7));
  float glint = step(.986, glintH)
    * pow(.5 + .5 * sin(uTime * 2.3 + glintH * 90. + vUv.x * 9.), 10.);
  col += vec3(1.0, .72, .30) * glint * (.25 + .75 * exp(-moonD * .05)) * roundness;
  // The row just laid still holds the shuttle's colour at the reveal
  // front, and the front itself is a lit edge running across the cloth.
  float freshOff = (vUv.x - front) * 26.;
  col += uWeft * inBand * exp(-freshOff * freshOff) * .55;
  col += vec3(1.05, .74, .36) * inBand * exp(-freshOff * freshOff * 2.6) * .8;
  // Inside the roll the cloth is in shadow, turn under turn.
  col *= 1. - vRoll * .55;
  vec3 air = mix(vec3(.006, .008, .026), vec3(.014, .018, .048), clamp(uLow, 0., 1.));
  col = mix(col, air, 1. - exp(-vDist * .0062));
  float alpha = (1. - smoothstep(.78, 1., abs(vSide))) * uClothFade;
  if (alpha < .03) discard;
  gl_FragColor = vec4(col, alpha);
}
`
