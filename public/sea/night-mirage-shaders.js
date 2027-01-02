import {HER} from "./night-her.js"
// The air, the sand and the stone of night-mirage.js. One low sun from the left; whatever it does not reach is blue like smoke.
export const AIR = `
uniform float uT,uOpen;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y);}
vec3 air(vec3 d){
 float h=max(0.,d.y);
 vec3 c=mix(vec3(.68,.51,.36),vec3(.58,.385,.265),smoothstep(0.,.11,h));
 c=mix(c,vec3(.375,.315,.30),smoothstep(.07,.25,h));
 c=mix(c,vec3(.14,.20,.285),smoothstep(.18,.42,h));
 c=mix(c,vec3(.07,.12,.20),smoothstep(.38,.8,h));
 float az=atan(d.x,-d.z);
 c+=vec3(.44,.25,.10)*exp(-h*6.5)*(1.-smoothstep(-1.1,.15,az));
 return c;
}`
export const SKY = {
  vertex: `uniform vec2 uView,uRayOff;uniform mat3 uTurn;varying vec2 p;varying vec3 vD;void main(){p=position.xy;vD=uTurn*vec3((p+uRayOff)*uView,-1.);gl_Position=vec4(p,1.,1.);}`,
  fragment: AIR + `
varying vec2 p;varying vec3 vD;uniform sampler2D uCity;uniform vec3 uBand;uniform vec2 uView;uniform float uFocus,uTip,uSeen,uPixel,uCover,uPeek;
// What the hot air shows is the same picture as the city itself, pressed flat over the horizon, doubled and cut. As the air calms it opens.
vec4 city(vec2 q){
 if(uFocus>.9995) return texture2D(uCity,q*.5+.5);
 float w=1.-uFocus,s=(q.y-uBand.x)/uBand.y,a=abs(s); if(a>1.3) return vec4(0.);
 float n0=vn(vec2(s*3.1+uT*.35,uT*.5))-.5,n1=vn(vec2(s*9.+4.,uT*1.3+q.x*1.1))-.5,n2=vn(vec2(s*23.-uT*.8,uT*2.1))-.5;
 float range=1.-uTip,y=1.-a*range+w*range*(.20*n0+.16*n1),x=q.x/uBand.z+w*(.10*n0+.085*n1+.05*n2);
 vec4 c=vec4(0.);float foot=range/uBand.y*uPixel;
 for(int i=0;i<5;i++){float k=float(i)-2.;c+=texture2D(uCity,vec2(x+k*.006*w,y+k*foot*.3*w)*.5+.5);}
 c*=.2;c.a=min(1.,c.a*(1.+1.5*w));
 float cut=smoothstep(.56,.80,vn(vec2(s*6.5-uT*.22,q.x*1.6+uT*.3)));
 c*=1.-w*cut*.9;
 c*=mix(1.,(1.-smoothstep(mix(.90,.55,smoothstep(0.,.6,w)),1.,abs(x)))*(1.-smoothstep(.8,1.2,a)),smoothstep(0.,.06,w));
 float seam=1.-smoothstep(.0,.26,a+.10*n0);c*=1.-seam*smoothstep(0.,.06,1.-uBand.x)*(1.-smoothstep(.72,.98,w))*.96;
 if(s>0.)c*=.75*smoothstep(0.,.5,w);
 c.rgb=mix(c.rgb,vec3(.125,.14,.19)*c.a,smoothstep(0.,.9,w)*.88);
 return c*uSeen;
}
// Dawn is an actual view through three stone arches, never a backdrop card. A ray missing any arch sees the sea.
float aperture(vec2 p,float w,float spring){float e=p.y<spring?abs(p.x)-w:length(vec2(p.x,p.y-spring))-w;return (1.-smoothstep(-.12,.12,e))*smoothstep(-.02,.18,p.y);}
float through(vec3 d){if(uPeek<=.001||d.z>=-.0001||cameraPosition.z<=-29.7)return 0.;
 float a=(-18.2-cameraPosition.z)/d.z,b=(-24.-cameraPosition.z)/d.z,c=(-29.7-cameraPosition.z)/d.z;
 if(c<0.)return 0.;
 return uPeek*(a>0.?aperture((cameraPosition+d*a).xy,3.8,6.1):1.)*(b>0.?aperture((cameraPosition+d*b).xy,3.5,5.9):1.)*aperture((cameraPosition+d*c).xy,3.34,5.76);}
float sdline(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.));}
vec3 vista(vec3 d,vec3 P,float ground){
 float h=d.y,az=atan(d.x,-d.z);vec3 c=mix(vec3(.21,.135,.083),vec3(.009,.032,.078),smoothstep(.0,.23,h));
 c+=vec3(.25,.12,.035)*exp(-abs(h)*42.);float streak=.006+.013*exp(-az*az*6.)+.002*sin(az*72.+uT*.7);
 c=mix(c,vec3(.015,.025,.052),(1.-smoothstep(.003,.012,abs(h-streak)))*exp(-az*az*3.));
 vec2 q=P.xz;float far=length(P-cameraPosition),r=q.x*3.3+q.y*1.8+.9*sin(q.x*.65+q.y*.25),detail=1.-smoothstep(.42,1.65,fwidth(r));
 float dune=.5+.5*sin(q.x*.18+q.y*.29+.55*sin(q.x*.32)),crest=.5+.5*cos(r);vec3 sand=mix(vec3(.024,.043,.076),vec3(.17,.095,.046),dune*.60+crest*.40*detail);
 sand+=vec3(.12,.057,.019)*pow(max(crest,0.),4.)*detail*.35;
 vec2 o=q-vec2(-1.1,-42.);float shadow=(1.-smoothstep(.11,.31,abs(o.y+.21*o.x)))*smoothstep(0.,.25,o.x)*(1.-smoothstep(2.2,3.6,o.x));
 sand*=1.-.68*shadow;sand=mix(sand,vec3(.17,.115,.079),smoothstep(17.,65.,far));c=mix(c,sand,ground);
 if(d.z<-.001){float t=(-42.-cameraPosition.z)/d.z;vec2 q=(cameraPosition+d*t).xy-vec2(-1.1,0.);float walk=.045*sin(uT*2.);
  float leg=min(sdline(q,vec2(-.07,.22),vec2(-.13+walk,.02)),sdline(q,vec2(.07,.22),vec2(.13-walk,.02)))-.037;
  float coat=sdline(q,vec2(0.,.24),vec2(.015,.54))-mix(.115,.075,smoothstep(.24,.54,q.y)),head=length(q-vec2(.02,.68))-.069,neck=sdline(q,vec2(.02,.54),vec2(.02,.64))-.036;
  float arm=sdline(q,vec2(.09,.49),vec2(.19,.30))-.032;float person=1.-smoothstep(-.015,.025,min(min(min(leg,coat),min(head,neck)),arm));c=mix(c,vec3(.026,.026,.044)+vec3(.05,.021,.007)*smoothstep(-.12,.12,q.x),person*step(0.,t));}
 return c;
}
void main(){
 vec3 d=normalize(vD);float cut=through(d),t=d.y<-.0001?-cameraPosition.y/d.y:0.;vec3 P=cameraPosition+d*min(max(t,0.),200.);float ground=step(.0001,t)*step(d.y,-.0001);
 // Sand runs out of the doorway for eight metres. The scalloped edge fades before the place box.
 float apron=ground*step(-18.2,P.z)*(1.-smoothstep(-17.8,-9.55,P.z))*(1.-smoothstep(1.8,3.7+1.1*smoothstep(-18.2,-9.55,P.z),abs(P.x)))*uPeek;
 float peek=max(cut,apron)*(1.-uCover);
 if(uCover<=.001){if(peek<=.001)discard;vec3 dawn=vista(d,P,ground);gl_FragColor=vec4(dawn*peek,peek);return;}
 vec3 c=air(d);
 float az=atan(d.x,-d.z);
 // thin morning veils, and the pale breath the city hangs out of
 float v0=vn(vec2(az*3.+uT*.010,d.y*17.+az*2.)),v1=vn(vec2(az*9.-uT*.018,d.y*46.+az*5.+3.));
 float veil=smoothstep(.42,.95,v0*.68+v1*.32)*smoothstep(.03,.16,d.y);
 c=mix(c,c*.72+vec3(.20,.145,.125),veil*.55);
 float bank=smoothstep(.16,.46,d.y+.05*(v0-.5)+.03*(v1-.5))*uOpen;
 c=mix(c,vec3(.44,.375,.345)+.05*(v0-.5),bank*.72);
 vec4 k=city(p);
 vec3 dawn=peek>.001?vista(d,P,ground):vec3(0.); gl_FragColor=vec4((c*(1.-k.a)+k.rgb)*uCover+dawn*peek,uCover+peek);
}`}
export const SAND = {
  vertex: `uniform float uScale; varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz/uScale;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: AIR + HER + `
varying vec3 vP;uniform vec3 uWalker;uniform float uFront,uSeed,uWind,uCover,uScale;
void main(){
 vec2 p=vP.xz;vec3 to=vP-cameraPosition/uScale;float far=length(to);vec3 d=to/far;
 // long low swells, then wind ripples that fade before they can flicker
 vec2 g=vec2(0.);float a=p.x*.021+p.y*.034+uSeed+1.3*sin(p.x*.013-p.y*.009),b=p.x*.064-p.y*.041+1.1*sin(p.y*.031+uSeed);
 g+=.085*cos(a)*vec2(.021+.017*cos(p.x*.013-p.y*.009),.034)*32.;
 g+=.045*cos(b)*vec2(.064,-.041)*15.;
 float bend=p.x*2.1+p.y*.75+3.2*vn(p*.11)+1.1*vn(p*.37+7.),wide=fwidth(bend);
 float patchy=.35+.65*vn(p*.045+3.);
 float rip=cos(bend)+.35*cos(bend*2.+.9);g.x+=.16*rip*patchy*(1.-smoothstep(.5,2.2,wide));
 float fine=vn(p*vec2(9.,7.))-.5;g.x+=.12*fine*(1.-smoothstep(10.,40.,far));
 vec3 N=normalize(vec3(-g.x,1.,-g.y)),L=normalize(vec3(-.93,.20,.20));
 float sun=max(0.,dot(N,L));
 // sand smoke runs before the wind
 float gust=vn(vec2(p.x*.045-uT*.55,p.y*.16+.35*sin(p.x*.05-uT*.2))),smoke=smoothstep(.52,.95,gust*.72+.28*vn(vec2(p.x*.19-uT*1.7,p.y*.9)))*smoothstep(9.,40.,far)*uWind;
 // the long shadow of a dune that stands out of the picture: here the companion hangs
 float edge=-64.-15.*sin(p.x*.045+1.)-.35*p.x-7.*sin(p.x*.11+uSeed);
 float lee=smoothstep(edge-9.,edge+9.,p.y);
 // the shadow of the city comes over the plain; its edge is a skyline
 float q0=p.x*.075+2.*uSeed,q1=p.x*.031+uSeed,t0=1.-abs(fract(q0)*2.-1.),t1=1.-abs(fract(q1)*2.-1.);
 float ahead=uFront+52.*h21(vec2(floor(q0),3.))*smoothstep(.45,1.,t0)+75.*h21(vec2(floor(q1),8.))*t1*t1;
 float over=(1.-smoothstep(ahead-20.,ahead+4.,p.y))*smoothstep(-5600.,-3000.,p.y);
 // the walker's own shadow, and the trace of his feet
 vec2 o=p-uWalker.xy;vec2 away=vec2(.978,-.21);float al=dot(o,away),ac=abs(dot(o,vec2(.21,.978)));
 float wb=max(.34,fwidth(p.y)*.75),body=(1.-smoothstep(wb*.3,wb,ac-.34*(1.-smoothstep(6.,11.,al))))*step(0.,al)*(1.-smoothstep(9.,12.5,al));
 float trail=exp(-pow(abs(o.x-.5*sin(o.y*.21)),2.)*9.)*smoothstep(0.,.6,o.y)*(1.-smoothstep(20.,70.,o.y))*(.55+.45*sin(o.y*4.2));
 float light=(1.-lee)*(1.-over*.97)*(1.-body*.9);
 vec3 sand=vec3(.74,.54,.40)*(1.+.10*fine);
 vec3 c=sand*(vec3(2.35,1.62,1.06)*sun*light+vec3(.070,.098,.165)*(.75+.5*N.y*N.y-.9*g.x));
 c+=vec3(.36,.25,.17)*smoke*(.045+.70*light);
 c*=1.-.28*trail*(1.-lee*.5);
 // a little sunlight that the air carries into the shade
 c+=vec3(.035,.032,.036)*(1.-light)*smoothstep(30.,400.,far);
 // pools of sky lie on the hot plain
 float graze=-d.y,pool=(1.-smoothstep(.006,.030,graze))*smoothstep(.0005,.004,graze);
 pool*=smoothstep(.44,.66,vn(vec2(d.x*7.+1.,graze*420.+uT*.25))*.7+.3*vn(vec2(d.x*19.-uT*.2,graze*1100.)));
 c=mix(c,vec3(.40,.34,.36),pool*.62*(1.-.5*over));
 float fog=1.-exp(-far*mix(.00115,.0005,over));
 c=mix(c,mix(air(normalize(vec3(d.x,.012,d.z))),vec3(.30,.285,.30),over*.9),fog)+sand*her(vP*uScale,N)*.38;
 if(uCover<=.001)discard; gl_FragColor=vec4(c*uCover,uCover);
}`}
export const STONE = {
  vertex: `attribute float aKind,aShade;varying vec3 vP,vN,vE;varying vec2 vUv;varying float vKind,vShade,vKey;uniform vec3 uEye;uniform float uScale;
void main(){vec4 l=vec4(position,1.);vec3 n=normal;vKey=0.;
#ifdef USE_INSTANCING
 l=instanceMatrix*l;n=mat3(instanceMatrix)*n;vKey=fract(dot(instanceMatrix[3].xyz,vec3(.137,.071,.093)));
#endif
 vec4 w=modelMatrix*l;vP=w.xyz/uScale;vN=mat3(modelMatrix)*n;vUv=uv;vKind=aKind;vShade=aShade;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragment: AIR + HER + `
varying vec3 vP,vN;varying vec2 vUv;varying float vKind,vShade,vKey;
uniform sampler2D uSunMap;uniform mat4 uSunView;uniform vec3 uL;uniform float uAlone,uGlow,uReach,uScale,uCover,uOutside,uShell,uLit,uGateStone;
float sunAt(vec3 P,vec3 N){
 vec3 q=(uSunView*vec4(P+N*.5,1.)).xyz;if(q.x<.002||q.x>.998||q.y<.002||q.y>.998||q.z>1.)return 1.;
 q.z-=.0012;vec2 e=vec2(.00042,-.00042);
 return .25*(step(q.z,texture2D(uSunMap,q.xy+e.xx).r)+step(q.z,texture2D(uSunMap,q.xy+e.xy).r)+step(q.z,texture2D(uSunMap,q.xy+e.yx).r)+step(q.z,texture2D(uSunMap,q.xy+e.yy).r));}
void main(){
 vec3 N=normalize(vN),to=vP-cameraPosition/uScale;float dist=length(to);vec3 d=to/dist;
 float k=floor(vKind+.5),lamp=0.; if(uOutside>.5&&!gl_FrontFacing)N=-N; if(k>8.5&&uOutside>.5){float pulse=.30+.42*pow(max(.5+.5*sin(vP.y*uScale*8.+uT*3.+vP.x),0.),4.);gl_FragColor=vec4(vec3(1.2,.66,.22)*pulse*uShell,uShell);return;}
 vec3 base=mix(vec3(.70,.57,.46),vec3(.74,.53,.44),vKey);base*=.90+.2*h21(vec2(vKey*91.,2.));
 if(k>2.5&&k<3.5)base=vec3(.55,.37,.30);else if(k>3.5&&k<4.5)base=mix(vec3(.26,.36,.44),vec3(.34,.40,.42),vKey);else if(k>4.5&&k<5.5)base=vec3(.20,.27,.17);else if(k>6.5)base=vec3(.20,.15,.19);
 float ndl=dot(N,uL),sun=max(0.,ndl);float form=1.;if(uAlone<.5){sun*=sunAt(vP,N);vec2 out2=vP.xz/max(24.,length(vP.xz));form=smoothstep(-.75,.75,dot(out2,normalize(uL.xz)));sun*=mix(.38,1.08,form);}
 vec2 wide=fwidth(vUv);float px=max(wide.x,wide.y*.7),hole=0.,jamb=0.;
 if(k>.5&&k<2.5){
  vec2 f=fract(vUv),id=floor(vUv);float arc=step(k,1.5),A=mix(1.5,1.75,arc),w=mix(.20,.33,arc),foot=mix(.42,.03,arc),spring=mix(.86,1.06,arc);
  float x=f.x-.5,y=f.y*A,e=y<spring?abs(x)-w:length(vec2(x,y-spring))-w;e=max(e,foot-y);
  float soft=max(px,.03),far=mix(smoothstep(.30,.9,px),smoothstep(.12,.32,px),uOutside);
  hole=mix(1.-smoothstep(-soft*.6,soft*.6,e),mix(.19,.44,arc),far);
  float ring=(1.-smoothstep(.0,soft,abs(e-.07)-.025))*(1.-far);base*=1.+.16*ring;
  float ledge=(1.-smoothstep(.0,soft*1.5,abs(y-.02)-.03))*(1.-far);base*=1.-.25*ledge*(1.-arc);
  jamb=smoothstep(w-.15,w-.03,x)*(1.-far)*hole;
  lamp=step(.91+.06*arc-.03*uGlow,h21(id+floor(vKey*313.)))*hole*(1.-smoothstep(.5,1.5,px))*mix(1.,.45*(1.-smoothstep(.2,1.,y)),arc);
  if(uOutside>.5){float awake=mix(step(.69,h21(id+floor(vKey*313.))),1.,uLit);lamp=hole*awake*(1.-far)*.72+far*.070*(.50+.50*uLit);}
 }else if(k<.5)base*=1.04;
 else if(k<4.5){float rib=.5+.5*cos(vUv.x*6.2832*2.);base*=1.-.16*rib*(1.-smoothstep(.1,.4,wide.x))*(1.-uOutside);if(k<3.5)base*=1.-.22*smoothstep(.55,.95,fract(vUv.y*1.6))*(1.-smoothstep(.15,.5,wide.y*1.6))*(1.-uOutside);}
 float ao=vShade*mix(.80,1.06,form);
 vec3 fill=vec3(.125,.178,.325)*(.75+.25*N.z)+vec3(.24,.145,.10)*max(0.,-N.y)+vec3(.05,.035,.03);
 fill=mix(fill,vec3(.10,.105,.14)+vec3(.10,.055,.03)*max(0.,-N.y),uOutside);vec3 lit=base*(vec3(1.85,1.10,.64)*sun+fill*ao);
 vec3 deep=base*fill*ao*.34+base*vec3(1.1,.62,.36)*sun*jamb*.32;
 vec3 c=mix(lit,deep,hole);
 c+=vec3(1.9,.95,.36)*lamp*(.8+.4*uGlow);
 if(k>5.5&&k<6.5)c=vec3(1.7,1.0,.42)*(.8+.5*sun);
 c+=vec3(.30,.16,.09)*pow(abs(1.-abs(dot(N,d))),4.)*max(0.,dot(d,uL)+.6)*.5;
 // air before it, and the pale breath above, in which the city has no end
 float T=exp(-max(0.,dist-uReach+95.)*.0023)*.94;
 T*=1.-smoothstep(92.,176.,vP.y+14.*(vn(vP.xz*.03+uT*.03)-.5));
 if(uOutside>.5){vec3 P=vP*uScale;float yy=P.y*2.8+.19*sin(P.y*.93)+.07*sin(P.x*.7+P.z*.4),pw=fwidth(yy);
  float course=(1.-smoothstep(.025,.09,abs(fract(yy+.5)-.5)))*(1.-smoothstep(.18,.32,pw));
  float xx=(P.x+P.z*.74)*1.55+.5*mod(floor(yy+.5),2.)+.07*sin(P.y*3.2),joint=(1.-smoothstep(.025,.09,abs(fract(xx+.5)-.5)))*(1.-smoothstep(.16,.33,fwidth(xx)));
  if(uGateStone>.5){float warm=max(0.,dot(N,normalize(vec3(-.86,.32,.38)))),edge=1.-abs(dot(N,d));float recess=smoothstep(-30.2,-17.4,P.z);
   vec3 rock=base*(vec3(.30,.19,.095)*warm+vec3(.048,.078,.145)*(.6+.4*max(0.,N.z))+vec3(.027,.024,.028)*edge*edge)*( .68+.32*recess);
   vec2 row=floor(vec2(xx,yy)+.5);rock*=.83+.25*h21(row);rock*=1.-.24*course-.19*joint;rock+=base*vec3(.14,.063,.020)*max(0.,-N.z)*exp(-abs(P.y-4.0)*.33)*(.4+.6*(1.-recess));
   c=mix(rock,rock*.23,hole)+vec3(.65,.26,.07)*lamp;if(k>5.5&&k<6.5)c=vec3(.82,.30,.07);if(k>2.5&&k<3.5)c+=vec3(.04,.028,.015)*edge;
  }else c*=1.-.065*course;
  vec2 grain=vec2(P.x+P.z*.83,P.y)*9.;float foot=max(fwidth(grain.x),fwidth(grain.y));if(foot<.45)c*=1.+mix(.055,.14,uGateStone)*(vn(grain)-.5)*(1.-smoothstep(.22,.45,foot));
  c+=base*her(P,N)*mix(.75,.40,uGateStone);float top=1.-smoothstep(32.5,40.1,P.y);c=mix(vec3(.026,.035,.054)*c, c,top);T=uShell*top;if(T<=.001)discard;gl_FragColor=vec4(c*T,T);return;}
 if(uScale<.99)c+=base*her(vP*uScale,N)*.45; gl_FragColor=vec4(c*T*uCover,T*uCover);
}`}
// Birds, and threads of water that fall up.
export const BIRDS = {
  vertex: `attribute vec4 aWay;attribute vec3 aHow;varying float vLit,vFar;uniform float uT,uWing,uOutsideBird;
void main(){float a=aWay.x+uT*aWay.w,c=cos(a),s=sin(a);vec3 at=vec3(c*aWay.y,aWay.z+aHow.x*sin(uT*.31+aWay.x*3.),s*aWay.y*.8);
 float flap=sin(uT*aHow.y+aWay.x*9.)*(.35+.65*smoothstep(-.2,.5,sin(uT*.6+aWay.x*5.)));vec3 p=position*aHow.z;p.y+=abs(p.x)*(.15+.75*flap);
 float dir=sign(aWay.w);vec3 f=normalize(vec3(-s*dir,0.,c*.8*dir)),r=vec3(f.z,0.,-f.x);vec3 w=at+r*p.x+vec3(0.,p.y,0.)+f*p.z;
 vLit=.5+.5*sign(p.x)*r.x*-1.*flap;if(uOutsideBird>.5)w=w*vec3(.29,.20,.29)+vec3(0.,13.,-24.);vec4 v=viewMatrix*vec4(w,1.);vFar=-v.z;gl_Position=projectionMatrix*v;}`,
  fragment: `varying float vLit,vFar;uniform float uWing;void main(){float T=exp(-vFar*.0009)*uWing;gl_FragColor=vec4(mix(vec3(.16,.17,.24),vec3(1.1,.82,.62),vLit)*T,T);}`}
export const FALLS = {
  vertex: `attribute vec4 aFall;uniform float uT,uScale;varying float vEnd;varying vec2 vUv;varying float vKey;void main(){vEnd=smoothstep(0.,.05,position.y)*(1.-smoothstep(.72,1.,position.y));vUv=vec2(position.x,position.y*aFall.w);vKey=fract(aFall.x*.37);vec4 v=modelViewMatrix*vec4(aFall.x,position.y*aFall.w,aFall.z,1.);v.x+=uScale*(position.x*aFall.y*(1.+2.2*pow(max(1.-position.y,0.),9.)+1.6*pow(max(position.y,0.),8.))+position.y*(1.-position.y)*(2.2*sin(position.y*7.+uT*.5+aFall.x)+.8*sin(position.y*19.-uT*1.1+aFall.x)));gl_Position=projectionMatrix*v;}`,
  fragment: `varying vec2 vUv;varying float vKey,vEnd;uniform float uT,uRise,uCover;
float h(float n){return fract(sin(n)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float y=vUv.y-uT*26.,core=exp(-vUv.x*vUv.x*9.),bead=vEnd*(.16+1.1*n1(y*.13+vKey*31.)*n1(y*.47+vKey*7.+vUv.x));
 float head=uRise*170.-vKey*40.;float a=core*bead*(1.-smoothstep(head-26.,head,vUv.y))*(1.-smoothstep(-1.,1.,abs(vUv.x)*2.-1.));
 gl_FragColor=vec4(vec3(1.25,.92,.66)*a*.62*uCover,a*.5*uCover);}`}

