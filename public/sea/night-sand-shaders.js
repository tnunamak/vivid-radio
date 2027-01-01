// The looks of the sand garden and of the hand it lies in. As a place in the sea the whole hand is turned up towards her and made 1.9 times as large: site() takes a point of the garden to a point of the place, siteN() a direction. The garden itself is drawn as it was; only where it stands has changed.
import {HER} from "./night-her.js"
const SITE = /* glsl */`vec3 site(vec3 p){return vec3(p.x,.615*p.y-.788*p.z,.788*p.y+.615*p.z)*1.9;}`
const SITEN = /* glsl */`vec3 siteN(vec3 n){return site(n)/1.9;}`
const SS = /* glsl */`float sat(float x){return clamp(x,0.,1.);}float ss(float a,float b,float x){float k=sat((x-a)/(b-a));return k*k*(3.-2.*k);}
`
const H1 = SS + /* glsl */`float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
`
export const NOISE = /* glsl */`precision highp float;
float sat(float x){return clamp(x,0.,1.);}float ss(float a,float b,float x){float k=sat((x-a)/(b-a));return k*k*(3.-2.*k);}
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
`
export const HAND_VERT = SS + SITE + SITEN + /* glsl */`
attribute vec4 who;attribute vec2 line;uniform vec3 uBase[6],uDir[6],uSide[6],uUp[6],uJoint[6],uWide[6],uAngle[6];uniform float uSplay;
varying vec3 vB,vP,vN,vQ,vR;varying vec4 vL;
void bendBy(int i,inout vec3 p,inout vec3 n){vec3 D=uDir[i],A=uSide[i],U=uUp[i],q=p-uBase[i],J=uJoint[i],W=uWide[i],G=uAngle[i];float s=dot(q,D),a=dot(q,A),b=dot(q,U),ns=dot(n,D),na=dot(n,A),nb=dot(n,U);
for(int k=2;k>=0;k--){float w=W[k],x=s-J[k]+w;if(x>0.){float g=abs(G[k])<1e-3?1e-3:G[k],y=min(x,2.*w),t=g*y/(2.*w),R=2.*w/g,l=x-y,S=sin(t),C=cos(t);s=J[k]-w+R*S+l*C-b*S;b=R*(1.-C)+l*S+b*C;float m=ns*C-nb*S;nb=ns*S+nb*C;ns=m;}}
p=uBase[i]+D*s+A*a+U*b;n=D*ns+A*na+U*nb;}
void main(){vec3 p=position,n=normal,q=position,m=normal;bendBy(int(who.x+.5),p,n);if(who.z<.999)bendBy(int(who.y+.5),q,m);float w=ss(0.,1.,who.z);p=mix(q,p,w);n=mix(m,n,w);
p.x+=uSplay*ss(.08,.30,line.y)*(who.x<.5?-2.2:who.x<1.5?-1.55:who.x<2.5?1.55:who.x<3.5?2.2:who.x<4.5?-1.2:0.);
vB=position;vP=p;vN=n;vQ=site(p);vR=siteN(n);vL=vec4(line,who.w,who.x);gl_Position=projectionMatrix*viewMatrix*vec4(vQ,1.);}`
// the light: a lamp on a post, the moon from one side, the dawn from behind the fingers
const LIGHT = /* glsl */`
uniform vec3 uEye,uLampAt,uSun;uniform float uLamp,uMoon,uDawn,uTime,uHaze,uBloom,uOpen;
vec3 haze(vec3 c,vec3 p){float f=length(uEye-p);c=mix(c,vec3(.014,.020,.058),uHaze*ss(6.5,13.,f));return mix(c,vec3(.007,.008,.030),uBloom*uOpen*(1.-ss(-5.,-.5,p.y))*.985);}
`
export const HAND_FRAG = H1 + LIGHT + HER + /* glsl */`
varying vec3 vB,vP,vN,vQ,vR;varying vec4 vL;uniform vec4 uStone[3];uniform vec3 uRake,uKnot[12],uLampBind;uniform float uWave,uWaveGlow,uGateGlow;
float shade(vec3 p){float l=1.;for(int i=0;i<4;i++)for(int j=0;j<2;j++){vec3 a=uKnot[i*3+j],d=uKnot[i*3+j+1]-a,r=a-p;float B=dot(uSun,d),c=dot(uSun,r),e=dot(d,d),f=dot(d,r),k=sat((B*c-f)/max(e-B*B,.01));vec3 q=a+d*k-p;float t=dot(q,uSun);if(t>.6){float m=length(q-uSun*t);l*=mix(1.,ss(.38,.92+t*.03,m),ss(.6,2.,t));}} return l;}
void main(){
vec3 N=normalize(vN),V=normalize(uEye-vP);
vec2 c=vB.xz-vec2(-4.3,1.3);if(c.y>0.)c.y=2.2*(1.-exp(-c.y/2.2));float arc=length(c);
float heart=vB.z+3.239-.27*vB.x-.035*vB.x*vB.x,onFinger=vL.w>3.5?(vL.w>4.5?0.:ss(.40,.42,vL.y)):step(heart,0.);
float phi=mix(arc,vL.x,onFinger),edge=vL.w>3.5?1.:sat(abs(heart)*10.),rest=1.;
for(int i=0;i<3;i++){float d=length(vB.xz-uStone[i].xy)-uStone[i].z*.9,w=uStone[i].w;if(d<w&&vL.w<8.&&vB.y>-.5){phi=d;edge=min(edge,sat((w-d)/.06));}}
vec2 e=vB.xz-uStone[0].xy;float a=atan(e.y,e.x),r=length(e),ahead=fract((a-uRake.x)*.15915);rest=mix(1.-step(uRake.y,r)*step(r,uRake.z)*(1.-ss(.55,.75,ahead))*ss(.0,.006,ahead),1.,uBloom);
float x=phi*38.0805,wide=fwidth(phi)*6.0606,clear=(1.-ss(.28,.62,wide))*edge*rest;
vec3 px=dFdx(vP),py=dFdy(vP),r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);vec3 g=(dFdx(phi)*r1+dFdy(phi)*r2)*sign(det)/max(abs(det),1e-9);g/=max(length(g),1.);
float wave=sin(x+.6*sin(x));vec3 M=normalize(N-g*cos(x)*(.42+.13*uBloom)*clear);
float head=vB.z-.402-.42*vB.x+.03*vB.x*vB.x,life=arc-3.55;
float deep=0.;if(vL.w<4.5){float h=ss(-3.3,-2.6,vB.x)*(1.-ss(1.9,2.9,vB.x));deep=max(deep,h*exp(-head*head/.010));deep=max(deep,exp(-life*life/.012)*step(vB.x,.5)*(1.-ss(3.4,5.,vB.z))*ss(-3.9,-3.,vB.x));deep=max(deep,exp(-heart*heart/.012)*ss(-2.6,-1.6,vB.x));deep*=step(-.6,vB.y);float j=vL.y-.455,k=vL.y-.735;deep=max(deep,(exp(-j*j*12500.)+exp(-k*k*16667.))*onFinger*ss(-.1,.45,N.y));}
float ao=vL.z*(1.-.45*deep)*mix(1.,.80-.04*uBloom+(.20+.04*uBloom)*wave,clear);
vec3 bone=vec3(.86,.80,.72)*(.94+.12*h1(floor(vB.xz*90.)));
vec3 L=uLampAt-vP;float d=length(L);L/=max(d,.01);float lamp=sat(dot(M,L)*.85+.15)*uLamp*(1.-.28*uBloom)/(1.+d*d*(.8-.755*uBloom))*(1.-uBloom*(.74*exp(-d*d*.07)-.60*exp(-d*d*.8)));
float calm=1.-.66*ss(.8,4.8,vB.z)*(1.-uBloom);vec3 col=bone*(vec3(.34,.44,.86)*uMoon*calm*(sat(dot(M,vec3(.857,.379,-.349)))*1.25+.16*(.5+.5*M.y))*ao+vec3(1.,.60+.08*uBloom,.29+.13*uBloom)*lamp*ao);
vec3 G=vec3(0.,3.4,-6.25)-vP;col+=bone*(her(vQ,normalize(vR))+vec3(1.,.55,.25)*uGateGlow*exp(-dot(G,G)*.16)*sat(dot(M,normalize(G))+.25))*ao;
if(uDawn>.003){float s=shade(vP+N*.1)*herShade(vQ,vec3(0.,.91,-.29)),f=sat(dot(M,uSun)*.9+.1),n=1.-sat(dot(N,V)),rim=pow(max(n,0.),2.6)*sat(.35-dot(V,uSun)*1.1);col+=bone*uDawn*(vec3(1.,.50,.40)*f*s*1.08*ao+vec3(1.,.40,.33)*rim*1.25+vec3(.105,.088,.20)*ao*ao*(.5+.5*dot(M,vec3(.808,.303,.505))));}
float q=length(vB-uLampBind)-uWave;col+=bone*vec3(1.,.50,.26)*uWaveGlow*.60*(1.-ss(1.5,5.,vB.z))*exp(-q*q*.55)*(.35+.65*ss(-.2,.9,wave)*clear)*ao;
gl_FragColor=vec4(haze(col,vP),1.);}`
export const STONE_VERT = SS + SITE + SITEN + /* glsl */`varying vec3 vP,vN,vQ,vR; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); vQ=site(vP); vR=siteN(vN); gl_Position=projectionMatrix*viewMatrix*vec4(vQ,1.); }`
export const STONE_FRAG = NOISE + LIGHT + HER + /* glsl */`varying vec3 vP,vN,vQ,vR;
void main(){ vec3 N=normalize(vN),V=normalize(uEye-vP),L=uLampAt-vP; float d=length(L); L/=max(d,.01); float n=vn(vP.xy*5.)*.5+vn(vP.zy*13.)*.5; vec3 bone=vec3(.11,.12,.16)*(.6+.8*n); float rim=pow(max(1.-sat(dot(N,V)),0.),3.);
  vec3 c=bone*her(vQ,normalize(vR))+bone*(vec3(.3,.42,.9)*uMoon*(1.6*sat(dot(N,normalize(vec3(.86,.38,-.35))))+.2)+vec3(1.,.55,.2)*uLamp*1.3*sat(dot(N,L))/(1.+d*d*.8))+rim*(vec3(.3,.42,.9)*uMoon*.25+vec3(1.,.5,.42)*uDawn*.45)+uDawn*(vec3(.030,.034,.080)*(.35+.65*ss(-.2,1.,N.y))*(.7+.6*n)+vec3(.50,.20,.15)*.30*pow(sat(dot(N,uSun)*.8+.2),2.)); gl_FragColor=vec4(haze(c,vP),1.); }`
export const AIR_VERT = "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,.9999,1.); }"
export const AIR_FRAG = NOISE + /* glsl */`uniform float uDawn,uTime,uAspect,uOpen; uniform vec2 uGlow; varying vec2 v;
void main(){ vec2 p=(v-uGlow)*vec2(uAspect,1.); float r=length(p*vec2(1.,1.15)),m=vn(p*vec2(3.,7.)+vec2(uTime*.02,0.))*.6+vn(p*vec2(7.,16.)-vec2(uTime*.03,0.))*.4;
  vec3 night=mix(vec3(.015,.022,.062),vec3(.003,.004,.017),ss(.58,.98,v.y+.08*m)); float w=vn(p*vec2(3.5,9.)+vec2(uTime*.018,m*1.2)),b=ss(.38,.72,w*.65+m*.35),lit=ss(.38,.72,(w*.65+m*.35)-.10+.0*r); vec3 dawn=vec3(.007,.009,.034)+vec3(.022,.020,.070)*b*exp(-r*r*3.)+vec3(.46,.13,.10)*exp(-r*r*24.)*(.45+.75*(b-lit*.6))+vec3(1.,.46,.27)*.95*exp(-r*r*75.)+vec3(.20,.06,.07)*(b-lit)*exp(-r*r*5.);
  dawn*=.25+.75*ss(.25,.6,v.y); gl_FragColor=vec4(mix(night,dawn,uDawn),1.)*uOpen; }`
export const MAN_VERT = SITE + /* glsl */`uniform vec3 uManAt; uniform float uManSize; varying vec2 v; void main(){ v=position.xy*vec2(1.3,1.1); vec4 q=viewMatrix*vec4(site(uManAt),1.); q.xy+=vec2(position.x*1.3,position.y*1.1+1.)*uManSize*.95; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = NOISE + /* glsl */`uniform float uLamp,uBloom,uDawn,uStep,uFace,uMoon; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/dot(d,d));return length(p-a-d*h)-mix(r,R,h);}
void main(){ vec2 p=v*vec2(uFace,1.); float s=sin(uStep),b=.03*s; vec2 hand=vec2(.34+.09*s,-.02+.03*s);
  float d=seg(p,vec2(.10+b,.38),vec2(-.06,-.74),.12,.25); d=max(d,-.97-p.y); d=min(d,length(p-vec2(.17+b,.63))-.125); d=min(d,seg(p,vec2(.11+b,.40),vec2(.16+b,.58),.07,.06)); d=min(d,seg(p,vec2(.10+b,.36),hand,.065,.045)); d=min(d,seg(p,vec2(-.12+.06*s,-.7),vec2(-.15+.08*s,-.95),.06,.06)); d=min(d,seg(p,vec2(.04-.06*s,-.7),vec2(.08-.08*s,-.95),.06,.06));
  float k=seg(p,vec2(.02+b,.42),vec2(1.00+.10*s,-.90),.018,.018); k=min(k,seg(p,vec2(.90+.10*s,-.93),vec2(1.12+.10*s,-.86),.03,.03)); float e=max(fwidth(p.y),.01),body=1.-ss(-e,e,d),pole=(1.-ss(-e,e,k))*.9,a=max(body,pole);
  float side=ss(-.14,.0,d); vec3 c=vec3(.008,.010,.024)+vec3(.9,.42,.15)*uLamp*.13*(1.-ss(-.20,.02,p.x+p.y*.06))+vec3(.3,.42,.9)*uMoon*side*.05; c=mix(c,vec3(.40,.24,.12)*(.3+.4*uLamp),pole*(1.-body)); gl_FragColor=vec4(c*a,a); }`
// light that hangs round the lamp: a small paper box on a post, drawn on one card
export const LAMP_VERT = SITE + /* glsl */`uniform vec3 uLampAt; uniform float uHalo; varying vec2 v; void main(){ v=position.xy*1.6*uHalo; vec4 q=viewMatrix*vec4(site(uLampAt),1.); q.xy+=v*1.9; gl_Position=projectionMatrix*q; }`
export const LAMP_FRAG = NOISE + /* glsl */`uniform float uLamp,uPost,uHalo; varying vec2 v;
float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){ vec2 p=v; float e=max(fwidth(p.y),.004),paper=1.-ss(-e,e,box(p,vec2(.075,.10))),wood=1.-ss(-e,e,min(box(p-vec2(0.,-.1-uPost*.5),vec2(.016,uPost*.5)),min(box(p-vec2(0.,.118),vec2(.115,.016)),box(p-vec2(0.,-.108),vec2(.09,.012))))); float r=length(p);
  float R=r/uHalo; vec3 c=vec3(1.,.58,.24)*uLamp*(paper*2.4+(exp(-R*R*26.)*.30+exp(-R*5.)*.16)*(1.-ss(1.1,1.6,R))); float a=max(wood,paper); c=mix(c,vec3(.010,.008,.012),wood*(1.-paper)); gl_FragColor=vec4(c,a); }`
// Light between the fingers: soft strips from every gap along the way of the dawn. position: side, along, which
export const SHAFT_VERT = NOISE + SITE + /* glsl */`uniform vec3 uGap[10],uSun,uEye; uniform float uTime; varying vec3 v;
void main(){ int g=int(mod(position.z,3.)+1.5); float h=floor(position.z/3.+.01)*.5; vec3 a=mix(uGap[g*2],uGap[g*2+1],.22+.30*h),p=a+uSun*1.5-uSun*position.y*(7.5+2.*h),side=normalize(cross(uSun,normalize(uEye-p)));
  v=vec3(position.xy,position.z); gl_Position=projectionMatrix*viewMatrix*vec4(site(p+side*position.x*(.22+.55*position.y)),1.); }`
export const SHAFT_FRAG = NOISE + /* glsl */`uniform float uShaft,uTime,uOpen; varying vec3 v; void main(){ float x=1.-v.x*v.x; float a=uOpen*x*x*ss(0.,.2,v.y)*(1.-ss(.35,1.,v.y))*(.6+.6*vn(vec2(v.y*3.+uTime*.15,v.z*7.3+v.x*.8))); gl_FragColor=vec4(vec3(1.,.44,.32)*a*uShaft*.075,0.); }`
// Sand that runs out between the fingers and over the edge of the hand. what: where, when, how far beside, size
export const FALL_VERT = NOISE + SITE + /* glsl */`attribute vec4 what; uniform vec3 uGap[10]; uniform float uTime,uFall,uTall,uOpen; varying float vA;
void main(){ float w=floor(what.x*6.),l=fract(what.y+uTime*(.11+.03*what.w)),t=l*3.2,o=what.z-.5; vec3 p; int g=int(w+.5); if(w<4.5){ p=uGap[g*2]; if(w>.5&&w<3.5){p.y-=.1;p.z-=.9;p.x+=o*.35;}else p=w<1.?vec3(-3.25,-.1,-1.5+o*.9):vec3(3.35,-.1,-2.2+o*.8); }else p=vec3(3.75,-.1,.9+o*1.1);
  p.x+=o*.25*t; p.z-=.2*t; p.y-=.45*t+.85*t*t; vec4 q=viewMatrix*vec4(site(p),1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(.095*(.5+what.w)*projectionMatrix[1][1]*.5*uTall/max(-q.z,.5),1.3,6.); vA=uFall*uOpen*ss(0.,.06,l)*(1.-ss(.45,1.,l))*(.25+.6*what.w); }`
export const FALL_FRAG = NOISE + /* glsl */`varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.60,.42)*vA*.60*(1.-ss(.3,1.,r)),0.); }`
export const BIRD_VERT = NOISE + SITE + /* glsl */`attribute vec3 what; uniform float uTime,uFly; varying float vS;
void main(){ float sp=.10+.05*what.y,a=what.x*6.2831853+uTime*sp*1.6,R=5.2+3.2*what.y; vec3 c=vec3(sin(a)*R*.95,4.2+5.*what.z+.5*sin(uTime*.5+what.x*9.),-3.6+cos(a)*R*.75),f=vec3(cos(a),0.,-sin(a)),s=vec3(f.z,0.,-f.x);
  float flap=sin(uTime*(5.+2.*what.z)+what.x*40.)*(.55+.45*sin(uTime*.7+what.y*20.)),k=.36*uFly; vec3 p=c+(f*position.y*.75+(s*cos(flap*.8)+vec3(0.,1.,0.)*sin(flap*.8+.1))*position.x)*k; vS=.5+.5*flap*abs(position.x); gl_Position=projectionMatrix*viewMatrix*vec4(site(p),1.); }`
export const BIRD_FRAG = /* glsl */`uniform float uFly,uOpen; varying float vS; void main(){ gl_FragColor=vec4(mix(vec3(.34,.26,.34),vec3(.95,.74,.62),vS)*.75*uFly,1.)*uOpen; }`
// the mist the hand stands in: wide soft banks, some before the arm, some behind it
export const MIST_VERT = SITE + /* glsl */`uniform float uTime; varying vec3 v; void main(){ float i=position.z; v=vec3(position.xy,i); vec3 c=vec3(5.*sin(uTime*.035+i*2.4),-3.3-1.25*i,mod(i,2.)<.5?7.5:-1.); vec4 q=viewMatrix*vec4(site(c),1.); q.xy+=position.xy*vec2(20.9,4.37); gl_Position=projectionMatrix*q; }`
export const MIST_FRAG = NOISE + /* glsl */`uniform float uFly,uTime,uOpen; varying vec3 v; void main(){ float n=vn(vec2(v.x*3.+uTime*.04+v.z*9.,v.y*1.7+v.z*3.))*.6+vn(vec2(v.x*7.-uTime*.05,v.y*4.+v.z*7.))*.4,a=ss(.25,.85,n+.25-.9*v.y*v.y)*(1.-ss(.45,1.,abs(v.x)))*(1.-ss(.6,1.,abs(v.y)))*.62*uFly*uOpen; vec3 c=mix(vec3(.012,.013,.046),vec3(.085,.040,.085),ss(-.1,.8,v.y+n*.5-.1)); gl_FragColor=vec4(c*a,a); }`
