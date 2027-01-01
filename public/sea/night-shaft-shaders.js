// The stone, the air, the stair and the walker of the shaft, and the round tower it stands in when it is a place in the sea. Lengths: the shaft is ten wide from axis to wall, a storey is 5.5 high.
import {HER} from "./night-her.js"
export const R = 10, STOREY = 5.5, ARCHES = 18, TURN = 64, RISE = 30 / TURN, ANGLE = Math.PI * 2 / TURN

// Where a step of the stair is: on the wall, free in the great spiral, or in the new stair that crosses the shaft. night-shaft.js keeps the same sums for the walker.
const PLACE = `
uniform float uLoose, uCam, uSR, uSC, uSpin, uYC, uAzC;
float heavy(float x){ x=clamp(x,0.,1.); return x*x*x*(x*(x*6.-15.)+10.); }
float far(float y){ return clamp(log(max(y-uCam,6.)/6.)/3.,0.,1.3); }
float freeOf(float s){ return (uLoose-1.1*far(s*${RISE}))/2.1; }
float joinOf(float s){ return (uLoose-6.4-1.2*far(s*${RISE}))/3.; }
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
uniform vec3 uEye,uLamp;uniform float uGlow,uLampI,uDrift,uOpen,uOwn,uGround;uniform vec4 uHerAt,uHerLight;
float ray1(float x){return .5+.5*sin(x);}
vec3 herL(vec3 p,vec3 n){vec3 d=uHerAt.xyz-p;float r=dot(d,d),k=1./(1.+r*uHerLight.w);return uHerLight.rgb*max(dot(n,d)*inversesqrt(r+1e-4)+.08,0.)/1.08*k*sqrt(k);}
vec3 air(vec3 c,vec3 p,vec3 stone,float g){
  vec3 d=p-uEye;float l=length(d),a=acos(clamp(d.y/l,-1.,1.)),o=mix(.16,1.,uOpen);
  float f=1.-exp(-l*l/17500.);vec3 light=vec3(1.5,1.08,.66);
  c=c*mix(.72,1.2,ease(12.,45.,l))+light*stone*uGlow*.9*max(0.,1.-stone.r*2.6)*ease(25.,75.,l)*o;
  c=mix(c,mix(stone*1.5+.03,light,ease(50.,190.,l)),f*g*o);
  float w=atan(d.z,d.x),beam=ray1(w*3.+uDrift)*ray1(w*7.-uDrift*1.7+1.)*.6+ray1(w*13.+uDrift*2.3+2.)*ray1(w*5.-uDrift+4.)*.5;
  return c+g*light*uGlow*o*(1.-exp(-l*l/1500.))*(1.1*exp(-a*17.)+.07*exp(-a*5.)+.34*beam*beam*exp(-a*4.2));
}
vec3 lampOn(vec3 p,vec3 n){vec3 d=uLamp-p;float q=dot(d,d);return vec3(1.,.47,.13)*uLampI*(.35+.65*max(0.,dot(n,d)/sqrt(q+.01)))/(1.+q*.16+q*q*.006);}
float clipY(vec3 p){return step(uGround,p.y)*(1.-step(uGround+46.+uOwn*800.,p.y));}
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
  if(clipY(vP)<.5)discard;
  float ph=atan(vP.z,vP.x),a=ph/6.2831853*${ARCHES}.,cell=floor(a),n=floor(vP.y/${STOREY}),v=vP.y-n*${STOREY};float da=abs(mod(ph-1.5707963+3.1415926,6.2831853)-3.1415926)*10.,dy=vP.y-uGround;if(dy<7.&&abs(da)<2.5&&dy<4.5+sqrt(max(0.,6.25-da*da)))discard;
  vec2 q=vec2((a-cell-.5)*W,v);vec3 rd=normalize(vP-uEye),er=vec3(cos(ph),0.,sin(ph)),et=vec3(-sin(ph),0.,cos(ph));float out1=max(.05,dot(rd,er));vec2 slope=clamp(vec2(dot(rd,et),rd.y)/out1,vec2(-2.),vec2(2.));float p=hourOf(n),l=length(vP-uEye),px=l*.0021,d=arch(q),night=nightOf(p);vec3 stone=stoneOf(p),low=lowSky(p),high=highSky(p),c;
  float grain=noise(vec2(a*W,vP.y)*vec2(1.3,2.2))*.6;grain+=l<45.?noise(vec2(a*W,vP.y)*6.)*.4:.2;float under=ease(4.9,2.9,v),frame=ease(.36+px,.36,d),groove=ease(.07+px,.0,abs(d-.42));c=stone*(.52+.5*under)*(.84+.3*grain);c=mix(c,stone*(1.32+.2*grain)*(.62+.4*under),frame*.85)*(1.-.45*groove);float course=abs(fract(v*1.35)-.5)*2.;c*=1.-.13*ease(1.-px*3.-.06,1.,course)*(1.-frame);c+=low*stone*.9*exp(-max(d,0.)*1.9)*(1.-night);
  float in1=ease(px*.6,-px*.6,d)*mix(1.,.55,ease(45.,95.,l));if(in1>0.){    float hit=1.;if(arch(q+slope*.85)>0.) for(int i=1;i<=5;i++){ float k=float(i)/5.;if(arch(q+slope*.85*k)>0.){ hit=k-.1;break;} }
  vec2 o=q+slope*.85;float e=clamp((q.y+slope.y*.85-.5)/3.6,0.,1.2);float az=mod(atan(rd.z,rd.x)-uSunAz+3.14159,6.2831853)-3.14159;vec2 far2=vec2(a*W*.55+slope.x*2.2,n*3.1+q.y*.55+slope.y*.25);vec3 s=mix(low,high,ease(.05,1.05,e));float cl=ease(.46,.78,cloud(far2*vec2(.55,1.25)+vec2(uTime*.035,0.)));s=mix(s,mix(low*1.35,high*1.1,.35),cl*.75*(1.-night*.6));vec2 st=far2*3.2;vec2 sc=floor(st);float sh=hash(sc+17.);vec2 so=fract(st)-vec2(.3+.4*hash(sc+3.),.3+.4*hash(sc+9.));float dim=ease(.6,1.5,mod(p,4.))*(1.-ease(2.3,2.8,mod(p,4.)));s+=vec3(.9,.95,1.2)*step(.66,sh)*ease(.06+px*1.5,.01,length(so))*dim*(.6+.5*sin(uTime*1.7+sh*40.));vec2 sun=vec2(az*9.,(q.y-1.35+slope.y*.1));float sd=length(sun);s+=vec3(2.6,1.35,.42)*(ease(.46,.40,sd)+.35*exp(-sd*1.5))*(1.-dim);float home=step(.62+.2*(1.-ease(3.,5.,n-uBase)),hash(vec2(mod(cell,${ARCHES}.),n)+5.))*night;float bars=max(ease(.07+px,.05,abs(q.x)),ease(.06+px,.04,abs(q.y-2.55)));vec3 warm=mix(vec3(.50,.15,.030),vec3(1.5,.74,.24),exp(-dot(q-vec2(.1,1.3),q-vec2(.1,1.3))*.95))*(1.-.75*bars)*(.93+.07*sin(uTime*.9+cell*3.+n));vec3 side=mix(stone*.55,mix(low,high,.4)*.55+stone*.4,hit);side*=.75+.5*hit;vec3 open=hit<.999?side:s;c=mix(c,mix(open,warm,home),in1);}

  float turns=vP.y/30.-ph/6.2831853,g=(fract(turns)-1.)*30.,sS=vP.y/${RISE};c*=1.-.62*ease(-3.4,-.7,g)*(1.-ease(.0,.35,freeOf(sS)));c+=(lampOn(vP,-er)+herL(vP,-er)*1.3)*(.24+stone*1.3)*(.7+.5*grain)*(1.-in1*.6);gl_FragColor=vec4(air(c*hushOf(n),vP,stone*hushOf(n),1.),1.);}`

// Cornices and half columns
export const STONE_VERT = `attribute vec3 aAt; varying vec3 vP, vN; varying float vS, vU; uniform float uCam, uFoot;
void main(){ float c=cos(aAt.x), s=sin(aAt.x); vec3 p=position; p.y+=(aAt.y+uFoot)*${STOREY};
  vP=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); vN=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c); vS=aAt.y+uFoot; vU=atan(vP.z,vP.x);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STONE_FRAG = HEAD + `varying vec3 vP, vN; varying float vS, vU;` + PLACE + HOURS + AIR + NOISE + `
void main(){
  if(clipY(vP)<.5)discard;
  float n=floor(vS+.5),p=hourOf(n),l=length(vP-uEye),v=vP.y-n*${STOREY};vec3 stone=stoneOf(p),low=lowSky(p),N=normalize(vN);
  float side=dot(N,vec3(-sin(vU),0.,cos(vU)));
  float li=.78+.55*max(0.,N.y)-.34*max(0.,-N.y)+.34*side;
  float teeth=ease(.35,.5,abs(fract(vU/6.2831853*${ARCHES * 9}.)-.5)*2.)*ease(90.,30.,l);
  li*=1.-.38*teeth*step(4.72,v)*ease(5.06,5.0,v);
  li*=1.-.25*ease(.9,.0,v)*step(v,4.);
  li*=.9+.2*noise(vec2(vU*50.,vP.y*3.));
  vec3 c=stone*li*1.22+low*stone*.25*max(0.,-N.y)*(1.-nightOf(p));
  c+=(lampOn(vP,N)+herL(vP,N)*1.2)*(.20+stone*1.2);
  gl_FragColor=vec4(air(c*hushOf(n),vP,stone*hushOf(n),1.),1.);
}`

// The stair: one slab for each step, with a sloping underside, so that together they are one smooth stone band
export const STEP_VERT = `attribute float aS; varying vec3 vP, vL; varying float vSt, vFree, vBridge; uniform float uFootS, uTime;` + PLACE + `
void main(){
  float s=aS+uFootS, y0=s*${RISE}, h=fract(sin(s*12.9898)*43758.5453), x1=clamp(freeOf(s),0.,1.), x2=clamp(joinOf(s),0.,1.), f1=heavy(x1), f2=heavy(x2);
  float fl=f1*(1.-f2);
  float ang=s*${ANGLE}+uSpin*f1, r=mix(9.1,5.6+.3*sin(s*2.4),f1);
  vec3 at=vec3(cos(ang)*r,mix(y0,uSR*${RISE}-3.+(s-uSR)*${RISE * 1.25},f1)-.9*sin(3.14159*min(1.,x1*1.6))*(1.-f1)+.22*sin(uTime*.7+h*6.28)*fl,sin(ang)*r);
  vec3 t=vec3(-sin(ang),0.,cos(ang));
  float u=(s-uSC)/${TURN}.+.24, k=floor(u), f=u-k, a0=uAzC-1.28+k*2.5, a1=a0+2.5;
  vec3 A=vec3(cos(a0),0.,sin(a0))*9.2, B=vec3(cos(a1),0.,sin(a1))*9.2, C=mix(A,B,f); C.y=uYC+(s-uSC)*${RISE * .68}+2.2*sin(3.14159*f);
  float low=step(u,0.), w=uAzC-1.28+u*6.2831853; C=mix(C,vec3(cos(w)*9.1,uYC+(s-uSC)*${RISE * .68},sin(w)*9.1),low);
  at=mix(at,C,f2); t=normalize(mix(t,mix(normalize(B-A),vec3(-sin(w),0.,cos(w)),low),f2)+1e-4);
  float run=mix(mix(${(R * .91 * Math.PI * 2 / TURN + .10).toFixed(3)},.74,f1),mix(.285,1.,low),f2), slope=mix(.51,mix((.319+.108*cos(3.14159*f))/.273,.35,low),f2)*(1.-fl), wide=mix(mix(1.15,1.9,f1),1.7,f2), thick=mix(.30,.20,f1);
  vec3 q=position; q.x*=run; q.z*=wide;
  q.y=position.y>0.?0.:-thick-.17*(1.-fl)+q.x*slope;
  float roll=(h-.5)*.35*fl+.5*sin(3.14159*x1)*(1.-f1), tip=(fract(h*7.)-.5)*.25*fl;
  q.yz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q.yz; q.xy=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*q.xy;
  vec3 o=vec3(t.z,0.,-t.x);
  vP=at+t*q.x+o*q.z+vec3(0.,q.y,0.); vL=position; vSt=s; vFree=fl; vBridge=1.-low;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`
export const STEP_FRAG = HEAD + `varying vec3 vP, vL; varying float vSt, vFree, vBridge;` + PLACE + HOURS + AIR + NOISE + `
void main(){
  if(clipY(vP)<.5)discard;
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;
  float n=floor(vP.y/${STOREY}), g=vP.y/${STOREY}-n, p=mix(hourOf(n),hourOf(n+1.),ease(.7,1.,g)); vec3 stone=stoneOf(p), low=lowSky(p);
  float lum=dot(stone,vec3(.3,.5,.2)); vec3 white=mix(stone,vec3(lum)*vec3(1.1,1.,.95),.45)*1.9+vec3(.082,.092,.130);
  vec3 er=normalize(vec3(vP.x,0.,vP.z)); float inward=max(0.,dot(N,-er));
  float li=.50+.95*inward+.75*max(0.,N.y)-.24*max(0.,-N.y)*(1.+.5*ease(-1.,1.,joinOf(vSt)));
  float edge=ease(.40,.5,abs(vL.x)); li*=1.-.35*edge*max(0.,-N.y)*ease(80.,25.,length(vP-uEye));
  vec3 c=white*li+low*stone*.5*max(0.,-N.y);
  // loose from the wall it is cool and dark below, against the light, and white where it faces the axis
  float gone=clamp(freeOf(vSt),0.,1.)*(1.-ease(.7,1.,clamp(joinOf(vSt),0.,1.))*(1.-vBridge)); gone=gone*gone*(3.-2.*gone);
  vec3 own=mix(vec3(.030,.027,.060),vec3(.50,.40,.34),mix(clamp(1.3*inward+1.2*max(0.,N.y),0.,1.),mix(1.,.66,ease(.2,.5,abs(N.y)))*(.86+.14*ease(-.5,.5,vL.z)),clamp(joinOf(vSt),0.,1.)*vBridge)); c=mix(c,own*mix(.55,1.,ease(14.,34.,length(vP-uEye))),gone*.88);
  c+=vec3(1.3,.85,.45)*vFree*.16*pow(abs(1.-max(0.,dot(N,V))),2.);
  c+=(lampOn(vP,N)+herL(vP,N)*1.2)*(.16+white*.8);
  gl_FragColor=vec4(air(c,vP,stone,mix(.55,.28,gone)),1.);
}`

// Somebody in a long coat with a lamp on a staff, drawn upright for the eye
export const WALKER_VERT = `varying vec2 v; uniform vec3 uFeet; uniform float uTall; void main(){ v=position.xy; vec4 e=viewMatrix*vec4(uFeet,1.); e.xy+=vec2(position.x,position.y)*uTall; gl_Position=projectionMatrix*e; }`
export const WALKER_FRAG = HEAD + `varying vec2 v; uniform float uWalk, uTime, uLampI;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a, d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
void main(){
  float s=sin(uWalk*6.2831853), b=abs(s)*.02; vec2 p=v-vec2(0.,b);
  float d=seg(p,vec2(.0,.34),vec2(.03+.10*s,.02))-.035; d=min(d,seg(p,vec2(.0,.34),vec2(.03-.10*s,.02))-.035);
  float w=mix(.20,.075,ease(.16,.80,p.y)); float coat=max(abs(p.x+.03*(1.-p.y)+.02*s*(1.-p.y))-w,max(.14-p.y,p.y-.82)); d=min(d,coat);
  d=min(d,length((p-vec2(.03,.90))*vec2(1.,.9))-.085); // head
  d=min(d,max(abs(p.y-.955+.03*abs(p.x))-.016,abs(p.x-.03)-.15)); // a hat
  d=min(d,seg(p,vec2(.05,.70),vec2(.30,.62))-.028);
  vec2 L=vec2(.46,.98+.012*s); d=min(d,seg(p,vec2(.27,.28),vec2(.34,1.10))-.012); d=min(d,seg(p,vec2(.34,1.10),vec2(.46,1.08))-.011);
  float px=fwidth(v.y)*.7, body=ease(px,-px,d), q=length(v-L);
  vec3 lamp=vec3(5.5,3.7,1.7)*ease(.115+px,.06,q)+vec3(1.,.48,.14)*(.55*exp(-q*2.9)+1.5*exp(-q*9.));
  vec3 rim=vec3(1.,.5,.17)*.55*ease(-.06,.0,d)*ease(-.1,.2,p.x+.06);
  float fade=ease(1.5,.9,length(v-L));
  gl_FragColor=vec4((vec3(.006,.005,.010)+rim)*body+lamp*fade*(1.-body*.7)*uLampI,body);
}`

// The tower in the sea: 0 its stone wall, parapet and plinth, 1 the ground round its foot, 2 the far light over the shaft, 3 the light in its door.
// One program for all of them. The door faces +z at the foot; every storey has arched windows, some lit with the hour of that ring.
export const TOWER_VERT = `attribute float aKind; varying vec3 vP, vN; varying float vK;
void main(){ vP=position; vN=normal; vK=aKind; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
export const TOWER_FRAG = HEAD + HER + NOISE + `varying vec3 vP, vN; varying float vK;
uniform vec3 uEye; uniform float uTime, uGround, uOpen, uOwn, uLampI;
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  float y=vP.y-uGround, r=length(vP.xz), ph=atan(vP.z,vP.x);
  float da=abs(mod(ph-1.5707963+3.1415926,6.2831853)-3.1415926);
  if(vK<.5){
    float dx=da*11.5, top=4.5+sqrt(max(0.,6.25-dx*dx));
    if(y<7.&&abs(dx)<2.5&&y<top&&r>9.)discard; // the door
    float n=floor(y/${STOREY}), v=y-n*${STOREY}, a=ph/6.2831853*${ARCHES}., cell=floor(a), qx=(fract(a)-.5)*4.01;
    float grain=noise(vec2(ph*11.5,y)*vec2(1.2,2.))*.6+noise(vec2(ph*30.,y*5.))*.4;
    vec3 stone=mix(vec3(.030,.034,.052),vec3(.075,.062,.052),grain);
    float course=ease(5.05,5.35,v)*(1.-ease(5.42,5.5,v)); // a cornice shadow under every ring
    float joint=ease(.44,.5,abs(fract(ph*5.73+y*.18)-.5))*ease(60.,18.,length(vP-uEye));
    vec3 c=stone*(.75+.45*max(N.y,0.)+.35*max(dot(N,normalize(vec3(.3,.8,.5))),0.))*(1.-.4*course)*(1.-.18*joint);
    // arched windows: the hour of the ring, some lit warm, some dark
    float win=(1.-ease(.78,.86,abs(qx)))*ease(.65,.85,v)*(1.-step(7.,y)*step(abs(dx),3.4));
    float archTop=3.35+sqrt(max(0.,.64-qx*qx)); win*=1.-ease(archTop-.08,archTop+.02,v);
    float lit=step(.42,hash(vec2(mod(cell,${ARCHES}.),n)+11.));
    vec3 hour=mix(vec3(1.25,.68,.28),vec3(.30,.42,.72),.5+.5*sin(n*1.7));
    c=mix(c,mix(vec3(.012,.018,.038),hour*(.75+.25*sin(uTime*.8+cell*2.7+n*4.)),lit),win*.92);
    c+=vec3(1.,.58,.24)*exp(-abs(max(abs(dx)-2.5,y-top))*1.4)*step(y,8.)*.55; // light round the door frame
    c+=her(vP,N)*vec3(.55,.52,.55)+vec3(1.,.58,.24)*.30*exp(-max(y,0.)*.22)*exp(-da*da*7.); c*=mix(1.55,1.,uOwn);
    gl_FragColor=vec4(c,1.);
  } else if(vK<1.5){
    vec2 g=vP.xz/vec2(3.4,4.2); g.x+=.5*mod(floor(g.y),2.);
    vec2 f=abs(fract(g)-.5); float line=ease(.43,.5,max(f.x,f.y)), tone=hash(floor(g)+3.);
    vec3 c=vec3(.020,.026,.042)*(.75+.55*tone)*(1.-.55*line);
    c+=vec3(1.,.58,.24)*.34*exp(-length(vP.xz-vec2(0.,17.))*.10)*exp(-abs(vP.x)*.10); // the door light lies before it
    c+=her(vP,vec3(0.,1.,0.))*vec3(.6,.58,.6)*(.7+.4*tone);
    c*=1.-.55*exp(-max(r-11.,0.)*.30); // dark at the foot of the wall
    float shore=17.+46.*uOpen*uOpen*uOpen, a=(1.-ease(shore*.5,shore,r))*mix(ease(.2,1.6,uEye.y-uGround),1.,uOpen);
    if(a<.004)discard; gl_FragColor=vec4(c,1.)*a;
  } else if(vK<2.5){
    float a=uOpen*uOwn*(1.-ease(48.,88.,r)); if(a<.004)discard;
    vec3 c=mix(vec3(1.5,1.08,.66),vec3(.10,.10,.16),ease(4.,70.,r))*(1.+.25*noise(vP.xz*.05+uTime*.01));
    gl_FragColor=vec4(c,1.)*a;
  } else {
    float qx=vP.x/2.5, qy=y/7., m=(1.-ease(.82,1.,abs(qx)))*ease(-.02,.10,qy)*(1.-ease(.86,1.02,qy+abs(qx)*.22));
    float a=m*(1.-uOwn)*.88*ease(.8,3.5,abs(uEye.z-11.2))*(.92+.08*sin(uTime*1.3));
    if(a<.004)discard;
    vec3 c=mix(vec3(1.35,.72,.30),vec3(.85,.42,.16),qy)*(1.15-.45*abs(qx));
    gl_FragColor=vec4(c*a,a);
  }
}`
