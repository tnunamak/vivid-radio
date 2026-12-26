import { random } from "../../kit/run.mjs";
import { program, projection, optics, sample } from "./gl.mjs";
import { weather } from "./sky.mjs";
import { limit } from "./light.mjs";

// The hood lives on the collision ellipse. Turn its fluted glass in that
// coordinate system so that the highest contact stays on the silhouette.
const form = `
uniform vec4 bell; // centre, radii
uniform vec4 pose; // seed, tilt, local time, number of ribs
uniform vec4 strike; // place of contact, indentation, light
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 body(vec2 p){return bell.xy+bell.zw*(turn(pose.y)*p);}
`;

const cap = projection + form + `
out vec2 xy, at;
void main(){
  xy=(vec2((gl_VertexID<<1)&2,gl_VertexID&2)-.5)*2.8;
  at=body(xy);
  gl_Position=project(at);
}`;

const silk = optics + weather + form + `
in vec2 xy, at;
out vec4 pixel;
uniform sampler2D sky, light;
void main(){
  vec2 hit=turn(-pose.y)*strike.xy;
  float close=exp2(-15.*dot(xy-hit,xy-hit));
  vec2 p=xy+hit*strike.z*close;
  float seed=pose.x, t=pose.z, count=pose.w;
  vec2 weave=noise2(p*vec2(2.6,1.7)+seed);
  p.x+=.012*(weave.x-.5);
  p.y+=.029*(weave.y-.5);
  float row=sqrt(max(0.,1.-p.x*p.x));
  float phase=seed*2.+.07*t;
  float theta=atan(p.x,max(.001,row))+.05*sin(t*.55+seed);
  float fringe=theta*count+phase;
  float flare=sin(fringe)*.038+sin(3.*fringe)*.008;
  float rim=(.44+.071*sin(seed)+flare)*row+.055+.055*cos(fringe*.25);
  float lip=(p.y-rim)*bell.w;
  float back=(p.y+.31*row+.024*cos(fringe*1.3)) * bell.w;
  float radius=length(p);
  float arc=(1.-radius)*bell.w;
  float edge=min(arc,-lip);
  float outside=soft(min(edge,0.)*.115);
  if(edge< -23.) discard;
  float z=sqrt(max(.0001,1.-dot(p,p)));
  float a=atan(p.x,max(.026,z-p.y*.18))+.024*sin(p.y*6.+seed);
  float s=a*count+phase+.09*cos(2.*t+p.y*7.);
  float y=(p.y+1.)/1.56;
  float rib=cos(s);
  float grainLine=abs(sin(.5*s));
  float vein=soft(grainLine*14.);
  float fibre=soft(sin(s*1.5+cos(s*.5)*sin(p.y*7.))*9.);
  float tide=.5+.5*sin(y*9.+seed+sin(s*.5)*.65);
  vec2 gauze=noise2(p*vec2(16.,12.)+weave*1.4+seed);
  vec2 cells=noise2(p*vec2(39.,33.)+weave*4.+seed);
  float fleck=smoothstep(.78,.96,cells.x);
  vec3 norm=normalize(vec3(p.x+.051*sin(s)*y,p.y*1.28+.05*gauze.y,z));
  float glancing=pow(1.-z,2.);
  vec2 bent=coord(at+(norm.xy*vec2(-21.,-26.)+11.*(gauze-.5))*z);
  vec3 refracted=texture(sky,bent).rgb;
  vec3 beam=texture(light,coord(at+norm.xy*13.)).rgb;
  float hitLight=strike.w;
  float lit=.4*hitLight+dot(beam,vec3(.59,.55,.38));
  float shell=z-sqrt(max(0.,z*z-.097-.036*tide));
  float pith=exp2(-4.*dot(p-vec2(0.,.045),p-vec2(0.,.045)));
  float seam=soft(lip*.42), inner=soft(back*.43);
  float hem=soft((lip+4.+2.*cos(2.*fringe))*.86);
  float belt=soft((lip+10.+sin(fringe))*.12);
  float spot=soft((p.y+.22)*4.)*soft((p.x+.17)*2.5);
  float jelly=(.29+.46*gauze.x+.25*weave.x);
  vec3 cyan=mix(vec3(.066,.46,.52),vec3(.17,.66,.8),.5+.5*sin(seed));
  vec3 rose=mix(vec3(.88,.17,.28),vec3(1.,.48,.38),.4+.37*sin(seed*6.));
  vec3 pearl=vec3(.88,1.,.91);
  float pigment=.3+.5*hitLight+.2*weave.x;
  vec3 c=refracted*(.53+.33*z)+vec3(.032,.055,.096);
  c+=cyan*(shell*1.15+.074*tide+.102*(rib+.4)*y+.092*gauze.y);
  c+=mix(cyan,rose,.79)*(.17+.34*hitLight)*pith*jelly;
  c+=rose*pith*(.085+lit*.27)*(.14+.86*gauze.y);
  c+=vec3(.81,.38,.59)*inner*.45*jelly;
  c+=vec3(.22,.32,.57)*(.43*spot+.17*y*fibre);
  c+=mix(cyan,rose,y)*(.05+.47*y*y)*vein;
  c+=mix(rose,pearl,.48)*(vein*.17+.34*fibre*y)*jelly*sat(y*2.);
  c+=mix(pearl,cyan,.48)*fleck*(.16+.62*gauze.y)*(.31+.97*belt);
  float flash=dot(norm,normalize(vec3(-.38,-.65,.71)));
  float glint=smoothstep(.968,.999,flash)*(.34+.56*weave.x);
  c+=vec3(.48,.79,.86)*glint*jelly;
  c+=vec3(.32,.62,.75)*soft((flash-.965)*180.)*.67*jelly;
  c+=mix(cyan,rose,pigment)*(glancing*.56+.56*belt*y)*jelly;
  c+=rose*((.52+.35*lit)*seam+.2*hem)*(.52+.72*gauze.y);
  c+=vec3(1.,.74,.62)*(.64*soft(lip*1.9)+.3*soft((lip+3.)*2.1)*y)*sat(gauze.x+.33);
  c+=pearl*(.66*soft(arc*1.43)+.32*soft((arc-3.)*1.61))*(.3+.95*gauze.x);
  c+=beam*(.085+.4*shell+.18*y+.14*vein);
  c+=vec3(1.,.58,.35)*(.6*close+.33*seam)*hitLight;
  float bodyAlpha=(.68+.2*y+.21*glancing+.12*vein)*smoothstep(-.9,.5,edge);
  vec3 haze=mix(cyan,rose,smoothstep(-.54,.5,p.y));
  float halo=(.29+.28*lit+.32*hitLight*close)*outside;
  pixel=vec4(mix(haze,c,sat(bodyAlpha*2.)),sat(bodyAlpha+halo*(1.-bodyAlpha)));
}`;


// The long threads grow from individual points on the skirt. The broad
// oral arms fold back across themselves. Every vertex is a function of
// star time, so there is nothing to wind down when the fall is rewound.
const threads = projection + form + `
out vec2 uv, at;
out vec4 dye;
float hash(float i){return fract(sin(i*31.197+11.)*4417.517);}
void main(){
  float n=float(gl_InstanceID), k=n+pose.x, age=pose.z;
  float side=float((gl_VertexID&1)*2-1);
  float u=float(gl_VertexID>>1)/64.;
  float a=hash(k),b=hash(k+1.),c=hash(k+2.);
  float arm=step(n,6.);
  float from=mix(sin(k*2.4)*.94,(n-3.)*.103,arm);
  float root=mix(.25-.22*c,.05,arm);
  float reach=mix(.61+1.78*a,1.35+b*1.16,arm);
  reach*=.75+.26*hash(pose.x-8.);
  float pulse=cos(u*4.-age*1.56+pose.x*.71);
  float spin=u*(6.+8.*b)+k*3.-age*.7;
  float glide=sin(u*4.24-age*.51+pose.x)*(.34+.48*hash(pose.x+2.));
  float wave=u*(glide+.46*from*b)+sin(spin)*(.015+.13*u)*(.43+a);
  float bend=sin(u*14.+age+5.*c);
  float curl=sin(3.1*spin)*arm*(.047+.034*b);
  vec2 p=vec2(from+wave+curl,root+u*reach+.059*bend+.047*cos(spin)*arm);
  p.x+=.055*sin(u*7.3+age+pose.x)*u;
  p.x+=strike.z*strike.x*(u-.4)*pulse;
  p.y+=strike.z*(.5+.5*sin(u*6.+age*3.))*(.5+u*.67);
  float width=mix(.97+.48*b,3.8+3.3*b+.95*pulse,arm);
  width*=mix(.51,1.,.5+.5*sin(3.1*spin+1.2))*pow(1.001-u,.39);
  at=body(p)+vec2(side*width,0.);
  uv=vec2(side,u);
  dye=vec4(a,c,arm,spin);
  gl_Position=project(at);
}`;

const lace = optics + form + `
in vec2 uv, at;
in vec4 dye;
out vec4 pixel;
uniform sampler2D light;
void main(){
  vec3 beam=texture(light,coord(at)).rgb;
  float x=uv.x,u=uv.y,arm=dye.z;
  float thread=soft((x+.07)*2.8);
  float flounce=sin(dye.w*8.2+2.*x);
  float border=soft((abs(x)-.79+.15*flounce)*8.);
  float sparse=soft(cos(dye.w*9.)*6.);
  float strip=mix(.85*thread,.14+.48*border+.14*thread,arm);
  float flare=.22*pow(.51+.49*cos(dye.w*3.),3.)+.24*sparse;
  vec3 base=mix(vec3(.1,.52,.58),vec3(.92,.35,.49),dye.x);
  vec3 tint=mix(base,vec3(.54,.64,.84),.28*arm);
  tint+=(.22+.36*arm)*beam;
  tint+=vec3(1.,.7,.59)*(.34*strike.w+.5*flare+.15*border);
  float fade=(.72+.28*dye.y)*(1.-smoothstep(.3,1.,u))*(.9+.24*cos(dye.w*2.));
  float a=strip*fade*smoothstep(.01,.22,1.-abs(x));
  pixel=vec4(tint,a*(1.-smoothstep(583.,622.,at.y)));
}`;

export function medusae(gl, noise) {
  const skin = program(gl, cap, silk), filaments = program(gl, threads, lace);
  let previous, shapes;
  return (s, across, sky, light) => {
    if (s.world !== previous) {
      previous = s.world;
      const r = random(s.seed + s.round * 31);
      shapes = s.world.bells.map(() => ({
        seed: r.in(1, 88), tilt: r.in(-.34, .34), ribs: r.pick([9, 12, 14, 19, 24]),
      }));
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = shapes.length - 1; i >= 0; i--) {
      const b = s.world.bells[i], m = shapes[i];
      const h = s.path.hits.find(hit => hit.k === i && hit.t <= limit(s));
      const age = h ? (s.cursor - h.t) / 120 : -1;
      const force = h && Math.min(1, h.speed / 230);
      const energy = age >= 0 ? Math.exp(-age * 4) * force : 0;
      const dent = h ? force * .07 + .17 * energy * Math.cos(age * 21) : 0;
      const lit = h ? force * .47 + .45 * energy : 0;
      const t = s.cursor / 120;
      const tilt = m.tilt + .044 * Math.sin(2 * t + m.seed);
      function bind(u) {
        gl.uniform1f(u.across, across);
        gl.uniform4f(u.bell, b.x, b.y, b.rx, b.ry);
        gl.uniform4f(u.pose, m.seed, tilt, t, m.ribs);
        gl.uniform4f(u.strike, h ? (h.x - b.x) / b.rx : 0, h ? (h.y - b.y) / b.ry : 0, dent, lit);
        sample(gl, 1, light, u.light);
      }
      bind(filaments.use());
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 130, b.rx > 68 ? 38 : 23);
      const u = skin.use();
      bind(u);
      sample(gl, 0, sky, u.sky);
      sample(gl, 2, noise, u.lattice);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  };
}
