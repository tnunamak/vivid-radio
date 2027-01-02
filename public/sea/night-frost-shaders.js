// The shaders of night-frost.js. Everything that glows here glows from one being under the ice, so they all share its path and its light.
// Lengths are metres. "along" is the way over the lake, away from us (minus z); the being's head is at uHead, its tail uHead - LONG.
import {HER} from "./night-her.js"
export const LONG = 122, DEEP = 6
export const path = a => -8 + 17 * Math.sin((a - 24) * .0245) + .05 * (a - 24)

const COMMON = `
uniform float uT,uSeed,uHead,uLight,uFront,uSink,uLamp,uReveal,uVeil,uKick,uDusk,uOwn,uOpen,uRest,uCurl,uBlock,uCave;
uniform vec3 uLampAt;uniform sampler2D uGrain;
const float LONG=${LONG.toFixed(1)},DEEP=${DEEP.toFixed(1)};
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+uSeed*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uGrain,(i+f+.5)/256.).r;}
float path(float a){return -8.+17.*sin((a-24.)*.0245)+.05*(a-24.);}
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

export const WORLD_VERT = `varying vec3 vP,vN,vL;varying vec2 vUv;
void main(){vL=position;vUv=uv;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`

// ---- sky: a cold pale band over the far shore, ink above; below the horizon the same again, for the ice to mirror ----
export const SKY_FRAG = `${COMMON}
varying vec3 vL;uniform vec2 uGoes;
void main(){vec3 d=normalize(vL);float h=abs(d.y),az=atan(d.x,-d.z);
 vec3 c=mix(vec3(.0035,.008,.026),vec3(.020,.045,.094),exp(-h*4.6));
 c+=vec3(.078,.128,.180)*exp(-h*12.)*(.75+.5*noise(vec2(az*3.+uT*.01,h*9.)))*uDusk;
 float side=az-uGoes.x;
 c+=vec3(.060,.150,.085)*uReveal*exp(-h*6.5)*exp(-side*side*2.2)+vec3(.012,.050,.060)*uReveal*exp(-h*2.4)*exp(-side*side*1.1);
 vec2 g=vec2(az,h)*64.,id=floor(g),f=fract(g);float k=hash(id+3.1);
 float star=(1.-smoothstep(.02,.085,length(f-vec2(.25+.5*hash(id+7.7),.25+.5*hash(id+1.9)))))*step(.93,k)*smoothstep(.16,.42,h);
 c+=vec3(.34,.44,.60)*star*(.35+.65*fract(k*77.))*(1.-.4*uReveal);
 gl_FragColor=vec4(c*uOpen,uOpen);}`

// ---- mountains: snow on real slopes, lit from the lake at their foot ----
export const MOUNTAIN_FRAG = `${COMMON}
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
 gl_FragColor=vec4(c*uOpen,uOpen);}`

// ---- the near shore: a low snowy cape, its bare trees and the house: nearly black, rimmed by what shines behind and below ----
export const LAND_FRAG = `${COMMON}
varying vec3 vP,vN,vL;varying vec2 vUv;
void main(){float snow=vUv.x,up=clamp(vL.y/7.,0.,1.);
 vec3 c=mix(vec3(.004,.008,.016),vec3(.016,.030,.052)*(.5+.5*noise(vL.xz*.4)),snow);
 c+=vec3(.030,.055,.034)*uReveal*snow*(1.-up*.5)+vec3(.014,.026,.016)*uReveal*(1.-snow);
 gl_FragColor=vec4(c*uOpen,uOpen);}`
export const WINDOW_FRAG = `${COMMON}
varying vec2 vUv;
void main(){vec2 p=(vUv-.5)*vec2(22.,22.);vec2 b=abs(p)-vec2(.80,1.0);float in_=1.-smoothstep(-.12,.22,max(b.x,b.y));
 float r=length(p),edge=1.-smoothstep(6.,11.,r);
 gl_FragColor=vec4((vec3(5.2,2.5,.72)*in_+vec3(1.,.42,.11)*(.42*exp(-r*1.05)+.050*exp(-r*.36))*edge)*uOpen,0.);}`

// ---- the ice ----
export const ICE_FRAG = `${COMMON}
${HER}
varying vec3 vP;uniform float uRun,uRunGlow;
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
// One standing sheet of broken ice. f: metres to the side of it at the surface; n: its normal; r2: how far the sight slides per metre of depth.
float gGlow;
void sheet(float f,float fw,vec2 n,float u,vec2 r2,float tall,float strong,float dist,inout vec3 c){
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
void fracture(vec2 p,float ang,float off,float bend,float phase,float tall,vec2 r2,float dist,inout vec3 c){
 vec2 n=vec2(cos(ang),sin(ang)),tn=vec2(-n.y,n.x);
 float u=dot(p,tn),f=dot(p,n)-off+bend*sin(u*.021+phase)+bend*.035*sin(u*.11+phase*3.)+.05*sin(u*.9+phase)+.025*sin(u*3.7);
 float fw=fwidth(f)*.75+.004;
 if(abs(f)>18.)return;
 if(abs(f)<4.5+fw*3.)sheet(f,fw,n,u,r2,tall,1.,dist,c);
 // finer ones leave it at sharp angles, one in each stretch, on either side
 float cell=floor(u/31.+phase),h=hash(vec2(cell,phase*7.)),start=(cell-phase)*31.+h*7.,go=u-start,side=h<.5?-1.:1.,tg=.34+.5*fract(h*17.);
 float len=13.+11.*fract(h*31.);
 if(go>0.&&go<len&&h>.18&&h<.86){float g=(f*side-go*tg*(1.-.011*go)-.18*sin(go*.8+h*9.));
  float end=smoothstep(0.,1.5,go)*(1.-smoothstep(len*.55,len,go)),cs=inversesqrt(1.+tg*tg);
  sheet(g*cs,gWide,(n*side-tn*tg)*cs,u*1.7,r2,tall*.45,end*.72,dist,c);}
}
void main(){
 vec3 V=vP-cameraPosition;float dist=length(V);V/=dist;vec2 p=vP.xz;
 vec3 R=refract(V,vec3(0.,1.,0.),.763);vec2 r2=R.xz/max(.2,-R.y);
 float cosv=-V.y,fres=.025+.975*pow(max(1.-cosv,0.),5.);
 gWide=(fwidth(p.x)+fwidth(p.y)*.5)*.6+.004;vec2 deep=p+r2*DEEP;
 float glow=pool(deep);gGlow=pool(p+r2*1.5);
 // black water under clear ice; the glow stands in it as in milk
 float cloud=noise(deep*.045+uT*.02)*.6+noise(deep*.13-uT*.03)*.4;
 vec3 c=vec3(.0035,.0085,.0185)+vec3(.006,.014,.024)*cloud;
 c+=mix(vec3(.010,.072,.078),vec3(.070,.120,.045),glow*glow)*glow*(.10+1.25*cloud*cloud)*(.45+.55*smoothstep(12.,55.,dist));
 // the lamp: a small warm heart, far down
 vec2 l=p+r2*(DEEP+2.)-uLampAt.xz;l.y*=.55;float lr=dot(l,l);
 c+=uLamp*(vec3(2.5,2.1,.95)*exp(-lr/2.6)+vec3(.46,.62,.20)*exp(-lr/26.));
 if(uLight>.002)c+=being(p+r2*(DEEP+1.),p+r2*(DEEP-1.6));
 // cracks
 for(int i=0;i<5;i++) // in a loop: a phone builds all that a shader calls once for every place where it is called
  fracture(p,i==0?.28:i==1?-.42:i==2?1.18:i==3?1.92:.06,
   i==0?-3.5:i==1?15.:i==2?-38.:i==3?-92.:-27.,
   i==0?5.:i==1?7.:i==2?6.:i==3?8.:6.,
   i==0?.3:i==1?1.7:i==2?2.9:i==3?4.1:5.3,
   i==0?2.6:i==1?2.2:i==2?2.8:i==3?2.4:2.6,r2,dist,c);
 // bubbles, caught one over the other while the lake froze; only in a few places
 if(dist<40.){float some=smoothstep(.62,.80,noise(p*.085+4.));
  if(some>0.){float near=1.-smoothstep(16.,40.,dist);
   for(int i=0;i<4;i++){float fi=float(i);vec2 q=p+r2*(.06+.20*fi+.05*fi*fi),id=floor(q/.95);float hh=hash(id+.5);
    vec2 o=(vec2(.30)+.40*vec2(fract(hh*13.),fract(hh*37.)))*.95;float rad=(.035+.17*pow(fract(hh*71.),2.))*(.55+.45*fract(hh*91.+fi*.37));
    vec2 to=q-id*.95-o;float d=length(to)-rad,bw=.008+dist*.0019;
    float coin=(1.-smoothstep(-bw,bw,d))*(.34+.66*smoothstep(-rad,0.,d))*step(.66,hh);
    c+=(vec3(.040,.072,.104)+vec3(.13,.21,.11)*gGlow)*coin*some*near*(1.-.2*fi);}}}
 // the long one that runs to the horizon when the being goes down
 {float a=-p.y,x=p.x-(4.+.060*(a-60.)+3.2*sin(a*.014)+.16*sin(a*.19)+.05*sin(a*.9));float fw=fwidth(x)*.8+.05;
  float head=1.-smoothstep(uRun-26.,uRun,a),on=head*uRunGlow*smoothstep(6.,120.,a+cameraPosition.z);
  c+=on*(vec3(1.35,1.45,.80)*exp(-x*x/(fw*fw*.22))*min(1.,.10/fw+.24)*(.45+.55*noise(vec2(a*.35,3.)))+vec3(.030,.095,.062)*exp(-abs(x)/.9)+vec3(.004,.020,.020)*exp(-abs(x)/9.));}
 // snow dust creeps over it in long lines
 vec2 wd=vec2(.956,.292);float wa=dot(p,wd),wb=dot(p,vec2(-wd.y,wd.x));
 wb+=1.6*noise(vec2(wa*.03-uT*.10,wb*.05));
 float lines=noise(vec2(wa*.040-uT*.34,wb*.62))*.55+noise(vec2(wa*.11-uT*.62,wb*1.9+7.))*.45*(1.-smoothstep(30.,110.,dist));
 float where_=smoothstep(.36,.72,noise(vec2(wa*.011-uT*.05,wb*.045+2.)));
 float dust=smoothstep(.44,.80,lines+.06*uKick)*where_*(.35+.65*smoothstep(6.,40.,dist));
 vec3 pale=vec3(.056,.090,.128)+vec3(.13,.21,.12)*gGlow;
 c=mix(c,pale,dust*.60*(1.-.55*min(1.,gGlow*1.6)));
 c+=her(vec3(p.x,0.,p.y),vec3(0.,1.,0.))*vec3(.10,.17,.15)*(.35+.65*gGlow);
 float shore=mix(1.,smoothstep(230.,55.,length(p-vec2(0.,-40.))),1.-uOpen);
 gl_FragColor=vec4(c*uOpen*shore,fres*.86*(1.-.75*dust)*uOpen*shore);}`

// ---- the veil: what the glow becomes in the mist: two drapes that stand over the being and go with it ----
export const VEIL_VERT = `${COMMON}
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
export const GRAIN_VERT = `${COMMON}
uniform float uPx;varying float vK;
void main(){vec3 q=position;q.x+=uT*(2.2+1.6*fract(q.y*7.))+uKick*.0;q.z+=uT*.6;
 vec3 o=cameraPosition+vec3(0.,0.,-34.);q.x=mod(q.x-o.x+30.,60.)-30.+o.x;q.z=mod(q.z-o.z+34.,68.)-34.+o.z;
 q.y+=.35*sin(uT*.7+q.x*.4);vec4 m=viewMatrix*vec4(q,1.);float d=-m.z;
 vK=smoothstep(3.,9.,d)*(1.-smoothstep(38.,62.,d))*(.16+1.5*pool(q.xz))*(.4+.6*fract(position.x*3.7));
 gl_PointSize=clamp(uPx*.05/d,1.,4.);gl_Position=projectionMatrix*m;}`
export const GRAIN_FRAG = `varying float vK;uniform float uOpen;void main(){vec2 p=gl_PointCoord-.5;float k=1.-smoothstep(.1,.5,length(p));gl_FragColor=vec4(vec3(.42,.50,.40)*k*vK*uOpen,0.);}`

// ---- the block in the sea, its cave, and the being deep in it: one program. Clear old ice: white veins, bubbles standing in
// rows, lit edges round the cave mouth, and her light on the face she passes. The being is stretched out before the release and
// curled asleep after it; additive, so it adds to the colour and not to the alpha.
export const BLOCK_VERT = `${COMMON}
attribute float aKind;attribute vec3 aMid;varying vec3 vP,vN;varying vec2 vUv;varying float vKind;
void main(){vec3 p=position;vUv=uv;vKind=aKind;vN=normal;
 if(aKind>2.5){float s=uv.x;vec3 mid=vec3(mix(-2.5,2.5,s)+.35*sin(s*9.-uT*.55),2.05+1.05*sin(s*6.28+uT*.42),-4.25+.25*sin(s*7.-uT*.35));
  vec3 long_=mid+(position-aMid)*.78;vec3 curled=vec3(0.,3.55,-4.25)+(position-vec3(0.,3.55,-4.25))*(1.+.018*sin(uT*.75));
  p=mix(long_,curled,uCurl);}
 vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const BLOCK_FRAG = `${COMMON}
${HER}
varying vec3 vP,vN;varying vec2 vUv;varying float vKind;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 view=normalize(cameraPosition-vP);
 float nse=noise(vP.xy*.14+vP.z*.07);
 if(vKind>2.5){float s=vUv.x,round_=sin(vUv.y*6.2832),breath=.86+.14*sin(uT*.75-s*4.);
  vec3 c=mix(vec3(.020,.20,.17),vec3(.16,.42,.20),s);c=mix(c,vec3(.48,.46,.20),smoothstep(.55,1.,s));
  c*=breath*(.55+.75*max(round_,0.))*(.45+.85*uCave);
  c+=vec3(.95,.82,.42)*exp(-pow((vUv.y-.25)*7.,2.))*.55*uCave*breath; // the bright spine along its back
  vec2 eye=vec2((s-.965)*9.,vUv.y-.25);c+=vec3(1.2,1.15,.75)*exp(-dot(eye,eye)*22.)*uCurl;
  gl_FragColor=vec4(c*uBlock,0.);return;}
 float mouth=pow(pow(abs(vP.x/3.),3.2)+pow(abs((vP.y-4.5)/4.5),3.2),.3125);
 if(vKind<.5&&vP.z>4.4&&mouth<1.)discard; // the cave mouth, cut smooth in the front face
 // white veins in three families, wobbled by the one noise look, and bubbles caught in rows while it froze
 vec2 q=abs(n.z)>.55?vP.xy:abs(n.x)>.55?vP.zy:vP.xz;
 float vein=0.;for(int i=0;i<3;i++){float fi=float(i);float f=fract(dot(q,vec2(.83-.31*fi,.55+.42*fi))*.30+nse*1.7+fi*2.3);vein+=exp(-pow((f-.5)*13.,2.))*(.5-.11*fi);}
 vec2 cell=vec2(q.x*.85+floor(q.y*1.15)*.5,q.y*1.15),id=floor(cell),f=fract(cell)-.5;float hh=hash(id+2.7);
 float bubble=(1.-smoothstep(.10,.17,length(f)))*step(.42,hh)*(1.-smoothstep(55.,110.,length(cameraPosition-vP)));
 vec3 deep=mix(vec3(.012,.045,.085),vec3(.035,.11,.16),clamp((vP.y+14.)/36.,0.,1.));
 vec3 key=vec3(.30,.48,.55)*pow(max(dot(n,normalize(vec3(-.55,.65,.75))),0.),1.6);
 vec3 rim=vec3(.16,.38,.42)*pow(1.-abs(dot(n,view)),3.);
 vec3 c=deep*(.55+.9*nse)+key*(.35+.65*nse)+rim;
 c+=vec3(.55,.68,.66)*vein*(.10+.30*max(dot(n,normalize(vec3(-.4,.6,.7))),0.));
 c+=vec3(.35,.55,.58)*bubble*.35;
 c+=her(vP,n)*vec3(.30,.42,.40);
 float caveGlow=uCave*(.55+.45*sin(uT*.6));
 if(vKind<.5){c+=vec3(.10,.42,.34)*caveGlow*exp(-abs(mouth-1.)*5.5)*step(3.5,vP.z); // light runs along the mouth's edge
  c+=vec3(.05,.22,.20)*caveGlow*exp(-mouth*mouth*1.4)*.6;}
 else if(vKind<1.5){float depth=vUv.x,ridge=.72+.28*sin(vUv.y*75.4+depth*7.);
  c=mix(vec3(.030,.13,.22),vec3(.008,.035,.085),depth)*ridge*(.7+.6*nse);
  c+=vec3(.12,.48,.38)*caveGlow*(exp(-depth*4.5)*.8+exp(-(1.-depth)*3.2)*.9)*ridge; // lit at the mouth and from the being at the back
  c+=vec3(.45,.60,.58)*vein*.16+her(vP,n)*vec3(.22,.34,.32);}
 else{c=vec3(.010,.055,.10)*(.6+.8*nse)+vec3(.06,.34,.26)*caveGlow*exp(-length(vP.xy-vec2(0.,3.6))*.42);
  c+=vec3(.40,.55,.52)*vein*.12;}
 if(uBlock<.004)discard;
 gl_FragColor=vec4(c*uBlock,uBlock);}`
