import { grid, program, space } from "./gl.mjs";
import { bend } from "./grip.mjs";

const around = 168, sections = 20;
const rim = `
${bend}
uniform vec4 body;     // x, height, radius, bank
uniform vec4 motion;   // contraction, displaced lip, bank input, opening
uniform vec4 bubbles;  // spin, tube radius, incoming, outgoing
uniform vec4 colour;   // which racer, distant fog, spill, opacity
uniform vec4 touch;    // angle on the rim, age of touch, force, squeeze
const vec3 foam = vec3(.77,1.,.99);
vec3 centre(float q, vec3 radius, vec3 up, float turn) {
  float d = abs(arc(q-touch.x));
  float swell = exp(-3.2*touch.y-4.8*abs(d-4.7*touch.y));
  float ripple = sin(4.*q+turn*.46) + .65*cos(7.*q+turn*.32);
  float wave = (.008+.004*motion.y)*ripple + .005*cos(13.*q-turn*.36);
  float warp = .021*cos(3.*q-turn*.22)+.013*sin(8.*q+turn*.31);
  float steer = -.07*motion.z*cos(q) - .052*motion.w*sin(q);
  float curl = (.051+.06*bubbles.w)*swell*touch.z;
  return vec3(body.xy,0.) + (body.z + wave + curl)*radius
       + (warp + steer + curl*.71)*up + dent(d);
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
  float thickness = (1. + .101*roll+.10*lip+.103*sin(11.*q+.46*turn)+.091*sin(22.*q+.4*turn));
  thickness *= 1. + .127*sin(q) + .054*motion.w*sin(q*3.-turn);
  float slope = .22*sin(3.*spin+8.*q)+.16*sin(2.*spin-6.*q);
  vec3 air = cos(theta)*radius + sin(theta)*up;
  vec3 p = core + bubbles.y*thickness*air;
  float torn = .52 + .29*cos(19.*q+1.4*spin) + .18*sin(41.*q);
  p += colour.z * ((.39*torn+.21)*radius + (torn-.28)*up*.61);
  normal = cos(theta+slope)*radius + sin(theta+slope)*up;
  float d = arc(q-touch.x);
  vec3 tangent = normalize(spoke(body.w,q+TAU*.25)*body.z - 7.04*d*dent(d));
  normal=normalize(normal-.89*tangent*dot(tangent,normal));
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
  vec3 n = normalize(normal+detail.r*tangent*.57+detail.g*ax*.43);
  float face=abs(dot(n,V)), fresnel=1.-face;
  if (dot(n,V)<0.) n=-n;
  vec3 refl=reflect(-V,n);
  vec2 screenNormal=vec2(n.x,n.y*angle.x+n.z*angle.y);
  vec2 uv=gl_FragCoord.xy/screen.xy;
  float patina=texture(ripples,vec2(q*1.3+.017*turn,pose.y*.075)).g-.5;
  vec2 shift = screenNormal * screen.z / screen.xy;
  // A thick cylinder of water folds the band of daylight over itself.
  // Let the water behind it show through between the two caustics.
  vec3 deep=texture(behind,uv+shift*(.16+.11*face+.13*patina)).rgb;
  vec2 window = sun.xy + vec2(refl.x,refl.z*.61)*sun.z*1.08;
  vec3 ceiling=texture(behind,.5+window*screen.z/screen.xy).rgb;
  float sky = refl.y+.062*detail.b;
  float roll = sin(9.*pose.y+6.*q+detail.b*3.5);
  float edge=smoothstep(.39,.87,fresnel);
  float vein=1.-smoothstep(.012,.060,abs(face-.79-.09*patina));
  float shine=1.-smoothstep(.016,.098,abs(face-.54-.12*patina-.14*detail.b));
  float reflection=smoothstep(.23,.52,sky);
  float gleam=1.-smoothstep(.025,.15,abs(sky-.18));
  float streak=smoothstep(.67,.998,roll)*(.34+.62*sat(.7+detail.g));
  float spark=pow(sat(dot(refl,normalize(vec3(.21,.91,-.4)))),39.);
  vec3 clear=mix(deep*vec3(.71,.86,.97)+vec3(.021,.11,.136),ceiling*1.06,reflection*.81);
  vec3 prism=mix(vec3(.013,.16,.22),vec3(.48,.92,1.),sat(.54+.46*patina+.38*roll));
  vec3 c=mix(clear,prism,.28+.22*detail.b);
  float skyRim=smoothstep(.17,.87,sky+.23*patina);
  float caustic=smoothstep(.74,.98,face)*(.52+.51*patina);
  c=mix(c,deep*1.12+vec3(.047,.18,.23),caustic);
  c+=foam*(edge*(.19+.59*skyRim)+shine*.56+vein*.21+.17*streak);
  c+=vec3(1.,.89,.61)*(gleam*.56+spark*1.43);
  if(rival) {
    float ember=sat(.19+.66*clear.g+.22*roll+.19*patina);
    vec3 scarlet=mix(vec3(.29,.009,.076),vec3(1.,.116,.044),ember);
    vec3 blood=deep*vec3(.67,.22,.28)+scarlet*.95;
    float under=sat(.11+.36*caustic+.37*edge+.41*skyRim+.13*patina);
    c=mix(blood,clear,under);
    c+=vec3(1.,.21,.043)*(.34*streak+.27*edge+.41*vein+.32*reflection+.26*shine);
    c+=vec3(1.,.87,.61)*(gleam*.59+spark*1.42+shine*.37+.19*edge*skyRim);
  } else {
    float heat=sat(1.-abs(length((world-vec3(red.xy,0.)))-red.z)/.64);
    c+=vec3(.72,.26,.16)*sq(heat)*(.1+.35*edge+.34*reflection);
    c+=vec3(.36,.92,1.)*touch.w*(.12+.34*vein+.43*edge+.38*streak);
  }
  float lit=sin(q*2.+turn*.78);
  float returning=bubbles.z*(.44+.56*lit);
  c+=mix(vec3(.21,.36,.39),vec3(.44,.18,.056),float(rival))*(returning+.45*bubbles.w);
  // Keep a slice of deep water when a body passes over the sun. The
  // streaks still reflect it, so the bright crest turns with the ring.
  float broad=smoothstep(.39,.91,deep.g+.18*deep.r);
  float stripe=smoothstep(.25,.72,face+.14*detail.b+.13*patina);
  vec3 ink=mix(vec3(.016,.24,.34),vec3(.66,.045,.059),float(rival));
  c=mix(c,ink,broad*stripe*(.54+.29*roll)*(1.-.87*reflection)*(1.-.65*vein));
  c=c/(1.+.31*max(vec3(.0),c-.85));
  float alpha=colour.w;
  if (milk) {
    float gust=cos(q*3.-turn*.69);
    float wool=smoothstep(.16,.59,face+.22*patina+.34*detail.b+.09*sin(7.*q+turn));
    vec3 jade=mix(vec3(.019,.24,.247),vec3(.87,.98,.71),wool);
    c=mix(c,jade,.52)+(.17+.72*bubbles.z)*vec3(.85,.91,.57)*streak;
    c+=bubbles.z*vec3(.42,.28,.073)*(.78+.34*roll+.31*gust);
    float noon=smoothstep(.52,.92,texture(behind,uv).r);
    float backlit=noon*smoothstep(.31,.87,face+.16*patina);
    c=mix(c,vec3(.017,.191,.213),backlit*(.88-.37*streak));
    alpha*=sat(.47+.41*patina+.41*gust+.34*roll+.23*bubbles.z+.24*noon);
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
  float size = .063+.77*pow(d,7.)+.21*pow(1.-a,4.)*pow(c,7.);
  float released = tail*tail*(.41+.55*c+.29*bubbles.w);
  vec3 p = core + bubbles.y*distance*(radius*cos(theta)+up*sin(theta));
  p += (c-.5)*.2*released*radius - up*released;
  p += colour.z * ((.17+.71*b)*radius + (a-.47)*up*1.31);
  if (colour.x > 1.) {
    float drift = (.35+1.05*lifeTime)*step(.51,b);
    p+=drift*(.29*(a-.5)*radius-.52*up);
    size*=1.05+.27*drift;
  }
  vec4 at=project(p);
  float k = bubbles.y * screen.z * camera.w / at.w;
  float pixels = k*size*(.83+.32*sin(q))*(1.-.77*tail);
  gl_Position=at;
  gl_PointSize=clamp(pixels,1.1,screen.z*.091);
  float alpha=min(1.,pixels*.75)*(1.-tail*tail);
  air=vec4(alpha*colour.w,a,c,pixels);
  tint=mix(vec3(.64,.95,1.),vec3(1.,.134,.035),float(colour.x==1.));
  if (colour.x>1.) tint=mix(vec3(.61,.92,.81),vec3(1.,.81,.29),bubbles.z);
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
  const surface = program(gl, vertex, fragment, "rings 1");
  const dots = program(gl, beadVertex, beadFragment, "rings 2");
  const mesh = grid(gl, around, sections);
  function draw(f, resin, id, r, draw, opacity = 1) {
    const wake = id > 1, heat = wake ? 0 : f.touchAge;
    const water = f.forecast.wake;
    const inbound = wake ? (water?.id === id ? 1 - water.time * .47 : 0)
      : f.coming === id && !f.end ? f.promise : 0;
    const pulse = !wake && f.who === id ? f.pass : 0;
    const size = (wake ? .055 + .026 * inbound : .105 * (1 - .45 * f.weary[id])) / Math.sqrt(Math.max(r.r, .63));
    const spin = wake ? f.time * 3.2 + id : f.spin[id];
    const squash = Math.min(1, Math.max(0, -r.dr - .08));
    resin.four("body", r.x, r.h, r.r, r.a);
    resin.four("motion", squash, pulse, r.bank, r.open * 3);
    resin.four("bubbles", spin, size, inbound, pulse);
    resin.four("colour", id, wake ? .23 : Math.min(.77, (r.far || 0) * .084), r.spill || 0, opacity);
    resin.four("touch", f.touchAngle, heat, id === 0 ? 1 : 0, id === 0 ? f.surge : 0);
    const hand = id === 0 ? f.grab : null;
    resin.four("tug", hand?.x ?? 0, hand?.h ?? 0, hand?.z ?? 0, hand?.strength ?? 0);
    draw();
  }
  return (f, s) => {
    const detail = f.detail ?? 1;
    surface.use(f);
    gl.uniform1i(surface.address("behind"), 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (let i = 0; i < 2; i++) {
      if (f.rings[i].glass === 1) draw(f, surface, i, f.rings[i], mesh);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (let i = 0; i < 2; i++) {
      const r = f.rings[i];
      if (r.glass < 1 && r.glass > .005) draw(f, surface, i, r, mesh, r.glass * r.glass);
    }
    const milk = Math.max(0, 1 - f.touch - f.end * 4);
    for (let i = 2; milk > 0 && i < s.rings.length; i++) {
      const w = s.rings[i], rel = w.h - f.h;
      if (rel > 5.6 || rel < -1.65 || w.h > f.height) continue;
      const alpha = milk * Math.min(.93, (5.6 - rel) * .46, (rel + 1.65) * .69);
      draw(f, surface, w.id, w, mesh, alpha);
    }
    dots.use(f);
    for (let i = 0; i < 2; i++) {
      const r = f.rings[i];
      if (r.glass > .005) draw(f, dots, i, r, () => gl.drawArrays(gl.POINTS, 0, Math.round(1670 * detail * (1 - .8 * f.weary[i]))), r.glass);
    }
    for (let i = 2; milk > 0 && detail > .5 && i < s.rings.length; i++) {
      const w = s.rings[i], rel = w.h - f.h;
      if (rel > 5.6 || rel < -1.65 || w.h > f.height) continue;
      const alpha = milk * Math.min(.91, (5.6 - rel) * .4, (rel + 1.65) * .56);
      draw(f, dots, w.id, w, () => gl.drawArrays(gl.POINTS, 0, Math.round(1030 * detail)), alpha);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  };
}
