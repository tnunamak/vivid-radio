import { random } from "../../kit/run.mjs";
import { program, projection, optics, sample } from "./gl.mjs";
import { weather } from "./sky.mjs";
import { limit } from "./light.mjs";

// The hood lives on the collision ellipse. Turn its fluted glass in that
// coordinate system so that the highest contact stays on the silhouette.
const form = `
uniform vec4 bell; // centre, radii
uniform vec4 pose; // seed, tilt, local time, number of ribs
uniform vec4 shell; // depth of skirt, warmth, length of arms, sway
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
  p.x+=.023*(weave.x-.5);
  p.y+=.04*(weave.y-.5);
  float skirt=shell.x;
  float blush=shell.y;
  p.x*=1.+(.5-skirt)*.27*p.y+.026*cos(8.*p.y+seed);
  float row=sqrt(max(0.,1.-p.x*p.x));
  float phase=seed*2.+.07*t;
  float theta=atan(p.x,max(.001,row))+.05*sin(t*.55+seed);
  float fringe=theta*count+phase;
  float flare=sin(fringe)*(.06-.037*skirt)+sin(3.*fringe)*.009;
  float rim=(.14+.61*skirt+flare)*row+.03+.08*cos(fringe*.25);
  float lip=(p.y-rim)*bell.w;
  float back=(p.y+.31*row+.024*cos(fringe*1.3)) * bell.w;
  float radius=length(p);
  float arc=(1.-radius)*bell.w;
  float edge=min(arc,-lip);
  float outside=smoothstep(-.32,-.03,edge/bell.w)*soft(min(edge,0.)*.16);
  if(outside<=0.) discard;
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
  float thickness=z-sqrt(max(0.,z*z-.097-.036*tide));
  float pith=exp2(-4.*dot(p-vec2(0.,.045),p-vec2(0.,.045)));
  float seam=soft(lip*.42), inner=soft(back*.43);
  float hem=soft((lip+4.+2.*cos(2.*fringe))*.86);
  float belt=soft((lip+10.+sin(fringe))*.12);
  float spot=soft((p.y+.22)*4.)*soft((p.x+.17)*2.5);
  float jelly=(.29+.46*gauze.x+.25*weave.x);
  vec3 cyan=mix(vec3(.024,.54,.61),vec3(.51,.27,.53),blush);
  vec3 rose=mix(vec3(.66,.16,.39),vec3(1.,.42,.27),blush);
  vec3 pearl=vec3(.88,1.,.91);
  float pigment=.3+.5*hitLight+.2*weave.x;
  vec3 c=refracted*(.38+.34*z)+vec3(.015,.028,.076);
  c+=cyan*(thickness*1.2+.081*tide+.13*(rib+.26)*y+.071*gauze.y);
  c+=mix(cyan,rose,.79)*(.17+.34*hitLight)*pith*jelly;
  c+=rose*pith*(.085+lit*.27)*(.14+.86*gauze.y);
  c+=vec3(.8,.37,.45)*inner*.42*jelly;
  c+=vec3(.12,.25,.47)*(.29*spot+.14*y*fibre);
  c+=mix(cyan,rose,y)*(.05+.47*y*y)*vein;
  c+=mix(rose,pearl,.48)*(vein*.17+.34*fibre*y)*jelly*sat(y*2.);
  c+=mix(pearl,cyan,.48)*fleck*(.14+.56*gauze.y)*(.27+.79*belt);
  vec2 core=vec2(p.x+.035*sin(seed),1.47*p.y+.14-.16*weave.x);
  float petal=cos(4.*atan(core.y,core.x)+seed);
  float ring=length(core)-(.26+.12*petal);
  float heart=soft(ring*15.)*soft(core.y*.95);
  c+=mix(rose,pearl,.25)*heart*jelly*(.12+.22*tide+.24*lit);
  c+=rose*soft(length(core)*5.)*(.22+.21*blush+.35*lit);
  float flash=dot(norm,normalize(vec3(-.38,-.65,.71)));
  float glint=smoothstep(.968,.999,flash)*(.34+.56*weave.x);
  c+=vec3(.48,.79,.86)*glint*jelly*.63;
  c+=vec3(.32,.62,.75)*soft((flash-.965)*180.)*.29*jelly;
  c+=mix(cyan,rose,pigment)*(glancing*.47+.5*belt*y)*jelly;
  c+=rose*((.52+.35*lit)*seam+.2*hem)*(.52+.72*gauze.y);
  c+=vec3(1.,.74,.62)*(.64*soft(lip*1.9)+.3*soft((lip+3.)*2.1)*y)*sat(gauze.x+.33);
  c+=pearl*(.66*soft(arc*1.43)+.32*soft((arc-3.)*1.61))*(.3+.95*gauze.x);
  c+=beam*(.07+.35*thickness+.16*y+.14*vein);
  c+=vec3(1.,.58,.35)*(.54*close+.28*seam)*hitLight;
  float bodyAlpha=(.68+.2*y+.21*glancing+.12*vein)*smoothstep(-.9,.5,edge);
  vec3 haze=mix(cyan,rose,smoothstep(-.54,.5,p.y));
  float halo=(.22+.23*lit+.26*hitLight*close)*outside;
  pixel=vec4(mix(haze,c,sat(bodyAlpha*2.)),sat(bodyAlpha+halo*(1.-bodyAlpha)));
}`;


// The long threads grow from individual points on the skirt. The broad
// oral arms fold back across themselves. Every vertex is a function of
// star time, so there is nothing to wind down when the fall is rewound.
const threads = projection + form + `
out vec2 uv, at;
out vec4 dye;
float hash(float i){return fract(sin(i*31.197+11.)*4417.517);}
vec2 armAt(float u,vec3 rand,float arm,float from,float k){
  float a=rand.x,b=rand.y,c=rand.z;
  float age=pose.z;
  float root=mix(.14+.13*shell.x-.22*c,.025,arm);
  float reach=mix(.84+2.18*a,1.38+b*1.08,arm)*shell.z;
  float pulse=cos(u*4.-age*1.56+pose.x*.71);
  float spin=u*(6.+8.*b)+k*3.-age*.7;
  float glide=sin(u*4.24-age*.51+pose.x)*shell.w;
  float wave=u*(glide+.31*from*b)+sin(spin)*(.021+.19*u)*(.45+a);
  float bend=sin(u*14.+age+5.*c);
  float curl=sin(2.61*spin)*arm*(.015+.022*b);
  vec2 p=vec2(from+wave+curl,root+u*reach+.065*bend+.058*cos(spin)*arm);
  p.x+=.07*sin(u*7.3+age+pose.x)*u;
  p.x+=strike.z*strike.x*(u-.4)*pulse;
  p.y+=strike.z*(.5+.5*sin(u*6.+age*3.))*(.5+u*.67);
  return body(p);
}
void main(){
  float n=float(gl_InstanceID), k=n+pose.x, age=pose.z;
  float side=float((gl_VertexID&1)*2-1);
  float u=float(gl_VertexID>>1)/64.;
  float a=hash(k),b=hash(k+1.),c=hash(k+2.);
  float arm=step(n,6.);
  float from=mix(sin(k*2.4)*.94,(n-3.)*.107,arm);
  float pulse=cos(u*4.-age*1.56+pose.x*.71);
  float spin=u*(6.+8.*b)+k*3.-age*.7;
  vec2 p=armAt(u,vec3(a,b,c),arm,from,k);
  vec2 tangent=normalize(armAt(u+.002,vec3(a,b,c),arm,from,k)-p);
  float width=mix(1.4+.81*b,(.042+.072*b+.015*pulse)*bell.z,arm);
  width*=mix(.58,1.,.5+.5*sin(3.1*spin+1.2))*pow(1.001-u,.33);
  at=p+vec2(tangent.y,-tangent.x)*(side*width);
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
  float strip=mix(.73*thread,.21+.46*border+.27*thread,arm);
  float flare=.22*pow(.51+.49*cos(dye.w*3.),3.)+.24*sparse;
  vec3 base=mix(vec3(.08,.48,.57),vec3(.94,.32,.47),dye.x*.56+shell.y*.44);
  vec3 tint=mix(base,vec3(.51,.63,.86),.24*arm);
  tint+=(.22+.36*arm)*beam;
  tint+=vec3(1.,.7,.59)*(.34*strike.w+.5*flare+.15*border);
  float fade=(.71+.29*dye.y)*(1.-smoothstep(.48,1.,u))*(.92+.24*cos(dye.w*2.));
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
      shapes = s.world.bells.map(b => {
        const deep = (b.ry / b.rx - .56) / .3;
        return {
          seed: r.in(1, 88), tilt: r.in(-.56, .56), ribs: r.pick([8, 11, 14, 19, 25]),
          skirt: .88 * deep + .12 * r(), blush: r(), arms: r.in(.84, 1.75), sway: r.in(.24, .95),
        };
      });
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
        gl.uniform4f(u.shell, m.skirt, m.blush, m.arms, m.sway);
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
