// Shared light for the shaft: one unbroken passage of hours up the wall, and the
// stair's own geometry, so steps, ribbon, rail and people all peel together.
export const COMMON = /* glsl */`
uniform float uTime, uPeel, uCounter, uHour, uKick, uSnare, uSwell, uHelix, uPeople;
const float TAU = 6.2831853;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
// The hour at a height: deep night, blue morning, gold, rose evening, night again,
// one soft passage over 144 metres (eight storeys), never a hard band.
vec3 hourCol(float y){
  float t = fract(y / 144.);
  vec3 c = mix(vec3(.010, .018, .052), vec3(.085, .145, .270), smoothstep(.06, .25, t));
  c = mix(c, vec3(.460, .300, .125), smoothstep(.33, .50, t));
  c = mix(c, vec3(.400, .165, .150), smoothstep(.58, .75, t));
  c = mix(c, vec3(.010, .018, .052), smoothstep(.83, 1., t));
  return c;
}
float sunAmt(float y){
  float t = fract(y / 144.);
  float d = min(abs(t - .50), 1. - abs(t - .50));
  return .10 + .90 * exp(-d * d * 26.);
}
float sunSide(float y){ return sin(fract(y / 144.) * TAU); } // east in the morning, west at rose
float nightAmt(float y){
  float t = fract(y / 144.);
  return 1. - smoothstep(.08, .30, min(t, 1. - t));
}
vec3 hazeCol(float y){ return hourCol(y) * .62 + vec3(.004, .006, .014); }
vec3 applyHaze(vec3 col, float dist, float y){
  float f = 1. - exp(-dist * .0042);
  return mix(col, hazeCol(y), f * .88);
}
vec3 rotY(vec3 p, float a){
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
float bandSign(float y){ return mod(floor(y / 18.), 2.) < .5 ? 1. : -1.; }
// Where the stair is: against the wall at rest, a double screw round the middle
// when peeled. y is height along the stair, side 0 or 1 (the two strands).
float stairTheta(float y, float side){
  return side * 3.14159265 + y * .1745329 + uHelix; // one turn per 36 m of rise
}
float stairRadius(){ return mix(77., 31., uPeel); }
float stairWidth(){ return mix(13., 9.5, uPeel); }
vec3 stairPoint(float y, float side, float across){
  float th = stairTheta(y, side);
  float r = stairRadius() + across * stairWidth() * .5;
  return vec3(cos(th) * r, y, sin(th) * r);
}
`

export const WALL_VERT = /* glsl */`
${COMMON}
attribute float aBand;
varying vec3 vLocal; varying float vDist; varying float vY;
void main(){
  vLocal = position; vY = position.y;
  vec3 p = rotY(position, aBand * uCounter);
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

export const WALL_FRAG = /* glsl */`
${COMMON}
varying vec3 vLocal; varying float vDist; varying float vY;
float archShape(vec2 q, float w, float h){
  // q: cell coords, x in [-.5,.5], y in [0,1] of a storey. Returns 1 inside the arch.
  float spring = h - w * .5;
  float body = step(abs(q.x), w * .5) * step(q.y, spring) * step(0., q.y);
  float head = step(length(vec2(q.x, max(q.y - spring, 0.))), w * .5) * step(spring, q.y);
  return max(body, head);
}
void main(){
  float th = atan(vLocal.z, vLocal.x);
  float col = (th / TAU + .5) * 28.;
  float storey = vY / 18.;
  vec2 cell = vec2(fract(col) - .5, fract(storey));
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase), side = sunSide(yPhase);
  // Pale limestone, ashlar joints, a little weathering that is not noise-like.
  float stone = .82 + .18 * vnoise(vec2(col * 3.1, storey * 5.7));
  float joint = 1. - smoothstep(.0, .012, abs(fract(storey * 6.) - .5) - .47)
              + 1. - smoothstep(.0, .010, abs(fract(col * 2. + floor(storey * 6.) * .5) - .5) - .475);
  vec3 base = vec3(.62, .57, .48) * stone * (1. - .16 * clamp(joint, 0., 1.));
  // Light of the hour falls across the wall from one side; piers catch it.
  float facing = .55 + .45 * cos(th - side * 1.2);
  vec3 colr = base * (hour * 1.35 + vec3(.030, .034, .045)) * (.45 + .75 * sun * facing);
  // The arch itself: a true recess. Its shadow is the same arch thrown sideways
  // by the hour's sun; the lit jamb is the side the light comes from.
  float open_ = archShape(cell, .60, .80);
  vec2 shifted = cell - vec2(side * .085 * sun, -.012);
  float shadowShape = archShape(shifted, .60, .80);
  float litJamb = open_ * (1. - shadowShape);
  vec3 recess = base * hour * .30 + vec3(.002, .003, .008);
  // A smaller inner arch, glowing with the hour beyond it, or lamplit at night.
  float inner = archShape(cell - vec2(0., .035), .40, .64);
  float night = nightAmt(yPhase);
  vec3 beyond = hour * (1.15 + 1.5 * sun) + vec3(1.9, 1.05, .38) * night * .55;
  recess = mix(recess, beyond * .8, inner * .85);
  // Arch moulding: two pale rings standing proud of the wall.
  float ring1 = archShape(cell, .68, .845) - open_;
  float ring2 = archShape(cell, .76, .885) - archShape(cell, .68, .845);
  colr = mix(colr, recess, open_);
  colr += base * hour * litJamb * (1.6 * sun + .25);
  colr = mix(colr, base * (hour * 1.7 + vec3(.05)) * (.6 + .6 * sun), clamp(ring1, 0., 1.) * .8);
  colr = mix(colr, base * (hour * 1.25 + vec3(.03)) * (.5 + .5 * sun), clamp(ring2, 0., 1.) * .7);
  // Gallery shadow under every storey, and a cornice line above the arches.
  float under = (1. - smoothstep(.0, .10, cell.y)) * .55;
  float cornice = 1. - smoothstep(.0, .012, abs(cell.y - .925) - .012);
  colr *= 1. - under;
  colr += base * hour * cornice * (.8 + sun);
  // The shaft has no top or bottom: far storeys dissolve into their own hour.
  float farAmt = smoothstep(150., 265., abs(vY));
  colr = mix(colr, hazeCol(yPhase) * 1.15, farAmt * .92);
  colr = applyHaze(colr, vDist, yPhase);
  gl_FragColor = vec4(colr, 1.);
}`

// Ledges, balustrades and piers: plain limestone geometry, lit by its hour.
export const STONE_VERT = /* glsl */`
${COMMON}
attribute float aBand;
varying vec3 vLocal; varying vec3 vNorm; varying float vDist; varying float vY;
void main(){
  vLocal = position; vY = position.y; vNorm = normal;
  vec3 p = rotY(position, aBand * uCounter);
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const STONE_FRAG = /* glsl */`
${COMMON}
varying vec3 vLocal; varying vec3 vNorm; varying float vDist; varying float vY;
void main(){
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase);
  float top = clamp(vNorm.y, 0., 1.);
  float under = clamp(-vNorm.y, 0., 1.);
  float grain = .86 + .14 * vnoise(vLocal.xz * .35 + vLocal.y);
  vec3 base = vec3(.60, .55, .46) * grain;
  vec3 colr = base * (hour * 1.4 + vec3(.028, .032, .042)) * (.38 + .85 * sun * (.35 + .65 * top));
  colr *= 1. - under * .72;
  colr = mix(colr, hazeCol(yPhase), smoothstep(150., 265., abs(vY)) * .9);
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`
export const BALUSTER_FRAG = /* glsl */`
${COMMON}
varying vec3 vLocal; varying vec3 vNorm; varying float vDist; varying float vY;
void main(){
  float th = atan(vLocal.z, vLocal.x);
  float slots = fract((th / TAU + .5) * 28. * 13.);
  float rail = step(.78, fract(vY / 1.4));
  if (rail < .5 && slots > .52) discard; // turned balusters, gaps between
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  vec3 base = vec3(.55, .50, .42);
  vec3 colr = base * (hour * 1.35 + vec3(.026, .030, .040)) * (.4 + .8 * sunAmt(yPhase));
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`

// Piers between the arches, instanced; they turn with their storey band.
export const PIER_VERT = /* glsl */`
${COMMON}
attribute vec4 aPlace; // theta, y (centre), seed, unused
varying vec3 vNorm; varying float vDist; varying float vY; varying float vSeed;
void main(){
  float th = aPlace.x, y = aPlace.y;
  vY = y; vSeed = aPlace.z;
  vec3 radial = vec3(cos(th), 0., sin(th));
  vec3 tangent = vec3(-sin(th), 0., cos(th));
  // A pier with a capital: widen near the top of its storey.
  float cap = smoothstep(.30, .48, position.y) * .35;
  vec3 local = radial * (position.x * (3.2 + cap)) + vec3(0., position.y * 17.4, 0.)
             + tangent * (position.z * (2.6 + cap * 2.2));
  vNorm = radial * normal.x + vec3(0., normal.y, 0.) + tangent * normal.z;
  vec3 p = radial * 87.6 + vec3(0., y, 0.) + local;
  p = rotY(p, bandSign(y) * uCounter);
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const PIER_FRAG = /* glsl */`
${COMMON}
varying vec3 vNorm; varying float vDist; varying float vY; varying float vSeed;
void main(){
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase), side = sunSide(yPhase);
  vec3 n = normalize(vNorm);
  float lit = .35 + .65 * clamp(dot(n, normalize(vec3(side, .55, .35))), 0., 1.);
  vec3 base = vec3(.63, .58, .49) * (.88 + .12 * vSeed);
  vec3 colr = base * (hour * 1.45 + vec3(.030, .034, .045)) * (.35 + .95 * sun * lit);
  colr = mix(colr, hazeCol(yPhase), smoothstep(150., 265., abs(vY)) * .9);
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`

// The steps themselves, instanced boxes placed by the stair formula.
export const STEP_VERT = /* glsl */`
${COMMON}
attribute vec4 aInfo; // y along stair, side, seed, unused
varying vec3 vNorm; varying float vDist; varying float vY; varying float vSeed; varying vec3 vLocal;
void main(){
  float y = aInfo.x, side = aInfo.y;
  vY = y; vSeed = aInfo.z; vLocal = position;
  float th = stairTheta(y, side);
  vec3 radial = vec3(cos(th), 0., sin(th));
  vec3 tangent = vec3(-sin(th), 0., cos(th));
  float tread = stairRadius() * .0332; // arc of one step, shrinks as it peels
  vec3 local = radial * (position.x * stairWidth())
             + vec3(0., position.y * .62, 0.)
             + tangent * (position.z * tread * 1.06);
  // The ribbon twists a little as it comes loose, like a peel leaving the wall.
  float twist = uPeel * .38 * sin(y * .045 + side * 3.14159);
  local = rotY(local, twist * .35) + vec3(0., twist * position.x * 2.2, 0.);
  vNorm = radial * normal.x + vec3(0., normal.y, 0.) + tangent * normal.z;
  vec3 p = stairPoint(y, side, 0.) + local;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const STEP_FRAG = /* glsl */`
${COMMON}
varying vec3 vNorm; varying float vDist; varying float vY; varying float vSeed; varying vec3 vLocal;
void main(){
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase);
  vec3 n = normalize(vNorm);
  float top = clamp(n.y, 0., 1.), under = clamp(-n.y, 0., 1.);
  float worn = .84 + .16 * vnoise(vec2(vSeed * 40., vLocal.x * 3.));
  vec3 base = vec3(.66, .60, .50) * worn;
  vec3 colr = base * (hour * 1.5 + vec3(.032, .036, .048)) * (.34 + 1.0 * sun * (.3 + .7 * top));
  colr *= 1. - under * .78;
  // A pale worn nosing on each tread edge catches the hour; the kick only glints it.
  float nosing = smoothstep(.38, .5, vLocal.z) * top;
  colr += vec3(.30, .26, .20) * nosing * (.25 + .75 * sun) * (1. + uKick * .8);
  colr = mix(colr, hazeCol(yPhase), smoothstep(150., 265., abs(vY)) * .9);
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`

// The ribbon under the steps, and its handrail: parametric strips.
export const RIBBON_VERT = /* glsl */`
${COMMON}
attribute vec4 aInfo; // y, side, across (-1..1), up (0 top skin, 1 rail height)
varying float vDist; varying float vY; varying float vAcross; varying float vUp;
void main(){
  float y = aInfo.x, side = aInfo.y;
  vY = y; vAcross = aInfo.z; vUp = aInfo.w;
  vec3 p = stairPoint(y, side, aInfo.z);
  p.y += aInfo.w * 1.15 - .34;
  float twist = uPeel * .38 * sin(y * .045 + side * 3.14159);
  p.y += twist * aInfo.z * 2.2;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const RIBBON_FRAG = /* glsl */`
${COMMON}
varying float vDist; varying float vY; varying float vAcross; varying float vUp;
void main(){
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase);
  // Dark warm underside with ribs across it; the rail edge is worn brass-dark.
  float rib = .75 + .25 * sin(vY * 33.0);
  vec3 base = mix(vec3(.30, .24, .18) * rib, vec3(.42, .32, .18), vUp);
  vec3 colr = base * (hour * 1.3 + vec3(.024, .028, .038)) * (.32 + .85 * sun);
  colr += vec3(.22, .16, .08) * vUp * uKick * .5;
  colr = mix(colr, hazeCol(yPhase), smoothstep(150., 265., abs(vY)) * .9);
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`

// Tiny people on the stair; one of them wears the red scarf.
export const PEOPLE_VERT = /* glsl */`
${COMMON}
attribute float aPart;
attribute vec4 aInfo; // y along stair, side, seed, red flag
varying float vDist; varying float vY; varying float vPart; varying float vRed; varying float vSeed;
void main(){
  float range = 330.;
  float y = mod(aInfo.x + uPeople * (0.55 + aInfo.z * .5) + 165., range) - 165.;
  float side = aInfo.y;
  vY = y; vPart = aPart; vRed = aInfo.w; vSeed = aInfo.z;
  float th = stairTheta(y, side);
  vec3 radial = vec3(cos(th), 0., sin(th));
  vec3 tangent = vec3(-sin(th), 0., cos(th));
  float bob = abs(sin(uPeople * 2.6 + aInfo.z * 40.)) * .05;
  vec3 localPos = position;
  if (aPart > 1.5 && aPart < 2.5) { // the scarf trails and flutters on the kick
    localPos.z -= uKick * .35 * max(0., -position.z);
    localPos.y += sin(uTime * 3.1 + aInfo.z * 30.) * .04 * max(0., -position.z) * (1. + uKick * 2.);
  }
  float across = (aInfo.z - .5) * .9;
  vec3 base = stairPoint(y, side, across);
  vec3 p = base + radial * localPos.x + vec3(0., localPos.y + .31 + bob, 0.) + tangent * localPos.z;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const PEOPLE_FRAG = /* glsl */`
${COMMON}
varying float vDist; varying float vY; varying float vPart; varying float vRed; varying float vSeed;
void main(){
  float yPhase = vY + uHour;
  vec3 hour = hourCol(yPhase);
  float sun = sunAmt(yPhase);
  vec3 coat = mix(vec3(.10, .11, .16), vec3(.20, .14, .10), fract(vSeed * 7.));
  vec3 colr = coat;
  if (vPart > .5 && vPart < 1.5) colr = vec3(.45, .32, .24);            // head
  if (vPart > 1.5 && vPart < 2.5) colr = mix(vec3(.25, .22, .20), vec3(.85, .08, .05), vRed);
  if (vPart > 2.5) colr = vec3(.08, .08, .10);                          // legs and hat
  colr *= hour * 2.4 + vec3(.10, .11, .14) + sun * .55;
  if (vRed > .5 && vPart > 1.5 && vPart < 2.5) colr += vec3(.30, .02, .01) * (0.4 + uKick);
  gl_FragColor = vec4(applyHaze(colr, vDist, yPhase), 1.);
}`

// Lamps in the night storeys: points with a soft core, lit only in the dark hours.
export const LAMP_VERT = /* glsl */`
${COMMON}
attribute float aSeed;
varying float vNight; varying float vSeed; varying float vY;
void main(){
  vSeed = aSeed; vY = position.y;
  vNight = nightAmt(position.y + uHour);
  vec3 p = rotY(position, bandSign(position.y) * uCounter);
  vec4 wp = modelMatrix * vec4(p, 1.);
  float dist = length(wp.xyz - cameraPosition);
  gl_PointSize = clamp(620. / max(dist, 1.), 1.5, 15.);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`
export const LAMP_FRAG = /* glsl */`
${COMMON}
varying float vNight; varying float vSeed; varying float vY;
void main(){
  vec2 q = gl_PointCoord - .5;
  float d = length(q) * 2.;
  float core = exp(-d * d * 7.) * 2.6 + exp(-d * d * 1.6) * .45;
  float flicker = .88 + .12 * sin(uTime * (5. + vSeed * 4.) + vSeed * 80.);
  vec3 colr = vec3(1.9, 1.02, .36) * core * vNight * flicker * (1. + uSnare * .25);
  if (colr.r < .003) discard;
  gl_FragColor = vec4(colr, 1.);
}`
