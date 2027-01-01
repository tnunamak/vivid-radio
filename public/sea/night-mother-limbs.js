// What hangs from the great one: four pale horseshoes under the crown (our companion wears the same), arms like falling lace, and threads from the rim.
import {HER} from "./night-her.js"
import {BELL, SUMS} from "./night-mother-shape.js"
export const ARMS = 8, THREADS = 48

export const ORGAN_VERT = SUMS + /* glsl */`uniform float uCrown,uTime,uAlive,uSleep; varying vec3 vP,vN; varying vec2 vT;
vec3 at(float x,float y,float i){ float th=.62+x*5.04,ph=y*6.2831853,turn=i*1.5707963+.7854;
  float taper=ss(0.,.10,x)*ss(1.,.90,x),thick=.034*(.35+.65*taper)*(1.+.28*sin(th*13.+i)*sin(ph*.5)),R=.118+.010*sin(th*9.+i*2.);
  vec3 c=vec3(.212-cos(th)*R,uCrown-.135-.020*sin(th*13.+i*1.7),sin(th)*R),o=vec3(-cos(th),0.,sin(th));
  vec3 p=c+(o*cos(ph)+vec3(0.,1.,0.)*sin(ph))*thick; p=mix(vec3(p.x*.50,uCrown-.055-.09*uSleep+(p.y-uCrown+.135)*.5,p.z*.50),p,uAlive); return vec3(p.x*cos(turn)-p.z*sin(turn),p.y,p.x*sin(turn)+p.z*cos(turn)); }
void main(){ vec3 p=at(position.x,position.y,position.z),a=at(position.x+.004,position.y,position.z)-p,b=at(position.x,position.y+.02,position.z)-p; vP=p; vN=normalize(cross(b,a)); vT=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
export const ORGAN_FRAG = SUMS + /* glsl */`uniform float uAlive,uHeartGlow,uGlow,uHeart; uniform vec3 uEye; varying vec3 vP,vN; varying vec2 vT;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP); if(dot(N,V)<0.)N=-N; float f=dot(N,V),ring=.5+.5*sin(vT.x*150.);
  float heart=uHeartGlow*exp(-sq((uHeart-.08)/.16));
  vec3 stone=(vec3(.085,.060,.10)*(.2+.8*f*f)*(.55+.45*ring)+vec3(.10,.10,.23)*pow(sat(1.-f),2.5))+vec3(.9,.42,.18)*(.05+heart*.75)*(.5+.5*f);
  vec3 live=(mix(vec3(1.,.50,.30),vec3(1.,.84,.62),f)*(.55+.45*ring*f)+vec3(.5,.25,.5)*sq(1.-f))*2.1*uGlow;
  gl_FragColor=vec4(mix(stone,live,uAlive),1.); }`

// An arm runs along a curve of four points; u goes across it. It is furled to nothing in the vault and pours down when she lifts.
export const ARM_VERT = SUMS + /* glsl */`uniform vec3 uA[${ARMS}],uB[${ARMS}],uC[${ARMS}],uD[${ARMS}]; uniform vec4 uArm[${ARMS}]; uniform float uTime,uPour,uRing,uRingGlow; uniform vec3 uEye;
varying vec3 vP; varying vec2 vU; varying float vFold,vLong,vSeed,vFar;
vec3 way(int i,float w){float m=1.-w;return uA[i]*m*m*m+uB[i]*3.*m*m*w+uC[i]*3.*m*w*w+uD[i]*w*w*w;}
vec3 flow(int i,float w,float sd){vec3 p=way(i,w);float k=ss(.05,.7,w);
  p+=vec3(sin(w*7.-uTime*.62+sd),.25*sin(w*9.-uTime*.5+sd*2.),cos(w*6.-uTime*.55+sd*1.7))*.13*k;
  p.xz*=1.+uRingGlow*.16*exp(-sq((w-uRing)/.10)); return p;}
void main(){ int i=int(position.z+.5); vec4 arm=uArm[i]; float w=position.x*uPour,u=position.y*2.-1.,sd=arm.y,L=arm.z;
  vec3 p=flow(i,w,sd),q=flow(i,w+.006,sd),T=normalize(q-p),E=normalize(uEye-p),S=normalize(cross(T,E)),F=cross(S,T);
  float turn=.75*sin(w*5.+sd*3.-uTime*.23),body=ss(0.,.16,w)*(.55+.45*sin(3.1416*min(1.,w*1.15+.1)))*ss(1.,.72,position.x);
  S=S*cos(turn)+F*sin(turn);F=cross(S,T);
  float ph=w*L*6.5+sd*5.+sin(w*L*3.+sd)*1.3-uTime*.5,ed=pow(abs(u),1.6),side=u>0.?0.:2.1;
  float fold=sin(ph+side+u*1.2),fine=sin(ph*2.3+side*2.+uTime*.3);
  float W=arm.x*body+.004;
  p+=S*u*W*(1.+.12*ed*fine)+F*W*ed*(.60*fold+.12*fine)+T*W*ed*.10*cos(ph+side);
  vP=p;vU=vec2(u,position.x);vFold=mix(.5,.5+.5*fold,ed);vLong=w*L/max(arm.x,.05);vSeed=sd;vFar=arm.w;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
export const ARM_FRAG = SUMS + HER + /* glsl */`uniform float uMetre;uniform sampler2D uBake; uniform float uGlow,uRing,uRingGlow,uPour,uTime,uSleep,uLamp; uniform vec3 uRunGlow; varying vec3 vP; varying vec2 vU; varying float vFold,vLong,vSeed,vFar;
void main(){ float e=abs(vU.x),w=vU.y*uPour; vec2 q=vec2(vU.x*.42+vSeed,vLong*.16); vec4 t=texture2D(uBake,vec2(q.x,.72+.22*sin(q.y*2.)));
  vec4 m=texture2D(uBake,vec2(q.x*1.7+.3,.5+.3*cos(q.y*1.3+1.)));
  float lace=max(ss(.1,.9,t.g),.8*m.g),hem=ss(.74,1.,e),spine=exp(-sq(vU.x/.16)),hole=ss(.35,.62,m.b+.25*e);
  vec3 hue=mix(vec3(1.,.50,.26),vec3(.90,.22,.50),ss(0.,.28,w));hue=mix(hue,vec3(.34,.26,.95),ss(.30,.95,w+.15*e));
  float flow=pow(sat(.5+.5*sin(w*26.-uTime*2.1+vSeed*9.)),6.),ring=uRingGlow*exp(-sq((w-uRing)/.07));
  vec3 c=hue*(.07+.30*vFold*vFold+.62*lace*(.35+.65*vFold)+.20*spine+.30*spine*flow)+mix(vec3(1.,.72,.62),vec3(.62,.70,1.),w)*hem*(.07+.36*vFold*vFold);
  c*=1.+1.3*ring+.5*uRunGlow.y; c+=vec3(1.,.66,.36)*.5*exp(-w*14.);
  c+=her(vP*uMetre,normalize(uHerAt.xyz-vP*uMetre))*(.10+.5*lace*vFold+.25*hem);
  float a=(.20+.42*vFold*(1.-.6*hole)+.45*lace+.5*hem+.35*spine),out1=ss(1.,.80,vU.y)*ss(.02,.30,uPour);
  a=sat(a)*out1;c*=out1*uGlow*mix(1.,.30,vFar);c=mix(c,c*vec3(.5,.7,1.25),vFar);
  c=mix(c,vec3(.007,.008,.034)*(.5+vFold+lace)+vec3(1.,.46,.17)*uLamp*.10*exp(-w*1.3)+vec3(.030,.034,.105)*hem,uSleep);
  gl_FragColor=vec4(c*sat(a+.25),a*.85); }`

// In the vault the threads hang from the ribs like chains with a lamp at the end; when she lives they hang from the rim.
export const THREAD_VERT = BELL + /* glsl */`uniform vec3 uEye; uniform float uPixel,uPour,uCrown; varying float vV,vU,vSeed,vWide;
vec3 hang(float v,float i,float h,float g){ float a=(floor(i/3.)+(mod(i,3.)*.27-.27)*uPour)*.39269908,ring1=mod(i,3.),near=.30+.235*ring1; vec3 root=bell(mix(near,.985,uPour),a);
  float free=1.-gate(a)*min(uLift*4.,1.),L=mix(.13+.20*ring1,1.7+2.9*g*g,uPour)*free; /* none hangs in the raised gate */ vec3 o=vec3(cos(a),0.,sin(a));
  vec3 p=root-vec3(0.,L*v,0.); float k=v*v*uPour*free; p+=o*(.25*sin(v*2.2)*uPour*free*(.4+g)); p+=vec3(sin(v*6.-uTime*.8+h*20.),0.,cos(v*5.-uTime*.7+g*20.))*(.003+.12*k); return p; }
void main(){ float v=1.-pow(sat(1.-position.x),mix(2.6,1.,uPour)),i=position.z,h=hash(vec2(i,3.)),g=hash(vec2(i,8.)); vec3 p=hang(v,i,h,g),T=normalize(hang(v+.02,i,h,g)-p),E=uEye-p; float d=length(E); vec3 S=normalize(cross(T,E));
  float ball=clamp((v-.93)/.07,0.,1.)*2.-1.,lamp=ss(.12,.0,uPour)*sqrt(max(0.,1.-ball*ball))*.0042,w=mix(.0016,.0065*(1.-.7*v)*ss(0.,.14,v) /* out of the rim they grow from nothing: a full width would begin there as a cut rod */,uPour)+lamp,least=uPixel*d*.62; vWide=min(1.,w/least)*mix(1.,ss(.25,1.3,d),uPour); w=max(w,least);
  p+=S*(position.y*2.-1.)*w; vV=v;vU=position.y*2.-1.;vSeed=h; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`
export const THREAD_FRAG = SUMS + /* glsl */`uniform float uPour,uGlow,uHeartGlow,uTime,uSleep,uLamp; uniform vec3 uRunGlow,uRun; varying float vV,vU,vSeed,vWide;
void main(){ float lamp=ss(.93,.95,vV)*(1.-vU*vU)*ss(.12,.0,uPour); vec3 still=vec3(.085,.075,.15)+vec3(3.2,1.5,.5)*lamp*(.55+.9*uHeartGlow+.15*sin(uTime*.7+vSeed*40.));
  float run=exp(-sq((fract(uTime*.16+vSeed*7.)*1.4-.2-vV)/.05)); vec3 live=mix(vec3(1.,.50,.42),vec3(.35,.45,1.),vV)*(.30+.9*run)*uGlow+vec3(1.,.46,.17)*uLamp*uSleep*.9*sq(1.-vV); /* asleep they hang in the light under her rim */ float a=vWide*(1.-.6*vU*vU)*mix(1.,ss(1.,.7,vV),uPour);
  gl_FragColor=vec4(mix(still,live,uPour)*a,a*.8); }`
