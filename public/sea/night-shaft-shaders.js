// The stone, the air, the stair and the walker of the shaft, and the round tower it stands in when it is a place in the sea. Lengths: the shaft is ten wide from axis to wall, a storey is 5.5 high.
import {HER} from "./night-her.js"
export const R = 10, STOREY = 5.5, ARCHES = 18, TURN = 64, RISE = 30 / TURN, ANGLE = Math.PI * 2 / TURN
// The tower: its foot is at uGround. Six storeys, and over them the crown of open arches. The door: half its width, where its arch begins, and how far the stones of its frame reach
export const TALL = 40.2, ROOF = 34.6, DOOR = 2.5, SPRING = 4.5, FRAME = .7, LAMP = [0, 8.35, 14.1]
// Seen from outside, the great spiral is wound closer from this height over the ground: so much of its rise is left
export const COIL = 40.5, CLOSE = .22

// Where a step of the stair is: on the wall, or free in the great spiral. night-shaft.js keeps the same sums for the walker.
const PLACE = `
uniform float uLoose, uCam, uSR, uSpin;
float heavy(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
float far(float y){ return clamp(log(max(y-uCam,6.)/6.)/3.,0.,1.3); }
float freeOf(float s){ return (uLoose-1.1*far(s*${RISE}))/2.1; }
`
// The hours. 0 gold noon, 1 blue dusk, 2 black night, 3 rose dawn, and round again.
const HOURS=`
uniform float uBase;
float hourOf(float n){float y=n*${STOREY}+2.7,m=n-uBase,q=min(1.,far(y)),k=heavy((uLoose-.1-.7*(1.-q))/mix(4.6,2.7,q));float was=3.-ease(.2,2.,m)-ease(10.2,12.4,m)-ease(13.8,16.,m),then=6.-ease(3.2,5.,m)-ease(5.6,7.8,m)-.8*ease(13.,18.,m);then+=min(.95,6.-then)*heavy((uLoose-4.6-1.2*q)/6.5);return mix(was,then,k);
}
float hushOf(float n){ float y=n*${STOREY}+2.7,q=min(1.,far(y)),k=clamp((uLoose-.1-.7*(1.-q))/mix(4.6,2.7,q),0.,1.); return 1.-.74*sin(3.14159*k)*(1.-ease(.25,.6,q));
}
vec3 pick(float p,vec3 a,vec3 b,vec3 c,vec3 d){p=mod(p,4.); float i=floor(p),f=ease(.22,.78,p-i);vec3 x=i<1.?a:i<2.?b:i<3.?c:d,y=i<1.?b:i<2.?c:i<3.?d:a; return mix(x,y,f);
}
vec3 stoneOf(float p){ return pick(p,vec3(.34,.165,.045),vec3(.026,.049,.115),vec3(.0068,.0115,.032),vec3(.070,.027,.040)); }
vec3 lowSky(float p){ return pick(p,vec3(1.5,.80,.26),vec3(.27,.25,.42),vec3(.030,.066,.18),vec3(.62,.25,.18)); }
vec3 highSky(float p){ return pick(p,vec3(.60,.36,.15),vec3(.034,.082,.25),vec3(.005,.011,.048),vec3(.20,.07,.16)); }
float nightOf(float p){ p=mod(p,4.); return ease(1.35,1.8,p)*(1.-ease(2.35,2.9,p)); }
`
// The air between us and the stone, and the far light at the end of the shaft.
const AIR = `
uniform vec3 uEye,uLamp,uKeep;uniform float uGlow,uLampI,uDrift,uOpen,uGround,uTop;uniform vec4 uHerAt,uHerLight;
float ray1(float x){return .5+.5*sin(x);}
vec3 herL(vec3 p,vec3 n){vec3 d=uHerAt.xyz-p;float r=dot(d,d),k=1./(1.+r*uHerLight.w);return uHerLight.rgb*max(dot(n,d)*inversesqrt(r+1e-4)+.08,0.)/1.08*k*sqrt(k);}
vec3 air(vec3 c,vec3 p,vec3 stone,float g){
  vec3 d=p-uEye;float l=length(d),a=acos(clamp(d.y/l,-1.,1.)),o=mix(.16,1.,uOpen); l=max(1.,l-max(0.,length(uEye.xz)-10.)); // only the air inside the walls
  float f=1.-exp(-l*l/17500.);vec3 light=vec3(1.5,1.08,.66);
  c=c*mix(.72,1.2,ease(12.,45.,l))+light*stone*uGlow*.9*max(0.,1.-stone.r*2.6)*ease(25.,75.,l)*o;
  c=mix(c,mix(stone*1.5+.03,light,ease(50.,190.,l)),f*g*o);
  float w=atan(d.z,d.x),beam=ray1(w*3.+uDrift)*ray1(w*7.-uDrift*1.7+1.)*.6+ray1(w*13.+uDrift*2.3+2.)*ray1(w*5.-uDrift+4.)*.5;
  return c+g*light*uGlow*o*(1.-exp(-l*l/1500.))*(1.1*exp(-a*17.)+.07*exp(-a*5.)+.34*beam*beam*exp(-a*4.2));
}
vec3 lampOn(vec3 p,vec3 n){vec3 d=uLamp-p;float q=dot(d,d);return vec3(1.,.47,.13)*uLampI*(.35+.65*max(0.,dot(n,d)/sqrt(q+.01)))/(1.+q*.16+q*q*.006);}
vec3 keepOn(vec3 p,vec3 n){vec3 d=uKeep-p;float q=dot(d,d);return vec3(1.,.52,.19)*(.3+.7*max(0.,dot(n,d)/sqrt(q+.01)))*1.5/(1.+q*.05+q*q*.0009);}
// nothing of the shaft stands in the door, below the ground or over the roof
bool away(vec3 p){float y=p.y-uGround;return y<0.||y>uTop||p.z>0.&&abs(p.x)<2.95&&(y<4.5||length(vec2(p.x,y-4.5))<2.95);}
`
const NOISE=`
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float cloud(vec2 p){ return noise(p)*.66+noise(p*2.6+7.)*.34; }
`
const HEAD = "precision highp float;\nfloat ease(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }\n"

export const WALL_VERT = `varying vec3 vP; uniform float uCam; void main(){ vP=vec3(position.x,position.y+uCam,position.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const WALL_FRAG=HEAD + `varying vec3 vP;uniform float uTime,uSunAz;` + PLACE + HOURS + AIR + NOISE + `
const float W=${(Math.PI * 2 * R / ARCHES).toFixed(5)};float arch(vec2 q){ float d=q.y<2.75?abs(q.x)-1.02:length(q-vec2(0.,2.75))-1.02;return max(d,.55-q.y);}
void main(){
  if(away(vP))discard;
  float ph=atan(vP.z,vP.x),a=ph/6.2831853*${ARCHES}.,cell=floor(a),n=floor(vP.y/${STOREY}),v=vP.y-n*${STOREY};float dy=vP.y-uGround;
  vec2 q=vec2((a-cell-.5)*W,v);vec3 rd=normalize(vP-uEye),er=vec3(cos(ph),0.,sin(ph)),et=vec3(-sin(ph),0.,cos(ph));float out1=max(.05,dot(rd,er));vec2 slope=clamp(vec2(dot(rd,et),rd.y)/out1,vec2(-2.),vec2(2.));float p=hourOf(n),l=length(vP-uEye),px=l*.0021,d=arch(q),night=nightOf(p);vec3 stone=stoneOf(p),low=lowSky(p),high=highSky(p),c;
  float grain=noise(vec2(a*W,vP.y)*vec2(1.3,2.2))*.6;grain+=l<45.?noise(vec2(a*W,vP.y)*6.)*.4:.2;float under=ease(4.9,2.9,v),frame=ease(.36+px,.36,d),groove=ease(.07+px,.0,abs(d-.42));c=stone*(.52+.5*under)*(.84+.3*grain);c=mix(c,stone*(1.32+.2*grain)*(.62+.4*under),frame*.85)*(1.-.45*groove);float course=abs(fract(v*1.35)-.5)*2.;c*=1.-.13*ease(1.-px*3.-.06,1.,course)*(1.-frame);c+=low*stone*.9*exp(-max(d,0.)*1.9)*(1.-night);
  float in1=ease(px*.6,-px*.6,d)*mix(1.,.55,ease(45.,95.,l));if(in1>0.){    float hit=1.;if(arch(q+slope*.85)>0.) for(int i=1;i<=5;i++){ float k=float(i)/5.;if(arch(q+slope*.85*k)>0.){ hit=k-.1;break;} }
  vec2 o=q+slope*.85;float e=clamp((q.y+slope.y*.85-.5)/3.6,0.,1.2);float az=mod(atan(rd.z,rd.x)-uSunAz+3.14159,6.2831853)-3.14159;vec2 far2=vec2(a*W*.55+slope.x*2.2,n*3.1+q.y*.55+slope.y*.25);vec3 s=mix(low,high,ease(.05,1.05,e));float cl=ease(.46,.78,cloud(far2*vec2(.55,1.25)+vec2(uTime*.035,0.)));s=mix(s,mix(low*1.35,high*1.1,.35),cl*.75*(1.-night*.6));vec2 st=far2*3.2;vec2 sc=floor(st);float sh=hash(sc+17.);vec2 so=fract(st)-vec2(.3+.4*hash(sc+3.),.3+.4*hash(sc+9.));float dim=ease(.6,1.5,mod(p,4.))*(1.-ease(2.3,2.8,mod(p,4.)));s+=vec3(.9,.95,1.2)*step(.66,sh)*ease(.06+px*1.5,.01,length(so))*dim*(.6+.5*sin(uTime*1.7+sh*40.));vec2 sun=vec2(az*9.,(q.y-1.35+slope.y*.1));float sd=length(sun);s+=vec3(2.6,1.35,.42)*(ease(.46,.40,sd)+.35*exp(-sd*1.5))*(1.-dim);float home=step(.62+.2*(1.-ease(3.,5.,n-uBase)),hash(vec2(mod(cell,${ARCHES}.),n)+5.))*night;float bars=max(ease(.07+px,.05,abs(q.x)),ease(.06+px,.04,abs(q.y-2.55)));vec3 warm=mix(vec3(.50,.15,.030),vec3(1.5,.74,.24),exp(-dot(q-vec2(.1,1.3),q-vec2(.1,1.3))*.95))*(1.-.75*bars)*(.93+.07*sin(uTime*.9+cell*3.+n));vec3 side=mix(stone*.55,mix(low,high,.4)*.55+stone*.4,hit);side*=.75+.5*hit;vec3 open=hit<.999?side:s;c=mix(c,mix(open,warm,home),in1);}

  float turns=vP.y/30.-ph/6.2831853,g=(fract(turns)-1.)*30.,sS=vP.y/${RISE};c*=1.-.62*ease(-3.4,-.7,g)*(1.-ease(.0,.35,freeOf(sS)));c+=low*.055*(1.-ease(0.,18.,dy))*(1.-in1);c+=(lampOn(vP,-er)+keepOn(vP,-er)*ease(20.,8.,dy)+herL(vP,-er)*1.3)*(.24+stone*1.3)*(.7+.5*grain)*(1.-in1*.6);gl_FragColor=vec4(air(c*hushOf(n),vP,stone*hushOf(n),1.),1.);}`

// Cornices and half columns
export const STONE_VERT = `attribute vec3 aAt; varying vec3 vP, vN; varying float vS, vU; uniform float uCam, uFoot;
void main(){ float c=cos(aAt.x), s=sin(aAt.x); vec3 p=position; p.y+=(aAt.y+uFoot)*${STOREY};
  vP=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); vN=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c); vS=aAt.y+uFoot; vU=atan(vP.z,vP.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STONE_FRAG = HEAD + `varying vec3 vP, vN; varying float vS, vU;` + PLACE + HOURS + AIR + NOISE + `
void main(){
  if(away(vP))discard;
  float n=floor(vS+.5),p=hourOf(n),l=length(vP-uEye),v=vP.y-n*${STOREY};vec3 stone=stoneOf(p),low=lowSky(p),N=normalize(vN);
  float side=dot(N,vec3(-sin(vU),0.,cos(vU)));
  float li=.78+.55*max(0.,N.y)-.34*max(0.,-N.y)+.34*side;
  float teeth=ease(.35,.5,abs(fract(vU/6.2831853*${ARCHES * 9}.)-.5)*2.)*ease(90.,30.,l);
  li*=1.-.38*teeth*step(4.72,v)*ease(5.06,5.0,v);
  li*=1.-.25*ease(.9,.0,v)*step(v,4.);
  li*=.9+.2*noise(vec2(vU*50.,vP.y*3.));
  vec3 c=stone*li*1.22+low*stone*.25*max(0.,-N.y)*(1.-nightOf(p));
  c+=(lampOn(vP,N)+keepOn(vP,N)+herL(vP,N)*1.2)*(.20+stone*1.2);
  gl_FragColor=vec4(air(c*hushOf(n),vP,stone*hushOf(n),1.),1.);
}`

// The stair: one slab for each step, with a sloping underside, so that together they are one smooth stone band. Seen from outside it winds up out of the crown, and each step above uRise is not there yet, or no more
export const STEP_VERT = `attribute float aS; varying vec3 vP, vL; varying float vSt, vFree; uniform float uFootS, uTime, uRise, uGround, uNight;` + PLACE + `
void main(){
  float s=aS+uFootS, y0=s*${RISE}, h=fract(sin(s*12.9898)*43758.5453), x1=clamp(freeOf(s),0.,1.), fl=heavy(x1);
  float ang=s*${ANGLE}+uSpin*fl, r=mix(9.1,5.6+.3*sin(s*2.4),fl);
  vec3 at=vec3(cos(ang)*r,mix(y0,uSR*${RISE}-3.+(s-uSR)*${RISE * 1.25},fl)-.9*sin(3.14159*min(1.,x1*1.6))*(1.-fl)+.22*sin(uTime*.7+h*6.28)*fl,sin(ang)*r);
  float over=at.y-uGround-${COIL}; if(uNight>.5&&over>0.)at.y-=over*${(1 - CLOSE).toFixed(2)}; // over the roof its turns lie closer
  vec3 t=vec3(-sin(ang),0.,cos(ang));
  float run=mix(${(R * .91 * Math.PI * 2 / TURN + .10).toFixed(3)},.74,fl), slope=.51*(1.-fl), wide=mix(1.15,1.9,fl), thick=mix(.30,.20,fl), there=1.-smoothstep(uRise-9.,uRise,at.y-uGround);
  vec3 q=position; q.x*=run; q.z*=wide;
  q.y=position.y>0.?0.:-thick-.17*(1.-fl)+q.x*slope;
  float roll=(h-.5)*.35*fl+.5*sin(3.14159*x1)*(1.-fl), tip=(fract(h*7.)-.5)*.25*fl;
  q.yz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q.yz; q.xy=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*q.xy; q*=there;
  vec3 o=vec3(t.z,0.,-t.x);
  vP=at+t*q.x+o*q.z+vec3(0.,q.y,0.); vL=position; vSt=s; vFree=fl;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STEP_FRAG = HEAD + `varying vec3 vP, vL; varying float vSt, vFree; uniform float uNight;` + PLACE + HOURS + AIR + NOISE + `
void main(){
  if(vP.y<uGround)discard;
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;
  vec3 er=normalize(vec3(vP.x,0.,vP.z)); float inward=max(0.,dot(N,-er));
  if(uNight>.5){ // from outside: the gold that rises in the middle lies on its inner sides and from below, the night on the others
    float y=vP.y-uGround-38.,gold=exp(-max(y,0.)*.045); vec3 c=vec3(.050,.060,.105)*(.7+.9*max(0.,N.y))+vec3(1.35,.76,.30)*gold*(.16+.95*inward+.75*max(0.,-N.y)+.25*max(0.,dot(N,er)));
    c+=(lampOn(vP,N)+herL(vP,N))*.7; gl_FragColor=vec4(c,1.); return; }
  float n=floor(vP.y/${STOREY}), g=vP.y/${STOREY}-n, p=mix(hourOf(n),hourOf(n+1.),ease(.7,1.,g)); vec3 stone=stoneOf(p), low=lowSky(p);
  float lum=dot(stone,vec3(.3,.5,.2)); vec3 white=mix(stone,vec3(lum)*vec3(1.1,1.,.95),.45)*1.9+vec3(.082,.092,.130);
  float li=.50+.95*inward+.75*max(0.,N.y)-.24*max(0.,-N.y);
  float edge=ease(.40,.5,abs(vL.x)); li*=1.-.35*edge*max(0.,-N.y)*ease(80.,25.,length(vP-uEye));
  vec3 c=white*li+low*stone*.5*max(0.,-N.y);
  // loose from the wall it is cool and dark below, against the light, and white where it faces the axis
  float gone=clamp(freeOf(vSt),0.,1.); gone=gone*gone*(3.-2.*gone);
  vec3 own=mix(vec3(.030,.027,.060),vec3(.50,.40,.34),clamp(1.3*inward+1.2*max(0.,N.y),0.,1.)); c=mix(c,own*mix(.55,1.,ease(14.,34.,length(vP-uEye))),gone*.88);
  c+=vec3(1.3,.85,.45)*vFree*.16*pow(abs(1.-max(0.,dot(N,V))),2.);
  c+=(lampOn(vP,N)+keepOn(vP,N)+herL(vP,N)*1.2)*(.16+white*.8);
  gl_FragColor=vec4(air(c,vP,stone,mix(.55,.28,gone)),1.);
}`

// Two people in hooded cloaks, drawn upright for the eye: 0 climbs the stair with a lantern before them, 1 keeps the door and holds the lantern up for whoever comes
export const WALKER_VERT = `attribute vec3 aWho; varying vec2 v; varying float vPose; uniform vec3 uFeet, uDoor; uniform float uTall; void main(){ vPose=aWho.x; v=position.xy; vec4 e=viewMatrix*vec4(mix(uFeet,uDoor,vPose),1.); e.xy+=vec2(position.x*mix(1.,-1.,vPose),position.y)*mix(uTall,2.5,vPose); gl_Position=projectionMatrix*e; }`
export const WALKER_FRAG = HEAD + `varying vec2 v; varying float vPose; uniform float uWalk, uTime, uLampI;
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q=p-a, d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(ra,rb,h); }
float soft(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
void main(){
  float s=sin(uWalk*6.2831853)*(1.-vPose), b=abs(s)*.018; vec2 p=v-vec2(0.,b); float breath=.004*sin(uTime*1.3)*vPose;
  // the cloak: narrow shoulders, falling wide to the hem, which lags behind and swings
  float y=clamp(p.y,0.,1.), lag=(1.-y)*(1.-y)*(.085-.045*vPose+.03*s), x=p.x+lag; float hem=.045+.016*sin(x*34.+1.)+.012*s;
  float w=mix(.215,.118,ease(.02,.56,y))+.016*ease(.60,.74,y)+breath; float top=clamp((p.y-.70)/.135,0.,1.); w*=sqrt(1.-top*top*.92);
  float cloak=max(max(abs(x)-w,hem-p.y),p.y-.835), fold=sin(x/max(w,.05)*5.2+sin(y*4.)*1.2+.6);
  float hood=length((p-vec2(.018,.895))*vec2(1.12,.88))-.083; hood=soft(hood,length((p-vec2(-.045,.905))*vec2(.9,1.15))-.058,.05); hood=soft(hood,seg(p,vec2(-.005,.80),vec2(.005,.84),.062,.05),.04);
  vec2 shoulder=vec2(.070,.735), elbow=mix(vec2(.190,.600),vec2(.205,.760),vPose), hand=mix(vec2(.315,.690+.010*s),vec2(.265,.935+breath),vPose);
  float sleeve=soft(seg(p,shoulder,elbow,.052,.046),seg(p,elbow,mix(elbow,hand,.72),.047,.040),.03), palm=seg(p,mix(elbow,hand,.7),hand,.018,.020);
  float boots=min(seg(p,vec2(.00,.10),vec2(.045+.10*s,.018),.034,.028),seg(p,vec2(-.02,.10),vec2(-.015-.10*s,.018),.034,.028));
  float d=soft(soft(cloak,hood,.035),sleeve,.03); d=min(d,min(palm,boots));
  vec2 L=hand-vec2(-.004,.125), g=p-L; // the lantern hangs from the hand: a ring, a cap, a body of glass
  float cap=max(abs(g.x)-mix(.040,.012,clamp((g.y-.045)/.03,0.,1.)),abs(g.y-.056)-.018), base=max(abs(g.x)-.038,abs(g.y+.052)-.009), ring=abs(length(g-vec2(0.,.092))-.020)-.005, glass=max(abs(g.x)-.031,abs(g.y)-.045), bars=abs(abs(g.x)-.029)-.004;
  d=min(d,min(min(cap,base),min(ring,max(bars,abs(g.y)-.05))));
  float px=fwidth(v.y)*.75, body=ease(px,-px,d), q=length(g);
  // its light lies on the side that is turned to it, and runs over the folds
  float nx=clamp(x/max(w,.05),-1.,1.); vec2 to=(L-p)/max(q,.02); float near=1./(1.+q*q*14.);
  float lit=max(0.,to.x*nx*.8+.34)*(.72+.28*fold)*near, head=ease(.01,-.02,hood)*near*max(0.,.25+to.x*p.x*9.);
  vec3 c=vec3(.016,.014,.030)+vec3(.045,.050,.085)*ease(-.030,.0,d)*ease(.1,-.2,p.x)+mix(vec3(.62,.20,.11),vec3(.30,.27,.40),vPose)*vec3(1.5,.95,.55)*max(lit,head)*1.1;
  float face=ease(.008,-.010,length((p-vec2(.062,.885))*vec2(1.35,.95))-.040); c=mix(c,vec3(1.05,.56,.30)*near*1.25,face*.9);
  c=mix(c,vec3(.95,.55,.30)*near,ease(px,-px,palm)); c=mix(c,vec3(.020,.014,.012),ease(px,-px,min(cap,base)));
  vec3 lamp=vec3(6.,3.9,1.7)*ease(px,-px,glass)+vec3(1.,.50,.16)*(.34*exp(-q*3.2)+.9*exp(-q*12.)); float fade=ease(1.35,.5,q);
  gl_FragColor=vec4(c*body+lamp*fade*(1.-body*.85)*uLampI,body);
}`

// The tower from outside: its wall of hewn stone with its windows and its crown. And what belongs to it: 1 the ground round its foot and the floor of the hall, 2 the stones of the door, 3 the rock it stands on, 4 the lantern over the door
export const TOWER_VERT = `attribute float aKind; varying vec3 vP, vN; varying float vK;
void main(){ vP=position; vN=normal; vK=aKind; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
const MASON = HEAD + HER + NOISE + `varying vec3 vP, vN; varying float vK;
uniform vec3 uEye,uKeep; uniform float uTime,uGround,uOpen,uCrown,uDim;
float arch(vec2 q,float w,float h){ return q.y<h?abs(q.x)-w:length(q-vec2(0.,h))-w; }
vec3 lantern(vec3 p,vec3 n){ vec3 d=vec3(${LAMP[0]}.,uGround+${LAMP[1]},${LAMP[2]})-p; float q=dot(d,d); return vec3(1.,.56,.22)*(.10+.90*max(0.,dot(n,d)/sqrt(q+.01)))*(1.35+.4*uCrown)/(1.+q*.045+q*q*.0011); }
vec3 keeper(vec3 p,vec3 n){ vec3 d=uKeep-p; float q=dot(d,d); return vec3(1.,.54,.21)*(.2+.8*max(0.,dot(n,d)/sqrt(q+.01)))*1.5/(1.+q*.05+q*q*.0009); }
/** Hewn stones: x how light this one is, y how deep in a joint, zw how its face leans. size: metres. */
vec4 hewn(vec2 q,vec2 size,float fine){ float row=floor(q.y/size.y); vec2 g=vec2(q.x/size.x+.5*mod(row,2.)+.23*hash(vec2(row,5.)),q.y/size.y),i=floor(g),f=fract(g); float e=min(min(f.x,1.-f.x)*size.x,min(f.y,1.-f.y)*size.y),h=hash(i+.5); return vec4(h,ease(.075,.015,e)*fine,(vec2(hash(i+9.),hash(i+4.))-.5)*fine+(f-.5)*.22*fine); }
`
export const TOWER_FRAG = MASON + `void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vP),c; if(!gl_FrontFacing)N=-N; float y=vP.y-uGround,r=length(vP.xz),l=length(vP-uEye),fine=ease(75.,24.,l),px=l*.0016;
  vec3 moon=normalize(vec3(-.45,.62,.64));
  float ph=atan(vP.z,vP.x),da=mod(ph-1.5707963+3.1415926,6.2831853)-3.1415926,a=ph/6.2831853*${ARCHES}.,cell=mod(floor(a),${ARCHES}.),pitch=6.2831853*r/${ARCHES}.; vec2 q=vec2((fract(a)-.5)*pitch,y);
  if(vP.z>0.&&arch(vec2(vP.x,y),${DOOR + .3},${SPRING})<0.)discard; // the door: its stones stand in it
  vec3 er=vec3(cos(ph),0.,sin(ph)),et=vec3(-er.z,0.,er.x); float inward=max(.16,dot(V,er)); vec2 slope=clamp(-vec2(dot(V,et),V.y)/inward,vec2(-3.),vec2(3.));
  bool inside=dot(vN,V)<0.; vec3 gold=vec3(1.35,.78,.32)*(.34+.9*uCrown);
  vec4 s=hewn(vec2(ph*11.5,y),vec2(1.45,.69),fine); float grain=noise(vec2(ph*30.,y*3.1))*.5+noise(vec2(ph*7.,y*.7))*.5;
  vec3 stone=mix(vec3(.050,.056,.088),vec3(.092,.082,.092),grain)*(.78+.44*s.x),M=normalize(N+et*s.z*.55+vec3(0.,s.w*.55,0.));
  float n=floor(y/${STOREY}),v=y-n*${STOREY}; float band=y<33.?ease(4.95,5.15,v)*(1.-ease(5.36,5.5,v)):0.,under=y<33.?ease(4.1,4.95,v)*(1.-band):0.; // a course of dressed stone over each storey, and its shadow
  M=normalize(M+vec3(0.,band*.5,0.)); c=stone*(vec3(.30,.33,.46)+vec3(.95,1.05,1.35)*max(0.,dot(M,moon))*.62+vec3(.16,.18,.26)*max(0.,M.y))*(1.-.55*s.y)*(1.-.34*under)*(1.+.35*band);
  c+=stone*lantern(vP,M)*9.*(1.-.6*s.y)+her(vP,M)*(stone*5.+.05)*(1.-.5*s.y);
  c+=vec3(.26,.33,.50)*pow(max(0.,1.-abs(dot(N,V))),3.)*.55*(y>34.?.6:1.); // its outline against the dark sea
  if(y>34.9){ // the crown: open arches all round, and the light of the shaft stands in them
    float half1=pitch*.5; if(y>39.1+1.1*sqrt(max(0.,1.-q.x*q.x/(half1*half1))))discard;
    if(inside)c=gold*(.30+.55*noise(vec2(ph*9.,y*1.7)))*ease(41.5,35.,y);
    float A=max(arch(q,1.22,37.55),35.75-y),hole=ease(px,-px,A);
    if(hole>.5){ vec2 o=q+slope*.75; float B=max(arch(o,1.22,37.55),35.75-o.y); float lamp=max(step(.52,hash(vec2(cell,20.))),step(.5,uCrown)); if(inside||B<0.){ if(lamp<.5||inside)discard; c=mix(vec3(.55,.20,.055),vec3(1.7,1.02,.46),exp(-dot(o-vec2(0.,36.7),o-vec2(0.,36.7))*.9))*(.92+.08*sin(uTime*.9+cell*3.)); } else c=stone*1.6+gold*.42*(.5+.5*s.x); }
    else c+=gold*.16*ease(.30,.0,A)*(1.-float(inside));
  } else {
    float door=abs(da)*11.8; bool none=n<.5&&door<4.9||n>.5&&n<1.5&&door<3.9||y>33.; vec2 o=vec2(q.x,v); float A=max(arch(o,.80,2.75),.95-v); if(none)A=9.;
    c*=1.+.55*ease(.34,.27,A)*ease(-.02,.05,A)*fine; c*=1.-.35*ease(.05,.0,abs(A-.32))*fine; // dressed stones round each window
    float in1=ease(px,-px,A); if(in1>0.){ vec2 b=o+slope*.5; float B=max(arch(b,.80,2.75),.95-b.y);
      float lit=max(step(.44,hash(vec2(cell,n)+11.)),ease(.0,1.,uCrown*2.6-.22*n-.9*hash(vec2(cell,n)+3.))); // after the moment one after the other, from below to above
      vec3 hour=mix(mix(vec3(1.30,.66,.25),vec3(.34,.48,.86),step(.62,hash(vec2(cell,n)+31.))),vec3(1.36,.80,.36),uCrown*.8),glass=mix(vec3(.018,.026,.055)+vec3(.05,.07,.12)*ease(1.,3.6,b.y)*.6,hour*(.42+.85*exp(-dot(b-vec2(.1,1.7),b-vec2(.1,1.7))*.8))*(.93+.07*sin(uTime*.8+cell*2.7+n*4.)),lit);
      float bars=max(ease(.055+px,.03,abs(b.x)),ease(.05+px,.03,abs(b.y-2.55))); glass*=(1.-.8*bars*ease(60.,26.,l))*mix(.55,1.,ease(18.,62.,l)); c=mix(c,B<0.?glass:stone*.9+hour*lit*.30*stone*9.,in1); }
  }
  gl_FragColor=vec4(c*uDim,1.);
}`

// All the rest that is made of stone or iron there
export const YARD_FRAG = MASON + `void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vP),c; if(!gl_FrontFacing)N=-N; float y=vP.y-uGround,r=length(vP.xz),l=length(vP-uEye),fine=ease(75.,24.,l),px=l*.0016;
  vec3 moon=normalize(vec3(-.45,.62,.64));
  if(vK<1.5){
    float hall=1.-step(9.6,r); vec2 g=vP.xz; vec4 s=hewn(g+vec2(.4,0.),vec2(3.1,2.1),ease(60.,18.,l)); float ring=abs(fract(r*.42)-.5),ph=atan(g.y,g.x),star=ease(.10,.02,abs(abs(fract(ph/6.2831853*8.)-.5)-.5*clamp(1.-r/7.6,0.,1.)))*step(r,7.6);
    vec3 stone=mix(vec3(.050,.056,.085)*(.75+.5*s.x),mix(vec3(.085,.060,.085),vec3(.20,.13,.10),star)*(.9+.2*s.x),hall)*(1.-.5*s.y*(1.-hall)); vec3 up=normalize(vec3(s.z*.3,1.,s.w*.3));
    c=stone*(.55+.35*(1.-hall)); c+=stone*lantern(vP,up)*11.*(1.-hall)+stone*keeper(vP,up)*7.*max(hall,ease(15.,11.,r)*step(abs(vP.x),3.)*step(0.,vP.z))+her(vP,up)*(stone*5.+.04);
    c+=stone*vec3(1.,.55,.22)*3.2*(1.-hall)*exp(-abs(vP.x)*abs(vP.x)/(5.+max(vP.z-11.,0.)*1.6))*exp(-max(vP.z-11.,0.)*.055)*step(0.,vP.z); // what falls out of the door
    c*=1.-.6*exp(-max(r-12.,0.)*.5)*(1.-hall);
    float shore=15.+80.*uOpen*uOpen*uOpen,k=max((1.-ease(shore*.35,shore,r))*mix(ease(.2,1.6,uEye.y-uGround),1.,uOpen)*ease(0.,.15,uOpen+1.-step(12.9,r)),1.-step(12.3,r)); if(k<.004)discard;
    gl_FragColor=vec4(c,1.)*k; return;
  } else if(vK<2.5){
    vec2 q=vec2(vP.x,y-${SPRING}); float at=q.y<0.?q.y/.82:atan(abs(q.x),q.y)*-4.2+6.6; float i=floor(at),f=fract(at),j=ease(.07,.02,min(f,1.-f))*fine,h=hash(vec2(i,step(0.,q.x)+2.)); vec3 stone=vec3(.105,.098,.112)*(.78+.44*h)*(.85+.3*noise(vP.xy*5.+vP.z*3.)),M=normalize(N+(vec3(hash(vec2(i,1.)),hash(vec2(i,2.)),hash(vec2(i,3.)))-.5)*.30*fine);
    c=stone*(vec3(.30,.33,.46)+vec3(.95,1.05,1.35)*max(0.,dot(M,moon))*.6)*(1.-.6*j)+stone*(lantern(vP,M)*8.+keeper(vP,M)*9.)*(1.-.6*j)+her(vP,M)*(stone*4.+.05); c+=stone*vec3(1.,.50,.22)*1.1*ease(13.2,10.5,r);
  } else if(vK<3.5){
    float a=noise(vP.xy*.55+vP.z*.4),b=noise(vP.zy*1.3+vP.x*.5); vec3 M=normalize(N+vec3(a-.5,b-.5,a*b-.25)*1.3); vec3 stone=mix(vec3(.030,.034,.058),vec3(.070,.064,.082),a*.6+b*.4);
    c=stone*(vec3(.24,.27,.40)+vec3(.95,1.05,1.35)*max(0.,dot(M,moon))*.8)+stone*lantern(vP,M)*7.+her(vP,M)*(stone*5.+.03)+vec3(.20,.27,.42)*pow(max(0.,1.-abs(dot(N,V))),3.)*.5; c*=ease(-13.,-3.,y)*.8+.2;
  } else { float h=(y-${LAMP[1]})/.46,bar=ease(.80,.95,abs(sin(atan(vP.x,vP.z-${LAMP[2]})*3.))),cap=ease(.52,.60,abs(h)); c=mix(vec3(5.2,3.1,1.3)*(.94+.06*sin(uTime*5.)*sin(uTime*3.1))*(1.-.3*abs(h)),vec3(.05,.035,.03),max(bar*.85,cap)*ease(60.,25.,l)); }
  gl_FragColor=vec4(c*uDim,1.);
}`

// What has no stone: 0 the far light over the shaft, 1 the night round the tower, 2 the light that goes up out of its open crown
export const SKY_FRAG = HEAD + NOISE + `varying vec3 vP, vN; varying float vK; uniform vec3 uEye; uniform float uTime,uGround,uOpen,uOwn,uCrown,uNight;
void main(){ float y=vP.y-uGround;
  if(vK<.5){ float r=length(vP.xz),a=uOpen*uOwn*(1.-uNight)*(1.-ease(48.,88.,r)); if(a<.004)discard; gl_FragColor=vec4(mix(vec3(1.5,1.08,.66),vec3(.10,.10,.16),ease(4.,70.,r))*(1.+.25*noise(vP.xz*.05+uTime*.01)),1.)*a; }
  else if(vK<1.5){ float a=uOpen; if(a<.004)discard; vec3 d=normalize(vP-uEye); vec3 c=mix(vec3(.016,.020,.055),vec3(.0035,.006,.022),ease(-.05,.75,d.y))+vec3(.030,.014,.040)*exp(-abs(d.y+.02)*7.);
    c+=vec3(.014,.018,.045)*noise(vec2(atan(d.x,-d.z)*3.,d.y*5.)+3.); vec2 p=vec2(atan(d.x,-d.z)*(1.-.35*d.y*d.y),asin(clamp(d.y,-1.,1.)));
    for(int i=0;i<2;i++){ vec2 g=p*(i==0?15.:27.)+float(i)*7.3,id=floor(g); float h=hash(id); vec2 o=vec2(hash(id+3.1),hash(id+8.7))*.7+.15; float r=length(fract(g)-o),tw=sin(uTime*.7+h*90.); c+=step(.84,h)*(i==0?.95:.5)*vec3(.75,.85,1.)*(1.-smoothstep(.0,.085,r))*(.4+.6*tw*tw)*fract(h*37.)*ease(-.02,.12,d.y); }
    gl_FragColor=vec4(c,1.)*a; }
  else { float h=clamp((y-37.)/34.,0.,1.),edge=abs(dot(normalize(vN),normalize(uEye-vP))),ph=atan(vP.z,vP.x); float w=noise(vec2(ph*3.+y*.16-uTime*.5,y*.10-uTime*.45)),a=uCrown*uNight*.21*pow(max(1.-h,0.),1.5)*pow(max(edge,0.),2.6)*ease(37.,39.5,y)*(.45+.95*w); if(a<.003)discard; gl_FragColor=vec4(mix(vec3(1.30,.78,.34),vec3(.85,.62,.62),h)*a,a*.35); }
}`
