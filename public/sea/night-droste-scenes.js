// The five painted worlds of the droste picture, each a small place known
// from its outline and one light: a study, a greenhouse, a bed of clouds, a
// corridor, a theatre. Four to six soft layers apiece, no outlines, one warm
// source and one cool shade. Level coordinates: p.x in [-uA, uA], p.y in
// [-1, 1]; the nested picture hangs at C in every world (see rooms file).
export const HELP_GLSL = `
uniform float uTime, uKick, uGather, uLow, uChanged, uA, uSeed, uSway;
const vec2 C = vec2(0., .32);
const float TH = 1.0472;
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.) * 43758.5453); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdSeg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  return length(pa - ba * h);
}
float soft(float d, float w){ return 1. - smoothstep(-w, w, d); }
float ell(vec2 p, vec2 r){ return (length(p / r) - 1.) * min(r.x, r.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
float brush(vec2 p, float s){ return .82 + .36 * vnoise(p * s + vec2(0., p.x * 2.)); }
// Layers shift against each other as we come nearer (par), and a little
// with the eye's drift. lay is 0 at the far wall, 1 in the foreground.
vec2 lay(vec2 p, float layD, float par){
  return p - vec2((layD - .45) * par * .055 + uSway * layD * .8,
                  (layD - .45) * par * .014);
}
vec3 glowAt(vec2 p, vec2 at, vec3 tint, float reach, float strength){
  vec2 d = p - at;
  return tint * strength * exp(-dot(d, d) / max(reach, 1e-5));
}
float lampFlick(){ return 1. + .05 * sin(uTime * 11.3) + .04 * sin(uTime * 23.7) + .12 * uKick; }
`

export const SCENE_GLSL = `
// A cat, curled asleep or sitting awake, as one dark shape with a warm rim
// on the lamp side. Returns coverage; rim is written through the colour mix
// by the caller using the same distance.
float catDist(vec2 p, vec2 at, float s, float awake){
  vec2 q = (p - at) / s;
  float breath = .012 * sin(uTime * 1.6) * (1. - awake);
  float body = ell(q - vec2(-.03, breath), vec2(.17, .09 + breath));
  float head = length(q - vec2(.13, .05 + .16 * awake)) - .062;
  float chest = ell(q - vec2(.08, .02 + .09 * awake), vec2(.07, .11));
  float earA = sdBox(rot2(q - vec2(.105, .115 + .16 * awake), .45 + .8 * uKick * (1. - awake)), vec2(.015, .04));
  float earB = sdBox(rot2(q - vec2(.165, .11 + .16 * awake), -.35), vec2(.014, .036));
  float tail = sdSeg(q, vec2(-.18, -.03), vec2(-.04, -.09)) - .022;
  float tail2 = sdSeg(q, vec2(-.04, -.09), vec2(.1, -.085 + .05 * awake)) - .019;
  float paw = sdSeg(q, vec2(.1, -.02), vec2(.13, -.09)) - .02;
  float d = min(min(body, head), min(min(earA, earB), min(tail, tail2)));
  d = min(d, mix(d, min(chest, paw), awake));
  return d * s;
}

// (a) A dark study: bookshelves in cool shade, a round table, a lamp, and
// a cat asleep in its light. Awake, she sits up and looks at us.
vec3 sceneStudy(vec2 p, float aa, float det, float par, float awake){
  vec2 far = lay(p, 0., par), mid = lay(p, .45, par), near = lay(p, .85, par);
  vec3 col = mix(vec3(.016, .014, .02), vec3(.045, .032, .026), smoothstep(-1., .9, far.y));
  col *= brush(far, 6.);
  // A bookcase wall across the whole back, spines muted in cool shade,
  // the picture hanging over it.
  float rows = .5 + .5 * cos(far.y * 30.);
  float spines = .5 + .5 * cos(far.x * 120. + floor(far.y * 4.8) * 7.);
  vec3 bookC = mix(vec3(.04, .024, .018), vec3(.085, .052, .032), spines * rows);
  bookC = mix(bookC, vec3(.025, .04, .045), step(.74, hash21(vec2(floor(far.x * 20.), floor(far.y * 4.8)))));
  float caseM = smoothstep(-.52, -.42, far.y) * (1. - smoothstep(.86, .96, far.y));
  col = mix(col, bookC * (.4 + .6 * det), caseM * .9);
  col *= 1. - .5 * caseM * smoothstep(.78, .97, rows);
  col *= 1. - .35 * caseM * exp(-abs(fract(far.x / (.3 * uA + .08) + .5) - .5) * (.3 * uA + .08) / .008);
  // Floor boards running away, dark behind her.
  float floorM = 1. - smoothstep(-.58, -.5, mid.y);
  vec3 floorC = vec3(.028, .018, .012) * (.6 + .4 * smoothstep(-1., -.5, mid.y));
  floorC *= .9 + .18 * cos(mid.x * 30. / (.3 + max(-.5 - mid.y, 0.) * 2.));
  col = mix(col, floorC, floorM);
  // Round table: top ellipse catching the lamp, pedestal, soft shadow.
  vec2 tableAt = vec2(-.04, -.42);
  col = mix(col, vec3(.008, .006, .005), soft(ell(mid - tableAt - vec2(.03, -.16), vec2(.36, .1)), aa * 6.) * .7);
  float ped = soft(sdBox(mid - vec2(tableAt.x, -.68), vec2(.035, .2)), aa * 2.);
  col = mix(col, vec3(.03, .02, .014), ped);
  float top = soft(ell(mid - tableAt, vec2(.37, .095)), aa * 2.);
  vec3 topC = mix(vec3(.09, .055, .03), vec3(.34, .2, .1), exp(-length((mid - vec2(.14, -.4)) / vec2(.3, .12))));
  col = mix(col, topC * brush(mid, 9.), top);
  col += vec3(.5, .28, .12) * exp(-abs(ell(mid - tableAt, vec2(.37, .095))) / .012) * .35;
  // Lamp on the table: stem, shade, the one warm source.
  vec2 lampAt = vec2(.17, -.26);
  float stem = soft(sdSeg(mid, vec2(.17, -.42), vec2(.17, -.3)), aa) ;
  col = mix(col, vec3(.06, .045, .03), stem * step(abs(mid.x - .17), .012));
  float shade = soft(sdBox(mid - lampAt, vec2(.075 - .02 * (mid.y - lampAt.y) * 4., .055)), aa * 2.);
  col = mix(col, vec3(.85, .48, .2) * lampFlick(), shade);
  col += glowAt(p, lampAt, vec3(1.5, .72, .3), .16, .55 * lampFlick());
  col += glowAt(p, lampAt, vec3(2.6, 1.4, .6), .012, 1.6 * lampFlick());
  // Cat curled on the table in the light, dark with a warm rim.
  vec2 catAt = vec2(-.17, -.315);
  float cd = catDist(near, catAt, 1., awake);
  float catM = soft(cd, aa * 2.5);
  vec3 catC = mix(vec3(.012, .01, .014), vec3(.16, .09, .05), exp(-max(lampAt.x - near.x, 0.) * 3.));
  col = mix(col, catC, catM);
  col += vec3(.9, .45, .18) * exp(-abs(cd) / .008) * smoothstep(-.05, .25, near.x - catAt.x) * .5;
  if(awake > .5){
    vec2 eyeAt = catAt + vec2(.145, .215);
    col += glowAt(near, eyeAt, vec3(1.8, 1.1, .4), .00035, 2.2);
    col += glowAt(near, eyeAt + vec2(.035, .004), vec3(1.8, 1.1, .4), .00035, 2.2);
  }
  // Papers and a cup, small still life at the table's near edge.
  col = mix(col, vec3(.22, .19, .15), soft(sdBox(near - vec2(.02, -.455), vec2(.09, .018)), aa * 2.) * .8);
  col = mix(col, vec3(.3, .3, .32), soft(ell(near - vec2(-.3, -.44), vec2(.028, .02)), aa) * .8);
  return col;
}

// (b) A greenhouse at night: glass wall and moon, trees beyond, large
// leaves in front, one small lantern low.
vec3 sceneGreen(vec2 p, float aa, float det, float par){
  vec2 far = lay(p, 0., par), mid = lay(p, .5, par), near = lay(p, .9, par);
  vec3 col = mix(vec3(.006, .016, .02), vec3(.02, .05, .055), smoothstep(-1., 1., far.y));
  // Moon, small and high left, with a halo in the glass.
  vec2 moonAt = vec2(-.55 * uA, .68);
  col += glowAt(far, moonAt, vec3(.5, .62, .7), .1, .5);
  col = mix(col, vec3(1.15, 1.25, 1.3), soft(length(far - moonAt) - .045, aa * 2.));
  col = mix(col, vec3(.55, .65, .72), soft(length(far - moonAt - vec2(.02, .012)) - .038, aa * 3.) * .55);
  // Trees beyond the glass, one dark band with a broken top.
  float treeLine = .18 + .16 * vnoise(vec2(far.x * 4.5, 3.)) + .05 * sin(far.x * 9.);
  float trees = 1. - smoothstep(treeLine - .05, treeLine + .05, far.y);
  col = mix(col, vec3(.008, .026, .02) * brush(far, 8.), trees * smoothstep(-.75, -.2, far.y));
  // Glass panes: soft mullions and one diagonal sheen.
  float mullV = exp(-abs(fract(far.x / (.34 * uA + .1) + .5) - .5) * (.34 * uA + .1) / .006);
  float mullH = exp(-abs(fract(far.y / .42 + .5) - .5) * .42 / .006);
  col += vec3(.1, .16, .17) * max(mullV, mullH) * .35 * det;
  col += vec3(.14, .2, .2) * exp(-abs(far.x * .7 + far.y - .55) / .16) * .22;
  // Mist low in the house.
  col = mix(col, vec3(.05, .09, .085), (1. - smoothstep(-.7, -.15, mid.y)) * (.35 + .3 * vnoise(mid * vec2(3., 7.))) * det);
  // Large leaves: tapered shapes from the sides and below, moon rim on top.
  for(int k = 0; k < 7; k++){
    float fk = float(k);
    float sideSign = mod(fk, 2.) < .5 ? -1. : 1.;
    vec2 base = vec2(sideSign * (uA + .08), -.85 + fk * .16);
    vec2 tip = vec2(sideSign * (uA * .38 + .1 * hash21(vec2(fk, 2.))), -.35 + fk * .17 + .03 * sin(uTime * .8 + fk * 2.1));
    vec2 q = near;
    float d = sdSeg(q, base, tip);
    float along = clamp(dot(q - base, tip - base) / max(dot(tip - base, tip - base), 1e-5), 0., 1.);
    float width = .085 * sin(3.1416 * pow(along, .75)) + .004;
    float leaf = soft(d - width, aa * 3.);
    vec3 leafC = mix(vec3(.012, .05, .026), vec3(.05, .16, .07), along * .7 + .3 * vnoise(q * 14. + fk));
    col = mix(col, leafC * brush(q, 10.), leaf);
    col += vec3(.35, .55, .5) * exp(-abs(d - width) / .007) * step(tip.y, q.y + width) * .28;
    col += vec3(.06, .14, .06) * exp(-d / .006) * leaf;
  }
  // Pots along the bottom, one lantern warm among them.
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    vec2 potAt = vec2((fk - 1.5) * .42 * uA - .05, -.88);
    float pot = soft(sdBox(near - potAt, vec2(.09, .11)), aa * 3.);
    col = mix(col, vec3(.05, .03, .022), pot);
    col = mix(col, vec3(.02, .07, .035), soft(ell(near - potAt - vec2(0., .17), vec2(.13, .1)), aa * 4.) * .9);
  }
  vec2 lantAt = vec2(.3 * uA, -.72);
  col += glowAt(p, lantAt, vec3(1.4, .7, .28), .05, .8 * lampFlick());
  col = mix(col, vec3(1.7, .95, .4) * lampFlick(), soft(sdBox(near - lantAt, vec2(.022, .034)), aa));
  return col;
}

// (c) A bed of clouds at dusk, a paper lamp hanging over it, a child
// asleep. Deep indigo and rose, never pale.
vec3 sceneCloud(vec2 p, float aa, float det, float par){
  vec2 far = lay(p, 0., par), mid = lay(p, .45, par), near = lay(p, .85, par);
  vec3 col = mix(vec3(.012, .01, .03), vec3(.05, .03, .075), smoothstep(-.4, 1., far.y));
  col = mix(col, vec3(.16, .055, .06), exp(-abs(far.y + .18) / .22) * .8);
  // Stars, few and small, high up.
  vec2 starCell = floor(far * vec2(26., 26.));
  float star = step(.965, hash21(starCell)) * exp(-length(fract(far * 26.) - .5) * 9.);
  col += vec3(.7, .75, .9) * star * smoothstep(.15, .7, far.y) * det;
  // Far cloud sea, billows with rose tops.
  float sea = -.28 + .13 * vnoise(vec2(far.x * 3.2, 7.)) + .05 * sin(far.x * 5. + 1.);
  float seaM = 1. - smoothstep(sea - .07, sea + .07, far.y);
  vec3 seaC = mix(vec3(.03, .025, .06), vec3(.13, .06, .09), smoothstep(-.8, sea, far.y));
  seaC *= .8 + .45 * vnoise(far * vec2(6., 11.));
  col = mix(col, seaC, seaM);
  col += vec3(.55, .2, .16) * exp(-abs(far.y - sea) / .03) * .5;
  // The bed: one great mound of cloud, warm where the lamp hangs.
  float bed = ell(mid - vec2(-.02, -.62), vec2(.62 * uA + .25, .42));
  bed += .05 * (vnoise(mid * vec2(5., 8.)) - .5);
  float bedM = soft(bed, aa * 8.);
  vec3 bedC = mix(vec3(.025, .02, .05), vec3(.11, .07, .1), smoothstep(-1., -.25, mid.y));
  bedC = mix(bedC, vec3(.3, .16, .1), exp(-length((mid - vec2(.26, -.38)) / vec2(.45, .3))) * .8);
  bedC *= .85 + .35 * vnoise(mid * vec2(7., 12.));
  col = mix(col, bedC, bedM);
  col += vec3(.5, .22, .14) * exp(-abs(bed) / .025) * smoothstep(-.7, -.2, mid.y) * .45;
  // Child asleep in the bed: head, hair, blanket mound, breathing.
  float breath = .008 * sin(uTime * 1.1);
  vec2 childAt = vec2(-.1, -.34 + breath);
  float blanket = soft(ell(near - childAt - vec2(.1, -.05), vec2(.24, .1)), aa * 4.);
  col = mix(col, mix(vec3(.05, .03, .07), vec3(.16, .08, .1), exp(-max(.2 - near.x, 0.) * 2.)), blanket);
  float head = soft(length(near - childAt) - .062, aa * 2.);
  col = mix(col, vec3(.32, .19, .13), head);
  float hair = soft(ell(near - childAt - vec2(-.015, .025), vec2(.066, .05)), aa * 2.);
  col = mix(col, vec3(.03, .018, .02), hair * smoothstep(-.02, .05, near.y - childAt.y));
  col += vec3(.8, .4, .18) * exp(-abs(length(near - childAt) - .062) / .006) * smoothstep(0., .2, near.x - childAt.x) * .4;
  // Paper lamp on a string from above, swaying a little, the warm source.
  float sway = .03 * sin(uTime * .7) * (1. - uGather * .7);
  vec2 lampAt = vec2(.33 + sway, -.17);
  float cord = exp(-abs(near.x - mix(.33, lampAt.x, (1. - smoothstep(lampAt.y, 1., near.y)))) / .0035);
  col += vec3(.2, .16, .14) * cord * smoothstep(lampAt.y + .07, lampAt.y + .12, near.y) * det;
  col += glowAt(p, lampAt, vec3(1.6, .8, .34), .14, .7 * lampFlick());
  float globe = soft(ell(near - lampAt, vec2(.075, .09)), aa * 2.);
  vec3 globeC = mix(vec3(.9, .45, .18), vec3(2.4, 1.35, .55), exp(-length((near - lampAt) / vec2(.06, .07))));
  globeC *= .92 + .12 * cos((near.y - lampAt.y) * 90.);
  col = mix(col, globeC * lampFlick(), globe);
  // Near cloud wisps crossing low, dark in front.
  float wisp = (1. - smoothstep(-.95, -.55, near.y)) * (.4 + .6 * vnoise(near * vec2(4., 9.) + vec2(uTime * .03, 0.)));
  col = mix(col, vec3(.014, .012, .03), wisp * .65 * det);
  return col;
}

// (d) A long corridor: doors open along both walls, a strip of light from
// each, the picture at the far end.
vec3 sceneCorridor(vec2 p, float aa, float det, float par){
  vec2 far = lay(p, 0., par), mid = lay(p, .5, par), near = lay(p, .9, par);
  // Perspective walls converging on the picture centre.
  vec2 rel = far - C;
  float side = smoothstep(.18, .9, abs(rel.x) / max(uA, .3));
  vec3 col = mix(vec3(.05, .04, .035), vec3(.028, .024, .03), side);
  col = mix(col, vec3(.07, .055, .04), smoothstep(.55, 1., far.y));
  col *= brush(far, 7.);
  // Floor: boards and a worn runner running to the far wall.
  float floorM = 1. - smoothstep(-.52, -.44, mid.y);
  float persp = .25 + max(-.44 - mid.y, 0.) * 1.6;
  vec3 floorC = vec3(.045, .032, .022) * (.55 + .45 * smoothstep(-1., -.44, mid.y));
  floorC *= .88 + .2 * cos(mid.x * 22. / persp);
  float runner = soft(sdBox(vec2(mid.x, 0.), vec2(.16 * persp + .04, 1.)), aa * 4.);
  floorC = mix(floorC, vec3(.11, .035, .04), runner * .85);
  col = mix(col, floorC, floorM);
  // Ceiling beams shrinking away.
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    float by = .98 - fk * .17;
    float beam = exp(-abs(far.y - by) / (.012 + fk * .004)) * (1. - smoothstep(.4, 1.05, abs(far.x) / max(uA, .3) + fk * .12));
    col *= 1. - .45 * beam * det;
  }
  // Doors: three a side, nearer larger, each open on warm or cool light,
  // its strip thrown across the floor.
  for(int k = 0; k < 6; k++){
    float fk = float(k);
    float sideSign = mod(fk, 2.) < .5 ? -1. : 1.;
    float rank = floor(fk * .5);
    float doorX = sideSign * (uA + .03 - rank * .055);
    float doorW = .17 - rank * .045;
    float doorTop = .78 - rank * .17;
    float doorBot = -.5 + rank * .015;
    vec2 q = mid - vec2(doorX, (doorTop + doorBot) * .5);
    float door = soft(sdBox(q, vec2(doorW, (doorTop - doorBot) * .5)), aa * 3.);
    vec3 lightC = mod(fk, 3.) < 1.5 ? vec3(.85, .5, .22) : vec3(.4, .55, .7);
    float flick = .9 + .1 * sin(uTime * 7. + fk * 3.1);
    col = mix(col, lightC * (.55 + .45 * smoothstep(doorBot, doorTop, mid.y)) * flick, door * .92);
    // The door leaf itself, swung toward us, dark against its light.
    float leaf = soft(sdBox(mid - vec2(doorX - sideSign * doorW * .98, (doorTop + doorBot) * .5),
                             vec2(.02, (doorTop - doorBot) * .52)), aa * 3.);
    col = mix(col, vec3(.035, .026, .02), leaf * .95);
    col += lightC * exp(-abs(mid.x - (doorX - sideSign * doorW * .72)) / .008)
         * smoothstep(doorBot, doorBot + .1, mid.y) * (1. - smoothstep(doorTop - .1, doorTop, mid.y)) * .8;
    // Strip of light on the floor, widening toward the eye.
    float stripC = doorX * .55;
    float strip = exp(-abs(mid.x - stripC) / (.05 + max(-.44 - mid.y, 0.) * .12))
                * (1. - smoothstep(-.62, -.44, mid.y)) * smoothstep(-1.02, -.7, mid.y);
    col += lightC * strip * .34 * flick * det;
  }
  // Wall lamps between doors, small warm points going away.
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    float sideSign = mod(fk, 2.) < .5 ? -1. : 1.;
    vec2 lampAt = vec2(sideSign * uA * (.78 - floor(fk * .5) * .3), .62 - floor(fk * .5) * .14);
    col += glowAt(mid, lampAt, vec3(1.4, .75, .32), .012, .8 * lampFlick());
  }
  // Foreground door frames at the very edges, near and dark.
  float edge = smoothstep(uA * .9, uA * 1.02, abs(near.x));
  col = mix(col, vec3(.012, .01, .012), edge * .85);
  return col;
}

// (e) A theatre: red curtain parted, one chair on the stage in a pool of
// light, dust in the beam.
vec3 sceneTheatre(vec2 p, float aa, float det, float par){
  vec2 far = lay(p, 0., par), mid = lay(p, .45, par), near = lay(p, .9, par);
  vec3 col = mix(vec3(.01, .008, .014), vec3(.03, .02, .03), smoothstep(-1., 1., far.y));
  // Back wall of the stage, deep blue-black behind the picture.
  col = mix(col, vec3(.016, .02, .04) * brush(far, 6.), soft(sdBox(far - vec2(0., .25), vec2(.55 * uA + .2, .75)), aa * 8.));
  // Stage floor boards with the light pool.
  float floorM = 1. - smoothstep(-.55, -.47, mid.y);
  vec3 floorC = vec3(.05, .034, .02) * (.5 + .5 * smoothstep(-1., -.47, mid.y));
  floorC *= .9 + .16 * cos(mid.x * 34. / (.3 + max(-.47 - mid.y, 0.) * 2.));
  col = mix(col, floorC, floorM);
  col += vec3(.85, .62, .34) * exp(-length((mid - vec2(.02, -.62)) / vec2(.34, .13))) * .5 * floorM;
  // Spotlight cone from high right, dust motes inside it.
  float cone = soft(abs(mid.x - mix(.3, .02, (1. - smoothstep(-.6, 1., mid.y)))) - mix(.03, .3, (1. - smoothstep(-.6, 1., mid.y))), aa * 10.);
  col += vec3(.75, .58, .34) * cone * .16 * det;
  vec2 moteCell = floor(mid * vec2(30., 30.) + vec2(0., uTime * .6));
  float mote = step(.93, hash21(moteCell)) * exp(-length(fract(mid * 30. + vec2(0., uTime * .6)) - .5) * 8.);
  col += vec3(.9, .75, .5) * mote * cone * .8 * det;
  // The single chair, centre stage, back to us, rimmed by the spot.
  vec2 chairAt = vec2(.02, -.42);
  vec2 q = near - chairAt;
  float backD = min(min(sdBox(q - vec2(-.078, .13), vec2(.016, .14)),
                        sdBox(q - vec2(.078, .13), vec2(.016, .14))),
                    min(sdBox(q - vec2(0., .255), vec2(.095, .028)),
                        sdBox(q - vec2(0., .12), vec2(.085, .02))));
  float chairD = min(backD,
                 min(sdBox(q - vec2(0., -.02), vec2(.1, .022)),
                 min(sdSeg(q, vec2(-.085, -.04), vec2(-.1, -.3)) - .014,
                     sdSeg(q, vec2(.085, -.04), vec2(.1, -.3)) - .014)));
  float chairM = soft(chairD, aa * 2.);
  col = mix(col, vec3(.014, .01, .01), chairM);
  col += vec3(1., .72, .4) * exp(-abs(chairD) / .006) * smoothstep(-.05, .15, q.x) * .55;
  col = mix(col, vec3(.006, .005, .006), soft(ell(near - chairAt - vec2(.04, -.33), vec2(.2, .045)), aa * 5.) * .75);
  // Curtain: two great folds parted in the middle, valance above.
  for(int side = 0; side < 2; side++){
    float sideSign = side == 0 ? -1. : 1.;
    vec2 cq = near;
    float inner = sideSign * (.34 * uA + .1 + .16 * (1. - smoothstep(-.7, .9, cq.y)) + .012 * sin(uTime * .9 + sideSign));
    float curtainM = sideSign < 0. ? 1. - smoothstep(inner - .05, inner + .05, cq.x)
                                   : smoothstep(inner - .05, inner + .05, cq.x);
    float folds = .5 + .5 * cos(cq.x * 46. + 2.2 * sin(cq.y * 3. + sideSign));
    vec3 curtainC = mix(vec3(.045, .006, .012), vec3(.3, .035, .045), pow(folds, 2.2));
    curtainC *= .55 + .45 * smoothstep(-1., .8, cq.y);
    curtainC = mix(curtainC, vec3(.42, .1, .07), exp(-abs(cq.x - inner) / .05) * .55);
    col = mix(col, curtainC * brush(cq, 9.), curtainM);
  }
  float valance = smoothstep(.78, .88, near.y);
  float vFolds = .5 + .5 * cos(near.x * 40.);
  col = mix(col, mix(vec3(.04, .005, .01), vec3(.26, .03, .04), pow(vFolds, 2.)), valance * .96);
  col += vec3(.5, .3, .12) * exp(-abs(near.y - .8) / .012) * .5;
  // Footlights: a row of small warm points along the stage edge.
  for(int k = 0; k < 5; k++){
    float fk = float(k);
    vec2 footAt = vec2((fk - 2.) * .34 * uA, -.93);
    col += glowAt(near, footAt, vec3(1.5, .8, .34), .006, .9 * lampFlick()) * det;
  }
  return col;
}
`
