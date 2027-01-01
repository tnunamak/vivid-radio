// What the light does on the being: skin, lid and eye, wings, woods, houses, and what hangs from it or falls off it.
// One low sun behind it (S), one rose sky in front of it (F), and violet air over all that is far.
import {AIR} from "./night-leviathan-air.js"
export const BEND = `
uniform float uT,uBreath,uSwim,uPhase,uFly;
vec3 bend(vec3 p){
 float b=1.+uBreath*(.010+.012*exp(-pow((p.x+8.)/34.,2.)));p.yz*=b;
 float t=smoothstep(-22.,98.,p.x);p.y+=uSwim*sin(p.x*.040-uPhase)*t*9.;p.z+=uSwim*sin(p.x*.026-uPhase*.6+1.)*t*7.;return p;}
`
const PUT = `varying vec3 vW;void put(vec3 p){vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
const LIGHT = AIR + `
const vec3 F=normalize(vec3(-.62,.62,.48));
vec3 shade(vec3 pig,vec3 N,vec3 V,float wet){
 float nv=abs(dot(N,V));vec3 c=pig*mix(vec3(.12,.09,.24),vec3(.42,.27,.46),N.y*.5+.5);
 c+=pig*vec3(1.35,.72,.66)*pow(max(0.,dot(N,F)*.85+.15),1.5);
 c+=vec3(1.9,.62,.30)*pow(1.-nv,3.)*smoothstep(-.35,.7,dot(N,S))*(.10+pig*3.);
 c+=vec3(1.15,.62,.55)*pow(max(0.,dot(N,normalize(F+V))),60.)*wet;
 return c;}
`
export const BODY_VERT = BEND + PUT + `varying vec3 vP,vN;varying vec2 vC;void main(){vP=position;vN=normal;put(bend(position));vC=gl_Position.yw;}`
export const BODY_FRAG = LIGHT + `
varying vec3 vW,vP,vN;varying vec2 vC;uniform mat3 uTurn;uniform sampler2D uRock,uStones;uniform float uT,uBeat,uMist,uOpen,uPupil,uEyeNear,uStill;uniform vec2 uGaze;uniform vec3 uE,uCam;
const float A=3.75,R=4.3;
float lower(float u){float k=u/A;return -1.30*(1.-k*k)+.10*sin(u*1.1+.7);}
float closed(float u){float k=u/A;return -1.02*(1.-k*k)+.10*sin(u*1.1+.7);}
float upper(float u){float k=clamp(u/A,-1.,1.),o=2.15*pow(max(0.,1.-k*k),.72)+.16*sin(u*.8+1.6);return mix(closed(u),o,uOpen);}
float low(float u){return mix(closed(u)-.02,lower(u),uOpen);}
vec3 mirrored(vec3 r){ // the whole dusk, as it stands in the wet round of the eye, and our companion in it
 float e=r.y+.10*r.x*r.x;vec4 cl=texture2D(uRock,vec2(r.x*.21+.1,e*.55+.3));
 vec3 c=mix(vec3(.55,.17,.27),vec3(.10,.045,.20),smoothstep(.10,.75,e));
 c=mix(c,vec3(.030,.016,.070),1.-smoothstep(-.10,.015,e+.05*(cl.x-.5)));
 c+=vec3(1.75,.66,.25)*exp(-pow((e-.035)/.085,2.))*(.35+.65*exp(-pow((r.x-.16)*1.5,2.)));
 c+=vec3(4.2,2.3,1.1)*exp(-dot(vec2(r.x-.16,e-.075),vec2(r.x-.16,e-.075))*420.);
 c+=vec3(.34,.10,.12)*smoothstep(.52,.75,cl.x)*exp(-pow((e-.22)/.14,2.));
 vec2 q=(r.xy-vec2(-.10,-.20))*vec2(1.,1.);float bell=smoothstep(.085,.055,length(q*vec2(1.,1.25)))*smoothstep(-.035,-.01,q.y);
 float arms=exp(-pow((q.x+.012*sin(q.y*50.))/.028,2.))*smoothstep(-.26,-.05,q.y)*step(q.y,0.)*(.5+.5*sin(q.x*260.+q.y*20.));
 c+=vec3(1.5,.36,1.05)*(bell*(.55+.45*sin(atan(q.x,q.y+.05)*14.))+arms*.7)+vec3(.30,.07,.24)*exp(-dot(q,q)*50.);
 return c;}
vec3 eyeball(vec3 o,vec3 d,float u,float v,out float gloss){
 vec3 C=vec3(0.,.1,-R+.42);vec3 oc=o-C;float b=dot(oc,d),h=b*b-dot(oc,oc)+R*R;gloss=0.;if(h<0.)return vec3(.01,.012,.016);
 vec3 n=(oc+d*(-b-sqrt(h)))/R,g=normalize(vec3(uGaze,1.));
 float ca=dot(n,g);vec3 off=n-g*ca;float ra=length(off)*R/1.95;                     // 1 at the edge of the iris
 vec3 nn=normalize(n+off*1.35*(1.-smoothstep(.75,1.15,ra)));
 vec3 rr=refract(d,nn,.74);float pl=R*.865;float t=(pl-dot(n*R,g))/min(-.2,dot(rr,g));vec3 q=n*R+rr*t;q-=g*dot(q,g);
 vec3 gx=normalize(cross(vec3(0.,1.,0.),g)),gy=cross(g,gx);vec2 i=vec2(dot(q,gx),dot(q,gy))/1.95;float r=length(i),an=atan(i.y,i.x)/6.2831853;
 // the iris: two layers of fibres over a deep ground, a ragged collar, a dark rim
 vec2 w=vec2(an*3.,r*.16);vec4 f1=texture2D(uRock,w.yx*vec2(1.,1.)+.13),f2=texture2D(uRock,vec2(r*.30+.4,an*7.)),f3=texture2D(uRock,vec2(r*.11+.7,an*13.));
 float fib=f2.x*.55+f3.x*.45,crypt=smoothstep(.30,.62,f1.x);float ragged=uPupil+.018*(f2.x-.5);
 float collar=ragged+.17+.05*(f1.x-.5)*2.;
 vec3 gold=vec3(.56,.185,.018),moss=vec3(.120,.135,.030),deep=vec3(.014,.050,.046);
 vec3 c=mix(gold,moss,smoothstep(collar-.02,collar+.17,r+.16*(fib-.5)));c=mix(c,deep,smoothstep(.66,.95,r+.12*(f1.x-.5)));
 c*=.05+3.4*pow(fib,3.8)*(.22+.98*crypt);c+=gold*.55*exp(-pow((r-collar)/.030,2.))*(.3+fib);
 c*=.62+.75*clamp(.5+.55*dot(i,vec2(.35,-.75)),0.,1.);                             // light gathers opposite to where it enters
 c*=1.-.90*smoothstep(.84,1.02,r);
 vec3 white=mix(vec3(.050,.040,.046),vec3(.028,.050,.052),f1.x)*(.6+.6*f2.x);c=mix(c,white,smoothstep(.97,1.06,r));
 c=mix(c,vec3(.0035,.003,.007),1.-smoothstep(ragged-.022,ragged+.022,r));
 vec3 rf=reflect(d,nn);float fr=.34+.66*pow(1.-max(0.,-dot(d,nn)),3.);float dark=1.-smoothstep(ragged-.03,ragged+.05,r);
 c+=mirrored(rf)*mix(.15,.80,dark)*fr*1.45;
 float sh=upper(u)-v;c*=mix(.10,1.,smoothstep(.0,.85,sh))*mix(.35,1.,smoothstep(-.05,.45,v-low(u)));
 vec2 hl=vec2(dot(nn,normalize(vec3(-.46,.50,.73))),0.);gloss=pow(max(0.,hl.x),420.)*1.2+pow(max(0.,hl.x),26.)*.055;gloss*=smoothstep(.1,.5,sh);
 return c*1.15;}
float folds(float u,float v,float n){ // the heavy skin round the lid
 float up=v-upper(u),dn=low(u)-v,x=u/A;float side=exp(-x*x*.55);
 float a=step(0.,up)*(.55*exp(-pow((up-.10)/.13,2.))-.95*exp(-pow((up-.62-.5*(1.-uOpen)+.10*x)/.17,2.))*(.35+.65*uOpen)+.30*sin(up*6.5+n*3.2+x)*exp(-up*.55));
 float b=step(0.,dn)*(.45*exp(-pow((dn-.10)/.12,2.))-.55*exp(-pow((dn-.50)/.16,2.))+.30*sin(dn*7.5+n*3.6-x)*exp(-dn*.50));
 return (a+b)*side;}
void main(){
 vec3 V=normalize(cameraPosition-vW),n=normalize(vN);float dist=distance(cameraPosition,vW),top=smoothstep(.42,.80,n.y),near=1.-smoothstep(40.,120.,dist);
 vec2 e=vP.xy-uE.xy;float around=length(e/vec2(A,2.6));bool face=n.z>.2&&vP.z>0.&&around<2.4;
 vec2 st=vP.xy;float lidlift=0.;
 if(face){float up=e.y-closed(e.x);lidlift=uOpen*smoothstep(-.4,.5,up)*exp(-max(0.,up)*.32)*exp(-pow(e.x/A,4.));st.y-=lidlift*2.2;}
 vec4 a1=texture2D(uRock,st/vec2(23.,19.)),a2=texture2D(uRock,st/6.3+.31),s1=texture2D(uStones,st/11.);
 vec3 G=-vec3((a1.yz-.5)*2.6*1.15+(a2.yz-.5)*2.6*.42,0.);float H=1.-(a1.x*.60+a2.x*.40);
 float patchy=smoothstep(.50,.66,texture2D(uRock,st/61.+.17).w)*(1.-top)*smoothstep(1.15,1.7,around);
 float stone=smoothstep(.02,.20,s1.x)*patchy;G.xy=mix(G.xy,(s1.yz-.5)*5.,stone*.8);
 if(top>.01){vec4 t1=texture2D(uRock,vP.xz/17.),t2=texture2D(uRock,vP.xz/5.1+.4);vec2 g=((t1.yz-.5)+(t2.yz-.5)*.8)*1.5;G=mix(G,vec3(g.x,0.,g.y),top);H=mix(H,t1.x*.5+t2.x*.5,top);}
 float crease=0.,mossy=0.,m2w=0.;
 if(face){float w=a1.w,k=.03,f0=folds(e.x,e.y,w);G.xy*=mix(.45,1.,smoothstep(.9,2.,around));G.xy+=vec2(folds(e.x+k,e.y,w)-f0,folds(e.x,e.y+k,w)-f0)/k*.62;crease=f0;G.xy/=1.+.30*length(G.xy);
  float up=e.y-upper(e.x);vec4 m=texture2D(uRock,vec2(e.x,up)*vec2(.31,.24)+.2),m2=texture2D(uRock,vec2(e.x*.21,up*.5));m2w=m.x;mossy=smoothstep(.42,.70,m2.w*.8+.45*exp(-pow((up-.26)/.22,2.))-.06)*exp(-pow((up-.24)/.30,2.))*exp(-pow(e.x/A,6.))*(.35+.65*smoothstep(.3,.7,m.x));G.xy=mix(G.xy,(m.yz-.5)*3.,mossy*.7);}
 vec3 N=normalize(n-(G-n*dot(G,n))*mix(.35,1.,near));
 // an old pale scar or two
 float sc=exp(-pow((st.x+st.y*.35+34.+.8*sin(st.y*.9))/.16,2.))*smoothstep(-4.,-2.,st.y)*(1.-smoothstep(4.,6.,st.y))+exp(-pow((st.y+.22*st.x+11.2+.5*sin(st.x*.7))/.15,2.))*smoothstep(-24.,-21.,st.x)*(1.-smoothstep(-13.,-9.,st.x));
 vec3 pig=mix(vec3(.016,.046,.060),vec3(.058,.140,.128),smoothstep(.14,.55,H));pig=mix(pig,vec3(.15,.17,.19)*(.6+.8*s1.w),stone*.75);pig=mix(pig,vec3(.20,.22,.24),clamp(sc,0.,1.)*.5*(1.-top));
 vec3 green=mix(vec3(.012,.040,.026),vec3(.058,.090,.034),H);float moss=max(top,smoothstep(.55,.78,a1.w+.30*n.y)*.85*smoothstep(1.,1.9,around));pig=mix(pig,green,moss);pig=mix(pig,vec3(.030,.055,.020)*(.5+1.1*m2w),mossy);
 float way=top*step(0.,vP.z)*(1.-smoothstep(.22,.42,abs(vP.z-(4.6+1.5*sin(vP.x*.21+.6)+smoothstep(4.,30.,vP.x)*1.6)+.25*(H-.5))))*smoothstep(-24.,-22.,vP.x)*(1.-smoothstep(38.,46.,vP.x));pig=mix(pig,vec3(.20,.14,.14),way*.8);
 N=normalize(uTurn*N);float ao=mix(.38,1.12,smoothstep(.12,.50,H));ao*=1.-.55*clamp(-crease*1.3,0.,1.);
 vec3 c=shade(pig,N,V,(1.-moss)*(.02+.20*smoothstep(.5,.75,a2.w))*near)*ao;
 c*=mix(.24,1.,smoothstep(-13.,1.,vP.y));
 // rows of small lights, like the windows of a cliff town, or something older
 {float row=-1.6-2.2*floor((-vP.y-.5)/2.2)*1.,line=vP.y+1.2*sin(vP.x*.09)+3.4;float k=floor(line/2.1);vec2 cell=vec2(vP.x/1.55+k*.37,line/2.1);float id=fract(sin(dot(floor(cell),vec2(12.9,78.2)))*437.5);vec2 f=(fract(cell)-.5)*vec2(1.55,2.1)-vec2((id-.5)*.7,0.);
  float d=length(f),on=step(.50,id)*step(-3.,k)*step(k,-.5)*step(0.,vP.z)*smoothstep(-15.,-11.,vP.x)*(1.-smoothstep(66.,76.,vP.x))*(1.-top);float fw=max(.11,dist*.0016);
  c+=vec3(2.6,1.15,.34)*on*(smoothstep(fw*1.5,fw*.4,d)*min(1.,.11*.11/(fw*fw)*2.6)+.055*exp(-d*d*7.))*(.45+.7*fract(id*17.)+.5*uBeat*step(.75,id));}
 if(face&&uOpen>.001){float hi=upper(e.x),lo=low(e.x),aa=fwidth(e.y)*1.2+.004;float in1=smoothstep(-aa,aa,hi-e.y)*smoothstep(-aa,aa,e.y-lo)*step(abs(e.x),A);
  float rim=smoothstep(.20,.06,e.y-hi)*step(hi,e.y)+smoothstep(.17,.05,lo-e.y)*step(e.y,lo);rim*=uOpen*step(abs(e.x),A+.1);
  c=mix(c,vec3(.022,.034,.040)+vec3(.20,.085,.075)*pow(.5+.5*a2.x,5.),rim*.8);
  if(in1>0.){float gl;vec3 o=uCam;vec3 ep=vec3(e,vP.z-uE.z);vec3 b=eyeball(o,normalize(ep-o),e.x,e.y,gl);b+=vec3(1.25,.92,.86)*gl;
   b+=vec3(.50,.22,.17)*smoothstep(.06,.015,e.y-lo)*smoothstep(.35,.7,a2.x);c=mix(c,b,in1);}}
 c=far(c,vW,dist);c=mix(c,vec3(.060,.030,.100),uMist*smoothstep(.1,-1.05,vC.x/vC.y)*.80);
 gl_FragColor=vec4(c,1.);}
`
export const LASH_VERT = BEND + PUT + `
attribute vec4 aLash;attribute vec4 aTwig;uniform vec3 uE;uniform float uOpen;varying float vA,vL;
const float A=3.75;
void main(){ // aLash: u on the lid, length, lean, upper (1) or lower (0). aTwig: where it leaves the stem, its angle, its length, a number
 float u=aLash.x,k=u/A,c=-1.02*(1.-k*k)+.10*sin(u*1.1+.7),o=2.15*pow(max(0.,1.-k*k),.72)+.16*sin(u*.8+1.6),l=-1.30*(1.-k*k)+.10*sin(u*1.1+.7),up=aLash.w;
 float y=up>.5?mix(c,o,uOpen):mix(c-.02,l,uOpen);float t=position.x,w=position.y-.5,s=up>.5?-1.:1.,len=aLash.y*mix(.75,1.,uOpen);
 float wind=.05*sin(uT*.7+u*2.)*t;vec2 dir=normalize(vec2(aLash.z+k*.55*(up>.5?1.:1.),s));
 float st=aTwig.z>0.?aTwig.x:0.;float q=aTwig.z>0.?st:t;vec2 p=dir*len*q+vec2(k*.35*q*q*len+wind,s*-.0)+vec2(up>.5?.34*q*q*sin(u*7.+1.):.13*q*sin(q*4.+u*9.),up>.5?.22*q*q*(.5+.5*sin(u*23.)):0.)*len;
 float wd=.021*(1.-.85*t);if(aTwig.z>0.){float an=aTwig.y;vec2 d2=vec2(dir.x*cos(an)-dir.y*sin(an),dir.x*sin(an)+dir.y*cos(an));p+=d2*len*aTwig.z*(t-.0)+vec2(0.,s)*.18*len*aTwig.z*t*t;wd=.012*(1.-.8*t)*(1.2-st);dir=d2;}
 p+=vec2(-dir.y,dir.x)*w*2.*wd;vL=q;vA=smoothstep(3.7,3.2,abs(u))*(up>.5?1.:smoothstep(.25,.8,uOpen));
 put(bend(uE+vec3(u+p.x,y+p.y,up>.5?.40+.55*q:.40+.12*q)));}`
export const LASH_FRAG = `varying vec3 vW;varying float vA,vL;void main(){gl_FragColor=vec4(mix(vec3(.006,.008,.016),vec3(.10,.035,.030),vL*.6),vA);}`

export const WING_VERT = BEND + PUT + `
uniform float uSide,uPair,uFold,uFlap,uSpread;varying vec3 vN;varying vec3 vS;varying float vC;
vec3 wing(float a,float v){
 float span=mix(72.,37.,uPair)*mix(.06,1.,uFold),chord=mix(64.,44.,uPair)*pow(max(0.,1.-pow(v,1.55)),.82);
 float lead=mix(-20.,31.,uPair)+mix(-3.,2.,uPair)*sin(v*2.4)+mix(47.,38.,uPair)*v*v*mix(.35,1.,uFold);
 float edge=smoothstep(.55,1.,a)*(.9*sin(v*31.+uPair)+.6*sin(v*53.))*(.5+.5*uFold)*(1.-v);
 float x=lead+a*chord+edge;
 float base=mix(-1.38,mix(.20,.13,uPair)+mix(.34,.27,uPair)*sin(uFlap-uPair*.9),uFold),tip=mix(.05,mix(.42,.34,uPair)*sin(uFlap-1.15-uPair*.9)-.10,uFold);
 float rx=x-12.;float root=15.*(1.-min(1.,rx*rx/2700.))*mix(.72,.93,uFold);
 float an=base+tip*v;float z=root*(1.-.3*v)+span*v*cos(an),y=mix(-1.6,-.2,uFold)+span*(v*sin(base)+tip*.62*v*v);
 y+=(sin(v*6.-uT*.8+a*3.)*.9+sin(a*9.-uT*1.1+v*4.)*.7*a)*v*uFold-3.*a*a*v*uFold;
 y+=mix(1.5*sin(a*25.)*v,0.,uFold);z+=mix(1.1*cos(a*25.)*v,0.,uFold);
 return vec3(x,y,z*uSide);}
void main(){float a=position.x,v=position.y;vec3 p=wing(a,v);vec3 n=cross(wing(a+.01,v)-wing(a-.01,v),wing(a,min(.995,v+.01))-wing(a,max(0.,v-.01)));
 vN=normalize(mat3(modelMatrix)*(n+vec3(0.,1e-4,0.)));vS=vec3(a,v,p.x);vC=uFold;put(bend(p));}`
export const WING_FRAG = LIGHT + `
varying vec3 vW,vN,vS;varying float vC;uniform sampler2D uRock;uniform float uBeat,uGlow,uPair;
float vein(float x,float w){float d=abs(fract(x)-.5);float aa=fwidth(x);return 1.-smoothstep(w,w+aa*1.4+.02,.5-abs(d-0.)*1.+0.);}
float line(float x,float w){float d=.5-abs(fract(x)-.5);float aa=fwidth(x)*1.1;return (1.-smoothstep(w,w+aa+.03,d))*(1.-smoothstep(.25,.6,aa));}
void main(){
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float a=vS.x,v=vS.y,dist=distance(cameraPosition,vW);
 vec4 t=texture2D(uRock,vec2(a*.8,v*1.3)+uPair*.37),t2=texture2D(uRock,vec2(a*2.9,v*4.3));float wob=(t.w-.5)*.35;
 float m=(a-.20-.05*sin(v*5.))*(1.2-v*.6);float mid=exp(-pow(m/(.020*(1.3-v)),2.));
 float side=a>.2?v*11.-m*(5.2-2.*v)+wob:v*11.+m*9.+wob;float s1=line(side,.050*(1.05-.95*min(1.,abs(m)*1.2)));
 float s2=smoothstep(.70,.92,t2.x)*.40,s3=smoothstep(.72,.92,texture2D(uRock,vec2(a*6.1,v*9.)).x)*.22;
 float veins=clamp(mid+s1*.8+s2+s3,0.,1.);
 float along1=clamp(dot(-V,S),0.,1.);float through=.50+.50*pow(along1,5.)+.75*exp(-pow((a-.62)/.42,2.))*smoothstep(.15,.45,v)*smoothstep(1.,.5,v);
 float thin=smoothstep(.0,.35,v)*.65+.35;vec3 warm=mix(vec3(.50,.075,.045),vec3(1.05,.34,.055),smoothstep(.08,.55,v+.35*(t.w-.5)));warm=mix(warm,vec3(.62,.13,.17),clamp(smoothstep(.60,1.,v)*.8+.6*smoothstep(.72,1.,a),0.,1.));
 vec3 c=warm*through*thin*(.45+.75*t.w)*(1.-.74*veins)*uGlow*.80+vec3(.030,.022,.055);
 c+=vec3(1.,.36,.16)*(.34*exp(-pow((a-.99)/.014,2.))+.42*exp(-pow(a/.013,2.)))*uGlow;
 vec3 rock=shade(mix(vec3(.014,.042,.040),vec3(.052,.100,.060),t2.x),normalize(N-vec3((t2.yz-.5)*1.6,0.)),V,.1)*.7;
 rock*=mix(.95,.5,smoothstep(.1,.5,v)*vC);float o=smoothstep(.1,.75,vC)*smoothstep(.0,.26,v+.20*(t.w-.5));c=mix(rock,c,o);
 float al=mix(1.,mix(.93,.80,thin),o)*smoothstep(0.,.03,v+.03-.03*o);
 gl_FragColor=vec4(far(c,vW,dist),al);}`

export const TREE_VERT = BEND + PUT + `
attribute vec3 aAt;attribute vec3 aTree;varying vec2 vU;varying float vK,vH;uniform vec3 uUp;
void main(){float h=aTree.x;vec3 w=(modelMatrix*vec4(bend(aAt),1.)).xyz;vec3 to=normalize(cameraPosition-w),side=normalize(cross(uUp,to));vec2 q=position.xy;
 float sway=(sin(uT*.55+aAt.x*.3)*.025-uFly*.05)*q.y*q.y;w+=side*((q.x-.5)*h*.98+sway*h)+uUp*q.y*h;vW=w;
 vU=vec2((mod(aTree.y,4.)+q.x)/4.,(1.-floor(aTree.y/4.)+q.y)/2.);vK=aTree.z;vH=q.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const TREE_FRAG = LIGHT + `varying vec3 vW;varying vec2 vU;varying float vK,vH;uniform sampler2D uTrees;
void main(){vec4 t=texture2D(uTrees,vU,-.6);if(t.a<.06)discard;float l=t.r/t.a;vec3 V=normalize(cameraPosition-vW);float dist=distance(cameraPosition,vW);
 vec3 pig=mix(vec3(.010,.032,.034),vec3(.050,.110,.060),vK*.6+.4*l);vec3 c=pig*(vec3(.34,.24,.52)*(.4+.8*vH)+vec3(1.9,.95,.85)*l*l*1.3);
 c+=vec3(.50,.14,.07)*pow(clamp(dot(-V,S),0.,1.),3.)*(1.-t.a)*.5+vec3(.20,.06,.05)*l*l*vH*.3;
 float a=smoothstep(.12,.62,t.a);gl_FragColor=vec4(far(c,vW,dist),a);}`

export const HOUSE_VERT = BEND + PUT + `attribute vec4 aWall;varying vec4 vQ;varying vec3 vN;void main(){vQ=aWall;vN=normalize(mat3(modelMatrix)*normal);put(bend(position));}`
export const HOUSE_FRAG = LIGHT + `varying vec3 vW,vN;varying vec4 vQ;uniform float uT,uBeat;
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float dist=distance(cameraPosition,vW),id=vQ.w;
 vec3 pig=vQ.z<.5?vec3(.095,.062,.078):vQ.z<1.5?vec3(.032,.028,.050):vec3(.13,.10,.12);if(vQ.z>.5&&vQ.z<1.5)pig*=.75+.35*step(.5,fract(vQ.y*7.));
 vec3 c=shade(pig,N,V,0.);if(vQ.z<.5){vec2 p=vec2(vQ.x/.62,(vQ.y-.18)/.95);vec2 f=fract(p);float aa=min(.4,fwidth(p.x)*1.);float win=smoothstep(.31-aa,.31+aa,f.x)*smoothstep(.69+aa,.69-aa,f.x)*smoothstep(.34-aa,.34+aa,f.y)*smoothstep(.80+aa,.80-aa,f.y)*step(0.,p.y)*step(p.y,mod(id,1.)>.4?3.:1.);
  win*=.55+.55*fract(sin(floor(p.x)*5.1+id*9.7)*41.3);win*=1.-.75*(1.-smoothstep(.02,.05+aa,abs(f.x-.5)))*(1.-smoothstep(.05,.2,aa));
  c=mix(c,vec3(3.1,1.35,.40)*(.93+.07*sin(uT*2.3+id*5.)),clamp(win,0.,1.));c+=pig*vec3(1.1,.42,.12)*.5*(1.-vQ.y*.4);}
 gl_FragColor=vec4(far(c,vW,dist),1.);}`

// Warm halos: windows and the lantern that walks. aGlow: size, strength, its own number (9: the lantern).
export const GLOW_VERT = BEND + PUT + `attribute vec3 aAt;attribute vec3 aGlow;uniform vec3 uLamp;varying vec2 vU;varying float vS,vI;
void main(){bool lamp=aGlow.z>8.5;vec3 at=bend(lamp?uLamp:aAt);vec4 w=modelMatrix*vec4(at,1.);float d=distance(cameraPosition,w.xyz);w.xyz+=normalize(cameraPosition-w.xyz)*min(1.2,d*.05);vec4 m=viewMatrix*w;float s=max(aGlow.x,d*.0135);vU=position.xy*2.-1.;m.xy+=vU*s;vI=aGlow.z;vS=aGlow.y*min(1.,aGlow.x/s*1.9)*(lamp?1.:1.-.5*smoothstep(60.,12.,d));vW=w.xyz;gl_Position=projectionMatrix*m;}`
export const GLOW_FRAG = `varying vec3 vW;varying vec2 vU;varying float vS,vI;uniform float uT;void main(){float d=dot(vU,vU);float h=exp(-d*5.)-.0067;if(h<=0.)discard;float lamp=step(8.5,vI);float f=.94+.06*sin(uT*3.1+vI*4.);
 vec3 c=vec3(1.5,.58,.15)*h*.42+lamp*vec3(4.5,2.5,1.)*exp(-d*85.);gl_FragColor=vec4(c*vS*f,0.);}`

// Everything that hangs or rises as a soft strip. aKind: 0 root, 1 falling water, 2 smoke.
export const HANG_VERT = BEND + PUT + `attribute vec3 aAt;attribute vec4 aHang;uniform float uWind;varying vec3 vQ;varying float vK;
void main(){float t=position.x,w=position.y-.5,len=aHang.x,wd=aHang.y,k=aHang.z,id=aHang.w;vec3 p=bend(aAt);float s=k>1.5?1.:-1.;
 p.y+=s*len*t*(1.-.35*uWind*t);p.x+=uWind*len*t*t*(k>1.5?1.5:.9)+(k<.5?sin(t*5.+id*9.)*.06*len*t:k<1.5?0.:sin(t*4.-uT*.5+id)*.10*len*t);p.x+=k<.5?0.02*len*t*sin(uT*.5+id*7.):0.;
 float wide=k<.5?wd*(1.-.9*t):k<1.5?wd*(.7+1.6*t*t):wd*(.25+1.5*t);p.x+=w*2.*wide;vQ=vec3(w*2.,t,id);vK=k;put(p);}`
export const HANG_FRAG = LIGHT + `varying vec3 vW,vQ;varying float vK;uniform sampler2D uRock;uniform float uT;
void main(){float t=vQ.y,x=vQ.x,dist=distance(cameraPosition,vW);vec3 c;float a;
 if(vK<.5){c=vec3(.016,.022,.040)+vec3(.20,.060,.045)*pow(abs(x),2.)*.5;a=1.-.5*t;}
 else if(vK<1.5){float f=texture2D(uRock,vec2(x*.10+vQ.z*.37,t*.8+uT*.11)).w*.6+texture2D(uRock,vec2(x*.24+vQ.z*.7,t*1.7+uT*.19)).x*.6;c=mix(vec3(.42,.20,.27),vec3(.26,.09,.17),t);a=(1.-x*x)*smoothstep(.0,.10,t)*pow(1.-t,1.1)*smoothstep(.25,.75,f+.25*(1.-t))*.6;}
 else{float f=texture2D(uRock,vec2(x*.13+vQ.z*.31,t*.45-uT*.035)).w;c=vec3(.42,.23,.38);a=pow(1.-x*x,1.5)*smoothstep(0.,.06,t)*(1.-t)*smoothstep(.25,.7,f)*.42;}
 gl_FragColor=vec4(far(c,vW,dist),a);}`

// What falls when the lid lifts: drops and small stones.
export const DROP_VERT = BEND + PUT + `attribute vec4 aDrop;uniform vec3 uE;uniform float uFall;varying vec2 vU;varying float vI,vA;
void main(){float u=aDrop.x,k=u/3.75,own=uFall-aDrop.y,t=max(0.,own);float y=mix(-1.,2.15*pow(max(0.,1.-k*k),.72),smoothstep(0.,1.7,aDrop.y+.3));vI=aDrop.w;
 vec3 p=uE+vec3(u+(aDrop.z-.5)*t*.9,y-4.6*t*t,1.1+aDrop.z*1.2*min(1.,t*2.));vU=position.xy*2.-1.;float s=aDrop.w<.5?.014+.020*aDrop.z:.03+.09*aDrop.z*aDrop.z;
 vec4 w=modelMatrix*vec4(bend(p),1.);vec4 m=viewMatrix*w;float st=aDrop.w<.5?1.+min(3.5,t*5.):1.;m.xy+=vU*vec2(s,s*st);vW=w.xyz;vA=step(0.001,own)*(1.-smoothstep(1.3,1.9,t));gl_Position=projectionMatrix*m;}`
export const DROP_FRAG = `varying vec3 vW;varying vec2 vU;varying float vI,vA;void main(){float d=dot(vU,vU);if(d>1.||vA<=0.)discard;vec3 c=vI<.5?vec3(.08,.04,.07)+vec3(1.3,.7,.55)*exp(-dot(vU-vec2(-.3,.3),vU-vec2(-.3,.3))*9.)+vec3(.5,.2,.2)*smoothstep(.5,1.,d):vec3(.020,.035,.050)*(1.+2.5*max(0.,vU.y-vU.x));gl_FragColor=vec4(c,vA*smoothstep(1.,.7,d));}`
