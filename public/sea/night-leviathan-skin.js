// What the light does on the being: skin, lid and eye, wings, woods, houses, and what hangs from it or falls off it.
// One low sun behind it (S), one rose sky in front of it (F), and violet air over all that is far.
import {HER} from "./night-her.js"
export const BEND = `
uniform float uT,uBreath,uSwim,uPhase,uFly,uSleep;
vec3 lie(vec3 p,float k){float h=12.*exp(-sq(p.x/21.))*ss(-2.,7.,p.y),o=p.z>0.?1.5*exp(-sq(p.x/19.))*(1.-ss(-1.,10.,p.y)):0.;return p+k*vec3(0.,h,p.z*o);}
vec3 sway(vec3 p){
 float b=1.+(1.+1.6*uSleep)*uBreath*(.010+.012*exp(-sq((p.x+8.)/34.)));p.yz*=b;
 float t=ss(-22.,98.,p.x)*(1.-uSleep);p.y+=uSwim*sin(p.x*.040-uPhase)*t*9.;p.z+=uSwim*sin(p.x*.026-uPhase*.6+1.)*t*7.;return p;}
vec3 bend(vec3 p,float k){return sway(lie(p,k));}
`
const PUT = `varying vec3 vW;void put(vec3 p){vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
// The parts of a shared shader (night-join.js) only say what they want; last() does the long things once for all of them, for a phone writes out a function once for every call.
// Corners: the place gA of the being, bent by gK, and gB beside it; gS: so far to the side and up, turned to the lens. Dots: gPig, gN and gWet are lit, times gMul, and gAdd comes to it.
const LAST_VERT = `varying vec3 vW;uniform vec3 uUp;vec3 gA=vec3(0.),gB=vec3(0.),gS=vec3(0.);float gK=0.;
void last(){vec4 w=modelMatrix*vec4(bend(gA,gK)+gB,1.);if(gS.z>0.)w.xyz+=normalize(cross(uUp,normalize(cameraPosition-w.xyz)))*gS.x+uUp*gS.y;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
/** To be called after sharing(): the shared shader ends with last(). */
export const finish = (materials, ...which) => { for (const m of materials) for (const k of which) m[k] = m[k].replace(/\}\s*$/, "last(); }\n") }
const LIGHT = `
const vec3 S=vec3(.262,-.005,-.965);
const vec3 F=normalize(vec3(-.55,.78,.12)),L=normalize(vec3(.93,.02,.36));
vec3 shade(vec3 pig,vec3 N,vec3 V,float wet){
 float nv=abs(dot(N,V));vec3 c=pig*mix(vec3(.12,.09,.24),vec3(.42,.27,.46),N.y*.5+.5);
 float f=max(0.,dot(N,F)*.85+.15),g=max(0.,1.-nv);c+=pig*vec3(1.35,.72,.66)*f*sqrt(f);
 c+=vec3(1.9,.62,.30)*g*g*g*ss(-.35,.7,dot(N,L))*(.10+pig*3.);
 if(wet>.004)c+=vec3(1.15,.62,.55)*pow(max(0.,dot(N,normalize(F+V))),60.)*wet;
 return c;}
`
const LAST_FRAG = `vec3 gPig,gN,gAdd;float gWet=0.,gMul=1.,gAll=1.;void last(){gl_FragColor=vec4(shade(gPig,gN,normalize(cameraPosition-vW),gWet)*gMul+gAdd,gAll);}\n`
export const BODY_VERT = BEND + PUT + `attribute vec3 aLie,aLieN;attribute vec2 aLay;varying vec3 vP,vN;varying vec2 vL;void main(){vL=aLay;vP=position;vN=mix(normal,aLieN,uSleep);put(sway(mix(position,aLie,uSleep)));}`
// The body has two shaders: FACE_FRAG for the side of the head round the eye, which alone knows the eye and its lid, and BODY_FRAG for all the rest, which fills the picture as she comes to the gate.
// Places, the eye and its lid are worked out in numbers of 32 bits, colours and slopes in 16: for a phone that is half the work, and with the eye left out it has room for twice as many dots at a time.
// sq and ss are for 32 bits, mq and ms for 16.
const EYE = `uniform float uOpen,uPupil;uniform vec2 uGaze;uniform vec3 uE,uCam;
const float A=3.75,R=4.3;
float lower(float u){float k=u/A;return -1.30*(1.-k*k)+.10*sin(u*1.1+.7);}
float closed(float u){float k=u/A;return -1.02*(1.-k*k)+.10*sin(u*1.1+.7);}
float upper(float u){float k=clamp(u/A,-1.,1.),o=2.15*pow(max(0.,1.-k*k),.72)+.16*sin(u*.8+1.6);return mix(closed(u),o,uOpen);}
float low(float u){return mix(closed(u)-.02,lower(u),uOpen);}
vec3 mirrored(vec3 r){ // the whole dusk, as it stands in the wet round of the eye, and our companion in it
 float e=r.y+.10*r.x*r.x;float cloud=.5+.5*sin(r.x*7.+e*4.);
 vec3 c=mix(vec3(.55,.17,.27),vec3(.10,.045,.20),ss(.10,.75,e));
 c=mix(c,vec3(.030,.016,.070),1.-ss(-.10,.015,e+.05*(cloud-.5)));
 c+=vec3(1.75,.66,.25)*exp(-sq((e-.035)/.085))*(.35+.65*exp(-sq((r.x-.16)*1.5)));
 c+=vec3(4.2,2.3,1.1)*exp(-dot(vec2(r.x-.16,e-.075),vec2(r.x-.16,e-.075))*420.);
 c+=vec3(.34,.10,.12)*ss(.52,.75,cloud)*exp(-sq((e-.22)/.14));
 vec2 q=(r.xy-vec2(-.10,-.20))*vec2(1.,1.);float bell=ss(.085,.055,length(q*vec2(1.,1.25)))*ss(-.035,-.01,q.y);
 float arms=exp(-sq((q.x+.012*sin(q.y*50.))/.028))*ss(-.26,-.05,q.y)*step(q.y,0.)*(.5+.5*sin(q.x*260.+q.y*20.));
 c+=vec3(1.5,.36,1.05)*(bell*(.55+.45*sin(atan(q.x,q.y+.05)*14.))+arms*.7)+vec3(.30,.07,.24)*exp(-dot(q,q)*50.);
 return c;}
vec3 eyeball(vec3 o,vec3 d,float v,float hi,float lo,out float gloss){
 vec3 C=vec3(0.,.1,-R+.42);vec3 oc=o-C;float b=dot(oc,d),h=b*b-dot(oc,oc)+R*R;gloss=0.;if(h<0.)return vec3(.01,.012,.016);
 vec3 n=(oc+d*(-b-sqrt(h)))/R,g=normalize(vec3(uGaze,1.));
 float ca=dot(n,g);vec3 off=n-g*ca;float ra=length(off)*R/1.95;                     // 1 at the edge of the iris
 vec3 nn=normalize(n+off*1.35*(1.-ss(.75,1.15,ra)));
 vec3 rr=refract(d,nn,.74);float pl=R*.865;float t=(pl-dot(n*R,g))/min(-.2,dot(rr,g));vec3 q=n*R+rr*t;q-=g*dot(q,g);
 vec3 gx=normalize(cross(vec3(0.,1.,0.),g)),gy=cross(g,gx);vec2 i=vec2(dot(q,gx),dot(q,gy))/1.95;float r=length(i),an=atan(i.y,i.x)/6.2831853;
 // the iris: two layers of fibres over a deep ground, a ragged collar, a dark rim
 vec2 w=vec2(an*3.,r*.16);vec4 f1=texture2D(uRock,w.yx*vec2(1.,1.)+.13),f2=texture2D(uRock,vec2(r*.30+.4,an*7.)),f3=texture2D(uRock,vec2(r*.11+.7,an*13.));
 float fib=f2.x*.55+f3.x*.45,crypt=ss(.30,.62,f1.x);float ragged=uPupil+.018*(f2.x-.5);
 float collar=ragged+.17+.05*(f1.x-.5)*2.;
 vec3 gold=vec3(.56,.185,.018),moss=vec3(.120,.135,.030),deep=vec3(.014,.050,.046);
 vec3 c=mix(gold,moss,ss(collar-.02,collar+.17,r+.16*(fib-.5)));c=mix(c,deep,ss(.66,.95,r+.12*(f1.x-.5)));
 c*=.05+3.4*pow(max(fib,0.),3.8)*(.22+.98*crypt);c+=gold*.55*exp(-sq((r-collar)/.030))*(.3+fib);
 c*=.62+.75*clamp(.5+.55*dot(i,vec2(.35,-.75)),0.,1.);                             // light gathers opposite to where it enters
 c*=1.-.90*ss(.84,1.02,r);
 vec3 white=mix(vec3(.050,.040,.046),vec3(.028,.050,.052),f1.x)*(.6+.6*f2.x);c=mix(c,white,ss(.97,1.06,r));
 c=mix(c,vec3(.0035,.003,.007),1.-ss(ragged-.022,ragged+.022,r));
 vec3 rf=reflect(d,nn);float fr=.34+.66*pow(max(0.,1.-max(0.,-dot(d,nn))),3.);float dark=1.-ss(ragged-.03,ragged+.05,r);
 c+=mirrored(rf)*mix(.15,.80,dark)*fr*1.45;
 float sh=hi-v;c*=mix(.10,1.,ss(.0,.85,sh))*mix(.35,1.,ss(-.05,.45,v-lo));
 vec2 hl=vec2(dot(nn,normalize(vec3(-.46,.50,.73))),0.);gloss=pow(max(0.,hl.x),700.)*1.0+pow(max(0.,hl.x),26.)*.055;gloss*=ss(.1,.5,sh);
 return c*1.15;}
float folds(float u,float v,float n,float hi,float lo){ // the heavy skin round the lid, whose edges are at hi and lo
 float up=v-hi,dn=lo-v,x=u/A;float side=exp(-x*x*.55);
 float a=step(0.,up)*(.55*exp(-sq((up-.10)/.13))-.95*exp(-sq((up-.62-.5*(1.-uOpen)+.10*x)/.17))*(.35+.65*uOpen)+.30*sin(up*6.5+n*3.2+x)*exp(-up*.55));
 float b=step(0.,dn)*(.45*exp(-sq((dn-.10)/.12))-.55*exp(-sq((dn-.50)/.16))+.30*sin(dn*7.5+n*3.6-x)*exp(-dn*.50));
 return (a+b)*side;}
`
const bodyFrag = face => `varying vec3 vP,vW;varying mediump vec3 vN;varying vec2 vL;uniform mediump mat3 uTurn;uniform sampler2D uRock,uStones;uniform mediump float uBeat,uLit,uFar;
` + (face ? EYE : "") + `precision mediump float;
float mq(float x){return x*x;}float ms(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
` + LIGHT.replaceAll("ss(", "ms(").replaceAll("sq(", "mq(") + HER + `void main(){
 highp vec3 to=cameraPosition-vW;float dist=length(to);vec3 V=to/dist,n=normalize(vN);float top=ms(.42,.80,n.y),near=1.-ms(40.,120.,dist);highp vec2 st=vL;
` + (face ? ` highp vec2 e=vP.xy-uE.xy;float around=length(e/vec2(A,2.6));bool face=n.z>.2&&vP.z>0.&&around<2.4;
 if(face){highp float up=e.y-closed(e.x);st.y-=uOpen*ss(-.4,.5,up)*exp(-max(0.,up)*.32)*exp(-sq(sq(e.x/A)))*2.2;}
` : "") + ` vec4 a1=texture2D(uRock,mat2(.94,.34,-.34,.94)*st/vec2(13.,27.)),a2=texture2D(uRock,mat2(.90,-.44,.44,.90)*st/vec2(4.6,8.6)+.31),s1=texture2D(uStones,st/7.);
 vec2 g1=a1.yz-.5,g2=a2.yz-.5;vec3 G=vec3(g1*-2.99-g2*1.092,0.);float H=1.-(a1.x*.60+a2.x*.40);
 float patchy=max(ms(.50,.66,texture2D(uRock,st/61.+.17).w),ms(.35,.60,a1.w*.5${face ? "+.55*exp(-dot(e-vec2(-2.6,-4.4),(e-vec2(-2.6,-4.4))*vec2(.25,.5)))" : ""}))*(1.-top)${face ? "*ms(1.05,1.5,around)" : ""};
 float stone=ms(.02,.20,s1.x)*patchy;G.xy=mix(G.xy,(s1.yz-.5)*5.,stone*.8);
 vec2 g=(g1+g2*.8)*1.5;G=mix(G,vec3(g.x,0.,g.y),top);H=mix(H,a1.x*.5+a2.x*.5,top);
` + (face ? ` float crease=0.,mossy=0.,m2w=0.;highp float hi=0.,lo=0.;
 if(face){highp float f0=0.;highp vec2 df=vec2(0.);for(int i=0;i<32;i++){if(float(i)>2.5+uOpen*.1)break; // always three places, here and a little beside it; but a phone that could count them would write the folds out three times
   highp float u=e.x+(i==1?.03:0.),h=upper(u),l=low(u),f=folds(u,e.y+(i==2?.03:0.),a1.w,h,l);if(i==0){f0=f;hi=h;lo=l;}else if(i==1)df.x=f-f0;else df.y=f-f0;}
  G.xy*=mix(.45,1.,ms(.9,2.,around));G.xy+=df*20.6667;crease=f0;G.xy/=1.+.30*length(G.xy);
  highp float up=e.y-hi;vec4 m=texture2D(uRock,vec2(e.x,up)*vec2(.31,.24)+.2),m2=a1;m2w=m.x;mossy=ss(.42,.70,m2.w*.8+.45*exp(-sq((up-.26)/.22))-.06)*exp(-sq((up-.24)/.30))*exp(-six(e.x/A))*(.35+.65*ms(.3,.7,m.x));G.xy=mix(G.xy,(m.yz-.5)*3.,mossy*.7);}
` : "") + ` vec3 N=normalize(n-(G-n*dot(G,n))*mix(.35,1.,near));
 float sc=0.;if(${face ? "top<1." : "vP.x<-8.&&vP.x>-25.&&top<1."})sc=${face ? "exp(-sq((st.x+st.y*.35+27.3+.5*sin(st.y*.9)+.14*sin(st.y*3.7)+.5*(a1.w-.5))/(.05+.06*a2.w)))*ss(-7.5,-5.,st.y)*(1.-ss(3.5,5.5,st.y))+" : ""}exp(-sq((st.y+.22*st.x+11.2+.5*sin(st.x*.7))/.15))*ss(-24.,-21.,st.x)*(1.-ss(-13.,-9.,st.x));
 vec3 pig=mix(vec3(.016,.046,.060),vec3(.058,.140,.128),ms(.14,.55,H));pig=mix(pig,vec3(.085,.110,.115)*(.45+.9*s1.w),stone*.75);pig=mix(pig,vec3(.135,.165,.160),min(sc,1.)*.6*(1.-top));
 vec3 green=mix(vec3(.012,.040,.026),vec3(.058,.090,.034),H);float moss=max(top,ms(.55,.78,a1.w+.30*n.y)*.85${face ? "*ms(1.,1.9,around)" : ""});pig=mix(pig,green,moss);${face ? "pig=mix(pig,vec3(.030,.055,.020)*(.5+1.1*m2w),mossy);" : ""}
${face ? "" : ` if(top>0.&&vP.z>0.&&vP.x>-24.&&vP.x<46.)pig=mix(pig,vec3(.20,.14,.14),.8*top*(1.-ss(.22,.42,abs(vP.z-(4.6+1.5*sin(vP.x*.21+.6)+ss(4.,30.,vP.x)*1.6)+.25*(H-.5))))*ss(-24.,-22.,vP.x)*(1.-ss(38.,46.,vP.x)));
 pig*=1.-.52*ss(40.,59.,vP.x);
`} N=normalize(uTurn*N);float ao=mix(.38,1.12,ms(.12,.50,H));${face ? "ao*=1.-.55*clamp(-crease*1.3,0.,1.);" : ""}
 vec3 c=shade(pig,N,V,(1.-moss)*(.02+.20*ms(.5,.75,a2.w))*near)*ao+pig*her(vW,N)*1.6;
 c*=mix(.38,1.,ss(-13.,1.,vP.y));c=mix(c,mix(vec3(.11,.16,.25),vec3(.25,.33,.29),top)*(.68+.32*max(0.,dot(N,F))),uFar*.52);
` + (face ? ` if(face&&uOpen>.001){highp float aa=fwidth(e.y)*1.2+.004;float in1=ss(-aa,aa,hi-e.y)*ss(-aa,aa,e.y-lo)*step(abs(e.x),A);
  float rim=ss(.20,.06,e.y-hi)*step(hi,e.y)+ss(.17,.05,lo-e.y)*step(e.y,lo);rim*=uOpen*step(abs(e.x),A+.1);
  c=mix(c,vec3(.018,.026,.030)+vec3(.12,.050,.045)*pow(max(.5+.5*a2.x,0.),5.),rim*.8);
  if(in1>0.){highp float gl;highp vec3 ep=vec3(e,vP.z-uE.z),b=eyeball(uCam,normalize(ep-uCam),e.y,hi,lo,gl);b+=vec3(1.25,.92,.86)*gl;
   b+=vec3(.50,.22,.17)*ss(.06,.015,e.y-lo)*ms(.35,.8,a2.w)*ms(.3,.7,a1.w+.15);c=mix(c,b,in1);}}
` : ` // cliff windows
 if(vP.z>0.&&vP.y<-.8&&top<1.&&vP.x>-15.&&vP.x<76.){highp vec2 cell=vec2(vP.x/1.55,(vP.y+1.2*sin(vP.x*.09)+3.4)/2.1);highp float k=floor(cell.y);if(k>=-3.&&k<-.5){cell.x+=k*.37;highp float id=fract(sin(dot(floor(cell),vec2(12.9,78.2)))*437.5);if(id>=.5){highp vec2 f=(fract(cell)-.5)*vec2(1.55,2.1)-vec2((id-.5)*.7,0.);
  float d=length(f),fw=max(.11,dist*.0016),on=ss(-15.,-11.,vP.x)*(1.-ss(66.,76.,vP.x))*(1.-top);
  c+=vec3(2.6,1.15,.34)*on*(ms(fw*1.5,fw*.4,d)*min(1.,.0314600/(fw*fw))+.055*exp(-d*d*7.))*(.45+.7*fract(id*17.)+.5*uBeat*step(.75,id))*(1.+uFar*1.6);}}}
`) + ` gl_FragColor=vec4(c*uLit,1.);}`
export const BODY_FRAG = bodyFrag(false), FACE_FRAG = bodyFrag(true)
export const LASH_VERT = BEND + LAST_VERT + `
attribute vec4 aLash;attribute vec4 aTwig;uniform vec3 uE;uniform float uOpen;varying float vA,vL;
const float A=3.75;
void main(){ // aLash: u on the lid, length, lean, upper (1) or lower (0). aTwig: where it leaves the stem, its angle, its length, a number
 float u=aLash.x,k=u/A,c=-1.02*(1.-k*k)+.10*sin(u*1.1+.7),o=2.15*pow(max(0.,1.-k*k),.72)+.16*sin(u*.8+1.6),l=-1.30*(1.-k*k)+.10*sin(u*1.1+.7),up=aLash.w;
 float y=up>.5?mix(c,o,uOpen):mix(c-.02,l,uOpen);float t=position.x,w=position.y-.5,s=up>.5?-1.:1.,len=aLash.y*mix(.75,1.,uOpen);
 float wind=.05*sin(uT*.7+u*2.)*t;vec2 dir=normalize(vec2(aLash.z+k*.55*(up>.5?1.:1.),s));
 float st=aTwig.z>0.?aTwig.x:0.;float q=aTwig.z>0.?st:t;vec2 p=dir*len*q+vec2(k*.35*q*q*len+wind,s*-.0)+vec2(up>.5?.34*q*q*sin(u*7.+1.):.13*q*sin(q*4.+u*9.),up>.5?.22*q*q*(.5+.5*sin(u*23.)):0.)*len;
 float wd=.0135*(1.-.8*t);if(aTwig.z>0.){float an=aTwig.y;vec2 d2=vec2(dir.x*cos(an)-dir.y*sin(an),dir.x*sin(an)+dir.y*cos(an));p+=d2*len*aTwig.z*(t-.0)+vec2(0.,s)*.18*len*aTwig.z*t*t;wd=.0095*(1.-.75*t)*(1.2-st);dir=d2;}
 p+=vec2(-dir.y,dir.x)*w*2.*wd;vL=q;vA=ss(3.7,3.2,abs(u))*(up>.5?1.:ss(.25,.8,uOpen));
 gA=uE+vec3(u+p.x,y+p.y,up>.5?.40+.55*q:.40+.12*q);}`
export const LASH_FRAG = `varying vec3 vW;varying float vA,vL;void main(){gl_FragColor=vec4(mix(vec3(.006,.008,.016),vec3(.34,.125,.075),vL*vL*.8)*vA,vA);}`

export const WING_VERT = BEND + LAST_VERT + `
uniform float uSide,uPair,uFold,uFlap;varying vec3 vN;varying vec3 vS;varying float vC;
vec3 wing(float a,float v){
 float span=mix(44.,28.,uPair)*mix(.05,1.,uFold),chord=mix(36.,26.,uPair)*pow(max(0.,1.-pow(max(v,0.),1.35)),.90);
 float lead=mix(3.,36.,uPair)+mix(-3.,2.,uPair)*sin(v*2.4)+mix(34.,30.,uPair)*v*v*mix(.35,1.,uFold);
 float rib=abs(cos(v*v*3.+v*11.)),edge=-ss(.25,1.,a)*9.*(1.-rib)*(1.-rib)*uFold*(1.-v);
 float x=lead+a*chord+edge;
 float base=mix(-1.38,mix(.66,.38,uPair)+mix(.12,.12,uPair)*sin(uFlap-uPair*.9),uFold),tip=mix(.05,mix(.14,.14,uPair)*sin(uFlap-1.15-uPair*.9)+.2,uFold);
 float rx=x-12.;float root=15.*(1.-min(1.,rx*rx/2700.))*mix(.72,.93,uFold);
 float an=base+tip*v;float z=root*(1.-.3*v)+span*v*cos(an),y=mix(-1.6,-.2,uFold)+span*(v*sin(base)+tip*.62*v*v);
 y+=(sin(v*6.-uT*.8+a*3.)*.9+sin(a*9.-uT*1.1+v*4.)*.7*a)*v*uFold-3.*a*a*v*uFold-2.6*(1.-rib)*a*uFold*ss(0.,.2,v);
 y+=mix(1.5*sin(a*25.)*v,0.,uFold);z+=mix(1.1*cos(a*25.)*v,0.,uFold);
 return vec3(x,y,z*uSide);}
void main(){float a=position.x,v=position.y;vec3 p,along,across;
 for(int i=0;i<32;i++){if(float(i)>4.5+uFold*.1)break; // always five places; but a phone that could count them would write the wing out five times
  vec3 q=wing(i==1?a+.01:i==2?a-.01:a,i==3?min(.995,v+.01):i==4?max(0.,v-.01):v);if(i==0)p=q;else if(i==1)along=q;else if(i==2)along-=q;else if(i==3)across=q;else across-=q;}
 vec3 n=cross(along,across);
 vN=normalize(mat3(modelMatrix)*(n+vec3(0.,1e-4,0.)));vS=vec3(a,v,p.x);vC=uFold;gA=p;}`
export const WING_FRAG = `varying vec3 vW;
` + LIGHT + LAST_FRAG + `varying vec3 vN,vS;varying float vC;uniform sampler2D uRock;uniform float uBeat,uGlow,uPair;
float line(float x,float w){float d=.5-abs(fract(x)-.5);float aa=fwidth(x)*1.1;return (1.-ss(w,w+aa+.03,d))*(1.-ss(.25,.6,aa));}
void main(){
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float a=vS.x,v=vS.y;
 vec4 t=texture2D(uRock,vec2(a*.8,v*1.3)+uPair*.37),t2=texture2D(uRock,vec2(a*2.9,v*4.3));float wob=(t.w-.5)*.35;
 float m=(a-.20-.05*sin(v*5.))*(1.2-v*.6);float mid=exp(-sq(m/(.020*(1.3-v))));
 float side=a>.2?v*(13.+5.*v)-m*(5.6-2.*v)+wob:v*(13.+5.*v)+m*9.+wob;float own=.45+.55*fract(sin(floor(side+.5)*12.7+uPair)*43.7);float s1=line(side,.050*(1.05-.95*min(1.,abs(m)*1.2)));
 float rib=abs(cos(v*v*3.+v*11.));rib=sq(sq(rib))*ss(0.,.10,a);
 float s2=ss(.70,.92,t2.x)*.30;
 float veins=clamp(mid*.45+s1*.28*own+s2*.6+rib*.22,0.,1.);
 float along1=clamp(dot(-V,S),0.,1.);float through=.50+.50*pow(max(along1,0.),5.)+.75*exp(-sq((a-.62)/.42))*ss(.15,.45,v)*ss(1.,.5,v);
 float thin=.24+.76*ss(0.,.64,v);vec3 warm=mix(vec3(.19,.075,.085),vec3(.65,.26,.11),ss(.08,.55,v+.35*(t.w-.5)));warm=mix(warm,vec3(.51,.18,.27),clamp(ss(.60,1.,v)*.8+.6*ss(.72,1.,a),0.,1.));
 vec3 c=warm*through*thin*(.45+.75*t.w)*(1.-.32*veins)*uGlow*.80+vec3(.045,.025,.065)*thin;
 c+=vec3(.72,.27,.19)*(.23*exp(-sq((a-.99)/.014))+.42*exp(-sq(a/.013)))*uGlow;
 float o=ss(.1,.75,vC)*ss(.0,.26,v+.20*(t.w-.5));gAll=ss(0.,.03,v+.03-.03*o); // rock at the root, a skin that the sun shines through further out
 gPig=mix(vec3(.014,.042,.040),vec3(.052,.100,.060),t2.x);gN=normalize(N-vec3((t2.yz-.5)*1.6,0.));gWet=.1;gMul=.7*mix(.95,.5,ss(.1,.5,v)*vC)*(1.-o)*gAll;gAdd=c*o*gAll;}`

export const TREE_VERT = BEND + LAST_VERT + `
attribute vec3 aAt;attribute vec3 aTree;varying vec2 vU;varying float vK,vH;
void main(){bool on=aTree.y>15.;float h=aTree.x*(on?uSleep:1.);vec2 q=position.xy;gA=aAt;gK=on?0.:uSleep;gS=vec3((q.x-.5)*h*.98+(sin(uT*.55+aAt.x*.3)*.025-uFly*.05)*q.y*q.y*h,q.y*h,1.);
 float kind=mod(aTree.y,8.);vU=vec2((mod(kind,4.)+q.x)/4.,(1.-floor(kind/4.)+q.y)/2.);vK=aTree.z;vH=q.y;}`
export const TREE_FRAG = LIGHT + `varying vec3 vW;varying vec2 vU;varying float vK,vH;uniform sampler2D uTrees;uniform float uLit;
void main(){vec4 t=texture2D(uTrees,vU,-.6);if(t.a<.06)discard;float l=t.r/t.a;vec3 V=normalize(cameraPosition-vW);float dist=distance(cameraPosition,vW);
 vec3 pig=mix(vec3(.010,.032,.034),vec3(.050,.110,.060),vK*.6+.4*l);vec3 c=pig*(vec3(.34,.24,.52)*(.4+.8*vH)+vec3(1.9,.95,.85)*l*l*1.3);
 c+=vec3(.50,.14,.07)*pow(clamp(dot(-V,S),0.,1.),3.)*(1.-t.a)*.5+vec3(.20,.06,.05)*l*l*vH*.3;
 float a=ss(.12,.62,t.a);c*=uLit;gl_FragColor=vec4(c*a,a);}`

export const HOUSE_VERT = BEND + LAST_VERT + `attribute vec4 aWall;attribute vec3 aFoot;varying vec4 vQ;varying vec3 vN;uniform float uWarning;void main(){vQ=aWall;vN=normalize(mat3(modelMatrix)*normal);bool on=aFoot.y>900.;if(on&&uSleep<.5)return;gA=on?position:aFoot;gK=on?0.:uSleep;gB=position-gA;if(aWall.w>499.&&!on)gB.x+=gB.y*.16*uWarning*sin(uT*1.55);}`
export const HOUSE_FRAG = `varying vec3 vW;
` + LIGHT + LAST_FRAG + HER + `varying vec3 vN;varying vec4 vQ;uniform float uT,uBeat,uFar,uLit,uWarning,uGather;
void main(){vec3 N=normalize(vN);float id=vQ.w;
 float old=.78+.34*fract(sin(id*4.13)*73.7);vec3 pig=(vQ.z<.5?vec3(.13,.095,.075):vQ.z<1.5?vec3(.045,.033,.049):vec3(.073,.092,.103))*old;if(vQ.z>.5&&vQ.z<1.5)pig*=.74+.30*ss(.12,.77,fract(vQ.y*7.));
 gPig=pig;gN=N;gMul=uLit;vec3 c=pig*her(vW,N)*1.6*uLit;if(vQ.z<.5){vec2 p=vec2(vQ.x/.62,(vQ.y-.18)/.95);vec2 f=fract(p);float aa=min(.4,fwidth(p.x)*1.);float win=ss(.31-aa,.31+aa,f.x)*ss(.69+aa,.69-aa,f.x)*ss(.34-aa,.34+aa,f.y)*ss(.80+aa,.80-aa,f.y)*step(0.,p.y)*step(p.y,mod(id,1.)>.4?3.:1.);
  float who=fract(sin(floor(p.x)*5.1+id*9.7)*41.3);win*=.16+.76*who;float shut=ss(.2+.55*who,.32+.55*who,uGather);win*=mix(1.,.25+.75*step(.58,who),shut*(1.-ss(.10,.95,uBeat)));win*=1.-.75*(1.-ss(.02,.05+aa,abs(f.x-.5)))*(1.-ss(.05,.2,aa));
  win=clamp(win,0.,1.);gMul*=1.-win;c=mix(c,vec3(2.0,1.11,.46)*(.45+.70*who)*(.70+.30*f.y)*(1.+uFar*.45),win);c+=pig*vec3(1.1,.42,.12)*.5*(1.-vQ.y*.4);}
if(vQ.z>1.5)c+=pig*vec3(.30,.38,.44);if(vQ.z>2.5){gMul=0.;c=vec3(2.4,1.5,.74)*(.86+.14*sin(uT*1.55+id*.43));}
 gAdd=c;}`

// Warm halos: windows and the lantern that walks. aGlow: size, strength, its own number (9: the lantern).
export const GLOW_VERT = BEND + PUT + `attribute vec3 aAt;attribute vec3 aFoot;attribute vec3 aGlow;uniform vec3 uLamp;uniform float uOpen,uWarning;varying vec2 vU;varying float vS,vI,vF;
void main(){vF=1.;bool lamp=aGlow.z>98.,flat1=aGlow.z>19.&&!lamp;bool on=aFoot.y>900.;vec3 f=lamp?uLamp:on?aAt:aFoot,at=bend(f,on?0.:uSleep)+(lamp?f*0.:aAt-f);if(!on&&!lamp&&abs(aGlow.z-5.)<.01)at.x+=(aAt.y-f.y)*.16*uWarning*sin(uT*1.55);vec4 w=modelMatrix*vec4(at,1.);float d=distance(cameraPosition,w.xyz);w.xyz+=normalize(cameraPosition-w.xyz)*min(1.2,d*.05);if(flat1)w.xyz+=mat3(modelMatrix)*(vec3(position.x,position.y*.68,-position.y*.73)*aGlow.x*(.4+.6*uSleep));vec4 m=viewMatrix*w;float s=max(aGlow.x*length(modelMatrix[0].xyz),d*.0135);vF=1.+1.4*ss(70.,240.,d);vU=position.xy*2.-1.;if(!flat1)m.xy+=vU*s;if(on)m.xy*=step(.5,uSleep);vI=aGlow.z;bool gaze=aGlow.z>29.&&aGlow.z<31.;vS=(gaze?uOpen*ss(14.,60.,d):1.)*aGlow.y*min(1.,aGlow.x/s*1.9)*(lamp?1.:1.-.5*ss(60.,12.,d));vW=w.xyz;gl_Position=projectionMatrix*m;}`
export const GLOW_FRAG = `varying vec3 vW;varying vec2 vU;varying float vS,vI,vF;uniform float uT,uFar;void main(){float d=dot(vU,vU);float h=exp(-d*5.)-.0067;if(h<=0.)discard;float lamp=step(98.,vI);float f=.94+.06*sin(uT*3.1+vI*4.);
 float bright=exp(-d*mix(72.,130.,lamp)), ring=exp(-d*22.)-bright;float alpha=clamp(vS*f*(h*.06+ring*.34+bright*.86),0.,.92);vec3 c=mix(vec3(.34,.17,.12),vec3(1.0,.79,.45),bright)*(1.+.25*lamp);gl_FragColor=vec4(c*alpha,alpha);}`

// Everything that hangs or rises as a soft strip. aKind: 0 root, 1 falling water, 2 smoke.
export const HANG_VERT = BEND + LAST_VERT + `attribute vec3 aAt;attribute vec4 aHang;uniform float uWind;varying vec3 vQ;varying float vK;
void main(){float t=position.x,w=position.y-.5,len=aHang.x,wd=aHang.y,k=aHang.z,id=aHang.w;vec3 p=vec3(0.);float s=k>1.5?1.:-1.;
 p.y+=s*len*t*(1.-.35*uWind*t);p.x+=uWind*len*t*t*(k>1.5?1.5:.9)+(k<.5?sin(t*5.+id*9.)*.06*len*t:k<1.5?0.:(sin(t*5.-uT*.5+id*9.)*.11+sin(t*11.-uT*.8+id*5.)*.04+.16*t)*len*t);p.x+=k<.5?0.02*len*t*sin(uT*.5+id*7.):0.;
 float wide=k<.5?wd*(1.-.9*t):k<1.5?wd*(.7+1.6*t*t):wd*(.25+1.5*t);p.x+=w*2.*wide;vQ=vec3(w*2.,t,id);vK=k;gA=aAt;gK=uSleep;gB=p;}`
export const HANG_FRAG = LIGHT + `varying vec3 vW,vQ;varying float vK;uniform sampler2D uRock;uniform float uT;
void main(){float t=vQ.y,x=vQ.x,dist=distance(cameraPosition,vW);vec3 c;float a;
 if(vK<.5){c=vec3(.016,.022,.040)+vec3(.20,.060,.045)*sq(abs(x))*.5;a=1.-.5*t;}
 else if(vK<1.5){float f=texture2D(uRock,vec2(x*.10+vQ.z*.37,t*.8+uT*.11)).w*.6+texture2D(uRock,vec2(x*.24+vQ.z*.7,t*1.7+uT*.19)).x*.6;c=mix(vec3(.42,.20,.27),vec3(.26,.09,.17),t);a=(1.-x*x)*ss(.0,.10,t)*pow(max(0.,1.-t),1.1)*ss(.25,.75,f+.25*(1.-t))*.6;}
 else{float f=texture2D(uRock,vec2(x*.13+vQ.z*.31,t*.45-uT*.035)).w;c=vec3(.34,.15,.17);a=pow(max(0.,1.-x*x),1.5)*ss(0.,.06,t)*(1.-t)*ss(.25,.7,f)*.42;}
 gl_FragColor=vec4(c*a,a);}`

// What falls when the lid lifts: drops and small stones.
export const DROP_VERT = `varying vec3 vW;
attribute vec4 aDrop;uniform vec3 uE;uniform float uFall,uWarning,uT;varying vec2 vU;varying float vI,vA;
void main(){float u=aDrop.x,k=u/3.75,own=uFall-aDrop.y,t=max(0.,own);float y=mix(-1.,2.15*pow(max(0.,1.-k*k),.72),ss(0.,1.7,aDrop.y+.3));vI=aDrop.w;
 vec3 p=uE+vec3(u+(aDrop.z-.5)*t*.9,y-4.6*t*t,1.1+aDrop.z*1.2*min(1.,t*2.));vU=position.xy*2.-1.;float s=aDrop.w<.5?.014+.018*aDrop.z:.022+.06*aDrop.z*aDrop.z*aDrop.z;
 if(uFall<0.){t=fract(uT*.30+aDrop.y);float z=14.+16.*t;p=vec3(.7*sin(z*.3+.4)-2.2*ss(18.,30.,z)+(aDrop.z-.5)*.7,18.6-5.*t-10.*t*t,z);s=.035+.05*aDrop.z;}vec4 w=modelMatrix*vec4(p,1.);vec4 m=viewMatrix*w;float st=aDrop.w<.5?1.+min(3.5,t*5.):1.;m.xy+=vU*vec2(s,s*st);vW=w.xyz;vA=uFall<0.?step(.5,aDrop.w)*uWarning*ss(0.,.15,t)*(1.-ss(.84,1.,t)):step(0.001,own)*(1.-ss(1.3,1.9,t));gl_Position=projectionMatrix*m;}`
export const DROP_FRAG = `varying vec3 vW;varying vec2 vU;varying float vI,vA;void main(){float d=dot(vU,vU);if(d>1.||vA<=0.)discard;vec3 c=vI<.5?vec3(.08,.04,.07)+vec3(1.3,.7,.55)*exp(-dot(vU-vec2(-.3,.3),vU-vec2(-.3,.3))*9.)+vec3(.5,.2,.2)*ss(.5,1.,d):vec3(.014,.020,.028)*(1.+2.5*max(0.,vU.y-vU.x));float da=vA*ss(1.,.7,d);gl_FragColor=vec4(c*da,da);}`
