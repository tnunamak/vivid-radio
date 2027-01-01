// The rooms of the droste picture, drawn as simple well-lit forms in level
// coordinates: p.x in [-uA, uA], p.y in [-1, 1]. Every level hangs its nested
// picture at the same place (centre C, half-size F in the main shader), turned
// a little, so the frames spiral like a shell. Types: 0 panelled wall,
// 1 winter kitchen, 2 glasshouse, 3 ship's cabin, 4 ballroom under dust
// sheets, 5 attic, 6 nursery, 7 the panelled wall again, with her before it.
export const ROOM_GLSL = `
uniform float uTime, uKick, uGather, uLow, uChanged, uA, uSeed;
const vec2 C = vec2(.03, .33);
const float TH = .05;
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.) * 43758.5453); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdSeg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  return length(pa - ba * h);
}
float fill(float d, float aa){ return 1. - smoothstep(-aa, aa, d); }
float ell(vec2 p, vec2 r){ return (length(p / r) - 1.) * min(r.x, r.y); }

// A sleeping cat, curled. Ear twitches on the kick; after the fall she lifts
// her head a little (uChanged), so the room is not quite what it was.
float catShape(vec2 p, vec2 at, float s, float aa){
  vec2 q = (p - at) / s;
  float body = ell(q - vec2(-.02, 0.), vec2(.16, .085));
  float head = length(q - vec2(.13, .045 + .03 * uChanged)) - .062;
  float earA = sdBox(rot2(q - vec2(.105, .115 + .03 * uChanged), .5 + .9 * uKick), vec2(.016, .04));
  float earB = sdBox(rot2(q - vec2(.16, .11 + .03 * uChanged), -.35), vec2(.015, .036));
  float tail = sdSeg(q, vec2(-.17, -.03), vec2(-.05, -.085)) - .022;
  float tail2 = sdSeg(q, vec2(-.05, -.085), vec2(.09, -.08)) - .02;
  float d = min(min(body, head), min(min(earA, earB), min(tail, tail2)));
  return fill(d * s, aa);
}
// A chair seen from the side, dark against the light.
float chairShape(vec2 p, vec2 at, float s, float aa){
  vec2 q = (p - at) / s;
  float back = sdBox(q - vec2(-.09, .16), vec2(.022, .19));
  float backTop = sdBox(q - vec2(-.09, .34), vec2(.035, .03));
  float seat = sdBox(q - vec2(0., 0.), vec2(.13, .025));
  float legA = sdSeg(q, vec2(-.1, -.02), vec2(-.12, -.3)) - .016;
  float legB = sdSeg(q, vec2(.11, -.02), vec2(.13, -.3)) - .016;
  float rung = sdSeg(q, vec2(-.11, -.2), vec2(.12, -.2)) - .01;
  return fill(min(min(back, backTop), min(seat, min(legA, min(legB, rung)))) * s, aa);
}
// The small jellyfish of light before the last wall, seen from behind.
vec3 jellyGlow(vec2 p, float aa){
  vec2 at = vec2(-.30, -.16 + .02 * sin(uTime * .7));
  vec2 q = p - at;
  float bell = ell(q, vec2(.085, .07));
  float skirt = sdBox(q - vec2(0., -.055 - .008 * sin(q.x * 90. + uTime * 2.)), vec2(.082, .02));
  float bellM = fill(max(bell, -skirt - .09), aa) * step(-.075, q.y);
  vec3 col = vec3(.55, .16, .34) * bellM * .55;
  col += vec3(1.1, .35, .62) * exp(-abs(bell) / .012) * step(-.07, q.y) * .8;
  col += vec3(.9, .3, .55) * exp(-dot(q - vec2(0., .01), q - vec2(0., .01)) / .0012) * .9;
  for(int k = 0; k < 5; k++){
    float fk = float(k);
    float off = (fk - 2.) * .032;
    float curve = at.x + off + .018 * sin(p.y * 16. + uTime * 1.8 + fk * 1.7) * (1. - smoothstep(at.y - .5, at.y, p.y));
    float arm = exp(-abs(p.x - curve) / .0055) * (1. - smoothstep(at.y - .1, at.y - .04, p.y)) * smoothstep(at.y - .62, at.y - .4, p.y);
    col += vec3(.75, .28, .5) * arm * .5;
  }
  col += vec3(.35, .1, .22) * exp(-dot(q, q) / .05) * .35;
  return col;
}

vec3 roomCol(vec2 p, float ty, float aa, float detail, vec2 fr){
  // fr: frame half-size for this aspect. Local frame coordinates:
  vec2 lp = rot2(p - C, -TH);
  float dIn = sdBox(lp, fr);
  float dOut = sdBox(lp, fr + vec2(.038, .038));
  vec3 col;
  bool wall = ty < .5 || ty > 6.5;
  if(wall){
    // Quiet dark panelled wall; calm and dark low down, behind her.
    float panel = .5 + .5 * cos(p.x * 34.);
    float groove = smoothstep(.92, 1., panel);
    col = mix(vec3(.010, .020, .024), vec3(.020, .034, .036), smoothstep(-1., .9, p.y));
    col *= 1. - .45 * groove * step(-.52, p.y);
    col *= .75 + .25 * smoothstep(-.56, -.5, p.y);            // wainscot shadow line
    col = mix(col, vec3(.006, .010, .013), (1. - smoothstep(-.54, -.5, p.y)));
    col = mix(col, vec3(.004, .007, .010), (1. - smoothstep(-1., -.78, p.y))); // dark floor
    col += vec3(.05, .035, .018) * exp(-abs(p.y + .80) / .05) * .35;   // floor sheen
    // Lamp light pooling round the picture, falling off with distance.
    float pool = exp(-dot(p - C, p - C) / .55);
    col += vec3(.16, .10, .045) * pool * (.8 + .2 * uLow);
    col += vec3(.05, .03, .02) * exp(-dot(p - vec2(-.3, -.2), p - vec2(-.3, -.2)) / .3) * step(6.5, ty);
    if(ty > 6.5 && detail > .25) col += jellyGlow(p, aa);
  } else {
    // Palettes: wall, floor, accent, window light. Two or three colours each.
    vec3 wallC = vec3(.10, .07, .04), floorC = vec3(.05, .03, .02), acc = vec3(.3, .16, .07), winC = vec3(.5, .55, .6);
    float winX = -.62 * uA, winY = .34, winW = .30 * uA + .06, winH = .42;
    if(ty < 1.5){ wallC = vec3(.13, .085, .045); floorC = vec3(.06, .038, .022); acc = vec3(.42, .2, .08); winC = vec3(.42, .5, .62); }
    else if(ty < 2.5){ wallC = vec3(.05, .11, .055); floorC = vec3(.035, .06, .03); acc = vec3(.16, .34, .14); winC = vec3(.55, .62, .34); winX = 0.; winW = .8 * uA; winY = .4; winH = .5; }
    else if(ty < 3.5){ wallC = vec3(.085, .05, .028); floorC = vec3(.05, .03, .016); acc = vec3(.4, .26, .1); winC = vec3(.5, .42, .3); winX = .58 * uA; winY = .42; winW = .2; winH = .2; }
    else if(ty < 4.5){ wallC = vec3(.075, .085, .105); floorC = vec3(.045, .05, .065); acc = vec3(.3, .32, .38); winC = vec3(.4, .47, .58); winX = -.6 * uA; winH = .55; winY = .3; }
    else if(ty < 5.5){ wallC = vec3(.07, .055, .04); floorC = vec3(.04, .03, .02); acc = vec3(.36, .24, .1); winC = vec3(.3, .36, .52); winX = .55 * uA; winY = .48; winW = .17; winH = .17; }
    else { wallC = vec3(.14, .09, .085); floorC = vec3(.07, .045, .04); acc = vec3(.45, .26, .24); winC = vec3(.42, .34, .44); winX = -.58 * uA; winY = .4; winH = .38; }
    float floorY = -.46;
    col = wallC * (.55 + .45 * smoothstep(-.5, 1., p.y));
    // Wallpaper stripes / planks, barely there.
    float stripe = (ty > 2.5 && ty < 3.5) ? .5 + .5 * cos(p.y * 46.) : .5 + .5 * cos(p.x * 40.);
    col *= .94 + .06 * stripe;
    col *= 1. - .35 * smoothstep(.72 * uA, 1.05 * uA, abs(p.x));   // side walls fall away
    col *= 1. - .3 * smoothstep(.8, 1.02, p.y);                    // ceiling shade
    if(ty > 4.5 && ty < 5.5) col *= .55 + .45 * (1. - smoothstep(.2, 1.1, abs(p.x) + (p.y - .2) * .8)); // attic slope
    // Floor with boards running away, and a rug.
    if(p.y < floorY){
      float depth = floorY - p.y;
      float board = .5 + .5 * cos(p.x * 26. / (.25 + depth * 2.2));
      vec3 fl = floorC * (.5 + .7 * smoothstep(-1., floorY, p.y)) * (.9 + .1 * board);
      float rug = fill(ell(p - vec2(.02, -.72), vec2(.5 * uA + .12, .17)), aa);
      fl = mix(fl, acc * .55, rug * .8);
      col = fl;
    }
    // Window: shape, season beyond it, muntins, curtain.
    vec2 wp = p - vec2(winX, winY);
    float winD = (ty > 2.5 && ty < 3.5) || (ty > 4.5 && ty < 5.5)
      ? length(wp) - winW
      : sdBox(wp, vec2(winW, winH));
    if(ty > 1.5 && ty < 2.5) winD = min(winD, length(wp - vec2(0., winH)) - winW); // glasshouse arch
    float winM = fill(winD, aa);
    if(winM > .001){
      vec3 sky = winC * (.55 + .65 * smoothstep(-winH, winH, wp.y));
      if(ty < 1.5){ // winter kitchen: snow hills, falling snow
        sky = mix(vec3(.30, .36, .46), vec3(.55, .58, .62), smoothstep(-.2, .45, wp.y));
        sky = mix(vec3(.5, .54, .6), sky, smoothstep(-.34, -.16, wp.y + .05 * sin(wp.x * 9.)));
        vec2 g = vec2(wp.x * 34., wp.y * 34. + uTime * 2.2); if(detail > .25){
        vec2 id = floor(g), f = fract(g) - .5;
        float flake = 1. - smoothstep(.02, .16, length(f - (vec2(hash21(id), hash21(id + 7.)) - .5) * .6));
        sky += vec3(.8) * flake * step(.55, hash21(id + 3.)) * .8; }
      } else if(ty < 2.5){ // glasshouse: green daylight, leaf shadows
        sky = mix(vec3(.18, .3, .12), vec3(.6, .66, .36), smoothstep(-.5, .6, wp.y));
        sky *= .8 + .2 * sin(wp.x * 22. + sin(wp.y * 9.) * 2.);
      } else if(ty < 3.5){ // porthole: sea and a low sun
        sky = mix(vec3(.1, .2, .3), vec3(.62, .44, .26), smoothstep(-.05, .18, wp.y));
        sky += vec3(1.6, .9, .4) * exp(-dot(wp - vec2(-.03, .02), wp - vec2(-.03, .02)) / .0016);
        sky *= .9 + .1 * sin(wp.y * 160. + uTime * 2.);
      } else if(ty < 5.5 && ty > 4.5){ // attic: moon and stars
        sky = mix(vec3(.02, .035, .08), vec3(.08, .12, .22), smoothstep(-.2, .2, wp.y));
        sky += vec3(.85, .88, .95) * fill(length(wp - vec2(.04, .05)) - .045, aa) * 1.4;
        vec2 g = floor(wp * 90.);
        sky += vec3(.7) * step(.93, hash21(g)) * (1. - smoothstep(.05, .4, length(fract(wp * 90.) - .5)));
      } else if(ty > 5.5){ // nursery dusk
        sky = mix(vec3(.16, .1, .2), vec3(.45, .3, .34), smoothstep(-.4, .45, wp.y));
        sky += vec3(.9, .85, .8) * fill(length(wp - vec2(.08, .16)) - .05, aa) * 1.2;
      }
      col = mix(col, sky, winM);
      // Muntins and frame.
      float munt = min(abs(wp.x), abs(wp.y));
      if(ty > 1.5 && ty < 2.5) munt = min(munt, min(abs(abs(wp.x) - winW * .5), abs(wp.y - winH * .45)));
      col = mix(col, wallC * .35, winM * (1. - smoothstep(.008, .008 + aa, munt)));
      col = mix(col, wallC * .3, fill(abs(winD) - .016, aa) * .9);
      // Curtain, breathing in the verse, still in the breath.
      if(detail > .25 && (ty < 1.5 || ty > 5.5)){
        float sway = .03 * sin(uTime * 1.3 + wp.y * 4.) * (1. - uGather);
        float curt = fill(sdBox(wp - vec2(-winW + .05 + sway * (1. - smoothstep(-winH, winH, wp.y)), .02), vec2(.055, winH)), aa);
        col = mix(col, acc * .8, curt * winM);
      }
    }
    // Window light pooling into the room.
    col += winC * .16 * exp(-dot(p - vec2(winX, winY - .2), p - vec2(winX, winY - .2)) / .8);
    if(detail > .25){
      vec3 dark = wallC * .32;
      if(ty < 1.5){ // kitchen: stove, table, candle, cat on the chair
        float stove = fill(sdBox(p - vec2(.62 * uA, -.28), vec2(.17, .3)), aa);
        col = mix(col, vec3(.02, .018, .02), stove);
        col += vec3(1.5, .55, .15) * fill(sdBox(p - vec2(.62 * uA, -.34), vec2(.07, .05)), aa) * (.7 + .3 * sin(uTime * 7.));
        float table = fill(sdBox(p - vec2(-.1, -.52), vec2(.34, .03)), aa);
        col = mix(col, dark, table);
        col = mix(col, dark, chairShape(p, vec2(-.42 * uA - .1, -.62), 1., aa));
        col = mix(col, acc * .75, catShape(p, vec2(-.42 * uA - .1, -.6), 1., aa));
        vec2 cd = p - vec2(-.02, -.44);
        col += vec3(2.2, 1.1, .35) * exp(-dot(cd, cd) / .00045) * (1. + .25 * sin(uTime * 9.) + .5 * uKick);
        col = mix(col, vec3(.5, .45, .4), fill(sdBox(p - vec2(-.02, -.5), vec2(.012, .045)), aa));
      } else if(ty < 2.5){ // glasshouse: plants, bench, cat among pots
        for(int k = 0; k < 6; k++){
          float fk = float(k);
          vec2 at = vec2((fk - 2.5) * .3 * uA, -.55 + .13 * hash21(vec2(fk, 2.)));
          float leaf = ell(rot2(p - at - vec2(0., .22), fk * 1.1), vec2(.16, .05));
          float leaf2 = ell(rot2(p - at - vec2(.05, .34), fk * 2.3 + 1.), vec2(.13, .04));
          col = mix(col, acc * (.5 + .12 * fk), fill(min(leaf, leaf2), aa) * .9);
          col = mix(col, vec3(.16, .07, .04), fill(sdBox(p - at, vec2(.07, .09)), aa));
        }
        col = mix(col, dark, fill(sdBox(p - vec2(.3 * uA, -.62), vec2(.3, .025)), aa));
        col = mix(col, acc * .8, catShape(p, vec2(.3 * uA, -.58), .85, aa));
      } else if(ty < 3.5){ // cabin: maps, hanging lamp, someone crosses with a lamp
        for(int k = 0; k < 3; k++){
          float fk = float(k);
          vec2 at = vec2(-.62 * uA + fk * .34 * uA, .52 - fk * .3);
          float mapM = fill(sdBox(rot2(p - at, .06 * (fk - 1.)), vec2(.13, .1)), aa);
          float rings = .5 + .5 * cos(length((p - at) * vec2(1., 1.4)) * 90.);
          col = mix(col, vec3(.42, .36, .26) * (.8 + .2 * rings), mapM);
        }
        float swing = .05 * sin(uTime * 1.1) * (1. - uGather);
        vec2 lampAt = vec2(.1 + swing, .62);
        col = mix(col, dark, fill(sdSeg(p, vec2(.1, 1.), lampAt) - .006, aa));
        col += vec3(2.4, 1.4, .55) * exp(-dot(p - lampAt, p - lampAt) / .0011) * (1. + .4 * uKick);
        col += vec3(.5, .3, .12) * exp(-dot(p - lampAt, p - lampAt) / .12);
        float walkX = mix(-1.15 * uA, 1.15 * uA, fract(uTime * .045));
        vec2 feet = vec2(walkX, -.78);
        float stride = .09 * sin(uTime * 5.2) * (1. - uGather);
        float person = min(length(p - feet - vec2(0., .52)) - .055,
          min(sdSeg(p, feet + vec2(0., .46), feet + vec2(0., .18)) - .05,
          min(sdSeg(p, feet + vec2(0., .18), feet + vec2(stride, 0.)) - .028,
              sdSeg(p, feet + vec2(0., .18), feet + vec2(-stride, 0.)) - .028)));
        col = mix(col, vec3(.015, .012, .014), fill(person, aa));
        vec2 hand = feet + vec2(.13, .3);
        col += vec3(2.6, 1.5, .6) * exp(-dot(p - hand, p - hand) / .0009);
        col += vec3(.45, .26, .1) * exp(-dot(p - hand, p - hand) / .09);
      } else if(ty < 4.5){ // ballroom: dust sheets, chandelier, cat on a sheet
        float sheetA = ell(p - vec2(-.45 * uA, -.62), vec2(.3, .34));
        float sheetB = ell(p - vec2(.55 * uA, -.7), vec2(.24, .26));
        float sheetC = sdBox(p - vec2(.05, -.78), vec2(.2, .2));
        float sheets = fill(min(sheetA, min(sheetB, sheetC)), aa);
        col = mix(col, vec3(.30, .32, .36) * (.6 + .4 * smoothstep(-1., -.3, p.y)), sheets);
        col *= 1. - .18 * sheets * (.5 + .5 * cos(p.x * 30.));
        vec2 ch = vec2(.05, .66);
        col = mix(col, dark, fill(sdSeg(p, vec2(.05, 1.), ch) - .005, aa));
        for(int k = 0; k < 5; k++){
          float fk = float(k) - 2.;
          vec2 bulb = ch + vec2(fk * .07, -.03 - .012 * abs(fk));
          col += vec3(1.8, 1.2, .6) * exp(-dot(p - bulb, p - bulb) / .00035) * (.75 + .25 * sin(uTime * 3. + fk));
        }
        col = mix(col, acc * .85, catShape(p, vec2(-.45 * uA, -.26), .9, aa));
      } else if(ty < 5.5){ // attic: telescope, boxes, candle, cat
        vec2 scopeA = vec2(.18, -.2), scopeB = vec2(.52 * uA + .18, .22);
        col = mix(col, vec3(.05, .04, .035), fill(sdSeg(p, scopeA, scopeB) - .035, aa));
        col = mix(col, acc, fill(sdSeg(p, scopeB, scopeB + vec2(.05, .05)) - .045, aa));
        col = mix(col, dark, fill(sdSeg(p, scopeA, scopeA + vec2(-.14, -.5)) - .014, aa));
        col = mix(col, dark, fill(sdSeg(p, scopeA, scopeA + vec2(.16, -.5)) - .014, aa));
        col = mix(col, vec3(.14, .1, .06), fill(sdBox(p - vec2(-.6 * uA, -.72), vec2(.18, .16)), aa));
        col = mix(col, vec3(.11, .08, .05), fill(sdBox(rot2(p - vec2(-.52 * uA, -.5), .12), vec2(.13, .11)), aa));
        vec2 cd = p - vec2(-.15, -.58);
        col += vec3(2.2, 1.05, .32) * exp(-dot(cd, cd) / .00045) * (1. + .3 * sin(uTime * 8.3) + .5 * uKick);
        col += vec3(.4, .2, .07) * exp(-dot(cd, cd) / .1);
        col = mix(col, acc * .8, catShape(p, vec2(-.6 * uA, -.52), .85, aa));
      } else { // nursery: bed, rocking horse, blocks, cat
        float bed = fill(sdBox(p - vec2(.42 * uA, -.66), vec2(.34, .13)), aa);
        col = mix(col, vec3(.4, .36, .34), bed);
        col = mix(col, acc * .9, fill(sdBox(p - vec2(.42 * uA, -.6), vec2(.34, .07)), aa));
        col = mix(col, vec3(.5, .46, .42), fill(sdBox(p - vec2(.42 * uA - .24, -.56), vec2(.1, .05)), aa));
        float rock = .04 * sin(uTime * 1.6) * (1. - uGather);
        vec2 hp = rot2(p - vec2(-.35 * uA, -.62), rock);
        float horse = min(ell(hp, vec2(.17, .08)),
          min(sdSeg(hp, vec2(.12, .04), vec2(.2, .16)) - .04,
          min(sdSeg(hp, vec2(-.1, -.05), vec2(-.12, -.2)) - .025,
              sdSeg(hp, vec2(.1, -.05), vec2(.12, -.2)) - .025)));
        float rocker = abs(length(hp - vec2(0., .02)) - .3) - .014;
        col = mix(col, vec3(.2, .1, .07), fill(min(horse, max(rocker, hp.y + .16)), aa));
        for(int k = 0; k < 3; k++){
          float fk = float(k);
          col = mix(col, acc * (.6 + .25 * fk), fill(sdBox(rot2(p - vec2(-.05 + fk * .11, -.88), fk * .4), vec2(.045, .045)), aa));
        }
        col = mix(col, acc * .85, catShape(p, vec2(.42 * uA + .05, -.5), .8, aa));
      }
    }
    // Warm pool from the picture lamp, and a calm dark lower middle.
    col += vec3(.10, .065, .03) * exp(-dot(p - C, p - C) / .6) * (.8 + .2 * uLow);
    col *= .55 + .45 * smoothstep(-1.05, -.25, p.y);
  }
  // The gold frame and its little lamp, drawn over every level's wall.
  float band = fill(dOut, aa) * smoothstep(-aa * 1.5, aa * 1.5, dIn);
  if(band > .001){
    float bevel = clamp(.5 + (lp.y / fr.y) * .35 - (lp.x / fr.x) * .18, 0., 1.);
    float bead = .85 + .15 * cos((lp.x + lp.y) * 160.);
    vec3 gold = mix(vec3(.16, .10, .03), vec3(.55, .38, .14), bevel) * bead;
    gold += vec3(.5, .34, .12) * exp(-abs(dIn + .012) / .008) * .7;
    gold *= .85 + .3 * uLow + .8 * uKick * exp(-abs(dIn) / .03);
    col = mix(col, gold, band);
    col = mix(col, vec3(.45, .4, .32), fill(abs(dIn + .006) - .004, aa) * .8); // pale inner line
  }
  vec2 lampAt = C + rot2(vec2(0., fr.y + .085), TH);
  float lampBar = fill(sdSeg(p, lampAt + rot2(vec2(-fr.x * .55, 0.), TH), lampAt + rot2(vec2(fr.x * .55, 0.), TH)) - .014, aa);
  col = mix(col, vec3(.30, .2, .08), lampBar);
  float lampGlow = exp(-dot(p - lampAt, p - lampAt) / .012);
  col += vec3(2.6, 1.7, .75) * lampGlow * (.85 + .3 * uKick) * (1. + .35 * uChanged);
  col += vec3(.55, .36, .16) * exp(-dot(p - vec2(C.x, C.y + fr.y * .4), p - vec2(C.x, C.y + fr.y * .4)) / .3) * .5;
  // Soft shadow the frame throws on the wall.
  col *= 1. - .3 * fill(sdBox(lp - vec2(.02, -.03), fr + vec2(.05, .05)), aa * 6.) * (1. - fill(dOut, aa));
  return col;
}
`
