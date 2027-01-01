// The skin of the great one. uAlive 0: old alabaster between stone ribs, with lead lines. uAlive 1: the same lines carry light, and the windows are the stripes of our companion.
import {HER} from "./night-her.js"
import {BELL, SUMS} from "./night-mother-shape.js"

// Drawn once: a quarter of the way round (four windows), crown to rim. r: lines that fork on their way to the rim, g: a fine net, b: clouds, a: the pointed window.
export const BAKE = SUMS + /* glsl */`varying vec2 v;
float vn(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(vec2(mod(i.x,w),i.y)),hash(vec2(mod(i.x+1.,w),i.y)),f.x),mix(hash(vec2(mod(i.x,w),i.y+1.)),hash(vec2(mod(i.x+1.,w),i.y+1.)),f.x),f.y);}
float cloud(vec2 p,float w){return .5*vn(p,w)+.27*vn(p*2.+7.,w*2.)+.15*vn(p*4.+3.,w*4.)+.08*vn(p*8.+1.,w*8.);}
float cells(vec2 p,float w){vec2 i=floor(p),f=fract(p),best=vec2(0.),r0=vec2(0.);float d=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y)),c=vec2(mod(i.x+g.x,w),i.y+g.y),r=g+.1+.8*vec2(hash(c),hash(c+17.3))-f;float e=dot(r,r);if(e<d){d=e;best=g;r0=r;}}
  d=9.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){vec2 g=best+vec2(float(x),float(y)),c=vec2(mod(i.x+g.x,w),i.y+g.y),r=g+.1+.8*vec2(hash(c),hash(c+17.3))-f;if(dot(r-r0,r-r0)>1e-4)d=min(d,dot(.5*(r0+r),normalize(r-r0)));}
  return d;}
void main(){
  float s=v.y,x=v.x*4.,u=fract(x)*2.-1.,r=max(s,.04)*.196,wob=(cloud(vec2(x*2.,s*9.),8.)-.5),which=floor(x);
  float pin=1.-u*u,d=u+wob*.34*pin,w=.5,far=1.;
  for(int k=0;k<4;k++){float from=.20+.155*float(k)+.05*hash(vec2(which,float(k)+3.));d=abs(d)-w*ss(from,from+.24,s)*(1.+.25*wob);w*=.5;}
  float lw=mix(.0042,.0016,s),line=1.-smoothstep(lw*.45,lw*1.25,abs(d)*r);line*=ss(.10,.24,s);
  float halo=exp(-abs(d)*r*85.)*.35*ss(.10,.3,s);
  vec2 q=vec2(x*7.,s*34.)+vec2(0.,wob*1.2);float e=cells(q,28.);
  float mesh=(1.-smoothstep(.02,.07,e))*ss(.16,.4,s);
  float open=mix(.10,.66,ss(.12,.95,s+wob*.06)),flame=1.-smoothstep(open-.07,open+.03,abs(u)+wob*.10);flame*=ss(.14,.24,s+.05*pin);
  gl_FragColor=vec4(max(line,halo),mesh,cloud(vec2(x*4.,s*16.)+2.,16.),flame);}`
export const FLAT = "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}"

export const SKIN_VERT = BELL + /* glsl */`
varying vec3 vP,vN,vAround; varying vec2 vSA; varying float vQ;
// The cloth goes on below the scallops, and the fragments cut them out: so they are round however near one comes
void main(){ float s=mix(.004,1.,position.x),a=position.y*6.2831853; vec3 p=vec3(0.),ps=p,pa=p;
  for(int i=0;i<5;i++){ float d=i==0?0.:(i<3?1.:-1.),up=(i==1||i==3)?d:0.,S=clamp(s+.006*up,.002,1.),A=a+.008*(d-up); vec3 o=cloth(S,min(along(S,A),1.),A); if(i==0)p=o; ps+=o*up; pa+=o*(d-up); } // the place and its four neighbours
  vP=p; vN=normalize(cross(pa,ps)); vAround=normalize(pa); vSA=vec2(s,a); vQ=profile(s).z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`

export const SKIN_FRAG = SUMS + HER + /* glsl */`uniform float uMetre;
uniform sampler2D uBake; uniform float uAlive,uTime,uHeart,uHeartGlow,uGlow,uNear,uDusk,uCrown,uSleep,uLamp; uniform vec3 uEye,uRun,uRunGlow,uRunAt;
varying vec3 vP,vN,vAround; varying vec2 vSA; varying float vQ;
void main(){
  float a=vSA.y,w0=.915+.085*sqrt(abs(sin(a*16.))+1e-3),s=vSA.x/mix(1.,w0,ss(.7,1.,vSA.x/w0)),soft=min(fwidth(s),.02),cut=1.-smoothstep(1.-soft,1.+soft*.2,s); if(cut<.004)discard; float u=fract(a*2.5464791)*2.-1.,alive=uNear>.5?ss(0.,1.,uAlive*1.7-s*.7):1.;
  vec4 t=texture2D(uBake,vec2(a*.63661977,s));
  vec3 V=normalize(uEye-vP),N=normalize(vN);float facing=dot(N,V);if(facing<0.)N=-N;facing=abs(facing);
  float r=max(length(vP.xz),.02),far=(1.-abs(u))*.196*r;                                      // how far to the next rib, in the measure of the body
  float wide=mix(mix(.013,.015,s),mix(.020,.014,s),uAlive),rib=1.-smoothstep(wide*.72,wide,far),lip=exp(-sq((far-wide*1.05)/(wide*.30)));
  float round1=clamp(far/wide,0.,1.);vec3 Nr=normalize(N+vAround*sign(u)*-1.2*round1*rib);

  // the vault
  vec3 O=normalize(vec3(vP.x,vP.y*.7+.25,vP.z));float day=ss(-.75,1.,dot(O,normalize(vec3(-.55,.25,-.75))));
  vec3 dusk=mix(vec3(.016,.014,.055),vec3(.105,.155,.33),day)+vec3(.15,.045,.12)*sq(ss(.25,1.,dot(O,normalize(vec3(.75,.0,-.65)))));
  float cloud=.35+1.25*t.b;
  vec3 pane=dusk*cloud*cloud*(.62+.7*t.a)*(1.-.26*t.g)*(1.+.35*t.r)*uDusk*(.085+.44*exp(-sq((s-.40)/.17)))*(.55+.9*day);
  float mould=ss(.30,.75,t.r),bow=.15*pow(abs(1.-abs(u)),.62),tiers=s+bow-.47;tiers=min(abs(tiers),min(abs(tiers-.235),abs(tiers-.47)));
  float arch=1.-ss(.0045,.0075,tiers),sill=exp(-sq((tiers-.011)/.007)),round2=.55+.45*sat(dot(N,V));
  pane*=(1.-.55*sill)*round2*(.70+.55*exp(-sq(u/.55)));
  pane*=.55+.45*ss(.0,.10,far);
  vec3 up=normalize(vec3(0.,uCrown-.12,0.)-vP);float warm=sat(dot(Nr,up)*.6+.4)/(1.+7.*dot(vP-vec3(0.,uCrown-.05,0.),vP-vec3(0.,uCrown-.05,0.)));
  vec3 stone=vec3(.030,.026,.060)*(.5+1.1*sat(dot(Nr,normalize(vec3(-.6,.3,-.5)))))+vec3(.27,.145,.085)*warm*(.55+.7*uHeartGlow)+dusk*.5*pow(max(1.-sat(dot(Nr,V)),0.),3.);
  vec3 vault=mix(mix(mix(pane,stone*1.1+dusk*.10,mould*.55),stone*1.5+dusk*.16,arch),stone*(.22+1.05*sq(cos(1.35*round1))+.62*exp(-sq((round1-.66)/.085))-.25*exp(-sq((round1-.45)/.07)))*(1.-.40*exp(-sq((fract(s*30.)-.5)/.045))*ss(.16,.3,s)),rib)+vec3(.20,.17,.30)*lip*(.10+.28*day)*.5*uDusk;
  float beat=exp(-sq((s-uHeart)/.11))*uHeartGlow;
  vault+=vec3(1.,.46,.20)*beat*(.15*rib+.12*t.r+.012+.10*lip);
  // from outside, asleep: a light burns in her, and shows under the raised rim. Her outer skin is dark, with the sea's light on its shoulders
  vec3 fire=vec3(1.,.46,.17)*uLamp*uSleep; float door=ss(.50,.95,sin(a)),glow1=exp(-dot(vP.xz-vec2(0.,-.9),vP.xz-vec2(0.,-.9))*1.5);vault+=fire*(.03+.20*t.b*t.b+.20*rib+.12*t.r)*ss(.30,.85,s)*(1.-.55*ss(.85,1.,s))*(.22+1.5*glow1);
  vault+=fire*ss(.10,.60,s)*(.05+.16*t.b)*(.35+.65*glow1); // and the whole of the vault glows with it, softly

  // the living one
  float warmth=1./(1.+5.5*dot(vP-vec3(0.,.28,0.),vP-vec3(0.,.28,0.)));
  vec3 light=mix(vec3(.95,.16,.42),vec3(1.,.47,.18),ss(.12,.75,warmth));light=mix(light,vec3(.24,.36,1.),ss(.62,1.,s)*.75);
  vec3 stripe=mix(vec3(.10,.025,.26),vec3(.030,.055,.34),ss(.3,1.,s));
  float flesh=.45+.9*t.b,thin=pow(sat(1.-facing),2.5);
  vec3 body=mix(light*(.38+.75*warmth),stripe*(.50+.8*warmth),t.a*.95)*flesh;
  float brim=abs(t.a-.5)*2.;body+=vec3(1.,.42,.52)*(1.-brim*brim)*.20*(.4+warmth);
  vec3 runs=uRunGlow*exp(-vec3(sq((s-uRun.x)/.075),sq((s-uRun.y)/.075),sq((s-uRun.z)/.075)))*(.25+.75*smoothstep(vec3(.2),vec3(1.),.5+.5*cos(vec3(a)-uRunAt)));
  float run=runs.x+runs.y+runs.z;
  vec3 vein=mix(vec3(1.,.62,.34),vec3(.45,.66,1.),ss(.45,1.,s));
  body+=vein*(t.r*(.20+.30*warmth+1.5*run)+t.g*(.035+.40*run)+rib*(.16+.9*run)+.06*run);
  body+=mix(vec3(.85,.34,.70),vec3(.34,.50,1.),s)*thin*.42;
  float hem=ss(.955,.995,s);body+=vec3(.75,.72,1.)*hem*.55;
  body*=uGlow;
  float solid=(mix(.50,.66,t.a)+.30*thin)*mix(.45,1.,ss(.16,.42,s))+.25*t.r+.2*hem;solid=mix(solid,.80,uNear);
  vec3 X=normalize(vec3(vN.x,vN.y,vN.z));float over=.5+.5*X.y,sill2=exp(-sq(length(vP-vec3(0.,uCrown*-.15,1.15))/.42));
  vec3 shell=mix(vec3(.010,.010,.040),vec3(.060,.085,.215),over*over)*(.55+.75*t.b)*(1.-.35*t.a)+vec3(.10,.17,.42)*thin*.55+vec3(.16,.20,.46)*(rib*.16+t.r*.14)*(.3+over)+fire*(hem*(.07+.62*door)*(.30+1.1*t.b)+.16*door*sill2*(.4+.6*rib)+.02*ss(.7,1.,s));
  body=mix(body,shell,uSleep);
  vec3 c=mix(vault,body,alive)+her(vP*uMetre,Nr)*(mix(vec3(.17,.14,.21),vec3(.16),alive)*(.35+t.b+.5*t.r)+.22*rib);float k=mix(.985,sat(solid),alive)*(uNear>.5?1.:ss(.12,.75,uAlive)*mix(ss(.02,.40,facing),1.,ss(.6,1.,uAlive))); if(uNear<.5)k=mix(k,1.,uSleep);
  gl_FragColor=vec4(c,k*cut); }`
