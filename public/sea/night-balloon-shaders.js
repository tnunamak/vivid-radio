// The cloth of the balloon and everything painted on or hung in it. SHAPE gives the silk at any place on it (x round the envelope, y from the mouth to the crown): a narrow shaft of hanging
// folds while slack, a dome three times as wide when full, and between the two a wave that runs up it with weight, a little too far and back. Full: half a ball above the belly, a long
// cone below it. Slack: a shaft of curtains hung from the crown, gathered shut at the mouth so there is no open underside. Her light is the night-her.js her(), in the silk's metres.
export const SHAPE = `
uniform float uT, uHold, uGather, uPhase, uSeed, uSkirt, uOutside; uniform vec3 uTop;
const float TAU = 6.2831853;
float fillAt(vec2 q){ float a = q.x * TAU, s = clamp(q.y, 0., 1.);
  float x = uT - .05 - .95 * s - .13 * (sin(a * 3. + uSeed) + .7 * sin(a * 7. + 2. * uSeed));
  float up = x <= 0. ? 0. : 1. - exp(-3.3 * x) * (cos(4.6 * x) + .72 * sin(4.6 * x));
  return up * smoothstep(0., 1., uHold * 1.7 - .7 * (1. - s) - .08 * (1. - uHold) * sin(a * 5.)); }
float lobeAt(vec2 q, float slack){ float a = q.x * TAU; return abs(sin(a * 12. + slack * (.55 * sin(a * 2. + q.y * 7. + uSeed) + .22 * sin(uPhase * .5 + q.y * 9.)))); }
// the skirt: what hangs out of the gathered mouth. q.x 2 to 3 round it, q.y outward. It hangs as a tassel from afar and unrolls under her as she comes (uSkirt)
vec3 skirtAt(vec2 q){ float a = q.x * TAU, front = .5 + .5 * cos(a), t = q.y, r = 1.1 + t * mix(20., 66., front * front) * mix(.30, 1., uSkirt), fold = abs(sin(a * 14. + .8 * sin(a * 3. + uSeed) + .5 * sin(t * 5. - uPhase * .3)));
  float lie = mix(.16, 1., uSkirt), out_ = r * lie, wave = sin(t * 7. - uPhase * .45 + 1.7 * sin(a * 2. + uSeed)) * t; return vec3(sin(a) * out_, -51.2 - r * .55 * (1. - lie) - lie * (.10 * r + .0042 * r * r) + (sqrt(fold + .001) - .6) * (.35 + .050 * r) + wave * 1.5 * lie, cos(a) * out_); }
vec3 silkAt(vec2 q){ if (q.x > 1.5) return skirtAt(q);
  float a = q.x * TAU, s = clamp(q.y, 0., 1.), f = fillAt(q), slack = clamp(1. - f, 0., 1.), lobe = lobeAt(q, slack);
  float up = max(0., s - .5) * 2., dn = max(0., .5 - s) * 2., r1 = s > .5 ? 39. * cos(up * 1.428) : 7. + 32. * cos(dn * 1.5708), y1 = s > .5 ? 5. + (uTop.y - 5.) * sin(up * 1.428) / .9898 : 5. - 60. * dn;
  r1 += (1.5 * sqrt(lobe) + (1.9 * sin(a * 4. + s * 9. + uSeed + uPhase * .30) + .55 * sin(a * 9. - s * 21. + uPhase * .22)) * sin(s * 5. - uPhase * .17)) * (1.-smoothstep(.82,1., s)) * smoothstep(0., .3, s);
  float low = (1.-smoothstep(.50,1., s)) * (.45 + .55 * smoothstep(0., .22, s)), deep = .62 + .38 * sin(a * 5. + uSeed + 1.2 * sin(s * 4.)), r0 = 5.6 + 8.2 * low - 3. * (1.-smoothstep(0.,.2, s)), y0 = mix(-52., uTop.y, s);
  float fine = abs(sin(a * 31. + 2.1 * sin(a * 3. + s * 6. + uSeed) + .9 * sin(s * 11. + a * 9.))), bx = fract(q.x * 24.) - .5, swag = sin(s * 92. + bx * bx * 15. + 3. * sin(a * 7.));
  float fold = pow(max(lobe + .0004,0.), .75) * (.35 + 3.3 * low) * deep + sqrt(fine + .0004) * (.10 + .95 * low) * (.55 + .45 * sin(a * 4. + s * 8.)) + swag * .15 * (.25 - bx * bx) * 4. * low + low * 1.5 * sin(a * 3. + s * 5. - uPhase * .33 + uSeed);
  r0 -= fold; r0 *= (1. - .26 * uGather * low) * (.16 + .84 * smoothstep(0., .05, s)); y0 -= low * 1.3 * lobe;
  float neck = smoothstep(.90, .96, s) * (1. - uOutside); float sw = (s - .42) / .21, lb = (s - .986) / .0075; r0 += 1.4 * exp(-sw * sw) * (1. - neck); r0 = mix(r0, .34, neck); r0 = mix(r0, .13, smoothstep(.96, .975, s) * (1. - uOutside)); r0 += .80 * exp(-lb * lb) * (1. - uOutside); r0 *= 1. - .55 * smoothstep(.992, 1., s);
  float lean = slack * low, wide = mix(r0, r1, f) + 1.5 * uOutside * smoothstep(.92, 1., s); return vec3(uTop.x * s + lean * 1.1 * sin(uPhase * .21 + s * 2.) + wide * sin(a), mix(y0, y1, f), uTop.z * s + wide * cos(a)); }
`
export const SILK_VERT = SHAPE + `varying vec2 vQ; varying vec3 vP; void main(){ vQ = uv; vP = silkAt(uv); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); gl_Position.z = -gl_Position.w + (gl_Position.z + gl_Position.w) * .1; }`
export const SILK_FRAG = SHAPE + `
uniform highp vec4 uHerAt, uHerLight; vec3 her(vec3 P, vec3 n){ highp vec3 d = uHerAt.xyz - P; highp float r = dot(d, d), k = 1. / (1. + r * uHerLight.w); return uHerLight.rgb * max((dot(n, d) * inversesqrt(r + 1e-4) + .08) / 1.08, 0.) * k * sqrt(k); }
varying vec2 vQ; varying vec3 vP; uniform vec3 uGore[24]; uniform vec3 uLamp, uEye; uniform float uLampOn, uGlow, uDusk, uWide, uOwn; uniform vec2 uRes;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float clear(float w){ return 1. - smoothstep(.15, .45, w); }
vec4 patchAt(vec2 g, vec2 c, vec2 h, vec3 cloth){ vec2 d = g - c; d.y *= 24.; d += .035 * sin(d.yx * vec2(9., 7.) + c.x); d = abs(d) - h; float m = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .05, w = fwidth(m) + .01, hem = (1.-smoothstep(.0,.05, abs(m + .05))) * step(.45, fract((g.x + g.y * 24.) * 9.)); return vec4(cloth * (1. - .5 * hem), 1. - smoothstep(-w, w, m)); }
void main(){
  vec2 q = vQ; vec3 p, pu, pv; for (int i = 0; i < 3; i++) { vec3 s = silkAt(i == 0 ? q : i == 1 ? q + vec2(.0012, 0.) : q + vec2(0., q.y > .99 ? -.002 : .002)); if (i == 0) p = s; else if (i == 1) pu = s - p; else pv = s - p; }
  if (q.y > .99) pv = -pv;
  vec3 V = uEye - vP; float dist = length(V); V /= dist; vec3 N = cross(pu, pv); N /= max(length(N), 1e-5); if (dot(N, V) < 0.) N = -N; vec3 T = pv / max(length(pv), 1e-5);
  float f = clamp(fillAt(q), 0., 1.), slack = 1. - f, lobe = lobeAt(q, slack), gf = q.x * 24., g = floor(gf), x = fract(gf), side = min(x, 1. - x), wx = fwidth(gf) + 1e-4;
  float skirt = step(1.5, q.x), gateD = length(vec2(min(q.x, 1. - q.x) / .105, (q.y - .157) / .095)), gateK = 1. - .88 * clamp(uWide, 0., 1.); if (gateD < gateK && skirt < .5) discard; float gateRim = (1. - skirt) * exp(-25. * (gateD - gateK) * (gateD - gateK));
  vec3 C = uGore[int(mod(g, 24.))];
  vec2 at = vec2(gf, q.y); vec4 pa = patchAt(at, vec2(11.42, .842), vec2(.17, .22), vec3(.20, .05, .02)); C = mix(C, pa.rgb, pa.a); pa = patchAt(at, vec2(10.4, .720), vec2(.20, .17), vec3(.10, .016, .05)); C = mix(C, pa.rgb, pa.a);
  float slub = noise(vec2(gf * 16., q.y * 9.)); C *= 1. + .16 * (slub - .5) * clear(fwidth(gf * 16.));
  float seam = (1.-smoothstep(.006,.028 + wx, side)), twin = (1.-smoothstep(0.,.012 + wx, abs(side - .07))) * clear(wx * 9.), band = abs(fract(q.y * 14.) - .5), wb = fwidth(q.y * 14.), tape = (1.-smoothstep(.006,.022 + wb, .5 - band)) * clear(wb * 5.);
  float face = max(abs(dot(N, V)), .05), thin = exp(-.55 * (1. / face - 1.)), cover = (1. - .60 * seam) * (1. - .28 * twin) * (1. - .26 * tape);
  float hollow = mix(1., .16 + .84 * smoothstep(0., .8, lobe), slack);
  vec3 col = vec3(.0016, .0013, .0042);
  float dusk = .30 + .70 * smoothstep(-.9, .9, dot(-N, normalize(vec3(-.75, .25, -.6))));
  float grey = dot(C, vec3(.3, .5, .2)); col += mix(C, vec3(grey), .22) * vec3(.62, .74, 1.55) * uDusk * dusk * (.35 + .65 * thin) * hollow * cover;
  vec3 L = uLamp - vP; float d2 = dot(L, L); L /= sqrt(d2); float lit = smoothstep(-.25, 1., dot(N, L)), near = 1. / (1. + d2 / 34.) * exp(-d2 / 900.); vec3 H = normalize(L + V); float th = dot(T, H), sheen = pow(max(0., 1. - th * th), 26.);
  col += (C * 1.6 + vec3(.105, .060, .034)) * vec3(1., .48, .17) * uLampOn * (1. - .88 * max(f, min(uGlow, 1.))) * (.25 + .75 * lit) * near * 24. * hollow * cover + vec3(1., .60, .30) * (C + .04) * uLampOn * sheen * 1.7 / (1. + d2 / 300.) * hollow;
  vec3 F = normalize(vec3(-22., -50., 6.) - vP); float soft = smoothstep(.05, .95, dot(N, F)), fp = fwidth(q.y * 150.), puck = 1. + .30 * f * exp(-side * 7.) * (noise(vec2(q.y * 190. + 6. * side, g * 7. + side * 3.)) - .5) * (1. - smoothstep(.12, .40, fp)), long_ = .86 + .28 * noise(vec2(gf * 5. + 3. * sin(q.y * 9.), q.y * 7.)), heart = .07 + .93 * pow(max(0., sin(3.14159 * x)), 2.); vec3 ga = vP - vec3(-17., 30., -22.), gb = vP - vec3(24., 22., -24.);
  float pool = .085 + 2.5 * exp(-dot(ga, ga) / 330.) + 1.35 * exp(-dot(gb, gb) / 330.) + .10 * (1.-smoothstep(.50,.72, q.y)), fire = uGlow * f * pool * heart * puck * long_ * cover * (.15 + .85 * soft * soft) * (.35 + .65 * thin);
  col += (C * vec3(1.15, .84, .70) * 1.7 + (C * C * vec3(2.2, 2.0, .7) + C * .16 + vec3(.060, .050, .018)) * vec3(1.3, .75, .42) * fire) * fire * 1.25;
  float go = uT - .05 - .95 * q.y; col += (C + .03) * vec3(1., .55, .25) * exp(-go * go * 9.) * step(.001, uT) * uGlow * 1.6 * heart;
  col = mix(col, vec3(.010, .006, .020) + uGlow * vec3(.016, .006, .010), (1. - exp(-dist / 190.)) * mix(.15, 1., uOwn));
  vec3 radial = normalize(vec3(vP.x, 0., vP.z) + 1e-4); col += (C * 1.4 + .04) * vec3(.45, .58, 1.) * smoothstep(-.1, .35, dot(radial, V)) * (1. - uOwn) * (.10 + .30 * max(dot(radial, normalize(vec3(-.75, .25, -.6))), 0.));
  col += her(vP, N) * (C * 1.3 + .05);
  col += (C * 1.5 + .012) * vec3(1., .55, .24) * gateRim * (uLampOn * .55 + uGlow * .3) * mix(1., .35, uOwn); float hemAt = gateD - gateK, hem = (1. - skirt) * (1. - smoothstep(.060, .075, hemAt)), round_ = sqrt(max(0., 1. - (hemAt / .034 - 1.) * (hemAt / .034 - 1.)));
  col = mix(col, vec3(.46, .25, .095) * (.20 + .80 * round_) * (.55 + .45 * sin(atan(q.y - .157, (q.x > .5 ? q.x - 1. : q.x) * .9) * 46. + hemAt * 60.)) * (.16 + .55 * uLampOn * exp(-max(0., q.y - .06) * 9.) + .22 * uLampOn), hem); // a rope is sewn into the edge of the gate
  float burn = slack * (1. - smoothstep(.30, .42, q.y)), fd = length(vP - vec3(0., -44., 3.)), climb = slack * (1. - uOwn) * (1. - skirt) * (.42 * exp(-q.y * 1.9) + .07) * (1. - smoothstep(.93, .955, q.y)); col += (C * 1.8 + .05) * vec3(1., .52, .20) * burn * uLampOn * 2.2 / (1. + fd * fd / 90.) * hollow * cover;
  col += (C * 2.1 + C * C * 2. + .012) * vec3(1., .60, .34) * climb * uLampOn * (.30 + .70 * thin) * (.45 + .55 * smoothstep(.0, .7, lobe)) * cover;
  float fl = length(vec2(min(q.x, 1. - q.x) / .018, (q.y - .048) / .032)) + 9. * skirt; col += vec3(1., .55, .18) * slack * uLampOn * (.85 + .15 * sin(uPhase * 7. + sin(uPhase * 13.))) * (3. * exp(-fl * fl) + .8 * exp(-fl * fl * .25));
  float da = abs(fract(q.x * 4.) - .5) * 1.5708, rope = exp(-da * da / .0009) * smoothstep(.30, .45, q.y) * (1. - smoothstep(.945, .960, q.y)) * slack * (1. - skirt); col = mix(col, vec3(.38, .23, .10) * (.45 + .55 * burn + .35 * uDusk * dusk), rope * .85);
  col = mix(col, vec3(.34, .20, .09) * (.35 + .40 * uLampOn), smoothstep(.948, .954, q.y) * (1. - smoothstep(.958, .964, q.y)) * slack * (1. - skirt) * (1. - uOutside));
  col = mix(col, vec3(1., .62, .25) * 1.6 * uLampOn, smoothstep(.976, .982, q.y) * (1. - smoothstep(.990, .996, q.y)) * slack * (1. - skirt) * (1. - uOutside));
  if (skirt > .5) { float fl2 = dot(vP.xz - vec2(0., 2.), vP.xz - vec2(0., 2.)); col = (C * (.24 + .9 * uLampOn / (1. + fl2 / 120.)) * mix(vec3(.55, .70, 1.5), vec3(1., .55, .26), 1. / (1. + fl2 / 260.)) + her(vP, N) * (C * 1.3 + .05)) * (.30 + .70 * smoothstep(-.1, .9, N.y)) * cover * (1. - .93 * smoothstep(.45, 1., q.y)) + vec3(.003, .006, .017); }
  vec2 c = (gl_FragCoord.xy / uRes - vec2(.5, .27)) * vec2(1., .92); col *= mix(1., mix(.26, 1., smoothstep(.13, .56, length(c))), uOwn);
  gl_FragColor = vec4(col, 1.);
}`
// The crown: a ring of rope and leather, its flap of silk, and above it the evening.
export const PLAIN_VERT = `varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
export const CROWN_FRAG = `varying vec2 v; uniform float uOpen, uGlow, uLampOn, uPhase, uDrift, uOutside, uOwn; uniform vec3 uFlap; uniform vec4 uHerLight;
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
  col += uHerLight.rgb * .03; float ca = (1.-smoothstep(1. - 1.5 * w,1., r)) * mix(1., max(fl, leather), uOutside) * uOwn; gl_FragColor = vec4(col * ca, ca); // in its own picture only; from the sea the silk hides it
  }`
// Somebody on the ladder, their lamp and the moths: one sheet, drawn with soft edges. Units of the world; x to the right, y up from the ring.
export const LADDER_FRAG = `varying vec2 v; uniform float uWind, uPhase, uLampOn, uGlow, uSway, uOwn; uniform vec4 uHerLight;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * h) - mix(ra, rb, h); }
float sm(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
void main(){ vec2 p = v; float w = .7 * length(vec2(dFdx(p.x), dFdy(p.y))) + .004, down = -p.y; p.x += uSway * .010 * down * down; vec2 o = p - vec2(0., -6.2); // o: from the rung they sit on
  vec2 lamp = vec2(1.62, .62 + .05 * sin(uPhase * .9)); float warm = exp(-.16 * dot(o - lamp, o - lamp));
  float end = (1.-smoothstep(9.1,9.3, down)) * step(0., down), rope = abs(abs(p.x) - .50) - .045, lad = (1.-smoothstep(-w,w, min(rope, max(abs(mod(down + .625, 1.05) - .525) - .05, abs(p.x) - .58)))) * end;
  vec4 c = vec4(vec3(.26, .14, .07) * (.05 + 1.2 * warm * uLampOn + .10 * uGlow), 1.) * lad;
  // the climber sits sideways on a rung: hood and cloak, one hand on the rope, the other with the lamp; when the silk fills the cloak flies
  float fly = uWind, flap = sin(uPhase * 5. + o.x * 2.4) * .13 * fly, breath = .02 * sin(uPhase * 1.1); vec2 hip = vec2(-.02, .20), neck = vec2(.03, 1.36 + breath), head = vec2(.12, 1.80 + breath);
  float legs = sm(sm(seg(o, hip, vec2(.74, .20), .22, .15), seg(o, vec2(.74, .20), vec2(.66 - .25 * fly, -.72), .145, .085), .10), sm(seg(o, hip, vec2(.56, .06), .21, .14), seg(o, vec2(.56, .06), vec2(.38 - .30 * fly, -.86), .135, .085), .10), .04); legs = sm(legs, min(seg(o, vec2(.66 - .25 * fly, -.80), vec2(.86 - .25 * fly, -.86), .10, .065), seg(o, vec2(.38 - .30 * fly, -.94), vec2(.58 - .30 * fly, -1.01), .10, .065)), .06);
  float body = sm(seg(o, hip, neck + vec2(-.02, -.22), .34, .25), seg(o, neck + vec2(-.15, -.16), neck + vec2(.15, -.20), .15, .14), .22);
  vec2 c1 = mix(vec2(-.40, .52), vec2(-.62, .84), fly), c2 = mix(vec2(-.46, -.42), vec2(-1.18, .62), fly) + vec2(0., flap), c3 = mix(vec2(-.34, -1.05), vec2(-1.86, .96), fly) + vec2(0., -1.5 * flap);
  float cloak = sm(body, sm(sm(seg(o, neck + vec2(-.12, -.12), c1, .20, .30), seg(o, c1, c2, .30, .25), .30), seg(o, c2, c3, .25, .05), .30), .30);
  float arm = min(sm(seg(o, neck + vec2(.08, -.18), vec2(.68, .86), .155, .115), seg(o, vec2(.68, .86), lamp + vec2(-.10, .46), .11, .060), .10), sm(seg(o, neck + vec2(-.10, -.18), vec2(-.44, 1.08), .15, .11), seg(o, vec2(-.44, 1.08), vec2(-.50, 1.60), .10, .070), .10)); cloak = sm(cloak, arm, .10);
  float face = length((o - head - vec2(.07, -.02)) * vec2(1.1, .92)) - .185, hood = sm(length((o - head - vec2(-.05, .03)) * vec2(1., .94)) - .275, seg(o, head + vec2(-.10, .14), head + vec2(-.34 - .10 * fly, .16 + flap), .16, .03), .16); cloak = sm(cloak, hood, .16);
  float scarf = min(seg(o, neck + vec2(-.06, .10), neck + vec2(.20, .10), .085, .075), seg(o, neck + vec2(.12, .06), neck + mix(vec2(.18, -.55), vec2(-.52, .02), fly) + vec2(0., flap), .070, .035));
  float whole = min(min(legs, cloak), scarf), edge = smoothstep(-.17, .0, whole); vec2 n2 = vec2(dFdx(whole), dFdy(whole)); n2 /= max(length(n2), 1e-5); vec2 toLamp = normalize(lamp - o); float turn = smoothstep(-.3, 1., dot(n2, toLamp)) * edge, fold = .5 + .5 * sin(o.x * 15. * (1. - .7 * fly) + o.y * mix(2.5, 15., fly) + 2. * sin(o.y * 3.));
  vec3 wool = vec3(.105, .016, .024) * (.62 + .55 * fold), skin = vec3(.40, .19, .10); if (legs < cloak) wool = vec3(.030, .022, .042); if (scarf < min(legs, cloak)) wool = vec3(.50, .15, .035);
  float a = (1.-smoothstep(-w,w, whole)); vec3 fig = wool * (.05 + uLampOn * warm * (.22 + 1.5 * turn) + .05 * uGlow) + vec3(1., .46, .15) * turn * turn * warm * uLampOn * .06; c = mix(c, vec4(fig, 1.), a);
  c = mix(c, vec4(skin * (.05 + uLampOn * warm * (.35 + 1.1 * smoothstep(-.12, .16, dot(o - head - vec2(.07, -.02), toLamp)))), 1.), (1. - smoothstep(-w, w, face)) * smoothstep(-.10, -.06, o.x - head.x)); // the face looks to the lamp out of the hood
  // the lamp: a small cage round a flame
  vec2 l = o - lamp; float cage = min(abs(length(l * vec2(1.2, .9)) - .27) - .022, seg(l, vec2(0., .28), vec2(-.03, .46), .03, .03)); c = mix(c, vec4(.05, .025, .012, 1.), (1.-smoothstep(-w,w, cage))); float ll = dot(l, l); c.rgb += vec3(1., .58, .22) * uLampOn * (6.5 * exp(-ll * 34.) + .75 * exp(-ll * 3.6) + .16 * exp(-ll * .42)) * (1.-smoothstep(3.4,5.4, length(l)));
  for (int i = 0; i < 6; i++) { float k = float(i), b = uPhase * (.9 + .13 * k) + k * 2.4; vec2 m = l - vec2(cos(b) * (.55 + .16 * k), sin(b * 1.31 + k) * (.45 + .12 * k)); m.x /= .35 + .65 * abs(sin(uPhase * 9. + k * 2.)); c.rgb += vec3(1., .74, .46) * uLampOn * 1.1 * exp(-dot(m, m) * 210.); }
  c.rgb += uHerLight.rgb * .03 * c.a; gl_FragColor = c * uOwn; }`
