// The air of the mobile. uSink: 0 the mist stands all round the garden, 1 it has sunk far below and evening is open. Linear light.
import {LINE, SHEETS, TREE} from "./night-mobile-land.js"
import {HER} from "./night-her.js"
const V = a => `vec3(${a.map(x => x.toFixed(4))})`, LX = LINE.b[0] - LINE.a[0], LZ = LINE.b[2] - LINE.a[2], LL = Math.hypot(LX, LZ)
const AIR = `
const vec3 A = ${V(LINE.a)}, B = ${V(LINE.b)}, ACROSS = ${V([-LZ / LL, 0, LX / LL])}, K0 = ${V(SHEETS[0])}, K1 = ${V(SHEETS[1])}, K2 = ${V(SHEETS[2])}, K3 = ${V(SHEETS[3])}; const vec2 TREE = vec2(${TREE[0].toFixed(3)}, ${TREE[1].toFixed(3)});
uniform float uShow, uT, uEve, uLevel, uNear, uTip, uAir, uGleam, uHalf, uOpen, uMist;
uniform vec3 uApex, uHome;
float h21(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
vec3 evening(vec3 d){
  float y = d.y;
  vec3 c = mix(vec3(.006, .010, .040), vec3(.026, .024, .096), smoothstep(-.50, -.16, y));
  c = mix(c, vec3(.060, .030, .128), smoothstep(-.24, .06, y));
  c = mix(c, vec3(.082, .028, .104), smoothstep(.0, .34, y));
  float a = max(dot(d, normalize(uApex - cameraPosition)), 0.);
  c += vec3(.165, .058, .030) * pow(max(a,0.), 22.) + vec3(.36, .165, .052) * pow(max(a,0.), 90.);
  return c;
}
const vec3 SUN = vec3(.316, .252, -.915);
vec3 morning(vec3 d){
  float y = d.y, s = max(dot(d, SUN), 0.), s2 = s * s, s8 = s2 * s2 * s2 * s2;
  vec3 c = mix(vec3(.010, .020, .034), vec3(.115, .160, .225), smoothstep(-.40, .02, y));
  c = mix(c, vec3(.040, .068, .130), smoothstep(.06, .62, y));
  c += vec3(.42, .185, .135) * s8 * s2 * s2 * .50 + vec3(.95, .52, .34) * s8 * s8 * s8 * .62;
  return c * (.84 + .32 * soft(vec2(atan(d.x, -d.z) * 5. + uT * .04, y * 9. - uT * .015)));
}
float shown = 1.; // the rest of the mobile comes out of the mist only when one stands in the garden: from the sea it is not there
float mist(vec3 p, float far){
  if (uLevel < -229. && p.y > -190.) return 1. - shown; // it has sunk below all there is: the sums that follow would give nought
  float over=smoothstep(-26.,26.,uLevel-p.y+26.*(soft(p.xz*.03+uT*.05)-.5));
  float low=.75*exp(-max(p.y-uHome.y-1.1,0.)/.9)*smoothstep(15.,30.,far)*soft(vec2(p.x*.28+uT*.22,p.z*.3))*step(far,300.);
  return max(uOpen * uMist * (1. - smoothstep(12., 16., p.z - uHome.z)) * over * (1. - exp(-pow(max(far / uNear,0.), 3.) - low)), 1. - shown);
}
vec3 air(vec3 col, vec3 p){
  vec3 v = p - cameraPosition; float far = length(v); vec3 d = v / max(far, .001);
  if (uEve > 0.) { float f = 1. - exp(-pow(max(far - 96., 0.) / 100., 1.15) - 1.1 * (1. - smoothstep(-85., -8., p.y)));
  f = clamp(f, 0., .9) * uEve * uOpen; if (f > 0.) col = mix(col, evening(d), f); }
  float m = mist(p, far); if (m > 0.) col = mix(col, morning(d), m); // the morning is dear, and after the release nobody sees it
  return col;
}
float shade(vec3 q){
  float t = dot(A - q, ACROSS) / dot(SUN, ACROSS), o = 1.; vec3 h = q + SUN * t, e = B - A; float s = dot(h - A, e) / dot(e, e), w = .008 + .0022 * max(t, 0.), on = smoothstep(.0, .6, t);
  for (int i = 0; i < 4; i++) { vec3 k = i == 0 ? K0 : i == 1 ? K1 : i == 2 ? K2 : K3; o *= 1. - .86 * on * smoothstep(-w, w, s - k.x) * (1. - smoothstep(-w, w, s - k.y)) * smoothstep(-w * 9., w * 9., h.y - A.y + k.z) * (1. - smoothstep(-w * 9., w * 9., h.y - A.y)); }
  vec2 f = vec2(SUN.x, SUN.z) / .968, g = TREE - q.xz; float back = dot(g, f), side = abs(g.x * f.y - g.y * f.x);
  return o * (1. - .85 * smoothstep(.3, 1.5, back) * (1. - smoothstep(.45, .8 + .05 * max(back, 0.), side)));
}
vec3 lit(vec3 c, vec3 n, vec3 p, float glow){
  vec3 q = p - uHome; float sun = smoothstep(-.15, .9, dot(n, SUN)); if (sun > 0. && uEve < .99) sun *= shade(q);
  vec3 day = mix(vec3(.10, .14, .21), vec3(.30, .38, .52), .5 + .5 * n.y) + vec3(2.3, 1.15, .80) * sun;
  vec3 to = uApex - p; float l = length(to); to /= l;
  float w = clamp((dot(n, to) + .25) / 1.25, 0., 1.);
  vec3 eve = mix(vec3(.040, .034, .130), vec3(.200, .125, .235), .5 + .5 * n.y) + vec3(2.45, 1.10, .46) * w * w * w * (.28 + .95 * exp(-l / 75.));
  vec3 v = normalize(cameraPosition - p); float rim = pow(clamp(1. - dot(n, v), 0., 1.), 3.);
  eve += vec3(.95, .42, .30) * rim * smoothstep(-.5, .6, n.y);
  vec3 wet = mix(vec3(dot(c, vec3(.3, .55, .15))) * vec3(.92, 1., 1.06), c, mix(.8, .74, uEve));
  day *= mix(.66, 1., smoothstep(5., 19., length(cameraPosition - p)));
  vec3 w1 = q - vec3(-2.5, 2.4, -6.4), w2 = q - vec3(-3.5, 5.7, -6.5); vec3 lamp = vec3(.75, .36, .11) * (exp(-dot(w1, w1) / 6.) + exp(-dot(w2, w2) / 3.));
  vec3 w3 = (q - vec3(-1.4, .8, -1.2)) * vec3(1., 1.6, .75); lamp += vec3(1., .47, .15) * (.55 + .25 * uEve) * exp(-dot(w3, w3) / 26.) * smoothstep(.2, .9, n.y); // the window lies on the grass
  day += lamp * 1.3; eve += lamp;
  return wet * mix(day, eve, uEve) * mix(.34, 1., uOpen) + c * glow * mix(.8, 2.6, uEve);
}`
export const SKY_V = `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const SKY_F = AIR + `varying vec3 vD;
void main(){
  vec3 d = normalize(vD), c = evening(d);
  float w = soft(vec2(atan(d.x, -d.z) * 3.2 + uT * .006, d.y * 11.)) * .6 + soft(vec2(atan(d.x, -d.z) * 7. - uT * .008, d.y * 26.)) * .4;
  c *= .82 + .42 * smoothstep(.3, .8, w);
  float m = mist(cameraPosition + d * 190., 400.); if (m > 0.) c = mix(c, morning(d), m);
  gl_FragColor = vec4(c, 1.) * uOpen;
}`
export const LAND_V = AIR + `
attribute vec4 aSide, aColor; varying vec3 vN, vP, vC; varying float vG, vHome; uniform float uSince;
attribute float aOn; // when it lights its windows; below nought: the garden
void main(){
  vec4 q = vec4(position, 1.); vec3 n = aSide.xyz; float s = aSide.w;
  q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  q = modelMatrix * q; n = mat3(modelMatrix) * n;
  float a = uT * 1.5 + position.x * .9 + position.z * .6;
  q.x += s * (sin(a) * .22 * (.4 + uAir));
  q.z += s * cos(a * 1.3 + position.y * 1.4) * .2 * (.4 + uAir);
  vP = q.xyz; vN = n; vC = aColor.rgb; vG = aColor.a * 16. - 8.;
  vHome = aOn < 0. ? 1. : 0.; float since = uSince - aOn * 13., again = fract(since / (21. + 17. * aOn)); if (aOn >= 0.) vG *= .05 + .95 * smoothstep(0., 1.6, since) * (1. - .95 * smoothstep(.80, .84, again) * (1. - smoothstep(.95, .99, again))); // one island after another lights its windows; later each is dark for a while, and lights them again
  gl_Position = projectionMatrix * viewMatrix * q;
}`
// From the sea the island is moonlit at its edges, so its outline stands in the dark; the gate lanterns light what is near them, and her light lies on the grass by the gate.
export const LAND_F = AIR + HER + `varying vec3 vN,vP,vC;varying float vG,vHome;uniform float uOut,uGateK,uAwayA;
void main(){
  float a=max(mix(uOpen,1.,vHome),uAwayA); if(a<.004)discard;
  vec3 n=normalize(vN),q=vP-uHome,c=vC; float made=-vG;
  vec2 u1=vP.xz*1.7+vP.y*1.3,u2=u1*2.7; // what it is made of: layers of rock, the grain of wood, turf, stone
  if(made>4.5){u1=q.xz*3.1;u2=q.xz*11.;} else if(made>3.5){u1=q.xz*vec2(1.1,.8);u2=q.xz*vec2(13.,6.);} else if(made>2.5){u1=vec2((q.y+q.z)*13.,q.x*.7);u2=vec2((q.y-q.z)*34.,q.x*1.6);} else if(made>1.5){u1=vec2((q.x+q.z)*13.,q.y*.7);u2=vec2((q.x-q.z)*34.,q.y*1.6);} else if(made>.5){u1=vec2(q.y*1.9+.35*sin(q.x*.7)+.35*sin(q.z*.6),(q.x-q.z)*.25);u2=vec2(q.x+q.z*.8,q.y*1.3+q.z*.6)*1.9;}
  float s1=soft(u1),s2=soft(u2);
  if(made<.5)c*=.84+.32*s1;
  else if(made<1.5){ n=normalize(n+vec3(.5*(s2-.5),.9*(s1-.5),.5*(s2-.5))); c*=(.45+.95*s1)*(.7+.6*s2); c=mix(c,vec3(.050,.085,.045)*(.6+.9*s2),smoothstep(.34,.72,n.y+.5*(s2-.5))); }
  else if(made<3.5){ float line=smoothstep(.30,.62,s1)*(.65+.5*s2); c*=.45+1.15*line; }
  else if(made<4.5)c*=(.6+.55*s1)*(.72+.56*s2);
  else c*=.66+.4*s1+.3*s2;
  vec3 col=lit(c,n,vP,max(vG,0.))+c*her(vP,n);
  float rim=pow(clamp(1.-abs(dot(n,normalize(cameraPosition-vP))),0.,1.),2.),moon=max(dot(n,vec3(-.42,.62,.66)),0.);
  col+=(c*(vec3(.75,1.,1.5)*moon*moon*2.1+vec3(.16,.22,.36)*(.6-.4*n.y))+vec3(.030,.044,.070)*rim)*vHome*uOut;
  vec3 L=vec3(q.x<0.?-2.2:2.2,6.15,15.1)-q; float d2=dot(L,L); // the two lanterns of the gate light the wood they hang from, the grass, and the ledges below
  col+=c*vec3(1.,.58,.27)*((.22+.78*max(dot(n,L/sqrt(d2)),0.))*(made>.5&&made<1.5?24.:5.2)/(1.+.07*d2)*(.94+.06*sin(uT*5.+q.x)))*vHome*max(uOut,uGateK)*(1.-.5*uEve);
  col+=c*her(vP,vec3(0.,1.,0.))*2.4*uGateK*vHome*step(.55,n.y)*(1.-smoothstep(2.,4.,q.y));
  if(vHome<.5)shown=uShow;
  gl_FragColor=vec4(air(col,vP)*a,a);
}`
// Rods and threads: each a strip that always faces us, never thinner than about a pixel, so that the hanging is seen from afar.
export const LINE_V = AIR + `
attribute vec3 aA, aB; attribute vec4 aS; varying vec3 vP; varying float vU, vL, vRod, vSeed; uniform float uOut, uThread;
void main(){
  float s = position.y; vec3 p = mix(aA, aB, s), d = normalize(aB - aA); p.y += aS.y * 4. * s * (1. - s);
  d = normalize(d * length(aB - aA) + vec3(0., aS.y * 4. * (1. - 2. * s), 0.));
  vec3 v = cameraPosition - p; float far = length(v); vec3 side = normalize(cross(d, v));
  float r = min(max(aS.x, far * uHalf * (.55 + .75 * clamp(aS.z, 0., 1.))), far * .006) * mix(.6, 1., uEve) * min(1., aS.x * 24.); float held = step(1.25, aS.z);
  r *= mix(1., mix(max(uOut, uThread), mix(1. - .7 * smoothstep(0., 18., length(p.xz - uHome.xz)), 1., uOpen), step(1.9, aS.z)), held); // the garden's own threads are seen from the sea and in the great picture, not by who stands in the garden. Its beam grows thin into the dark
  p += side * position.x * r; vU = position.x; vL = s; vRod = aS.z; vSeed = aS.w; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const LINE_F = AIR + `varying vec3 vP; varying float vU, vL, vRod, vSeed; uniform float uOut, uAwayA;
void main(){
  float round = sqrt(max(0., 1. - vU * vU)), near = exp(-length(uApex - vP) / 60.), home = step(1.25, vRod), rod = clamp(vRod, 0., 1.);
  vec3 gold = vec3(.42, .225, .070) * (.45 + 1.1 * near) + vec3(.95, .55, .20) * mix(.55, 1., rod) * pow(clamp(.35 + .65 * round - .3 * vU, 0., 1.), 3.) * (.5 + near);
  gold = mix(gold * .8, gold, rod);
  float run = abs(fract(vL * .5 - uT * .16 + vSeed) - .5); // a gleam that runs along
  gold += vec3(1.5, .95, .45) * (1. - smoothstep(0., .07, run)) * uGleam;
  float eve = max(uEve, home * max(uOut, 1. - uOpen)); vec3 day = eve < 1. ? morning(normalize(vP - cameraPosition)) * 1.06 : vec3(0.); day += vec3(1.1, .85, .5) * (1. - smoothstep(0., .12, run)) * uGleam + vec3(.9, .6, .28) * max(0., uGleam - .55);
  if (home < .5 && uShow <= 0.) discard;
  float a = max(uOpen, max(home * max(uOut, 1. - uOpen), uAwayA * (1. - home))); a *= mix(1., 1. - smoothstep(6., 18.5, length(vP.xz - uHome.xz)), step(1.9, vRod) * (1. - uOpen)); if (a < .004) discard;
  if (home < .5) shown = uShow;
  gl_FragColor = vec4(air(mix(day, gold, eve) * mix(.45, 1., max(uOpen, home)), vP) * a, a);
}`
// Falling water: a strip that leans with the swing and frays into spray.
export const FALL_V = AIR + `
attribute vec3 aA; attribute vec4 aS; varying vec3 vP; varying vec2 vQ; varying float vSeed;
void main(){
  float s = 1. - position.y, home = step(2., aS.w); s *= s; vec3 p = aA; p.y -= s * aS.x; // its rows stand close together at the top, where the garden's own runs over the edge
  p.xz += home * vec2(-.483, .876) * 1.05 * (1. - exp(-s * aS.x / .2)); p.x += (aS.z * s * s + .035 * s * sin(uT * 1.1 - s * 5. + aS.w * 6.)) * aS.x; p.z += .5 * sqrt(s) * aS.y * (1. - .7 * home);
  vec3 v = cameraPosition - p; vec3 side = normalize(vec3(v.z, 0., -v.x)); p += side * position.x * aS.y * (.55 + .8 * s);
  vQ = vec2(position.x, s); vSeed = aS.w; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
export const FALL_F = AIR + HER + `varying vec3 vP; varying vec2 vQ; varying float vSeed; uniform float uAwayA;
void main(){
  float a = soft(vec2(vQ.x * 2.6 + vSeed * 9., vQ.y * 7. - uT * 1.5)), b = soft(vec2(vQ.x * 6. + vSeed * 5., vQ.y * 15. - uT * 2.6));
  float edge = 1. - smoothstep(.45, 1., abs(vQ.x) + .25 * (a - .5)), home = step(2., vSeed), end = mix(1., mix(.56, 1., uOpen), home); // seen from the sea the garden's own ends sooner: no further down than what belongs to this place
  float left = 1. - smoothstep(end * .52, end, vQ.y), body = edge * left * mix(smoothstep(.75 - left, 1.35 - left, .5 * a + .5 * b + .25), 1., left) * (.12 + .55 * a + .35 * b) * mix(1., smoothstep(0., .006, vQ.y), home); // it thins out into spray
  vec3 c = mix(vec3(.34, .40, .46), vec3(.52, .40, .52) + vec3(.5, .26, .10) * exp(-length(uApex - vP) / 70.), uEve) * (.7 + .6 * b);
  c = c * mix(1., 1.7, home * (1. - uOpen)) + home * vec3(.9, .85, .8) * her(vP, normalize(cameraPosition - vP));
  float al = clamp(body, 0., .92) * max(uOpen * uShow, max(home, uAwayA)); gl_FragColor = vec4(air(c, vP) * al, al);
}`
export const LAMP_V = `varying vec2 vQ; uniform float uSize; void main(){ vQ = position.xy; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }`
export const LAMP_F = `varying vec2 vQ; uniform float uOn, uBeat, uOpen;
void main(){ float r = length(vQ), g = exp(-r * r * 9.) * .30 + exp(-r * r * 60.) * .55; float core = 1. - smoothstep(.060, .085, r); gl_FragColor = vec4((vec3(1., .58, .25) * g * (1. + .25 * uBeat) + vec3(2.6, 1.9, 1.05) * core) * uOn * uOpen * (1. - smoothstep(.7, 1., r)), uOpen); }`
// Petals and lit motes that float between the islands.
export const MOTE_V = AIR + `
attribute vec4 aM; uniform float uPx; varying float vA; varying float vK;
void main(){ vec3 p = position; float a = aM.x * 6.283; p.x += sin(uT * .21 * (.5 + aM.y) + a) * 7.; float high = mod(aM.z * 120. - uT * (.5 + aM.y), 120.) - 60.; p.y += high; p.z += cos(uT * .17 + a) * 7.; float petal = step(aM.w, .4); // four in ten are petals that fall from our own tree while the mist stands
  float fell = fract(aM.z * 7. + uT * .045 * (.7 + aM.y)); vec3 own = uHome + vec3(5.2 + (fract(aM.x * 13.) - .5) * 7. - fell * 7. + sin(uT * .8 + a) * .7, 8.4 - 7.3 * fell, -4. + (fract(aM.y * 17.) - .5) * 6. + fell * 9.);
  p = mix(p, own, petal); vec4 q = viewMatrix * vec4(p, 1.); float far = length(q.xyz); vK = mix(aM.w, 2., petal); vA = mix(uEve * (1. - smoothstep(50., 60., abs(high))), (1. - uEve) * smoothstep(0., .12, fell) * (1. - smoothstep(.85, 1., fell)), petal) * (1. - mist(p, far)) * (.35 + .65 * sin(uT * (.6 + aM.y) + a) * sin(uT * (.6 + aM.y) + a)) * mix(smoothstep(12., 40., far), 1., petal); gl_PointSize = mix(clamp(uPx * (.5 + aM.y) / far, 1., 7.), clamp(uPx * .22 * (.6 + aM.y) / far, 1.5, 8.), petal); gl_Position = projectionMatrix * q; }`
export const MOTE_F = `varying float vA, vK; uniform float uOpen; void main(){ vec2 q = gl_PointCoord - .5; float s = 1. - smoothstep(.1, .5, length(q)); gl_FragColor = vec4((vK > 1.5 ? vec3(.62, .44, .47) : mix(vec3(1.3, .72, .28), vec3(.9, .42, .5), vK)) * s * vA * uOpen * .75, uOpen); }`

// The linen: it fills with wind, the low sun comes through it, and so do the shadows of the leaves.
export const LINEN_V = AIR + `
attribute vec4 aSheet; varying vec3 vP, vN; varying vec2 vQ; varying float vFold;
void main(){
  vec3 e = B - A, P[3]; float fold = 0.;
  for (int i = 0; i < 3; i++) { vec2 q = position.xy + (i == 1 ? vec2(.02, 0.) : i == 2 ? vec2(0., .02) : vec2(0.)); float s = mix(aSheet.x, aSheet.y, q.x), sag = -.55 * 4. * s * (1. - s);
    float w = uT * 1.25 + aSheet.w, belly = sin(3.1416 * clamp(q.x, 0., 1.)) * q.y * (1.35 - .45 * q.y), rip = sin(w * 1.6 - q.y * 4.2 + q.x * 3.) * q.y * .5 + sin(q.x * 19. + aSheet.w * 3. + sin(w) * .8) * .10 * (1. - .6 * q.y);
    float push = (.45 + 1.1 * uAir) * (.62 + .38 * sin(w * .7)) * belly * 1.9 + rip * (.8 + .6 * uAir);
    P[i] = A + e * s + vec3(0., sag - aSheet.z * q.y * (1. - .10 * push * q.y), 0.) + ACROSS * push + e * .012 * sin(w * 1.1 - q.y * 3.) * q.y; P[i].x += uTip * 8. * q.y; if (i == 0) fold = push; }
  vec3 n = cross(P[1] - P[0], P[2] - P[0]); vN = mat3(modelMatrix) * n / max(length(n), 1e-5); vQ = position.xy; vFold = fold;
  vec4 w = modelMatrix * vec4(P[0], 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`
export const LINEN_F = AIR + HER + `varying vec3 vP, vN; varying vec2 vQ; varying float vFold;
void main(){
  vec3 n = normalize(vN), q = vP - uHome; float through = abs(dot(n, SUN));
  float leaf = smoothstep(.30, .62, soft(q.xy * 1.15 + vec2(uT * .10, -uT * .05)) * .65 + soft(q.xy * 2.9 - uT * .13) * .35), hem = 1. - .30 * smoothstep(.955, .97, vQ.y) - .22 * (1. - smoothstep(.02, .035, vQ.y));
  float weave = .96 + .08 * soft(vec2(vQ.x * 60., vQ.y * 9.));
  vec3 day = vec3(.14, .18, .26) * (.75 + .5 * n.y * n.y) + vec3(.98, .60, .48) * pow(max(through, 0.), 3.2) * mix(.34, 1., leaf) * mix(1., .72, vQ.y);
  vec3 lamp = q - vec3(-2.3, 3.0, -.6); day += vec3(.62, .25, .05) * exp(-dot(lamp, lamp) / 1.8);
  vec3 eve = vec3(.16, .11, .24) + vec3(.9, .5, .33) * (.35 + .5 * through);
  gl_FragColor = vec4(air(mix(day, eve, uEve) * mix(.72, 1., uOpen) * hem * weave + vec3(.9, .85, .8) * her(vP, n) * hem, vP), 1.);
}`
// Banks of mist between the grass and the trees: wide soft cards that drift, each at its own depth.
export const BANK_V = AIR + `
attribute vec4 aB; varying vec3 vP, vM; varying vec2 vQ; varying float vS;
void main(){ vec3 p = uHome + vec3(position.x * 19., aB.y + position.y * aB.z, aB.x); vP = p; vQ = position.xy; vS = aB.w; vec3 d = normalize(p - cameraPosition); vM = morning(vec3(d.x, max(d.y, -.02), d.z)) * 1.12; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`
export const BANK_F = AIR + `varying vec3 vP, vM; varying vec2 vQ; varying float vS;
void main(){
  vec2 q = vec2(vQ.x * 5. + vS * 9. + uT * .07 * (1. + vS), vQ.y * 1.3 + vS * 4.); float n = soft(q) * .6 + soft(q * 2.3 + uT * .05) * .4, y = vQ.y + (n - .5) * .9;
  float a = smoothstep(-1., -.1, vQ.y) * (1. - smoothstep(.0, .9, y)) * (.10 + 1.6 * n * n) * vS;
  float al = clamp(a, 0., .9) * (1. - uEve) * (1. - uEve) * uOpen * uMist; gl_FragColor = vec4(vM * al, al);
}`
