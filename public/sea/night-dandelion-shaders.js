// The drawing of the dandelion world: everything here is fine lines, soft edges and light from behind, made from short rules, no pictures.
// Two words are used all through: "soft" is how far an edge is out of focus, in the same measure as the thing itself; "air" is the colour of the morning in a direction.
// It is thought in its own measure; S of a metre is one of these. What goes to the lens is scaled, what is shaded keeps its own measure, and her light is turned into it.
import {HER} from "./night-her.js"
export const S = .28
const COMMON = `
precision highp float;
uniform float uT,uRise,uLow,uGone,uGust,uLean,uFocus,uSeed,uGlow,uLens,uOwn,uOpen; const float S=.28; uniform vec3 uSun,uCam; uniform vec2 uDrift;
float h1(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
vec3 air(vec3 d){
 float c=max(dot(d,uSun),0.),e=d.y;
 vec3 k=mix(mix(vec3(.345,.208,.050),vec3(.285,.190,.072),uRise),mix(vec3(.040,.088,.066),vec3(.058,.135,.140),uRise),smoothstep(-.02,mix(.56,.48,uRise),e));
 k+=mix(vec3(.50,.305,.075),vec3(.44,.31,.13),uRise)*pow(max(c,0.),12.)*.38*uGlow+vec3(.95,.66,.32)*pow(max(c,0.),150.)*.16*uGlow;
 return mix(k,vec3(.013,.027,.009),(1.-smoothstep(-.235*uLens,.015*uLens,e))*(1.-.25*uRise));
}
float haze(float d){float x=d*.0031;return 1.-exp(-x*x);}
float ahead(vec3 d){return pow(max(dot(d,uSun),0.),9.);}
`
export const QUAD_VERT = `varying vec2 v; void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}`

// The morning itself: sky, sun, and far below us rivers of mist between dark woods of grass. The land has no edge: it goes over into light.
export const SKY_FRAG = COMMON + `
varying vec2 v; uniform vec3 uR,uU,uF; uniform vec2 uTan;
void main(){
 vec3 d=normalize(uF+uR*v.x*uTan.x+uU*v.y*uTan.y); float c=max(dot(d,uSun),0.);
 vec3 k=air(d);
 // thin high veils, lit from below
 float veil=noise(vec2(d.x*2.+uT*.010+d.y*3.,d.y*8.)+uSeed);
 k+=vec3(.15,.110,.060)*(.55+.6*uRise)*smoothstep(.30,1.,veil)*smoothstep(.04,.30,d.y)*(.25+.5*pow(max(c,0.),10.));
 if(d.y<.03&&uRise>.01){
  float y=max(-d.y,.0015),t=(uCam.y+6.)/y; vec2 p=(uCam.xz+d.xz*t+uDrift)*.0052;
  float far=1.-exp(-t*t*.00000052);
  float n=veil,s=n;
  float river=(1.-smoothstep(.02,.16,abs(n-.5)));
  float bank=(1.-smoothstep(.0,.34,abs(n-.5)));
  vec3 land=mix(vec3(.010,.024,.011),vec3(.030,.056,.022),s*.8);
  vec3 mist=mix(vec3(.17,.145,.085),vec3(.66,.49,.26),pow(max(c,0.),6.));
  vec3 g=land+mist*(river*.72+bank*.07);
  g=mix(g,air(vec3(d.x,.01,d.z)),far);
  k=mix(k,g,uRise*(1.-smoothstep(-.02,.0,d.y))*(1.-.35*(1.-smoothstep(-.34,-.12,d.y))));
 }
 // the sun: a soft hot disc with a wide breath of light
 float a=acos(min(dot(d,uSun),1.)); vec3 right=normalize(vec3(-uSun.z,0.,uSun.x)); vec2 q=vec2(dot(d,right),dot(d,cross(uSun,right))*-1.);
 float th=atan(q.y,q.x),ray=.5+.5*sin(th*9.+uT*.05+sin(th*4.-uT*.07)*1.6);
 k+=vec3(5.2,4.1,2.3)*(1.-smoothstep(.006,.034,a))*uGlow+vec3(1.,.70,.33)*(exp(-a*mix(30.,19.,uRise))*(.62+.85*uRise)+exp(-a*9.)*.15*ray)*uGlow;
 gl_FragColor=vec4(k*uOpen,uOpen);
}`

// Grass: each blade is a ribbon that always shows us its broad side. aKind: 0 number, 1 ear of corn or blade, 2 how dark (1 = close to us, a mere shape), 3 dew
export const sway = `vec3 bladeAt(vec3 b,vec4 f,float n,float s){float w=(sin(uT*.62+b.x*.06+n*6.)*.020+sin(uT*1.27+b.z*.05+n*17.)*.008)*(1.+uLow)-uGust*(.20+.05*sin(uT*3.1+b.x*.11+n*9.));
 return b+vec3((f.z+w*f.x)*s*s,f.x*(s-.30*f.w*s*s*s)-abs(w)*f.x*.25*s*s,0.);}`
export const BLADE_VERT = COMMON + sway + `
attribute vec3 aBase; attribute vec4 aForm,aKind; varying vec4 vK; varying vec3 vP; varying float vS,vX,vW,vSoft,vH;
void main(){
 float s=position.y,e=.01; vec3 p=bladeAt(aBase,aForm,aKind.x,s),q=bladeAt(aBase,aForm,aKind.x,s+e);
 vec3 look=p-uCam; float d=length(look); vec3 side=normalize(cross(normalize(q-p),look/d));
 float w=aForm.y*pow(max(1.-s,0.),.72)*(.55+.45*smoothstep(0.,.35,s));
 if(aKind.y>.5) w=aForm.y*mix(.10,1.,smoothstep(.66,.74,s)*pow(max(1.-smoothstep(.72,1.02,s),0.),.55));
 vSoft=d*.0011+.34*max(0.,1.-d/uFocus)*step(.5,aKind.z); vW=w; vX=position.x*(w+vSoft*1.6); vS=s; vH=aForm.x; vK=aKind;
 p+=side*vX; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p*S,1.);
}`
export const BLADE_FRAG = COMMON + HER + `
varying vec4 vK; varying vec3 vP; varying float vS,vX,vW,vSoft,vH; uniform float uFade;
void main(){
 vec3 look=vP-uCam; float d=length(look); look/=d; float f=ahead(look),w=vW,x=abs(vX);
 if(vK.y>.5&&vS>.68){float u=vS*vH*1.9; w*=.62+.38*abs(sin(u+(vX>0.?1.57:0.)));}
 float a=(1.-smoothstep(w-vSoft,w+vSoft,x)); if(a<.004) discard;
 float e=x/max(w,.001);
 vec3 body=mix(vec3(.020,.030,.007),vec3(.17,.165,.022),f*(.35+.65*smoothstep(.1,.9,vS)));
 body*=.78+.22*sin(vX/max(vW,.01)*9.+vK.x*6.)*smoothstep(.0,.3,vS); body*=1.-.45*exp(-e*e*60.);
 vec3 edge=vec3(1.15,.74,.25)*smoothstep(.55,1.,e)*(.10+.95*f);
 vec3 c=body+edge*smoothstep(.05,.6,vS);
 // dew: round drops that hold the sun
 float cell=vS*vH*.27,id=floor(cell),r=h1(id+vK.x*71.); float side=r>.5?1.:-1.;
 vec2 q=vec2((fract(cell)-.5)/.27,vX-side*w*.72); float R=.13+.16*r; float drop=(1.-smoothstep(R*.35,R,length(q)))*step(.42,h1(id*3.+vK.x*13.))*vK.w;
 c+=vec3(2.6,2.1,1.2)*drop*(.12+f)*(.75+.25*sin(uT*1.3+id));
 vec3 near=vec3(.0105,.0125,.0045)+vec3(.26,.15,.04)*smoothstep(.5,1.,e)*(.05+.5*f)+vec3(.030,.030,.007)*f*vS;
 c=mix(c,near,vK.z);
 vec3 far=air(normalize(vec3(look.x,max(look.y,-.02),look.z)));
 c=mix(c,far*vec3(.60,.66,.50),smoothstep(110.,210.,d)*(1.-vK.z)*uOwn); c=mix(c,far,haze(d)*.86*(1.-vK.z)*uOwn);
 c+=her(vP,normalize(vec3(vX,0.,1.)))*.35;
 a*=mix(smoothstep(-1.,mix(mix(15.,26.,smoothstep(60.,260.,d)),3.,vK.z),vP.y),smoothstep(-2.,1.,vP.y),1.-uOwn); // the feet stand in mist; from outside they stand on the ground
 a*=uFade*mix(1.,(1.-smoothstep(50.,58.,abs(vP.x)))*(1.-smoothstep(158.,168.,vP.z))*smoothstep(-58.,-48.,vP.z),1.-uOwn); // nothing is cut by the box: it fades inside it
 a*=mix(smoothstep(5.,13.,d),smoothstep(0.,26.,d),1.-vK.z)*(1.-smoothstep(.55,.95,uRise));
 gl_FragColor=vec4(c*a,a);
}`

// The living stem and the small cushion on which the seeds stand
export const stemAt = `vec3 stemAt(float s){return vec3(uFoot.x+(uHead.x-uFoot.x)*s*s+2.6*sin(s*3.14159)*(1.-.35*s),uFoot.y+(uHead.y-uFoot.y)*s,uFoot.z+(uHead.z-uFoot.z)*s*s);}`
export const STEM_VERT = COMMON + `uniform vec3 uHead,uFoot;` + stemAt + `
varying float vS,vX,vW; varying vec3 vP;
void main(){float s=position.y; vec3 p=stemAt(s),q=stemAt(s+.01),look=normalize(p-uCam),side=normalize(cross(normalize(q-p),look));
 vW=mix(.80,.40,s); vX=position.x*(vW+.55); vS=s; p+=side*vX; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p*S,1.);}`
export const STEM_FRAG = COMMON + HER + `
varying float vS,vX,vW; varying vec3 vP;
void main(){vec3 look=vP-uCam; float d=length(look); look/=d; float px=d*.00115,f=ahead(look),x=abs(vX),e=min(x/vW,1.);
 float body=(1.-smoothstep(vW-px,vW+px,x)),y=vS*62.;
 float hair=0.; for(int i=0;i<2;i++){float u=y*(2.6+float(i)*1.3)+(x-vW)*(1.2-2.2*float(i))+(vX>0.?.5:0.),g=h1(floor(u)+float(i)*37.+(vX>0.?9.:0.)); float w=.10; hair+=(w/sqrt(w*w+px*px*6.))*exp(-pow(abs((fract(u)-.5)/sqrt(w*w+px*px*6.)),2.))*(1.-smoothstep(.05,.12+.42*g,x-vW));}
 hair*=1.-body;
 vec3 c=mix(vec3(.16,.045,.018),vec3(.085,.105,.018),smoothstep(.05,.55,vS)); c*=.45+.9*(1.-e*e); c+=vec3(.25,.19,.035)*f*(1.-e)*smoothstep(.2,1.,vS);
 c+=vec3(1.5,.98,.36)*smoothstep(.45,1.,e)*(.15+.85*f)*smoothstep(0.,.5,vS);
 float a=max(body,hair*.5); c=mix(vec3(1.5,1.1,.55)*(.25+f),c,body/max(a,.001)*step(.001,body));
 c+=her(vP,normalize(vec3(sign(vX),0.,.6)))*.3;
 c=mix(c,air(vec3(look.x,max(look.y,0.),look.z)),haze(d)*uOwn); c=mix(air(look),c,mix(smoothstep(0.,26.,vP.y)*.92+.08*uRise,1.,1.-uOwn));
 a*=mix(smoothstep(-1.,18.,vP.y),smoothstep(-2.,2.,vP.y),1.-uOwn); gl_FragColor=vec4(c*a,a);}`
export const CARD_VERT = COMMON + `
uniform vec3 uAt,uRight,uUp; uniform vec2 uSize,uMid; varying vec2 q; varying vec3 vP;
void main(){q=uMid+position.xy*uSize; vP=uAt+uRight*q.x+uUp*q.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.);}`
export const HEAD_FRAG = COMMON + HER + `
varying vec2 q; varying vec3 vP;
void main(){vec3 look=vP-uCam; float d=length(look),px=d*.0011; look/=d; float f=ahead(look);
 // the light inside the clock: a glow about the sun and a bright skin
 float r=length(q)/11.2; float skin=exp(-pow(abs((r-.93)/.075),2.)),full=(1.-smoothstep(.86,1.02,r));
 vec3 glow=(vec3(.62,.44,.22)*full*(.05+1.25*exp(-r*r*10.))+vec3(1.,.80,.48)*skin*.30)*(1.-uGone)*uGlow*(.85+.3*uLow)*(1.+(1.-uOwn)*.9); float veil=min(1.,full*mix(.80,.25,exp(-r*r*14.))*(1.-uGone)*(1.+(1.-uOwn)*.6));
 // the cushion, with its pits, and the small leaves folded back under it
 vec2 p=q+vec2(0.,.15); float dome=length(p*vec2(1.,1.15))-1.42; float a=(1.-smoothstep(-px,px,dome));
 vec2 g=p*3.4; g.x+=mod(floor(g.y),2.)*.5; float pit=(1.-smoothstep(.18,.34,length(fract(g)-.5)));
 vec3 c=mix(vec3(.10,.055,.022),vec3(.030,.014,.006),pit)+vec3(1.3,.86,.34)*smoothstep(-.34,.0,dome)*(.2+f);
 for(int i=0;i<6;i++){float s=(float(i)-2.5)/2.5; vec2 o=vec2(s*1.05,-.95),e2=vec2(s*2.0,-2.5+.55*abs(s)),b=e2-o,m=p-o; float h=clamp(dot(m,b)/dot(b,b),0.,1.),l=length(m-b*h)-.26*(1.-h*.85); float k=(1.-smoothstep(-px,px,l)); c=mix(c,vec3(.050,.062,.012)+vec3(.9,.62,.2)*smoothstep(-.12,0.,l)*(.1+f),k*(1.-a)); a=max(a,k);}
 c+=her(vP,vec3(0.,0.,1.))*.25; c=mix(c,air(look),haze(d)*uOwn); gl_FragColor=vec4(c*a+glow*(1.-a),a+veil*(1.-a));}`
// Other clocks, far off in the haze: a breath of a globe on a hair of a stem
export const FAR_VERT = COMMON + `
attribute vec4 aAt; varying vec2 q; varying vec3 vP; varying float vR;
void main(){float R=aAt.w; q=position.xy*vec2(2.6,1.)*1.; vec3 right=vec3(1.,0.,0.); float y=mix(0.,aAt.y+R*2.4,position.y*.5+.5); vP=vec3(aAt.x+position.x*R*2.4,y,aAt.z); q=vec2(position.x*2.4,(y-aAt.y)/R); vR=R; gl_Position=projectionMatrix*viewMatrix*vec4(vP*S,1.);}`
export const FAR_FRAG = COMMON + `
varying vec2 q; varying vec3 vP; varying float vR;
void main(){vec3 look=vP-uCam; float d=length(look); look/=d; float open=1.+uGone*1.2,r=length(q+vec2(uGone*.5,-.3*uGone))/open,soft=.06+.3*uGone; float f=ahead(look);
 float th=atan(q.y,q.x),spoke=.8+.2*sin(th*46.)*sin(r*40.+th*9.);
 float ball=(1.-smoothstep(1.-soft,1.+soft,r))*(.30+.70*pow(max(min(r,1.),0.),5.))*spoke*(1.-uGone*.95);
 float st=(1.-smoothstep(.03,.085,abs(q.x-.10*sin(q.y*.6))))*step(q.y,-.0)*.8+(1.-smoothstep(.10,.17,length(q)))*.8;
 vec3 far=air(vec3(look.x,max(look.y,0.),look.z)); vec3 c=mix(vec3(1.05,.86,.55)*(.55+.7*f),far,haze(d)*.72),s=mix(vec3(.10,.085,.02),far,.35+.6*haze(d));
 float gone=1.-smoothstep(.3,.8,uRise),a=ball*.62*gone; float sa=st*(1.-a)*smoothstep(0.,18.,vP.y)*gone; gl_FragColor=vec4(c*a+s*sa,a+sa);}`

// One seed: a parasol of fine rays, its stalk, the seed, and (once it flies) a basket with somebody in it and a lantern
export const SEED_VERT = COMMON + `
attribute float aPart; attribute vec4 iA,iB,iC; varying float vPart,vSoft,vD,vBasket,vId,vL,vLit,vFade; varying vec2 q; varying vec3 vP,vN;
void main(){
 vec3 ax=iB.xyz,p; float R=iA.w,L=iB.w; vec3 look=normalize(iA.xyz-uCam);
 if(aPart<.5){
  float up_=1./max(.02,1.+ax.y); vec3 a=normalize(vec3(1.-ax.x*ax.x*up_,-ax.x,-ax.x*ax.z*up_)),b=cross(ax,a); float cs=cos(iC.x),sn=sin(iC.x); vec2 o=vec2(position.x*cs-position.y*sn,position.x*sn+position.y*cs);
  float r=length(position.xy),flutter=sin(atan(position.y,position.x)*3.+uT*2.3+iC.w*9.)*.035*iC.y;
  p=iA.xyz+(a*o.x+b*o.y)*R+ax*R*(.34*r*r+flutter*r*r); q=position.xy; vN=normalize(ax-(a*o.x+b*o.y)*.55);
 }else{
  vec3 side=normalize(cross(ax,look)); vN=look;
  if(aPart<1.5){q=vec2(position.x*.36,position.y); p=iA.xyz+side*q.x-ax*L*q.y;}
  else{float w=.16*sin(uT*1.1+iC.w*19.)*iC.y; vec2 o=vec2(position.x*2.1,-position.y*3.9+.25); q=o; o=vec2(o.x*cos(w)-o.y*sin(w),o.x*sin(w)+o.y*cos(w)); p=iA.xyz-ax*L+(side*o.x+ax*o.y)*iC.y*1.02;}
 }
 float facing=dot(ax,-look); vLit=mix(.15,.64,smoothstep(-.9,.15,facing))*(1.+2.3*(1.-smoothstep(.0,.55,abs(facing)))); vPart=aPart; vFade=iC.z; vD=length(p-uCam); vL=L; vBasket=iC.y; vId=iC.w; vSoft=.30*max(0.,1.-vD/uFocus)+.04*max(0.,min(vD/uFocus-1.,2.)); vSoft/=aPart<.5?R:1.; vP=p;
 gl_Position=projectionMatrix*viewMatrix*vec4(p*S,1.); if(aPart>1.5&&iC.y<.01) gl_Position=vec4(2.,2.,2.,1.);
}`
const PEOPLE = `
float cap(vec2 p,vec2 a,vec2 b,float r,float s){vec2 m=p-a,n=b-a;float h=clamp(dot(m,n)/max(dot(n,n),1e-4),0.,1.);return length(m-n*h)-mix(r,s,h);}
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float hat(vec2 p,float kind){ // stands on the crown of a head at 0
 float brim=length(p*vec2(1.,4.2))-.50,d=min(brim*.5,box(p-vec2(0.,.16),vec2(.17,.14),.06));
 if(kind>.33) d=min(length(p*vec2(1.,5.))-.42,cap(p,vec2(0.,.02),vec2(-.16,.60),.24,.03)); // a pointed one
 if(kind>.66) d=min(cap(p,vec2(-.14,0.),vec2(-.22,.52),.07,.10),cap(p,vec2(.12,0.),vec2(.26,.50),.07,.10)); // or long ears
 return d;}
uniform vec3 uR,uU;
vec3 lit(vec3 c,float d,float f,float px,vec3 look,vec2 n){vec2 s=vec2(dot(uSun-look,uR),dot(uSun-look,uU)); float k=dot(n,s)/max(length(n)*length(s),1e-5); return c*(1.+.5*k)+vec3(1.9,1.25,.52)*smoothstep(-.11-px*.5,0.,d)*smoothstep(-.1,.9,k)*(.12+.8*f);}
`
export const SEED_FRAG = COMMON + HER + PEOPLE + `
varying float vPart,vSoft,vD,vBasket,vId,vL,vLit,vFade; varying vec2 q; varying vec3 vP,vN;
float rays(vec2 p,float N,float salt,float soft,out float len){
 float r=length(p),t=atan(p.y,p.x),step_=6.28318/N,k=floor(t/step_+.5),g=h1(mod(k+N,N)+salt*31.),a=(k+(g-.5)*.62)*step_;
 vec2 e=vec2(-sin(a),cos(a)); float v=dot(p,e),px=length(vec2(dot(dFdx(p),e),dot(dFdy(p),e)))*.62; float s2=px*px+soft*soft,w=mix(.0125,.0052,r);
 float W=sqrt(w*w+s2),line=w/W*exp(-v*v/(W*W)),space=r*step_; float mean=min(w*1.77/max(space,.004),.9);
 line=mix(line,mean,smoothstep(.22,.62,W/max(space,.001)));
 // the barbs of a ray, fine as breath, seen only close by
 if(px<.010){float u=dot(p,vec2(cos(a),sin(a))),b=abs(fract((u-abs(v)*1.5)*30.+g)-.5)/30.,bw=.0022,bs=sqrt(bw*bw+s2); line+=bw/bs*exp(-b*b/(bs*bs))*(1.-smoothstep(.012,.060,abs(v)))*smoothstep(.16,.4,u)*.55*(1.-smoothstep(.004,.010,px+soft*.3));}
 len=.84+.16*h1(g*77.+salt); return line*(1.-smoothstep(len-.10-soft,len+.01+soft,r));
}
void main(){
 float id=floor(vId*210.)*.0137+.003; // one whole number for one seed: a varying wavers in its last digits, and a hash would make crumbs of that
 vec3 look=normalize(vP-uCam); float f=ahead(look),tight=pow(max(dot(look,uSun),0.),700.),px=vD*.0011; vec3 c; float a;
 vec3 silver=mix(vec3(.84,.79,.64),vec3(.86,.80,.66),vBasket);
 if(vPart<.5){
  float r=length(q); if(r>1.02) discard; float l1,l2; float n=rays(q,34.,id,vSoft,l1)+.8*rays(q,21.,id+.37,vSoft,l2);
  float graze=1.-abs(dot(look,normalize(vN)));
  a=min(n,1.)*mix(.72,.92,vBasket); float film=(.012+.02*vBasket)*(1.-smoothstep(.55,1.,r))+(.03+.04*vBasket)*exp(-pow(abs((r-.86)/.09),2.)); a=a+film*(1.-a);
  a+=(1.-a)*(1.-smoothstep(.02,.085+vSoft,r))*.9;
  c=silver*(.40+.55*f+.8*tight*uGlow+.9*graze*f)+vec3(.30,.19,.07)*(1.-f)*.3;
  c+=vec3(.9,.70,.40)*smoothstep(.6,1.,r)*(.08+.40*f); c*=mix(1.,vLit,1.-vBasket);
 }else if(vPart<1.5){
  float s=q.y*vL,x=abs(q.x),W=sqrt(.032*.032+px*px*.5+vSoft*vSoft*.12); float line=.032/W*exp(-x*x/(W*W))*.95;
  float u=(s-(vL-1.35))/1.35,sw=.155*pow(max(sin(clamp(u,0.,1.)*3.14159),0.),.75)*(1.1-.35*u); float sp=.0; if(u>0.&&u<.42) sp=.05*abs(sin(u*60.));
  float ds=x-sw-sp,seed=u>0.&&u<1.?(1.-smoothstep(-px-vSoft*.4,px+vSoft*.4,ds)):0.;
  c=mix(silver*(.50+.9*f),vec3(.060,.030,.012)+vec3(1.3,.8,.3)*smoothstep(-.07,0.,ds)*(.06+.6*f),seed); a=max(line,seed);
 }else{
  float e=px+vSoft*.55; vec2 p=q; a=0.; c=vec3(0.);
  float w=.022,W=sqrt(w*w+e*e*.5);
  for(int i=0;i<3;i++){float d=cap(p,vec2(0.,.05),vec2((float(i)-1.)*.82,-2.05),0.,0.); float k=w/W*exp(-d*d/(W*W)); c=mix(c,vec3(.80,.62,.34)*(.3+f),k); a=max(a,k);}
  // somebody: a coat, a head, a hat, a hand on the thread, a scarf in the wind
  float bob=.04*sin(uT*1.7+id*30.),turn=h1(id*91.)>.5?1.:-1.; vec2 m=vec2(p.x*turn,p.y-bob);
  float who=cap(m,vec2(0.,-2.3),vec2(.02,-1.62),.40,.25); who=min(who,length(m-vec2(.05,-1.22))-.25); who=min(who,hat(m-vec2(.04,-1.05),h1(id*53.)));
  who=min(who,cap(m,vec2(.20,-1.66),vec2(.44,-1.18),.09,.07));
  float k=(1.-smoothstep(-e,e,who)); c=mix(c,lit(vec3(.040,.020,.012),who,f,e,look,p-vec2(0.,clamp(p.y-.1,-2.3,-1.2))),k); a=max(a,k);
  float sc=cap(m+vec2(0.,.05*sin(m.x*7.+uT*4.)*(1.-smoothstep(-.6,0.,m.x))),vec2(.12,-1.50),vec2(-.88,-1.38),.085,.05); k=(1.-smoothstep(-e,e,sc)); c=mix(c,mix(vec3(.55,.13,.035),vec3(.62,.46,.20),step(.5,h1(id*17.)))*(.45+.8*f),k); a=max(a,k);
  // the basket, woven
  float y=p.y+2.55,half_=.80-.30*(1.-smoothstep(-.62,.45,y)); float b=max(abs(p.x)-half_,abs(y+.06)-.50); b=max(b,length(vec2(p.x,(y-.5)*.92))-1.12);
  k=(1.-smoothstep(-e,e,b)); float weave=sin(p.x*17.+(mod(floor(y*9.),2.)*3.14159))*.5+.5,row=abs(fract(y*9.)-.5)*2.; float fine=(1.-smoothstep(.03,.10,e));
  vec3 wick=mix(vec3(.085,.043,.014),mix(vec3(.030,.014,.005),vec3(.19,.10,.030),weave*(1.-row*row*.8)),fine); wick+=vec3(.55,.24,.05)*exp(-length(p-vec2(1.02,-2.55))*2.6);
  c=mix(c,lit(wick,b,f*.8,e,look,vec2(p.x,y*1.5)),k); a=max(a,k);
  float rim=cap(p,vec2(-.84,-2.06),vec2(.84,-2.06),.07,.07); k=(1.-smoothstep(-e,e,rim)); c=mix(c,vec3(.24,.13,.04)+vec3(.9,.55,.2)*smoothstep(-.03,.07,p.y+2.06)*(.15+.6*f),k); a=max(a,k);
  // its lantern
  vec2 l=p-vec2(1.02+.03*sin(uT*2.+id*9.),-2.52); float pole=cap(p,vec2(.80,-2.05),vec2(1.02,-2.2),.025,.025); k=(1.-smoothstep(-e,e,pole)); c=mix(c,vec3(.05,.025,.01),k); a=max(a,k);
  float lamp=length(l*vec2(1.,.82))-.17; k=(1.-smoothstep(-e,e,lamp)); c=mix(c,vec3(3.4,1.75,.48),k); a=max(a,k);
  a*=smoothstep(0.,.35,vBasket)*vFade; c*=a; c+=her(vP,vec3(0.,0.,1.))*a*.3; float halo=exp(-dot(l,l)*5.5)*.55*vBasket; c+=vec3(1.,.48,.11)*halo*(1.-k)*vFade; c=mix(c,air(look)*a,haze(vD)*uOwn); gl_FragColor=vec4(c,a); return;
 }
 c+=her(vP,normalize(vN))*.35;
 c=mix(c,air(look)*1.05+vec3(.35,.24,.10)*f,haze(vD)*uOwn); a*=(1.-.35*haze(vD)*uOwn)*vFade;
 gl_FragColor=vec4(c*a,a);
}`

// The one who waits (sits), flies (hangs by one hand) and arrives (stands). uJ: head, shoulder, hip, knee, foot, knee, foot, hand, other hand, bag
export const WHO_FRAG = COMMON + HER + PEOPLE + `
uniform vec2 uJ[10]; varying vec2 q; varying vec3 vP;
void main(){vec3 look=vP-uCam; float d=length(look),e=d*.0011; look/=d; float f=ahead(look); vec3 c=vec3(0.); float a=0.,k; vec2 b0=uJ[1]-uJ[2],mid=q-uJ[2]-b0*clamp(dot(q-uJ[2],b0)/dot(b0,b0),0.,1.);
 float bag=box(q-uJ[9],vec2(.27,.19),.07); bag=min(bag,abs(length((q-uJ[9]-vec2(0.,.26))*vec2(1.,1.2))-.14)-.03); k=(1.-smoothstep(-e,e,bag)); c=mix(c,lit(vec3(.13,.050,.018),bag,f,e,look,q-uJ[9]),k); a=max(a,k);
 float legs=min(min(cap(q,uJ[2],uJ[3],.17,.13),cap(q,uJ[3],uJ[4],.13,.10)),min(cap(q,uJ[2],uJ[5],.17,.13),cap(q,uJ[5],uJ[6],.13,.10)));
 legs=min(legs,min(cap(q,uJ[4],uJ[4]+vec2(.20,-.02),.11,.08),cap(q,uJ[6],uJ[6]+vec2(.20,-.02),.11,.08))); k=(1.-smoothstep(-e,e,legs)); c=mix(c,lit(vec3(.022,.015,.010),legs,f,e,look,mid),k); a=max(a,k);
 float sc=cap(q+vec2(0.,.06*sin(q.x*6.+uT*4.)),uJ[1]+vec2(0.,.16),uJ[1]+vec2(-.75-.5*uGust,.10+.18*uGust),.10,.05); k=(1.-smoothstep(-e,e,sc)); c=mix(c,vec3(.80,.16,.035)*(.5+.8*f),k); a=max(a,k);
 float body=cap(q,uJ[1],uJ[2]-vec2(0.,.06),.24,.38); body=min(body,min(cap(q,uJ[1],uJ[7],.11,.08),cap(q,uJ[1],uJ[8],.11,.08))); body=min(body,length(q-uJ[0])-.29);
 k=(1.-smoothstep(-e,e,body)); c=mix(c,lit(vec3(.045,.024,.013),body,f,e,look,mid),k); a=max(a,k);
 float h=hat((q-uJ[0]-vec2(0.,.20))*.86,0.); k=(1.-smoothstep(-e,e,h)); c=mix(c,lit(vec3(.10,.055,.018),h,f,e,look,mid),k); a=max(a,k);
 c+=her(vP,vec3(0.,0.,1.))*.3; c=mix(c,air(look),haze(d)*.6*uOwn); gl_FragColor=vec4(c*a,a);}`
export const BEETLE_FRAG = COMMON + PEOPLE + `uniform float uFly;
varying vec2 q; varying vec3 vP;
void main(){vec3 look=vP-uCam; float d=length(look),e=d*.0011; look/=d; float f=ahead(look),a=0.,k; vec3 c=vec3(0.);
 float beat=sin(uT*46.); vec2 w=q-vec2(-.10,.35); float wing=length(vec2(dot(w,vec2(.80,.6))-.55,dot(w,vec2(-.6,.80))*(2.6+.5*beat)))-.72; k=(1.-smoothstep(-e-.05,e+.05,wing))*.34; c=mix(c,vec3(.95,.75,.42)*(.4+f),k); a=max(a,k);
 float body=max(length(q*vec2(1.,1.35)+vec2(0.,.12))-.62,-(q.y+.34)); k=(1.-smoothstep(-e,e,body)); vec3 red=mix(vec3(.26,.022,.008),vec3(.75,.12,.022),smoothstep(-.3,.1,body)*f+.3*smoothstep(0.,.4,q.y));
 float s=min(min(length(q-vec2(-.25,.05)),length(q-vec2(.12,.14))),length(q-vec2(-.02,-.17)))-.095; red=mix(red,vec3(.014,.008,.005),(1.-smoothstep(-e,e,s))); c=mix(c,red,k); a=max(a,k);
 float head=length(q-vec2(.60,-.14))-.19; head=min(head,min(cap(q,vec2(.68,-.02),vec2(.92,.20),.02,.03),cap(q,vec2(.72,-.06),vec2(1.0,.08),.02,.03))); head=min(head,min(cap(q,vec2(-.2,-.34),vec2(-.34,-.60),.035,.02),cap(q,vec2(.2,-.34),vec2(.16,-.60),.035,.02))); k=(1.-smoothstep(-e,e,head)); c=mix(c,vec3(.018,.010,.006)+vec3(.9,.5,.2)*smoothstep(-.06,0.,head)*f*.6,k); a=max(a,k)*(1.-smoothstep(0.,.5,uFly));
 c=mix(c,air(look),haze(d)); gl_FragColor=vec4(c*a,a);}`

// Dust of pollen in the quiet; on the release hundreds of seeds too far off to be more than sparks
export const SPARK_VERT = COMMON + `
attribute vec4 aSlot; attribute float aMote; uniform vec3 uR,uU,uF,uHead; uniform float uFly,uScale; uniform vec2 uSpread; varying float vA,vKind; varying vec3 vP;
void main(){
 float n=aSlot.w; vec3 p; float size;
 if(aMote>.5){float d=14.+70.*aSlot.z; vec2 s=fract(vec2(aSlot.x+uT*(.006+.010*n)*(n>.5?1.:-1.),aSlot.y+uT*.007+.02*sin(uT*.4+n*40.)))*2.2-1.1; p=uCam+uF*d+uR*s.x*d*uSpread.x+uU*s.y*d*uSpread.y; size=.10+.10*n; vA=(.35+.4*sin(uT*.9+n*50.))*(1.-smoothstep(.8,1.1,abs(s.x)))*(1.-smoothstep(.8,1.1,abs(s.y)))*(1.-uRise*.6);}
 else{float d=230.+430.*aSlot.z,t=uFly-.6-n*2.6,k=smoothstep(0.,4.5,t); vec2 s=vec2(aSlot.x*2.-1.,aSlot.y)*vec2(1.25,1.); s+=vec2(-.012,.010)*t*(1.5-aSlot.z)+.02*vec2(sin(uT*.5+n*60.),cos(uT*.4+n*45.)); vec3 w=uCam+uF*d+uR*s.x*d*uSpread.x+uU*(s.y*1.15-.22)*d*uSpread.y;
  p=mix(uHead+(w-uHead)*.03,w,k); size=.9+1.1*n; vA=smoothstep(0.,1.2,t)*(.55+.45*sin(uT*1.1+n*70.));}
 vKind=aMote; vP=p; vec4 m=viewMatrix*vec4(p*S,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(size*uScale/max(-m.z,1.),1.6,14.);
}`
export const SPARK_FRAG = COMMON + `
varying float vA,vKind; varying vec3 vP;
void main(){vec2 p=gl_PointCoord*2.-1.; float f=ahead(normalize(vP-uCam)),r=dot(p,p); float a=exp(-r*3.2)*(1.-r)*max(vA,0.); if(a<.004) discard; gl_FragColor=vec4(vec3(1.5,1.08,.52)*(.20+.95*f)*a,a*.25);}`
