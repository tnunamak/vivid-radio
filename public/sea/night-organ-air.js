// Round the pipes: the sheets of golden breath, the sky that the breath becomes, the wet stones of the street, and the small person with the lantern.
import {FIRST, GATE, PACE, STREET} from "./night-organ-build.js"
import {COMMON, HEAD} from "./night-organ-shaders.js"
import {GLOW_GLSL} from "./night-glow.js"
const real = x => Number(x).toFixed(3)

// The breath: a soft sheet rises out of the top of each pipe, leans to the middle and is lost in the sky.  position.x: across -1..1, .y: along 0..1
export const SHEET_VERT = HEAD + /* glsl */`varying vec2 vU,vO; varying vec3 vH; uniform float uOpen;
void main(){ float x=position.x,s=position.y,r=form.x,on=lit(),h=hot(),tall=(5.+2.6*r+5.*form.z)*(1.+.5*h)*on*mix(.55,1.,uOpen),w=r*(.95+1.5*s);
  vec3 P=vec3(at.x*(1.-.20*s*s)+x*w+r*.9*s*sin(uTime*.5+form.z*30.-s*3.),at.w-.22*r+s*tall,at.y+.5*r); vU=vec2(x,s); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); vO=vec2(on,form.z);
  vH=mix(vec3(1.,.66,.34),vec3(.92,.38,.40),ss(0.,.7,s))*(.26+.7*h)*mix(1.,.35,ss(6.,25.,abs(P.x)))*calm(gl_Position.xyw); }` // its colour changes slowly, so it is told at the corners
export const SHEET_FRAG = COMMON + GLOW_GLSL + /* glsl */`varying vec2 vU,vO; varying vec3 vH; uniform float uOpen; uniform vec4 uNightWater;
void main(){ float x=vU.x,s=vU.y,own=vO.y; float strands=vn(vec2(x*1.6+own*30.,s*2.2-uTime*.40))*.65+vn(vec2(x*4.+own*70.,s*4.-uTime*.70))*.35;
  float a=sq(max(1.-x*x,0.))*ss(0.,.05,s)*pow(max(1.-s,0.),1.6)*(.25+1.2*strands)*vO.x; gl_FragColor=vec4(vH*a,a*mix(.85,.12,uOpen));
  float pale=uNightWater.a*(1.-uOpen),b=1.-exp(-2.4*vH.r*a); if(pale>0.)gl_FragColor=mix(gl_FragColor,nightGlow(mix(vec3(1.,.44,.40),vec3(1.,.74,.20),min(1.6*b,1.)),b,vec4(uNightWater.rgb,1.)),pale); }` // over the sea it covers what it shines before: added to bright water it would be white mist. Over pale water it is painted, coral where it is thin and gold where it is thick

// The sky, a plane far behind everything. Where a point of it is seen over the pipes decides how much breath hangs there.
export const SKY_VERT = /* glsl */`varying vec3 vP,vC; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); vC=gl_Position.xyw; }`
const CROWN = /* glsl */`float crown(float ax){return 30.*exp(-sq(sq(ax/23.)))+21.*exp(-sq(ax/5.6))+12.*exp(-sq((ax-13.4)/3.6));}
`
export const SKY_FRAG = COMMON + CROWN + /* glsl */`uniform float uOpen,uRise,uLevel,uLow; varying vec3 vP,vC;
void main(){ vec3 c=night(vP.y); c*=.80+.5*vn(vP.xy*.055+vec2(uTime*.02,0.));
  if(uBloom>.001){ float t=clamp((-10.-uEye.z)/min(vP.z-uEye.z,-.5),0.,1.); vec2 p=mix(uEye.xy,vP.xy,t); float over=max(p.y-crown(abs(p.x)),0.);
    // the breath rises from the pipes and leans to the middle while it rises: so each strand is looked up where it began
    float x=p.x*(1.+.045*over),ax=abs(x),h=max(p.y-crown(ax),0.);
    float a=vn(vec2(x*.10,p.y*.030-uTime*.045)),b=vn(vec2(x*.34+a*2.,p.y*.050-uTime*.085)),f=vn(vec2(x*.95+b*2.,p.y*.085-uTime*.14)),strand=ss(.22,.80,a*.45+b*.35+f*.20);
    float wide1=exp(-sq(p.x/30.)),near1=exp(-h/(3.+6.*uRise+3.5*uLow*uBloom))*(.35+.75*strand),far1=exp(-over/(6.+20.*uRise))*(.30+.70*strand)*wide1,glow=near1*.62*exp(-sq(x/25.))+far1*.72; glow*=mix(1.,ss(0.,20.,p.y),ss(10.,21.,abs(p.x))); /* beside the wings, seen from the side, it does not reach the floor */ float up=over/(1.+uRise)+5.*(a-.5);
    vec3 hue=mix(vec3(1.15,.62,.30),vec3(.92,.34,.38),ss(0.,8.,up)); hue=mix(hue,vec3(.27,.15,.38),ss(7.,21.,up));
    c=mix(c,vec3(.010,.018,.044)+vec3(.014,.016,.030)*a+vec3(.030,.030,.060)*exp(-max(vP.y,0.)/30.)+vec3(.040,.030,.060)*exp(-max(vP.y,0.)/7.),uBloom*.9);
c=mix(c,hue*(.46+.12*uLevel),uBloom*sat(glow)); c*=calm(vC); }
  gl_FragColor=vec4(c,1.)*uOpen*(uOpen<1.?ss(-.3,.3,vP.y):1.); }` // over the sea none of it lies under the shore

// The street: long wet slabs. The light under the doors and the lantern lie in them.
export const GROUND_FRAG = COMMON + CROWN + /* glsl */`uniform float uOpen; varying vec3 vP,vC;
vec3 mirror(vec3 R,vec3 to,float tight){vec3 l=to-vP;float d=length(l)+.01;return vec3(1.,.58,.24)*pow(max(dot(R,l/d),0.),tight)/(1.+.05*d);}
void main(){ vec2 wide=fwidth(vP.xz); float ax=abs(vP.x-(${real(GATE)})),a=1.;
  // seen from the sea it is a shore of wet stone before the gate, lost in the water further out; near by it grows without end
  if(uOpen<1.){ float r=length(vP.xz*vec2(1.,1.15)-vec2(0.,2.)),shore=34.+420.*uOpen*uOpen*uOpen; a=max(uOpen*uOpen,max(1.-ss(shore*.10,shore,r+12.*(vn(vP.xz*.16)-.5)),1.-ss(2.5,3.,max(ax,vP.z+2.))))*mix(ss(.2,1.6,uEye.y),1.,uOpen); if(a<.004)discard; } /* from below it hides nothing */
  vec2 p=vP.xz*vec2(1.25,.80); p.x+=.5*mod(floor(p.y),2.); vec2 f=abs(fract(p)-.5); float far=max(1.25*wide.x,.80*wide.y),keep=1.-ss(.10,.55,far),out1=uBloom*ss(2.,7.,vP.z);
  float joint=ss(.44,.49,max(f.x,f.y))*keep,tone=mix(.5,hash(floor(p)),keep),wet=vn(vP.xz*.9)*.6+vn(vP.xz*2.7)*.4; vec2 bend=(vec2(vn(vP.xz*3.1),vn(vP.xz*3.1+17.))-.5)*.10+(vec2(tone,fract(tone*7.3))-.5)*.05*keep; vec3 c=vec3(0.);
  if(out1<1.){ // in the great picture the floor far out is the polished one alone
  vec3 V=normalize(uEye-vP),n=normalize(vec3(bend.x,1.,bend.y)),R=reflect(-V,n); float fres=.05+.60*p4(1.-sat(dot(V,n)));
  c=vec3(.020,.026,.042)*(.7+.6*tone)*(1.-.6*joint)+night(6.)*fres*(.5+wet)*(1.-.5*joint);
  c+=lantern(vP,n)*vec3(.95,.74,.54)*(.6+.5*tone)*(1.-.55*joint); c+=mirror(R,uLampAt,42.)*uLamp*.60*(.4+wet); c+=her(vP,n)*vec3(1.05,.86,.80)*(.6+.5*tone)*(1.-.55*joint);
  float along=(vP.z-(${real(FIRST)}))/${real(PACE)},near=abs(fract(along+.5)-.5)*${real(PACE)},inside=ss(-41.,-37.,vP.z)*(1.-ss(-5.2,-4.,vP.z))*(1.-ss(${real(STREET - .7)},${real(STREET + .2)},ax));
  c+=vec3(1.,.58,.24)*inside*exp(-sq(near/.36))*exp(-max(${real(STREET - .85)}-ax,0.)*2.1)*(.16*uSeam+.34*uBloom);
  c+=mirror(R,vec3(${real(GATE)},.7,-37.4),70.)*inside*(.55*uSeam+.5*uBloom)*(.4+wet); }
  // the great floor is polished: the whole organ stands in it once more, upside down and dim
  if(out1>.001){ float d=max(uEye.z-vP.z,1.),s=(vP.z+2.)/d; vec2 m=vec2(vP.x+(vP.x-uEye.x)*s,uEye.y*s)+bend*vec2(9.,26.)*sat(s*3.); float ax2=abs(m.x),cr=crown(ax2),in1=1.-ss(-5.,4.,m.y-cr);
    vec3 see=mix(mix(vec3(.8,.42,.30),vec3(.42,.16,.34),ss(0.,16.,m.y-cr))*.30*exp(-max(m.y-cr,0.)/12.)*exp(-sq(m.x/15.)),vec3(.060,.072,.15)*(.55+.9*vn(vec2(m.x*1.5,3.)))*mix(1.,.4,ss(6.,24.,ax2)),in1);
    see+=vec3(1.,.52,.20)*(.34*exp(-m.y/1.6)*(1.-ss(21.,25.5,ax2))+.9*exp(-sq(m.x/(1.5+.05*m.y)))*exp(-m.y/20.));
    vec2 g=vP.xz/vec2(3.1,4.6); g.x+=.5*mod(floor(g.y),2.); vec2 gf=.5-abs(fract(g)-.5),gw=max(wide/vec2(3.1,4.6),vec2(.002)); float line=max((1.-ss(.008,.008+1.6*gw.x,gf.x))*min(1.,.02/gw.x),(1.-ss(.008,.008+1.6*gw.y,gf.y))*min(1.,.02/gw.y)); // large slabs, for the small ones are lost from here
    c=mix(c,(vec3(.013,.020,.046)*(.94+.12*tone)*(1.-.45*line)*(.84+.32*hash(floor(g)+7.))+vec3(.030,.034,.062)*exp(-max(vP.z-4.,0.)/26.))+see*(.42+.26*wet)*exp(-m.y/22.)*(1.-.4*joint)*(1.-.5*line)+her(vP,vec3(0.,1.,0.))*.26*(.35+1.1*wet)*(1.-.5*line),out1); }  c=veil(c*calm(vC),vP); c=mix(c,mix(vec3(.160,.118,.156),vec3(.052,.050,.108),ss(27.,62.,abs(vP.x))),uBloom*(1.-ss(-47.,4.,vP.z))*ss(5.,12.,abs(vP.x)));
  gl_FragColor=vec4(c,1.)*a; }`

// The person: a long coat seen from behind, a lantern in the outer hand, the other on the door.  uMan: foot point and size of the card.  uSide: -1 the left wall, 1 the right one
// A card with position.z = 1 is the soft light round the lantern in the mist.
export const MAN_VERT = /* glsl */`uniform vec4 uMan; uniform vec3 uLampAt,uEye; uniform float uPixel; varying vec3 v; varying float vA;
void main(){ float d=length(uLampAt-uEye); vA=mix(.28,.07,smoothstep(20.,95.,d)); vec4 q; if(position.z>.5){v=position;q=viewMatrix*vec4(uLampAt,1.);q.xy+=v.xy*max(1.9,uPixel*d*14.);}else{v=vec3(position.x*.7,position.y,0.);q=viewMatrix*vec4(uMan.xyz,1.);q.xy+=vec2(v.x,v.y+.82)*uMan.w;} gl_Position=projectionMatrix*q; }`
export const MAN_FRAG = COMMON + /* glsl */`uniform vec4 uMan; uniform float uSide,uTry,uWalk; varying vec3 v; varying float vA;
float seg(vec2 p,vec2 a,vec2 b,float r,float R){vec2 d=b-a;float h=sat(dot(p-a,d)/max(dot(d,d),1e-5));return length(p-a-d*h)-mix(r,R,h);}
void main(){ if(v.z>.5){float r=length(v.xy);gl_FragColor=vec4(vec3(1.,.58,.25)*uLamp*vA*(exp(-r*r*14.)*.8+exp(-r*3.6)*.45)*(1.-ss(.55,1.,r)),0.);return;}
  vec2 p=v.xy; float w=sin(uWalk),go=1.-uTry; p.y-=.012*abs(w)*go; p.x-=uSide*.05*uTry*p.y;
  float d=seg(p,vec2(0.,.30),vec2(.015*w*go,-.56),.115,.215); d=min(d,length((p-vec2(0.,.49))*vec2(1.,.88))-.105); d=min(d,seg(p,vec2(-.15,.555),vec2(.15,.555),.022,.022)); d=min(d,seg(p,vec2(-.055,.62),vec2(.055,.62),.055,.055));
  d=min(d,seg(p,vec2(-.075,-.56),vec2(-.085,-.80+.05*max(w,0.)*go),.045,.05)); d=min(d,seg(p,vec2(.075,-.56),vec2(.085,-.80+.05*max(-w,0.)*go),.045,.05));
  d=min(d,seg(p,vec2(-uSide*.09,.25),vec2(-uSide*.34,.10),.05,.035)); d=min(d,seg(p,vec2(uSide*.09,.25),vec2(uSide*mix(.16,.46,uTry),mix(-.12,.22,uTry)),.05,.032));
  float tiny=ss(.025,.09,fwidth(p.y)); /* far away: a clear dark figure before the light, and one bright point */ d-=.05*tiny; float e=clamp(fwidth(p.y),.008,.10),body=1.-ss(-e,e,d); vec2 l=(p-vec2(-uSide*.36,-.03))*vec2(1.,.82); float flame=exp(-dot(l,l)*mix(260.,90.,tiny))*3.2+exp(-dot(l,l)*34.)*.34*(1.-tiny); flame*=1.-ss(.55,.69,abs(v.x));
  float warm=exp(-dot(l,l)*5.)*ss(-.13,.0,d),edge=ss(-.045,0.,d); vec3 c=vec3(.007,.008,.016)+vec3(.95,.44,.15)*warm*.45*(1.-.9*tiny)+vec3(.10,.14,.22)*edge*.25; c=mix(c,night(1.),haze(uMan.xyz)*.7*(1.-uBloom));
  gl_FragColor=vec4(c*body+vec3(1.,.62,.27)*flame*uLamp,body); }`
