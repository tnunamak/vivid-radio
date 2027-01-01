// Exact nested scaling: each level's picture contains the next level at a
// fixed ratio, turned a little, so the frames spiral. The camera's fall is a
// continuous depth D; the fractional part zooms within one level and the
// integer part chooses which room fills the view, so passing through a frame
// has no seam. Levels are composited far to near with an anti-aliased edge
// at every frame; only the nearest few are drawn in full detail.
import {ROOM_GLSL} from "./night-droste-rooms.js"

export const VERT = `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }
`

export const FRAG = `
varying vec2 vP;
uniform float uFrac, uLevel, uAA, uSway;
${ROOM_GLSL}
void main(){
  vec2 fr = vec2(clamp(.60 * uA, .24, .50), .39);
  vec2 g = vec2(fr.x / uA, fr.y);
  vec2 view = vec2(vP.x * uA, vP.y);
  view.x += uSway;
  // Zoom within the starting level: M^frac(view), M(q) = C + R(TH) (g * q).
  vec2 gp = pow(g, vec2(uFrac));
  vec2 centre = C * (1. - gp) / (1. - g);
  vec2 p = centre + rot2(gp * view, TH * uFrac);
  vec3 cols[8];
  float masks[8];
  for(int i = 0; i < 8; i++){
    float fi = float(i);
    float ty = mod(uLevel + fi, 8.);
    float aa = min(uAA * pow(2.05, fi), .03);
    float detail = i < 3 ? 1. : (i < 5 ? .5 : 0.);
    cols[i] = roomCol(p, ty, aa, detail, fr);
    vec2 lp = rot2(p - C, -TH);
    float dIn = sdBox(lp, fr);
    masks[i] = 1. - smoothstep(-aa, aa, dIn);
    p = lp * vec2(uA / fr.x, 1. / fr.y);
  }
  vec3 col = cols[7];
  for(int i = 6; i >= 0; i--) col = mix(cols[i], col, masks[i]);
  // A breath of air over the whole picture, darker low down behind her.
  col *= .82 + .18 * smoothstep(-1., .6, vP.y);
  gl_FragColor = vec4(col, 1.);
}
`
