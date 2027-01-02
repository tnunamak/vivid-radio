// What stands in the middle of the flower: golden threads with glowing heads, folded to one sheaf while it is shut; the white star over them, the stalk below, the dust that goes up; and the small person with the lamp.
// Like the petals it is all in the flower's own measure, and made metres only on the way to the lens.
import {HER} from "./night-her.js"
import {M, NOISE} from "./night-silk-petals.js"
const LENS = `projectionMatrix*viewMatrix*vec4(p*${M.toFixed(1)}`

// what: angle, lean from the middle, length, a number of its own.  position.x: side, .y: along
export const THREAD_VERT = NOISE + /* glsl */`
attribute vec4 what; uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying float vS,vOwn,vX,vFat; varying vec3 vP;
vec3 way(float s){ float lean=what.y*mix(.15,1.,uRise),L=what.z*mix(.36+.50*sq(1.-what.y),1.,uRise),a=what.x+.25*s*(what.w-.5)+uSway*.05*sin(uTime*.7+what.w*30.)*s;
  float th=lean*(1.35-.75*s)+uSway*.05*sin(uTime*.6+what.w*12.-s*2.)*s; float r=(.28+.55*fract(what.w*7.3))*mix(.22,1.,uRise)+L*s*sin(th),y=mix(.02,.9,uRise)+L*s*cos(th); return vec3(sin(a)*r,y,cos(a)*r); }
void main(){ float s=position.y; vec3 p=way(s),q=way(s+.03),v=normalize(uEye-p),side=normalize(cross(q-p,v)); float far=length(uEye-p),thin=mix(.022,.013,s),w=max(thin,uPixel*far*.55); vFat=thin/w;
  vS=s;vOwn=what.w;vX=position.x;vP=p; p+=side*position.x*w; gl_Position=${LENS},1.); }`
export const THREAD_FRAG = NOISE + /* glsl */`uniform float uGold,uHeart; varying float vS,vOwn,vX,vFat; varying vec3 vP;
void main(){ float round1=sqrt(max(1.-vX*vX,0.)); vec3 c=mix(vec3(.80,.86,.42),vec3(1.,.66,.20),ss(.0,.6,vS))*(.16+.55*vS*vS)*(.35+.65*round1)*(.6+.8*vOwn); gl_FragColor=vec4(c*uGold*mix(.55,1.,vFat),1.); }`

export const HEAD_VERT = NOISE + /* glsl */`attribute vec4 what; uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying vec2 v; varying float vOwn;
${/vec3 way[\s\S]*?return vec3\(sin\(a\)\*r,y,cos\(a\)\*r\); }/.exec(THREAD_VERT)[0]}
void main(){ vec3 p=way(1.); vec4 q=viewMatrix*vec4(p*${M.toFixed(1)},1.); float t=what.w*40.; vec2 d=position.xy*vec2(.032,.074)*${M.toFixed(1)}; d=mat2(cos(t),sin(t),-sin(t),cos(t))*d; q.xy+=d*mix(.5,1.15,fract(what.w*13.)); v=position.xy; vOwn=what.w; gl_Position=projectionMatrix*q; }`
export const HEAD_FRAG = NOISE + /* glsl */`uniform float uGold,uTwinkle,uTime; varying vec2 v; varying float vOwn;
void main(){ float r=dot(v,v); if(r>1.)discard; float z=sqrt(1.-r); vec3 c=mix(vec3(.95,.42,.07),vec3(1.,.80,.38),z*sat(.6+.5*v.y))*(.75+1.15*z*z); c*=.7+.6*vOwn+uTwinkle*step(.72,fract(vOwn*9.))*.8; gl_FragColor=vec4(c*uGold,1.); }`

// The star: a stem and fifteen thin rays. position.x side, .y along, .z which (0 the stem)
export const STAR_VERT = NOISE + /* glsl */`uniform float uRise,uTime,uSway,uPixel; uniform vec3 uEye; varying float vS,vX,vRay;
vec3 stem(float s){ float b=.10*sin(uTime*.4)*uSway; return vec3((.10+b)*s*s*2.*uRise,.9+5.0*s*(.12+.88*uRise),.55*s*s*uRise); }
vec3 way(float s){ if(position.z<.5)return stem(s); if(position.z>15.5)return vec3(.9*s*s*sin(s*4.2+.18*sin(uTime*.31)),-.05-6.4*s,-1.3*s*s+.5*s*s*s*cos(uTime*.23)); float a=position.z*6.2831853/15.,o=uRise; vec3 d=vec3(sin(a),0.,cos(a)); float l=.98*s*o; return stem(1.)+d*l*(1.-.15*s)+vec3(0.,.95*s*(1.-.8*s)+.30*(1.-o)*s,0.)+d*.05*sin(uTime*.8+a*3.)*s*uSway; }
void main(){ float s=position.y; vec3 p=way(s),q=way(s+.02),v=normalize(uEye-p),side=normalize(cross(q-p,v)); float w=position.z<.5?.055:position.z>15.5?.34*(1.-s)*(1.-s*.4)+.55*exp(-s*26.):mix(.040,.020,s); w=max(w,uPixel*length(uEye-p)*.6); vS=s;vX=position.x;vRay=position.z; p+=side*position.x*w; gl_Position=${LENS},1.); }`
export const STAR_FRAG = NOISE + /* glsl */`uniform float uStar,uMoon,uHeart; varying float vS,vX,vRay; void main(){ float z=sqrt(max(1.-vX*vX,0.)); if(vRay>15.5){ gl_FragColor=vec4((vec3(.060,.060,.20)*uMoon*(.12+.88*sq(sat(.45-.7*vX+.25*z)))*(.75+.25*cos(vX*16.))*z+vec3(.5,.13,.16)*uHeart*.5*exp(-vS*9.)*z)*(1.-.6*vS),1.); return; } vec3 c=vRay<.5?mix(vec3(.42,.60,.30),vec3(.9,.95,.8),vS)*.55:mix(vec3(1.,.97,.84),vec3(.92,.97,1.),vS)*1.5; gl_FragColor=vec4(c*(.35+.65*z)*uStar,1.); }`

export const DUST_VERT = NOISE + /* glsl */`attribute vec4 what; uniform float uTime,uDust,uTall; uniform vec3 uEye; varying float vA;
void main(){ float l=fract(what.w+uTime*(.035+.03*what.z)),a=what.x*6.2831853+l*1.5+.4*sin(uTime*.3+what.w*20.),r=.5+2.6*what.y+l*3.2*what.z; vec3 p=vec3(sin(a)*r,3.2+l*7.5*(.5+what.y),cos(a)*r+l*l*4.); p+=.25*sin(vec3(uTime*.5)+what.xyz*30.);
  vec4 q=viewMatrix*vec4(p*${M.toFixed(1)},1.); gl_Position=projectionMatrix*q; float size=${M.toFixed(1)}*(.035+.05*what.y*what.y)*projectionMatrix[1][1]*.5*uTall/max(-q.z,.5); gl_PointSize=clamp(size*2.2,1.6,uTall*.02); vA=uDust*ss(0.,.12,l)*(1.-ss(.6,1.,l))*ss(6.,18.,-q.z)*(.5+.5*sin(uTime*1.3+what.w*50.)); }`
export const DUST_FRAG = NOISE + /* glsl */`varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.,g=exp(-r*r*4.)*(1.-ss(.7,1.,r)); gl_FragColor=vec4(vec3(1.,.66,.26)*g*vA*.9,0.); }`

export const HALO_VERT = /* glsl */`uniform vec3 uHaloAt; uniform float uHaloSize; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uHaloAt*${M.toFixed(1)},1.); q.xy+=position.xy*uHaloSize*${M.toFixed(1)}; gl_Position=projectionMatrix*q; }`
export const HALO_FRAG = NOISE + /* glsl */`uniform float uHalo; varying vec2 v; void main(){ float r=length(v); gl_FragColor=vec4(vec3(1.,.74,.42)*uHalo*(exp(-r*r*9.)*.5+exp(-r*3.5)*.25)*(1.-ss(.6,1.,r)),0.); }`

export const AIR_VERT = "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const AIR_FRAG = NOISE + /* glsl */`uniform float uBloom,uTime,uAspect,uSky; uniform vec2 uMid; varying vec2 v; void main(){ vec2 p=(v-uMid)*vec2(uAspect,1.); float r=dot(p,p),m=vn(p*3.+vec2(0.,-uTime*.02))*.6+vn(p*7.+uTime*.015)*.4;
  vec3 c=mix(vec3(.004,.005,.030),vec3(.010,.022,.105),ss(.05,.95,v.y)*(.7+.6*m)); c+=(vec3(.10,.055,.20)*exp(-r*5.)+vec3(.05,.03,.02)*exp(-r*22.))*uBloom*(.45+m);
  vec2 g=p*46.,i=floor(g),o=fract(g)-.5; float h=hash(i); o-=.6*(vec2(hash(i+7.),hash(i+19.))-.5); c+=vec3(.75,.85,1.)*step(.90,h)*exp(-dot(o,o)*(90.+260.*fract(h*77.)))*(.35+.25*sin(uTime*(.5+h)+h*90.))*uBloom; gl_FragColor=vec4(c,1.)*uSky; }`

// Somebody small in a hooded cloak that falls in folds to the ground, a lantern held out before them.
export const MAN_VERT = /* glsl */`uniform vec3 uManAt; uniform float uManSize,uBloom; varying vec2 v; void main(){ v=position.xy; vec4 q=viewMatrix*vec4(uManAt*${M.toFixed(1)},1.); q.xy+=vec2(position.x*.9,position.y+1.)*uManSize*.5*${M.toFixed(1)}; float b=mix(5.,2.,uBloom); q.xyz*=1.-b/max(length(q.xyz),b*1.6); /* a little nearer, and by as much smaller: its feet do not sink into the cloth */ gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = NOISE + HER + /* glsl */`uniform float uLamp,uBloom,uTime; uniform vec3 uManAt,uEye; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
float both(float a,float b,float k){float h=sat(.5+.5*(b-a)/k);return mix(b,a,h)-k*h*(1.-h);}
void main(){ vec2 p=vec2(v.x*.9,v.y); float sway=sin(uTime*1.7)*.012,down=sat((.60-p.y)/1.55),mid=.02*sin(p.y*2.6+.5)+sway*down,x=p.x-mid; // down: 0 at the neck, 1 at the hem
  float wide=.245*sqrt(sat(down*7.))-.035*ss(.1,.35,down)+.165*down*down,hem=-.955+.018*sin(x*19.+1.)+.05*x*x,cloak=max((abs(x)-wide)*.93,max(hem-p.y,p.y-.60));
  float hood=both(length((p-vec2(.005,.745))*vec2(1.,.86))-.128,seg(p,vec2(-.03,.80),vec2(-.155,.79),.075,.012),.05),body=both(cloak,hood,.07);
  vec2 hand=vec2(.505,.285+sway),lamp=hand-vec2(-.012,.190); float arm=both(seg(p,vec2(.15,.44),vec2(.315,.205),.085,.080),seg(p,vec2(.315,.205),hand-vec2(.05,.01),.088,.050),.03);
  float d=min(both(body,arm,.045),length(p-hand)-.030),e=max(fwidth(p.y),.006); vec2 l=p-lamp; // the lantern: a ring, a roof, a floor, two bars, and the flame between them
  float iron=min(min(abs(length(l-vec2(0.,.125))-.040)-.008,max(abs(l.y-.082)-.016,abs(l.x)-.058+.5*(l.y-.066))),min(max(abs(l.y+.075)-.012,abs(l.x)-.056),max(abs(abs(l.x)-.046)-.006,abs(l.y)-.08)));
  float solid=1.-ss(-e,e,min(d,iron)),far=dot(l,l),glow=exp(-far*260.)*3.+exp(-far*42.)*.75+exp(-far*6.)*.20; glow*=1.-ss(.10,.38,length(l));
  // it is dark, and round: the light lies on the side of the lantern, on each fold that looks that way, and on the face in the hood
  float fold=x/max(wide,.05),bend=cos(fold*8.5+p.y*1.6+.6)*ss(.12,.6,down)*.75; vec3 N=normalize(vec3(fold*.95+bend,.25*(1.-down),.75)),L=vec3(l*-1.,.22); float near=length(L),lit=sat(dot(N,L/near))*.34/(.10+near*near)*step(d,e);
  float face=1.-ss(-.02,.02,length((p-vec2(.072,.725))*vec2(1.,.72))-.052); vec3 c=vec3(.012,.008,.022)+vec3(1.,.42,.13)*uLamp*(lit*.13+.10*ss(-.05,0.,d)/(.25+near*near)*ss(-.1,.25,p.x))+vec3(.62,.27,.12)*face*uLamp*.55;
  c+=vec3(.30,.20,.30)*her(uManAt*${M.toFixed(1)}+vec3(0.,.9,0.),normalize(uEye-uManAt))*ss(-.10,0.,d)*.6; gl_FragColor=vec4(c*solid+vec3(1.,.62,.26)*glow*uLamp*mix(1.,.35,step(iron,0.)),solid); }`
