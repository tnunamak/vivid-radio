// Exact nested scaling: each world's painting contains the next world at
// a fixed ratio, turned a sixth of a turn inside its straight frame, so
// the fall is a spiral. The camera's depth D is continuous; its fraction
// zooms and turns within one level and its integer part chooses which
// world fills the view, so passing through a frame has no seam and no
// reset. Levels are composited far to near with a soft edge at every
// painting; detail and layer shift follow the continuous distance to
// each level, so nothing pops at the change of level either.
import {HELP_GLSL, SCENE_GLSL} from "./night-droste-scenes.js"
import {ROOM_GLSL} from "./night-droste-rooms.js"

export const VERT = `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }
`

export const FRAG = `
varying vec2 vP;
uniform float uFrac, uLevel, uAA;
${HELP_GLSL}
${SCENE_GLSL}
${ROOM_GLSL}
void main(){
  // Painting half-size fr; the fall's centre C sits at 34% from the top.
  vec2 fr = vec2(clamp(.357 * uA, .165, .42), clamp(.509 * uA, .235, .36));
  vec2 g = vec2(fr.x / uA, fr.y);
  vec2 view = vec2(vP.x * uA, vP.y);
  view.x += uSway;
  // Zoom and turn within the starting level: the fractional iterate of
  // M(q) = C + R(TH) (g * q), exact at both ends of the level.
  vec2 gp = pow(g, vec2(uFrac));
  vec2 centre = C * (1. - gp) / (1. - g);
  vec2 p = centre + rot2(gp * view, TH * uFrac);
  vec3 cols[7];
  float masks[7];
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float ty = mod(uLevel + fi, 7.);
    float dist = fi + 1. - uFrac;
    float aa = min(uAA * pow(2.7, fi), .045);
    float det = clamp(1.9 - dist * .75, 0., 1.);
    float par = exp(-.8 * dist);
    cols[i] = roomCol(p, ty, aa, det, par, fr);
    vec2 lp = rot2(p - C, -TH);
    masks[i] = 1. - smoothstep(-aa, aa, sdBox(lp, fr));
    p = lp / g;
  }
  vec3 col = cols[6];
  for(int i = 5; i >= 0; i--) col = mix(cols[i], col, masks[i]);
  // Air over the whole picture, calm and dark low down behind her.
  col *= .76 + .24 * smoothstep(-1., .35, vP.y);
  col *= 1. - .18 * smoothstep(.55, 1.15, length(vP * vec2(.8, 1.)));
  gl_FragColor = vec4(col, 1.);
}
`
