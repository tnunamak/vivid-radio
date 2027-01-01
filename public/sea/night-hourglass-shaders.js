// Shaders for night-hourglass.js: gold and violet only, linear light.
// Shared shader head. The axis of the fall is x = 0, z = -160; the neck is
// at y = 170. All colours are linear light: deep .002-.03, lit .1-.6,
// the falling gold itself 1.5-6. No tone curve, no gamma here.
export const HEAD = `
uniform float uTime,uFlow,uReveal,uLow,uKick,uPhase,uSlide,uSeed;
const vec3 GOLD = vec3(1.0,.58,.20);
const vec3 VIOLET = vec3(.10,.07,.30);
float hash21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*17.0)*43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),
             mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  for(int i=0;i<3;i++){ s += a*vnoise(p); p = p*2.13+vec2(7.7,3.1); a *= 0.5; }
  return s;
}
// Gold light thrown by the falling column onto a surface point.
vec3 columnLight(vec3 p, vec3 n){
  vec3 toL = vec3(-p.x, 20.0, -160.0-p.z);
  float rd = length(p.xz-vec2(0.0,-160.0));
  float fall = exp(-rd*0.020)*(0.35+0.65*exp(-rd*0.055));
  float diff = clamp(dot(n, toL/max(length(toL),0.001)), 0.0, 1.0);
  return GOLD*fall*(0.10+0.90*diff)*(0.16+1.15*uFlow);
}
`
export const VERT = `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 w = modelMatrix*vec4(position,1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`
export const SKY_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 d = normalize(vW-cameraPosition);
  float h = clamp(d.y, -1.0, 1.0);
  // A curiously smooth violet evening. No stars: the sky is glass.
  vec3 col = mix(vec3(.030,.020,.075), vec3(.004,.005,.026), smoothstep(-.05,.55,h));
  col = mix(vec3(.012,.009,.034), col, smoothstep(-.35,.02,h));
  col += VIOLET*0.05*exp(-abs(h-0.015)*7.0);
  // Gold scatter in the air around the fall, strongest at the horizon.
  vec2 flat2 = d.xz;
  float fl = max(length(flat2), 0.001);
  float toward = clamp(-flat2.y/fl, 0.0, 1.0);
  float azGlow = pow(toward, 6.0)*exp(-abs(h-0.03)*5.5);
  col += GOLD*azGlow*(0.010+0.075*uFlow);
  col += GOLD*pow(toward,24.0)*exp(-abs(h-0.10)*3.2)*(0.006+0.05*uFlow);
  // Once known, the glass darkens the sky a breath so its walls can read.
  col *= 1.0-0.30*uReveal*smoothstep(0.05,0.7,h);
  gl_FragColor = vec4(col, 1.0);
}
`
export const GROUND_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  float rd = length(vW.xz-vec2(0.0,-160.0));
  float camd = length(vW-cameraPosition);
  // Fine sand: broad smooth undulation, a whisper of ripple, no grit sparkle.
  float broad = fbm(vW.xz*0.016);
  float ripple = sin(dot(vW.xz, vec2(.83,.55))*1.35 + fbm(vW.xz*0.05)*7.0);
  vec3 sand = mix(vec3(.010,.008,.028), vec3(.026,.019,.058), broad);
  sand *= 0.92+0.08*ripple*(1.0-smoothstep(25.0,120.0,camd));
  vec3 col = sand*(0.55+0.45*clamp(n.y,0.0,1.0));
  col += columnLight(vW,n)*vec3(.42,.30,.16);
  // The pool of light where the thread lands, breathing with the low notes.
  col += GOLD*exp(-rd*0.045)*(0.020+0.11*uFlow)*(0.8+0.35*uLow);
  // Haze: the far desert dissolves into the violet, hiding the wall's foot.
  float haze = 1.0-exp(-camd*0.0042);
  col = mix(col, vec3(.024,.017,.062), haze*0.85);
  gl_FragColor = vec4(col, 1.0);
}
`
export const HILL_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition-vW);
  float up = clamp(vUv.y, 0.0, 1.0); // 0 at the foot, 1 at the crest
  float grain = fbm(vec2(vUv.x*46.0, up*9.0));
  vec3 sand = mix(vec3(.012,.009,.032), vec3(.034,.024,.066), grain);
  vec3 col = sand*(0.5+0.5*clamp(n.y,0.0,1.0));
  col += columnLight(vW,n)*vec3(.50,.36,.19);
  // Little slides run down the upper flank when the fall is strong;
  // a kick shakes a few more loose. The lower flank stays dark and calm.
  float streak = vnoise(vec2(vUv.x*64.0, up*4.5+uSlide));
  float slide = smoothstep(.60,.92,streak)*smoothstep(.30,.62,up)*(1.0-smoothstep(.86,1.0,up));
  col += GOLD*slide*(0.05+0.30*uFlow+0.22*uKick)*(0.35+0.65*uReveal+0.35*uFlow);
  // The crest glows where the sand lands, in slow pulses with the low notes.
  float crest = pow(up, 7.0);
  col += GOLD*crest*(0.05+0.85*uFlow)*(0.75+0.45*uLow);
  col += GOLD*pow(1.0-clamp(dot(n,view),0.0,1.0),3.0)*0.05*uFlow;
  float camd = length(vW-cameraPosition);
  col = mix(col, vec3(.024,.017,.062), (1.0-exp(-camd*0.0042))*0.8);
  gl_FragColor = vec4(col, 1.0);
}
`
export const COLUMN_FRAG = HEAD + `
uniform float uRadius, uShell;
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition-vW);
  float edge = abs(dot(n,view)); // 1 through the middle, 0 at the rim
  float around = max(7.0, 42.0*uRadius);
  // Each grain lit: cells of sand streaming down, faster as the flow grows.
  float cell = vnoise(vec2(vUv.x*around, vUv.y*230.0+uPhase*9.0));
  float cell2 = vnoise(vec2(vUv.x*around*2.7+31.0, vUv.y*520.0+uPhase*21.0));
  float grains = 0.45+0.85*cell+0.55*cell2;
  // Slow pulses hiss down the thread with the low notes.
  float pulse = 0.78+0.40*uLow*sin(vUv.y*44.0+uPhase*2.4);
  float body = mix(1.0, 0.30, uShell);
  float alpha = mix(0.96, 0.16, uShell)*smoothstep(0.0, mix(0.16,0.85,uShell), edge);
  alpha *= (1.0-smoothstep(0.965,1.0,vUv.y))*smoothstep(0.0,0.035,vUv.y);
  float bright = (0.55+2.6*uFlow)*grains*pulse*body;
  vec3 col = GOLD*bright + vec3(.55,.30,.10)*pow(cell2,3.0)*uFlow;
  gl_FragColor = vec4(col, alpha*(0.25+0.75*uFlow));
}
`
export const GLASS_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  vec3 view = normalize(cameraPosition-vW);
  float fres = pow(clamp(1.0-abs(dot(n,view)),0.0,1.0), 3.0);
  float a = atan(vW.x, vW.z+160.0); // azimuth around the axis
  // Long soft highlights running up the curved walls.
  float band = pow(0.5+0.5*cos(a*2.0-0.7), 14.0);
  float band2 = pow(0.5+0.5*cos(a*2.0+2.4), 40.0);
  float heightFade = smoothstep(0.0,26.0,vW.y)*(1.0-smoothstep(215.0,242.0,vW.y));
  // The mirrored gold: a vertical smear on the far wall, behind the fall.
  float da = atan(sin(a-3.14159), cos(a-3.14159));
  float mirror = exp(-da*da*4.5)*smoothstep(6.0,60.0,vW.y)*(1.0-smoothstep(150.0,196.0,vW.y));
  vec3 col = vec3(.45,.42,.72)*(band*0.10+band2*0.16+fres*0.05);
  col += GOLD*mirror*(0.05+0.55*uFlow);
  col += GOLD*band*0.05*uFlow;
  // Additive: the walls are shown by light, never by opacity. Before the
  // release uReveal is 0 and the sky is only a smooth violet evening.
  gl_FragColor = vec4(col*uReveal*heightFade*(0.35+0.85*uFlow), 1.0);
}
`
export const UPPER_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  float rd = length(vW.xz-vec2(0.0,-160.0));
  float grain = fbm(vW.xz*0.03);
  // The second desert, seen from below: dim, huge, draining to the neck.
  vec3 col = mix(vec3(.016,.012,.040), vec3(.038,.027,.072), grain);
  col += GOLD*exp(-rd*0.055)*(0.04+0.55*uFlow); // its sand glows at the neck
  col += GOLD*exp(-rd*0.012)*0.03*uFlow;
  // Its own small lights, far above, steady as lamps in another world.
  vec2 g = vW.xz*0.085;
  vec2 id = floor(g);
  float h = hash21(id);
  vec2 c = vec2(0.25+0.5*hash21(id+7.0), 0.25+0.5*hash21(id+13.0));
  float lamp = (1.0-smoothstep(0.02,0.10,length(fract(g)-c)))*step(0.935,h);
  lamp *= smoothstep(34.0,70.0,rd)*(0.8+0.2*sin(uTime*0.6+h*40.0));
  col += vec3(1.4,.75,.30)*lamp*0.55;
  gl_FragColor = vec4(col, uReveal);
}
`
export const TENT_FRAG = HEAD + `
varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  vec3 col = vec3(.008,.007,.024)*(0.6+0.4*clamp(n.y,0.0,1.0));
  col += columnLight(vW,n)*vec3(.30,.22,.12);
  gl_FragColor = vec4(col, 1.0);
}
`
export const POINT_VERT = `
uniform float uSize;
varying float vFade;
void main(){
  vec4 mv = modelViewMatrix*vec4(position,1.0);
  gl_PointSize = clamp(uSize*240.0/max(-mv.z,1.0), 1.0, 64.0);
  vFade = 1.0;
  gl_Position = projectionMatrix*mv;
}
`
export const DUST_VERT = `
uniform float uPhase, uTime, uSize;
attribute float aSeed;
varying float vFade;
void main(){
  vec3 p = position;
  float fall = fract(aSeed + uPhase*0.010*(0.4+aSeed));
  p.y = 4.0 + fall*120.0;
  float swirl = uTime*0.03*(aSeed-0.5) + fall*1.7;
  float cs = cos(swirl), sn = sin(swirl);
  vec2 rel = p.xz - vec2(0.0,-160.0);
  p.xz = vec2(0.0,-160.0) + vec2(rel.x*cs-rel.y*sn, rel.x*sn+rel.y*cs);
  vFade = sin(fall*3.14159);
  vec4 mv = modelViewMatrix*vec4(p,1.0);
  gl_PointSize = clamp(uSize*(0.7+aSeed)*240.0/max(-mv.z,1.0), 1.0, 7.0);
  gl_Position = projectionMatrix*mv;
}
`
export const POINT_FRAG = `
uniform float uAlpha;
uniform vec3 uTint;
varying float vFade;
void main(){
  vec2 q = gl_PointCoord-0.5;
  float d = length(q)*2.0;
  float a = exp(-d*d*3.5)*uAlpha*vFade;
  gl_FragColor = vec4(uTint*a, a);
}
`

