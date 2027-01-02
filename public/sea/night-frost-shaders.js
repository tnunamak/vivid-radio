// The shaders of night-frost.js. Everything that glows here glows from one being under the ice, so they all share its path and its light.
// Lengths are metres. "along" is the way over the lake, away from us (minus z); the being's head is at uHead, its tail uHead - LONG.
import {HER} from "./night-her.js"
export const LONG = 122, DEEP = 6
export const path = a => -8 + 17 * Math.sin((a - 24) * .0245) + .05 * (a - 24)

const COMMON = `
uniform float uT,uSeed,uHead,uLight,uFront,uSink,uLamp,uReveal,uVeil,uKick,uDusk,uOpen;
uniform vec3 uLampAt;uniform sampler2D uGrain;
const float LONG=${LONG.toFixed(1)},DEEP=${DEEP.toFixed(1)};
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uGrain,(i+f+.5)/256.).r;}
`
const PATH = `float path(float a){return -8.+17.*sin((a-24.)*.0245)+.05*(a-24.);}`
const LIGHT = PATH + `
// How much of the being shines at a place s metres behind its head: the light runs from the head to the tail.
float alight(float s){return 1.-smoothstep(uFront-34.,uFront,s);}
// The glow that reaches the ice round the being and round the lamp, 0..1
float pool(vec2 p){
 float a=-p.y,s=uHead-a,v=p.x-path(a);
 float along=smoothstep(-34.,10.,s)*(1.-smoothstep(LONG-20.,LONG+34.,s))*alight(s-14.)*mix(1.,1.-smoothstep(4.,64.,s),uSink);
 float wide=.62*exp(-v*v/290.)+.38*exp(-abs(v)/38.);
 vec2 q=p-uLampAt.xz;float l=dot(q,q);
 return along*wide*uLight*(1.-.62*uSink)+uLamp*(.62*exp(-l/70.)+.30*exp(-sqrt(l)/21.));
}`

// While the place opens, its lake and its sky are there in the middle of the picture first, and closed there. The ice mirrors into them and leaves them closed.
const ROOM = `varying vec3 vQ;float room(){float r=1.65*uOpen;return 1.-smoothstep(r-.15,r,length(vQ.xy/vQ.z));}`
export const WORLD_VERT = `varying vec3 vP,vN,vL,vQ;varying vec2 vUv;
void main(){vL=position;vUv=uv;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;vQ=gl_Position.xyw;}`

// ---- sky: a cold pale band over the far shore, ink above; below the horizon the same again, for the ice to mirror ----
export const SKY_FRAG = `${COMMON}${ROOM}
varying vec3 vL;uniform vec2 uGoes;
void main(){vec3 d=normalize(vL);float h=abs(d.y),az=atan(d.x,-d.z);
 vec3 c=mix(vec3(.0035,.008,.026),vec3(.020,.045,.094),exp(-h*4.6));
 c+=vec3(.078,.128,.180)*exp(-h*12.)*(.75+.5*noise(vec2(az*3.+uT*.01,h*9.)))*uDusk;
 float side=az-uGoes.x;
 c+=vec3(.060,.150,.085)*uReveal*exp(-h*6.5)*exp(-side*side*2.2)+vec3(.012,.050,.060)*uReveal*exp(-h*2.4)*exp(-side*side*1.1);
 vec2 g=vec2(az,h)*64.,id=floor(g),f=fract(g);float k=hash(id+3.1);
 float star=(1.-smoothstep(.02,.085,length(f-vec2(.25+.5*hash(id+7.7),.25+.5*hash(id+1.9)))))*step(.93,k)*smoothstep(.16,.42,h);
 c+=vec3(.34,.44,.60)*star*(.35+.65*fract(k*77.))*(1.-.4*uReveal);
 float a=room();if(a<.001)discard;gl_FragColor=vec4(c*uOpen*a,a);}`

// ---- mountains: snow on real slopes, lit from the lake at their foot ----
export const MOUNTAIN_FRAG = `${COMMON}${ROOM}
varying vec3 vP,vN,vL;uniform vec3 uFoot;
void main(){vec3 n=normalize(vN);float y=vL.y,below=step(vP.y,0.);
 float fine=noise(vL.xz*.045+y*.02),finer=noise(vec2(vL.x*.16+y*.05,vL.z*.10-y*.16));
 n=normalize(mix(n+vec3(fine-.5,0.,finer-.5)*.26,vec3(n.x*.4,.62,.70),below*.7));
 vec3 to=uFoot-vL;float far=length(to);to/=far;
 float steep=1.-smoothstep(.40,.66,n.y+.16*(finer-.5));
 float snow=mix(1.,.42,steep);
 float key=max(0.,dot(n,to)*.78+.22);key=key*key*1.5;
 float reach=exp(-y/85.)*(.30+.70*exp(-abs(vL.x-uFoot.x)/240.));
 vec3 warm=mix(vec3(.08,.36,.30),vec3(.52,.66,.22),exp(-y/34.));
 float moon=max(0.,dot(n,vec3(-.66,.50,.56)));
 vec3 lit=snow*(warm*key*reach*1.15+vec3(.062,.118,.198)*(.16+.14*n.y+1.15*moon*moon));
 float h=clamp(y/(length(vL.xz)*.31),0.,1.);
 vec3 haze=mix(vec3(.062,.114,.166),vec3(.018,.041,.088),smoothstep(0.,.80,h))*(.62+.38*uDusk);
 vec3 c=mix(haze*(.80-.10*steep),lit,uReveal*.94);
 float mist=exp(-y/20.)*(.60+.40*noise(vec2(vL.x*.012+uT*.03,y*.05)));
 float by=exp(-abs(vL.x-uFoot.x+90.)/190.);
 c=mix(c,mix(haze*1.05,vec3(.030,.090,.090)+vec3(.15,.25,.10)*by,uReveal),mist*.92);
 float a=room();if(a<.001)discard;gl_FragColor=vec4(c*uOpen*a,a);}`

// ---- the near shore: a low snowy cape, its bare trees and the house: nearly black, rimmed by what shines behind and below ----
export const LAND_FRAG = `${COMMON}${ROOM}
varying vec3 vP,vN,vL;varying vec2 vUv;
void main(){float snow=vUv.x,up=clamp(vL.y/7.,0.,1.);
 vec3 c=mix(vec3(.004,.008,.016),vec3(.016,.030,.052)*(.5+.5*noise(vL.xz*.4)),snow);
 c+=vec3(.030,.055,.034)*uReveal*snow*(1.-up*.5)+vec3(.014,.026,.016)*uReveal*(1.-snow);
 float a=room();if(a<.001)discard;gl_FragColor=vec4(c*uOpen*a,a);}`
export const WINDOW_FRAG = `${COMMON}${ROOM}
varying vec2 vUv;
void main(){vec2 p=(vUv-.5)*vec2(22.,22.);vec2 b=abs(p)-vec2(.80,1.0);float in_=1.-smoothstep(-.12,.22,max(b.x,b.y));
 float r=length(p),edge=1.-smoothstep(6.,11.,r);
 gl_FragColor=vec4((vec3(5.2,2.5,.72)*in_+vec3(1.,.42,.11)*(.42*exp(-r*1.05)+.050*exp(-r*.36))*edge)*uOpen*room(),0.);}`

// What lies over the ice and over the being in it: snow dust, how much of the light below it hides, and the edge of the lake while the place opens
const OVER = `
float dustAt(vec2 p,float dist){
 vec2 wd=vec2(.956,.292);float wa=dot(p,wd),wb=dot(p,vec2(-wd.y,wd.x));
 wb+=1.6*noise(vec2(wa*.03-uT*.10,wb*.05));
 float lines=noise(vec2(wa*.040-uT*.34,wb*.62))*.55+noise(vec2(wa*.11-uT*.62,wb*1.9+7.))*.45*(1.-smoothstep(30.,110.,dist));
 float where_=smoothstep(.36,.72,noise(vec2(wa*.011-uT*.05,wb*.045+2.)));
 return smoothstep(.44,.80,lines+.06*uKick)*where_*(.35+.65*smoothstep(6.,40.,dist));
}
float hides(float dust,float glow){return dust*.60*(1.-.55*min(1.,glow*1.6));}
float shoreAt(vec2 p){return mix(1.,(1.-smoothstep(55.,230.,length(p-vec2(0.,-40.)))),1.-uOpen);}`

// ---- the ice ----
export const ICE_FRAG = `${COMMON}${LIGHT}${OVER}${ROOM}
${HER}
varying vec3 vP;uniform float uRun,uRunGlow;
// One standing sheet of broken ice. f: metres to the side of it at the surface; n: its normal; r2: how far the sight slides per metre of depth.
float gGlow;
void sheet(float f,float fw,vec2 n,float u,vec2 r2,float tall,float strong,inout vec3 c){
 float dn=dot(r2,n)+.10;dn=abs(dn)<.03?.03:dn;
 float y=-f/dn,ragged=tall*(.45+.75*noise(vec2(u*.55,n.x*9.)));
 float dw=fw/abs(dn);
 float face=smoothstep(-dw,dw,y)*(1.-smoothstep(0.,ragged+dw,y))*min(1.,abs(dn)*tall/fw)*(1.-.35*min(1.,gGlow));
 float line=exp(-f*f/(.0005+fw*fw*.7))*min(1.,.045/(.02+fw)+.10)*(1.-.45*min(1.,gGlow));
 if(face+line<.004)return;
 float calm=min(1.,fw*9.),grain=mix(noise(vec2(u*1.5,y*1.1))*.62+noise(vec2(u*5.,y*2.4+u))*.38,.5,calm);
 vec3 cold=vec3(.050,.088,.128),hot=mix(vec3(.70,.84,.36),vec3(.20,.62,.42),clamp(1.-gGlow*1.3,0.,1.));
 vec3 lit=cold+hot*gGlow*.72;
 c+=lit*strong*(face*(1.7-.7*min(1.,gGlow*3.))*(.16+.84*grain*grain)*(.35+.65*y/max(ragged,.1)*min(1.,gGlow*3.)+.35*(1.-min(1.,y/max(ragged,.1))))+line*1.15);
}
float gWide;
void fracture(vec2 p,float ang,float off,float bend,float phase,float tall,vec2 r2,inout vec3 c){
 vec2 n=vec2(cos(ang),sin(ang)),tn=vec2(-n.y,n.x);
 float u=dot(p,tn),f=dot(p,n)-off+bend*sin(u*.021+phase)+bend*.035*sin(u*.11+phase*3.)+.05*sin(u*.9+phase)+.025*sin(u*3.7);
 float fw=fwidth(f)*.75+.004;
 if(abs(f)>18.)return;
 vec2 m=n;float g=f,gw=fw,end=abs(f)<4.5+fw*3.?1.:0.,w=u;
 // finer ones leave it at sharp angles, one in each stretch, on either side
 float cell=floor(u/31.+phase),h=hash(vec2(cell,phase*7.)),start=(cell-phase)*31.+h*7.,go=u-start,side=h<.5?-1.:1.,tg=.34+.5*fract(h*17.);
 float len=13.+11.*fract(h*31.);
 for(int i=0;i<32;i++){if(float(i)>1.5+uKick*1e-6)break; // always twice, the long one and the fine one; but a phone that could count them would write the sheet out twice
  if(i==1){end=0.;if(go>0.&&go<len&&h>.18&&h<.86){float cs=inversesqrt(1.+tg*tg);g=(f*side-go*tg*(1.-.011*go)-.18*sin(go*.8+h*9.))*cs;end=smoothstep(0.,1.5,go)*(1.-smoothstep(len*.55,len,go))*.72;gw=gWide;m=(n*side-tn*tg)*cs;w=u*1.7;tall*=.45;}}
  if(end>0.)sheet(g,gw,m,w,r2,tall,end,c);}
}
void main(){
 vec3 V=vP-cameraPosition;float dist=length(V);V/=dist;vec2 p=vP.xz;
 vec3 R=refract(V,vec3(0.,1.,0.),.763);vec2 r2=R.xz/max(.2,-R.y);
 float cosv=-V.y,fres=.025+.975*pow(max(1.-cosv,0.),5.);
 gWide=(fwidth(p.x)+fwidth(p.y)*.5)*.6+.004;vec2 deep=p+r2*DEEP;
 float glow=0.;for(int i=0;i<32;i++){if(float(i)>1.5+uKick*1e-6)break;float g=pool(i==0?deep:p+r2*1.5);if(i==0)glow=g;else gGlow=g;}
 // black water under clear ice; the glow stands in it as in milk
 float cloud=noise(deep*.045+uT*.02)*.6+noise(deep*.13-uT*.03)*.4;
 vec3 c=vec3(.0035,.0085,.0185)+vec3(.006,.014,.024)*cloud;
 c+=mix(vec3(.010,.072,.078),vec3(.070,.120,.045),glow*glow)*glow*(.10+1.25*cloud*cloud)*(.45+.55*smoothstep(12.,55.,dist));
 // the lamp: a small warm heart, far down
 vec2 l=p+r2*(DEEP+2.)-uLampAt.xz;l.y*=.55;float lr=dot(l,l);
 c+=uLamp*(vec3(2.5,2.1,.95)*exp(-lr/2.6)+vec3(.46,.62,.20)*exp(-lr/26.));
 // cracks
 for(int i=0;i<32;i++){if(float(i)>4.5+uKick*1e-6)break; // in a loop that it cannot count: a phone builds all that a shader calls once for every place where it is called
  fracture(p,i==0?.28:i==1?-.42:i==2?1.18:i==3?1.92:.06,
   i==0?-3.5:i==1?15.:i==2?-38.:i==3?-92.:-27.,
   i==0?5.:i==1?7.:i==2?6.:i==3?8.:6.,
   i==0?.3:i==1?1.7:i==2?2.9:i==3?4.1:5.3,
   i==0?2.6:i==1?2.2:i==2?2.8:i==3?2.4:2.6,r2,c);}
 // bubbles, caught one over the other while the lake froze; only in a few places
 if(dist<40.){float some=smoothstep(.62,.80,noise(p*.085+4.));
  if(some>0.){float near=1.-smoothstep(16.,40.,dist);
   for(int i=0;i<32;i++){if(float(i)>3.5+uKick*1e-6)break;float fi=float(i);vec2 q=p+r2*(.06+.20*fi+.05*fi*fi),id=floor(q/.95);float hh=hash(id+.5);
    vec2 o=(vec2(.30)+.40*vec2(fract(hh*13.),fract(hh*37.)))*.95;float rad=(.035+.17*pow(fract(hh*71.),2.))*(.55+.45*fract(hh*91.+fi*.37));
    vec2 to=q-id*.95-o;float d=length(to)-rad,bw=.008+dist*.0019;
    float coin=(1.-smoothstep(-bw,bw,d))*(.34+.66*smoothstep(-rad,0.,d))*step(.66,hh);
    c+=(vec3(.040,.072,.104)+vec3(.13,.21,.11)*gGlow)*coin*some*near*(1.-.2*fi);}}}
 // the long one that runs to the horizon when the being goes down
 {float a=-p.y,x=p.x-(4.+.060*(a-60.)+3.2*sin(a*.014)+.16*sin(a*.19)+.05*sin(a*.9));float fw=fwidth(x)*.8+.05;
  float head=1.-smoothstep(uRun-26.,uRun,a),on=head*uRunGlow*smoothstep(6.,120.,a+cameraPosition.z);
  c+=on*(vec3(1.35,1.45,.80)*exp(-x*x/(fw*fw*.22))*min(1.,.10/fw+.24)*(.45+.55*noise(vec2(a*.35,3.)))+vec3(.030,.095,.062)*exp(-abs(x)/.9)+vec3(.004,.020,.020)*exp(-abs(x)/9.));}
 // snow dust creeps over it in long lines
 float dust=dustAt(p,dist);
 vec3 pale=vec3(.056,.090,.128)+vec3(.13,.21,.12)*gGlow;
 c=mix(c,pale,hides(dust,gGlow));
 c+=her(vec3(p.x,0.,p.y),vec3(0.,1.,0.))*vec3(.10,.17,.15)*(.35+.65*gGlow);
 float shore=shoreAt(p);
 gl_FragColor=vec4(c*uOpen*shore*room(),fres*.86*(1.-.75*dust)*uOpen*shore);}`

// ---- the being, seen through the ice: light that is added to the ice, on a square that goes with it. Apart from the ice, for both together are too long a text for a phone to build in one go ----
export const BEING_FRAG = `${COMMON}${LIGHT}${OVER}
varying vec3 vP;
float soft(float d,float b){return smoothstep(-b,b,d);}
// Body, fins and tail as seen from above through milk: s behind the head, v to the side. No outline anywhere: light that thins out.
vec3 being(vec2 q,vec2 q2){
 float a=-q.y,s=uHead-a;if(s<-16.||s>LONG+56.)return vec3(0.);
 float sway=sin(s*.052-uT*.95)*2.4*(1.-smoothstep(LONG,10.,s));
 float lean=.4165*cos((a-24.)*.0245)+.05;lean=inversesqrt(1.+lean*lean);
 float v=(q.x-path(a)-sway)*lean,av=abs(v),k=clamp(s/LONG,0.,1.),b=1.+3.*uSink;
 float w=8.2*pow(max(0.,1.-k),.86)*(1.+.06*sin(s*.10-uT*.7))+.5;
 float out_=s<24.?7.7-length(vec2((24.-s)*.35,v)):w-av;
 float body=smoothstep(-1.3*b,2.6*b,out_),in_=clamp(out_/w,0.,1.);
 float flow=noise(vec2(s*.11+uT*.55,v*.85))*.6+noise(vec2(s*.30+uT*.8,v*2.3+5.))*.4;
 vec3 c=mix(vec3(.018,.150,.135),vec3(.100,.330,.150),smoothstep(0.,.42,in_));c=mix(c,vec3(.44,.47,.17),smoothstep(.34,1.,in_));c*=1.+.9*exp(-s*.045);
 c*=body*(.42+1.05*flow)*(.80+.20*sin(s*.085+uT*1.3));
 float spine=smoothstep(4.,42.,s)*(1.-smoothstep(LONG*.8,LONG+16.,s));
 c+=spine*(vec3(.85,.72,.30)*exp(-v*v/(1.5*b))*.34+vec3(2.4,2.1,1.1)*exp(-v*v/(.07*b))*(.25+.95*flow))*(.70+.30*sin(s*.13+uT*2.));
 // freckles along the flanks, and the two calm eyes
 vec2 g=vec2(s/3.1,v/2.1),id=floor(g);float h=hash(id+.3);vec2 e=(g-id-vec2(.28+.44*h,.28+.44*fract(h*19.)))*vec2(3.1,2.1);
 c+=vec3(1.1,1.25,.62)*exp(-dot(e,e)/(.03+.13*fract(h*41.)))*step(.45,h)*smoothstep(.06,.30,in_)*(1.-smoothstep(.5,.75,in_))*step(20.,s)*(.55+.45*sin(s*.16-uT*1.6+h*3.+uKick));
 e=vec2(s-12.5,av-4.7);c+=vec3(1.5,1.5,.95)*exp(-dot(e,e)/.16)+vec3(.14,.26,.14)*exp(-dot(e,e)/2.2);
 // the fins hang a little higher than the body, so they slide over it
 a=-q2.y;s=uHead-a;v=(q2.x-path(a)-sway)*lean;av=abs(v);
 float veil,ray,beat=sin(uT*.85),x=av/(1.+.14*beat);
 // the two great wings, swept back
 float lead=s-(19.+x*.26+x*x*.016),trail=(50.+x*.95-5.*sin(x*.30-uT*.9)-2.*sin(x*.71+uT*.6))-s,chord=clamp(lead/max(4.,lead+trail),0.,1.);
 float wing=0.;if(lead>-6.5&&trail>-2.&&x<42.){wing=smoothstep(-1.6*b,3.4,lead)*smoothstep(-2.,15.,trail)*(1.-smoothstep(20.,42.,x))*smoothstep(2.,8.,av);
 ray=atan(s+2.,x+5.)*34.;veil=noise(vec2(ray*.55+1.1*sin(x*.13-uT*.8),x*.05-uT*.25))*.68+noise(vec2(ray*1.7,x*.10-uT*.4+4.))*.32;
 vec3 tint=mix(vec3(.17,.50,.20),vec3(.020,.30,.36),smoothstep(5.,28.,x));
 float hem=exp(-trail*trail*.05)*step(-4.,trail),fold=.72+.28*sin(chord*9.-uT*1.7+x*.16);
 c+=tint*wing*((.34+1.25*veil*veil*veil)*fold*(1.-.5*chord)+.62*exp(-max(lead,0.)*.24)+.30*hem);}
 // a second, smaller pair
 x=av/(1.+.16*sin(uT*.85-1.3));lead=s-(74.+x*.50+x*x*.03);trail=(92.+x*1.2-3.*sin(x*.4-uT*.9+1.))-s;
 if(lead>-6.&&trail>-2.&&x<23.){wing=smoothstep(-1.5*b,2.6,lead)*smoothstep(-2.,11.,trail)*(1.-smoothstep(9.,23.,x))*smoothstep(1.,5.,av);
 ray=atan(s-62.,x+4.)*11.;veil=noise(vec2(ray+1.3*sin(x*.19-uT*.7),x*.07-uT*.3+9.))*.6+noise(vec2(ray*2.6,x*.1-uT*.4))*.4;
 c+=mix(vec3(.16,.48,.20),vec3(.02,.30,.36),smoothstep(3.,17.,x))*wing*((.36+.75*veil*veil*veil)*(.75+.25*sin(lead*.34-uT*1.7))+.55*exp(-max(lead,0.)*.28)+.26*exp(-trail*trail*.06));}
 // the tail: two long veils that trail behind
 float t=s-(LONG-20.);if(t>0.){float mid=t*.32+2.4*sin(t*.10-uT*1.1),half_=1.4+t*.125;float d=(av-mid)/half_;
  c+=mix(vec3(.24,.56,.22),vec3(.02,.32,.36),smoothstep(0.,48.,t))*exp(-d*d*1.5)*smoothstep(0.,12.,t)*(1.-smoothstep(28.,74.,t))*(.30+.85*pow(max(noise(vec2(d*2.6+.9*sin(t*.09-uT*.6),t*.07-uT*.3)),0.),2.));}
 float far=length(q-cameraPosition.xz);
 return c*alight(s)*uLight*(1.-uSink*.95)*(.26+.74*smoothstep(16.,60.,far));
}
void main(){
 vec3 V=vP-cameraPosition;float dist=length(V);V/=dist;vec2 p=vP.xz;
 vec3 R=refract(V,vec3(0.,1.,0.),.763);vec2 r2=R.xz/max(.2,-R.y),q=p+r2*(DEEP+1.);
 float s=uHead+q.y;if(s<-16.||s>LONG+56.||abs(q.x-path(-q.y))>62.)discard;
 gl_FragColor=vec4(being(q,p+r2*(DEEP-1.6))*(1.-hides(dustAt(p,dist),pool(p+r2*1.5)))*uOpen*shoreAt(p),0.);}`

// ---- the veil: what the glow becomes in the mist: two drapes that stand over the being and go with it ----
export const VEIL_VERT = `${COMMON}${PATH}
uniform float uNo;varying vec3 vS;
void main(){float e=(position.x-.5)*2.,h=position.y,wide=78.+34.*uNo,mid=max(uHead-26.+uNo*46.,-cameraPosition.z+74.);
 float x=e*wide,fold=15.*sin(x*.045+uT*.21+uNo*2.)+7.*sin(x*.118-uT*.33+uNo*4.);
 x+=8.*sin(x*.07+uT*.17)+h*(7.*sin(x*.03+uT*.13)+5.);
 float top=(52.+20.*uNo+13.*sin(e*4.+uT*.19+uNo*3.))*(.30+.70*uVeil);
 vec4 w=modelMatrix*vec4(path(mid)*.8+x,h*top,-(mid+fold+.10*x),1.);vS=vec3(e,h,x);gl_Position=projectionMatrix*viewMatrix*w;}`
export const VEIL_FRAG = `${COMMON}
uniform float uNo;varying vec3 vS;
void main(){float e=vS.x,h=vS.y,x=vS.z;
 float rays=noise(vec2(x*.16+uT*.16,uNo*9.))*.5+noise(vec2(x*.47-uT*.27,uNo*5.+2.))*.32+noise(vec2(x*1.3+uT*.2,uNo*3.+6.))*.18;
 float foot=.10+.07*sin(x*.06+uT*.2);
 float fall=smoothstep(0.,foot+.10,h)*exp(-max(0.,h-foot)*(1.7+3.2*(1.-rays)))*(1.-smoothstep(.66,1.,h));
 float on=exp(-e*e*3.2)*(1.-smoothstep(.72,1.,abs(e)));
 vec3 c=mix(vec3(.46,.62,.18),vec3(.04,.44,.30),smoothstep(.03,.30,h));c=mix(c,vec3(.06,.13,.44),smoothstep(.28,.80,h));
 gl_FragColor=vec4(c*fall*on*uVeil*(.06+1.9*rays*rays*rays)*mix(.95,.60,uNo)*uOpen,0.);}`

// ---- snow in the air, a few grains that catch the light ----
export const GRAIN_VERT = `${COMMON}${LIGHT}
uniform float uPx;varying float vK;
void main(){vec3 q=position;q.x+=uT*(2.2+1.6*fract(q.y*7.))+uKick*.0;q.z+=uT*.6;
 vec3 o=cameraPosition+vec3(0.,0.,-34.);q.x=mod(q.x-o.x+30.,60.)-30.+o.x;q.z=mod(q.z-o.z+34.,68.)-34.+o.z;
 q.y+=.35*sin(uT*.7+q.x*.4);vec4 m=viewMatrix*vec4(q,1.);float d=-m.z;
 vK=smoothstep(3.,9.,d)*(1.-smoothstep(38.,62.,d))*(.16+1.5*pool(q.xz))*(.4+.6*fract(position.x*3.7));
 gl_PointSize=clamp(uPx*.05/d,1.,4.);gl_Position=projectionMatrix*m;float r=1.65*uOpen;vK*=1.-smoothstep(r-.15,r,length(gl_Position.xy/gl_Position.w));}`
export const GRAIN_FRAG = `varying float vK;uniform float uOpen;void main(){vec2 p=gl_PointCoord-.5;float k=1.-smoothstep(.1,.5,length(p));gl_FragColor=vec4(vec3(.42,.50,.40)*k*vK*uOpen,0.);}`

// ---- the block in the sea and the walls of its cleft: one program. The line of sight is bent into the ice and followed to the face where it leaves, so each face has its own depth: thin ice is pale,
// thick ice nearly black, and the edges behind stand in it. What is inside, the cracks, the bubbles, the being, lies where it lies, and moves against the surface as she comes nearer.
export const BLOCK_VERT = `attribute vec4 aEdge,aEdge2;varying vec4 vE,vE2;varying vec3 vP,vN;varying vec2 vUv;uniform vec3 uAt;void main(){vP=position;vE=aEdge;vE2=aEdge2;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position+uAt,1.);}`
export const BLOCK_FRAG = `
uniform float uT,uOpen,uBlock,uCave,uRest,uShard,uSeed;uniform vec3 uAt,uGlowAt;uniform vec4 uPlane[8];uniform sampler2D uGrain;
varying vec4 vE,vE2;varying vec3 vP,vN;varying vec2 vUv;
float tri(float x){return abs(fract(x)-.5)*4.-1.;}
mediump float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uGrain,(i+f+.5)/256.).r;}
precision mediump float;
const vec3 L=vec3(-.895,.325,.305);
float sq(float x){return x*x;}
${HER}void main(){
 highp vec3 to=vP+uAt-cameraPosition;float dist=length(to);vec3 V=to/dist,n=normalize(vN),c;float alpha=uBlock;
 highp vec2 q=vP.xy+vP.z*vec2(.83,.37);float big=noise(q*.10+uSeed),mid=noise(q*.37+7.),fine=noise(vec2(q.x*1.1+q.y*.6,q.y*1.9)+3.);
 if(uShard<0.){ // the walls of the cleft: pale at the edge, then blue, then night, and the being's glow somewhere in it
  float in_=vUv.x*15.;c=vec3(.42,.66,.76)*exp(-in_*vec3(.95,.50,.36))*(.16+.95*max(0.,dot(n,normalize(vec3(-.45,.45,.55)))))*(.55+.75*noise(vec2(vP.y*1.7+vP.z*.5,vP.z*.35+vUv.y*5.))+.2*fine)+vec3(.003,.012,.030)*(.6+big);
  vec3 o=uGlowAt-vP;float g=length(o),d=length(o-V*min(dot(o,V),0.));c+=mix(vec3(.12,.50,.34),vec3(.62,.66,.28),exp(-g*.4))*uCave*(.25+.75*max(0.,dot(n,o/g)))*exp(-g*.30)*.55+mix(vec3(.05,.34,.24),vec3(.95,.92,.42),exp(-d*.9))*exp(-d*.62)*uCave*.9+vec3(.10,.30,.17)*uRest*(.25+.75*mid)*exp(-in_*.12);
  c+=her(vP+uAt,n)*vec3(.34,.46,.50);alpha*=1.-uOpen*(1.-uRest)*smoothstep(.22,.62,vUv.x);}
 else{
  highp float y=vP.y,k=clamp((y+1.6)/12.6,0.,1.),side=vP.x-.10*(y-4.5)-.35*tri(y*.09+.2),hole=9.;
  if(uShard<.5&&n.z>.6&&y>-6.&&y<15.){hole=abs(side)-3.2*sqrt(clamp(k/.10,0.,1.))*pow(clamp((1.-k)/.42,0.,1.),.62)*(1.+.17*tri(y*.105+(side<0.?.05:.55))+.06*tri(y*.31+.2*sign(side)))+.07;if(hole<0.)discard;hole=length(vec2(hole,max(0.,abs(y-4.7)-6.3)));}
  float gap=hole;vec4 e4=min(vE,vE2);e4.xy=min(e4.xy,e4.zw);float edge=min(e4.x,e4.y);
  // the surface has melted into shallow hollows; its edges are chipped and rounded, and turn towards the light or away from it
  vec3 T=vec3(n.z,0.,-n.x),B=vec3(0.,1.,0.);highp vec3 px=dFdx(vP),py=dFdy(vP),r1=cross(py,vN),r2=cross(vN,px);highp vec3 g=(dFdx(edge)*r1+dFdy(edge)*r2)*-sign(dot(px,r1));vec3 out_=clamp(g,-1e3,1e3)*inversesqrt(dot(g,g)+1e-10);
  float chip=edge-.55*mid*mid-.25*fine*fine;vec3 m=normalize(n+((big-.5)*.30+(fine-.5)*.16)*T+((mid-.5)*.30)*B+out_*.62*sq(1.-smoothstep(-.1,.55,chip))),R=refract(V,m,.763);
  // through the ice to the face where the sight leaves it, four planes at a time; far2: the next one, for the edge between the two
  highp vec4 a1=max(uPlane[6]-uPlane[0]*vP.x-uPlane[2]*vP.y-uPlane[4]*vP.z,0.),a2=max(uPlane[7]-uPlane[1]*vP.x-uPlane[3]*vP.y-uPlane[5]*vP.z,0.);
  vec4 b1=uPlane[0]*R.x+uPlane[2]*R.y+uPlane[4]*R.z,b2=uPlane[1]*R.x+uPlane[3]*R.y+uPlane[5]*R.z;
  vec4 t1=mix(vec4(90.),a1/max(b1,.01),step(.01,b1)),t2=mix(vec4(90.),a2/max(b2,.01),step(.01,b2)),lo=min(t1,t2),hi=max(t1,t2);
  vec2 l2=min(lo.xy,lo.zw),h2=max(lo.xy,lo.zw),h3=min(hi.xy,hi.zw);float far=min(l2.x,l2.y),far2=min(min(h3.x,h3.y),min(min(h2.x,h2.y),max(l2.x,l2.y)));
  vec4 i1=step(t1,vec4(far)),i2=step(t2,vec4(far));vec3 nf=vec3(dot(i1,uPlane[0])+dot(i2,uPlane[1]),dot(i1,uPlane[2])+dot(i2,uPlane[3]),dot(i1,uPlane[4])+dot(i2,uPlane[5]));
  float own=fract(dot(vN,vec3(3.7,5.3,2.9))*1.7+uShard*.37),pale=fract(own*7.3+.35),lit=max(0.,dot(m,L)),nv=max(0.,-dot(V,m)),in_=max(0.,dot(nf,L));
  vec3 thick=vec3(.26,.082,.044)*mix(.35,2.1,own);
  // clear ice: light that comes in on the other side and is drunk up on its way, the edges there, and the layers of old winters
  c=exp(-far*thick)*(vec3(.030,.060,.085)+vec3(.50,.80,1.)*(1.35*in_*sqrt(in_)+.22*max(0.,nf.y))+vec3(.25,.42,.50)*mid*exp(-sq((far2-far)/(.22+.003*dist))))+vec3(.0015,.006,.016)+vec3(.030,.135,.185)*pale*pale*pale*(.5+.7*mid);
  c*=.72+.5*noise(vec2(dot(vP+R*2.,vec3(.16,.95,.10))*.85,own*9.));
  // cloudy ice: white, lit from the side
  float cloud=smoothstep(.44,.80,big*.50+mid*.20+own*.52-.05+(fine-.5)*.22+.14*exp(-edge*.6));
  c=mix(c,vec3(.58,.72,.80)*(.030+.95*lit)*(.72+.5*fine)+vec3(.006,.026,.050),cloud*.88);
  // four long white cracks that stand in the ice, each a thin sheet with a veil on one side
  {highp vec4 t=(vec4(1.6,4.2,-1.5,3.6)-vec4(.55,-.62,.30,-.25)*vP.x-vec4(.10,.25,-.35,.45)*vP.y-vec4(.83,.74,.89,.86)*vP.z)/min(vec4(-.05),vec4(.55,-.62,.30,-.25)*R.x+vec4(.10,.25,-.35,.45)*R.y+vec4(.83,.74,.89,.86)*R.z);
   highp vec4 u=vP.y+R.y*t-vec4(13.,-4.,9.,-9.),v=vP.x+R.x*t-vec4(-6.5,6.,7.5,-4.)-u*vec4(-.42,.55,.24,-.75)-.30*(abs(fract(u*.07+vec4(0.,.3,.6,.9))-.5)*4.-1.);
   vec4 on=step(0.,t)*step(t,vec4(far))*min(vec4(1.),max(vec4(0.),1.-abs(u)*vec4(.111,.125,.143,.143))*2.5),line=min(abs(v)/(.035+.0008*dist),9.);
   c+=vec3(.46,.68,.78)*dot(on,exp(-line*line)*.72+step(0.,v)*exp(-clamp(v,0.,20.)*vec4(1.1,1.9,2.7,3.5))*.24*mid)*(.5+.6*lit)*exp(-far*.03);}
  // bubbles, in three rows
  if(dist<95.){highp vec3 w=vP+R*min(far,1.3);float row=w.y+.22*w.x;row=min(abs(row-16.),min(abs(row+3.6+.3*w.x),abs(row-7.-.5*w.x)));if(row<1.7){highp vec2 g=vec2(w.x+w.z*.7,w.y)*1.15,id=floor(g);highp float h=noise(id*3.3+.5);
   c+=vec3(.34,.52,.60)*(1.-smoothstep(.02+.13*fract(h*13.),.07+.15*fract(h*13.),length(fract(g)-.5-.6*(vec2(fract(h*37.),fract(h*71.))-.5))))*step(.56,h)*exp(-row*row*.9)*(1.-smoothstep(45.,95.,dist))*(.25+lit);}}
  // the being: before, a glow that wanders deep in it; afterwards it lies curled up in the ice, asleep
  {highp vec3 o=uGlowAt-vP;float s=clamp(dot(o,R),0.,far),d=length(o-R*s);c+=mix(vec3(.05,.36,.27),vec3(.70,.72,.30),exp(-d*.55))*exp(-d*.42-s*.045)*uCave*(1.-.6*cloud)*(1.-uRest*.6);}
  if(uRest>.002){highp float t=(-2.5-vP.z)/min(-.12,R.z);if(t<far+2.){
   // one turn round itself, the head laid over the tail; the body swells behind the head and runs out thin. s: turns behind the head; d: across it, outwards
   highp vec2 w=(vP+R*t).xy-vec2(.2,5.6);w=mat2(.94,.34,-.34,.94)*w;w.x*=.94;float a=atan(w.y,w.x)/6.2831853,r=length(w)+.7*sin(a*12.566+.6)+.25*sin(a*18.85+uT*.3),x=(8.2-r)/4.6-a+.20,turn=floor(x+.5),s=turn+a-.20,d=(turn-x)*4.6;
   float body=smoothstep(-.035,.07,s)*(1.-smoothstep(1.0,1.42,s)),wd=.28+1.55*smoothstep(-.03,.16,s)*pow(clamp(1.-s/1.45,0.,1.),1.25),flow=noise(vec2(s*19.-uT*.45,d*.9+4.)),breath=.90+.10*sin(uT*.8-s*3.),in_=clamp(1.-abs(d)/wd,0.,1.);
   // the folded fins: two soft veils that lie outwards from its back, and one within
   float fin=smoothstep(.10,.22,s)*(1.-smoothstep(.30,.62,s)),ray=noise(vec2(s*46.+d*.35,d*.22-uT*.12)),f2=smoothstep(.62,.72,s)*(1.-smoothstep(.80,1.02,s));
   vec3 b=(vec3(.05,.40,.30)*smoothstep(0.,.25,in_)+vec3(.30,.46,.15)*smoothstep(.25,.95,in_))*(.45+.95*flow)+vec3(.62,.58,.26)*exp(-sq(d/(wd*.34+.05)))*(.35+.65*flow);
   b=b*body+mix(vec3(.10,.42,.20),vec3(.02,.24,.30),smoothstep(0.,5.,abs(d)))*(fin*exp(-abs(d-1.2)*.34)+f2*.7*exp(-abs(d-.6)*.6))*(.15+1.5*ray*ray)*smoothstep(.2,1.4,abs(d));
   highp vec2 g=vec2(s*34.,d*1.5),id=floor(g);float h=noise(id*3.3);b+=vec3(.9,1.,.5)*exp(-dot(fract(g)-.5,fract(g)-.5)*26.)*step(.58,h)*smoothstep(.1,.4,in_)*body*.7;
   b+=vec3(.75,.80,.42)*exp(-sq((s-.055)*24.)-d*d*.9)+vec3(.02,.13,.11)*exp(-r*r*.014);
   c+=b*uRest*breath*exp(-max(0.,t-4.)*.045)*(1.-.5*cloud)*1.15;}}
  // the skin of it: edges that catch the light, a cold gleam, and her light as she passes
  float bright=sq(max(chip,0.)/(.05+.0009*dist)),gleam=max(0.,dot(reflect(V,m),L));gleam*=gleam;gleam*=gleam;gleam*=gleam;nv=1.-nv;
  c+=vec3(.58,.80,.90)*exp(-bright)*(.03+.75*smoothstep(-.1,.7,dot(n+out_*.7,L)*.8+.3*(mid-.5)))*(.25+.9*fine)+vec3(.09,.19,.27)*(.02+.98*sq(nv*nv)*nv)*(.6+.4*m.y)+vec3(.55,.75,.85)*sq(gleam*gleam)*.8;
  c+=vec3(.07,.15,.19)*exp(-gap*3.)*(.1+1.1*mid)+vec3(.022,.085,.062)*uCave*exp(-gap*.5);
  c+=her(vP+uAt,m)*(vec3(.16,.22,.26)+vec3(.30,.36,.38)*cloud);}
 gl_FragColor=vec4(c*alpha,alpha);}`
