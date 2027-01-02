// How the fern forest looks: one air for everything, light from behind, copper down on the coils, leaf that lets the light through.
import {N, POWER} from "./night-fern-grove.js"
const AIR = `
uniform float uT,uOpen,uLight,uLow,uPx;uniform vec3 uSun,uLamp;uniform float uLampOn;
#define ss smoothstep
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}
vec3 air(vec3 d){
 float r=length(d-uSun),core=exp(-r*r*mix(34.,30.,uOpen)),halo=exp(-r*mix(4.2,3.1,uOpen));
 vec3 deep=mix(vec3(.0060,.0085,.0135),vec3(.007,.026,.021),ss(-.5,.1,d.y));
 deep=mix(deep,mix(vec3(.019,.013,.044),vec3(.016,.050,.022),ss(-.45,.25,d.y)),uOpen);
 vec3 c=deep+core*mix(vec3(.37,.50,.28),vec3(.70,.60,.24),uOpen)*uLight+halo*mix(vec3(.050,.115,.072),vec3(.045,.150,.062),uOpen)*uLight;
 return c*mix(vec3(.40,.36,.62),vec3(1.),ss(-.42,-.02,d.y));}
vec3 lampOn(vec3 p,float r){vec3 q=p-uLamp;r*=.5;return vec3(1.,.50,.15)*uLampOn/(1.+dot(q,q)/(r*r));}
`, HERF = `uniform float uRoom;uniform vec4 uHerAt,uHerLight;vec3 inner(vec3 P,vec3 n,vec3 o){vec3 q=vec3(0.,4.,-27.)+o-P;float r=dot(q,q);return vec3(1.,.56,.17)*(.25+.75*max(dot(n,q)*inversesqrt(r+1e-4),0.))/(1.+r*.0042);}vec3 herL(vec3 P,vec3 n){vec3 d=uHerAt.xyz-P;float r=dot(d,d),k=1./(1.+r*uHerLight.w);return uHerLight.rgb*max(dot(n,d)*inversesqrt(r+1e-4)+.08,0.)*k*sqrt(k);}`, FROND = `
uniform highp sampler2D tCurl;uniform vec3 uAt;uniform float uOwn;float ground(vec3 P){vec2 r=vec2(P.x/31.,(P.z+51.)/47.);float q=min(dot(r,r),1.2);vec2 g=vec2(abs(P.x)-13.5,P.z+15.);return P.y+11.5-5.5*ss(14.,48.,-P.z)+6.*q*q*q*sqrt(q)-3.*exp(-dot(g,g)/14.);}attribute float iRow;
#define V(i) texelFetch(tCurl,ivec2(int(i),int(iRow)),0)
struct Frond{vec3 at,R,B;float L,m,seed,twist;};
Frond frond(){vec4 a=V(${N}),b=V(${N + 1});float y=a.w;vec3 R=vec3(cos(y),0.,-sin(y));return Frond(a.xyz+uAt*2.,R*sign(b.y),vec3(sin(y),0.,cos(y)),b.x,b.y,b.z,b.w);}
vec4 spot(float v){float i=clamp(v,0.,1.)*${N - 1}.,k=min(floor(i),${N - 2}.);return mix(V(k),V(k+1.),i-k);}
float thick(float s,float g){return mix(.0042+.0190*pow(max(1.-s,0.),.9),.0022+.0085*pow(max(1.-s,0.),1.1),g);}
`
// The backdrop; and with uHill the hill of moss and roots, which is there for the sea's lens only
export const SKY = [`${AIR}${HERF}uniform float uHill;uniform vec3 uAt;varying vec3 vD,vN,vIn,vHer;varying float vCloud;void main(){vD=position;vN=normal;if(uHill<.5){vec3 d=normalize(position);vec2 q=vec2(atan(d.x,-d.z)*3.,d.y*7.);vCloud=vn(q+vec2(uT*.03,0.))*.65+vn(q*2.3+vec2(-uT*.04,uT*.02))*.35;}else vCloud=0.;vec3 P=position+uAt,n=normalize(normal);if(uHill>.5){vIn=inner(P,n,uAt);vHer=herL(P,n);}else{ // the sky: its deep colour and how far the light reaches down change slowly, a dot adds the sun
 float y=normalize(position).y;vIn=mix(mix(vec3(.0060,.0085,.0135),vec3(.007,.026,.021),ss(-.5,.1,y)),mix(vec3(.019,.013,.044),vec3(.016,.050,.022),ss(-.45,.25,y)),uOpen);vHer=vec3(ss(-.42,-.02,y),0.,0.);}gl_Position=projectionMatrix*modelViewMatrix*vec4(position+(uHill>.5?uAt:cameraPosition),1.);}`, `${AIR}uniform float uHill,uOwn,uRoom;uniform vec3 uAt;varying vec3 vD,vN,vIn,vHer;varying float vCloud;
void main(){if(uHill>.5){vec3 P=vD+uAt,n=normalize(vN),V=normalize(cameraPosition-P);float up=ss(-.25,.65,n.y),a=vn(vD.xz*.55+vD.y*.3),b=vn(vD.xz*3.1+vec2(vD.y*2.9,7.))*.6+vn(vD.zx*8.7+vD.y*5.)*.4,c=up<1.?vn(vec2(atan(vD.x,vD.z+51.)*26.+2.*a,vD.y*.16)):0.; // the roots show on its sides only

 vec3 m=mix(vec3(.20,.085,.032)*(.35+1.2*c*c),mix(vec3(.014,.040,.012),vec3(.060,.105,.022),ss(.15,.85,a*.6+b*.4)),up);n=normalize(n+vec3(a-.5,0.,b-.5)*.8);
 float edge=max(1.-dot(n,V),0.);vec3 o=m*(vec3(.10,.16,.15)*(.5+.5*n.y)*uLight+vIn*(1.9+1.2*uOpen+2.2*(1.-uOpen)*ss(45.,150.,length(cameraPosition-P)))*(.45+b)+vec3(.20,.42,.12)*uOpen*uLight*up);o+=mix(vec3(.030,.018,.010),vec3(.020,.045,.018),up)*edge*edge*edge*(.4+b);o+=m*vHer;o*=ss(-46.,-20.,vD.y)*.85+.15;
 float k=1.-ss(.5,.95,uOwn);gl_FragColor=vec4(o,1.)*k;return;}
 vec3 q=normalize(vD)-uSun;float rr=dot(q,q); // the same as air()
 vec3 A=(vIn+(exp(-rr*mix(34.,30.,uOpen))*mix(vec3(.37,.50,.28),vec3(.70,.60,.24),uOpen)+exp(-sqrt(rr)*mix(4.2,3.1,uOpen))*mix(vec3(.050,.115,.072),vec3(.045,.150,.062),uOpen))*uLight)*mix(vec3(.40,.36,.62),vec3(1.),vHer.x);
 gl_FragColor=vec4(A*(.80+.42*vCloud)*mix(.30,1.,uOwn),1.)*uRoom;}`]
// The soft sun through the roof. A fan round the sun: position is the angle, and how far from it. The streaks change with the angle only, so its many fine rays carry them, and a dot has nothing to reckon
export const SHAFT = [`${AIR}uniform float uShaft,uRoom;varying float vK;
float n1(float x,float y){vec2 i=vec2(floor(x),y);float f=fract(x);f=f*f*(3.-2.*f);return mix(h2(i),h2(i+vec2(1.,0.)),f);} // vn(vec2(x,y)) with whole y, exactly
void main(){float a=position.x;vec2 p=uSun.xy+position.y*vec2(sin(a),-cos(a));vec3 d=normalize(vec3(p,-sqrt(max(0.,1.-dot(p,p))))),q=d-uSun;float r=length(q),n=ss(.16,.62,n1(a*5.+uT*.035,3.)*n1(a*11.-uT*.05,9.));
 vK=n*exp(-r*1.9)*ss(.03,.30,r)*(1.-ss(-.08,.10,q.y))*uShaft*ss(.55,1.,uRoom)*(.80+.35*sin(uT*.5+a*2.));gl_Position=projectionMatrix*modelViewMatrix*vec4(d*900.+cameraPosition,1.);}`,
`varying float vK;void main(){gl_FragColor=vec4(vec3(.62,.60,.20)*vK,0.);}`]
// Stalk and coil: a band that always faces us, rounded by light, with down standing out at its edge
export const STEM = [`${AIR}${FROND}${HERF}varying vec3 vB,vR,vA,vO,vI,vM,vTo;varying vec4 vN;varying vec3 vS;varying vec2 vQ;
void main(){Frond f=frond();float s=position.z;vec4 q=V(position.x);
 vec3 c=f.at+f.R*q.x+vec3(0.,q.y,0.),T=normalize(f.R*cos(q.z)+vec3(0.,sin(q.z),0.)),F=normalize(cameraPosition*2.-c),W=cross(T,F);W/=max(length(W),.25);
 float r=thick(s,q.w)*f.L,y=position.y*mix(1.,.88,q.w); // where it is open the down is short
 vec3 L=normalize(uSun*420.+cameraPosition-c*.5); // for the foot, which goes on far down, that of its upper end
 if(position.x<.5)c-=T*(T.y<0.?8.:mix(clamp(ground(c*.5-uAt)*2.+4.,1.,24.)/max(T.y,.4),420.,ss(.5,1.,uOwn)*ss(.5,1.,uOwn)));float vH=T.y<0.?9.:ground(c*.5-uAt);r*=1.+.5*(1.-uOwn)*(1.-ss(0.,4.,vH));vec3 vP=(c+W*r*y)*.5;vS=vec3(s*f.L,y,q.w);float xx=clamp(y,-1.,1.);vec3 n=normalize(W*xx+F*sqrt(max(0.,1.-xx*xx)));
 // All light that changes slowly along a stalk is reckoned here; a dot only adds its roundness, its fibres and the haze before it
 vTo=vP-cameraPosition;float far=length(vTo),out_=(1.-uOwn)*ss(-60.,-10.,vP.y-uAt.y),back=(1.-uOwn)*(1.-ss(-44.,-6.,vP.z-uAt.z)),own1=mix(1.,.55+.75*fract(f.seed*7.31),1.-uOwn);vec3 A=air(vTo/far),body=mix(vec3(.62,.27,.10),mix(vec3(.10,.17,.06),vec3(.30,.42,.08),uOpen),clamp(q.w*1.3,0.,.8+.17*uOpen)),lamp=lampOn(vP,3.6)*(.30+.70*max(0.,dot(n,normalize(uLamp-vP+F*1.5))));
 /* from outside the coils stand one behind the other: copper in front, no two alike, and the far ones sink into teal shadow */ body=mix(body*own1,vec3(.035,.115,.105)*own1,back);vA=A;vB=body*(.030+.045*uOpen+.22*A*uOpen)*.6;vR=body*A;vO=body*vec3(.16,.22,.20)*uLight*out_;
 vI=uOwn<.999?(body+vec3(.05,.03,.005))*inner(vP,n,uAt)*(1.-.62*back)*(1.+.9*uOpen)*(1.+1.1*(1.-uOpen)*ss(45.,150.,far))*out_:vec3(0.);
 vM=mix(body,vec3(.34,.40,.09),.55)*lamp*.8+body*herL(vP,n);
 vN=vec4(dot(W,L),dot(F,L),W.y,F.y);vQ=vec2(r*uPx/max(1.,distance(cameraPosition*2.,c)),vH);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, `uniform float uFade,uOwn,uHaze,uRoom;varying vec3 vB,vR,vA,vO,vI,vM,vTo;varying vec4 vN;varying vec3 vS;varying vec2 vQ;
#define ss smoothstep
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float x=vS.y,ax=abs(x),inside=clamp((1.-ax)*vQ.x+.5,0.,1.),alpha=inside;if(inside<1.){ // the down stands out at the edge only
 float q=vS.x*7.+(ax-1.)*3.,fq=fwidth(q),id=floor(q),hr=h1(id+(x>0.?57.:3.)),spike=1.-abs(fract(q)-.5)*2.,hair=ss(0.,.5,(.10+.34*hr)*(1.-.6*vS.z)-max(ax-1.,0.)-(1.-spike)*.16);
 hair=mix(hair,clamp(1.-(ax-1.)/.26,0.,1.)*.55*(1.-.6*vS.z),ss(.35,1.2,fq));alpha=max(inside,hair*.8);if(alpha<.004)discard;}
 float m=min(ax,1.),m3=m*m*m,z=sqrt(max(0.,1.-m*m)),xx=clamp(x,-1.,1.),nl=xx*vN.x+z*vN.y,ny=xx*vN.z+z*vN.w;
 float fine=.72,f9=vS.x*9.,fw=fwidth(f9);if(fw<1.6)fine+=.28*sin(f9+h1(floor(x*9.))*6.)*(1.-ss(.6,1.6,fw)); // fibres, where they are wide enough to be seen
 float rim=ss(-.35,.95,nl+.55*m3),edge=m3*m*m;
 vec3 c=vB*fine*(1.+ny)+vR*(rim*fine+edge*2.4)+vO*(.35+.65*max(ny,0.)+1.6*edge)+vI*(.75*fine+1.1*edge)+vM;if(ax>=1.)c+=vec3(.682,.297,.11)*vA;
 if(vQ.y<4.1&&uOwn<1.)c=mix(c,vec3(.016,.034,.009)*(.5+fine)*(.4+1.6*rim),(1.-uOwn)*(1.-ss(.2,3.2,vQ.y+.9*sin(vS.x*5.+x*3.)))*.9); // moss at the foot
 float far=length(vTo);c=mix(c*mix(1.7,1.,uOwn),vA,max(1.-exp(-max(0.,far*2.-25.)*uHaze),.9*uRoom*uOwn*(1.-ss(-.46,-.16,vTo.y/far))));alpha*=uFade;gl_FragColor=vec4(c*alpha,alpha);}`]
// A side leaf, rolled a little later than its stalk
export const LEAF=[`${AIR}${FROND}${HERF}attribute vec4 iP;uniform float uHaze;varying vec3 vTh,vGlow,vC0,vC1,vC3;varying vec3 vS;varying vec2 vK;
const float C=.20,E=.07;
void main(){float keep=mix(.6,mix(.8,.65,uOpen),uOwn);if(fract(iP.z*7.13+iRow*.37)>keep){gl_Position=vec4(2.,2.,2.,1.);return;} // leaflets thinned evenly by their own number, the rest carry the light
Frond f=frond();vec4 q=spot(iP.x);float s=1.-pow(max(1.-iP.x,0.),${POWER}),g=clamp(q.w*1.15-.10*iP.z,0.,1.);
vec3 T=normalize(f.R*cos(q.z)+vec3(0.,sin(q.z),0.)),Nn=vec3(0.,cos(q.z),0.)-f.R*sin(q.z);
float r=thick(s,q.w)*f.L,len=f.L*.185*ss(.27,.46,s)*pow(max(1.-s,0.),.72)*(1.+.12*(iP.z-.5));
float open=ss(0.,1.,g);len*=mix(.62,1.,open);
float t=position.z,m=clamp(g*1.12,0.,1.)*.96+.02;vec2 p,w;
if(t<m){p=vec2(t,0.);w=vec2(0.,1.);}else{float U0=1.-m+E,z=(1.-t+E)/U0,a=-log(z)/C;vec2 e=vec2(cos(a),sin(a)),k=vec2(1.,1./C)/(1.+1./(C*C));vec2 b=vec2(1.,0.)-z*e;p=vec2(m,0.)+U0*vec2(k.x*b.x-k.y*b.y,k.x*b.y+k.y*b.x);w=vec2(-e.y,e.x);}
float lay=ss(.02,.40,m-t+.25*ss(.9,1.,g)),taper=pow(max(1.-t,0.),.55)*ss(-.10,.16,t);
float wide=mix(len*.040*(1.25-t),len*.110*taper,lay);p=p*len+w*wide*position.y;
float tw=f.twist+.25*s;vec3 out_=iP.y*(f.B*cos(tw)+Nn*sin(tw)),Do=normalize(out_*.90+T*.44),Wo=normalize(T-Do*dot(T,Do)),Dc=normalize(Nn+T*.25+f.B*.10*iP.y),Wc=normalize(T-Dc*dot(T,Dc));
float turn=ss(.0,.75,g);vec3 D=normalize(mix(Dc,Do,turn)),W=normalize(mix(Wc,Wo,turn));
float sw=sin(uT*(.7+.5*iP.z)+iP.z*40.+s*5.)*(.012+.02*uLow);
vec3 P=f.at+f.R*q.x+vec3(0.,q.y,0.)+D*r*mix(.72,.95,turn)+D*p.x+W*p.y;P.y-=open*p.x*p.x/max(len,.01)*(.20+sw*3.);P+=Wo*p.x*(sw*open+.02*uLow*open*sin(uT*2.+s*4.));
vec3 vP=P*.5;vS=vec3(t,position.y,lay);float own_=f.seed+iP.z;vK=vec2(max(wide*uPx/max(1.,distance(cameraPosition*2.,P)),.5),1./keep);vec3 d=vP-cameraPosition;float far=length(d);d/=far;vec3 A=air(d),vIn=uOwn<.999?inner(vP,-d,uAt):vec3(0.),vHer=herL(vP,-d);float sp=uOpen>.001?.22+1.35*ss(.38,.74,vn(vP.xz*.22+vP.y*.14+vec2(uT*(.06+.25*uOpen),own_*7.))):.22;vec3 L=lampOn(vP,5.5);
// light through the leaf, and how much of it the air hides: both change slowly along a leaflet
float near=ss(14.,42.5,far);vec3 th=A*mix(.26,1.20,near)+vec3(.30,.26,.08)*uOpen*uLight*sp*(.12+.88*near)*ss(-.45,.35,d.y);float veil=max(1.-exp(-max(0.,far*2.-25.)*uHaze),.75*uRoom*uOwn*(1.-ss(-.50,-.20,d.y)));
// and the whole colour with it: what the veins darken (vTh), what they leave alone (vGlow, with the air before it), and the three parts of the look of a rolled leaf
float T_=mix(1.7,1.,uOwn)*(1.-veil);vec3 lf=mix(vec3(.040,.215,.060),vec3(.19,.42,.070),fract(own_*3.7)*.6+.4*t),cl=mix(vec3(.50,.25,.09),vec3(.20,.30,.08),.45),hz=A*veil;
vTh=lf*th*T_;vGlow=lf*(.012+L*1.3+vHer+(1.-uOwn)*vIn*1.5)*T_+hz;vIn*=(1.-uOwn)*vec3(.50,.25,.09);L*=vec3(.42,.42,.10);vC0=(cl*(A*.25+.020)+vIn*.2+L*.4)*T_+hz;vC1=(vIn*.6+L*.6)*T_;vC3=cl*A*1.5*T_;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(len<.02)gl_Position=vec4(2.,2.,2.,1.);}
`,`uniform float uFade,uOwn;varying vec3 vTh,vGlow,vC0,vC1,vC3;varying vec3 vS;varying vec2 vK;
#define ss smoothstep
void main(){float aw=abs(vS.y),aw3=aw*aw*aw,lay=vS.z;
float a=vS.x*24.+aw*1.05,f=abs(fract(a)-.5),h=.47*sqrt(max(0.,1.-aw3)),fw=max(fwidth(a),.001),cut=clamp((h-f)/fw+.5,0.,1.);
cut=mix(cut,min(1.,1.9*h),ss(.40,1.,fw));float edge=clamp((1.-aw)*vK.x+.3,0.,1.),rib=1.-ss(.045,.10,aw);
float al=mix(edge,max(cut,rib),ss(.25,.8,lay))*min(1.,edge+.2);if(al<.004)discard;
float k=1.;if(fw<.5){float sh=1.-ss(.15,.5,fw),mid=(1.-ss(.02,.07,f))*sh;k=(1.-.42*mid-.25*ss(.30,.5,abs(fract(aw*6.+f*3.5)-.5))*sh)*(1.+.55*ss(h-.13,h,f)*sh);} // only where they are wide enough to be seen
vec3 c=vTh*mix(k,.45,rib*.8)+vGlow;if(lay<.7)c=mix(vC0+aw*vC1+aw3*vC3,c,ss(.15,.7,lay)); // still rolled up
al=min(1.,al*vK.y)*(1.-.14*lay*uOwn);al=mix(al,min(1.,al*2.2),1.-uOwn)*uFade;gl_FragColor=vec4(c*al,al);}`]
// Somebody tiny with a lamp on a stick, drawn flat: they are never more than a few steps high
export const BODY = [`uniform vec3 uWho;uniform float uTall;varying vec2 vU;void main(){vU=position.xy;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 p=uWho+(R*position.x+vec3(0.,position.y,0.))*uTall;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `${AIR}uniform float uTall,uWalk,uFace,uOwn;uniform vec3 uWho;uniform vec2 uHold;varying vec2 vU;
float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
void main(){vec2 p=vec2(vU.x*uFace,vU.y),h=uHold;float s=sin(uWalk)*.10,y=clamp((p.y-.16)/.60,0.,1.);
 float b=max(abs(p.x+.015*(1.-y)*sin(uWalk))-mix(.118,.070,ss(0.,.55,y))-.022*ss(.72,.95,y),max(.33-p.y,p.y-.735));b=min(b,seg(p,vec2(-.062,.70),vec2(.062,.70),.036));b=min(b,seg(p,vec2(0.,.72),vec2(.008,.78),.030));b=min(b,length((p-vec2(.012,.855))*vec2(1.08,.90))-.066);b=min(b,seg(p,vec2(-.02,.90),vec2(-.085,.845),.026));b=min(b,seg(p,vec2(-.075,.68),vec2(-.115-.3*s,.44),.022));
 b=min(b,seg(p,vec2(-.035,.36),vec2(-.035+s,.03),.030));b=min(b,seg(p,vec2(-.035+s,.022),vec2(s,.018),.018));b=min(b,seg(p,vec2(.035,.36),vec2(.035-s,.03),.030));b=min(b,seg(p,vec2(.035-s,.022),vec2(.07-s,.018),.018));vec2 g=h-vec2(.08,.14);b=min(b,seg(p,vec2(.03,.68),g,.022));b=min(b,seg(p,g-vec2(.02,.05),h+vec2(0.,.06),.007));
 float px=fwidth(vU.y),al=clamp(.5-b/px,0.,1.);float l=length(p-h),lamp=clamp(.5-(length((p-h)*vec2(1.,.8))-.034)/px,0.,1.);
 vec3 c=vec3(.006,.008,.008)+vec3(1.,.48,.14)*.20*ss(-.05,0.,b)*(1.-ss(.1,.55,l))*uLampOn;c=mix(c*al,vec3(4.2,2.3,.75)*uLampOn,lamp);al=max(al,lamp);
 float glow=exp(-l*l*9.)*.30+exp(-l*3.2)*.09;gl_FragColor=vec4(c+vec3(1.,.52,.16)*glow*uLampOn*(1.-ss(.6,1.,l)),al)*mix(.45,1.,uOwn);}`]
// Drops: they hang under the coils, now and then one falls; on the release they spring off and stay in the air
export const DROP = [`${AIR}${FROND}attribute vec4 iD;uniform float uFly,uShow,uShake;varying float vA;varying vec3 vP,vAir,vLamp;
void main(){Frond f=frond();vec4 q=spot(iD.x);float s=1.-pow(max(1.-iD.x,0.),${POWER}),r=thick(s,0.)*f.L;vec3 P=f.at+f.R*q.x+vec3(0.,q.y-r*.96,0.)+f.B*r*.4*(iD.y-.5);
 float c=fract(uT*.07*(.5+iD.z)+iD.w),fall=max(0.,c-.93)/.07*step(.6,iD.w)*exp(-max(0.,uFly)*1.5);P.y-=fall*fall*46.;P.x+=sin(uT*31.+iD.z*50.)*.07*uShake;
 float k=1.-exp(-uFly*1.5);vec3 go=vec3(iD.y-.5,iD.z*.9-.05,iD.w-.15)*vec3(34.,30.,34.);P+=go*k+vec3(sin(uT*.3+iD.z*9.),sin(uT*.23+iD.w*9.)*1.2,0.)*.7*k;
 vP=P*.5;vAir=air(normalize(vP-cameraPosition));vLamp=lampOn(vP,8.);vec4 e=viewMatrix*vec4(vP,1.);float sz=(.065+.10*iD.z)*(1.+.3*k)*uPx/max(3.,-e.z);vA=uShow*(1.-fall*.6)*min(1.,sz/2.);gl_PointSize=clamp(sz*2.,2.,26.);gl_Position=projectionMatrix*e;}`, `${AIR}uniform float uOwn;varying float vA;varying vec3 vP,vAir,vLamp;
void main(){vec2 p=(gl_PointCoord-.5)*2.;p.y=-p.y;float r=length(p*vec2(1.12,1.));if(r>1.)discard;vec3 A=vAir;float low=(1.-ss(-.75,.35,p.y))*(1.-ss(.75,1.,r)),sp=(1.-ss(.08,.24,length(p-vec2(-.28,.34))));
 float al=(1.-ss(.8,1.,r));vec3 c=A*(.25+1.5*low)+mix(vec3(.25,.36,.24),vec3(1.1,.95,.5),uOpen)*uLight*(.9*sp+.28*low)+vLamp*(low+sp);gl_FragColor=vec4(c*al,al*.55)*vA*mix(.4,1.,uOwn);}`]
// Golden dust that the open leaves breathe out
export const SPORE = [`${AIR}attribute vec4 iS;uniform float uRise;varying float vA;void main(){float dep=6.+iS.z*65.,w=.175*dep+7.;vec3 P=vec3((iS.x-.5)*75.*(w/30.)*.55+sin(uT*.35+iS.w*30.)*1.7,(fract(iS.y+uRise*(.6+.8*iS.w)*.02)-.5)*2.*w+cameraPosition.y+3.,cameraPosition.z-dep);
 vec4 e=viewMatrix*vec4(P,1.);float sz=(.05+.08*iS.w*iS.w)*uPx/-e.z;vA=min(1.,sz*sz/3.)*(.45+.55*sin(uT*(1.+iS.w)+iS.x*60.));vA*=ss(-.35,.1,(P.y-cameraPosition.y)/max(10.,dep));gl_PointSize=clamp(sz*2.4,2.,9.);gl_Position=projectionMatrix*e;}`, `${AIR}uniform float uDust,uRoom;varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.72,.24)*1.1*vA*uDust*uRoom*pow(max(0.,1.-r),1.6),0.);}`]
// A moth round the lamp
export const MOTH = [`${AIR}uniform vec3 uMoth;uniform float uBeat;varying vec3 vC;void main(){float x=position.x,a=.25+.95*sin(uBeat);vec3 p=uMoth+vec3(x*cos(a),position.y+abs(x)*sin(a)*.8,abs(x)*sin(a)*.5)*.25;vC=vec3(.50,.47,.40)*(.15+.5*lampOn(uMoth,4.)+air(normalize(uMoth-cameraPosition))*.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `uniform float uOwn;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.)*uOwn;}`]
