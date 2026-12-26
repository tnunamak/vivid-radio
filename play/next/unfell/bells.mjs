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
uniform vec2 stream; // wheel spin or lantern slope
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

const comb = optics + weather + form + `
// In the wheel, the whole bell is visible. The comb rows run forwards
// from the throat. Sweeping plumes trail the rotation of the rim.
in vec2 xy, at;
out vec4 pixel;
uniform sampler2D sky, light;
void main(){
  vec2 hit=turn(-pose.y)*strike.xy;
  float close=exp2(-13.*dot(xy-hit,xy-hit));
  vec2 p=xy+hit*strike.z*close;
  float seed=pose.x, t=pose.z, signum=stream.x;
  vec2 fold=noise2(2.2*p+seed);
  p+=.038*(fold-.5);
  float a=atan(p.y,p.x)*signum;
  float swept=a-t*.68-.14*sin(t+seed);
  float r=length(p);
  float shellEdge=sin(17.*swept+seed)+.45*cos(35.*swept-seed);
  float lobe=cos(7.*swept+seed+r*1.4);
  float edge=1.-r+.019*shellEdge+.028*lobe;
  if(edge<-.27)discard;
  float z=sqrt(max(.0001,1.-r*r));
  vec2 detail=noise2(21.*p+seed+fold*2.);
  vec2 flake=noise2(46.*p+seed+detail*2.);
  float curl=swept-2.11*r-.67*z+.26*sin(4.8*r+seed);
  float row=7.*curl+seed;
  float panel=cos(row);
  float stripe=sin(.5*row);
  float fin=soft((stripe+.32*(1.-r))*9.);
  float comb=soft(sin(row*1.5+.76*r)*7.);
  float reach=smoothstep(.13,.42,r)*(1.-smoothstep(.84,1.09,r));
  float pulse=pow(.5+.5*cos(13.*r-.82*t+seed+2.*panel),2.);
  vec3 norm=normalize(vec3(p+.088*vec2(cos(row),sin(row))*reach,z));
  vec2 bent=coord(at-(norm.xy*28.+9.*(fold-.5))*z);
  vec3 underwater=texture(sky,bent).rgb;
  vec3 beam=texture(light,coord(at+norm.xy*12.)).rgb;
  float bite=strike.w;
  float shine=.27+.62*detail.x+.23*fold.y;
  vec3 ice=vec3(.58,.96,.99), deep=vec3(.023,.32,.64);
  vec3 blue=mix(vec3(.024,.45,.73),vec3(.09,.72,.65),.17+.75*shell.y);
  vec3 vein=mix(blue,ice,.28+.39*pulse);
  vec3 hot=mix(vec3(.72,.31,.83),vec3(1.,.65,.53),shell.y);
  vec3 c=underwater*(.39+.42*z)+vec3(.012,.026,.067);
  c+=deep*(.1+.17*detail.y+.24*pow(1.-z,2.));
  c+=blue*(.06+.103*panel+.086*comb)*reach;
  c+=vein*(.25*comb*(.47+pulse)+.57*fin)*reach*shine;
  c+=hot*soft((stripe-.15)*8.)*shine*reach*(.11+.21*bite+.22*pulse);
  float dots=soft(sin(r*79.+3.*cos(row))*4.);
  c+=ice*dots*fin*reach*(.38+.62*pulse);
  vec2 heart=p+.042*vec2(cos(seed),sin(seed));
  float petal=cos(4.*atan(heart.y,heart.x)*signum-1.3*t+seed);
  float cell=length(heart)-.196-.076*petal;
  c+=hot*soft(cell*22.)*(.49+.55*bite)*shine+blue*soft((cell-.081)*23.)*.43;
  c+=mix(hot,ice,.45)*soft(r*8.)*(.55+bite*.43);
  float flash=dot(norm,normalize(vec3(-.39,-.67,.68)));
  float rim=edge*bell.w;
  float fleck=smoothstep(.8,.985,flake.x);
  float run=fract((swept-.41*t)*.47746483+shell.y);
  float wave=pow(run,4.)*(1.-smoothstep(.91,1.,run));
  float tide=.5+.5*cos(swept*41.+r*17.+seed);
  c+=ice*(.42*smoothstep(.952,.998,flash)+.28*soft((flash-.937)*97.))*shine;
  c+=blue*soft((rim-3.)*.15)*(.21+.16*tide+.47*wave);
  c+=vein*(.68*soft(rim*1.06)+.48*soft((rim-4.-1.4*lobe)*1.24))*shine;
  c+=ice*soft((rim-1.8)*.51)*tide*(.18+.72*wave);
  c+=ice*fleck*(.24+.42*pulse)*shine;
  c+=beam*(.16+.14*comb+.25*reach);
  c+=vec3(.7,.97,1.)*bite*(.71*close+.23*soft(rim*.18));
  float cover=smoothstep(-1.1,.67,rim)*(.7+.22*fin+.19*(1.-z));
  float halo=(.26+.27*wave)*soft(min(0.,rim)*.26)*smoothstep(-.25,-.04,edge);
  pixel=vec4(mix(blue,c,sat(cover*2.)),sat(cover+halo*(1.-cover)));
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
  float jet=smoothstep(.3,.5,abs(stream.y));
  float mouth=clamp(p.y+.37,0.,1.);
  p.x-=jet*stream.y*mouth*mouth*.24;
  p.x*=1.+jet*(.12+.2*mouth-.09*cos(p.y*4.));
  float blush=shell.y;
  p.x*=1.+(.5-skirt)*.27*p.y+.026*cos(8.*p.y+seed);
  float row=sqrt(max(0.,1.-p.x*p.x));
  float phase=seed*2.+.07*t;
  float theta=atan(p.x,max(.001,row))+.05*sin(t*.55+seed);
  float fringe=theta*count+phase;
  float flare=sin(fringe)*(.06-.037*skirt)+sin(3.*fringe)*.009;
  float rim=(.14+.61*skirt+flare)*row+.03+.08*cos(fringe*.25);
  rim+=jet*(-.22+.44*soft(p.x*4.)+.086*stream.y*p.x);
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
  cyan=mix(cyan,vec3(.44,.09,.3),jet);
  rose=mix(rose,vec3(.98,.18,.24),jet);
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
  if(jet>.5){
    float canal=(p.x-.085*stream.y*mouth-.051*sin(p.y*4.+seed))*1.63;
    float drop=length(vec2(canal,.62*(p.y-.16)));
    float flame=soft(drop*4.);
    float neck=soft((abs(canal)-.18+.095*mouth)*11.);
    float flow=.5+.5*cos(12.*p.y-5.*t+cos(9.*canal+seed));
    float ridges=soft((abs(canal)-.48+.22*mouth+.086*cos(p.y*8.+seed))*32.);
    float ember=(neck*flow*.44+flame*.41)*(.55+.45*gauze.y);
    c+=vec3(.98,.29,.21)*(ember+.23*neck+.16*flame+.28*ridges*flow);
    c+=vec3(1.,.56,.45)*(.42*neck+.32*ridges)*y*jelly;
    c+=vec3(.98,.76,.56)*flame*flow*(.52+.59*hitLight);
  }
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
  if(abs(stream.x)>.5){
    float side=stream.x;
    float group=mix(k,(k-pose.x)*.8976,arm);
    float radius=.84+.16*c-.18*arm+u*(.19+.23*b+.056*sin(k+8.*u));
    float path=group+age*.68-u*(.64+1.45*a)-arm*.16*u;
    path+=.08*sin(u*7.+k+age*.75)*u;
    float delta=u*(.036+.12*c)*sin(13.*u+age+a*7.);
    radius+=delta*(.39+.4*arm)+.08*strike.z*sin(8.*u-3.*age);
    return body(vec2(cos(path),side*sin(path))*radius);
  }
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
  if(abs(stream.y)>.25){
    float hanging=(.52+u*.48);
    float ease=1.-.45*arm;
    p.y=root+u*reach*1.03+.052*bend;
    p.x=from*(.88-.46*arm-.47*u)+wave*.58*ease+curl*.94;
    p.x+=stream.y*(.04+(.84+.14*arm)*p.y*bell.w/bell.z)*hanging;
    p.x+=.14*sin(7.*u-age*1.7+pose.x)*u;
    p.y+=.13*strike.z*sin(4.*u-age*2.);
  }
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
  if(abs(stream.x)>.5) width*=mix(.77,1.09,arm);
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
  if(abs(stream.x)>.5){
    float flow=pow(.5+.5*cos(29.*u+pose.z*3.25+7.*dye.x),5.);
    tint=mix(vec3(.038,.4,.54),vec3(.23,.87,.91),.16+.37*dye.x+.38*flow);
    tint+=vec3(.4,.21,.54)*(.2+.45*arm+.6*flow);
    strip*=.81+.43*flow;
  }else if(abs(stream.y)>.25){
    float wave=pow(.5+.5*cos(15.*u-5.*pose.z+2.5*dye.x),3.);
    tint=mix(vec3(.65,.07,.23),vec3(1.,.38,.29),.26+.44*dye.x+.24*wave);
    tint+=vec3(.47,.42,.38)*(wave*arm+.7*border);
    strip+=.28*wave*thread;
  }
  tint+=(.22+.36*arm)*beam;
  tint+=vec3(1.,.7,.59)*(.34*strike.w+.5*flare+.15*border);
  float fade=(.71+.29*dye.y)*(1.-smoothstep(.48,1.,u))*(.92+.24*cos(dye.w*2.));
  float a=strip*fade*smoothstep(.01,.22,1.-abs(x));
  pixel=vec4(tint,a*(1.-smoothstep(583.,622.,at.y)));
}`;

export function medusae(gl, noise) {
  const skin = program(gl, cap, silk, "bells 1"), wheel = program(gl, cap, comb, "bells 2");
  const filaments = program(gl, threads, lace, "bells 3");
  let previous, shapes;
  return (s, across, sky, light, level) => {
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
      const spin = b.kind === "wheel" ? b.spin : 0;
      const jet = b.kind === "jet" ? b.slope : 0;
      const tilt = (jet ? -.11 * jet : spin ? 0 : m.tilt) + .044 * Math.sin(2 * t + m.seed);
      function bind(u) {
        gl.uniform1f(u.across, across);
        gl.uniform4f(u.bell, b.x, b.y, b.rx, b.ry);
        gl.uniform4f(u.pose, m.seed, tilt, t, m.ribs);
        gl.uniform4f(u.shell, jet ? .87 : m.skirt, m.blush, m.arms, m.sway);
        gl.uniform2f(u.stream, spin, jet);
        gl.uniform4f(u.strike, h ? (h.x - b.x) / b.rx : 0, h ? (h.y - b.y) / b.ry : 0, dent, lit);
        sample(gl, 1, light, u.light);
      }
      bind(filaments.use());
      const arms = b.rx > 68 ? 38 - level * 6 : 23 - level * 3;
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 130, arms);
      const u = (spin ? wheel : skin).use();
      bind(u);
      sample(gl, 0, sky, u.sky);
      sample(gl, 2, noise, u.lattice);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  };
}
