// Round the pipes: the sheets of golden breath, the sky that the breath becomes, the wet stones of the street, and the small person with the lantern.
import {FIRST, GATE, PACE, STREET} from "./night-organ-build.js"
import {COMMON, HEAD} from "./night-organ-shaders.js"
const real = x => Number(x).toFixed(3)

// A sheet of breath leaves each mouth, leans out a little and goes up along the pipe.  position.x: across -1..1, .y: along 0..1
export const SHEET_VERT = HEAD + /* glsl */`varying vec2 vU; varying vec3 vP,vC,vS;
void main(){ float x=position.x,s=position.y,r=form.x,on=lit(),h=hot(); float a=x*(.44+.34*s)+form.y+.16*s*sin(uTime*.55+form.z*30.-s*3.),R=r*(1.04+on*.62*s*(1.-.35*s));
  vP=vec3(at.x+sin(a)*R,note.x+r*(.30+.25*on)+s*r*(4.2+3.*form.z)*(1.+.7*h)*on,at.y+cos(a)*R); vU=vec2(x,s); vS=vec3(on,h,form.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vC=gl_Position.xyw; }`
export const SHEET_FRAG = COMMON + /* glsl */`varying vec2 vU; varying vec3 vP,vC,vS;
void main(){ float x=vU.x,s=vU.y,own=vS.z; float strands=vn(vec2(x*2.6+own*30.,s*2.6-uTime*.42))*.65+vn(vec2(x*6.+own*70.,s*5.-uTime*.75))*.35;
  float a=sq(max(1.-x*x,0.))*ss(0.,.10,s)*pow(max(1.-s,0.),1.5)*(.35+1.1*strands)*vS.x; vec3 c=mix(vec3(1.,.66,.30),vec3(1.,.48,.40),s)*a*(.42+.9*vS.y)*calm(vC)*(1.-haze(vP)); gl_FragColor=vec4(c,0.); }`

// The sky, a plane far behind everything. Where a point of it is seen over the pipes decides how much breath hangs there.
export const SKY_VERT = /* glsl */`varying vec3 vP,vC; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); vC=gl_Position.xyw; }`
export const SKY_FRAG = COMMON + /* glsl */`uniform float uRise,uLevel; varying vec3 vP,vC;
void main(){ vec3 c=night(vP.y); c*=.80+.5*vn(vP.xy*.055+vec2(uTime*.02,0.));
  if(uBloom>.001){ float t=clamp((-8.-uEye.z)/min(vP.z-uEye.z,-.5),0.,1.); vec2 p=mix(uEye.xy,vP.xy,t); float ax=abs(p.x);
    float top=52.*exp(-sq(sq(ax/46.)))+19.*exp(-ax/3.6)+12.*exp(-sq((ax-15.5)/5.5)),h=max(p.y-top,0.);
    vec2 w=p*.042; float a=vn(w+vec2(0.,-uTime*.030)),b=vn(w*2.1+vec2(a*1.7+4.,-uTime*.055)),f=vn(w*4.3+vec2(b*1.5+9.,a-uTime*.085)); float cloud=a*.50+b*.33+f*.17; cloud=ss(.18,.82,cloud);
    float glow=exp(-h/(3.+15.*uRise))*(.34+.95*cloud),wide1=exp(-sq(p.x/58.));
    vec3 hue=mix(vec3(1.,.66,.28),vec3(.92,.36,.42),ss(2.,24.,h+9.*(b-.5))); hue=mix(hue,vec3(.26,.20,.52),ss(20.,52.,h));
    c=mix(c,c*.8+hue*glow*wide1*(.40+.10*uLevel),uBloom); c*=calm(vC); }
  gl_FragColor=vec4(c,1.); }`

// The street: long wet slabs. The light under the doors and the lantern lie in them.
export const GROUND_FRAG = COMMON + /* glsl */`varying vec3 vP,vC;
vec3 mirror(vec3 R,vec3 to,float tight){vec3 l=to-vP;float d=length(l)+.01;return vec3(1.,.58,.24)*pow(max(dot(R,l/d),0.),tight)/(1.+.05*d);}
void main(){ vec3 V=normalize(uEye-vP); vec2 p=vP.xz*vec2(1.25,.80); p.x+=.5*mod(floor(p.y),2.); vec2 f=abs(fract(p)-.5); float far=max(1.25*fwidth(vP.x),.80*fwidth(vP.z)),keep=1.-ss(.10,.55,far);
  float joint=ss(.44,.49,max(f.x,f.y))*keep,tone=mix(.5,hash(floor(p)),keep),wet=vn(vP.xz*.9)*.6+vn(vP.xz*2.7)*.4; vec2 bend=(vec2(vn(vP.xz*3.1),vn(vP.xz*3.1+17.))-.5)*.10+(vec2(tone,fract(tone*7.3))-.5)*.05*keep;
  vec3 n=normalize(vec3(bend.x,1.,bend.y)),R=reflect(-V,n); float fres=.05+.60*pow(1.-sat(dot(V,n)),4.);
  vec3 c=vec3(.020,.026,.042)*(.7+.6*tone)*(1.-.6*joint)+night(6.)*fres*(.5+wet)*(1.-.5*joint);
  c+=lantern(vP,n)*vec3(.50,.42,.36)*(.6+.5*tone)*(1.-.55*joint); c+=mirror(R,uLampAt,42.)*uLamp*.34*(.4+wet);
  float ax=abs(vP.x-(${real(GATE)})),along=(vP.z-(${real(FIRST)}))/${real(PACE)},near=abs(fract(along+.5)-.5)*${real(PACE)},inside=ss(-41.,-37.,vP.z)*(1.-ss(-5.2,-4.,vP.z))*(1.-ss(${real(STREET - .7)},${real(STREET + .2)},ax));
  c+=vec3(1.,.58,.24)*inside*exp(-sq(near/.36))*exp(-max(${real(STREET - .85)}-ax,0.)*2.1)*(.16*uSeam+.34*uBloom);
  c+=mirror(R,vec3(${real(GATE)},.7,-37.4),70.)*inside*(.55*uSeam+.5*uBloom)*(.4+wet);
  c+=vec3(1.,.56,.24)*uBloom*.13*ss(-5.,0.,vP.z)*exp(-max(vP.z-.0065*vP.x*vP.x,0.)/6.)*(.5+wet); gl_FragColor=vec4(veil(c*calm(vC),vP),1.); }`

// The person: a long coat seen from behind, a lantern in the outer hand, the other on the door.  uMan: foot point and size of the card.  uSide: -1 the left wall, 1 the right one
export const MAN_VERT = /* glsl */`uniform vec4 uMan; varying vec2 v; void main(){ v=vec2(position.x*.7,position.y); vec4 q=viewMatrix*vec4(uMan.xyz,1.); q.xy+=vec2(v.x,v.y+.82)*uMan.w; gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = COMMON + /* glsl */`uniform vec4 uMan; uniform float uSide,uTry,uWalk; varying vec2 v;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/max(dot(d,d),1e-5));return length(p-a-d*h)-mix(r,R,h);}
void main(){ vec2 p=v; float w=sin(uWalk),go=1.-uTry; p.y-=.012*abs(w)*go; p.x-=uSide*.05*uTry*p.y;
  float d=seg(p,vec2(0.,.30),vec2(.015*w*go,-.56),.115,.215); d=min(d,length((p-vec2(0.,.49))*vec2(1.,.88))-.105); d=min(d,seg(p,vec2(-.15,.555),vec2(.15,.555),.022,.022)); d=min(d,seg(p,vec2(-.055,.62),vec2(.055,.62),.055,.055));
  d=min(d,seg(p,vec2(-.075,-.56),vec2(-.085,-.80+.05*max(w,0.)*go),.045,.05)); d=min(d,seg(p,vec2(.075,-.56),vec2(.085,-.80+.05*max(-w,0.)*go),.045,.05));
  d=min(d,seg(p,vec2(-uSide*.09,.25),vec2(-uSide*.34,.10),.05,.035)); d=min(d,seg(p,vec2(uSide*.09,.25),vec2(uSide*mix(.16,.46,uTry),mix(-.12,.22,uTry)),.05,.032));
  float e=clamp(fwidth(p.y),.008,.2),body=1.-ss(-e,e,d); vec2 l=(p-vec2(-uSide*.36,-.03))*vec2(1.,.82); float flame=exp(-dot(l,l)*260.)*3.2+exp(-dot(l,l)*34.)*.34; flame*=1.-ss(.55,.69,abs(v.x));
  float warm=exp(-dot(l,l)*5.)*ss(-.13,.0,d),edge=ss(-.045,0.,d); vec3 c=vec3(.007,.008,.016)+vec3(.95,.44,.15)*warm*.45+vec3(.10,.14,.22)*edge*.25; c=mix(c,night(1.),haze(uMan.xyz)*.7);
  gl_FragColor=vec4(c*body+vec3(1.,.62,.27)*flame*uLamp,body); }`

// The soft light round the lantern in the mist. From far away it stays a few points large, so that it can still be found.
export const HALO_VERT = /* glsl */`uniform vec3 uLampAt,uEye; uniform float uPixel; varying vec2 v; varying float vA; void main(){ v=position.xy; float d=length(uLampAt-uEye),s=max(1.9,uPixel*d*11.); vA=mix(.16,.90,smoothstep(20.,95.,d)); vec4 q=viewMatrix*vec4(uLampAt,1.); q.xy+=v*s; gl_Position=projectionMatrix*q; }`
export const HALO_FRAG = COMMON + /* glsl */`varying vec2 v; varying float vA; void main(){ float r=length(v); gl_FragColor=vec4(vec3(1.,.58,.25)*uLamp*vA*(exp(-r*r*14.)*.8+exp(-r*3.6)*.45)*(1.-ss(.55,1.,r)),0.); }`
