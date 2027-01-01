// The cloth of the balloon and everything painted on or hung in it. SHAPE gives the silk at any place on it (x round the envelope, y from the mouth to the crown): a narrow shaft of hanging
// folds while slack, a dome three times as wide when full, and between the two a wave that runs up it with weight, a little too far and back.
export const SHAPE = `
uniform float uT, uHold, uGather, uPhase, uSeed; uniform vec3 uTop;
const float TAU = 6.2831853;
float fillAt(vec2 q){ float a = q.x * TAU, s = clamp(q.y, 0., 1.);
  float x = uT - .10 - 1.45 * s - .13 * (sin(a * 3. + uSeed) + .7 * sin(a * 7. + 2. * uSeed));
  float up = x <= 0. ? 0. : 1. - exp(-3.3 * x) * (cos(4.6 * x) + .72 * sin(4.6 * x));
  return up * smoothstep(0., 1., uHold * 1.7 - .7 * (1. - s) - .08 * (1. - uHold) * sin(a * 5.)); }
float lobeAt(vec2 q, float slack){ float a = q.x * TAU; return abs(sin(a * 12. + slack * (.55 * sin(a * 2. + q.y * 7. + uSeed) + .22 * sin(uPhase * .5 + q.y * 9.)))); }
vec3 silkAt(vec2 q){
  float a = q.x * TAU, s = clamp(q.y, 0., 1.), f = fillAt(q), slack = clamp(1. - f, 0., 1.), lobe = lobeAt(q, slack);
  // full: half a ball above the belly, a long cone below it
  float up = max(0., s - .5) * 2., dn = max(0., .5 - s) * 2., r1 = s > .5 ? 39. * cos(up * 1.428) : 7. + 32. * cos(dn * 1.5708), y1 = s > .5 ? 5. + (uTop.y - 5.) * sin(up * 1.428) / .9898 : 5. - 60. * dn;
  r1 += (1.5 * sqrt(lobe) + (1.9 * sin(a * 4. + s * 9. + uSeed + uPhase * .30) + .55 * sin(a * 9. - s * 21. + uPhase * .22)) * sin(s * 5. - uPhase * .17)) * (1.-smoothstep(.82,1., s)) * smoothstep(0., .3, s);
  // slack: a shaft of curtains hung from the crown, some folds deeper than others
  float low = (1.-smoothstep(.50,1., s)) * (.45 + .55 * smoothstep(0., .22, s)), deep = .62 + .38 * sin(a * 5. + uSeed + 1.2 * sin(s * 4.)), r0 = 5.6 + 8.2 * low - 3. * (1.-smoothstep(0.,.2, s)), y0 = mix(-52., uTop.y, s);
  float fine = abs(sin(a * 31. + 2.1 * sin(a * 3. + s * 6. + uSeed) + .9 * sin(s * 11. + a * 9.))), bx = fract(q.x * 24.) - .5, swag = sin(s * 92. + bx * bx * 15. + 3. * sin(a * 7.));
  float fold = pow(max(lobe + .0004,0.), .75) * (.35 + 3.3 * low) * deep + sqrt(fine + .0004) * (.10 + .95 * low) * (.55 + .45 * sin(a * 4. + s * 8.)) + swag * .15 * (.25 - bx * bx) * 4. * low + low * 1.5 * sin(a * 3. + s * 5. - uPhase * .33 + uSeed);
  // the cloth sags between its seams, and a slow breath goes through it
  r0 -= fold; r0 *= 1. - .26 * uGather * low; y0 -= low * 1.3 * lobe;
  float lean = slack * low; return vec3(uTop.x * s + lean * 1.1 * sin(uPhase * .21 + s * 2.) + mix(r0, r1, f) * sin(a), mix(y0, y1, f), uTop.z * s + mix(r0, r1, f) * cos(a)); }
`
export const SILK_VERT = SHAPE + `varying vec2 vQ; varying vec3 vP; void main(){ vQ = uv; vP = silkAt(uv); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`
export const SILK_FRAG = SHAPE + `
varying vec2 vQ; varying vec3 vP; uniform vec3 uGore[24]; uniform vec3 uLamp; uniform float uLampOn, uGlow, uDusk; uniform vec2 uRes;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float clear(float w){ return 1. - smoothstep(.15, .45, w); } // a fine pattern is only there where the picture can hold it
vec4 patchAt(vec2 g, vec2 c, vec2 h, vec3 cloth){ vec2 d = g - c; d.y *= 24.; d += .035 * sin(d.yx * vec2(9., 7.) + c.x); d = abs(d) - h; float m = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .05, w = fwidth(m) + .01, hem = (1.-smoothstep(.0,.05, abs(m + .05))) * step(.45, fract((g.x + g.y * 24.) * 9.)); return vec4(cloth * (1. - .5 * hem), 1. - smoothstep(-w, w, m)); }
void main(){
  vec2 q = vQ; vec3 p, pu, pv; for (int i = 0; i < 3; i++) { vec3 s = silkAt(i == 0 ? q : i == 1 ? q + vec2(.0012, 0.) : q + vec2(0., q.y > .99 ? -.002 : .002)); if (i == 0) p = s; else if (i == 1) pu = s - p; else pv = s - p; } // in a loop: a phone builds all that a shader calls once for every place where it is called
  if (q.y > .99) pv = -pv;
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = cross(pu, pv); N /= max(length(N), 1e-5); if (dot(N, V) < 0.) N = -N; vec3 T = pv / max(length(pv), 1e-5);
  float f = clamp(fillAt(q), 0., 1.), slack = 1. - f, lobe = lobeAt(q, slack), gf = q.x * 24., g = floor(gf), x = fract(gf), side = min(x, 1. - x), wx = fwidth(gf) + 1e-4;
  vec3 C = uGore[int(mod(g, 24.))];
  vec2 at = vec2(gf, q.y); vec4 pa = patchAt(at, vec2(11.42, .842), vec2(.17, .22), vec3(.20, .05, .02)); C = mix(C, pa.rgb, pa.a); pa = patchAt(at, vec2(10.4, .720), vec2(.20, .17), vec3(.10, .016, .05)); C = mix(C, pa.rgb, pa.a);
  // threads: long soft slubs, and a weave only close by
  float slub = noise(vec2(gf * 16., q.y * 9.)); C *= 1. + .16 * (slub - .5) * clear(fwidth(gf * 16.));
  float seam = (1.-smoothstep(.006,.028 + wx, side)), twin = (1.-smoothstep(0.,.012 + wx, abs(side - .07))) * clear(wx * 9.), band = abs(fract(q.y * 14.) - .5), wb = fwidth(q.y * 14.), tape = (1.-smoothstep(.006,.022 + wb, .5 - band)) * clear(wb * 5.);
  // thin cloth: looked through square it is clear, along it it is deep; where it lies double, deeper still
  float face = max(abs(dot(N, V)), .05), thin = exp(-.55 * (1. / face - 1.)), cover = (1. - .60 * seam) * (1. - .28 * twin) * (1. - .26 * tape);
  float hollow = mix(1., .16 + .84 * smoothstep(0., .8, lobe), slack);
  vec3 col = vec3(.0016, .0013, .0042);
  // the evening outside, seen through the cloth, from the left
  float dusk = .30 + .70 * smoothstep(-.9, .9, dot(-N, normalize(vec3(-.75, .25, -.6))));
  float grey = dot(C, vec3(.3, .5, .2)); col += mix(C, vec3(grey), .22) * vec3(.62, .74, 1.55) * uDusk * dusk * (.35 + .65 * thin) * hollow * cover;
  // the lamp at the crown: its patch of silk, and a long sheen down the folds
  vec3 L = uLamp - vP; float d2 = dot(L, L); L /= sqrt(d2); float lit = smoothstep(-.25, 1., dot(N, L)), near = 1. / (1. + d2 / 34.) * exp(-d2 / 900.); vec3 H = normalize(L + V); float th = dot(T, H), sheen = pow(max(0., 1. - th * th), 26.);
  col += (C * 1.6 + vec3(.105, .060, .034)) * vec3(1., .48, .17) * uLampOn * (1. - .88 * max(f, min(uGlow, 1.))) * (.25 + .75 * lit) * near * 24. * hollow * cover + vec3(1., .60, .30) * (C + .04) * uLampOn * sheen * 1.7 / (1. + d2 / 300.) * hollow;
  // the fire below: strong in the belly, sinking into deep colour towards the crown; full in the middle of a gore
  vec3 F = normalize(vec3(-22., -50., 6.) - vP); float soft = smoothstep(.05, .95, dot(N, F)), fp = fwidth(q.y * 150.), puck = 1. + .30 * f * exp(-side * 7.) * (noise(vec2(q.y * 190. + 6. * side, g * 7. + side * 3.)) - .5) * (1. - smoothstep(.12, .40, fp)), long_ = .86 + .28 * noise(vec2(gf * 5. + 3. * sin(q.y * 9.), q.y * 7.)), heart = .07 + .93 * pow(max(0., sin(3.14159 * x)), 2.); vec3 ga = vP - vec3(-17., 30., -22.), gb = vP - vec3(24., 22., -24.);
  float pool = .085 + 2.5 * exp(-dot(ga, ga) / 330.) + 1.35 * exp(-dot(gb, gb) / 330.) + .10 * (1.-smoothstep(.50,.72, q.y)), fire = uGlow * f * pool * heart * puck * long_ * cover * (.15 + .85 * soft * soft) * (.35 + .65 * thin);
  col += (C * vec3(1.15, .84, .70) * 1.7 + (C * C * vec3(2.2, 2.0, .7) + C * .16 + vec3(.060, .050, .018)) * vec3(1.3, .75, .42) * fire) * fire * 1.25;
  // the front of the wave
  float go = uT - .10 - 1.45 * q.y; col += (C + .03) * vec3(1., .55, .25) * exp(-go * go * 9.) * step(.001, uT) * uGlow * 1.6 * heart;
  // air between us and the far cloth
  col = mix(col, vec3(.010, .006, .020) + uGlow * vec3(.016, .006, .010), 1. - exp(-dist / 190.));
  // calm where our companion will be
  vec2 c = (gl_FragCoord.xy / uRes - vec2(.5, .27)) * vec2(1., .92); col *= mix(.26, 1., smoothstep(.13, .56, length(c)));
  gl_FragColor = vec4(col, 1.);
}`
// What passes outside in the dusk, seen through the silk: sheets that lie on the cloth itself and darken it (cranes) or let it shine (other balloons).
export const CAST_VERT = SHAPE + `attribute vec4 aAt; attribute float aWho; uniform float uShow; varying vec2 v; varying float vWho, vShow;
void main(){ v = position.xy; vWho = aWho; vec2 c = aAt.xy; vec3 m = silkAt(c); float r = max(4., length(m.xz - uTop.xz * c.y)), t = aAt.w, k = cos(t), n = sin(t); vec2 l = mat2(k, n, -n, k) * position.xy * aAt.z;
  vec2 q = c + vec2(-l.x / (r * TAU), l.y / 108.); vShow = uShow * (1.-smoothstep(.90,.98, q.y)) * clamp(fillAt(c), 0., 1.); vec3 p = silkAt(q); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`
export const CRANE_FRAG = `varying vec2 v; varying float vWho, vShow; uniform float uPhase;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
void main(){ float beat = sin(uPhase * 2.3 + vWho * 1.9), d = seg(v, vec2(-.16, 0.), vec2(.20, .02), .050, .060); d = min(d, seg(v, vec2(.2, .02), vec2(.58, .07), .034, .018)); d = min(d, seg(v, vec2(.58, .07), vec2(.72, .055), .026, .004)); d = min(d, seg(v, vec2(-.16, 0.), vec2(-.66, -.05), .020, .008));
  vec2 e = vec2(.02, .30 * beat + .10), t = vec2(-.20, .62 * beat + .10); d = min(d, seg(v, vec2(.08, .02), e, .105, .085)); d = min(d, seg(v, e, t, .085, .010)); vec2 e2 = e * vec2(1., .8) + vec2(.16, .02), t2 = t * vec2(.5, .85) + vec2(.18, .04); d = min(d, seg(v, vec2(.12, .02), e2, .09, .07)); d = min(d, seg(v, e2, t2, .07, .010));
  float s = (1.-smoothstep(-.035,.055, d)) * vShow * .80; gl_FragColor = vec4(vec3(1.) - s * vec3(.92, .96, .90), 1.); }`
export const MOON_FRAG = `varying vec2 v; varying float vWho, vShow; uniform float uPhase;
void main(){ vec2 p = v * 1.55 - vec2(0., .18); float low = smoothstep(0., 1.15, -p.y), w = p.y > 0. ? sqrt(max(0., 1. - p.y * p.y)) : mix(1., .30, pow(max(low,0.), 1.9)), body = (1.-smoothstep(-.16,.0, abs(p.x) - w)) * smoothstep(-1.17, -1.10, p.y) * step(p.y, 1.), k = clamp(p.x / max(w, .05), -1., 1.), rib = .80 + .20 * abs(cos(asin(k) * 5.));
  vec2 b = p - vec2(0., -1.36); float basket = (1.-smoothstep(.06,.10, max(abs(b.x), abs(b.y) * 1.2))), halo = exp(-dot(v, v) * 3.) * (1.-smoothstep(.5,1., length(v))), breath = .88 + .12 * sin(uPhase * .8 + vWho * 2.);
  gl_FragColor = vec4(vec3(1.5, 1.20, 1.0) * (body * rib * (1.15 - .95 * p.y * (1. - .3 * p.y)) * (1. - .25 * k * k) * 1.05 * breath + halo * .40) * (1. - basket) * vShow, 1.); }`
// The crown: a ring of rope and leather, its flap of silk, and above it the evening.
export const PLAIN_VERT = `varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const CROWN_FRAG = `varying vec2 v; uniform float uOpen, uGlow, uLampOn, uPhase, uDrift; uniform vec3 uFlap;
float star(vec2 p, vec2 c, float s){ vec2 d = p - c; return .62 * exp(-dot(d, d) / (s * s * 2.6)) + .10 * exp(-dot(d, d) / (s * s * 14.)); }
void main(){ float r = length(v), a = atan(v.y, v.x), w = fwidth(r) * 1.2; vec2 sky = v + vec2(uDrift, -.4 * uDrift);
  vec3 col = mix(vec3(.006, .012, .045), vec3(.030, .034, .085), (1.-smoothstep(-.9,.9, v.y))) ;
  float tw = .8 + .2 * sin(uPhase * 1.3); col += vec3(1., .95, .85) * (1.3 * tw * star(sky, vec2(-.42, .30), .026) + 1.0 * star(sky, vec2(.12, .58), .020) + 1.0 * (1.6 - tw) * star(sky, vec2(-.16, -.46), .020) + 1.1 * star(sky, vec2(-.62, -.16), .016) + 1.1 * star(sky, vec2(.56, .34), .017) + .9 * star(sky, vec2(-.1, .12), .014));
  vec2 m = sky - vec2(.24, .02); float disc = (1.-smoothstep(.175,.205, length(m))), bite = smoothstep(.165, .215, length(m - vec2(-.030, .026))); col += vec3(1.9, 1.65, 1.25) * disc * bite + vec3(.003, .004, .008) * disc + vec3(.050, .046, .060) * exp(-dot(m, m) * 7.);
  vec2 to = vec2(-.82, .57); float e = length(v - to * uOpen * 1.86) - .93, fl = (1.-smoothstep(-w,w, e)), pl = a * 11. + 2.2 * sin(r * 4. + a * 2.) + 1.2 * sin(a * 5. - r * 3.); vec3 cloth = uFlap * (.30 + .70 * pow(max(.5 + .5 * sin(pl),0.), 1.5)) * (.10 + .30 * uGlow) + uFlap * vec3(1., .5, .2) * (.2 + .8 * pow(max(.5 + .5 * sin(pl),0.), 1.5)) * uLampOn * 1.5 * exp(-2.4 * dot(v - vec2(.25, -.8), v - vec2(.25, -.8))); cloth += vec3(.5, .30, .16) * (1.-smoothstep(0.,.07, abs(e + .035))) * (.06 + .08 * uGlow);
  col = mix(col, cloth, fl); col *= 1. - .55 * (1.-smoothstep(0.,.12, e)) * (1. - fl);
  // the ring: leather within, two strands of rope round it
  float leather = smoothstep(.835 - w, .835 + w, r), rope = smoothstep(.895 - w, .895 + w, r), turn = .5 + .5 * sin(a * 64. + (r - .945) * 46.), round_ = sqrt(max(0., 1. - pow(abs(r - .947) / .055, 2.))); float warm = .07 + .16 * uGlow + 1.5 * uLampOn * exp(-2.6 * dot(v - vec2(.28, -.95), v - vec2(.28, -.95)));
  col = mix(col, vec3(.16, .060, .028) * warm * (.7 + .5 * smoothstep(.835, .87, r)), leather); col = mix(col, vec3(.46, .27, .13) * warm * (.25 + .75 * round_) * (.45 + .55 * turn), rope);
  gl_FragColor = vec4(col, (1.-smoothstep(1. - 1.5 * w,1., r))); }`
// Somebody on the ladder, their lamp and the moths: one sheet, drawn with soft edges. Units of the world; x to the right, y up from the ring.
export const LADDER_FRAG = `varying vec2 v; uniform float uWind, uPhase, uLampOn, uGlow, uSway;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
vec2 ink(vec2 o, float d, float w){ return vec2(d, (1.-smoothstep(-w,w, d))); }
void main(){ vec2 p = v; float w = .7 * length(vec2(dFdx(p.x), dFdy(p.y))) + .004, down = -p.y; p.x += uSway * .010 * down * down; vec2 o = p - vec2(0., -6.2); // o: from the rung they sit on
  vec2 lamp = vec2(1.62, .62 + .05 * sin(uPhase * .9)); float warm = exp(-.16 * dot(o - lamp, o - lamp));
  float end = (1.-smoothstep(9.1,9.3, down)) * step(0., down), rope = abs(abs(p.x) - .50) - .045, lad = (1.-smoothstep(-w,w, min(rope, max(abs(mod(down + .625, 1.05) - .525) - .05, abs(p.x) - .58)))) * end;
  vec4 c = vec4(vec3(.26, .14, .07) * (.05 + 1.2 * warm * uLampOn + .10 * uGlow), 1.) * lad;
  // the body, sitting sideways: coat, legs, one hand on the rope, the other with the lamp
  float fly = uWind, flap = sin(uPhase * 5. + o.y * 2.) * .10 * fly, breath = .02 * sin(uPhase * 1.1); vec2 hip = vec2(-.02, .18), neck = vec2(.02, 1.42 + breath), head = vec2(.10, 1.86 + breath);
  float legs = min(min(seg(o, hip, vec2(.78, .16), .21, .16), seg(o, vec2(.78, .16), vec2(.70 - .3 * fly, -.86), .15, .10)), min(seg(o, hip, vec2(.62, .02), .20, .15), seg(o, vec2(.62, .02), vec2(.40 - .35 * fly, -.98), .14, .10))); legs = min(legs, min(seg(o, vec2(.70 - .3 * fly, -.90), vec2(.92 - .3 * fly, -.95), .10, .08), seg(o, vec2(.40 - .35 * fly, -1.02), vec2(.62 - .35 * fly, -1.08), .10, .08)));
  float coat = seg(o, hip, neck, .36, .24); vec2 tail = mix(vec2(-.34, -.86), vec2(-1.75, .62), fly) + vec2(0., flap); vec2 mid = mix(vec2(-.24, -.30), vec2(-.92, .36), fly) + vec2(0., -flap); coat = min(coat, min(seg(o, hip + vec2(-.08, .02), mid, .30, .30 - .04 * fly), seg(o, mid, tail, .28, .20 - .12 * fly)));
  vec2 sc = mix(vec2(-.34, .80), vec2(-1.25, 1.72), fly) + vec2(0., 1.6 * flap); float scarf = min(seg(o, neck + vec2(0., .06), neck + vec2(.10, .08), .17, .17), seg(o, neck + vec2(-.06, .06), sc, .11, .07));
  float arm = min(min(seg(o, neck + vec2(0., -.14), vec2(.72, .92), .14, .11), seg(o, vec2(.72, .92), lamp + vec2(-.06, .50), .11, .07)), min(seg(o, neck + vec2(-.04, -.14), vec2(-.42, 1.02), .14, .11), seg(o, vec2(-.42, 1.02), vec2(-.50, 1.62), .10, .08)));
  float hd = length((o - head) * vec2(1., .92)) - .25, hat = min(seg(o, head + vec2(-.30, .13), head + vec2(.34, .13), .045, .045), seg(o, head + vec2(-.02, .20), head + vec2(-.04, .36), .22, .17));
  float whole = min(min(min(legs, coat), min(arm, scarf)), min(hd, hat)), edge = smoothstep(-.20, .0, whole); vec2 n2 = vec2(dFdx(whole), dFdy(whole)); n2 /= max(length(n2), 1e-5); float turn = smoothstep(-.3, 1., dot(n2, normalize(lamp - o))), rim = edge * turn;
  vec3 wool = vec3(.085, .020, .026); if (legs < coat) wool = vec3(.026, .020, .036); if (scarf < min(coat, hd)) wool = vec3(.42, .11, .03); if (hd < min(coat, scarf)) wool = vec3(.36, .17, .09); if (hat < hd) wool = vec3(.045, .025, .040);
  float a = (1.-smoothstep(-w,w, whole)); vec3 fig = wool * (.06 + uLampOn * warm * (.10 + 1.3 * turn) + .10 * uGlow) + vec3(1., .50, .18) * rim * rim * warm * uLampOn * .42; c = mix(c, vec4(fig, 1.), a);
  // the lamp: a small cage round a flame
  vec2 l = o - lamp; float cage = min(abs(length(l * vec2(1.2, .9)) - .27) - .022, seg(l, vec2(0., .28), vec2(-.03, .46), .03, .03)); c = mix(c, vec4(.05, .025, .012, 1.), (1.-smoothstep(-w,w, cage))); float ll = dot(l, l); c.rgb += vec3(1., .58, .22) * uLampOn * (6.5 * exp(-ll * 34.) + .75 * exp(-ll * 3.6) + .16 * exp(-ll * .42)) * (1.-smoothstep(3.4,5.4, length(l)));
  for (int i = 0; i < 6; i++) { float k = float(i), b = uPhase * (.9 + .13 * k) + k * 2.4; vec2 m = l - vec2(cos(b) * (.55 + .16 * k), sin(b * 1.31 + k) * (.45 + .12 * k)); m.x /= .35 + .65 * abs(sin(uPhase * 9. + k * 2.)); c.rgb += vec3(1., .74, .46) * uLampOn * 1.1 * exp(-dot(m, m) * 210.); }
  gl_FragColor = c; }`
// Long ropes from the crown, and warm motes that the fire carries up.
export const ROPE_VERT = `attribute vec4 aRope; uniform vec3 uTop; uniform float uSway, uPhase, uWide; varying float vD, vX; void main(){ float s = position.y, b = aRope.x; vec3 p = uTop + vec3(sin(b) * 5.2, -.4, cos(b) * 5.2); float sw = s * s; p += vec3(sin(b) * sw * aRope.y * (.35 + uWide), -s * aRope.z, cos(b) * sw * aRope.y * (.35 + uWide)); p.x += sw * (uSway * 3.4 + 1.1 * sin(uPhase * .37 + aRope.w)) + .5 * s * sin(s * 7. - uPhase * .8 + aRope.w) * abs(uSway); p.z += sw * 1.2 * cos(uPhase * .31 + aRope.w);
  vec4 m = modelViewMatrix * vec4(p, 1.); vD = -m.z; vX = position.x; m.x += position.x * max(.085, .0011 * vD); gl_Position = projectionMatrix * m; }`
export const ROPE_FRAG = `varying float vD, vX; uniform float uGlow, uLampOn; void main(){ gl_FragColor = vec4(vec3(.26, .13, .06) * (.03 + .10 * uGlow) * (.4 + .6 * sqrt(max(0., 1. - vX * vX))), (1. - smoothstep(.55, 1., abs(vX))) * smoothstep(3., 9., vD)); }`
export const MOTE_VERT = `attribute vec4 aMote; uniform float uRise, uPhase, uPixel, uWide; varying float vA; void main(){ float h = fract(aMote.y + uRise * (.5 + aMote.w) * .02); vec3 p = vec3(sin(aMote.x) * aMote.z * (8. + 20. * uWide), -34. + 74. * h, cos(aMote.x) * aMote.z * (8. + 20. * uWide)); p.x += sin(uPhase * .4 + aMote.w * 40.) * 1.1; p.z += cos(uPhase * .33 + aMote.w * 60.) * 1.1; vec4 m = modelViewMatrix * vec4(p, 1.); float d = max(1., -m.z); vA = smoothstep(5., 12., d) * smoothstep(0., .1, h) * (1.-smoothstep(.75,1., h)) * (.5 + .5 * aMote.w); gl_PointSize = clamp(uPixel * 52. / d, 1.5, 5.); gl_Position = projectionMatrix * m; }`
export const MOTE_FRAG = `varying float vA; uniform float uGlow; void main(){ vec2 p = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vec3(1., .62, .30) * exp(-dot(p, p) * 3.) * vA * (.05 + .55 * uGlow), 1.); }`
