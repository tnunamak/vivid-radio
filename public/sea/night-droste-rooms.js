// The wall the picture hangs on, the carved frame itself, and the choice
// of world for each level. The frame always hangs straight; the painting
// inside it is turned a sixth of a turn within a dark mat, so the fall
// through it is a spiral and each world is upright when we arrive in it.
// Types: 0 panelled wall, 1 study, 2 greenhouse, 3 clouds, 4 corridor,
// 5 theatre, 6 study again with the cat awake, then the wall once more.
export const ROOM_GLSL = `
// Carved old gold: dark in the grooves, a thin lit edge, and a pattern of
// its own kind for each world. dFo is depth inside the frame's outer edge.
vec3 carvedGold(vec2 p, vec2 fo, float dFo, float ty, float det){
  vec2 q = p - C;
  // Which side we are nearest decides how the light falls on the carving.
  float toTop = fo.y - q.y, toBot = fo.y + q.y;
  float toLeft = fo.x + q.x, toRight = fo.x - q.x;
  float nearest = min(min(toTop, toBot), min(toLeft, toRight));
  float lit = .45;
  if(nearest == toTop) lit = 1.;
  else if(nearest == toLeft) lit = .72;
  else if(nearest == toRight) lit = .5;
  else lit = .3;
  // Moulding profile across the band: lit rim, groove, carved band, groove.
  float profile = .55 + .75 * exp(-dFo / .007)
                - .5 * exp(-abs(dFo - .016) / .005)
                + .35 * exp(-abs(dFo - .03) / .009)
                - .45 * exp(-abs(dFo - .046) / .005);
  // The carving itself, a different kind per world.
  float along = (nearest == toTop || nearest == toBot) ? q.x : q.y;
  float carve = .5;
  if(ty < .5 || ty > 5.5){            // beads
    carve = .5 + .5 * cos(along * 150.);
    carve = pow(max(carve, 0.), 2.);
  } else if(ty < 1.5){                // leaves, chevron pairs
    carve = .5 + .5 * cos(along * 95. + abs(dFo - .03) * 160.);
  } else if(ty < 2.5){                // vine twist
    carve = .5 + .5 * sin(along * 80. + dFo * 260.);
  } else if(ty < 3.5){                // plain cove, stars punched in
    carve = .65 + .35 * step(.93, hash21(floor(vec2(along * 60., dFo * 300.))));
  } else if(ty < 4.5){                // steps
    carve = .35 + .65 * step(.5, fract(along * 26.));
  } else {                            // rope
    carve = .5 + .5 * sin(along * 120. - dFo * 320.);
  }
  float band = exp(-abs(dFo - .03) / .013);
  vec3 gold = mix(vec3(.09, .055, .018), vec3(.62, .4, .14), lit * profile * (.72 + .5 * carve * band * det));
  gold *= .9 + .2 * vnoise(p * 40.);
  return gold;
}

// The quiet dark panelled wall under its lamp. After the fall the lamp is
// warmer and the cat sits before it, looking up: we are inside the picture.
vec3 sceneWall(vec2 p, float aa, float det, float par, vec2 fo){
  vec2 far = lay(p, 0., par), near = lay(p, .85, par);
  vec3 col = mix(vec3(.008, .014, .016), vec3(.024, .034, .034), smoothstep(-1., .95, far.y));
  col *= brush(far, 5.);
  // Panels: recessed rectangles with a soft inner shadow.
  vec2 cell = vec2(fract(far.x / (.42 * uA + .12) + .5) - .5, fract((far.y - .1) / .78 + .5) - .5);
  float panelD = sdBox(cell * vec2(.42 * uA + .12, .78), vec2(.16 * uA + .045, .31));
  col *= 1. - .38 * exp(-abs(panelD) / .012) * smoothstep(-.55, -.4, far.y);
  col += vec3(.05, .07, .06) * exp(-abs(panelD + .02) / .01) * .35 * det;
  // Wainscot and dark floor, calm behind her.
  col = mix(col, vec3(.006, .01, .012), 1. - smoothstep(-.56, -.5, far.y));
  col = mix(col, vec3(.003, .005, .007), 1. - smoothstep(-1., -.76, far.y));
  col += vec3(.06, .04, .02) * exp(-abs(far.y + .8) / .045) * .3;
  // Lamp bar above the frame, its light pooling down the wall.
  vec2 barAt = vec2(C.x, C.y + fo.y + .075);
  float warm = .8 + .45 * uChanged;
  col += glowAt(p, barAt, vec3(1.5, .78, .34), .3, .5 * warm * lampFlick());
  col += vec3(.34, .2, .09) * exp(-dot(p - C, p - C) / .5) * warm;
  float bar = soft(sdBox(near - barAt, vec2(fo.x * .62, .014)), aa);
  col = mix(col, vec3(1.5, .85, .4) * warm * lampFlick(), bar);
  col = mix(col, vec3(.1, .07, .04), soft(sdBox(near - barAt - vec2(0., .026), vec2(fo.x * .66, .01)), aa));
  // The cat, only after the fall, small before the wall.
  if(uChanged > .02 && det > .05){
    vec2 catAt = vec2(-.3 * uA - .05, -.62);
    float cd = catDist(near, catAt, 1.15, 1.);
    col = mix(col, vec3(.01, .009, .012), soft(cd, aa * 3.) * uChanged);
    col += vec3(.85, .45, .2) * exp(-abs(cd) / .009) * smoothstep(-.1, .2, near.y - catAt.y) * .45 * uChanged;
    col += glowAt(near, catAt + vec2(.17, .25), vec3(1.7, 1.05, .4), .0004, 1.8 * uChanged);
    col += glowAt(near, catAt + vec2(.21, .254), vec3(1.7, 1.05, .4), .0004, 1.8 * uChanged);
  }
  return col;
}

vec3 roomCol(vec2 p, float ty, float aa, float det, float par, vec2 fr){
  // Frame outer half-size: the turned painting's bounding box plus carving.
  vec2 fo = vec2(.5 * fr.x + .866 * fr.y, .866 * fr.x + .5 * fr.y) + vec2(.052, .052);
  vec3 col;
  if(ty < .5) col = sceneWall(p, aa, det, par, fo);
  else if(ty < 1.5) col = sceneStudy(p, aa, det, par, 0.);
  else if(ty < 2.5) col = sceneGreen(p, aa, det, par);
  else if(ty < 3.5) col = sceneCloud(p, aa, det, par);
  else if(ty < 4.5) col = sceneCorridor(p, aa, det, par);
  else if(ty < 5.5) col = sceneTheatre(p, aa, det, par);
  else col = sceneStudy(p, aa, det, par, 1.);
  // At great depth a world is only its palette and its one light, moving a
  // little: the tiny light in the innermost picture while we stand still.
  if(det < .45){
    vec2 src = vec2(.17, -.26);
    vec3 tint = vec3(1.5, .75, .32);
    if(ty > 1.5 && ty < 2.5){ src = vec2(.3 * uA, -.72); }
    else if(ty > 2.5 && ty < 3.5){ src = vec2(.33 + .03 * sin(uTime * .7), -.17); }
    else if(ty > 3.5 && ty < 4.5){ src = vec2(-.5 * uA, .3); tint = vec3(1.2, .65, .3); }
    else if(ty > 4.5 && ty < 5.5){ src = vec2(.02, -.55); tint = vec3(1.3, .85, .45); }
    else if(ty < .5){ src = vec2(C.x, C.y + fo.y + .075); }
    src.x += .025 * sin(uTime * .9 + ty * 1.7);
    float breathe = .85 + .3 * sin(uTime * 1.7 + ty * 2.3) + .25 * uKick;
    col += glowAt(p, src, tint, .02, (1. - det * 1.6) * breathe);
  }
  // The frame: straight, carved, over a dark mat; the painting inside it
  // is turned, and the next world is composited into that turned window.
  vec2 q = p - C;
  float dFo = -sdBox(q, fo);
  vec2 lp = rot2(q, -TH);
  float dIn = sdBox(lp, fr);
  float inFrame = soft(-dFo, aa * 1.5);
  if(inFrame > .001){
    // Mat: deep warm shadow, lighter toward the painting's edge.
    vec3 matC = mix(vec3(.012, .009, .008), vec3(.05, .035, .024), exp(-max(dIn, 0.) * 7.));
    matC *= .9 + .2 * vnoise(p * 30.);
    vec3 frameC = matC;
    float bandM = (1. - smoothstep(.05, .058, dFo));
    frameC = mix(frameC, carvedGold(p, fo, dFo, ty, det), bandM);
    // Thin lit inner lip where the carving meets the mat, and a shadow
    // line just outside the painting so it sits deep in the frame.
    frameC += vec3(.75, .5, .2) * exp(-abs(dFo - .052) / .004) * .8;
    frameC *= 1. - .55 * exp(-max(dIn, 0.) / .014);
    frameC += vec3(.55, .36, .15) * exp(-abs(dIn - .006) / .004) * .5;
    // Lamp light from above falls across the top of the frame.
    frameC *= .72 + .5 * smoothstep(-fo.y, fo.y, q.y);
    col = mix(col, frameC, inFrame);
  }
  // A soft shadow the frame throws on the wall, down and to the left.
  float shadow = soft(sdBox(q - vec2(-.025, -.035), fo), aa * 8.) * (1. - inFrame);
  col *= 1. - .4 * shadow;
  return col;
}
`
