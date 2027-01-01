// Shaders for the muqarnas dome. Linear light throughout: deep blue dusk,
// turquoise / cobalt / old gold glaze, one warm lamp, morning behind the cells.
export const CELL_VERT = `
attribute vec4 aCell;   // angle, tier, ring radius, ring height
attribute vec4 aInfo;   // cell width, cell height, cell depth, turn rate
attribute vec4 aMisc;   // tilt, colour index, open delay, petal amount
uniform float uOpen, uTurn, uCrown, uMode;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
varying vec4 vMisc; varying float vOpen; varying float vTier;
void main(){
  vUv = uv; vMisc = aMisc; vTier = aCell.y;
  float openAmt = smoothstep(aMisc.z, aMisc.z + .22, uOpen);
  vOpen = openAmt;
  float ang = aCell.x + uTurn * aInfo.w;
  vec3 radial = vec3(cos(ang), 0., sin(ang));
  vec3 tangent = vec3(-sin(ang), 0., cos(ang));
  float tilt = aMisc.x + uCrown * aMisc.w * 1.15;
  vec3 yAxis = normalize(vec3(0., 1., 0.) - radial * tilt);
  vec3 zAxis = normalize(cross(yAxis, tangent));
  vec3 p; vec3 n = normal;
  if (uMode > .5) {
    // The coloured glass at the back of the niche, behind the hollow.
    p = vec3(position.x * aInfo.x * .97, position.y * aInfo.y, aInfo.z * .94);
    n = vec3(0., 0., -1.);
  } else {
    p = vec3(position.x * aInfo.x, position.y * aInfo.y, position.z * aInfo.z);
    // The back of the cell folds up and away like an eyelid when it opens.
    float hinge = .42 * aInfo.y;
    if (p.y > hinge) {
      float a = openAmt * 1.92;
      float ca = cos(a), sa = sin(a);
      float dy = p.y - hinge;
      p = vec3(p.x, hinge + dy * ca - p.z * sa, dy * sa + p.z * ca);
      n = vec3(n.x, n.y * ca - n.z * sa, n.y * sa + n.z * ca);
    }
  }
  vec3 centre = radial * aCell.z + vec3(0., aCell.w, 0.);
  vWorld = centre + tangent * p.x + yAxis * p.y + zAxis * p.z;
  vNormal = normalize(tangent * n.x + yAxis * n.y + zAxis * n.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`

export const CELL_FRAG = `
uniform float uClimb, uLamp, uKick, uGather, uOpen;
uniform vec3 uLampPos;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
varying vec4 vMisc; varying float vOpen; varying float vTier;
vec3 glaze(float k){
  if (k < .5) return vec3(.015, .20, .19);        // turquoise
  if (k < 1.5) return vec3(.012, .045, .26);      // cobalt
  if (k < 2.5) return vec3(.34, .20, .045);       // old gold
  return vec3(.008, .10, .14);                    // deep teal
}
void main(){
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  vec3 base = glaze(vMisc.y);
  // Fine star-and-stem tile pattern, averaged away with distance.
  vec2 q = vUv * vec2(6., 8.);
  float stem = .5 + .5 * sin(q.x * 3.14159 + sin(q.y * 3.14159) * 1.4);
  float star = pow(.5 + .5 * cos((q.x + q.y) * 3.14159), 6.)
             + pow(.5 + .5 * cos((q.x - q.y) * 3.14159), 6.);
  float fine = exp(-dist * .028);
  float pattern = mix(1., .78 + .34 * stem + .30 * star, fine);
  // Sharp glazed edges: a bright rim where the hollow turns away.
  float rim = pow(1. - abs(dot(n, viewDir)), 3.);
  float hollow = sin(vUv.y * 3.14159) * (1. - abs(vUv.x * 2. - 1.));
  vec3 col = base * pattern * (.16 + .30 * hollow);
  col += vec3(.010, .022, .055) * (.35 + .65 * hollow);      // deep blue dusk
  // The one lamp, far below: warm light with true falloff.
  vec3 toLamp = uLampPos - vWorld;
  float lampDist = length(toLamp);
  float lampHit = max(0., dot(n, toLamp / max(lampDist, .001)));
  col += vec3(1., .55, .20) * base * 3.2 * lampHit * uLamp
       / (1. + lampDist * lampDist * .0016);
  // In the verse the lamp light climbs a tier with each phrase; cells answer.
  float climbOff = (vTier / 11. - uClimb) * 4.2;
  float climbBand = exp(-climbOff * climbOff);
  col += base * climbBand * (.55 + .8 * uKick) * (1. - uGather * .9) * (1. - uOpen);
  // Morning spill around the opening eyelid.
  col += vec3(1., .62, .28) * rim * vOpen * .55;
  col += base * rim * (.25 + .45 * uKick * (1. - uGather));
  gl_FragColor = vec4(col, 1.);
}`

export const GLASS_FRAG = `
uniform float uLamp, uKick, uGather;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
varying vec4 vMisc; varying float vOpen; varying float vTier;
vec3 glassColour(float k){
  if (k < .5) return vec3(.05, .85, .72);
  if (k < 1.5) return vec3(.10, .22, 1.05);
  if (k < 2.5) return vec3(1.15, .62, .14);
  return vec3(.04, .45, .55);
}
void main(){
  vec3 gc = glassColour(vMisc.y);
  // Thin coloured glass with dark leading: an eight-point star in each cell.
  vec2 q = (vUv - vec2(.5, .46)) * vec2(2., 1.7);
  float r = length(q);
  float a = atan(q.y, q.x + .00001);
  float starEdge = .34 + .16 * cos(a * 8.);
  float leading = (1. - smoothstep(.012, .035, abs(r - starEdge)))
                + (1. - smoothstep(.01, .03, abs(r - .72)))
                + (1. - smoothstep(.008, .025, abs(sin(a * 4.)) * r));
  float centre = exp(-r * r * 7.);
  vec3 closed = gc * .035 + vec3(.004, .010, .030);
  vec3 lit = gc * (1.15 + 1.5 * centre) + vec3(1., .72, .38) * centre * .8;
  vec3 col = mix(closed, lit, vOpen);
  col *= 1. - clamp(leading, 0., 1.) * .82;
  col += gc * uKick * .05 * (1. - uGather);
  gl_FragColor = vec4(col, 1.);
}`

export const SKY_FRAG = `
uniform float uOpen, uCrown, uGather;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
void main(){
  vec3 d = normalize(vWorld);
  float up = clamp(d.y, -1., 1.);
  vec3 dusk = mix(vec3(.012, .030, .085), vec3(.002, .006, .028),
                  smoothstep(-.1, .8, up));
  dusk += vec3(.05, .10, .13) * exp(-abs(up - .06) * 7.) * .5;
  vec3 morning = mix(vec3(.42, .30, .16), vec3(.55, .48, .34),
                     smoothstep(0., .9, up));
  morning += vec3(1.1, .72, .34) * pow(max(0., up), 6.) * .9;
  vec3 col = mix(dusk, morning, uCrown);
  col *= 1. - uGather * .45 * (1. - uOpen);
  gl_FragColor = vec4(col, 1.);
}`

export const FLOOR_FRAG = `
uniform float uOpen, uTurn, uLamp, uKick, uGather;
uniform vec3 uLampPos;
varying vec3 vWorld;
void main(){
  vec2 p = vWorld.xz;
  float r = length(p);
  float a = atan(p.y, p.x + .00001) + uTurn * .35;
  // Dark polished stone: broad rings and sixteen-fold inlay, mostly calm.
  float rings = .5 + .5 * sin(r * 1.35);
  float inlay = pow(.5 + .5 * cos(a * 16.), 18.) * smoothstep(4., 14., r)
              * (1. - smoothstep(38., 58., r));
  vec3 col = vec3(.006, .010, .024) * (.7 + .5 * rings);
  col += vec3(.02, .05, .06) * inlay;
  // The lamp mirrored in the stone, one long trembling streak.
  vec2 lp = uLampPos.xz;
  float streak = exp(-abs(p.x - lp.x) * .55) * exp(-max(0., lp.y - p.y) * .05)
               * step(p.y, lp.y + 2.);
  col += vec3(1., .52, .18) * streak * .16 * uLamp;
  float pool = exp(-dot(p - lp, p - lp) * .045);
  col += vec3(1., .55, .22) * pool * .30 * uLamp;
  // Coloured stars lie on the floor once the dome opens.
  float star = pow(.5 + .5 * cos(a * 12. + r * .55), 24.)
             * pow(.5 + .5 * sin(r * .85), 8.);
  vec3 starCol = mix(vec3(.03, .55, .48), vec3(.75, .42, .10),
                     .5 + .5 * sin(a * 3.));
  col += starCol * star * uOpen * .85 * smoothstep(6., 20., r)
       * (1. - smoothstep(44., 62., r));
  col += vec3(.35, .22, .10) * uOpen * exp(-r * .035) * .35;
  col *= 1. - uGather * .3 * (1. - uOpen);
  gl_FragColor = vec4(col, 1.);
}`

export const BAND_VERT = `
attribute float aTurnRate;
uniform float uTurn;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
void main(){
  float ang = uTurn * aTurnRate;
  float ca = cos(ang), sa = sin(ang);
  vec3 p = vec3(position.x * ca - position.z * sa, position.y,
                position.x * sa + position.z * ca);
  vec3 n = vec3(normal.x * ca - normal.z * sa, normal.y,
                normal.x * sa + normal.z * ca);
  vWorld = p; vNormal = n; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`

export const BAND_FRAG = `
uniform float uLamp, uOpen, uGather;
uniform vec3 uLampPos;
varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUv;
void main(){
  vec3 n = normalize(vNormal);
  vec3 toLamp = uLampPos - vWorld;
  float d = length(toLamp);
  float hit = max(0., dot(n, toLamp / max(d, .001)));
  vec3 col = vec3(.10, .065, .018) * (.25 + .75 * hit * uLamp * 2.2
           / (1. + d * d * .0016));
  col += vec3(.008, .018, .045);
  float trim = smoothstep(.46, .5, abs(vUv.y - .5));
  col += vec3(.30, .18, .04) * trim * (.3 + .7 * uOpen);
  col *= 1. - uGather * .35 * (1. - uOpen);
  gl_FragColor = vec4(col, 1.);
}`

export const PLAIN_FRAG = `
uniform vec3 uColour; uniform float uLamp, uOpen;
uniform vec3 uLampPos;
varying vec3 vWorld; varying vec3 vNormal;
void main(){
  vec3 n = normalize(vNormal);
  vec3 toLamp = uLampPos - vWorld;
  float d = length(toLamp);
  float hit = max(0., dot(n, toLamp / max(d, .001)));
  vec3 col = uColour * (.10 + 1.5 * hit * uLamp / (1. + d * d * .02));
  col += vec3(.006, .014, .038) + vec3(.10, .07, .03) * uOpen * max(0., n.y);
  gl_FragColor = vec4(col, 1.);
}`

export const GLOW_FRAG = `
uniform float uLamp, uKick;
varying vec2 vUv;
void main(){
  vec2 q = vUv - .5;
  float r = length(q) * 2.;
  float core = exp(-r * r * 9.);
  float halo = exp(-r * 3.2) * .35;
  vec3 col = vec3(1., .58, .22) * (core * 3.4 + halo) * uLamp
           * (1. + uKick * .35);
  gl_FragColor = vec4(col, 1.);
}`

export const BEAM_VERT = `
attribute vec4 aBeam;   // angle, length scale, width, phase
uniform float uOpen, uTime;
varying vec2 vUv; varying float vFade;
void main(){
  vUv = uv;
  float ang = aBeam.x + sin(uTime * .05 + aBeam.w) * .02;
  vec3 radial = vec3(cos(ang), 0., sin(ang));
  // A soft sheet of dusty light falling from the crown toward the floor.
  float along = position.y + .5;              // 0 at floor, 1 at crown
  vec3 top = radial * 7. + vec3(0., 80., 0.);
  vec3 foot = radial * (30. + 14. * aBeam.y) + vec3(0., 0., 0.);
  vec3 centre = mix(foot, top, along);
  vec3 side = vec3(-sin(ang), 0., cos(ang));
  vec3 p = centre + side * position.x * aBeam.z * (1.6 - along);
  vFade = uOpen * sin(along * 3.14159);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`

export const BEAM_FRAG = `
varying vec2 vUv; varying float vFade;
void main(){
  float beamOff = (vUv.x - .5) * 3.4;
  float across = exp(-beamOff * beamOff);
  vec3 col = vec3(1., .68, .34) * across * vFade * .16;
  gl_FragColor = vec4(col, 1.);
}`

export const BIRD_VERT = `
attribute vec4 aBird;   // phase, orbit radius, height, speed
uniform float uTime, uCrown;
varying float vShade;
void main(){
  float ang = aBird.x + uTime * aBird.w;
  vec3 centre = vec3(cos(ang) * aBird.y,
                     aBird.z + sin(uTime * .4 + aBird.x * 7.) * 1.6,
                     sin(ang) * aBird.y);
  vec3 fwd = normalize(vec3(-sin(ang), 0., cos(ang)) * sign(aBird.w));
  vec3 side = normalize(cross(vec3(0., 1., 0.), fwd));
  float flap = sin(uTime * 5.2 + aBird.x * 23.);
  float grow = smoothstep(0., .35, uCrown);
  vec3 p = centre + (fwd * position.z * 1.5 + side * position.x * 2.6
         + vec3(0., 1., 0.) * (abs(position.x) * flap * 1.1 + position.y))
         * grow;
  vShade = uCrown * (.75 + .25 * flap);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`

export const BIRD_FRAG = `
varying float vShade;
void main(){
  gl_FragColor = vec4(vec3(.85, .80, .70) * vShade * .8, 1.);
}`
