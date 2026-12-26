// The last frame of the race is immutable. Carry the trailing ring the
// rest of the way for the picture, then let both rims spread along the
// surface. Compress long waits only once the winner has touched.
import { clamp, mix } from "../../kit/run.mjs";
import { program, space, grid } from "./gl.mjs";
import { project } from "./camera.mjs";

const sat = x => clamp(x, 0, 1);
const ease = t => t * t * (3 - 2 * t);

export function arrival(f, s) {
  f.impacts = [];
  f.splashes = [];
  for (let i = 0; i < 2; i++) {
    const original = s.rings[i], r = f.rings[i];
    const gap = !s.over ? Math.max(0, s.height - original.h) : i === s.winner || s.winner === -1 ? 0 : s.finish.margin;
    const speed = Math.max(.83, original.dh);
    const when = s.over ? Math.min(.58, gap / speed) : gap / speed;
    const age = s.over ? f.end - when : -when;
    const from = Math.min(1.5, Math.max(0, age));
    const lift = Math.min(f.end, when);
    const flat = ease(sat(from / .29));
    const clear = ease(sat((from - .035) / .55));
    const strength = s.winner === -1 || s.winner === i ? 1 : .65;
    const drift = original.dx * Math.min(.42, lift);
    // At long separation the camera has foreshortened the rival's
    // distance. Let the last visible gap close at the same fraction.
    const level = r.h + Math.min(gap, Math.max(0, s.height - r.h));
    const h = gap > 0 ? mix(r.h, level, lift / when) : r.h;
    const side = {
      ...r, x: r.x + drift, h,
      r: r.r * (1 + .16 * clear) + from * .23,
      a: r.a * (1 - flat),
      spill: clear, contact: age, width: r.r,
      glass: 1 - clear,
    };
    f.rings[i] = side;
    const place = project(f, side.x, level, 0);
    const hit = { x: (place.x - f.w * .5) / f.unit, y: (f.tall * .5 - place.y) / f.unit, radius: r.r * place.k / f.unit,
      age, side: i, ring: side, h: level, strength, speed };
    f.impacts.push(hit);
    if (s.over && age >= 0 && age < 1.52 && f.end < 3.4) f.splashes.push(hit);
  }
  f.first = f.impacts[s.winner === 1 ? 1 : 0];
  return f;
}

const collision = `
uniform vec4 impact; // centre, initial radius, age
uniform vec4 spray;  // strength, side, speed, strip index
vec3 ice = vec3(.21,.79,.93);
vec3 hot = vec3(1.,.14,.046);
float hash(float x) {
  vec3 f=fract(vec3(x)*vec3(.1013,.11369,.13787));
  f+=dot(f,f.yzx+19.19);
  return fract((f.x+f.y)*f.z);
}
float radius(float q,float age) {
  float stretch = sqrt(max(0., age));
  return impact.z + stretch * (.46+.24*spray.x) + .027*sin(13.*q+2.6*age);
}
float crests(float q) {
  return .41*sin(15.*q+12.*life.z) + .24*sin(37.*q-6.*life.z)
        + .16*sin(69.*q) + .18*cos(6.*q+3.65*life.z);
}
vec3 face(float a) { return mix(ice,hot,spray.y*a); }
`;

// A thin, folded rim of water spreads faster at first. As it opens,
// fingers separate into the shower of droplets drawn below.
const segments = 192, tiers = 9;
const wall = `#version 300 es
${space}
${collision}
out vec4 dye;
out vec3 veil;
void main() {
  float q = TAU * float(gl_VertexID % ${segments + 1}) / ${segments}.;
  float v = float(gl_VertexID / ${segments + 1}) / ${tiers}.;
  float age = impact.w, a = max(.0,age-.016);
  float wave = crests(q);
  float h = sin(3.1415926*sat(a/.77));
  float height = (.29+spray.x*.46)*(.58+wave*.48+.15*sin(5.*q))*h;
  height *= 1.+.22*sin(q*8.-5.*a)+.28*spray.z;
  float spread = radius(q,a) + v*(.33*h + .19*wave) + .053*sin(q*31.+a*4.)*v;
  float curtain = sin(v*4.2 + a*11.4 + q*6.);
  vec3 p = vec3(impact.xy,0.)+vec3(cos(q),0.,sin(q))*spread;
  p.y += v*height + curtain*.049*v + (.031+.042*v)*wave;
  float fade = (1.-smoothstep(.12,.71,a)) * (.35+.65*spray.x);
  float sunward = smoothstep(.27,.97,cos(q+.82));
  float white = (.26+.68*smoothstep(.44,.99,sin(55.*q+7.*v))+.45*sunward);
  dye=vec4(mix(face(.78),vec3(1.,.94,.77),.39*white),fade);
  veil=vec3(q,v,white);
  gl_Position=project(p);
}`;
const tear = `#version 300 es
${space}
${collision}
in vec3 veil;
in vec4 dye;
uniform sampler2D behind;
out vec4 outColor;
void main() {
  float q=veil.x, v=veil.y;
  vec2 line=vec2(q*.71,v*.22-impact.w*.5);
  vec3 n=texture(ripples,line).rgb;
  float flecks=texture(ripples,line*vec2(2.2,.59)).b;
  float edge=sat(.71+crests(q)*.21+.55*(n.b-.44)+.31*(flecks-.5));
  float cut=sat(.64+n.y*.48-edge*.42);
  float lip=1.-smoothstep(.014,.08,abs(v-edge));
  float lace=1.-smoothstep(.015,.06,abs(flecks+.57*n.b-.68));
  vec2 uv=gl_FragCoord.xy/screen.xy;
  vec3 sea=texture(behind,uv+(n.rg-.5)*vec2(.14,.19)+vec2(.0,.16*v)).rgb;
  float lit=veil.z*(.37+.6*n.g)+.66*lip+.49*lace;
  vec3 water=mix(sea*vec3(.28,.53,.61),dye.rgb,cut)+vec3(.91,.77,.53)*lit*.43;
  float alpha=dye.a*(1.-smoothstep(edge,edge+.035,v)) * (.36+.7*lit);
  outColor=vec4(water,alpha);
}`;

// Silver windows on the spinning water. Each has its own angle, drag,
// flight time and tumbling speed. Fine spray rises through the broad
// sheets and falls back into the widening ripple.
const drops = `#version 300 es
${space}
${collision}
out vec3 local;
out vec4 tint;
out vec3 lens;
void main() {
  float id = float(gl_InstanceID)+317.*spray.y;
  float a=hash(id+6.), b=hash(id+857.), c=hash(id+628.), d=hash(id+29.);
  float e=hash(id+802.), g=hash(id+355.);
  float q = a*TAU;
  float age = impact.w;
  float t = max(0.,age-.10*b*b);
  float wave = crests(q);
  float power = .61+.46*spray.x+.091*spray.z;
  float split=step(.70,g);
  float down=step(.90,e);
  float r = impact.z+(.135+.21*split)*(d-.5);
  float drift = (1.-exp(-1.7*t))*.59;
  float radius = r + drift*(.49+2.71*c*c+.39*wave)*power;
  float twist = q + (e-.5)*1.7*drift;
  float rise = power*(.85+2.68*d+.84*wave);
  float height = rise*t-3.56*t*t;
  height=mix(height,-.31*rise*drift+.086*t*t,down);
  vec3 p=vec3(impact.xy,0.)+vec3(cos(twist)*radius,height,sin(twist)*radius);
  vec4 at=project(p);
  float spin=6.28*c+(1.+7.*a)*(1.-1.85*b)*t;
  int k=gl_VertexID;
  vec2 xy=vec2(k==1 || k==3 || k==4 ? 1. : -1.,k==2 || k==4 || k==5 ? 1. : -1.);
  float radius0=(.008+.032*e*e+.067*pow(b,8.))*(.7+.4*spray.x);
  float size=radius0*(.59+.54*split)*(.63+.51*sat(rise))*(1.-.7*sat(t));
  vec2 glint=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*vec2(xy.x,xy.y*(.38+.68*d));
  at.xy+=2.*glint*size*camera.w*screen.z/screen.xy;
  float shadow = smoothstep(-.26,.05,height)+down*.77;
  float lifeSpan = (1.-smoothstep(.18+.24*b,.98+.54*g,t))*sat(shadow);
  lifeSpan*=smoothstep(.0,.066,t)*spray.x;
  vec3 paint = mix(face(1.-.23*e),vec3(1.,.91,.69),c*c*.72);
  tint=vec4(paint,lifeSpan);
  local=vec3(xy,b);
  lens=vec3(sin(spin),cos(spin),g);
  gl_Position=at;
}`;
const bead = `#version 300 es
${space}
in vec4 tint;
in vec3 local, lens;
uniform sampler2D behind;
out vec4 outColor;
void main() {
  vec2 q=local.xy;
  float d=dot(q,q)+.39*sq(q.y)*q.x*local.z;
  if (d>1.) discard;
  float lensing=sqrt(max(.0,1.-d));
  vec2 axis=vec2(lens.y*q.x-lens.x*q.y,lens.x*q.x+lens.y*q.y);
  vec2 uv=gl_FragCoord.xy/screen.xy;
  vec3 whole=texture(behind,uv+vec2(.0,.23)+axis*vec2(.13,.12)).rgb;
  float rim=1.-smoothstep(.05,.27,abs(lensing-.53));
  float glint=1.-smoothstep(.015,.16,dot(axis-vec2(.28,.46),axis-vec2(.28,.46)));
  vec3 c=mix(whole*vec3(.49,.71,.82),tint.rgb,.49+.23*rim);
  c+=vec3(.82,1.,.98)*(.33*rim+.71*glint+.16*lens.z);
  outColor=vec4(c,tint.a*(1.-smoothstep(.65,1.,d)));
}`;

export function burst(gl) {
  const crest = program(gl, wall, tear, "arrival 1"), shower = program(gl, drops, bead, "arrival 2");
  const drawRim = grid(gl, segments, tiers);
  return f => {
    if (!f.splashes.length) return;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const s of f.splashes) {
      if (s.age > 1.52) continue;
      for (const draw of [crest, shower]) {
        if (draw === crest && s.age > .72) continue;
        draw.use(f);
        gl.uniform1i(draw.address("behind"), 1);
        draw.four("impact", s.ring.x, s.h, s.ring.width, s.age);
        draw.four("spray", s.strength * (f.calm ? .53 : 1), s.side, Math.min(s.speed, 3), 0);
        if (draw === crest) drawRim();
        else gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(2280 * (f.detail ?? 1)));
      }
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };
}
