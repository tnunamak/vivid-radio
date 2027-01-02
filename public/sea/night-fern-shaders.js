// How the fern forest looks: one air for everything, light from behind, copper down on the coils, leaf that lets the light through.
import {N, POWER} from "./night-fern-grove.js"
const AIR = `
uniform float uT,uOpen,uLight,uLow,uPx;uniform vec3 uSun,uLamp;uniform float uLampOn;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
// the air in a direction: bottle green, a soft light behind the mist, violet in the depth
vec3 air(vec3 d){
 float r=length(d-uSun),core=exp(-r*r*mix(34.,30.,uOpen)),halo=exp(-r*mix(4.2,3.1,uOpen));
 vec3 deep=mix(vec3(.0060,.0085,.0135),vec3(.007,.026,.021),smoothstep(-.5,.1,d.y));
 deep=mix(deep,mix(vec3(.019,.013,.044),vec3(.016,.050,.022),smoothstep(-.45,.25,d.y)),uOpen);
 vec3 c=deep+core*mix(vec3(.37,.50,.28),vec3(.70,.60,.24),uOpen)*uLight+halo*mix(vec3(.050,.115,.072),vec3(.045,.150,.062),uOpen)*uLight;
 return c*mix(vec3(.40,.36,.62),vec3(1.),smoothstep(-.42,-.02,d.y));}
vec3 lampOn(vec3 p,float r){vec3 q=p-uLamp;return vec3(1.,.50,.15)*uLampOn/(1.+dot(q,q)/(r*r));}
`, FROND = `
uniform highp sampler2D tCurl;attribute float iRow;
#define V(i) texelFetch(tCurl,ivec2(int(i),int(iRow)),0)
struct Frond{vec3 at,R,B;float L,m,seed,twist;};
Frond frond(){vec4 a=V(${N}),b=V(${N + 1});float y=a.w;vec3 R=vec3(cos(y),0.,-sin(y));return Frond(a.xyz,R*sign(b.y),vec3(sin(y),0.,cos(y)),b.x,b.y,b.z,b.w);}
vec4 spot(float v){float i=clamp(v,0.,1.)*${N - 1}.,k=min(floor(i),${N - 2}.);return mix(V(k),V(k+1.),i-k);}
float thick(float s,float g){return mix(.0042+.0190*pow(max(1.-s,0.),.9),.0022+.0085*pow(max(1.-s,0.),1.1),g);}
`
export const SKY = [`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+cameraPosition,1.);}`, `${AIR}varying vec3 vD;
void main(){vec3 d=normalize(vD);vec2 q=vec2(atan(d.x,-d.z)*3.,d.y*7.);float n=vn(q+vec2(uT*.03,0.))*.65+vn(q*2.3+vec2(-uT*.04,uT*.02))*.35;
 gl_FragColor=vec4(air(d)*(.80+.42*n),1.);}`]
// The soft sun through the roof
export const SHAFT = [SKY[0], `${AIR}uniform float uShaft;varying vec3 vD;
void main(){vec3 d=normalize(vD),q=d-uSun;float r=length(q),a=atan(q.x,-q.y);float n=vn(vec2(a*5.+uT*.035,3.))*vn(vec2(a*11.-uT*.05,9.));n=smoothstep(.16,.62,n);
 float k=n*exp(-r*1.9)*smoothstep(.03,.30,r)*(1.-smoothstep(-.08,.10,q.y))*uShaft;gl_FragColor=vec4(vec3(.62,.60,.20)*k,0.);}`]
// Stalk and coil: a band that always faces us, rounded by light, with down standing out at its edge
export const STEM = [`${AIR}${FROND}varying vec3 vP,vW,vF;varying vec4 vS;varying float vPix,vG;
void main(){Frond f=frond();float v=position.x/${N - 1}.,s=1.-pow(max(1.-v,0.),${POWER});vec4 q=V(position.x);
 vec3 c=f.at+f.R*q.x+vec3(0.,q.y,0.),T=normalize(f.R*cos(q.z)+vec3(0.,sin(q.z),0.)),F=normalize(cameraPosition-c),W=cross(T,F);W/=max(length(W),.25);
 float r=thick(s,q.w)*f.L;if(position.x<.5)c-=T*420.;vP=c+W*r*position.y;vW=W;vF=F;vS=vec4(s*f.L,position.y,s,r);vG=q.w;vPix=r*uPx/max(1.,distance(cameraPosition,c));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `${AIR}uniform float uHaze;varying vec3 vP,vW,vF;varying vec4 vS;varying float vPix,vG;
void main(){float x=vS.y,ax=abs(x),inside=clamp((1.-ax)*vPix+.5,0.,1.);vec3 to=vP-cameraPosition;float far=length(to);vec3 d=to/far,A=air(d);
 // down: single hairs while there is room for them, else their mean
 float q=vS.x*7.+(ax-1.)*3.,id=floor(q),hr=h1(id+(x>0.?57.:3.)),spike=1.-abs(fract(q)-.5)*2.,hair=smoothstep(0.,.5,(.10+.34*hr)*(1.-.6*vG)-max(ax-1.,0.)-(1.-spike)*.16);
 hair=mix(hair,clamp(1.-(ax-1.)/.26,0.,1.)*.55*(1.-.6*vG),smoothstep(.35,1.2,fwidth(q)));
 float alpha=max(inside,hair*.8);if(alpha<.004)discard;
 float xx=clamp(x,-1.,1.);vec3 n=normalize(vW*xx+vF*sqrt(max(0.,1.-xx*xx)));vec3 L=normalize(uSun*420.+cameraPosition-vP);
 float fine=.72+.28*sin(vS.x*9.+h1(floor(x*9.))*6.)*(1.-smoothstep(.6,1.6,fwidth(vS.x*9.)));
 float rim=smoothstep(-.35,.95,dot(n,L)+.55*pow(max(ax>1.?1.:ax,0.),3.)),edge=pow(max(min(ax,1.),0.),5.);
 vec3 copper=vec3(.62,.27,.10),green=mix(vec3(.10,.17,.06),vec3(.30,.42,.08),uOpen);
 vec3 body=mix(copper,green,clamp(vG*1.3,0.,.8+.17*uOpen));
 vec3 c=body*(.030+.045*uOpen+.22*A*uOpen)*fine*(.6+.6*n.y)+body*A*(rim*1.0*fine+edge*2.4)+step(1.,ax)*copper*A*1.1;
 c+=mix(body,vec3(.34,.40,.09),.55)*lampOn(vP,3.6)*.8*(.30+.70*max(0.,dot(n,normalize(uLamp-vP+vF*1.5))));
 c=mix(c,A,max(1.-exp(-max(0.,far-25.)*uHaze),.9*(1.-smoothstep(-.46,-.16,d.y))));gl_FragColor=vec4(c*alpha,alpha);}`]
// A side leaf: rolled by the same rule, a little later than its stalk; its leaflets lie flat last of all
export const LEAF = [`${AIR}${FROND}attribute vec4 iP;varying vec3 vP;varying vec4 vS;varying vec3 vK;
const float C=.20,E=.07;
void main(){Frond f=frond();vec4 q=spot(iP.x);float s=1.-pow(max(1.-iP.x,0.),${POWER}),g=clamp(q.w*1.15-.10*iP.z,0.,1.),side=iP.y;
 vec3 T=normalize(f.R*cos(q.z)+vec3(0.,sin(q.z),0.)),Nn=vec3(0.,0.,0.)-f.R*sin(q.z)+vec3(0.,cos(q.z),0.);
 float r=thick(s,q.w)*f.L,len=f.L*.185*mix(1.,abs(f.m),smoothstep(0.,.8,g))*smoothstep(.27,.46,s)*pow(max(1.-s,0.),.72)*(1.+.12*(iP.z-.5));
 float open=smoothstep(0.,1.,g),full=mix(.62,1.,open);len*=full;
 // along the side leaf: flat as far as its own border, then a spiral about its eye
 float t=1.-pow(max(1.-position.x,0.),1.7),m=clamp(g*1.12,0.,1.)*.96+.02;vec2 p,w;
 if(t<m){p=vec2(t,0.);w=vec2(0.,1.);}else{float U0=1.-m+E,z=(1.-t+E)/U0,a=-log(z)/C;vec2 e=vec2(cos(a),sin(a)),k=vec2(1.,1./C)/(1.+1./(C*C));vec2 b=vec2(1.,0.)-z*e;p=vec2(m,0.)+U0*vec2(k.x*b.x-k.y*b.y,k.x*b.y+k.y*b.x);w=vec2(-e.y,e.x);}
 float lay=smoothstep(.02,.40,m-t+.25*smoothstep(.9,1.,g)),taper=pow(max(1.-t,0.),.55)*smoothstep(-.10,.16,t);
 float wide=mix(len*.040*(1.25-t),len*.110*taper,lay);p=p*len+w*wide*position.y;
 // rolled it lies on the inner side of the coil, open it reaches out to both sides of the stalk
 float tw=f.twist+.25*s;vec3 out_=side*(f.B*cos(tw)+Nn*sin(tw)),Do=normalize(out_*.90+T*.44),Wo=normalize(T-Do*dot(T,Do)),Dc=normalize(Nn+T*.25+f.B*.10*side),Wc=normalize(T-Dc*dot(T,Dc));
 float turn=smoothstep(.0,.75,g);vec3 D=normalize(mix(Dc,Do,turn)),W=normalize(mix(Wc,Wo,turn));
 float sw=sin(uT*(.7+.5*iP.z)+iP.z*40.+s*5.)*(.012+.02*uLow);
 vec3 P=f.at+f.R*q.x+vec3(0.,q.y,0.)+D*r*mix(.72,.95,turn)+D*p.x+W*p.y;P.y-=open*p.x*p.x/max(len,.01)*(.20+sw*3.);P+=Wo*p.x*sw*open;
 vP=P;vS=vec4(t,position.y,lay,f.seed+iP.z);vK=vec3(open,side,wide*uPx/max(1.,distance(cameraPosition,P)));gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);if(len<.02)gl_Position=vec4(2.,2.,2.,1.);}`, `${AIR}uniform float uHaze;varying vec3 vP;varying vec4 vS;varying vec3 vK;
void main(){float t=vS.x,w=vS.y,aw=abs(w),lay=vS.z;vec3 to=vP-cameraPosition;float far=length(to);vec3 d=to/far,A=air(d);
 float a=t*24.+aw*1.05,f=abs(fract(a)-.5),h=.47*sqrt(max(0.,1.-aw*aw*aw)),fw=max(fwidth(a),.001),cut=clamp((h-f)/fw+.5,0.,1.);
 cut=mix(cut,min(1.,1.9*h),smoothstep(.40,1.0,fw));float edge=clamp((1.-aw)*max(vK.z,.5)+.3,0.,1.),rib=1.-smoothstep(.045,.10,aw);
 float alpha=mix(edge,max(cut,rib),smoothstep(.25,.8,lay))*min(1.,edge+.2);if(alpha<.004)discard;
 float sharp=1.-smoothstep(.15,.5,fw),mid=(1.-smoothstep(.02,.07,f))*sharp,vein=smoothstep(.30,.5,abs(fract(aw*6.+f*3.5)-.5))*sharp,rimL=smoothstep(h-.13,h,f)*sharp;
 float spotty=.22+1.35*smoothstep(.38,.74,vn(vP.xz*.11+vP.y*.07+vec2(uT*.06,vS.w*7.)));
 vec3 leaf=mix(vec3(.040,.215,.060),vec3(.29,.49,.075),fract(vS.w*3.7)*.6+.4*t);
 float S=uOpen*uLight;float near=smoothstep(28.,85.,far);vec3 through=A*mix(.62,1.25,near)+vec3(.30,.26,.08)*S*spotty*mix(.60,1.,near)*smoothstep(-.45,.35,d.y);
 vec3 o=leaf*through*(1.-.42*mid-.25*vein)*(1.+.55*rimL)+leaf*.012;o=mix(o,leaf*.45*through,rib*.8);
 vec3 copper=vec3(.50,.25,.09),cl=mix(copper,vec3(.20,.30,.08),.45)*(A*(.25+1.5*aw*aw*aw)+.020);
 vec3 L=lampOn(vP,5.5);o+=leaf*L*1.3*(1.-.5*mid);cl+=vec3(.42,.42,.10)*L*(.4+.6*aw);
 vec3 c=mix(cl,o,smoothstep(.15,.7,lay));c=mix(c,A,max(1.-exp(-max(0.,far-25.)*uHaze),.75*(1.-smoothstep(-.50,-.20,d.y))));alpha*=mix(1.,.86,lay);gl_FragColor=vec4(c*alpha,alpha);}`]
// Somebody tiny with a lamp on a stick, drawn flat: they are never more than a few steps high
export const BODY = [`uniform vec3 uWho;uniform float uTall;varying vec2 vU;void main(){vU=position.xy;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 p=uWho+(R*position.x+vec3(0.,position.y,0.))*uTall;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `${AIR}uniform float uTall,uWalk,uFace;uniform vec3 uWho;uniform vec2 uHold;varying vec2 vU;
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
void main(){vec2 p=vec2(vU.x*uFace,vU.y),h=uHold;float s=sin(uWalk)*.10,y=clamp((p.y-.16)/.60,0.,1.);
 float b=max(abs(p.x+.02*(1.-y)*sin(uWalk*.5))-mix(.155,.050,pow(max(y,0.),.8)),max(.16-p.y,p.y-.77));b=min(b,length((p-vec2(.012,.83))*vec2(1.,.92))-.068);b=min(b,seg(p,vec2(-.02,.90),vec2(-.10,.86),.022));
 b=min(b,seg(p,vec2(-.03,.2),vec2(-.03+s,.02),.024));b=min(b,seg(p,vec2(.03,.2),vec2(.03-s,.02),.024));vec2 g=h-vec2(.08,.14);b=min(b,seg(p,vec2(.03,.68),g,.022));b=min(b,seg(p,g-vec2(.02,.05),h+vec2(0.,.06),.007));
 float px=fwidth(vU.y),al=clamp(.5-b/px,0.,1.);float l=length(p-h),lamp=clamp(.5-(length((p-h)*vec2(1.,.8))-.034)/px,0.,1.);
 vec3 c=vec3(.006,.008,.008)+vec3(1.,.48,.14)*.20*smoothstep(-.05,0.,b)*(1.-smoothstep(.1,.55,l))*uLampOn;c=mix(c*al,vec3(4.2,2.3,.75)*uLampOn,lamp);al=max(al,lamp);
 float glow=exp(-l*l*9.)*.30+exp(-l*3.2)*.09;gl_FragColor=vec4(c+vec3(1.,.52,.16)*glow*uLampOn*(1.-smoothstep(.6,1.,l)),al);}`]
// Drops: they hang under the coils, now and then one falls; on the release they spring off and stay in the air
export const DROP = [`${AIR}${FROND}attribute vec4 iD;uniform float uFly,uShow,uShake;varying float vA;varying vec3 vP;
void main(){Frond f=frond();vec4 q=spot(iD.x);float s=1.-pow(max(1.-iD.x,0.),${POWER}),r=thick(s,0.)*f.L;vec3 P=f.at+f.R*q.x+vec3(0.,q.y-r*.96,0.)+f.B*r*.4*(iD.y-.5);
 float c=fract(uT*.07*(.5+iD.z)+iD.w),fall=max(0.,c-.93)/.07*step(.6,iD.w)*exp(-max(0.,uFly)*1.5);P.y-=fall*fall*46.;P.x+=sin(uT*31.+iD.z*50.)*.07*uShake;
 float k=1.-exp(-uFly*1.5);vec3 go=vec3(iD.y-.5,iD.z*.9-.05,iD.w-.15)*vec3(34.,30.,34.);P+=go*k+vec3(sin(uT*.3+iD.z*9.),sin(uT*.23+iD.w*9.)*1.2,0.)*.7*k;
 vP=P;vec4 e=viewMatrix*vec4(P,1.);float sz=(.13+.20*iD.z)*(1.+.3*k)*uPx/max(6.,-e.z);vA=uShow*(1.-fall*.6)*min(1.,sz/2.);gl_PointSize=clamp(sz*2.,2.,26.);gl_Position=projectionMatrix*e;}`, `${AIR}varying float vA;varying vec3 vP;
void main(){vec2 p=(gl_PointCoord-.5)*2.;p.y=-p.y;float r=length(p*vec2(1.12,1.));if(r>1.)discard;vec3 A=air(normalize(vP-cameraPosition));float low=(1.-smoothstep(-.75,.35,p.y))*(1.-smoothstep(.75,1.,r)),sp=(1.-smoothstep(.08,.24,length(p-vec2(-.28,.34))));
 float al=(1.-smoothstep(.8,1.,r));vec3 c=A*(.25+1.5*low)+mix(vec3(.25,.36,.24),vec3(1.1,.95,.5),uOpen)*uLight*(.9*sp+.28*low)+lampOn(vP,8.)*(low+sp);gl_FragColor=vec4(c*al,al*.55)*vA;}`]
// Golden dust that the open leaves breathe out
export const SPORE = [`${AIR}attribute vec4 iS;uniform float uRise;varying float vA;void main(){vec3 P=vec3((iS.x-.5)*150.,0.,-12.-iS.z*130.);float w=.35*-P.z+14.;P.x*=(w/60.)*.55;P.y=(fract(iS.y+uRise*(.6+.8*iS.w)*.02)-.5)*2.*w+cameraPosition.y+6.;P.x+=sin(uT*.35+iS.w*30.)*1.6;P.z+=cameraPosition.z;
 vec4 e=viewMatrix*vec4(P,1.);float sz=(.10+.16*iS.w*iS.w)*uPx/-e.z;vA=min(1.,sz*sz/3.)*(.45+.55*sin(uT*(1.+iS.w)+iS.x*60.));vA*=smoothstep(-.35,.1,P.y/max(20.,-P.z));gl_PointSize=clamp(sz*2.4,2.,9.);gl_Position=projectionMatrix*e;}`, `${AIR}uniform float uDust;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.72,.24)*1.1*vA*uDust*pow(max(0.,1.-r),1.6),0.);}`]
// A moth round the lamp
export const MOTH = [`uniform vec3 uMoth;uniform float uBeat;varying vec2 vU;void main(){vU=position.xy;float x=position.x,a=.25+.95*sin(uBeat);vec3 p=uMoth+vec3(x*cos(a),position.y+abs(x)*sin(a)*.8,abs(x)*sin(a)*.5)*.5;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `${AIR}uniform vec3 uMoth;varying vec2 vU;void main(){vec3 c=vec3(.50,.47,.40)*(.15+.5*lampOn(uMoth,4.)+air(normalize(uMoth-cameraPosition))*.5);gl_FragColor=vec4(c,1.);}`]
