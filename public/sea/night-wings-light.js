// The light on the white bird: the blue hour before the sun on snow, and after the release rose light that comes through the feathers.
import {NOISE} from "./night-wings-shape.js"
const AIR = /* glsl */`
uniform vec3 uEye,uSun; uniform float uLit,uPulse;
const vec3 WHITE=vec3(.50,.55,.62),SHADE=vec3(.050,.085,.20),MIST=vec3(.20,.27,.43),ROSE=vec3(.95,.36,.34);
// snow in the blue hour
vec3 snow(vec3 N,vec3 P,float high){ float side=dot(N,normalize(vec3(-.62,.55,.18))); float k=ss(-.15,.95,side); vec3 c=mix(SHADE,WHITE,k*k*.35+k*.5);
  float d=length(P-uEye); c=mix(c,MIST,.92*(1.-exp(-sq(max(d-5.,0.)/15.)))); c=mix(c,MIST*1.1,.55*exp(-sq(max(P.y+.2,0.)/1.3))*ss(6.5,16.,d)); c*=mix(vec3(.19,.24,.37),vec3(1.),ss(.22,.74,high)); return c; }
// a feather or the back in the morning: blue from behind us, and the sun stands before the bird, so that every edge that turns to it burns
vec3 bird(vec3 N,vec3 P,float high){ vec3 V=normalize(uEye-P); float sky=.5+.5*N.y,left=sat(.25+.75*dot(N,normalize(vec3(-.55,.45,.6)))); vec3 c=mix(vec3(.055,.095,.24),vec3(.44,.50,.62),.20*sky+.80*left*left);
  float rim=.62*sq(1.-max(abs(dot(N,V)),.12)),to=sat(.35+dot(N,normalize(uSun-P))); c+=uLit*(vec3(1.1,.52,.34)*rim*(.25+.9*to)+ROSE*.09*to); return c; }
`
export const BACK_FRAG = NOISE + AIR + /* glsl */`
uniform float uOpen; varying vec3 vP,vN; varying vec2 vG; varying float vO,vHigh;
void main(){ vec3 N=normalize(vN); vec3 a=snow(N,vP,vHigh),b=bird(N,vP,vHigh);
  // down on the back
  b*=.93+.12*vn(vec2(vG.x*34.,vG.y*26.));
  b*=mix(.35,1.,ss(.30,.56,vHigh));
  float beak=ss(.935,.95,vG.y); b=mix(b,vec3(.10,.035,.05),beak); a=mix(a,b,ss(.3,.6,vO)); // while it is drawn in, the far land and its near edge thin out into the air
  float ax=abs(vG.x),out_=max(ss(.13,.36,ax),1.-ss(.05,.13,vG.y)),k=1.-out_*ss(.01,.22,vO)*(1.-ss(1.05,1.45,uOpen)); if(k<.01)discard; gl_FragColor=vec4(mix(a,b,vO)*k,k); }`

export const FEATHER_FRAG = NOISE + AIR + /* glsl */`
varying vec3 vP,vN,vD; varying vec2 vUV; varying vec4 vWho; varying float vO,vHigh;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); float u=vUV.x,v=vUV.y,own=vWho.w,au=abs(u);
  vec3 a=snow(N,vP,vHigh); float drift=ss(.25,1.,v+.25*au*au); a*=mix(vec3(.86,.89,.96),vec3(1.05),drift);
  float back=dot(N,V); vec3 n=back<0.?-N:N; vec3 b=bird(n,vP,vHigh);
  float shaft=exp(-sq(u/.05))*(1.-ss(.8,1.,v)),barbs=.5+.5*sin((v*60.+au*22.)+own*20.); float soft_=ss(5.5,5.9,vWho.y); b*=mix(.74,.80,soft_)+mix(.30,.25,soft_)*ss(.05,.9,v+.2*au*au*soft_); b*=.94+.08*barbs*(1.-ss(.2,1.2,fwidth(v*60.+au*22.)));
  float flight=1.-ss(.3,.7,vWho.y),thin=mix(.25,1.,flight)*ss(.25,.9,v)*(.55+.45*au),near=exp(-sq(length(vP.xy-uSun.xy)/7.5));
  float tail=ss(4.5,4.9,vWho.y)*(1.-ss(5.1,5.5,vWho.y)); b=mix(b,mix(vec3(.20,.26,.46),vec3(.50,.56,.74),ss(.1,1.,v)*(.55+.45*au)),tail); thin=mix(thin,.55*ss(.35,1.,v),tail);
  b+=ROSE*uLit*thin*(.12+.50*near)*(1.-.5*shaft); b+=vec3(.10,.10,.12)*shaft*flight; b*=mix(.40,1.,ss(.28,.56,vHigh));
  gl_FragColor=vec4(mix(a,b,vO),1.); }`

export const PRINT_FRAG = NOISE + /* glsl */`varying vec2 vUV; varying float vA,vO; varying vec3 vP; void main(){ float d=length(vUV),k=(1.-ss(.45,1.,d))*vA*mix(.55,.13,vO); gl_FragColor=vec4(vec3(.035,.06,.16)*k,k); }`

export const MAN_FRAG = NOISE + /* glsl */`
uniform float uStep,uLit,uGoing; varying vec2 vUV; varying float vO;
float seg(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,d=b-a; return length(q-d*sat(dot(q,d)/dot(d,d)))-r; }
void main(){ vec2 p=vUV; float w=fwidth(p.y)*.9+.004,s=sin(uStep)*uGoing; p.y-=.03*abs(cos(uStep))*uGoing;
  float legs=min(seg(p,vec2(-.07,.5),vec2(-.10,.05+.10*max(s,0.)),.060),seg(p,vec2(.07,.5),vec2(.10,.05+.10*max(-s,0.)),.060));
  float y=(p.y-.40)/.95,half_=mix(.36,.13,pow(sat(y),.75))+.03*s*(1.-sat(y)); float coat=max(abs(p.x-.03*s*(1.-sat(y)))-half_,max(.40-p.y,p.y-1.38));
  float arm=min(seg(p,vec2(-.14,1.22),vec2(-.34,.78+.06*s),.065),seg(p,vec2(.14,1.22),vec2(.34,.78-.06*s),.065)); coat=min(coat,arm);
  float head=length(p-vec2(0.,1.58))-.17,hat=max(length((p-vec2(0.,1.62))/vec2(1.,1.1))-.20,1.62-p.y);
  float aL=1.-ss(-w,w,legs),aC=1.-ss(-w,w,coat),aH=1.-ss(-w,w,head),aT=1.-ss(-w,w,hat);
  vec3 c=vec3(.012,.015,.04)*aL; float a=aL; vec3 red=mix(vec3(.62,.022,.020),vec3(.22,.006,.02),ss(-.15,.30,p.x)); c=mix(c,red,aC); a=max(a,aC); c=mix(c,vec3(.03,.02,.035),aH); a=max(a,aH); c=mix(c,vec3(.50,.02,.02),aT); a=max(a,aT); gl_FragColor=vec4(c*a,a); }`

export const SNOW_FRAG = NOISE + /* glsl */`varying float vA,vWarm; void main(){ float k=vA*(1.-ss(.2,1.,length(gl_PointCoord-.5)*2.)); gl_FragColor=vec4(mix(vec3(.46,.54,.70),vec3(.95,.66,.58),vWarm)*k,k*.9); }`
export const FLOCK_FRAG = /* glsl */`varying float vA; void main(){ gl_FragColor=vec4(vec3(.055,.045,.14)*vA,vA); }`

export const SKY_VERT = /* glsl */`varying vec2 vS; void main(){ vS=position.xy; gl_Position=vec4(position.xy,.9999,1.); }`
export const SKY_FRAG = NOISE + AIR + /* glsl */`
uniform vec3 uRay,uRight,uUp; uniform float uFlown,uTime; uniform vec2 uGlowAt; uniform float uAspect; varying vec2 vS;
void main(){ float high=vS.y*.5+.5; vec3 a=mix(MIST*1.02,vec3(.10,.155,.31),ss(.62,1.05,high))*mix(vec3(.19,.24,.37),vec3(1.),ss(.22,.74,high));
  if(uLit<.002){ gl_FragColor=vec4(a,1.); return; }
  vec3 d=normalize(uRay+uRight*vS.x+uUp*vS.y),c=vec3(.03,.05,.15);
  float down=max(-d.y,.02); vec2 q=d.xz/down; q.y-=uFlown; float far=exp(-sq(.22/down)); float n=vn(q*1.1)*.55+vn(q*2.3+7.)*.3+vn(q*4.9+3.)*.15; n=mix(.5,n,far); float crest=ss(.50,.72,n);
  vec2 q2=q+vec2(.05,-.34); float n2=vn(q2*1.1)*.55+vn(q2*2.3+7.)*.3+vn(q2*4.9+3.)*.15,sunny=sat(.5+2.6*(n-mix(.5,n2,far)))*ss(.30,.62,n); c=mix(vec3(.018,.036,.11),vec3(.055,.095,.24),ss(.3,.7,n))+mix(vec3(.10,.13,.26),vec3(.46,.24,.30),exp(-sq(length(vS-uGlowAt)/.95)))*sunny*far*.62; vec2 g=(vS-uGlowAt)*vec2(uAspect,1.); float r=length(g*vec2(.62,1.)),disc=length(g); c+=ROSE*(.30*exp(-sq(r/.20))+.24*exp(-r/(.24+.05*uPulse)))*(.55+.8*n)*(.92+.20*uPulse)+ROSE*crest*far*.16*exp(-sq(r/.55))+vec3(.55,.33,.19)*exp(-sq(disc/.17))+vec3(.72,.55,.38)*(1.-ss(.085,.105,disc));
  c*=mix(.5,1.,ss(.1,.6,high)); gl_FragColor=vec4(mix(a,c,uLit),1.); }`
