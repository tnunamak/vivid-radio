import { grid, program, space } from "./gl.mjs";

const around = 168, sections = 20;
const rim = `
uniform vec4 body;     // x, height, radius, bank
uniform vec4 motion;   // contraction, displaced lip, bank input, opening
uniform vec4 bubbles;  // spin, tube radius, incoming, outgoing
uniform vec4 colour;   // which racer, distant fog, reflection, opacity
uniform vec4 touch;    // angle on the rim, age of touch, force, roll
const vec3 foam = vec3(.77,1.,.99);
float distAngle(float a) { return abs(fract(a/TAU+.5)-.5)*TAU; }
vec3 centre(float q, vec3 radius, vec3 up, float turn) {
  float d = distAngle(q-touch.x);
  float swell = exp(-3.2*touch.y-4.8*abs(d-4.7*touch.y));
  float shift = touch.z*.102*exp(-4.7*touch.y-3.3*d*d);
  float ripple = sin(4.*q+turn*.46) + .65*cos(7.*q+turn*.32);
  float wave = (.008+.004*motion.y)*ripple + .005*cos(13.*q-turn*.36);
  float warp = .014*cos(3.*q-turn*.22)+.008*sin(8.*q+turn*.31);
  float steer = -.07*motion.z*cos(q) - .052*motion.w*sin(q);
  float curl = (.026+.06*bubbles.w)*swell*touch.z;
  return vec3(body.xy,0.) + (body.z + wave - shift + curl)*radius
       + (warp + steer + curl*.71)*up;
}
`;

const vertex = `#version 300 es
${space}
${rim}
out vec3 world, normal;
out vec4 pose;
void main() {
  float q = float(gl_VertexID % ${around + 1}) * (TAU/${around}.);
  float theta = float(gl_VertexID / ${around + 1}) * (TAU/${sections}.);
  float turn = bubbles.x;
  vec3 radius = spoke(body.w,q), up = axis(body.w);
  vec3 core = centre(q, radius, up, turn);
  float spin = theta - turn + .52*sin(5.*q-.41*turn);
  float roll = cos(3.*spin+8.*q), lip = cos(2.*spin-6.*q);
  float thickness = (1. + .075*roll+.084*lip+.087*sin(11.*q+.46*turn)+.072*sin(22.*q+.4*turn));
  thickness *= 1. + .065*sin(q) + .054*motion.w*sin(q*3.-turn);
  float slope = .19*sin(3.*spin+8.*q)+.11*sin(2.*spin-6.*q);
  vec3 air = cos(theta)*radius + sin(theta)*up;
  vec3 p = core + bubbles.y*thickness*air;
  normal = cos(theta+slope)*radius + sin(theta+slope)*up;
  world = p;
  pose = vec4(q,spin,theta,thickness);
  gl_Position=project(p);
}`;

const fragment = `#version 300 es
${space}
${rim}
uniform sampler2D behind;
in vec3 world, normal;
in vec4 pose;
out vec4 outColor;
void main() {
  float q=pose.x, turn=bubbles.x, side=colour.x;
  bool rival=side==1., milk=side>1.;
  vec3 V=normalize(eye()-world);
  vec3 ax=axis(body.w), radius=spoke(body.w,q);
  vec3 tangent=normalize(cross(radius,ax));
  vec3 detail=texture(ripples,vec2(q*.53,.213*pose.y)).rgb-.5;
  vec3 n = normalize(normal+detail.r*tangent*.42+detail.g*ax*.33);
  float face=abs(dot(n,V)), fresnel=1.-face;
  if (dot(n,V)<0.) n=-n;
  vec3 refl=reflect(-V,n);
  vec2 screenNormal=vec2(n.x,n.y*angle.x+n.z*angle.y);
  vec2 uv=gl_FragCoord.xy/screen.xy;
  float patina=texture(ripples,vec2(q*1.3+.017*turn,pose.y*.075)).g-.5;
  vec2 shift = screenNormal * screen.z / screen.xy;
  vec3 deep=texture(behind,uv+shift*(.10+.1*face+.056*patina)).rgb;
  vec3 ceiling=texture(behind,.5+(sun.xy+vec2(refl.x,refl.z)*sun.z*.94)*screen.z/screen.xy).rgb;
  float sky = refl.y+.062*detail.b;
  float roll = sin(9.*pose.y+6.*q+detail.b*3.5);
  float edge=smoothstep(.43,.79,fresnel);
  float vein=1.-smoothstep(.018,.088,abs(face-.74-.05*patina));
  float shine=1.-smoothstep(.021,.16,abs(face-.46));
  float reflection=smoothstep(.51,.62,sky);
  float gleam=1.-smoothstep(.025,.13,abs(sky-.19));
  float streak=smoothstep(.67,.998,roll)*(.34+.62*sat(.7+detail.g));
  float spark=pow(sat(dot(refl,normalize(vec3(.21,.91,-.4)))),39.);
  vec3 c=mix(deep*.86+vec3(.01,.073,.11),ceiling*1.28,reflection);
  c=mix(c,mix(vec3(.005,.097,.13),vec3(.32,.87,.96),.29+.26*patina+.33*roll),.38);
  c+=foam*(edge*.88+shine*.71+vein*.25+.15*streak);
  c+=vec3(1.,.88,.52)*(gleam*.47+spark*1.43);
  float caustic=smoothstep(.69,.96,face)*(.54+.3*patina);
  c=mix(c,deep*1.04+vec3(.035,.14,.19),caustic);
  if(rival) {
    vec3 scarlet=mix(vec3(.31,.004,.053),vec3(1.,.08,.038),sat(.27+.55*c.g+.14*roll));
    c=scarlet+vec3(.14,.062,.04)*c;
    c+=vec3(.95,.21,.036)*(.33*streak+.98*edge+.56*vein+.51*reflection+.77*shine);
    c+=vec3(1.,.93,.58)*(gleam*.39+spark*1.5+shine*.19);
  } else {
    float heat=sat(1.-abs(length((world-vec3(red.xy,0.)))-red.z)/.64);
    c+=vec3(.72,.26,.16)*sq(heat)*(.1+.35*edge+.34*reflection);
  }
  float lit=sin(q*2.+turn*.78);
  float returning=bubbles.z*(.59+.41*lit);
  c+=mix(vec3(.32,.52,.53),vec3(.71,.32,.065),float(rival))*(returning+.6*bubbles.w);
  float alpha=colour.w;
  if (milk) {
    c=mix(c,vec3(.87,1.,.88),.78);
    alpha*=sat(.47+.38*patina+.58*cos(q*3.-turn)+.23*roll);
  }
  c=mix(c,vec3(.06,.41,.44),colour.y);
  outColor=vec4(c,alpha);
}`;

// Beads are distributed by arc length and roll over the core. A few peel
// off, lag behind and scatter into much smaller bubbles.
const beadVertex = `#version 300 es
${space}
${rim}
out vec4 air;
out vec3 tint;
float hash(float x) {
  vec3 f = fract(vec3(x)*vec3(.1013,.11369,.13787));
  f += dot(f,f.yzx+19.19);
  return fract((f.x+f.y)*f.z);
}
void main() {
  float i=float(gl_VertexID), seed=i+11.+colour.x*2321.;
  float a=hash(seed), b=hash(seed+151.), c=hash(seed+515.), d=hash(seed+113.);
  float spin=bubbles.x, lifeTime = fract(.077*spin + d);
  float q=a*TAU+spin*(.017+.004*b)+.043*sin(c*7.+.35*spin);
  float theta=b*TAU + spin*(.93+.22*d)+sin(q*5.-.41*spin)*.36;
  vec3 up=axis(body.w), radius=spoke(body.w,q);
  vec3 core = centre(q,radius,up,spin);
  float distance = .63 + .75*c+.46*c*c*c;
  float tail = step(.74,b)*lifeTime;
  distance += (.87 + bubbles.w)*tail + (.44+.37*a)*motion.y;
  float size = .074+.78*pow(d,6.);
  float released = tail*tail*(.41+.55*c+.29*bubbles.w);
  vec3 p = core + bubbles.y*distance*(radius*cos(theta)+up*sin(theta));
  p += (c-.5)*.2*released*radius - up*released;
  vec4 at=project(p);
  float k = bubbles.y * screen.z * camera.w / at.w;
  float pixels = k*size*(.83+.32*sin(q))*(1.-.77*tail);
  gl_Position=at;
  gl_PointSize=clamp(pixels,1.1,screen.z*.091);
  float alpha=min(1.,pixels*.75)*(1.-tail*tail);
  air=vec4(alpha*colour.w,a,c,pixels);
  tint=mix(vec3(.64,.95,1.),vec3(1.,.134,.035),float(colour.x==1.));
}
`;

const beadFragment = `#version 300 es
precision highp float;
in vec4 air;
in vec3 tint;
out vec4 outColor;
void main() {
  vec2 uv=gl_PointCoord*2.-1.;
  float r=dot(uv,uv);
  if (r>1.) discard;
  vec3 c=tint;
  if(air.w>3.) {
    float z=sqrt(1.-r);
    float edge=1.-smoothstep(.015,.35,abs(z-.49));
    float spot=1.-smoothstep(.0,.082,dot(uv+vec2(.23,.45),uv+vec2(.23,.45)));
    float bounce = 1.-smoothstep(.01,.18,dot(uv-vec2(.07,.38),uv-vec2(.07,.38)));
    c=tint*(.38+.19*z+.31*uv.y+.36*edge)+vec3(.14,.0,.0)*edge;
    c+=vec3(.97,.75,.43)*bounce+vec3(1.5)*spot+.51*edge;
  } else c+=.28;
  float alpha=air.x*(1.-smoothstep(.55,1.,r));
  outColor=vec4(c,alpha);
}`;

export function racetrack(gl) {
  const surface = program(gl, vertex, fragment);
  const dots = program(gl, beadVertex, beadFragment);
  const mesh = grid(gl, around, sections);
  function draw(f, resin, id, r, draw, opacity = 1) {
    const wake = id > 1, heat = wake ? 0 : f.touchAge;
    const inbound = !wake && f.coming === id ? f.promise : 0;
    const pulse = !wake && f.who === id ? f.pass : 0;
    const size = (wake ? .045 : .088) / Math.sqrt(Math.max(r.r, .63));
    const spin = wake ? f.time * 3.2 + id : f.spin[id];
    const squash = Math.min(1, Math.max(0, -r.dr - .08));
    resin.four("body", r.x, r.h, r.r, r.a);
    resin.four("motion", squash, pulse, r.bank, r.open * 3);
    resin.four("bubbles", spin, size, inbound, pulse);
    resin.four("colour", id, wake ? .36 : Math.min(.77, (r.far || 0) * .084), 0, opacity);
    resin.four("touch", f.touchAngle, heat, id === 0 ? 1 : 0, 0);
    draw();
  }
  return (f, s) => {
    const detail = f.detail ?? 1;
    surface.use(f);
    gl.uniform1i(surface.address("behind"), 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (let i = 0; i < 2; i++) draw(f, surface, i, f.rings[i], mesh);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (let i = 2; i < s.rings.length; i++) {
      const w = s.rings[i], rel = w.h - f.h;
      if (rel > 5.6 || rel < -1.65 || w.h > f.height) continue;
      const alpha = Math.min(.68, (5.6 - rel) * .3, (rel + 1.65) * .56);
      draw(f, surface, w.id, w, mesh, alpha);
    }
    dots.use(f);
    for (let i = 0; i < 2; i++) draw(f, dots, i, f.rings[i], () => gl.drawArrays(gl.POINTS, 0, Math.round(1670 * detail)));
    for (let i = 2; detail > .5 && i < s.rings.length; i++) {
      const w = s.rings[i], rel = w.h - f.h;
      if (rel > 5.6 || rel < -1.65 || w.h > f.height) continue;
      const alpha = Math.min(.81, (5.6 - rel) * .4, (rel + 1.65) * .56);
      draw(f, dots, w.id, w, () => gl.drawArrays(gl.POINTS, 0, Math.round(1030 * detail)), alpha);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };
}
